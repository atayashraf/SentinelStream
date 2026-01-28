require('dotenv').config();

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/sentinelstream',
    options: {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    }
  },
  
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-me',
    accessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
    refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
  },
  
  upload: {
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE, 10) || 524288000, // 500MB
    uploadDir: process.env.UPLOAD_DIR || 'uploads',
    allowedMimeTypes: [
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/x-msvideo',
      'video/x-matroska'
    ],
    allowedExtensions: ['.mp4', '.webm', '.mov', '.avi', '.mkv']
  },
  
  ffmpeg: {
    path: process.env.FFMPEG_PATH || null,
    probePath: process.env.FFPROBE_PATH || null
  },
  
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100
  },
  
  logging: {
    level: process.env.LOG_LEVEL || 'debug'
  }
};
