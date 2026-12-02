/**
 * api/signal.js  —  Vercel Node.js Serverless Function
 *
 * Handles WebSocket upgrades for AR session signaling.
 * Both the laptop and phone connect here; messages are relayed
 * between the two peers in the same session room.
 *
 * No third-party services. No API keys. Pure Node.js + ws.
 *
 * URL:  wss://your-app.vercel.app/api/signal?sessionId=XXXX&role=laptop
 */

import { WebSocketServer } from 'ws';

// In-memory session map: sessionId → { laptop: ws | null, mobile: ws | null }
// Each function instance has its own map, but Vercel Fluid Compute keeps
// instances alive and reuses them, so peers in the same session land on the
// same instance via sticky routing (or reconnect quickly if they don't).
const sessions = new Map();

// Create a single WSS that we reuse across invocations (module-level singleton).
// Vercel reuses the module between requests in the same instance.
let wss = null;

function getWSS() {
  if (!wss) {
    wss = new WebSocketServer({ noServer: true });

    wss.on('connection', (ws, req) => {
      const url = new URL(req.url, 'http://localhost');
      const sessionId = url.searchParams.get('sessionId') || 'default';
      const role = url.searchParams.get('role') || 'unknown'; // 'laptop' | 'mobile'

      // Register peer in session
      if (!sessions.has(sessionId)) {
        sessions.set(sessionId, { laptop: null, mobile: null });
      }
      const session = sessions.get(sessionId);
      session[role] = ws;

      console.log(`[Signal] ${role} joined session ${sessionId}`);

      // Tell the other peer someone joined
      const other = role === 'laptop' ? session.mobile : session.laptop;
      if (other && other.readyState === 1 /* OPEN */) {
        other.send(JSON.stringify({ type: 'peer-joined', role }));
      }

      ws.on('message', (raw) => {
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }

        const { type, payload } = msg;
        const sess = sessions.get(sessionId);
        if (!sess) return;

        const target = role === 'laptop' ? sess.mobile : sess.laptop;
        if (target && target.readyState === 1) {
          target.send(JSON.stringify({ type, payload }));
        }
      });

      ws.on('close', () => {
        const sess = sessions.get(sessionId);
        if (!sess) return;
        sess[role] = null;

        const remaining = role === 'laptop' ? sess.mobile : sess.laptop;
        if (remaining && remaining.readyState === 1) {
          remaining.send(JSON.stringify({ type: 'peer-disconnected', role }));
        }

        if (!sess.laptop && !sess.mobile) {
          sessions.delete(sessionId);
        }
        console.log(`[Signal] ${role} left session ${sessionId}`);
      });

      ws.on('error', (err) => {
        console.error(`[Signal] ws error (${role}/${sessionId}):`, err.message);
      });
    });
  }
  return wss;
}

// Vercel calls this for every incoming HTTP request to /api/signal
export default function handler(req, res) {
  // Only upgrade WebSocket requests
  if (req.headers.upgrade?.toLowerCase() !== 'websocket') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.status(200).json({ status: 'Signal server ready', protocol: 'websocket' });
    return;
  }

  // Perform the WebSocket upgrade
  getWSS().handleUpgrade(req, req.socket, Buffer.alloc(0), (ws) => {
    getWSS().emit('connection', ws, req);
  });
}
