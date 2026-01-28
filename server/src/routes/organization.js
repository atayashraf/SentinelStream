const express = require('express');
const { body } = require('express-validator');
const organizationController = require('../controllers/organizationController');
const { authenticate, validate, requireAdmin } = require('../middleware');

const router = express.Router();

// All routes require authentication and admin role
router.use(authenticate);
router.use(requireAdmin);

// Validation rules
const updateValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Organization name must be between 1 and 100 characters'),
  body('settings.maxUploadSize')
    .optional()
    .isInt({ min: 1048576, max: 5368709120 })
    .withMessage('Max upload size must be between 1MB and 5GB'),
  body('settings.allowedFormats')
    .optional()
    .isArray()
    .withMessage('Allowed formats must be an array'),
  body('settings.retentionDays')
    .optional()
    .isInt({ min: 1, max: 3650 })
    .withMessage('Retention days must be between 1 and 3650')
];

// Routes
router.get('/', organizationController.getOrganization);
router.patch('/', updateValidation, validate, organizationController.updateOrganization);
router.get('/stats', organizationController.getStats);

module.exports = router;
