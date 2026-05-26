/**
 * Сторінка списку рахунків з фільтрацією та пагінацією.
 * Відображає таблицю рахунків із бейджами статусу,
 * рівня ризику та Trust Score.
 * Пошук — серверний (повнотекстовий індекс MongoDB).
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoicesAPI } from '../services/api.js';

function InvoicesPage() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters] = useState({
    status: '', category: '', riskLevel: '', sortBy: 'receivedAt', sortOrder: 'desc',
  });
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);

  // Debounce пошуку — чекаємо 400мс після введення
  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(search), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadInvoices();
  }, [filters, pagination.page, searchDebounced]);

  const loadInvoices = async () => {
    setLoading(true);
    try {
      const params = { ...filters, page: pagination.page, limit: 15 };
      if (searchDebounced.trim()) {
        params.search = searchDebounced.trim();
      }
      // Видаляємо порожні фільтри
      Object.keys(params).forEach(key => {
        if (!params[key]) delete params[key];
      });
      const res = await invoicesAPI.getAll(params);
      setInvoices(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      console.error('Помилка завантаження рахунків:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('uk-UA');
  };

  const formatAmount = (amount, currency) => {
    return `${amount.toLocaleString('uk-UA')} ${currency || 'грн'}`;
  };

  const getTrustClass = (score) => {
    if (score >= 70) return 'high';
    if (score >= 40) return 'medium';
    return 'low';
  };

  const handleClearAll = async () => {
    if (!window.confirm(`Видалити всі ${pagination.total} рахунків? Цю дію неможливо скасувати.`)) {
      return;
    }
    setClearing(true);
    try {
      const res = await invoicesAPI.clearAll();
      alert(res.data.message);
      setPagination({ ...pagination, page: 1 });
      loadInvoices();
    } catch (err) {
      alert('Помилка очищення: ' + (err.response?.data?.message || err.message));
    } finally {
      setClearing(false);
    }
  };

  return (
    <div>
      <div className="top-bar">
        <h1>Рахунки ({pagination.total})</h1>
        {pagination.total > 0 && (
          <button
            className="btn btn-danger"
            onClick={handleClearAll}
            disabled={clearing}
            style={{ marginLeft: 'auto' }}
          >
            {clearing ? 'Очищення...' : 'Очистити все'}
          </button>
        )}
      </div>

      {/* Пошук та фільтри */}
      <div className="filters-bar">
        <input
          type="text"
          placeholder="Пошук за назвою, email, номером..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPagination(p => ({ ...p, page: 1 }));
          }}
          style={{ minWidth: 260 }}
        />
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">Всі статуси</option>
          <option value="new">Нові</option>
          <option value="reviewed">Переглянуті</option>
          <option value="approved">Погоджені</option>
          <option value="paid">Оплачені</option>
          <option value="rejected">Відхилені</option>
        </select>

        <select
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
        >
          <option value="">Всі категорії</option>
          <option value="Оренда">Оренда</option>
          <option value="Комунальні послуги">Комунальні послуги</option>
          <option value="Зв'язок та Інтернет">Зв'язок та Інтернет</option>
          <option value="Закупівля товарів">Закупівля товарів</option>
          <option value="Послуги">Послуги</option>
          <option value="Транспорт">Транспорт</option>
          <option value="Реклама">Реклама</option>
          <option value="Інше">Інше</option>
        </select>

        <select
          value={filters.riskLevel}
          onChange={(e) => setFilters({ ...filters, riskLevel: e.target.value })}
        >
          <option value="">Всі рівні ризику</option>
          <option value="high">Високий</option>
          <option value="medium">Середній</option>
          <option value="low">Низький</option>
        </select>

        <select
          value={filters.sortBy}
          onChange={(e) => setFilters({ ...filters, sortBy: e.target.value })}
        >
          <option value="receivedAt">За датою</option>
          <option value="amount">За сумою</option>
          <option value="verification.trustScore">За Trust Score</option>
        </select>
      </div>

      {/* Таблиця рахунків */}
      <div className="table-container">
        {loading ? (
          <div className="loading"><div className="spinner"></div>Завантаження...</div>
        ) : invoices.length === 0 ? (
          <div className="empty-state">
            <div className="icon">📋</div>
            <h3>Рахунків не знайдено</h3>
            <p>Спробуйте змінити фільтри або завантажити пошту</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Відправник</th>
                <th>Сума</th>
                <th>Категорія</th>
                <th>Статус</th>
                <th>Ризик</th>
                <th>Trust Score</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr
                  key={inv._id}
                  onClick={() => navigate(`/invoices/${inv._id}`)}
                  style={{ cursor: 'pointer' }}
                >
                  <td>{formatDate(inv.receivedAt)}</td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{inv.vendorName || inv.emailFrom}</div>
                    <div style={{ fontSize: '0.8rem', color: '#999' }}>{inv.emailSubject}</div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{formatAmount(inv.amount, inv.currency)}</td>
                  <td>{inv.category}</td>
                  <td>
                    <span className={`badge badge-${inv.status}`}>
                      {inv.status === 'new' ? 'Новий' :
                       inv.status === 'reviewed' ? 'Переглянутий' :
                       inv.status === 'approved' ? 'Погоджений' :
                       inv.status === 'paid' ? 'Оплачений' : 'Відхилений'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${inv.riskLevel}`}>
                      {inv.riskLevel === 'high' ? 'Високий' :
                       inv.riskLevel === 'medium' ? 'Середній' : 'Низький'}
                    </span>
                  </td>
                  <td>
                    <span className={`trust-score ${getTrustClass(inv.verification?.trustScore)}`}>
                      {inv.verification?.trustScore || 0}%
                    </span>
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

export default InvoicesPage;
