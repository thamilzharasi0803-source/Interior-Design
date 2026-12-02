/**
 * arSession.js  —  AR signaling via native WebSocket → /api/signal
 *
 * Drop-in replacement for the old Socket.io version.
 * Public API is identical so ARLiveFeedView and MobileCameraPage need no changes.
 *
 * How it works:
 *   • Both peers open a WebSocket to  wss://<host>/api/signal?sessionId=X&role=Y
 *   • The Vercel Node.js serverless function at api/signal.js relays messages
 *     between the laptop and mobile in the same session room
 *   • WebRTC offer / answer / ICE are relayed as JSON messages
 *   • AR placement / drag events are relayed the same way
 *   • No third-party service. No API key. Works on Vercel free tier.
 */

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * @param {'laptop' | 'mobile'} role
 * @param {string} sessionId
 * @param {(stream: MediaStream) => void | null} onRemoteStream  - laptop only
 * @param {(data: {placedItems, roomDimensions}) => void | null} onPlacement  - mobile only
 * @param {(data: {instanceId, pos3D}) => void | null} onDrag
 */
export function createARSession(role, sessionId, onRemoteStream, onPlacement, onDrag = null) {
  let ws = null;
  let pc = null;
  let localStream = null;

  // ── Build the WebSocket URL ───────────────────────────────────────────────
  // On Vercel:   wss://your-app.vercel.app/api/signal?...
  // On localhost: ws://localhost:5000/api/signal?...  (dev backend still runs)
  function getSignalUrl() {
    const { protocol, hostname, port } = window.location;
    const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';

    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
    if (isLocalhost) {
      // Dev: point at the local Express backend (port 5000)
      const devBackend = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5000';
      const devWs = devBackend.replace(/^http/, 'ws');
      return `${devWs}/api/signal?sessionId=${sessionId}&role=${role}`;
    }

    // Production: same origin, Vercel handles the upgrade
    const portStr = port ? `:${port}` : '';
    return `${wsProto}//${hostname}${portStr}/api/signal?sessionId=${sessionId}&role=${role}`;
  }

  // ── Peer connection ───────────────────────────────────────────────────────
  const makePeerConnection = () => {
    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        send('ice-candidate', { candidate: event.candidate });
      }
    };

    if (role === 'laptop' && onRemoteStream) {
      pc.ontrack = (event) => {
        if (event.streams?.[0]) onRemoteStream(event.streams[0]);
      };
    }

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] Connection state: ${pc.connectionState}`);
    };

    return pc;
  };

  // ── Send a message via WebSocket ──────────────────────────────────────────
  const send = (type, payload) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type, payload }));
    }
  };

  // ── Throttle helper: returns a fn that fires at most once per `ms` ────────
  function throttle(fn, ms) {
    let last = 0;
    return (...args) => {
      const now = Date.now();
      if (now - last >= ms) { last = now; fn(...args); }
    };
  }

  // ── Handle incoming messages ──────────────────────────────────────────────
  const handleMessage = async (type, payload) => {
    if (type === 'peer-joined') {
      console.log(`[AR Session] Peer joined: ${payload.role}`);
      // Mobile creates the offer once it knows the laptop is present
      if (role === 'mobile' && payload.role === 'laptop') {
        await sendOffer();
      }
    }

    if (type === 'webrtc-offer') {
      if (role !== 'laptop') return;
      if (!pc) makePeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send('webrtc-answer', { answer });
    }

    if (type === 'webrtc-answer') {
      if (role !== 'mobile' || !pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
    }

    if (type === 'ice-candidate') {
      if (pc && payload.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch (e) {
          console.warn('[ICE] Could not add candidate:', e.message);
        }
      }
    }

    if (type === 'ar-placement') {
      if (onPlacement) onPlacement(payload);
    }

    if (type === 'ar-drag') {
      if (onDrag) onDrag(payload);
    }

    if (type === 'peer-disconnected') {
      console.log(`[AR Session] Peer disconnected: ${payload.role}`);
    }
  };

  // ── connect ───────────────────────────────────────────────────────────────
  const connect = () => {
    return new Promise((resolve, reject) => {
      const url = getSignalUrl();
      console.log(`[AR Session] Connecting to ${url}`);
      ws = new WebSocket(url);

      ws.onopen = () => {
        console.log(`[AR Session] WebSocket open as ${role}`);
        resolve(ws);
      };

      ws.onmessage = (event) => {
        try {
          const { type, payload } = JSON.parse(event.data);
          handleMessage(type, payload);
        } catch (e) {
          console.warn('[AR Session] Bad message:', e);
        }
      };

      ws.onerror = (err) => {
        console.error('[AR Session] WebSocket error:', err);
        reject(err);
      };

      ws.onclose = () => {
        console.log('[AR Session] WebSocket closed');
      };
    });
  };

  // ── startCamera (mobile only) ─────────────────────────────────────────────
  const startCamera = async () => {
    if (role !== 'mobile') throw new Error('startCamera() is for mobile only');
    makePeerConnection();
    localStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'environment',
        width:  { ideal: 640 },   // ↓ from 1280 — halves bandwidth & CPU
        height: { ideal: 480 },   // ↓ from 720
        frameRate: { ideal: 24, max: 30 }, // cap framerate
      },
      audio: false,
    });
    localStream.getTracks().forEach((track) => {
      const sender = pc.addTrack(track, localStream);
      // Cap bitrate so the stream doesn't overwhelm the connection
      if (sender && typeof sender.setParameters === 'function') {
        try {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) params.encodings = [{}];
          params.encodings[0].maxBitrate = 800_000; // 800 kbps
          params.encodings[0].maxFramerate = 24;
          sender.setParameters(params).catch(() => {});
        } catch (_) {}
      }
    });
    return localStream;
  };

  // ── sendOffer (mobile, after camera is ready) ─────────────────────────────
  const sendOffer = async () => {
    if (!pc) makePeerConnection();
    const offer = await pc.createOffer({ offerToReceiveVideo: false });
    await pc.setLocalDescription(offer);
    send('webrtc-offer', { offer });
  };

  // ── sendPlacement (laptop → mobile) ──────────────────────────────────────
  const sendPlacement = (placedItems, roomDimensions) => {
    send('ar-placement', { placedItems, roomDimensions });
  };

  // ── sendDrag (either side) — throttled to 30 msgs/sec max ────────────────
  const sendDrag = throttle((instanceId, pos3D) => {
    send('ar-drag', { instanceId, pos3D });
  }, 33); // ~30 fps

  // ── close ─────────────────────────────────────────────────────────────────
  const close = () => {
    localStream?.getTracks().forEach((t) => t.stop());
    if (pc) { pc.close(); pc = null; }
    if (ws) { ws.close(); ws = null; }
  };

  return { connect, startCamera, sendOffer, sendPlacement, sendDrag, close };
}
