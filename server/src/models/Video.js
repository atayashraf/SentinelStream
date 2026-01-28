const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Video title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  organization: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
    index: true
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // File information
  originalFilename: {
    type: String,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  duration: {
    type: Number, // seconds
    default: 0
  },
  resolution: {
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 }
  },
  
  // Storage paths (relative to uploads directory)
  paths: {
    original: { type: String },
    processed: { type: String },
    thumbnail: { type: String }
  },
  
  // Processing state
  status: {
    type: String,
    enum: ['uploaded', 'processing', 'completed', 'failed'],
    default: 'uploaded',
    index: true
  },
  processingProgress: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  processingStage: {
    type: String,
    enum: ['queued', 'validating', 'transcoding', 'thumbnail', 'analyzing', 'finalizing'],
    default: 'queued'
  },
  processingError: {
    type: String
  },
  
  // Sensitivity analysis
  sensitivity: {
    status: {
      type: String,
      enum: ['pending', 'safe', 'flagged'],
      default: 'pending'
    },
    flags: [{
      type: String,
      enum: ['violence', 'adult', 'language', 'other']
    }],
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    analyzedAt: {
      type: Date
    }
  },
  
  // Metadata
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  isPublic: {
    type: Boolean,
    default: true
  },
  viewCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return ret;
    }
  }
});

// Compound indexes for common queries
videoSchema.index({ organization: 1, status: 1 });
videoSchema.index({ organization: 1, 'sensitivity.status': 1 });
videoSchema.index({ organization: 1, createdAt: -1 });
videoSchema.index({ organization: 1, uploadedBy: 1 });

// Text index for search
videoSchema.index({ title: 'text', description: 'text', tags: 'text' });

// Increment view count
videoSchema.methods.incrementViewCount = async function() {
  this.viewCount += 1;
  return this.save();
};

// Check if video is streamable
videoSchema.methods.isStreamable = function() {
  return this.status === 'completed' && this.paths.processed;
};

// Static method to find videos by org with pagination
videoSchema.statics.findByOrganization = async function(orgId, options = {}) {
  const {
    page = 1,
    limit = 20,
    status,
    sensitivity,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc'
  } = options;
  
  const query = { organization: orgId };
  
  if (status) {
    query.status = status;
  }
  
  if (sensitivity) {
    query['sensitivity.status'] = sensitivity;
  }
  
  if (search) {
    query.$text = { $search: search };
  }
  
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
  const skip = (page - 1) * limit;
  
  const [videos, total] = await Promise.all([
    this.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('uploadedBy', 'firstName lastName'),
    this.countDocuments(query)
  ]);
  
  return { videos, total, page, limit };
};

const Video = mongoose.model('Video', videoSchema);

module.exports = Video;
