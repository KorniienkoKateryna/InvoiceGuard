/**
 * Сервіс HTTP-запитів до REST API.
 * Використовує бібліотеку axios з налаштуваннями
 * базового URL, cookies та обробки помилок.
 */

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Інтерцептор відповідей: обробка помилки 401
// Не перенаправляємо для /auth/me та /auth/login — ці маршрути
// повертають 401 як нормальну відповідь (не залогінений)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    const isAuthRoute = url.includes('/auth/me') || url.includes('/auth/login') || url.includes('/auth/register');
    if (error.response?.status === 401 && !isAuthRoute) {
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ─── Аутентифікація ───
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  register: (data) => api.post('/auth/register', data),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  updateMailSettings: (data) => api.put('/auth/mail-settings', data),
};

// ─── Рахунки ───
export const invoicesAPI = {
  getAll: (params) => api.get('/invoices', { params }),
  getById: (id) => api.get(`/invoices/${id}`),
  update: (id, data) => api.put(`/invoices/${id}`, data),
  updateStatus: (id, status) => api.put(`/invoices/${id}/status`, { status }),
  delete: (id) => api.delete(`/invoices/${id}`),
  clearAll: () => api.delete('/invoices/clear-all'),
  calendar: (year, month) => api.get('/invoices/calendar', { params: { year, month } }),
};

// ─── Контрагенти ───
export const vendorsAPI = {
  getAll: () => api.get('/vendors'),
  getById: (id) => api.get(`/vendors/${id}`),
  create: (data) => api.post('/vendors', data),
  update: (id, data) => api.put(`/vendors/${id}`, data),
  delete: (id) => api.delete(`/vendors/${id}`),
};

// ─── Пошта ───
export const mailAPI = {
  fetch: () => api.post('/mail/fetch'),
  testConnection: (data) => api.post('/mail/test', data),
};

// ─── Статистика ───
export const statsAPI = {
  getDashboard: () => api.get('/stats/dashboard'),
  byCategory: () => api.get('/stats/by-category'),
  byRisk: () => api.get('/stats/by-risk'),
  byVendor: () => api.get('/stats/by-vendor'),
  monthly: () => api.get('/stats/monthly'),
  heatmap: () => api.get('/stats/heatmap'),
  comparison: () => api.get('/stats/comparison'),
};

// ─── Аудит-лог ───
export const auditAPI = {
  getAll: (params) => api.get('/audit', { params }),
  getSummary: () => api.get('/audit/summary'),
};

// ─── Користувачі (лише адміністратор) ───
export const usersAPI = {
  getAll: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
};

export default api;
