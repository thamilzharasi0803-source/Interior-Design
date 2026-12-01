/**
 * arSession.js
 * Shared helper that manages:
 *   - Socket.io connection to the signaling server
 *   - WebRTC peer connection setup (offer / answer / ICE)
 *   - AR placement state sync over the data channel
 *
 * Usage (laptop):
 *   const session = createARSession('laptop', sessionId, onRemoteStream, onPlacement);
 *   await session.connect();
 *   session.sendPlacement(placedItems, roomDimensions);
 *   session.close();
 *
 * Usage (mobile):
 *   const session = createARSession('mobile', sessionId, null, onPlacement);
 *   await session.connect();
 *   const stream = await session.startCamera();
 *   session.close();
 */

import { io } from 'socket.io-client';

// Always connect to the same origin as the page — Vite proxies /socket.io → backend.
// This avoids mixed-content blocks (HTTPS page → HTTP backend).
const SIGNAL_URL = window.location.origin;

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * @param {'laptop' | 'mobile'} role
 * @param {string} sessionId
 * @param {(stream: MediaStream) => void | null} onRemoteStream  - laptop only
 * @param {(data: {placedItems, roomDimensions}) => void | null} onPlacement - mobile only
 * @param {(data: {instanceId, pos3D}) => void | null} onDrag - live drag sync
 */
export function createARSession(role, sessionId, onRemoteStream, onPlacement, onDrag = null) {
  let socket = null;
  let pc = null;        // RTCPeerConnection
  let localStream = null;

  const makePeerConnection = () => {
    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('ice-candidate', { sessionId, candidate: event.candidate });
      }
    };

    // Laptop: receive remote video track from mobile
    if (role === 'laptop' && onRemoteStream) {
      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          onRemoteStream(event.streams[0]);
        }
      };
    }

    pc.onconnectionstatechange = () => {
      console.log(`[WebRTC] Connection state: ${pc.connectionState}`);
    };

    return pc;
  };

  const connect = () => {
    return new Promise((resolve) => {
      socket = io(SIGNAL_URL, { transports: ['websocket', 'polling'] });

      socket.on('connect', () => {
        console.log(`[AR Session] Socket connected as ${role}`);
        socket.emit('join-ar-session', { sessionId, role });
      });

      socket.on('peer-joined', async ({ role: peerRole }) => {
        console.log(`[AR Session] Peer joined: ${peerRole}`);
        // Mobile is the offerer once laptop is present
        if (role === 'mobile' && peerRole === 'laptop') {
          await sendOffer();
        }
      });

      // Laptop receives offer → send answer
      socket.on('webrtc-offer', async ({ offer }) => {
        if (role !== 'laptop') return;
        if (!pc) makePeerConnection();
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', { sessionId, answer });
      });

      // Mobile receives answer
      socket.on('webrtc-answer', async ({ answer }) => {
        if (role !== 'mobile' || !pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      });

      // Both sides receive ICE candidates
      socket.on('ice-candidate', async ({ candidate }) => {
        if (pc && candidate) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          } catch (e) {
            console.warn('[ICE] Could not add candidate:', e.message);
          }
        }
      });

      // Mobile receives placement updates from laptop
      socket.on('ar-placement', (data) => {
        if (onPlacement) onPlacement(data);
      });

      // Both sides receive live drag position updates from the other peer
      socket.on('ar-drag', (data) => {
        if (onDrag) onDrag(data);
      });

      socket.on('peer-disconnected', ({ role: peerRole }) => {
        console.log(`[AR Session] Peer disconnected: ${peerRole}`);
      });

      socket.on('connect_error', (err) => {
        console.error('[AR Session] Socket connection error:', err.message);
      });

      resolve(socket);
    });
  };

  /**
   * Mobile: get camera stream and add tracks to peer connection
   * @returns {Promise<MediaStream>}
   */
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

  /**
   * Mobile: create and send WebRTC offer after adding tracks
   */
  const sendOffer = async () => {
    if (!pc) makePeerConnection();
    const offer = await pc.createOffer({ offerToReceiveVideo: false });
    await pc.setLocalDescription(offer);
    socket.emit('webrtc-offer', { sessionId, offer });
  };

  /**
   * Laptop: broadcast current furniture placement to mobile
   * @param {Array} placedItems
   * @param {object} roomDimensions
   */
  const sendPlacement = (placedItems, roomDimensions) => {
    if (!socket || !socket.connected) return;
    socket.emit('ar-placement', { sessionId, placedItems, roomDimensions });
  };

  /**
   * Either side: broadcast a live drag position to the other peer (low-latency)
   * @param {string} instanceId
   * @param {{x,y,z,ry}} pos3D
   */
  const sendDrag = (instanceId, pos3D) => {
    if (!socket || !socket.connected) return;
    socket.emit('ar-drag', { sessionId, instanceId, pos3D });
  };

  /**
   * Clean up everything
   */
  const close = () => {
    if (localStream) localStream.getTracks().forEach((t) => t.stop());
    if (pc) { pc.close(); pc = null; }
    if (socket) { socket.disconnect(); socket = null; }
  };

  return { connect, startCamera, sendOffer, sendPlacement, sendDrag, close };
}
