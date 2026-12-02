/**
 * api/signal.js  —  Vercel Node.js Serverless Function
 *
 * WebSocket relay server for AR sessions.
 * - Mobile sends camera frames as binary JPEG blobs + JSON control messages
 * - Laptop receives frames and renders them as a live video background
 * - No WebRTC. No TURN server. Works across any network (WiFi, mobile data).
 *
 * Message types (JSON, from either peer):
 *   { type: 'join',         role: 'laptop'|'mobile', sessionId }
 *   { type: 'ar-placement', placedItems, roomDimensions }
 *   { type: 'ar-drag',      instanceId, pos3D }
 *
 * Binary frames (from mobile):
 *   Raw JPEG bytes — laptop draws them directly into an <img> tag via blob URL
 */

import { WebSocketServer } from 'ws';

const sessions = new Map(); // sessionId → { laptop: ws|null, mobile: ws|null }

let wss = null;
function getWSS() {
  if (wss) return wss;

  wss = new WebSocketServer({ noServer: true });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const sessionId = url.searchParams.get('sessionId') || 'default';
    const role      = url.searchParams.get('role')      || 'unknown';

    if (!sessions.has(sessionId)) sessions.set(sessionId, { laptop: null, mobile: null });
    const session = sessions.get(sessionId);
    session[role] = ws;
    ws._role      = role;
    ws._sessionId = sessionId;

    console.log(`[Signal] ${role} joined session ${sessionId}`);

    // Notify the other peer
    const other = role === 'laptop' ? session.mobile : session.laptop;
    if (other?.readyState === 1) {
      other.send(JSON.stringify({ type: 'peer-joined', role }));
    }

    ws.on('message', (data, isBinary) => {
      const sess = sessions.get(ws._sessionId);
      if (!sess) return;
      const target = ws._role === 'laptop' ? sess.mobile : sess.laptop;
      if (!target || target.readyState !== 1) return;

      if (isBinary) {
        // Raw JPEG frame from mobile → forward directly to laptop
        target.send(data, { binary: true });
      } else {
        // JSON control message → forward as-is
        target.send(data);
      }
    });

    ws.on('close', () => {
      const sess = sessions.get(ws._sessionId);
      if (!sess) return;
      sess[ws._role] = null;
      const remaining = ws._role === 'laptop' ? sess.mobile : sess.laptop;
      if (remaining?.readyState === 1) {
        remaining.send(JSON.stringify({ type: 'peer-disconnected', role: ws._role }));
      }
      if (!sess.laptop && !sess.mobile) sessions.delete(ws._sessionId);
      console.log(`[Signal] ${ws._role} left session ${ws._sessionId}`);
    });

    ws.on('error', (err) => console.error(`[Signal] error:`, err.message));
  });

  return wss;
}

export default function handler(req, res) {
  if (req.headers.upgrade?.toLowerCase() !== 'websocket') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).json({ status: 'Signal server ready' });
  }
  getWSS().handleUpgrade(req, req.socket, Buffer.alloc(0), (ws) => {
    getWSS().emit('connection', ws, req);
  });
}
