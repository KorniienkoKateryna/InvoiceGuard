/**
 * Маршрути аутентифікації та управління обліковими записами.
 * Реалізує: реєстрацію, вхід, вихід, перевірку сесії,
 * оновлення налаштувань поштової скриньки.
 */

const express = require('express');
const router = express.Router();
const passport = require('passport');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { encrypt } = require('../utils/crypto');

/**
 * Middleware перевірки аутентифікації.
 * Пропускає запит далі лише для авторизованих користувачів.
 */
function isAuthenticated(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ success: false, message: 'Необхідна авторизація' });
}

/**
 * Middleware перевірки ролі адміністратора.
 * Пропускає далі лише авторизованих користувачів із роллю admin.
 */
function isAdmin(req, res, next) {
  if (req.isAuthenticated() && req.user.role === 'admin') return next();
  res.status(403).json({ success: false, message: 'Доступ дозволено лише адміністратору' });
}

/**
 * POST /api/auth/register
 * Реєстрація нового користувача.
 * Тіло запиту: { email, password, name }
 */
router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Перевірка: чи існує користувач з таким email
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Користувач з таким email вже існує',
      });
    }

    // Створення нового користувача
    const user = new User({
      email,
      passwordHash: password, // хешується у pre-save hook
      name,
    });

    await user.save();

    // Автоматичний вхід після реєстрації
    req.login(user, (err) => {
      if (err) {
        return res.status(500).json({ success: false, message: 'Помилка входу' });
      }
      res.status(201).json({
        success: true,
        user: { id: user._id, email: user.email, name: user.name, role: user.role },
      });
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/auth/login
 * Вхід у систему за email та паролем.
 * Використовує Passport.js Local Strategy.
 */
router.post('/login', (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) return next(err);
    if (!user) {
      return res.status(401).json({ success: false, message: info.message });
    }
    req.login(user, async (err) => {
      if (err) return next(err);

      // Аудит-лог входу
      await AuditLog.log({
        userId: user._id,
        action: 'login',
        category: 'auth',
        level: 'info',
        message: `Вхід у систему: ${user.email}`,
        ip: req.ip,
      });

      res.json({
        success: true,
        user: { id: user._id, email: user.email, name: user.name, role: user.role },
      });
    });
  })(req, res, next);
});

/**
 * POST /api/auth/logout
 * Вихід із системи (знищення сесії).
 */
router.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) return res.status(500).json({ success: false, message: 'Помилка виходу' });
    res.json({ success: true, message: 'Вихід виконано' });
  });
});

/**
 * GET /api/auth/me
 * Повертає дані поточного авторизованого користувача.
 */
router.get('/me', isAuthenticated, (req, res) => {
  res.json({
    success: true,
    user: {
      id: req.user._id,
      email: req.user.email,
      name: req.user.name,
      role: req.user.role,
      mailSettings: {
        host: req.user.mailSettings.host,
        port: req.user.mailSettings.port,
        user: req.user.mailSettings.user,
        tls: req.user.mailSettings.tls,
        configured: !!req.user.mailSettings.host,
      },
    },
  });
});

/**
 * PUT /api/auth/mail-settings
 * Оновлення IMAP-налаштувань поштової скриньки.
 * Тіло запиту: { host, port, user, password, tls }
 */
router.put('/mail-settings', isAuthenticated, async (req, res) => {
  try {
    const { host, port, user: mailUser, password, tls } = req.body;

    const user = await User.findById(req.user._id);
    user.mailSettings = {
      host: host || '',
      port: port || 993,
      user: mailUser || '',
      password: password ? encrypt(password) : '',
      tls: tls !== false,
    };

    await user.save();

    res.json({
      success: true,
      message: 'Налаштування пошти збережено',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
module.exports.isAuthenticated = isAuthenticated;
module.exports.isAdmin = isAdmin;
