/**
 * arSession.js  —  AR signaling via Ably (works on Vercel, no Socket.io needed)
 *
 * Drop-in replacement for the original Socket.io version.
 * Public API is identical so ARLiveFeedView and MobileCameraPage need no changes.
 *
 * How it works:
 *   - Both peers join an Ably channel named  ar-session-<sessionId>
 *   - WebRTC offer / answer / ICE are published as Ably messages
 *   - AR placement / drag events are also published as Ably messages
 *   - Ably delivers them in real-time to the other subscriber
 *
 * Setup:
 *   1. Create a free Ably account at https://ably.com
 *   2. Copy your API key (looks like  xxxxx.yyyyyy:zzzzzzz)
 *   3. Set  VITE_ABLY_API_KEY=<your key>  in .env  (dev)
 *      and  ABLY_API_KEY=<your key>  in Vercel env  (prod token endpoint)
 */

import Ably from 'ably';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

// ── Ably client factory ──────────────────────────────────────────────────────
// In production the browser fetches a short-lived token from /api/ably-token.
// In local dev you can set VITE_ABLY_API_KEY directly (key never sent to mobile).
function makeAblyClient(clientId) {
  const directKey = import.meta.env.VITE_ABLY_API_KEY;

  if (directKey) {
    // Local dev: use the key directly (safe on LAN, never committed)
    return new Ably.Realtime({ key: directKey, clientId });
  }

  // Production: fetch token from our serverless function
  return new Ably.Realtime({
    authUrl: '/api/ably-token',
    authMethod: 'GET',
    authParams: { clientId },
    clientId,
  });
}

/**
 * @param {'laptop' | 'mobile'} role
 * @param {string} sessionId
 * @param {(stream: MediaStream) => void | null} onRemoteStream  - laptop only
 * @param {(data: {placedItems, roomDimensions}) => void | null} onPlacement  - mobile only
 * @param {(data: {instanceId, pos3D}) => void | null} onDrag
 */
export function createARSession(role, sessionId, onRemoteStream, onPlacement, onDrag = null) {
  const clientId = `${role}-${Date.now()}`;
  let ablyClient  = null;
  let channel     = null;
  let pc          = null;   // RTCPeerConnection
  let localStream = null;

  // ── Peer connection ────────────────────────────────────────────────────────
  const makePeerConnection = () => {
    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        channel?.publish('ice-candidate', { candidate: event.candidate, from: role });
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

  // ── Incoming message handler ───────────────────────────────────────────────
  const handleMessage = async (msg) => {
    const { name, data } = msg;

    if (name === 'peer-joined') {
      // Mobile creates offer once laptop is in the channel
      if (role === 'mobile' && data.role === 'laptop') {
        await sendOffer();
      }
    }

    if (name === 'webrtc-offer' && data.from !== role) {
      if (role !== 'laptop') return;
      if (!pc) makePeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      channel.publish('webrtc-answer', { answer, from: role });
    }

    if (name === 'webrtc-answer' && data.from !== role) {
      if (role !== 'mobile' || !pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
    }

    if (name === 'ice-candidate' && data.from !== role) {
      if (pc && data.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
        } catch (e) {
          console.warn('[ICE] Could not add candidate:', e.message);
        }
      }
    }

    if (name === 'ar-placement' && data.from !== role) {
      if (onPlacement) onPlacement(data);
    }

    if (name === 'ar-drag' && data.from !== role) {
      if (onDrag) onDrag(data);
    }
  };

  // ── connect ────────────────────────────────────────────────────────────────
  const connect = () => {
    return new Promise((resolve, reject) => {
      ablyClient = makeAblyClient(clientId);
      channel = ablyClient.channels.get(`ar-session-${sessionId}`);

      ablyClient.connection.once('connected', () => {
        console.log(`[AR Session] Ably connected as ${role} (${clientId})`);

        // Subscribe to all messages on this channel
        channel.subscribe(handleMessage);

        // Announce presence
        channel.publish('peer-joined', { role, clientId });

        resolve(channel);
      });

      ablyClient.connection.once('failed', (err) => {
        console.error('[AR Session] Ably connection failed:', err);
        reject(err);
      });
    });
  };

  // ── startCamera (mobile only) ──────────────────────────────────────────────
  const startCamera = async () => {
    if (role !== 'mobile') throw new Error('startCamera() is for mobile only');
    makePeerConnection();
    localStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    return localStream;
  };

  // ── sendOffer (mobile after camera ready) ─────────────────────────────────
  const sendOffer = async () => {
    if (!pc) makePeerConnection();
    const offer = await pc.createOffer({ offerToReceiveVideo: false });
    await pc.setLocalDescription(offer);
    channel.publish('webrtc-offer', { offer, from: role });
  };

  // ── sendPlacement (laptop → mobile) ──────────────────────────────────────
  const sendPlacement = (placedItems, roomDimensions) => {
    channel?.publish('ar-placement', { placedItems, roomDimensions, from: role });
  };

  // ── sendDrag (either side) ────────────────────────────────────────────────
  const sendDrag = (instanceId, pos3D) => {
    channel?.publish('ar-drag', { instanceId, pos3D, from: role });
  };

  // ── close ─────────────────────────────────────────────────────────────────
  const close = () => {
    localStream?.getTracks().forEach((t) => t.stop());
    if (pc) { pc.close(); pc = null; }
    channel?.unsubscribe();
    ablyClient?.close();
  };

  return { connect, startCamera, sendOffer, sendPlacement, sendDrag, close };
}
