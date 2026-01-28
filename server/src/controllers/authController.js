const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { User, Organization } = require('../models');
const config = require('../config');
const AppError = require('../utils/AppError');
const { formatResponse } = require('../utils/responseFormatter');
const logger = require('../utils/logger');

// Generate tokens
const generateAccessToken = (user) => {
  return jwt.sign(
    { 
      userId: user._id, 
      orgId: user.organization._id || user.organization,
      role: user.role 
    },
    config.jwt.secret,
    { expiresIn: config.jwt.accessExpiry }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { userId: user._id, type: 'refresh' },
    config.jwt.secret,
    { expiresIn: config.jwt.refreshExpiry }
  );
};

// Set refresh token cookie
const setRefreshTokenCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: config.env === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
};

// Register new user and organization
exports.register = async (req, res, next) => {
  try {
    const { email, password, firstName, lastName, organizationName } = req.body;
    
    // Check if email exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw AppError.conflict('Email already registered');
    }
    
    // Create organization
    const organization = await Organization.create({
      name: organizationName
    });
    
    // Create admin user for the organization
    const user = await User.create({
      email,
      passwordHash: password,
      firstName,
      lastName,
      role: 'admin',
      organization: organization._id
    });
    
    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    
    // Store refresh token hash
    user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await user.save();
    
    // Set cookie
    setRefreshTokenCookie(res, refreshToken);
    
    logger.info(`New organization registered: ${organizationName}, admin: ${email}`);
    
    res.status(201).json(formatResponse({
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organization: {
          id: organization._id,
          name: organization.name
        }
      },
      accessToken,
      expiresIn: 900
    }));
    
  } catch (error) {
    next(error);
  }
};

// Login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    
    // Find user with password
    const user = await User.findOne({ email })
      .select('+passwordHash')
      .populate('organization', 'name slug isActive');
    
    if (!user) {
      throw AppError.unauthorized('Invalid credentials');
    }
    
    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw AppError.unauthorized('Invalid credentials');
    }
    
    // Check if user is active
    if (!user.isActive) {
      throw AppError.forbidden('Account has been deactivated');
    }
    
    // Check if organization is active
    if (!user.organization.isActive) {
      throw AppError.forbidden('Organization has been deactivated');
    }
    
    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    
    // Store refresh token hash
    user.refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    user.lastLoginAt = new Date();
    await user.save();
    
    // Set cookie
    setRefreshTokenCookie(res, refreshToken);
    
    logger.info(`User logged in: ${email}`);
    
    res.json(formatResponse({
      user: {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organization: {
          id: user.organization._id,
          name: user.organization.name
        }
      },
      accessToken,
      expiresIn: 900
    }));
    
  } catch (error) {
    next(error);
  }
};

// Refresh token
exports.refreshToken = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken;
    
    if (!refreshToken) {
      throw AppError.unauthorized('Refresh token required');
    }
    
    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, config.jwt.secret);
    } catch (err) {
      throw AppError.unauthorized('Invalid refresh token');
    }
    
    if (decoded.type !== 'refresh') {
      throw AppError.unauthorized('Invalid token type');
    }
    
    // Find user
    const user = await User.findById(decoded.userId)
      .select('+refreshTokenHash')
      .populate('organization', 'name slug isActive');
    
    if (!user || !user.isActive) {
      throw AppError.unauthorized('User not found or inactive');
    }
    
    // Verify refresh token hash
    if (!user.refreshTokenHash) {
      throw AppError.unauthorized('No valid session');
    }
    
    const isValid = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!isValid) {
      throw AppError.unauthorized('Invalid refresh token');
    }
    
    // Generate new access token
    const accessToken = generateAccessToken(user);
    
    res.json(formatResponse({
      accessToken,
      expiresIn: 900
    }));
    
  } catch (error) {
    next(error);
  }
};

// Logout
exports.logout = async (req, res, next) => {
  try {
    // Clear refresh token from database
    req.user.refreshTokenHash = undefined;
    await req.user.save();
    
    // Clear cookie
    res.clearCookie('refreshToken');
    
    logger.info(`User logged out: ${req.user.email}`);
    
    res.json(formatResponse({
      message: 'Logged out successfully'
    }));
    
  } catch (error) {
    next(error);
  }
};
