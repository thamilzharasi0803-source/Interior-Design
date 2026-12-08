/**
 * arSession.js  —  AR session over WebSocket (no WebRTC, no TURN server)
 *
 * Architecture:
 *   Mobile  →  captures camera frames via <canvas>.toBlob()
 *           →  sends JPEG binary frames over WebSocket to /api/signal
 *           →  server relays binary to laptop instantly
 *   Laptop  →  receives binary frames, renders them in an <img> tag
 *           →  sends furniture placement JSON back to mobile
 *
 * Works on any network: WiFi, mobile data, different subnets.
 * No WebRTC. No STUN/TURN. No peer negotiation.
 */

// ── Helpers ───────────────────────────────────────────────────────────────────
function getSignalUrl(sessionId, role) {
  const { protocol, hostname, port } = window.location;
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';

  if (isLocalhost) {
    const backend = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
    const wsBase  = backend.replace(/^http/, 'ws');
    return `${wsBase}/api/signal?sessionId=${sessionId}&role=${role}`;
  }

  // Production: use Render backend URL if set, otherwise fallback to known Render URL
  const renderBackend = import.meta.env.VITE_BACKEND_URL || 'https://interior-design-h9rh.onrender.com';
  if (renderBackend) {
    const wsBase = renderBackend.replace(/^http/, 'ws');
    return `${wsBase}/api/signal?sessionId=${sessionId}&role=${role}`;
  }

  const portStr = port ? `:${port}` : '';
  return `${wsProto}//${hostname}${portStr}/api/signal?sessionId=${sessionId}&role=${role}`;
}

function throttle(fn, ms) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= ms) { last = now; fn(...args); }
  };
}

// ── Factory ───────────────────────────────────────────────────────────────────
/**
 * @param {'laptop'|'mobile'} role
 * @param {string}            sessionId
 * @param {(dataUrl:string)=>void|null}              onFrame      — laptop: called with each JPEG data URL
 * @param {(data:{placedItems,roomDimensions})=>void|null} onPlacement — mobile: furniture sync from laptop
 * @param {(data:{instanceId,pos3D})=>void|null}     onDrag       — both: live drag sync
 */
export function createARSession(role, sessionId, onFrame, onPlacement, onDrag = null) {
  let ws           = null;
  let localStream  = null;
  let captureTimer = null;   // interval for frame capture on mobile
  let captureCanvas = null;  // hidden canvas for frame extraction
  let captureCtx    = null;

  // ── WebSocket send helpers ────────────────────────────────────────────────
  const sendJSON = (obj) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  };

  const sendBinary = (blob) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(blob);
  };

  // ── Incoming message handler ──────────────────────────────────────────────
  const handleMessage = (event) => {
    // Binary → JPEG frame (laptop side only)
    if (event.data instanceof Blob) {
      if (role === 'laptop' && onFrame) {
        // Pass raw Blob — receiver uses createImageBitmap directly, no URL needed
        onFrame(event.data);
      }
      return;
    }

    // JSON control message
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'peer-joined') {
        console.log(`[AR Session] Peer joined: ${msg.role}`);
      }
      if (msg.type === 'peer-disconnected') {
        console.log(`[AR Session] Peer disconnected: ${msg.role}`);
      }
      if (msg.type === 'ar-placement' && onPlacement) {
        onPlacement(msg);
      }
      if (msg.type === 'ar-drag' && onDrag) {
        onDrag(msg);
      }
    } catch (_) {}
  };

  // ── connect ───────────────────────────────────────────────────────────────
  const connect = () => new Promise((resolve, reject) => {
    const url = getSignalUrl(sessionId, role);
    console.log(`[AR Session] Connecting as ${role} → ${url}`);
    ws = new WebSocket(url);
    ws.binaryType = 'blob';

    ws.onopen    = () => { console.log(`[AR Session] WS open (${role})`); resolve(ws); };
    ws.onmessage = handleMessage;
    ws.onerror   = (e) => { console.error('[AR Session] WS error', e); reject(e); };
    ws.onclose   = ()  => console.log('[AR Session] WS closed');
  });

  // ── startCamera (mobile) ──────────────────────────────────────────────────
  const startCamera = async () => {
    if (role !== 'mobile') throw new Error('startCamera() is mobile-only');

    localStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'environment',
        width:  { ideal: 480 },
        height: { ideal: 360 },
        frameRate: { ideal: 10, max: 15 },
      },
      audio: false,
    });

    // Hidden video element to draw frames from
    const video = document.createElement('video');
    video.srcObject = localStream;
    video.playsInline = true;
    video.muted = true;
    await video.play();

    // Canvas to extract JPEG frames
    captureCanvas = document.createElement('canvas');
    captureCanvas.width  = 480;
    captureCanvas.height = 360;
    captureCtx = captureCanvas.getContext('2d');

    // Send a JPEG frame ~8 fps — steady on Render free tier WebSocket
    const FPS = 8;
    let sending = false; // backpressure: don't send until previous frame is delivered
    captureTimer = setInterval(() => {
      if (ws?.readyState !== WebSocket.OPEN) return;
      if (sending) return; // skip frame if still sending previous
      sending = true;
      captureCtx.drawImage(video, 0, 0, 480, 360);
      captureCanvas.toBlob((blob) => {
        if (blob) sendBinary(blob);
        sending = false;
      }, 'image/jpeg', 0.4); // 0.4 quality — fast transfer, still readable
    }, 1000 / FPS);

    return localStream;
  };

  // ── sendPlacement (laptop → mobile) ──────────────────────────────────────
  const sendPlacement = (placedItems, roomDimensions) => {
    sendJSON({ type: 'ar-placement', placedItems, roomDimensions });
  };

  // ── sendDrag — throttled 30fps ────────────────────────────────────────────
  const sendDrag = throttle((instanceId, pos3D) => {
    sendJSON({ type: 'ar-drag', instanceId, pos3D });
  }, 33);

  // ── close ─────────────────────────────────────────────────────────────────
  const close = () => {
    clearInterval(captureTimer);
    localStream?.getTracks().forEach((t) => t.stop());
    ws?.close();
    ws = null;
  };

  // Keep old WebRTC stubs so callers that call sendOffer() don't crash
  const sendOffer = () => {};

  return { connect, startCamera, sendOffer, sendPlacement, sendDrag, close };
}
