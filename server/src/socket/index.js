const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config');
const logger = require('../utils/logger');

const setupSocketIO = (server) => {
  const io = new Server(server, {
    cors: {
      origin: config.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true
    }
  });
  
  // Authentication middleware for socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Authentication required'));
    }
    
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      socket.userId = decoded.userId;
      socket.orgId = decoded.orgId;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });
  
  io.on('connection', (socket) => {
    logger.debug(`Socket connected: ${socket.id}, user: ${socket.userId}`);
    
    // Join organization room for org-wide notifications
    socket.join(`org:${socket.orgId}`);
    
    // Subscribe to video updates
    socket.on('video:subscribe', ({ videoId }) => {
      const room = `video:${videoId}`;
      socket.join(room);
      logger.debug(`Socket ${socket.id} joined room ${room}`);
    });
    
    // Unsubscribe from video updates
    socket.on('video:unsubscribe', ({ videoId }) => {
      const room = `video:${videoId}`;
      socket.leave(room);
      logger.debug(`Socket ${socket.id} left room ${room}`);
    });
    
    socket.on('disconnect', () => {
      logger.debug(`Socket disconnected: ${socket.id}`);
    });
    
    socket.on('error', (error) => {
      logger.error(`Socket error for ${socket.id}:`, error);
    });
  });
  
  // Helper methods for emitting events
  io.emitVideoProgress = (videoId, progress, stage) => {
    io.to(`video:${videoId}`).emit('video:progress', {
      videoId,
      progress,
      stage,
      timestamp: new Date().toISOString()
    });
  };
  
  io.emitVideoCompleted = (videoId, data) => {
    io.to(`video:${videoId}`).emit('video:completed', {
      videoId,
      ...data,
      timestamp: new Date().toISOString()
    });
  };
  
  io.emitVideoFailed = (videoId, error) => {
    io.to(`video:${videoId}`).emit('video:failed', {
      videoId,
      error,
      timestamp: new Date().toISOString()
    });
  };
  
  io.emitVideoFlagged = (videoId, flags) => {
    io.to(`video:${videoId}`).emit('video:flagged', {
      videoId,
      flags,
      timestamp: new Date().toISOString()
    });
  };
  
  return io;
};

module.exports = setupSocketIO;
