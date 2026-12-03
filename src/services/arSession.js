/**
 * arSession.js  —  AR session over WebSocket (no WebRTC, no TURN server)
 *
 * Architecture:
 *   Mobile  →  captures camera frames smoothly via rAF/rVFC + backpressure
 *           →  sends JPEG binary frames over WebSocket to /api/signal
 *           →  server relays binary to laptop instantly
 *   Laptop  →  receives binary frames, renders them onto a 2D canvas
 *           →  sends furniture placement JSON back to mobile
 */

function isLocalDevHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.endsWith('.local') ||
    /^192\.168\.\d+\.\d+$/.test(hostname) ||
    /^10\.\d+\.\d+\.\d+$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(hostname)
  );
}

function getSignalUrl(sessionId, role) {
  const { protocol, hostname } = window.location;
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';

  // In local dev (laptop or phone on LAN), always use same-origin WebSocket via Vite proxy.
  // This avoids mixed-content ws:// blocks on HTTPS, localhost-on-phone mistakes, and extra port issues.
  if (import.meta.env.DEV || isLocalDevHost(hostname)) {
    return `${wsProto}//${window.location.host}/api/signal?sessionId=${encodeURIComponent(sessionId)}&role=${encodeURIComponent(role)}`;
  }

  // Production (e.g. Vercel + Render): use configured backend or known Render URL
  const renderBackend = import.meta.env.VITE_BACKEND_URL || 'https://interior-design-h9rh.onrender.com';
  const wsBase = renderBackend.replace(/^http/, 'ws');
  return `${wsBase}/api/signal?sessionId=${encodeURIComponent(sessionId)}&role=${encodeURIComponent(role)}`;
}

function throttle(fn, ms) {
  let last = 0;
  return (...args) => {
    const now = performance.now();
    if (now - last >= ms) {
      last = now;
      fn(...args);
    }
  };
}

/**
 * @param {'laptop'|'mobile'} role
 * @param {string} sessionId
 * @param {(blob: Blob) => void | null} onFrame
 * @param {(data: { placedItems, roomDimensions }) => void | null} onPlacement
 * @param {(data: { instanceId, pos3D, final?: boolean }) => void | null} onDrag
 * @param {(connected: boolean, peerRole?: string) => void | null} onPeerChange
 */
