/**
 * Video file validation rules and helpers
 */

const ALLOWED_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',    // .mov
  'video/x-msvideo',    // .avi
  'video/x-matroska',   // .mkv
  'video/mpeg',
  'video/ogg'
];

const ALLOWED_EXTENSIONS = [
  '.mp4',
  '.webm',
  '.mov',
  '.avi',
  '.mkv',
  '.mpeg',
  '.mpg',
  '.ogv'
];

const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB default
const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 50;

/**
 * Validate video file
 * @param {Object} file - Multer file object
 * @returns {{ valid: boolean, error?: string }}
 */
function validateVideoFile(file) {
  if (!file) {
    return { valid: false, error: 'No file provided' };
  }

  // Check mime type
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    return { 
      valid: false, 
      error: `Invalid file type: ${file.mimetype}. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}` 
    };
  }

  // Check file extension
  const ext = getFileExtension(file.originalname);
  if (!ALLOWED_EXTENSIONS.includes(ext.toLowerCase())) {
    return { 
      valid: false, 
      error: `Invalid file extension: ${ext}. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}` 
    };
  }

  // Check file size
  if (file.size > MAX_FILE_SIZE) {
    return { 
      valid: false, 
      error: `File too large. Maximum size: ${formatBytes(MAX_FILE_SIZE)}` 
    };
  }

  return { valid: true };
}

/**
 * Validate video metadata
 * @param {Object} metadata - Video metadata
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateVideoMetadata(metadata) {
  const errors = [];

  // Validate title
  if (metadata.title) {
    if (metadata.title.length > MAX_TITLE_LENGTH) {
      errors.push(`Title must be ${MAX_TITLE_LENGTH} characters or less`);
    }
    if (metadata.title.trim().length === 0) {
      errors.push('Title cannot be empty');
    }
  }

  // Validate description
  if (metadata.description && metadata.description.length > MAX_DESCRIPTION_LENGTH) {
    errors.push(`Description must be ${MAX_DESCRIPTION_LENGTH} characters or less`);
  }

  // Validate tags
  if (metadata.tags) {
    if (!Array.isArray(metadata.tags)) {
      errors.push('Tags must be an array');
    } else {
      if (metadata.tags.length > MAX_TAGS) {
        errors.push(`Maximum ${MAX_TAGS} tags allowed`);
      }
      metadata.tags.forEach((tag, index) => {
        if (typeof tag !== 'string') {
          errors.push(`Tag at index ${index} must be a string`);
        } else if (tag.length > MAX_TAG_LENGTH) {
          errors.push(`Tag "${tag}" exceeds ${MAX_TAG_LENGTH} characters`);
        }
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Get file extension from filename
 * @param {string} filename
 * @returns {string}
 */
function getFileExtension(filename) {
  const parts = filename.split('.');
  return parts.length > 1 ? `.${parts[parts.length - 1]}` : '';
}

/**
 * Format bytes to human readable
 * @param {number} bytes
 * @returns {string}
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Sanitize filename
 * @param {string} filename
 * @returns {string}
 */
function sanitizeFilename(filename) {
  return filename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 255);
}

module.exports = {
  validateVideoFile,
  validateVideoMetadata,
  getFileExtension,
  formatBytes,
  sanitizeFilename,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE,
  MAX_TITLE_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TAGS,
  MAX_TAG_LENGTH
};
