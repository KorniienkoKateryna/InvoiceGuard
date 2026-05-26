/**
 * Конфігурація Passport.js для локальної аутентифікації.
 * Використовує стратегію Local Strategy з перевіркою
 * email + пароль через bcrypt.
 */

const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const User = require('../models/User');

// Локальна стратегія: автентифікація за email та паролем
passport.use(new LocalStrategy(
  {
    usernameField: 'email',
    passwordField: 'password',
  },
  async (email, password, done) => {
    try {
      const user = await User.findOne({ email: email.toLowerCase() });

      if (!user) {
        return done(null, false, { message: 'Користувача з таким email не знайдено' });
      }

      const isMatch = await user.comparePassword(password);

      if (!isMatch) {
        return done(null, false, { message: 'Невірний пароль' });
      }

      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }
));

// Серіалізація: зберігаємо лише id у сесії
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Десеріалізація: відновлюємо користувача з бази за id
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).select('-passwordHash');
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

module.exports = passport;
