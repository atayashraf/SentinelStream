const path = require('path');
const fs = require('fs').promises;
const { createReadStream, statSync } = require('fs');
const Video = require('../models/Video');
const logger = require('../utils/logger');

/**
 * Video streaming service handling HTTP range requests
 */
class StreamingService {
  /**
   * Stream video with range support
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @param {Object} video - Video document
   */
  async streamVideo(req, res, video) {
    try {
      // Determine which file to stream (transcoded or original)
      const filePath = video.paths.transcoded || video.paths.original;
      
      if (!filePath) {
        return res.status(404).json({ error: { message: 'Video file not found' } });
      }
      
      const absolutePath = path.isAbsolute(filePath) 
        ? filePath 
        : path.join(process.cwd(), filePath);
      
      // Check file exists
      try {
        await fs.access(absolutePath);
      } catch {
        logger.error(`Video file not found: ${absolutePath}`);
        return res.status(404).json({ error: { message: 'Video file not found' } });
      }
      
      const stat = statSync(absolutePath);
      const fileSize = stat.size;
      const range = req.headers.range;
      
      // Determine content type
      const ext = path.extname(absolutePath).toLowerCase();
      const contentTypes = {
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.mov': 'video/quicktime',
        '.avi': 'video/x-msvideo',
        '.mkv': 'video/x-matroska'
      };
      const contentType = contentTypes[ext] || 'video/mp4';
      
      if (range) {
        // Parse range header
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        
        // Validate range
        if (start >= fileSize || end >= fileSize) {
          res.status(416).set({
            'Content-Range': `bytes */${fileSize}`
          });
          return res.end();
        }
        
        const chunkSize = end - start + 1;
        const readStream = createReadStream(absolutePath, { start, end });
        
        res.status(206).set({
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': contentType,
          'Cache-Control': 'private, max-age=3600'
        });
        
        readStream.pipe(res);
        
        readStream.on('error', (err) => {
          logger.error('Stream error:', err);
          if (!res.headersSent) {
            res.status(500).json({ error: { message: 'Streaming error' } });
          }
        });
        
      } else {
        // No range, stream entire file
        res.set({
          'Content-Length': fileSize,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'private, max-age=3600'
        });
        
        const readStream = createReadStream(absolutePath);
        readStream.pipe(res);
        
        readStream.on('error', (err) => {
          logger.error('Stream error:', err);
          if (!res.headersSent) {
            res.status(500).json({ error: { message: 'Streaming error' } });
          }
        });
      }
      
      // Increment view count (fire and forget)
      Video.findByIdAndUpdate(video._id, { $inc: { viewCount: 1 } }).catch(() => {});
      
    } catch (error) {
      logger.error('Streaming error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: { message: 'Failed to stream video' } });
      }
    }
  }
  
  /**
   * Get thumbnail image
   * @param {Object} req - Express request
   * @param {Object} res - Express response
   * @param {Object} video - Video document
   */
  async getThumbnail(req, res, video) {
    try {
      const thumbnailPath = video.paths.thumbnail;
      
      if (!thumbnailPath) {
        return res.status(404).json({ error: { message: 'Thumbnail not found' } });
      }
      
      const absolutePath = path.isAbsolute(thumbnailPath)
        ? thumbnailPath
        : path.join(process.cwd(), thumbnailPath);
      
      try {
        await fs.access(absolutePath);
      } catch {
        return res.status(404).json({ error: { message: 'Thumbnail not found' } });
      }
      
      res.set({
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=86400'
      });
      
      createReadStream(absolutePath).pipe(res);
      
    } catch (error) {
      logger.error('Thumbnail error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: { message: 'Failed to get thumbnail' } });
      }
    }
  }
}

module.exports = new StreamingService();
