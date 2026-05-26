/**
 * Кореневий компонент додатку.
 * Реалізує маршрутизацію (React Router), управління
 * станом аутентифікації, темну тему та мобільне меню.
 */

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { authAPI } from './services/api.js';
import Sidebar from './components/Sidebar.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import InvoicesPage from './pages/InvoicesPage.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import InvoiceDetailPage from './pages/InvoiceDetailPage.jsx';
import VendorsPage from './pages/VendorsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import AuditPage from './pages/AuditPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import Onboarding from './components/Onboarding.jsx';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [theme, setTheme] = useState('light');

  // Перевірка сесії при завантаженні
  useEffect(() => {
    checkAuth();
  }, []);

  // Застосування теми
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const checkAuth = async () => {
    try {
      const res = await authAPI.getMe();
      setUser(res.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (userData) => {
    setUser(userData);
    // Показати онбординг, якщо пошта не налаштована
    if (!userData.mailSettings?.configured) {
      setShowOnboarding(true);
    }
  };

  const handleLogout = async () => {
    try {
      await authAPI.logout();
    } catch {}
    setUser(null);
  };

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        Завантаження...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <Router>
      <div className="app">
        {/* Кнопка мобільного меню */}
        <button
          className="mobile-menu-btn"
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          {sidebarOpen ? '✕' : '☰'}
        </button>

        <Sidebar
          user={user}
          onLogout={handleLogout}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        {showOnboarding && (
          <Onboarding onComplete={() => setShowOnboarding(false)} />
        )}

        <main className="main-content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/invoices/:id" element={<InvoiceDetailPage user={user} />} />
            <Route path="/vendors" element={<VendorsPage />} />
            <Route path="/settings" element={<SettingsPage user={user} />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/users" element={user.role === 'admin' ? <UsersPage user={user} /> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
