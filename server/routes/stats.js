/**
 * Маршрути аналітики та статистики.
 * Реалізує агрегаційні запити до MongoDB для побудови
 * дашборда: розподіл за категоріями, статусами,
 * рівнями ризику, динаміка витрат за місяцями.
 */

const express = require('express');
const router = express.Router();
const Invoice = require('../models/Invoice');
const { isAuthenticated } = require('./auth');

/**
 * GET /api/stats/dashboard
 * Повертає зведену статистику для головного дашборда:
 *   - загальна кількість рахунків та сума
 *   - розподіл за статусами
 *   - кількість прострочених / термінових
 *   - середній Trust Score
 */
router.get('/dashboard', isAuthenticated, async (req, res) => {
  try {
    const [
      totalStats,
      statusDistribution,
      urgencyStats,
      avgTrustScore,
    ] = await Promise.all([
      // Загальна статистика
      Invoice.aggregate([
        { $match: {} },
        {
          $group: {
            _id: null,
            totalCount: { $sum: 1 },
            totalAmount: { $sum: '$amount' },
            avgAmount: { $avg: '$amount' },
          },
        },
      ]),

      // Розподіл за статусами
      Invoice.aggregate([
        { $match: {} },
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),

      // Статистика терміновості
      Invoice.aggregate([
        { $match: {} },
        { $group: { _id: '$urgency', count: { $sum: 1 } } },
      ]),

      // Середній Trust Score
      Invoice.aggregate([
        { $match: {} },
        {
          $group: {
            _id: null,
            avgScore: { $avg: '$verification.trustScore' },
          },
        },
      ]),
    ]);

    res.json({
      success: true,
      data: {
        total: totalStats[0] || { totalCount: 0, totalAmount: 0, avgAmount: 0 },
        statusDistribution,
        urgencyStats,
        avgTrustScore: avgTrustScore[0]?.avgScore || 0,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/stats/by-category
 * Розподіл витрат за категоріями.
 * Використовується для побудови кругової діаграми.
 */
router.get('/by-category', isAuthenticated, async (req, res) => {
  try {
    const data = await Invoice.aggregate([
      { $match: {} },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
      { $sort: { totalAmount: -1 } },
    ]);

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/stats/by-risk
 * Розподіл рахунків за рівнями ризику (high / medium / low).
 * Використовується для побудови стовпчикової діаграми.
 */
router.get('/by-risk', isAuthenticated, async (req, res) => {
  try {
    const data = await Invoice.aggregate([
      { $match: {} },
      {
        $group: {
          _id: '$riskLevel',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
    ]);

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/stats/monthly
 * Динаміка витрат за місяцями (останні 12 місяців).
 * Використовується для побудови лінійного графіка.
 */
router.get('/monthly', isAuthenticated, async (req, res) => {
  try {
    const twelveMonthsAgo = new Date();
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

    const data = await Invoice.aggregate([
      {
        $match: {
          receivedAt: { $gte: twelveMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$receivedAt' },
            month: { $month: '$receivedAt' },
          },
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/stats/heatmap
 * Теплова карта активності: кількість рахунків
 * за днями тижня та годинами доби (останні 90 днів).
 */
router.get('/heatmap', isAuthenticated, async (req, res) => {
  try {
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const data = await Invoice.aggregate([
      {
        $match: {
          receivedAt: { $gte: ninetyDaysAgo },
        },
      },
      {
        $group: {
          _id: {
            dayOfWeek: { $dayOfWeek: '$receivedAt' }, // 1=Sun, 7=Sat
            hour: { $hour: '$receivedAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.dayOfWeek': 1, '_id.hour': 1 } },
    ]);

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/stats/comparison
 * Порівняння поточного та попереднього місяців:
 * кількість рахунків, загальна сума, різниця у %.
 */
router.get('/comparison', isAuthenticated, async (req, res) => {
  try {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const [thisMonth, lastMonth] = await Promise.all([
      Invoice.aggregate([
        { $match: { receivedAt: { $gte: thisMonthStart } } },
        { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      ]),
      Invoice.aggregate([
        { $match: { receivedAt: { $gte: lastMonthStart, $lte: lastMonthEnd } } },
        { $group: { _id: null, count: { $sum: 1 }, amount: { $sum: '$amount' } } },
      ]),
    ]);

    const current = thisMonth[0] || { count: 0, amount: 0 };
    const previous = lastMonth[0] || { count: 0, amount: 0 };

    const amountChange = previous.amount > 0
      ? Math.round(((current.amount - previous.amount) / previous.amount) * 100)
      : current.amount > 0 ? 100 : 0;

    const countChange = previous.count > 0
      ? Math.round(((current.count - previous.count) / previous.count) * 100)
      : current.count > 0 ? 100 : 0;

    res.json({
      success: true,
      data: {
        current: { count: current.count, amount: current.amount },
        previous: { count: previous.count, amount: previous.amount },
        amountChange,
        countChange,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/stats/by-vendor
 * Топ-контрагенти за сумою та кількістю рахунків.
 * Використовується для горизонтальної стовпчикової діаграми.
 */
router.get('/by-vendor', isAuthenticated, async (req, res) => {
  try {
    const data = await Invoice.aggregate([
      { $match: {} },
      {
        $group: {
          _id: '$vendorName',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
          avgTrustScore: { $avg: '$verification.trustScore' },
        },
      },
      { $match: { _id: { $ne: '' } } }, // виключаємо порожніх
      { $sort: { totalAmount: -1 } },
      { $limit: 10 }, // топ-10
    ]);

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
