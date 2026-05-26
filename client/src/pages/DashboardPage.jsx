/**
 * Сторінка дашборда — головний екран системи.
 * Відображає зведену статистику, графіки розподілу
 * за категоріями та рівнями ризику, динаміку витрат.
 * Використовує Chart.js для візуалізації даних.
 */

import React, { useState, useEffect } from 'react';
import { Pie, Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement, Tooltip, Legend,
  CategoryScale, LinearScale, BarElement,
  PointElement, LineElement, Filler,
} from 'chart.js';
import { statsAPI, mailAPI } from '../services/api.js';

ChartJS.register(
  ArcElement, Tooltip, Legend,
  CategoryScale, LinearScale, BarElement,
  PointElement, LineElement, Filler
);

function DashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [categoryData, setCategoryData] = useState([]);
  const [riskData, setRiskData] = useState([]);
  const [vendorData, setVendorData] = useState([]);
  const [monthlyData, setMonthlyData] = useState([]);
  const [heatmapData, setHeatmapData] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [fetchResult, setFetchResult] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [dashRes, catRes, riskRes, vendorRes, monthRes, heatRes, compRes] = await Promise.all([
        statsAPI.getDashboard(),
        statsAPI.byCategory(),
        statsAPI.byRisk(),
        statsAPI.byVendor(),
        statsAPI.monthly(),
        statsAPI.heatmap(),
        statsAPI.comparison(),
      ]);
      setDashboard(dashRes.data.data);
      setCategoryData(catRes.data.data);
      setRiskData(riskRes.data.data);
      setVendorData(vendorRes.data.data);
      setMonthlyData(monthRes.data.data);
      setHeatmapData(heatRes.data.data);
      setComparison(compRes.data.data);
    } catch (err) {
      console.error('Помилка завантаження статистики:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFetchMail = async () => {
    setFetching(true);
    setFetchResult(null);
    try {
      const res = await mailAPI.fetch();
      setFetchResult({
        type: 'success',
        message: res.data.message,
      });
      loadData(); // оновлюємо статистику
    } catch (err) {
      setFetchResult({
        type: 'error',
        message: err.response?.data?.message || 'Помилка завантаження пошти',
      });
    } finally {
      setFetching(false);
    }
  };

  if (loading) {
    return <div className="loading"><div className="spinner"></div>Завантаження...</div>;
  }

  // Підготовка даних для кругової діаграми категорій
  const categoryChartData = {
    labels: categoryData.map(c => c._id),
    datasets: [{
      data: categoryData.map(c => c.totalAmount),
      backgroundColor: [
        '#1a237e', '#283593', '#3949ab', '#5c6bc0',
        '#7986cb', '#9fa8da', '#c5cae9', '#e8eaf6',
      ],
    }],
  };

  // Підготовка даних для стовпчикової діаграми ризиків
  const riskChartData = {
    labels: riskData.map(r => {
      const labels = { high: 'Високий', medium: 'Середній', low: 'Низький' };
      return labels[r._id] || r._id;
    }),
    datasets: [{
      label: 'Кількість рахунків',
      data: riskData.map(r => r.count),
      backgroundColor: ['#c62828', '#e65100', '#2e7d32'],
    }],
  };

  // Підготовка даних для лінійного графіка
  const monthNames = ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер',
                       'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'];
  const monthlyChartData = {
    labels: monthlyData.map(m => `${monthNames[m._id.month - 1]} ${m._id.year}`),
    datasets: [{
      label: 'Сума витрат (грн)',
      data: monthlyData.map(m => m.totalAmount),
      borderColor: '#1a237e',
      backgroundColor: 'rgba(26, 35, 126, 0.1)',
      fill: true,
      tension: 0.3,
    }],
  };

  const total = dashboard?.total || {};

  return (
    <div>
      <div className="top-bar">
        <h1>Дашборд</h1>
        <button
          className="btn btn-primary"
          onClick={handleFetchMail}
          disabled={fetching}
        >
          {fetching ? '⏳ Завантаження...' : '📩 Завантажити пошту'}
        </button>
      </div>

      {fetchResult && (
        <div className={`alert alert-${fetchResult.type}`}>
          {fetchResult.message}
        </div>
      )}

      {/* Картки статистики */}
      <div className="stats-grid">
        <div className="stat-card">
          <h3>Всього рахунків</h3>
          <div className="value">{total.totalCount || 0}</div>
        </div>
        <div className="stat-card">
          <h3>Загальна сума</h3>
          <div className="value">{(total.totalAmount || 0).toLocaleString('uk-UA')} грн</div>
        </div>
        <div className="stat-card">
          <h3>Середня сума</h3>
          <div className="value">{Math.round(total.avgAmount || 0).toLocaleString('uk-UA')} грн</div>
        </div>
        <div className="stat-card">
          <h3>Середній Trust Score</h3>
          <div className="value">{Math.round(dashboard?.avgTrustScore || 0)}%</div>
          <div className="sub">Показник довіри</div>
        </div>
      </div>

      {/* Статуси та терміновість */}
      <div className="stats-grid">
        {(dashboard?.urgencyStats || []).map(u => (
          <div className="stat-card" key={u._id}>
            <h3>
              {u._id === 'overdue' ? '🔴 Прострочені' :
               u._id === 'urgent'  ? '🟠 Термінові' :
               u._id === 'planned' ? '🔵 Планові' : '🟢 Оплачені'}
            </h3>
            <div className="value">{u.count}</div>
          </div>
        ))}
      </div>

      {/* Порівняння місяців */}
      {comparison && (
        <div className="stats-grid" style={{ marginBottom: 24 }}>
          <div className="stat-card">
            <h3>Цей місяць — рахунків</h3>
            <div className="value">{comparison.current.count}</div>
            <div className="sub" style={{ color: comparison.countChange >= 0 ? '#c62828' : '#2e7d32' }}>
              {comparison.countChange >= 0 ? '+' : ''}{comparison.countChange}% порівняно з минулим
            </div>
          </div>
          <div className="stat-card">
            <h3>Цей місяць — сума</h3>
            <div className="value">{comparison.current.amount.toLocaleString('uk-UA')} грн</div>
            <div className="sub" style={{ color: comparison.amountChange >= 0 ? '#c62828' : '#2e7d32' }}>
              {comparison.amountChange >= 0 ? '+' : ''}{comparison.amountChange}% порівняно з минулим
            </div>
          </div>
          <div className="stat-card">
            <h3>Минулий місяць — рахунків</h3>
            <div className="value">{comparison.previous.count}</div>
          </div>
          <div className="stat-card">
            <h3>Минулий місяць — сума</h3>
            <div className="value">{comparison.previous.amount.toLocaleString('uk-UA')} грн</div>
          </div>
        </div>
      )}

      {/* Графіки */}
      <div className="charts-grid">
        {categoryData.length > 0 && (
          <div className="chart-card">
            <h3>Розподіл витрат за категоріями</h3>
            <Pie data={categoryChartData} options={{ plugins: { legend: { position: 'bottom' } } }} />
          </div>
        )}
        {riskData.length > 0 && (
          <div className="chart-card">
            <h3>Розподіл за рівнем ризику</h3>
            <Bar data={riskChartData} options={{ plugins: { legend: { display: false } } }} />
          </div>
        )}
      </div>

      {monthlyData.length > 0 && (
        <div className="chart-card" style={{ marginTop: 20 }}>
          <h3>Динаміка витрат за місяцями</h3>
          <Line data={monthlyChartData} options={{ plugins: { legend: { display: false } } }} />
        </div>
      )}

      {/* Топ контрагентів */}
      {vendorData.length > 0 && (
        <div className="chart-card" style={{ marginTop: 20 }}>
          <h3>Топ контрагентів за сумою</h3>
          <Bar
            data={{
              labels: vendorData.map(v => v._id ? (v._id.length > 25 ? v._id.slice(0, 25) + '…' : v._id) : 'Невідомий'),
              datasets: [{
                label: 'Сума (грн)',
                data: vendorData.map(v => v.totalAmount),
                backgroundColor: '#1a237e',
              }],
            }}
            options={{
              indexAxis: 'y',
              plugins: { legend: { display: false } },
              scales: {
                x: { title: { display: true, text: 'Сума (грн)' } },
              },
            }}
          />
        </div>
      )}
      {/* Теплова карта активності */}
      {heatmapData.length > 0 && (
        <div className="chart-card" style={{ marginTop: 20 }}>
          <h3>Теплова карта отримання рахунків</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
              <thead>
                <tr>
                  <th style={{ padding: 4, textAlign: 'left' }}></th>
                  {Array.from({ length: 24 }, (_, h) => (
                    <th key={h} style={{ padding: 2, textAlign: 'center', color: 'var(--text-muted)', fontWeight: 400 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'].map((day, dayIdx) => {
                  const dayNum = dayIdx + 1; // MongoDB: 1=Sun
                  return (
                    <tr key={day}>
                      <td style={{ padding: 4, fontWeight: 500, color: 'var(--text-secondary)' }}>{day}</td>
                      {Array.from({ length: 24 }, (_, h) => {
                        const cell = heatmapData.find(
                          d => d._id.dayOfWeek === dayNum && d._id.hour === h
                        );
                        const count = cell?.count || 0;
                        const maxCount = Math.max(...heatmapData.map(d => d.count), 1);
                        const intensity = count / maxCount;
                        const bg = count === 0
                          ? 'var(--bg-table-header)'
                          : `rgba(var(--heat-rgb), ${0.18 + intensity * 0.82})`;
                        const color = intensity > 0.55 ? '#fff' : 'var(--text-primary)';
                        return (
                          <td
                            key={h}
                            title={`${day} ${h}:00 — ${count} рахунків`}
                            style={{
                              padding: 2,
                              textAlign: 'center',
                              background: bg,
                              color,
                              borderRadius: 2,
                              minWidth: 24,
                              cursor: 'default',
                            }}
                          >
                            {count > 0 ? count : ''}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
