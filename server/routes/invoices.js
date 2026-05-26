/**
 * Маршрути управління рахунками (інвойсами).
 * Рахунки є СПІЛЬНИМИ для всіх співробітників організації:
 * головний бухгалтер погоджує/відхиляє, бухгалтер бачить статуси
 * та оплачує погоджені рахунки. Кожна зміна фіксується в історії
 * рахунку (поле history) та в журналі аудиту.
 */

const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const AuditLog = require('../models/AuditLog');
const { isAuthenticated } = require('./auth');
const { canApprove, canManageUsers } = require('../utils/permissions');

/**
 * GET /api/invoices
 * Список рахунків організації (спільний для всіх ролей).
 * Фільтри: status, category, riskLevel, urgency, search, dateFrom, dateTo.
 * Пагінація: page, limit. Сортування: sortBy, sortOrder.
 */
router.get('/', isAuthenticated, async (req, res) => {
  try {
    const {
      status, category, riskLevel, urgency, search,
      dateFrom, dateTo,
      page = 1, limit = 20,
      sortBy = 'receivedAt', sortOrder = 'desc',
    } = req.query;

    const filter = {}; // спільні рахунки організації
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (riskLevel) filter.riskLevel = riskLevel;
    if (urgency) filter.urgency = urgency;

    if (search && search.trim()) {
      filter.$or = [
        { $text: { $search: search } },
        { vendorName: { $regex: search, $options: 'i' } },
        { emailFrom: { $regex: search, $options: 'i' } },
        { emailSubject: { $regex: search, $options: 'i' } },
        { invoiceNumber: { $regex: search, $options: 'i' } },
      ];
    }
    if (dateFrom || dateTo) {
      filter.receivedAt = {};
      if (dateFrom) filter.receivedAt.$gte = new Date(dateFrom);
      if (dateTo) filter.receivedAt.$lte = new Date(dateTo);
    }

    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .populate('vendorId', 'name edrpou trusted')
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: invoices,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/invoices/calendar?year=YYYY&month=MM
 * Платіжний календар: рахунки з датою оплати (dueDate) у межах місяця,
 * відсортовані за датою. Використовується сторінкою календаря.
 */
router.get('/calendar', isAuthenticated, async (req, res) => {
  try {
    const now = new Date();
    const year = parseInt(req.query.year) || now.getFullYear();
    const month = parseInt(req.query.month) || (now.getMonth() + 1); // 1-12
    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 1);
    const invoices = await Invoice.find({ dueDate: { $gte: start, $lt: end } })
      .select('invoiceNumber vendorName amount currency dueDate status urgency riskLevel category')
      .sort({ dueDate: 1 })
      .lean();
    res.json({ success: true, year, month, data: invoices });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/invoices/:id
 * Деталі конкретного рахунку (разом з історією змін).
 */
router.get('/:id', isAuthenticated, async (req, res) => {
  try {
    const invoice = await Invoice.findById(req.params.id).populate('vendorId');
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Рахунок не знайдено' });
    }
    res.json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/invoices/:id/status
 * Зміна статусу рахунку з перевіркою прав за роллю:
 *   - approved / rejected / reviewed / new — лише головний бухгалтер та адмін;
 *   - paid — будь-який співробітник, але ЛИШЕ для погоджених рахунків.
 * Кожна зміна додається в історію (history) рахунку.
 * Тіло: { status, note? }
 */
router.put('/:id/status', isAuthenticated, async (req, res) => {
  try {
    const { status, note } = req.body;
    const validStatuses = ['new', 'reviewed', 'approved', 'paid', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Невалідний статус' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Рахунок не знайдено' });
    }

    const role = req.user.role;
    const fromStatus = invoice.status;

    // ── Перевірка прав ──
    if (['approved', 'rejected', 'reviewed', 'new'].includes(status)) {
      if (!canApprove(role)) {
        return res.status(403).json({
          success: false,
          message: 'Погоджувати, відхиляти та змінювати стан розгляду можуть лише головний бухгалтер або адміністратор',
        });
      }
    }
    if (status === 'paid' && invoice.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message: 'Оплаченим можна позначити лише погоджений рахунок',
      });
    }

    // ── Застосування зміни + запис у історію ──
    const actorName = req.user.name || req.user.email;
    const entry = {
      at: new Date(),
      byId: req.user._id,
      byName: actorName,
      byRole: role,
      fromStatus,
      toStatus: status,
      note: note || '',
      action: 'status_changed',
    };

    invoice.status = status;
    if (status === 'approved') {
      invoice.approvedBy = { id: req.user._id, name: actorName };
      invoice.approvedAt = new Date();
      entry.action = 'approved';
    } else if (status === 'rejected') {
      invoice.rejectedBy = { id: req.user._id, name: actorName };
      invoice.rejectedAt = new Date();
      entry.action = 'rejected';
    } else if (status === 'paid') {
      invoice.paidBy = { id: req.user._id, name: actorName };
      invoice.paidAt = new Date();
      invoice.urgency = 'paid';
      entry.action = 'paid';
    }
    invoice.history.push(entry);
    await invoice.save();

    await AuditLog.log({
      userId: req.user._id,
      action: 'invoice_status',
      category: 'invoice',
      level: status === 'rejected' ? 'warning' : 'info',
      message: `${actorName} змінив(ла) статус рахунку на "${status}" — ${invoice.emailSubject}`,
      details: { invoiceId: invoice._id, fromStatus, newStatus: status, amount: invoice.amount },
      targetId: invoice._id,
      targetType: 'Invoice',
      ip: req.ip,
    });

    res.json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/invoices/:id
 * Редагування даних рахунку (категорія, сума тощо).
 * Доступно лише головному бухгалтеру та адміністратору.
 */
router.put('/:id', isAuthenticated, async (req, res) => {
  try {
    if (!canApprove(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Редагувати рахунки можуть лише головний бухгалтер або адміністратор' });
    }
    const allowedFields = [
      'category', 'description', 'amount', 'currency',
      'dueDate', 'vendorName', 'vendorEdrpou', 'vendorIban',
      'invoiceNumber', 'urgency',
    ];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Рахунок не знайдено' });
    }
    Object.assign(invoice, updates);
    invoice.history.push({
      at: new Date(),
      byId: req.user._id,
      byName: req.user.name || req.user.email,
      byRole: req.user.role,
      action: 'edited',
      fromStatus: invoice.status,
      toStatus: invoice.status,
      note: 'Відредаговано дані рахунку',
    });
    await invoice.save();
    res.json({ success: true, data: invoice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/invoices/clear-all
 * Масове видалення всіх рахунків організації (лише адміністратор).
 */
router.delete('/clear-all', isAuthenticated, async (req, res) => {
  try {
    if (!canManageUsers(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Масове очищення доступне лише адміністратору' });
    }
    const result = await Invoice.deleteMany({});
    await AuditLog.log({
      userId: req.user._id,
      action: 'invoices_cleared',
      category: 'invoice',
      level: 'warning',
      message: `Масове очищення: видалено ${result.deletedCount} рахунків`,
      details: { deletedCount: result.deletedCount },
      ip: req.ip,
    });
    res.json({ success: true, message: `Видалено ${result.deletedCount} рахунків`, deletedCount: result.deletedCount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/invoices/:id
 * Видалення рахунку (лише головний бухгалтер або адміністратор).
 */
router.delete('/:id', isAuthenticated, async (req, res) => {
  try {
    if (!canApprove(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Видаляти рахунки можуть лише головний бухгалтер або адміністратор' });
    }
    const invoice = await Invoice.findByIdAndDelete(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Рахунок не знайдено' });
    }
    res.json({ success: true, message: 'Рахунок видалено' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
