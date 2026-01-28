const path = require('path');
const fs = require('fs');
const { Video } = require('../models');
const config = require('../config');
const AppError = require('../utils/AppError');
const { formatResponse, formatPaginatedResponse } = require('../utils/responseFormatter');
const logger = require('../utils/logger');
const { queueVideoProcessing } = require('../services/processingService');

// Load video middleware (for ownership check)
exports.loadVideo = async (req, res, next) => {
  try {
    const video = await Video.findOne({
      _id: req.params.id,
      organization: req.orgId
    });
    
    if (!video) {
      throw AppError.notFound('Video not found');
    }
    
    req.resource = video;
    next();
  } catch (error) {
    next(error);
  }
};

// List videos
exports.listVideos = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      sensitivity,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;
    
    // Non-admins cannot see flagged content
    let sensitivityFilter = sensitivity;
    if (sensitivity === 'flagged' && req.user.role !== 'admin') {
      sensitivityFilter = undefined;
    }
    
    const result = await Video.findByOrganization(req.orgId, {
      page,
      limit,
      status,
      sensitivity: sensitivityFilter,
      search,
      sortBy,
      sortOrder
    });
    
    // Transform for response
    const videos = result.videos.map(video => ({
      id: video._id,
      title: video.title,
      description: video.description,
      status: video.status,
      sensitivity: {
        status: video.sensitivity.status
      },
      duration: video.duration,
      resolution: video.resolution,
      thumbnailUrl: `/api/videos/${video._id}/thumbnail`,
      uploadedBy: video.uploadedBy ? {
        id: video.uploadedBy._id,
        firstName: video.uploadedBy.firstName,
        lastName: video.uploadedBy.lastName
      } : null,
      createdAt: video.createdAt
    }));
    
    res.json(formatPaginatedResponse(videos, result.page, result.limit, result.total));
    
  } catch (error) {
    next(error);
  }
};

// Upload video
exports.uploadVideo = async (req, res, next) => {
  try {
    if (!req.file) {
      throw AppError.badRequest('No video file provided');
    }
    
    const { title, description, tags } = req.body;
    
    if (!title || !title.trim()) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      throw AppError.badRequest('Title is required');
    }
    
    // Parse tags
    let parsedTags = [];
    if (tags) {
      parsedTags = typeof tags === 'string' 
        ? tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
        : tags;
    }
    
    // Create video record
    const video = await Video.create({
      title: title.trim(),
      description: description?.trim(),
      organization: req.orgId,
      uploadedBy: req.user._id,
      originalFilename: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      paths: {
        original: req.file.path
      },
      tags: parsedTags,
      status: 'uploaded'
    });
    
    logger.info(`Video uploaded: ${video._id} by user ${req.user._id}`);
    
    // Queue for processing
    const io = req.app.get('io');
    queueVideoProcessing(video, io);
    
    res.status(201).json(formatResponse({
      id: video._id,
      title: video.title,
      status: video.status,
      message: 'Video uploaded successfully. Processing will begin shortly.'
    }));
    
  } catch (error) {
    // Clean up file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    next(error);
  }
};

