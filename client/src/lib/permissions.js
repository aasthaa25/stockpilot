// Mirrors the backend permission matrix (server/src/routes/index.js).
// The backend is the source of truth; this only hides controls a role cannot use.
const MANAGE = ['admin', 'manager'];

export const can = {
  manageCatalog: (role) => MANAGE.includes(role), // create / edit products & warehouses
  deleteRecords: (role) => role === 'admin',
  stockInOut: (role) => ['admin', 'manager', 'staff'].includes(role),
  adjustStock: (role) => MANAGE.includes(role),
  transferStock: (role) => MANAGE.includes(role),
  manageUsers: (role) => role === 'admin',
};

export const ROLE_LABELS = { admin: 'Admin', manager: 'Manager', staff: 'Staff' };
