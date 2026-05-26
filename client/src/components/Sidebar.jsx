/**
 * Компонент бокової панелі навігації.
 * Відображає логотип, меню навігації, перемикач теми
 * та кнопку виходу. Підтримує мобільне меню.
 */

import React from 'react';
import { NavLink } from 'react-router-dom';

function Sidebar({ user, onLogout, isOpen, onClose, theme, onToggleTheme }) {
  return (
    <>
      {/* Затемнення фону на мобільних */}
      {isOpen && (
        <div
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)', zIndex: 999,
          }}
          onClick={onClose}
        />
      )}

      <aside
        className={`sidebar ${isOpen ? 'open' : ''}`}
        style={{ display: 'flex', flexDirection: 'column' }}
      >
        <div className="sidebar-header">
          <h2>InvoiceGuard</h2>
          <p>Система обробки рахунків</p>
        </div>

        {/* Список навігації займає весь вільний простір і прокручується за потреби */}
        <nav style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          <NavLink to="/" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            📊 Дашборд
          </NavLink>
          <NavLink to="/calendar" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            📅 Платіжний календар
          </NavLink>
          <NavLink to="/invoices" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            📄 Рахунки
          </NavLink>
          <NavLink to="/vendors" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            🏢 Контрагенти
          </NavLink>
          <NavLink to="/audit" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            📋 Журнал подій
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            ⚙️ Налаштування
          </NavLink>
          {user.role === 'admin' && (
            <NavLink to="/users" className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
              👥 Користувачі
            </NavLink>
          )}
        </nav>

        {/* Нижній блок: прикріплений донизу, більше не перекриває меню */}
        <div style={{ marginTop: 'auto', padding: '16px 20px 4px', flexShrink: 0 }}>
          <button className="theme-toggle" onClick={onToggleTheme}>
            {theme === 'dark' ? '☀️ Світла тема' : '🌙 Темна тема'}
          </button>
          <div style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: 8, marginTop: 12 }}>
            {user.name}
          </div>
          <button
            onClick={onLogout}
            style={{
              background: 'rgba(255,255,255,0.15)',
              border: 'none',
              color: '#fff',
              padding: '8px 16px',
              borderRadius: 8,
              cursor: 'pointer',
              width: '100%',
              fontSize: '0.85rem',
            }}
          >
            Вийти
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
