/**
 * Клієнтський помічник прав доступу за ролями (дзеркалить серверну логіку).
 */
export const ROLE_LABELS = {
  admin: 'Адміністратор',
  chief_accountant: 'Головний бухгалтер',
  accountant: 'Бухгалтер',
  user: 'Бухгалтер',
};

export const canApprove = (role) => role === 'admin' || role === 'chief_accountant';
export const canPay = (role) => ['admin', 'chief_accountant', 'accountant', 'user'].includes(role);
export const canManageUsers = (role) => role === 'admin';
export const roleLabel = (role) => ROLE_LABELS[role] || role;
