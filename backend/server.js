import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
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

// Always allow known production frontends (Vercel + GitHub Pages)
const PRODUCTION_ORIGINS = [
  'https://interior-design-xi-flame.vercel.app',
  'https://thamilzharasi0803-source.github.io',
];
if (configuredOrigins[0] !== '*') {
  for (const origin of PRODUCTION_ORIGINS) {
    if (!configuredOrigins.includes(origin)) configuredOrigins.push(origin);
  }
}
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

// ─── HTTP server + native WebSocket signaling ─────────────────────────────
const httpServer = createServer(app);

const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

// In-memory session map: sessionId → { laptop: ws | null, mobile: ws | null }
const sessions = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const sessionId = url.searchParams.get('sessionId') || 'default';
  const role = url.searchParams.get('role') || 'unknown';

  if (!sessions.has(sessionId)) sessions.set(sessionId, { laptop: null, mobile: null });
  const session = sessions.get(sessionId);

  // Close superseded socket for the same role cleanly
  const prevWs = session[role];
  if (prevWs && prevWs !== ws && prevWs.readyState <= 1) {
    try { prevWs.close(1000, 'replaced'); } catch {}
  }
  session[role] = ws;

  console.log(`[Signal] ${role} joined session ${sessionId}`);

  // Notify both peers if the counterpart is already connected
  const otherRole = role === 'laptop' ? 'mobile' : 'laptop';
  const other = session[otherRole];
  if (other && other.readyState === 1) {
    other.send(JSON.stringify({ type: 'peer-joined', role, payload: { role } }));
    ws.send(JSON.stringify({ type: 'peer-joined', role: otherRole, payload: { role: otherRole } }));
  }

  ws.on('message', (data, isBinary) => {
    const sess = sessions.get(sessionId);
    if (!sess) return;
    const target = role === 'laptop' ? sess.mobile : sess.laptop;
    if (!target || target.readyState !== 1) return;
    // Relay as-is: binary (JPEG frames) or text (JSON control messages)
    target.send(data, { binary: isBinary });
  });

  ws.on('close', () => {
    const sess = sessions.get(sessionId);
    if (!sess) return;
    // Only clear if this socket is still the active one for this role
    if (sess[role] === ws) {
      sess[role] = null;
      const remaining = role === 'laptop' ? sess.mobile : sess.laptop;
      if (remaining && remaining.readyState === 1) {
        remaining.send(JSON.stringify({ type: 'peer-disconnected', role, payload: { role } }));
      }
      console.log(`[Signal] ${role} left session ${sessionId}`);
    }
    if (!sess.laptop && !sess.mobile) sessions.delete(sessionId);
  });

  ws.on('error', (err) => console.error(`[Signal] error (${role}/${sessionId}):`, err.message));
});

// Upgrade HTTP → WebSocket only for /api/signal
httpServer.on('upgrade', (req, socket, head) => {
  if (req.url?.startsWith('/api/signal')) {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  } else {
    socket.destroy();
  }
});

httpServer.listen(PORT, () => {
  console.log(`AR Interior Designer Backend running on http://localhost:${PORT}`);
  console.log(`WebSocket signaling active at ws://localhost:${PORT}/api/signal`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
