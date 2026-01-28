const { Organization, User, Video } = require('../models');
const AppError = require('../utils/AppError');
const { formatResponse } = require('../utils/responseFormatter');
const logger = require('../utils/logger');

// Get organization details
exports.getOrganization = async (req, res, next) => {
  try {
    const organization = await Organization.findById(req.orgId);
    
    if (!organization) {
      throw AppError.notFound('Organization not found');
    }
    
    res.json(formatResponse({
      id: organization._id,
      name: organization.name,
      slug: organization.slug,
      settings: organization.settings,
      createdAt: organization.createdAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// Update organization
exports.updateOrganization = async (req, res, next) => {
  try {
    const { name, settings } = req.body;
    
    const organization = await Organization.findById(req.orgId);
    
    if (!organization) {
      throw AppError.notFound('Organization not found');
    }
    
    if (name !== undefined) {
      organization.name = name.trim();
    }
    
    if (settings) {
      if (settings.maxUploadSize !== undefined) {
        organization.settings.maxUploadSize = settings.maxUploadSize;
      }
      if (settings.allowedFormats !== undefined) {
        organization.settings.allowedFormats = settings.allowedFormats;
      }
      if (settings.retentionDays !== undefined) {
        organization.settings.retentionDays = settings.retentionDays;
      }
    }
    
    await organization.save();
    
    logger.info(`Organization updated: ${organization._id} by admin ${req.user._id}`);
    
    res.json(formatResponse({
      id: organization._id,
      name: organization.name,
      settings: organization.settings,
      updatedAt: organization.updatedAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// Get organization statistics
exports.getStats = async (req, res, next) => {
  try {
    const [userCount, videoStats] = await Promise.all([
      User.countDocuments({ organization: req.orgId, isActive: true }),
      Video.aggregate([
        { $match: { organization: req.orgId } },
        {
          $group: {
            _id: null,
            totalVideos: { $sum: 1 },
            totalSize: { $sum: '$fileSize' },
            totalDuration: { $sum: '$duration' },
            completedCount: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
            },
            processingCount: {
              $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] }
            },
            flaggedCount: {
              $sum: { $cond: [{ $eq: ['$sensitivity.status', 'flagged'] }, 1, 0] }
            }
          }
        }
      ])
    ]);
    
    const stats = videoStats[0] || {
      totalVideos: 0,
      totalSize: 0,
      totalDuration: 0,
      completedCount: 0,
      processingCount: 0,
      flaggedCount: 0
    };
    
    res.json(formatResponse({
      users: {
        total: userCount
      },
      videos: {
        total: stats.totalVideos,
        completed: stats.completedCount,
        processing: stats.processingCount,
        flagged: stats.flaggedCount
      },
      storage: {
        used: stats.totalSize,
        usedFormatted: formatBytes(stats.totalSize)
      },
      content: {
        totalDuration: stats.totalDuration,
        totalDurationFormatted: formatDuration(stats.totalDuration)
      }
    }));
    
  } catch (error) {
    next(error);
  }
};

// Helper functions
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hours > 0) {
    return `${hours}h ${minutes}m ${secs}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${secs}s`;
  }
  return `${secs}s`;
}
