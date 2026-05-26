/**
 * Маршрути управління користувачами системи.
 * Доступні ЛИШЕ адміністраторам (middleware isAdmin).
 * CRUD-операції: список, створення, оновлення (ім'я / роль / пароль),
 * видалення облікових записів. Усі дії фіксуються у журналі аудиту.
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { isAdmin } = require('./auth');

// Усі маршрути цього файлу — лише для адміністратора
router.use(isAdmin);

// Безпечне подання користувача (без хешу пароля)
function publicUser(u) {
  return {
    _id: u._id,
    email: u.email,
    name: u.name,
    role: u.role,
    mailConfigured: !!(u.mailSettings && u.mailSettings.host),
    createdAt: u.createdAt,
  };
}

async function log(req, action, message, targetId, level = 'info') {
  try {
    await AuditLog.create({
      userId: req.user._id,
      action,
      category: 'auth',
      message,
      targetId: targetId || null,
      targetType: 'User',
      level,
      ip: req.ip,
    });
  } catch (e) { /* журнал не має блокувати основну операцію */ }
}

/**
 * GET /api/users
 * Список усіх користувачів системи.
 */
router.get('/', async (req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, data: users.map(publicUser) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * POST /api/users
 * Створення нового користувача адміністратором.
 * Тіло: { email, password, name, role }
 */
router.post('/', async (req, res) => {
  try {
    const { email, password, name, role } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ success: false, message: 'Email, пароль та ім’я є обов’язковими' });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Пароль має містити щонайменше 6 символів' });
    }
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(400).json({ success: false, message: 'Користувач з таким email вже існує' });
    }
    const user = new User({
      email,
      passwordHash: password, // хешується у pre-save hook
      name,
      role: role === 'admin' ? 'admin' : 'user',
    });
    await user.save();
    await log(req, 'user_created', `Створено користувача ${user.email} (роль: ${user.role})`, user._id, 'success');
    res.status(201).json({ success: true, data: publicUser(user) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * PUT /api/users/:id
 * Оновлення користувача: ім'я, роль, (опційно) новий пароль.
 * Тіло: { name?, role?, password? }
 */
router.put('/:id', async (req, res) => {
  try {
    const { name, role, password } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Користувача не знайдено' });

    const isSelf = String(user._id) === String(req.user._id);

    // Захист: адміністратор не може зняти роль admin сам із себе (щоб не втратити доступ)
    if (isSelf && role && role !== 'admin') {
      return res.status(400).json({ success: false, message: 'Не можна зняти роль адміністратора із власного облікового запису' });
    }

    let roleChanged = false;
    if (typeof name === 'string' && name.trim()) user.name = name.trim();
    if (role === 'admin' || role === 'user') {
      roleChanged = user.role !== role;
      user.role = role;
    }
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Пароль має містити щонайменше 6 символів' });
      }
      user.passwordHash = password; // перехешується у pre-save hook
    }
    await user.save();

    if (roleChanged) {
      await log(req, 'user_role_changed', `Змінено роль користувача ${user.email} на "${user.role}"`, user._id, 'warning');
    } else {
      await log(req, 'user_updated', `Оновлено користувача ${user.email}`, user._id, 'info');
    }
    res.json({ success: true, data: publicUser(user) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/**
 * DELETE /api/users/:id
 * Видалення користувача (крім самого себе).
 */
router.delete('/:id', async (req, res) => {
  try {
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'Не можна видалити власний обліковий запис' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Користувача не знайдено' });

    const email = user.email;
    await user.deleteOne();
    await log(req, 'user_deleted', `Видалено користувача ${email}`, req.params.id, 'warning');
    res.json({ success: true, message: 'Користувача видалено' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
