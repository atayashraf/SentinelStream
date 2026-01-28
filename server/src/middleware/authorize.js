const AppError = require('../utils/AppError');

// Permission definitions per role
const permissions = {
  viewer: [
    'video:read',
    'video:stream'
  ],
  editor: [
    'video:read',
    'video:stream',
    'video:create',
    'video:update:own',
    'video:delete:own'
  ],
  admin: [
    'video:read',
    'video:stream',
    'video:create',
    'video:update:own',
    'video:update:any',
    'video:delete:own',
    'video:delete:any',
    'video:view:flagged',
    'user:read',
    'user:create',
    'user:update',
    'user:delete',
    'organization:read',
    'organization:update'
  ]
};

const hasPermission = (role, permission) => {
  const rolePermissions = permissions[role] || [];
  return rolePermissions.includes(permission);
};

const checkPermission = (...requiredPermissions) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Authentication required'));
    }
    
    const userRole = req.user.role;
    
    // Check if user has at least one of the required permissions
    const hasAnyPermission = requiredPermissions.some(
      permission => hasPermission(userRole, permission)
    );
    
    if (!hasAnyPermission) {
      return next(AppError.forbidden('Insufficient permissions'));
    }
    
    next();
  };
};

// Role-based middleware shortcuts
const requireViewer = checkPermission('video:read');
const requireEditor = checkPermission('video:create');
const requireAdmin = checkPermission('user:read');

// Check ownership or admin status
const checkOwnershipOrAdmin = (resourceField = 'uploadedBy') => {
  return (req, res, next) => {
    const resource = req.resource; // Set by previous middleware
    
    if (!resource) {
      return next(AppError.internal('Resource not loaded'));
    }
    
    const isOwner = resource[resourceField].toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    
    if (!isOwner && !isAdmin) {
      return next(AppError.forbidden('You can only modify your own resources'));
    }
    
    req.isOwner = isOwner;
    req.isAdmin = isAdmin;
    
    next();
  };
};

module.exports = {
  checkPermission,
  hasPermission,
  requireViewer,
  requireEditor,
  requireAdmin,
  checkOwnershipOrAdmin,
  permissions
};
