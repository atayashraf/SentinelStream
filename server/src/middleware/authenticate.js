const jwt = require('jsonwebtoken');
const { User } = require('../models');
const AppError = require('../utils/AppError');
const config = require('../config');

const authenticate = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Access token required');
    }
    
    const token = authHeader.split(' ')[1];
    
    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, config.jwt.secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        throw AppError.unauthorized('Token expired', 'TOKEN_EXPIRED');
      }
      throw AppError.unauthorized('Invalid token');
    }
    
    // Find user
    const user = await User.findById(decoded.userId)
      .populate('organization', 'name slug settings isActive');
    
    if (!user) {
      throw AppError.unauthorized('User not found');
    }
    
    if (!user.isActive) {
      throw AppError.forbidden('Account has been deactivated');
    }
    
    if (!user.organization.isActive) {
      throw AppError.forbidden('Organization has been deactivated');
    }
    
    // Attach user and org to request
    req.user = user;
    req.orgId = user.organization._id;
    
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = authenticate;
