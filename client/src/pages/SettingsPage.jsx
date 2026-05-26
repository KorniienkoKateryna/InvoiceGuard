/**
 * Сторінка налаштувань.
 * Конфігурація IMAP-підключення до поштової скриньки,
 * перевірка з'єднання.
 */

import React, { useState, useEffect } from 'react';
import { authAPI, mailAPI } from '../services/api.js';

function SettingsPage({ user }) {
  const [form, setForm] = useState({
    host: '', port: 993, user: '', password: '', tls: true,
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    // Завантажуємо поточні налаштування
    authAPI.getMe().then(res => {
      const ms = res.data.user.mailSettings || {};
      setForm({
        host: ms.host || '',
        port: ms.port || 993,
        user: ms.user || '',
        password: '',
        tls: ms.tls !== false,
      });
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await authAPI.updateMailSettings(form);
      setMessage({ type: 'success', text: 'Налаштування збережено' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Помилка збереження' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setMessage(null);
    try {
      const res = await mailAPI.testConnection(form);
      setMessage({
        type: res.data.connected ? 'success' : 'error',
        text: res.data.message,
      });
    } catch (err) {
      setMessage({ type: 'error', text: 'Помилка перевірки з\'єднання' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div>
      <div className="top-bar">
        <h1>Налаштування</h1>
      </div>

      <div className="invoice-detail" style={{ maxWidth: 600 }}>
        <h3 style={{ marginBottom: 20, color: '#1a237e' }}>
          Підключення до поштової скриньки (IMAP)
        </h3>

        {message && (
          <div className={`alert alert-${message.type}`}>{message.text}</div>
        )}

        <form onSubmit={handleSave}>
          <div className="form-group">
            <label>IMAP-сервер</label>
            <input
              value={form.host}
              onChange={(e) => setForm({ ...form, host: e.target.value })}
              placeholder="imap.gmail.com"
            />
          </div>
          <div className="form-group">
            <label>Порт</label>
            <input
              type="number" value={form.port}
              onChange={(e) => setForm({ ...form, port: parseInt(e.target.value) })}
            />
          </div>
          <div className="form-group">
            <label>Email / Логін</label>
            <input
              value={form.user}
              onChange={(e) => setForm({ ...form, user: e.target.value })}
              placeholder="your-email@gmail.com"
            />
          </div>
          <div className="form-group">
            <label>Пароль додатку</label>
            <input
              type="password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Введіть пароль або App Password"
            />
          </div>
          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox" checked={form.tls}
                onChange={(e) => setForm({ ...form, tls: e.target.checked })}
              />
              Використовувати TLS (рекомендовано)
            </label>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 24 }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Збереження...' : 'Зберегти'}
            </button>
            <button
              type="button" className="btn btn-secondary"
              onClick={handleTest} disabled={testing}
            >
              {testing ? 'Перевірка...' : 'Перевірити з\'єднання'}
            </button>
          </div>
        </form>

        <div style={{ marginTop: 32, padding: 16, background: '#f5f5f5', borderRadius: 8 }}>
          <h4 style={{ marginBottom: 8, fontSize: '0.9rem' }}>Підказка для Gmail:</h4>
          <ol style={{ paddingLeft: 20, fontSize: '0.85rem', color: '#666', lineHeight: 1.8 }}>
            <li>Увімкніть IMAP у налаштуваннях Gmail</li>
            <li>Увімкніть двофакторну аутентифікацію</li>
            <li>Створіть «Пароль додатку» (App Password)</li>
            <li>Використовуйте сервер: imap.gmail.com, порт: 993</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
