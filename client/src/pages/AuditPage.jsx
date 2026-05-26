/**
 * Сторінка журналу аудиту — лог усіх подій системи.
 * Відображає таблицю з фільтрацією за категорією,
 * рівнем важливості та пагінацією.
 */

import React, { useState, useEffect } from 'react';
import { auditAPI } from '../services/api.js';

const CATEGORY_LABELS = {
  mail: 'Пошта',
  invoice: 'Рахунки',
  vendor: 'Контрагенти',
  auth: 'Авторизація',
  system: 'Система',
};

const LEVEL_ICONS = {
  info: '🔵',
  success: '🟢',
  warning: '🟠',
  error: '🔴',
};

const LEVEL_LABELS = {
  info: 'Інфо',
  success: 'Успіх',
  warning: 'Увага',
  error: 'Помилка',
};

function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({ category: '', level: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLogs();
  }, [filters, pagination.page]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = { ...filters, page: pagination.page, limit: 30 };
      Object.keys(params).forEach(key => {
        if (!params[key]) delete params[key];
      });
      const res = await auditAPI.getAll(params);
      setLogs(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      console.error('Помилка завантаження логів:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleString('uk-UA', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div>
      <div className="top-bar">
        <h1>Журнал подій ({pagination.total})</h1>
      </div>

      {/* Фільтри */}
      <div className="filters-bar">
        <select
          value={filters.category}
          onChange={(e) => {
            setFilters({ ...filters, category: e.target.value });
            setPagination({ ...pagination, page: 1 });
          }}
        >
          <option value="">Всі категорії</option>
          <option value="mail">Пошта</option>
          <option value="invoice">Рахунки</option>
          <option value="vendor">Контрагенти</option>
          <option value="auth">Авторизація</option>
          <option value="system">Система</option>
        </select>

        <select
          value={filters.level}
          onChange={(e) => {
            setFilters({ ...filters, level: e.target.value });
            setPagination({ ...pagination, page: 1 });
          }}
        >
          <option value="">Всі рівні</option>
          <option value="info">Інфо</option>
          <option value="success">Успіх</option>
          <option value="warning">Увага</option>
          <option value="error">Помилка</option>
        </select>
      </div>

      {/* Таблиця логів */}
      <div className="table-container">
        {loading ? (
          <div className="loading"><div className="spinner"></div>Завантаження...</div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <div className="icon">📋</div>
            <h3>Журнал порожній</h3>
            <p>Записи з'являться після виконання дій у системі</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: 40 }}></th>
                <th>Дата і час</th>
                <th>Категорія</th>
                <th>Подія</th>
                <th>Деталі</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td style={{ textAlign: 'center', fontSize: '1.1rem' }}>
                    {LEVEL_ICONS[log.level] || '⚪'}
                  </td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem', color: '#666' }}>
                    {formatDate(log.createdAt)}
                  </td>
                  <td>
                    <span className={`badge badge-${log.category === 'auth' ? 'new' : log.category === 'mail' ? 'approved' : 'reviewed'}`}>
                      {CATEGORY_LABELS[log.category] || log.category}
                    </span>
                  </td>
                  <td style={{ fontWeight: 500 }}>{log.message}</td>
                  <td style={{ fontSize: '0.8rem', color: '#888', maxWidth: 250, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {log.details && Object.keys(log.details).length > 0
                      ? Object.entries(log.details).map(([k, v]) => `${k}: ${v}`).join(', ')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Пагінація */}
      {pagination.pages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          {Array.from({ length: Math.min(pagination.pages, 10) }, (_, i) => (
            <button
              key={i}
              className={`btn btn-sm ${pagination.page === i + 1 ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setPagination({ ...pagination, page: i + 1 })}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default AuditPage;
