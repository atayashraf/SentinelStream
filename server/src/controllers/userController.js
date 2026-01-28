const { User } = require('../models');
const AppError = require('../utils/AppError');
const { formatResponse, formatPaginatedResponse } = require('../utils/responseFormatter');
const logger = require('../utils/logger');
const crypto = require('crypto');

// Get current user profile
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('organization', 'name slug');
    
    res.json(formatResponse({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      organization: {
        id: user.organization._id,
        name: user.organization.name,
        slug: user.organization.slug
      },
      createdAt: user.createdAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// Update current user profile
exports.updateProfile = async (req, res, next) => {
  try {
    const { firstName, lastName } = req.body;
    const user = req.user;
    
    if (firstName !== undefined) {
      user.firstName = firstName.trim();
    }
    
    if (lastName !== undefined) {
      user.lastName = lastName.trim();
    }
    
    await user.save();
    
    logger.info(`User profile updated: ${user._id}`);
    
    res.json(formatResponse({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      updatedAt: user.updatedAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// List all users in organization (admin only)
exports.listUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, role, search } = req.query;
    
    const query = { organization: req.orgId };
    
    if (role) {
      query.role = role;
    }
    
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    
    const skip = (page - 1) * limit;
    
    const [users, total] = await Promise.all([
      User.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(query)
    ]);
    
    const formattedUsers = users.map(user => ({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt
    }));
    
    res.json(formatPaginatedResponse(formattedUsers, page, limit, total));
    
  } catch (error) {
    next(error);
  }
};

// Create/invite new user (admin only)
exports.createUser = async (req, res, next) => {
  try {
    const { email, firstName, lastName, role } = req.body;
    
    // Check if email exists in this organization
    const existingUser = await User.findOne({ 
      email, 
      organization: req.orgId 
    });
    
    if (existingUser) {
      throw AppError.conflict('User with this email already exists in organization');
    }
    
    // Generate temporary password
    const tempPassword = crypto.randomBytes(16).toString('hex');
    
    const user = await User.create({
      email,
      passwordHash: tempPassword,
      firstName,
      lastName,
      role,
      organization: req.orgId
    });
    
    logger.info(`User created: ${email} in org ${req.orgId} by ${req.user._id}`);
    
    // In production, send invitation email with temp password
    // For now, we'll just return success
    
    res.status(201).json(formatResponse({
      id: user._id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      message: 'User created successfully. Invitation email would be sent in production.'
    }));
    
  } catch (error) {
    next(error);
  }
};

// Update user (admin only)
exports.updateUser = async (req, res, next) => {
  try {
    const { role, isActive } = req.body;
    
    const user = await User.findOne({
      _id: req.params.id,
      organization: req.orgId
    });
    
    if (!user) {
      throw AppError.notFound('User not found');
    }
    
    // Prevent admin from demoting themselves
    if (user._id.toString() === req.user._id.toString() && role && role !== 'admin') {
      throw AppError.badRequest('Cannot change your own role');
    }
    
    // Prevent admin from deactivating themselves
    if (user._id.toString() === req.user._id.toString() && isActive === false) {
      throw AppError.badRequest('Cannot deactivate your own account');
    }
    
    if (role !== undefined) {
      user.role = role;
    }
    
    if (isActive !== undefined) {
      user.isActive = isActive;
    }
    
    await user.save();
    
    logger.info(`User updated: ${user._id} by admin ${req.user._id}`);
    
    res.json(formatResponse({
      id: user._id,
      role: user.role,
      isActive: user.isActive,
      updatedAt: user.updatedAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// Delete user (admin only)
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findOne({
      _id: req.params.id,
      organization: req.orgId
    });
    
    if (!user) {
      throw AppError.notFound('User not found');
    }
    
    // Prevent admin from deleting themselves
    if (user._id.toString() === req.user._id.toString()) {
      throw AppError.badRequest('Cannot delete your own account');
    }
    
    await user.deleteOne();
    
    logger.info(`User deleted: ${user._id} by admin ${req.user._id}`);
    
    res.json(formatResponse({
      message: 'User deleted successfully'
    }));
    
  } catch (error) {
    next(error);
  }
};
