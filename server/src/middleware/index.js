const authenticate = require('./authenticate');
const { checkPermission, requireViewer, requireEditor, requireAdmin, checkOwnershipOrAdmin } = require('./authorize');
const validate = require('./validate');
const errorHandler = require('./errorHandler');

module.exports = {
  authenticate,
  checkPermission,
  requireViewer,
  requireEditor,
  requireAdmin,
  checkOwnershipOrAdmin,
  validate,
  errorHandler
};
