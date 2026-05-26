/**
 * Маршрути журналу аудиту.
 * Надає доступ до історії подій системи з фільтрацією
 * за категорією, рівнем, датою та пагінацією.
 */

const express = require('express');
const router = express.Router();
const AuditLog = require('../models/AuditLog');
const { isAuthenticated } = require('./auth');

/**
 * GET /api/audit
 * Отримання журналу подій із фільтрацією та пагінацією.
 * Параметри: category, action, level, dateFrom, dateTo, page, limit.
 */
router.get('/', isAuthenticated, async (req, res) => {
  try {
    const {
      category, action, level,
      dateFrom, dateTo,
      page = 1, limit = 30,
    } = req.query;

    const filter = { userId: req.user._id };
    if (category) filter.category = category;
    if (action) filter.action = action;
    if (level) filter.level = level;
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = new Date(dateFrom);
      if (dateTo) filter.createdAt.$lte = new Date(dateTo);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: logs,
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
 * GET /api/audit/summary
 * Стисла статистика по логах за останні 7 днів.
 */
router.get('/summary', isAuthenticated, async (req, res) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [byCategory, byLevel, total] = await Promise.all([
      AuditLog.aggregate([
        { $match: { userId: req.user._id, createdAt: { $gte: sevenDaysAgo } } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      AuditLog.aggregate([
        { $match: { userId: req.user._id, createdAt: { $gte: sevenDaysAgo } } },
        { $group: { _id: '$level', count: { $sum: 1 } } },
      ]),
      AuditLog.countDocuments({
        userId: req.user._id,
        createdAt: { $gte: sevenDaysAgo },
      }),
    ]);

    res.json({
      success: true,
      data: { byCategory, byLevel, total },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
