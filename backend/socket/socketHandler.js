const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

let ioInstance = null;

/**
 * Initializes Socket.IO on the HTTP server for real-time network traffic,
 * alert notifications, device status updates, and dashboard refreshes.
 */
function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl === '*' ? '*' : [env.clientUrl, 'https://io-t-based-network-intrusion-detect.vercel.app', 'https://io-t-based-network-intrusion-detect.vercel.app'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) {
      socket.user = { guest: true };
      return next();
    }
    try {
      const decoded = jwt.verify(token, env.jwtSecret);
      socket.user = { id: decoded.id, role: decoded.role };
      return next();
    } catch (error) {
      socket.user = { guest: true };
      return next();
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.emit('system:connected', {
      message: 'Connected to NetGuard AI real-time telemetry stream',
      timestamp: new Date().toISOString(),
    });

    socket.on('telemetry:ping', () => {
      socket.emit('telemetry:pong', { timestamp: new Date().toISOString() });
    });

    socket.on('disconnect', () => {
      // Connection closed cleanly
    });
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

module.exports = { initSocket, getIO };