export function createARSession(
  role,
  sessionId,
  onFrame,
  onPlacement,
  onDrag = null,
  onPeerChange = null,
) {
  let ws = null;
  let localStream = null;
  let videoEl = null;
  let rafId = null;
  let rvfcId = null;
  let closed = false;

  const sendJSON = (obj) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  };

  const sendBinary = (blob) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(blob);
    }
  };

  const handleMessage = (event) => {
    if (event.data instanceof Blob) {
      if (role === 'laptop' && onFrame) {
        onFrame(event.data);
      }
      return;
    }

    try {
      const msg = JSON.parse(event.data);
      const peerRole = msg.role || msg.payload?.role;
      if (msg.type === 'peer-joined') {
        onPeerChange?.(true, peerRole);
      } else if (msg.type === 'peer-disconnected') {
        onPeerChange?.(false, peerRole);
      } else if (msg.type === 'ar-placement' && onPlacement) {
        onPlacement(msg);
      } else if (msg.type === 'ar-drag' && onDrag) {
        onDrag(msg);
      }
    } catch (_) {}
  };

  const connect = () => new Promise((resolve, reject) => {
    const url = getSignalUrl(sessionId, role);
    let settled = false;

    try {
      ws = new WebSocket(url);
    } catch (err) {
      reject(new Error(err?.message || 'Could not initialize AR connection.'));
      return;
    }

    ws.binaryType = 'blob';

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        try { ws?.close(); } catch (_) {}
        reject(new Error('AR server connection timed out. Check that laptop and phone are on the same Wi-Fi.'));
      }
    }, 10000);

    ws.onopen = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(ws);
    };

    ws.onmessage = handleMessage;

    ws.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error('Could not connect to AR session server. Ensure HTTPS is accepted and both devices share Wi-Fi.'));
    };

    ws.onclose = () => {
      clearTimeout(timeout);
      if (!settled) {
        settled = true;
        reject(new Error('AR session connection closed before opening.'));
      }
    };
  });

  const startCamera = async () => {
    if (role !== 'mobile') throw new Error('startCamera() is mobile-only');

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      throw new Error('Camera API unavailable. Please open this page over HTTPS and grant camera permission.');
    }

    // Request smooth 30fps+ stream for local phone preview and crisp AR frames
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: false,
      });
    } catch (primaryErr) {
      // Fallback to basic rear/any camera constraints if device rejects ideal resolution/fps
      if (primaryErr?.name === 'OverconstrainedError' || primaryErr?.name === 'ConstraintNotSatisfiedError') {
        localStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } else {
        throw primaryErr;
      }
    }

    // Hidden video element used strictly to sample frames onto capture canvas
    videoEl = document.createElement('video');
    videoEl.srcObject = localStream;
    videoEl.playsInline = true;
    videoEl.muted = true;
    await videoEl.play();

    const MAX_DIM = 560;
    const MIN_FRAME_INTERVAL_MS = 33; // ~30 fps cap
    const MAX_BUFFERED_BYTES = 64 * 1024; // 64 KB backpressure prevents latency buildup

    let canvas = null;
    let ctx = null;
    let useOffscreen = false;
    let lastW = 0;
    let lastH = 0;
    let encoding = false;
    let lastSentAt = 0;

    const ensureCanvas = (w, h) => {
      if (canvas && lastW === w && lastH === h) return;
      lastW = w;
      lastH = h;
      if (typeof OffscreenCanvas !== 'undefined') {
        canvas = new OffscreenCanvas(w, h);
        ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
        useOffscreen = typeof canvas.convertToBlob === 'function';
      } else {
        canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
        useOffscreen = false;
      }
    };

    const captureFrame = () => {
      if (closed) return;
      if (
        !ws ||
        ws.readyState !== WebSocket.OPEN ||
        encoding ||
        ws.bufferedAmount > MAX_BUFFERED_BYTES ||
        videoEl.readyState < 2 ||
        videoEl.videoWidth === 0
      ) {
        return;
      }

      const now = performance.now();
      if (now - lastSentAt < MIN_FRAME_INTERVAL_MS) return;

      const vw = videoEl.videoWidth;
      const vh = videoEl.videoHeight;
      const scale = Math.min(1, MAX_DIM / Math.max(vw, vh));
      const tw = Math.max(2, Math.round((vw * scale) / 2) * 2);
      const th = Math.max(2, Math.round((vh * scale) / 2) * 2);

      ensureCanvas(tw, th);
      encoding = true;
      lastSentAt = now;
      ctx.drawImage(videoEl, 0, 0, tw, th);

      if (useOffscreen) {
        canvas
          .convertToBlob({ type: 'image/jpeg', quality: 0.55 })
          .then((blob) => {
            if (!closed && blob) sendBinary(blob);
          })
          .catch(() => {})
          .finally(() => {
            encoding = false;
          });
      } else {
        canvas.toBlob(
          (blob) => {
            if (!closed && blob) sendBinary(blob);
            encoding = false;
          },
          'image/jpeg',
          0.55,
        );
      }
    };

    if (typeof videoEl.requestVideoFrameCallback === 'function') {
      const onVideoFrame = () => {
        if (closed) return;
        captureFrame();
        rvfcId = videoEl.requestVideoFrameCallback(onVideoFrame);
      };
      rvfcId = videoEl.requestVideoFrameCallback(onVideoFrame);
    } else {
      const loop = () => {
        if (closed) return;
        captureFrame();
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return localStream;
  };

  const sendPlacement = (placedItems, roomDimensions) => {
    sendJSON({ type: 'ar-placement', placedItems, roomDimensions });
  };

  const sendDrag = throttle((instanceId, pos3D) => {
    sendJSON({ type: 'ar-drag', instanceId, pos3D, final: false });
  }, 16);

  const sendDragEnd = (instanceId, pos3D) => {
    sendJSON({ type: 'ar-drag', instanceId, pos3D, final: true });
  };

  const close = () => {
    closed = true;
    if (rafId !== null) cancelAnimationFrame(rafId);
    if (rvfcId !== null && videoEl?.cancelVideoFrameCallback) {
      try { videoEl.cancelVideoFrameCallback(rvfcId); } catch (_) {}
    }
    if (videoEl) {
      try { videoEl.pause(); } catch (_) {}
      videoEl.srcObject = null;
      videoEl = null;
    }
    localStream?.getTracks().forEach((t) => t.stop());
    localStream = null;
    ws?.close();
    ws = null;
  };

  const sendOffer = () => {};

  return { connect, startCamera, sendOffer, sendPlacement, sendDrag, sendDragEnd, close };
}
