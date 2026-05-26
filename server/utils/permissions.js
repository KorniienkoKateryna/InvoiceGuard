/**
 * Права доступу за ролями (Role-Based Access Control).
 * Ролі системи:
 *   - admin            — адміністратор: керування користувачами + усі дії з рахунками;
 *   - chief_accountant — головний бухгалтер: погодження та відхилення рахунків;
 *   - accountant       — бухгалтер: перегляд статусів та оплата погоджених рахунків;
 *   - user             — застарілий синонім бухгалтера (для сумісності зі старими даними).
 */

const ROLE_LABELS = {
  admin: 'Адміністратор',
  chief_accountant: 'Головний бухгалтер',
  accountant: 'Бухгалтер',
  user: 'Бухгалтер',
};

// Керування користувачами — лише адміністратор
function canManageUsers(role) {
  return role === 'admin';
}

// Погодження / відхилення рахунків — головний бухгалтер та адміністратор
function canApprove(role) {
  return role === 'admin' || role === 'chief_accountant';
}

// Позначення «оплачено» — будь-який авторизований співробітник (лише погоджені рахунки)
function canPay(role) {
  return ['admin', 'chief_accountant', 'accountant', 'user'].includes(role);
}

function roleLabel(role) {
  return ROLE_LABELS[role] || role;
}

module.exports = { canManageUsers, canApprove, canPay, roleLabel, ROLE_LABELS };
