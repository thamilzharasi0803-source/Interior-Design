/**
 * arSessionEdge.js
 * Vercel Edge Function compatible AR session manager
 * Uses polling-based message relay instead of persistent WebSockets
 * 
 * This is a fallback implementation for Vercel Edge Functions
 * where persistent WebSocket connections are not supported.
 */

// Use the deployment URL as the backend URL
const SIGNAL_URL = import.meta.env.VITE_BACKEND_URL || window.location.origin;

/**
 * @param {'laptop' | 'mobile'} role
 * @param {string} sessionId
 * @param {(stream: MediaStream) => void | null} onRemoteStream  - laptop only
 * @param {(data: {placedItems, roomDimensions}) => void | null} onPlacement - mobile only
 * @param {(data: {instanceId, pos3D}) => void | null} onDrag - live drag sync
 */
export function createARSession(role, sessionId, onRemoteStream, onPlacement, onDrag = null) {
  let socketConnection = null;
  let pc = null;
  let localStream = null;
  let pollInterval = null;
  let messageQueue = [];
  let lastMessageId = 0;

  const makePeerConnection = () => {
    pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendIceCandidate(event.candidate);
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

  /**
   * Connect to signaling server
   */
  const connect = () => {
    return new Promise((resolve) => {
      // Join the session
      fetch(`${SIGNAL_URL}/api/socket?sessionId=${sessionId}&role=${role}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      })
        .then((response) => response.json())
        .then((data) => {
          console.log(`[AR Session] Socket connected as ${role}`);
          resolve(true);
          
          // Start polling for messages
          if (role === 'mobile' || role === 'laptop') {
            startMessagePolling();
          }
        })
        .catch((err) => {
          console.error('[AR Session] Socket connection error:', err.message);
          resolve(false);
        });
    });
  };

  /**
   * Start polling for messages from the server
   */
  const startMessagePolling = () => {
    const poll = async () => {
      try {
        const response = await fetch(
          `${SIGNAL_URL}/api/poll?sessionId=${sessionId}&role=${role}&lastId=${lastMessageId}`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );
        
        if (response.ok) {
          const data = await response.json();
          if (data.messages && Array.isArray(data.messages)) {
            data.messages.forEach((msg) => {
              handleMessage(msg);
              lastMessageId = Math.max(lastMessageId, msg.id || 0);
            });
          }
        }
      } catch (err) {
        console.warn('[Polling] Error:', err.message);
      }
      
      // Continue polling (every 500ms for low latency)
      pollInterval = setTimeout(poll, 500);
    };
    
    poll();
  };

  /**
   * Handle incoming messages
   */
  const handleMessage = (msg) => {
    const { type, payload } = msg;
    
    switch (type) {
      case 'webrtc-offer':
        if (role === 'laptop' && payload.offer) {
          if (!pc) makePeerConnection();
          pc.setRemoteDescription(new RTCSessionDescription(payload.offer))
            .then(() => pc.createAnswer())
            .then((answer) => pc.setLocalDescription(answer))
            .then(() => {
              sendWebrtcAnswer(pc.localDescription);
            })
            .catch(console.error);
        }
        break;
        
      case 'webrtc-answer':
        if (role === 'mobile' && payload.answer && pc) {
          pc.setRemoteDescription(new RTCSessionDescription(payload.answer))
            .catch(console.error);
        }
        break;
        
      case 'ice-candidate':
        if (payload.candidate && pc) {
          pc.addIceCandidate(new RTCIceCandidate(payload.candidate))
            .catch((e) => console.warn('[ICE] Could not add candidate:', e.message));
        }
        break;
        
      case 'ar-placement':
        if (onPlacement && payload.placedItems) {
          onPlacement(payload);
        }
        break;
        
      case 'ar-drag':
        if (onDrag && payload.instanceId) {
          onDrag(payload);
        }
        break;
        
      case 'peer-joined':
        console.log(`[AR Session] Peer joined: ${payload.role}`);
        if (role === 'mobile' && payload.role === 'laptop') {
          sendOffer();
        }
        break;
        
      case 'peer-disconnected':
        console.log(`[AR Session] Peer disconnected: ${payload.role}`);
        break;
    }
  };

  /**
   * Send ICE candidate to server
   */
  const sendIceCandidate = async (candidate) => {
    try {
      await fetch(`${SIGNAL_URL}/api/socket/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          role,
          type: 'ice-candidate',
          payload: { candidate },
        }),
      });
    } catch (err) {
      console.error('[Send ICE] Error:', err);
    }
  };

  /**
   * Send WebRTC offer to server
   */
  const sendWebrtcOffer = async (offer) => {
    try {
      await fetch(`${SIGNAL_URL}/api/socket/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          role,
          type: 'webrtc-offer',
          payload: { offer },
        }),
      });
    } catch (err) {
      console.error('[Send Offer] Error:', err);
    }
  };

  /**
   * Send WebRTC answer to server
   */
  const sendWebrtcAnswer = async (answer) => {
    try {
      await fetch(`${SIGNAL_URL}/api/socket/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          role,
          type: 'webrtc-answer',
          payload: { answer },
        }),
      });
    } catch (err) {
      console.error('[Send Answer] Error:', err);
    }
  };

  /**
   * Mobile: get camera stream and add tracks to peer connection
   */
  const startCamera = async () => {
    if (role !== 'mobile') throw new Error('startCamera() is for mobile only');
    makePeerConnection();
    localStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'environment',
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    return localStream;
  };

  /**
   * Mobile: create and send WebRTC offer
   */
  const sendOffer = async () => {
    if (!pc) makePeerConnection();
    const offer = await pc.createOffer({ offerToReceiveVideo: false });
    await pc.setLocalDescription(offer);
    sendWebrtcOffer(offer);
  };

  /**
   * Laptop: broadcast current furniture placement to mobile
   */
  const sendPlacement = async (placedItems, roomDimensions) => {
    try {
      await fetch(`${SIGNAL_URL}/api/socket/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          role,
          type: 'ar-placement',
          payload: { placedItems, roomDimensions },
        }),
      });
    } catch (err) {
      console.error('[Send Placement] Error:', err);
    }
  };

  /**
   * Either side: broadcast a live drag position to the other peer
   */
  const sendDrag = async (instanceId, pos3D) => {
    try {
      await fetch(`${SIGNAL_URL}/api/socket/message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId,
          role,
          type: 'ar-drag',
          payload: { instanceId, pos3D },
        }),
      });
    } catch (err) {
      console.error('[Send Drag] Error:', err);
    }
  };

  /**
   * Clean up everything
   */
  const close = () => {
    if (pollInterval) clearTimeout(pollInterval);
    if (localStream) localStream.getTracks().forEach((t) => t.stop());
    if (pc) { pc.close(); pc = null; }
  };

  return {
    connect,
    startCamera,
    sendOffer,
    sendPlacement,
    sendDrag,
    close,
  };
}
