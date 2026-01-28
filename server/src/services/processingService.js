const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');
const { Video } = require('../models');
const config = require('../config');
const logger = require('../utils/logger');

// Configure FFmpeg paths if provided
if (config.ffmpeg.path) {
  ffmpeg.setFfmpegPath(config.ffmpeg.path);
}
if (config.ffmpeg.probePath) {
  ffmpeg.setFfprobePath(config.ffmpeg.probePath);
}

// Simple in-memory queue (in production, use Redis/Bull)
const processingQueue = [];
let isProcessing = false;

const queueVideoProcessing = (video, io) => {
  processingQueue.push({ video, io });
  processNext();
};

const processNext = async () => {
  if (isProcessing || processingQueue.length === 0) {
    return;
  }
  
  isProcessing = true;
  const { video, io } = processingQueue.shift();
  
  try {
    await processVideo(video, io);
  } catch (error) {
    logger.error(`Processing failed for video ${video._id}:`, error);
  }
  
  isProcessing = false;
  processNext();
};

const processVideo = async (video, io) => {
  const videoDoc = await Video.findById(video._id);
  if (!videoDoc) {
    logger.error(`Video ${video._id} not found for processing`);
    return;
  }
  
  const uploadDir = path.join(__dirname, '../../', config.upload.uploadDir);
  const inputPath = path.join(uploadDir, videoDoc.paths.original);
  
  // Setup output paths
  const orgId = videoDoc.organization.toString();
  const videoId = videoDoc._id.toString();
  const videoDir = path.join(uploadDir, orgId, videoId);
  
  const processedDir = path.join(videoDir, 'processed');
  const thumbnailDir = path.join(videoDir, 'thumbnails');
  
  fs.mkdirSync(processedDir, { recursive: true });
  fs.mkdirSync(thumbnailDir, { recursive: true });
  
  const outputPath = path.join(processedDir, 'video.mp4');
  const thumbnailPath = path.join(thumbnailDir, 'thumb.jpg');
  
  try {
    // Update status to processing
    videoDoc.status = 'processing';
    videoDoc.processingStage = 'validating';
    videoDoc.processingProgress = 0;
    await videoDoc.save();
    
    io.emitVideoProgress(videoId, 0, 'validating');
    
    // Step 1: Get video metadata
    logger.info(`Processing video ${videoId}: Getting metadata`);
    const metadata = await getVideoMetadata(inputPath);
    
    videoDoc.duration = Math.floor(metadata.format.duration || 0);
    videoDoc.resolution = {
      width: metadata.streams[0]?.width || 0,
      height: metadata.streams[0]?.height || 0
    };
    videoDoc.processingProgress = 10;
    videoDoc.processingStage = 'transcoding';
    await videoDoc.save();
    
    io.emitVideoProgress(videoId, 10, 'transcoding');
    
    // Step 2: Transcode video
    logger.info(`Processing video ${videoId}: Transcoding`);
    await transcodeVideo(inputPath, outputPath, (progress) => {
      const scaledProgress = 10 + Math.floor(progress * 0.5); // 10-60%
      io.emitVideoProgress(videoId, scaledProgress, 'transcoding');
    });
    
    videoDoc.processingProgress = 60;
    videoDoc.processingStage = 'thumbnail';
    await videoDoc.save();
    
    io.emitVideoProgress(videoId, 60, 'thumbnail');
    
    // Step 3: Generate thumbnail
    logger.info(`Processing video ${videoId}: Generating thumbnail`);
    await generateThumbnail(inputPath, thumbnailPath, videoDoc.duration);
    
    videoDoc.processingProgress = 75;
    videoDoc.processingStage = 'analyzing';
    await videoDoc.save();
    
    io.emitVideoProgress(videoId, 75, 'analyzing');
    
    // Step 4: Sensitivity analysis (simulated)
    logger.info(`Processing video ${videoId}: Analyzing content`);
    const sensitivityResult = await simulateSensitivityAnalysis(videoDoc);
    
    videoDoc.sensitivity = {
      status: sensitivityResult.isFlagged ? 'flagged' : 'safe',
      flags: sensitivityResult.flags,
      confidence: sensitivityResult.confidence,
      analyzedAt: new Date()
    };
    
    videoDoc.processingProgress = 95;
    videoDoc.processingStage = 'finalizing';
    await videoDoc.save();
    
    io.emitVideoProgress(videoId, 95, 'finalizing');
    
    // Step 5: Finalize
    videoDoc.paths.processed = path.relative(uploadDir, outputPath);
    videoDoc.paths.thumbnail = path.relative(uploadDir, thumbnailPath);
    videoDoc.status = 'completed';
    videoDoc.processingProgress = 100;
    videoDoc.processingStage = 'finalizing';
    await videoDoc.save();
    
    logger.info(`Video ${videoId} processing completed`);
    
    io.emitVideoCompleted(videoId, {
      duration: videoDoc.duration,
      resolution: videoDoc.resolution,
      sensitivity: videoDoc.sensitivity
    });
    
    if (sensitivityResult.isFlagged) {
      io.emitVideoFlagged(videoId, sensitivityResult.flags);
    }
    
  } catch (error) {
    logger.error(`Video ${videoId} processing failed:`, error);
    
    videoDoc.status = 'failed';
    videoDoc.processingError = error.message;
    await videoDoc.save();
    
    io.emitVideoFailed(videoId, error.message);
  }
};

