const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Project = require('../models/Project');
const { setIO } = require('../services/realtime');
const { allowedOrigins } = require('../config/env');

function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: allowedOrigins(), credentials: true },
  });
  setIO(io);

  // Authenticate every socket with the same JWT used for REST calls.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const { id } = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(id);
      if (!user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const { user } = socket;
    socket.join(`user:${user._id}`);
    if (user.role === 'admin') {
      socket.join('admins');
    } else {
      const projects = await Project.find({ members: user._id }).select('_id');
      projects.forEach((p) => socket.join(`project:${p._id}`));
    }
  });

  return io;
}

module.exports = initSockets;
