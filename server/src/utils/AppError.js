class AppError extends Error {
  constructor(message, statusCode, code = 'INTERNAL_ERROR') {
    super(message);
    
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    
    Error.captureStackTrace(this, this.constructor);
  }
  
  static badRequest(message, code = 'BAD_REQUEST') {
    return new AppError(message, 400, code);
  }
  
  static unauthorized(message = 'Unauthorized', code = 'UNAUTHORIZED') {
    return new AppError(message, 401, code);
  }
  
  static forbidden(message = 'Forbidden', code = 'FORBIDDEN') {
    return new AppError(message, 403, code);
  }
  
  static notFound(message = 'Resource not found', code = 'NOT_FOUND') {
    return new AppError(message, 404, code);
  }
  
  static conflict(message, code = 'CONFLICT') {
    return new AppError(message, 409, code);
  }
  
  static tooLarge(message = 'File too large', code = 'FILE_TOO_LARGE') {
    return new AppError(message, 413, code);
  }
  
  static unsupportedMedia(message = 'Unsupported media type', code = 'UNSUPPORTED_FORMAT') {
    return new AppError(message, 415, code);
  }
  
  static tooManyRequests(message = 'Too many requests', code = 'RATE_LIMITED') {
    return new AppError(message, 429, code);
  }
  
  static internal(message = 'Internal server error', code = 'INTERNAL_ERROR') {
    return new AppError(message, 500, code);
  }
}

module.exports = AppError;
