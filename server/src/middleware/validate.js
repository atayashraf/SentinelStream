const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(err => ({
      field: err.path,
      message: err.msg
    }));
    
    const error = AppError.badRequest('Validation failed', 'VALIDATION_ERROR');
    error.details = formattedErrors;
    
    return next(error);
  }
  
  next();
};

module.exports = validate;
