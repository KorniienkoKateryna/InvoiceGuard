/**
 * Сторінка деталей рахунку.
 * Відображає реквізити, верифікацію, класифікацію, картки погодження/
 * оплати, історію змін, а також кнопки дій, доступні згідно з роллю:
 *   - погодити / відхилити — головний бухгалтер та адміністратор;
 *   - позначити оплаченим — будь-який співробітник (лише погоджені).
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { invoicesAPI } from '../services/api.js';
import { canApprove, roleLabel } from '../services/permissions.js';

const STATUS_LABELS = {
  new: 'Новий', reviewed: 'Переглянутий', approved: 'Погоджений',
  paid: 'Оплачений', rejected: 'Відхилений',
};
const ACTION_LABELS = {
  created: 'Створено', status_changed: 'Зміна статусу', approved: 'Погоджено',
  rejected: 'Відхилено', paid: 'Оплачено', edited: 'Відредаговано',
};

function InvoiceDetailPage({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState('');

  const role = user?.role;

  useEffect(() => { loadInvoice(); }, [id]);

  const loadInvoice = async () => {
    try {
      const res = await invoicesAPI.getById(id);
      setInvoice(res.data.data);
    } catch {
      navigate('/invoices');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setActionError('');
    try {
      await invoicesAPI.updateStatus(id, newStatus);
      loadInvoice();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Помилка зміни статусу');
    }
  };

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString('uk-UA') : '—';
  const fmtDateTime = (d) => d ? new Date(d).toLocaleString('uk-UA') : '—';

  if (loading) return <div className="loading"><div className="spinner"></div></div>;
  if (!invoice) return null;

  const v = invoice.verification || {};
  const history = [...(invoice.history || [])].sort((a, b) => new Date(a.at) - new Date(b.at));
  const canApproveActions = canApprove(role);

  return (
    <div>
      <div className="top-bar">
        <h1>Рахунок #{invoice.invoiceNumber || '—'}</h1>
        <button className="btn btn-secondary" onClick={() => navigate('/invoices')}>
          ← Назад до списку
        </button>
      </div>

      <div className="invoice-detail">
        <h3 style={{ marginBottom: 16, color: 'var(--text-heading)' }}>Основна інформація</h3>
        <div className="detail-grid">
          <div className="detail-item"><label>Відправник</label><div className="value">{invoice.emailFrom}</div></div>
          <div className="detail-item"><label>Тема листа</label><div className="value">{invoice.emailSubject || '—'}</div></div>
          <div className="detail-item">
            <label>Сума</label>
            <div className="value" style={{ fontSize: '1.3rem', color: 'var(--text-heading)' }}>
              {invoice.amount.toLocaleString('uk-UA')} {invoice.currency}
            </div>
          </div>
          <div className="detail-item"><label>Дата оплати</label><div className="value">{fmtDate(invoice.dueDate)}</div></div>
          <div className="detail-item"><label>Контрагент</label><div className="value">{invoice.vendorName || '—'}</div></div>
          <div className="detail-item"><label>ЄДРПОУ</label><div className="value">{invoice.vendorEdrpou || '—'}</div></div>
          <div className="detail-item"><label>IBAN</label><div className="value" style={{ fontSize: '0.85rem' }}>{invoice.vendorIban || '—'}</div></div>
          <div className="detail-item"><label>Категорія</label><div className="value">{invoice.category}</div></div>
        </div>

        {invoice.description && (
          <div style={{ marginTop: 16 }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Призначення платежу</label>
            <p style={{ marginTop: 4 }}>{invoice.description}</p>
          </div>
        )}

        <h3 style={{ marginTop: 24, marginBottom: 12, color: 'var(--text-heading)' }}>Верифікація відправника</h3>
        <div className="verification-row">
          <div className={`verify-badge ${v.spf === 'pass' ? 'pass' : v.spf === 'none' ? 'none' : 'fail'}`}>SPF: {v.spf || 'none'}</div>
          <div className={`verify-badge ${v.dkim === 'pass' ? 'pass' : v.dkim === 'none' ? 'none' : 'fail'}`}>DKIM: {v.dkim || 'none'}</div>
          <div className={`verify-badge ${v.dmarc === 'pass' ? 'pass' : v.dmarc === 'none' ? 'none' : 'fail'}`}>DMARC: {v.dmarc || 'none'}</div>
          <div className={`verify-badge ${v.whitelistMatch ? 'pass' : 'none'}`}>Whitelist: {v.whitelistMatch ? 'Так' : 'Ні'}</div>
        </div>
        <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Trust Score:</span>
          <div style={{ width: 200, height: 8, background: '#e0e0e0', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: `${v.trustScore || 0}%`, height: '100%',
              background: (v.trustScore >= 70) ? '#2e7d32' : (v.trustScore >= 40) ? '#e65100' : '#c62828', borderRadius: 4 }} />
          </div>
          <span style={{ fontWeight: 600 }}>{v.trustScore || 0}%</span>
        </div>

        {/* Статус та дії */}
        <h3 style={{ marginTop: 24, marginBottom: 12, color: 'var(--text-heading)' }}>Статус та дії</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span>Поточний статус: </span>
          <span className={`badge badge-${invoice.status}`} style={{ fontSize: '0.9rem' }}>
            {STATUS_LABELS[invoice.status] || invoice.status}
          </span>
          <span className={`badge badge-${invoice.riskLevel}`}>
            Ризик: {invoice.riskLevel === 'high' ? 'Високий' : invoice.riskLevel === 'medium' ? 'Середній' : 'Низький'}
          </span>
        </div>

        {actionError && <div className="alert alert-error" style={{ marginTop: 12 }}>{actionError}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
          {canApproveActions && invoice.status === 'new' && (
            <button className="btn btn-secondary" onClick={() => handleStatusChange('reviewed')}>Позначити як переглянутий</button>
          )}
          {canApproveActions && (invoice.status === 'new' || invoice.status === 'reviewed') && (
            <button className="btn btn-primary" onClick={() => handleStatusChange('approved')}>✓ Погодити</button>
          )}
          {invoice.status === 'approved' && (
            <button className="btn btn-primary" onClick={() => handleStatusChange('paid')}>💳 Позначити оплаченим</button>
          )}
          {canApproveActions && invoice.status !== 'rejected' && invoice.status !== 'paid' && (
            <button className="btn btn-danger" onClick={() => handleStatusChange('rejected')}>✕ Відхилити</button>
          )}
        </div>

        {/* Підказка для бухгалтера без прав погодження */}
        {!canApproveActions && (invoice.status === 'new' || invoice.status === 'reviewed') && (
          <p style={{ marginTop: 10, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Рахунок очікує погодження головним бухгалтером. Ваша роль ({roleLabel(role)}) дозволяє оплату лише після погодження.
          </p>
        )}

        {/* Картки погодження / оплати */}
        {(invoice.approvedAt || invoice.rejectedAt || invoice.paidAt) && (
          <div className="detail-grid" style={{ marginTop: 16 }}>
            {invoice.approvedAt && (
              <div className="detail-item">
                <label>Погоджено</label>
                <div className="value">{invoice.approvedBy?.name || '—'} · {fmtDateTime(invoice.approvedAt)}</div>
              </div>
            )}
            {invoice.rejectedAt && (
              <div className="detail-item">
                <label>Відхилено</label>
                <div className="value">{invoice.rejectedBy?.name || '—'} · {fmtDateTime(invoice.rejectedAt)}</div>
              </div>
            )}
            {invoice.paidAt && (
              <div className="detail-item">
                <label>Оплачено</label>
                <div className="value">{invoice.paidBy?.name || '—'} · {fmtDateTime(invoice.paidAt)}</div>
              </div>
            )}
          </div>
        )}

        {/* Історія змін */}
        <h3 style={{ marginTop: 24, marginBottom: 12, color: 'var(--text-heading)' }}>Історія змін</h3>
        {history.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Записів історії немає.</p>
        ) : (
          <div style={{ borderLeft: '2px solid var(--border-color)', paddingLeft: 16 }}>
            {history.map((h, i) => (
              <div key={i} style={{ marginBottom: 14, position: 'relative' }}>
                <div style={{ position: 'absolute', left: -22, top: 4, width: 10, height: 10,
                  borderRadius: '50%', background: 'var(--text-heading)' }} />
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  {ACTION_LABELS[h.action] || h.action}
                  {h.fromStatus && h.toStatus && h.fromStatus !== h.toStatus && (
                    <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
                      {' '}({STATUS_LABELS[h.fromStatus] || h.fromStatus} → {STATUS_LABELS[h.toStatus] || h.toStatus})
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  {fmtDateTime(h.at)} · {h.byName || '—'}{h.byRole && h.byRole !== 'system' ? ` (${roleLabel(h.byRole)})` : ''}
                </div>
                {h.note && <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{h.note}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default InvoiceDetailPage;