// Get single video
exports.getVideo = async (req, res, next) => {
  try {
    const video = await Video.findOne({
      _id: req.params.id,
      organization: req.orgId
    }).populate('uploadedBy', 'firstName lastName');
    
    if (!video) {
      throw AppError.notFound('Video not found');
    }
    
    // Non-admins cannot view flagged content details
    if (video.sensitivity.status === 'flagged' && req.user.role !== 'admin') {
      throw AppError.forbidden('Access denied to flagged content');
    }
    
    res.json(formatResponse({
      id: video._id,
      title: video.title,
      description: video.description,
      status: video.status,
      sensitivity: video.sensitivity,
      originalFilename: video.originalFilename,
      mimeType: video.mimeType,
      fileSize: video.fileSize,
      duration: video.duration,
      resolution: video.resolution,
      tags: video.tags,
      viewCount: video.viewCount,
      uploadedBy: video.uploadedBy ? {
        id: video.uploadedBy._id,
        firstName: video.uploadedBy.firstName,
        lastName: video.uploadedBy.lastName
      } : null,
      createdAt: video.createdAt,
      updatedAt: video.updatedAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// Update video
exports.updateVideo = async (req, res, next) => {
  try {
    const video = req.resource;
    const { title, description, tags } = req.body;
    
    if (title !== undefined) {
      video.title = title.trim();
    }
    
    if (description !== undefined) {
      video.description = description.trim();
    }
    
    if (tags !== undefined) {
      video.tags = Array.isArray(tags) 
        ? tags.map(t => t.trim().toLowerCase()).filter(Boolean)
        : [];
    }
    
    await video.save();
    
    logger.info(`Video updated: ${video._id} by user ${req.user._id}`);
    
    res.json(formatResponse({
      id: video._id,
      title: video.title,
      description: video.description,
      tags: video.tags,
      updatedAt: video.updatedAt
    }));
    
  } catch (error) {
    next(error);
  }
};

// Delete video
exports.deleteVideo = async (req, res, next) => {
  try {
    const video = req.resource;
    
    // Delete files
    const uploadDir = path.join(__dirname, '../../', config.upload.uploadDir);
    
    if (video.paths.original) {
      const originalPath = path.join(uploadDir, video.paths.original);
      if (fs.existsSync(originalPath)) {
        fs.unlinkSync(originalPath);
      }
    }
    
    if (video.paths.processed) {
      const processedPath = path.join(uploadDir, video.paths.processed);
      if (fs.existsSync(processedPath)) {
        fs.unlinkSync(processedPath);
      }
    }
    
    if (video.paths.thumbnail) {
      const thumbnailPath = path.join(uploadDir, video.paths.thumbnail);
      if (fs.existsSync(thumbnailPath)) {
        fs.unlinkSync(thumbnailPath);
      }
    }
    
    // Delete video directory if empty
    const videoDir = path.join(uploadDir, video.organization.toString(), video._id.toString());
    if (fs.existsSync(videoDir)) {
      fs.rmdirSync(videoDir, { recursive: true });
    }
    
    // Delete database record
    await video.deleteOne();
    
    logger.info(`Video deleted: ${video._id} by user ${req.user._id}`);
    
    res.json(formatResponse({
      message: 'Video deleted successfully'
    }));
    
  } catch (error) {
    next(error);
  }
};

// Stream video
exports.streamVideo = async (req, res, next) => {
  try {
    const video = await Video.findOne({
      _id: req.params.id,
      organization: req.orgId
    });
    
    if (!video) {
      throw AppError.notFound('Video not found');
    }
    
    if (!video.isStreamable()) {
      throw AppError.badRequest('Video is not ready for streaming');
    }
    
    // Non-admins cannot stream flagged content
    if (video.sensitivity.status === 'flagged' && req.user.role !== 'admin') {
      throw AppError.forbidden('Access denied to flagged content');
    }
    
    const videoPath = path.join(__dirname, '../../', config.upload.uploadDir, video.paths.processed);
    
    if (!fs.existsSync(videoPath)) {
      throw AppError.notFound('Video file not found');
    }
    
    const stat = fs.statSync(videoPath);
    const fileSize = stat.size;
    const range = req.headers.range;
    
    if (range) {
      // Parse range header
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      
      if (start >= fileSize) {
        res.status(416).json({
          success: false,
          error: {
            code: 'RANGE_NOT_SATISFIABLE',
            message: 'Requested range not satisfiable'
          }
        });
        return;
      }
      
      const chunkSize = (end - start) + 1;
      const file = fs.createReadStream(videoPath, { start, end });
      
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4'
      });
      
      file.pipe(res);
    } else {
      // No range requested, send entire file
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes'
      });
      
      fs.createReadStream(videoPath).pipe(res);
    }
    
    // Increment view count (fire and forget)
    video.incrementViewCount().catch(err => {
      logger.error('Failed to increment view count:', err);
    });
    
  } catch (error) {
    next(error);
  }
};

// Get thumbnail
exports.getThumbnail = async (req, res, next) => {
  try {
    const video = await Video.findOne({
      _id: req.params.id,
      organization: req.orgId
    });
    
    if (!video) {
      throw AppError.notFound('Video not found');
    }
    
    if (!video.paths.thumbnail) {
      throw AppError.notFound('Thumbnail not available');
    }
    
    const thumbnailPath = path.join(__dirname, '../../', config.upload.uploadDir, video.paths.thumbnail);
    
    if (!fs.existsSync(thumbnailPath)) {
      throw AppError.notFound('Thumbnail file not found');
    }
    
    res.sendFile(thumbnailPath);
    
  } catch (error) {
    next(error);
  }
};

// Get processing progress
exports.getProgress = async (req, res, next) => {
  try {
    const video = await Video.findOne({
      _id: req.params.id,
      organization: req.orgId
    });
    
    if (!video) {
      throw AppError.notFound('Video not found');
    }
    
    res.json(formatResponse({
      videoId: video._id,
      status: video.status,
      progress: video.processingProgress,
      stage: video.processingStage,
      error: video.processingError
    }));
    
  } catch (error) {
    next(error);
  }
};
