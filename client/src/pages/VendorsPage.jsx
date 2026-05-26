/**
 * Сторінка управління контрагентами.
 * CRUD-інтерфейс: список, додавання, редагування, видалення
 * постачальників із whitelist email-доменів.
 */

import React, { useState, useEffect } from 'react';
import { vendorsAPI } from '../services/api.js';

function VendorsPage() {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editVendor, setEditVendor] = useState(null);
  const [form, setForm] = useState({
    name: '', edrpou: '', iban: '', emailDomains: '', trusted: false, category: 'Інше',
  });
  const [error, setError] = useState('');

  useEffect(() => { loadVendors(); }, []);

  const loadVendors = async () => {
    try {
      const res = await vendorsAPI.getAll();
      setVendors(res.data.data);
    } catch {} finally { setLoading(false); }
  };

  const openCreateModal = () => {
    setEditVendor(null);
    setForm({ name: '', edrpou: '', iban: '', emailDomains: '', trusted: false, category: 'Інше' });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (vendor) => {
    setEditVendor(vendor);
    setForm({
      name: vendor.name,
      edrpou: vendor.edrpou || '',
      iban: vendor.iban || '',
      emailDomains: (vendor.emailDomains || []).join(', '),
      trusted: vendor.trusted,
      category: vendor.category || 'Інше',
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = {
        ...form,
        emailDomains: form.emailDomains.split(',').map(d => d.trim()).filter(Boolean),
      };

      if (editVendor) {
        await vendorsAPI.update(editVendor._id, data);
      } else {
        await vendorsAPI.create(data);
      }
      setShowModal(false);
      loadVendors();
    } catch (err) {
      setError(err.response?.data?.message || 'Помилка збереження');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Видалити контрагента "${name}"?`)) return;
    try {
      await vendorsAPI.delete(id);
      loadVendors();
    } catch {}
  };

  return (
    <div>
      <div className="top-bar">
        <h1>Контрагенти ({vendors.length})</h1>
        <button className="btn btn-primary" onClick={openCreateModal}>
          + Додати контрагента
        </button>
      </div>

      <div className="table-container">
        {loading ? (
          <div className="loading"><div className="spinner"></div></div>
        ) : vendors.length === 0 ? (
          <div className="loading">Контрагентів не додано</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Назва</th>
                <th>ЄДРПОУ</th>
                <th>IBAN</th>
                <th>Email-домени</th>
                <th>Категорія</th>
                <th>Довірений</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v._id}>
                  <td style={{ fontWeight: 500 }}>{v.name}</td>
                  <td>{v.edrpou || '—'}</td>
                  <td style={{ fontSize: '0.82rem' }}>{v.iban || '—'}</td>
                  <td>{(v.emailDomains || []).join(', ') || '—'}</td>
                  <td>{v.category}</td>
                  <td>
                    <span className={`badge ${v.trusted ? 'badge-low' : 'badge-medium'}`}>
                      {v.trusted ? 'Так' : 'Ні'}
                    </span>
                  </td>
                  <td>
                    <button className="btn btn-sm btn-secondary" onClick={() => openEditModal(v)}>
                      Редагувати
                    </button>
                    {' '}
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(v._id, v.name)}>
                      Видалити
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Модальне вікно */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editVendor ? 'Редагувати контрагента' : 'Новий контрагент'}</h2>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Назва компанії *</label>
                <input
                  value={form.name} required
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Код ЄДРПОУ</label>
                <input
                  value={form.edrpou} placeholder="12345678" maxLength={8}
                  onChange={(e) => setForm({ ...form, edrpou: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>IBAN</label>
                <input
                  value={form.iban} placeholder="UA..."
                  onChange={(e) => setForm({ ...form, iban: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Email-домени (через кому)</label>
                <input
                  value={form.emailDomains} placeholder="company.com, billing.company.com"
                  onChange={(e) => setForm({ ...form, emailDomains: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Категорія</label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  <option>Оренда</option>
                  <option>Комунальні послуги</option>
                  <option>Зв'язок та Інтернет</option>
                  <option>Закупівля товарів</option>
                  <option>Послуги</option>
                  <option>Транспорт</option>
                  <option>Реклама</option>
                  <option>Інше</option>
                </select>
              </div>
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox" checked={form.trusted}
                    onChange={(e) => setForm({ ...form, trusted: e.target.checked })}
                  />
                  Довірений контрагент (whitelist)
                </label>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Скасувати
                </button>
                <button type="submit" className="btn btn-primary">
                  {editVendor ? 'Зберегти зміни' : 'Додати'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default VendorsPage;
