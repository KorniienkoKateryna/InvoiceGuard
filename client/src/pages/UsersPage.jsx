/**
 * Сторінка управління користувачами (лише для адміністратора).
 * Дозволяє переглядати список облікових записів, створювати нових
 * користувачів, призначати роль (Адміністратор / Головний бухгалтер /
 * Бухгалтер), скидати пароль та видаляти. Доступ обмежено роллю admin.
 */

import React, { useState, useEffect } from 'react';
import { usersAPI } from '../services/api.js';
import { roleLabel } from '../services/permissions.js';

const ROLES = [
  { value: 'admin', label: 'Адміністратор' },
  { value: 'chief_accountant', label: 'Головний бухгалтер' },
  { value: 'accountant', label: 'Бухгалтер' },
];

function roleBadgeClass(role) {
  if (role === 'admin') return 'badge-approved';
  if (role === 'chief_accountant') return 'badge-reviewed';
  return 'badge-new';
}

function UsersPage({ user }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState({ email: '', name: '', password: '', role: 'accountant' });
  const [error, setError] = useState('');

  const myId = user?.id || user?._id;

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    try {
      const res = await usersAPI.getAll();
      setUsers(res.data.data);
    } catch (e) {
      setError(e.response?.data?.message || 'Помилка завантаження');
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditUser(null);
    setForm({ email: '', name: '', password: '', role: 'accountant' });
    setError('');
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditUser(u);
    setForm({ email: u.email, name: u.name, password: '', role: u.role });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editUser) {
        const data = { name: form.name, role: form.role };
        if (form.password) data.password = form.password;
        await usersAPI.update(editUser._id, data);
      } else {
        await usersAPI.create(form);
      }
      setShowModal(false);
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'Помилка збереження');
    }
  };

  const changeRole = async (u, role) => {
    try {
      await usersAPI.update(u._id, { role });
      loadUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Не вдалося змінити роль');
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Видалити користувача "${u.email}"? Дію не можна скасувати.`)) return;
    try {
      await usersAPI.delete(u._id);
      loadUsers();
    } catch (err) {
      alert(err.response?.data?.message || 'Не вдалося видалити');
    }
  };

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString('uk-UA') : '—';

  return (
    <div>
      <div className="top-bar">
        <h1>Користувачі ({users.length})</h1>
        <button className="btn btn-primary" onClick={openCreate}>+ Додати користувача</button>
      </div>

      {error && !showModal && <div className="alert alert-error">{error}</div>}

      <div className="table-container">
        {loading ? (
          <div className="loading"><div className="spinner"></div></div>
        ) : users.length === 0 ? (
          <div className="loading">Користувачів не знайдено</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Email</th>
                <th>Ім'я</th>
                <th>Роль</th>
                <th>Змінити роль</th>
                <th>Створено</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = String(u._id) === String(myId);
                return (
                  <tr key={u._id}>
                    <td style={{ fontWeight: 500 }}>
                      {u.email}{isSelf && <span style={{ color: 'var(--text-muted)' }}> (ви)</span>}
                    </td>
                    <td>{u.name}</td>
                    <td>
                      <span className={`badge ${roleBadgeClass(u.role)}`}>{roleLabel(u.role)}</span>
                    </td>
                    <td>
                      <select
                        value={u.role === 'user' ? 'accountant' : u.role}
                        disabled={isSelf}
                        onChange={(e) => changeRole(u, e.target.value)}
                        title={isSelf ? 'Не можна змінити власну роль' : ''}
                        style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid var(--border-input)' }}
                      >
                        {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                      </select>
                    </td>
                    <td>{fmtDate(u.createdAt)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(u)}>Редагувати</button>
                      {' '}
                      <button className="btn btn-sm btn-danger" onClick={() => handleDelete(u)}
                        disabled={isSelf} title={isSelf ? 'Не можна видалити власний акаунт' : ''}>
                        Видалити
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editUser ? 'Редагувати користувача' : 'Новий користувач'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Email *</label>
                <input type="email" value={form.email} required disabled={!!editUser}
                  placeholder="user@example.com"
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Ім'я *</label>
                <input value={form.name} required placeholder="Прізвище Ім'я"
                  onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label>{editUser ? 'Новий пароль (порожньо — не змінювати)' : 'Пароль *'}</label>
                <input type="password" value={form.password} required={!editUser} minLength={6}
                  placeholder="Мінімум 6 символів"
                  onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Роль</label>
                <select value={form.role}
                  disabled={!!editUser && String(editUser._id) === String(myId)}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Скасувати</button>
                <button type="submit" className="btn btn-primary">{editUser ? 'Зберегти зміни' : 'Створити'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default UsersPage;
