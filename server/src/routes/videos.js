const express = require('express');
const { body, query, param } = require('express-validator');
const videoController = require('../controllers/videoController');
const { authenticate, validate, requireViewer, requireEditor, checkOwnershipOrAdmin } = require('../middleware');
const uploadMiddleware = require('../middleware/upload');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Validation rules
const listValidation = [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('status').optional().isIn(['uploaded', 'processing', 'completed', 'failed']),
  query('sensitivity').optional().isIn(['pending', 'safe', 'flagged']),
  query('search').optional().trim().isLength({ max: 100 }),
  query('sortBy').optional().isIn(['createdAt', 'title', 'viewCount', 'duration']),
  query('sortOrder').optional().isIn(['asc', 'desc'])
];

const idValidation = [
  param('id').isMongoId().withMessage('Invalid video ID')
];

const updateValidation = [
  param('id').isMongoId().withMessage('Invalid video ID'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array')
];

// Routes
router.get('/', 
  requireViewer,
  listValidation, 
  validate, 
  videoController.listVideos
);

router.post('/', 
  requireEditor,
  uploadMiddleware.single('video'),
  videoController.uploadVideo
);

router.get('/:id', 
  requireViewer,
  idValidation, 
  validate, 
  videoController.getVideo
);

router.patch('/:id', 
  idValidation,
  updateValidation, 
  validate,
  videoController.loadVideo,
  checkOwnershipOrAdmin('uploadedBy'),
  videoController.updateVideo
);

router.delete('/:id', 
  idValidation, 
  validate,
  videoController.loadVideo,
  checkOwnershipOrAdmin('uploadedBy'),
  videoController.deleteVideo
);

router.get('/:id/stream', 
  requireViewer,
  idValidation, 
  validate, 
  videoController.streamVideo
);

router.get('/:id/thumbnail', 
  requireViewer,
  idValidation, 
  validate, 
  videoController.getThumbnail
);

router.get('/:id/progress', 
  requireViewer,
  idValidation, 
  validate, 
  videoController.getProgress
);

module.exports = router;
