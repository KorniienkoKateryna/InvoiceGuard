/**
 * Сторінка платіжного календаря.
 * Відображає рахунки на сітці місяця за датою оплати (dueDate) з кольоровими
 * маркерами за рівнем терміновості, фільтром за статусом та навігацією по місяцях.
 * Колонки використовують minmax(0,1fr), тож сітка завжди вписується в ширину
 * сторінки, а довгі підписи акуратно обрізаються.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoicesAPI } from '../services/api.js';

const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
                'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
const URG = {
  overdue: { c: '#dc2626', bg: '#fef2f2', t: 'Прострочені' },
  urgent: { c: '#ea580c', bg: '#fff7ed', t: 'Термінові' },
  planned: { c: '#2563eb', bg: '#eff6ff', t: 'Планові' },
  paid: { c: '#16a34a', bg: '#f0fdf4', t: 'Оплачені' },
};

function CalendarPage() {
  const navigate = useNavigate();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => { load(); }, [year, month]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await invoicesAPI.calendar(year, month);
      setInvoices(res.data.data || []);
    } catch { setInvoices([]); } finally { setLoading(false); }
  };

  const prevMonth = () => { if (month === 1) { setYear(year - 1); setMonth(12); } else setMonth(month - 1); };
  const nextMonth = () => { if (month === 12) { setYear(year + 1); setMonth(1); } else setMonth(month + 1); };

  const shown = invoices.filter((i) => filter === 'all' || i.urgency === filter);
  const byDay = {};
  for (const inv of shown) {
    const dd = new Date(inv.dueDate).getDate();
    (byDay[dd] = byDay[dd] || []).push(inv);
  }

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstOffset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < firstOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const totalAmount = shown.reduce((s, i) => s + (i.amount || 0), 0);
  const overdue = invoices.filter((i) => i.urgency === 'overdue').length;
  const isToday = (d) => d && today.getFullYear() === year && today.getMonth() + 1 === month && today.getDate() === d;
  const fmt = (n) => (n || 0).toLocaleString('uk-UA');

  const cellStyle = (d, weekend) => ({
    minHeight: 116, display: 'flex', flexDirection: 'column', overflow: 'hidden',
    border: '1px solid var(--border-color)', borderRadius: 10, padding: '6px 6px 4px',
    background: !d ? 'var(--bg-table-header)' : isToday(d) ? 'rgba(37,99,235,0.16)' : weekend ? 'var(--bg-table-header)' : 'var(--bg-input)',
    boxShadow: d ? 'var(--shadow-card)' : 'none',
  });

  const btn = { padding: '8px 14px', borderRadius: 8, border: '1px solid var(--border-input)',
    background: 'var(--bg-input)', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.9rem' };

  return (
    <div>
      <div className="top-bar">
        <h1>Платіжний календар</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}
          style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border-input)', background: 'var(--bg-input)', color: 'var(--text-primary)' }}>
          <option value="all">Усі рахунки</option>
          <option value="overdue">Прострочені</option>
          <option value="urgent">Термінові</option>
          <option value="planned">Планові</option>
          <option value="paid">Оплачені</option>
        </select>
      </div>

      {/* Панель навігації та зведення */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button style={btn} onClick={prevMonth}>←</button>
          <div style={{ minWidth: 190, textAlign: 'center', fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-heading)' }}>
            {MONTHS[month - 1]} {year}
          </div>
          <button style={btn} onClick={nextMonth}>→</button>
        </div>
        <div style={{ display: 'flex', gap: 18, fontSize: '0.85rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
          <span>Рахунків: <b style={{ color: 'var(--text-primary)' }}>{shown.length}</b></span>
          <span>Сума: <b style={{ color: 'var(--text-primary)' }}>{fmt(totalAmount)} грн</b></span>
          {overdue > 0 && <span style={{ color: '#dc2626' }}>Прострочених: <b>{overdue}</b></span>}
        </div>
      </div>

      {/* Легенда */}
      <div style={{ display: 'flex', gap: 18, marginBottom: 12, flexWrap: 'wrap' }}>
        {Object.values(URG).map((u) => (
          <span key={u.t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            <span style={{ width: 11, height: 11, borderRadius: '50%', background: u.c }} /> {u.t}
          </span>
        ))}
      </div>

      {loading ? (
        <div className="loading"><div className="spinner"></div></div>
      ) : (
        <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 12, boxShadow: 'var(--shadow-card)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, marginBottom: 8 }}>
            {WD.map((w, i) => (
              <div key={w} style={{ textAlign: 'center', fontWeight: 600, fontSize: '0.8rem',
                color: i >= 5 ? '#94a3b8' : 'var(--text-secondary)', padding: '2px 0' }}>{w}</div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
            {cells.map((d, idx) => {
              const weekend = idx % 7 >= 5;
              const items = d ? (byDay[d] || []) : [];
              return (
                <div key={idx} style={cellStyle(d, weekend)}>
                  {d && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                        <span style={{
                          fontSize: '0.78rem', fontWeight: 600,
                          color: isToday(d) ? '#fff' : 'var(--text-muted)',
                          background: isToday(d) ? '#2563eb' : 'transparent',
                          borderRadius: '50%', width: 20, height: 20, lineHeight: '20px', textAlign: 'center',
                        }}>{d}</span>
                        {items.length > 0 && (
                          <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>{items.length}</span>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3, overflow: 'hidden' }}>
                        {items.slice(0, 3).map((inv) => {
                          const u = URG[inv.urgency] || URG.planned;
                          return (
                            <div key={inv._id} onClick={() => navigate(`/invoices/${inv._id}`)}
                              title={`${inv.vendorName} — ${fmt(inv.amount)} ${inv.currency} (${u.t.toLowerCase()})`}
                              style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer',
                                background: u.bg, borderRadius: 5, padding: '2px 5px', minWidth: 0 }}>
                              <span style={{ flex: '0 0 auto', width: 7, height: 7, borderRadius: '50%', background: u.c }} />
                              <span style={{ flex: 1, minWidth: 0, fontSize: '0.7rem', color: '#0f172a',
                                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {fmt(inv.amount)} {inv.currency} · {inv.vendorName || '—'}
                              </span>
                            </div>
                          );
                        })}
                        {items.length > 3 && (
                          <span style={{ fontSize: '0.66rem', color: '#2563eb', paddingLeft: 2 }}>+{items.length - 3} ще…</span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default CalendarPage;
