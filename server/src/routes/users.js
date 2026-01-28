const express = require('express');
const { body, query, param } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, validate, requireAdmin } = require('../middleware');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Validation rules
const updateProfileValidation = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be between 1 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be between 1 and 50 characters')
];

const listValidation = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('role').optional().isIn(['viewer', 'editor', 'admin']),
  query('search').optional().trim().isLength({ max: 100 })
];

const createUserValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name cannot exceed 50 characters'),
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name cannot exceed 50 characters'),
  body('role')
    .isIn(['viewer', 'editor', 'admin'])
    .withMessage('Invalid role')
];

const updateUserValidation = [
  param('id').isMongoId().withMessage('Invalid user ID'),
  body('role')
    .optional()
    .isIn(['viewer', 'editor', 'admin'])
    .withMessage('Invalid role'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean')
];

// Self routes (any authenticated user)
router.get('/me', userController.getProfile);
router.patch('/me', updateProfileValidation, validate, userController.updateProfile);

// Admin routes
router.get('/', 
  requireAdmin, 
  listValidation, 
  validate, 
  userController.listUsers
);

router.post('/', 
  requireAdmin, 
  createUserValidation, 
  validate, 
  userController.createUser
);

router.patch('/:id', 
  requireAdmin, 
  updateUserValidation, 
  validate, 
  userController.updateUser
);

router.delete('/:id', 
  requireAdmin,
  param('id').isMongoId().withMessage('Invalid user ID'),
  validate,
  userController.deleteUser
);

module.exports = router;
