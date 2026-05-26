/**
 * Сторінка аутентифікації.
 * Реалізує форми входу та реєстрації
 * з валідацією полів та обробкою помилок.
 */

import React, { useState } from 'react';
import { authAPI } from '../services/api.js';

function LoginPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let res;
      if (isRegister) {
        res = await authAPI.register(form);
      } else {
        res = await authAPI.login({ email: form.email, password: form.password });
      }
      onLogin(res.data.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Помилка з\'єднання з сервером');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>InvoiceGuard</h1>
        <p>Інтелектуальна система обробки листів-рахунків</p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="form-group">
              <label>Ім'я</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ваше ім'я"
                required
              />
            </div>
          )}
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="email@example.com"
              required
            />
          </div>
          <div className="form-group">
            <label>Пароль</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Введіть пароль"
              required
              minLength={6}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
            disabled={loading}
          >
            {loading ? 'Зачекайте...' : isRegister ? 'Зареєструватися' : 'Увійти'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: 20 }}>
          <button
            onClick={() => { setIsRegister(!isRegister); setError(''); }}
            style={{ background: 'none', border: 'none', color: '#1a237e', cursor: 'pointer' }}
          >
            {isRegister ? 'Вже є акаунт? Увійти' : 'Немає акаунту? Зареєструватися'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
