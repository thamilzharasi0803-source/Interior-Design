import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server as SocketIO } from 'socket.io';
import { networkInterfaces } from 'os';
import authRoutes from './routes/authRoutes.js';
import furnitureRoutes from './routes/furnitureRoutes.js';
import designRoutes from './routes/designRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// CORS setup
const configuredOrigins = (process.env.CORS_ORIGIN || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOptions = {
  origin: configuredOrigins.length === 1 && configuredOrigins[0] === '*'
    ? '*'
    : configuredOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'AR Interior Designer Backend',
    version: '1.0.0',
  });
});

// Local IP endpoint — used by the AR QR code generator so phones can connect
app.get('/api/local-ip', (req, res) => {
  const nets = networkInterfaces();
  let lanIp = '127.0.0.1';
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        lanIp = net.address;
        break;
      }
    }
    if (lanIp !== '127.0.0.1') break;
  }
  res.json({ ip: lanIp });
});

// Route Mounts
app.use('/api/auth', authRoutes);
app.use('/api/furniture', furnitureRoutes);
app.use('/api/designs', designRoutes);

// 404 Handler for undefined API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API route ${req.originalUrl} not found.`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Global server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error occurred.',
  });
});

// ─── HTTP server + Socket.io for WebRTC AR signaling ─────────────────────────
const httpServer = createServer(app);

const io = new SocketIO(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// Track which sockets are in each session and their role
const sessions = new Map(); // sessionId → { laptop: socketId | null, mobile: socketId | null }

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // Both laptop and mobile call this to join a named AR session
  socket.on('join-ar-session', ({ sessionId, role }) => {
    socket.join(sessionId);
    socket.data.sessionId = sessionId;
    socket.data.role = role; // 'laptop' | 'mobile'

    if (!sessions.has(sessionId)) {
      sessions.set(sessionId, { laptop: null, mobile: null });
    }
    const session = sessions.get(sessionId);
    session[role] = socket.id;

    console.log(`[AR Session] ${role} joined session ${sessionId}`);

    // Notify the other peer that someone joined
    socket.to(sessionId).emit('peer-joined', { role });
  });

  // ── WebRTC signaling relay ───────────────────────────────────────────────────
  // Mobile sends offer → relay to laptop
  socket.on('webrtc-offer', ({ sessionId, offer }) => {
    console.log(`[WebRTC] Offer from ${socket.data.role} in session ${sessionId}`);
    socket.to(sessionId).emit('webrtc-offer', { offer });
  });

  // Laptop sends answer → relay to mobile
  socket.on('webrtc-answer', ({ sessionId, answer }) => {
    console.log(`[WebRTC] Answer from ${socket.data.role} in session ${sessionId}`);
    socket.to(sessionId).emit('webrtc-answer', { answer });
  });

  // ICE candidates – relay to other peer
  socket.on('ice-candidate', ({ sessionId, candidate }) => {
    socket.to(sessionId).emit('ice-candidate', { candidate });
  });

  // ── AR state sync ────────────────────────────────────────────────────────────
  // Laptop places furniture → broadcast placement state to mobile
  socket.on('ar-placement', ({ sessionId, placedItems, roomDimensions }) => {
    socket.to(sessionId).emit('ar-placement', { placedItems, roomDimensions });
  });

  // Mobile drags furniture → broadcast updated position to laptop
  socket.on('ar-drag', ({ sessionId, instanceId, pos3D }) => {
    socket.to(sessionId).emit('ar-drag', { instanceId, pos3D });
  });

  socket.on('disconnect', () => {
    const { sessionId, role } = socket.data;
    if (sessionId && sessions.has(sessionId)) {
      const session = sessions.get(sessionId);
      if (session[role] === socket.id) {
        session[role] = null;
      }
      // Clean up empty sessions
      if (!session.laptop && !session.mobile) {
        sessions.delete(sessionId);
      }
      io.to(sessionId).emit('peer-disconnected', { role });
    }
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });
});

httpServer.listen(PORT, () => {
  console.log(`AR Interior Designer Backend running on http://localhost:${PORT}`);
  console.log(`Socket.io AR signaling active`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Database URL: ${process.env.DATABASE_URL || 'file:./dev.db'}`);
});

export default app;
