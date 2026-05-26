/**
 * Маршрути управління контрагентами (постачальниками).
 * CRUD-операції: створення, отримання, оновлення, видалення
 * записів контрагентів з whitelist-доменами.
 */

const express = require('express');
const router = express.Router();
const Vendor = require('../models/Vendor');
const { isAuthenticated } = require('./auth');

/**
 * GET /api/vendors
 * Отримання списку всіх контрагентів користувача.
 */
router.get('/', isAuthenticated, async (req, res) => {
  try {
    const vendors = await Vendor.find({ userId: req.user._id })
      .sort({ name: 1 })
      .lean();

    res.json({ success: true, data: vendors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/vendors/:id
 * Отримання деталей конкретного контрагента.
 */
router.get('/:id', isAuthenticated, async (req, res) => {
  try {
    const vendor = await Vendor.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Контрагента не знайдено' });
    }

    res.json({ success: true, data: vendor });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/vendors
 * Створення нового контрагента.
 * Тіло запиту: { name, edrpou, iban, emailDomains, trusted, category }
 */
router.post('/', isAuthenticated, async (req, res) => {
  try {
    const { name, edrpou, iban, emailDomains, trusted, category } = req.body;

    const vendor = new Vendor({
      name,
      edrpou: edrpou || '',
      iban: iban || '',
      emailDomains: emailDomains || [],
      trusted: trusted || false,
      category: category || 'Інше',
      userId: req.user._id,
    });

    await vendor.save();

    res.status(201).json({ success: true, data: vendor });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/vendors/:id
 * Оновлення даних контрагента.
 */
router.put('/:id', isAuthenticated, async (req, res) => {
  try {
    const allowedFields = ['name', 'edrpou', 'iban', 'emailDomains', 'trusted', 'category'];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const vendor = await Vendor.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      updates,
      { new: true, runValidators: true }
    );

    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Контрагента не знайдено' });
    }

    res.json({ success: true, data: vendor });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/vendors/:id
 * Видалення контрагента.
 */
router.delete('/:id', isAuthenticated, async (req, res) => {
  try {
    const vendor = await Vendor.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!vendor) {
      return res.status(404).json({ success: false, message: 'Контрагента не знайдено' });
    }

    res.json({ success: true, message: 'Контрагента видалено' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
