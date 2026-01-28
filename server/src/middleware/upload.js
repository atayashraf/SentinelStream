const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const config = require('../config');
const AppError = require('../utils/AppError');

// Create storage engine
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Create organization-specific directory
    const orgId = req.orgId.toString();
    const videoId = uuidv4();
    const uploadPath = path.join(__dirname, '../../', config.upload.uploadDir, orgId, videoId, 'original');
    
    // Store videoId in request for later use
    req.videoId = videoId;
    
    fs.mkdirSync(uploadPath, { recursive: true });
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Keep original extension but use UUID for filename
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `video${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Check MIME type
  if (!config.upload.allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      AppError.unsupportedMedia(
        `Invalid file type. Allowed types: ${config.upload.allowedMimeTypes.join(', ')}`
      ),
      false
    );
  }
  
  // Check extension
  const ext = path.extname(file.originalname).toLowerCase();
  if (!config.upload.allowedExtensions.includes(ext)) {
    return cb(
      AppError.unsupportedMedia(
        `Invalid file extension. Allowed extensions: ${config.upload.allowedExtensions.join(', ')}`
      ),
      false
    );
  }
  
  cb(null, true);
};

// Create multer instance
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.upload.maxFileSize,
    files: 1
  }
});

module.exports = upload;