// Get video metadata using ffprobe
const getVideoMetadata = (inputPath) => {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(inputPath, (err, metadata) => {
      if (err) {
        reject(err);
      } else {
        resolve(metadata);
      }
    });
  });
};

// Transcode video to H.264/AAC MP4
const transcodeVideo = (inputPath, outputPath, onProgress) => {
  return new Promise((resolve, reject) => {
    let duration = 0;
    
    ffmpeg(inputPath)
      .outputOptions([
        '-c:v libx264',
        '-preset medium',
        '-crf 23',
        '-c:a aac',
        '-b:a 128k',
        '-movflags +faststart',
        '-pix_fmt yuv420p'
      ])
      .output(outputPath)
      .on('start', () => {
        logger.debug('FFmpeg started');
      })
      .on('codecData', (data) => {
        duration = parseFloat(data.duration.replace(/:/g, '')) || 0;
      })
      .on('progress', (progress) => {
        if (onProgress && progress.percent) {
          onProgress(progress.percent);
        }
      })
      .on('end', () => {
        resolve();
      })
      .on('error', (err) => {
        reject(err);
      })
      .run();
  });
};

// Generate thumbnail at 10% of video duration
const generateThumbnail = (inputPath, outputPath, duration) => {
  return new Promise((resolve, reject) => {
    const seekTime = Math.max(1, Math.floor(duration * 0.1));
    
    ffmpeg(inputPath)
      .screenshots({
        timestamps: [seekTime],
        filename: 'thumb.jpg',
        folder: path.dirname(outputPath),
        size: '320x180'
      })
      .on('end', () => {
        resolve();
      })
      .on('error', (err) => {
        reject(err);
      });
  });
};

// Simulated sensitivity analysis
// In production, integrate with Azure Content Moderator or similar service
const simulateSensitivityAnalysis = async (video) => {
  // Simulate processing delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Simple simulation based on filename/title keywords
  const keywords = ['violence', 'adult', 'explicit', 'nsfw', 'gore'];
  const title = (video.title || '').toLowerCase();
  const filename = (video.originalFilename || '').toLowerCase();
  
  const foundFlags = keywords.filter(
    keyword => title.includes(keyword) || filename.includes(keyword)
  );
  
  // Random flagging for demo (10% chance)
  const randomFlag = Math.random() < 0.1;
  
  return {
    isFlagged: foundFlags.length > 0 || randomFlag,
    flags: foundFlags.length > 0 ? foundFlags : (randomFlag ? ['other'] : []),
    confidence: 0.85 + Math.random() * 0.15 // 0.85-1.0
  };
};

module.exports = {
  queueVideoProcessing,
  processVideo,
  getVideoMetadata
};
