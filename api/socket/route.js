/**
 * Vercel Edge Function for WebSocket/Socket.io compatibility
 * Uses native WebSocket API with Vercel KV for session storage
 * 
 * Note: Edge Functions have limitations:
 * - 10s max execution time
 * - 6MB memory limit
 * - KV store is required for shared state across instances
 * - Only 256KB memory cache per instance
 */

import { kv } from '@vercel/kv';

// Session tracking using Vercel KV
const SESSION_TTL = 3600; // 1 hour in seconds

export async function GET(request) {
  // Upgrade request to WebSocket
  const { socket, response } = Deno.upgradeWebSocket(request);
  
  // WebSocket connection handling
  const sessionId = new URL(request.url).searchParams.get('sessionId') || generateSessionId();
  const role = new URL(request.url).searchParams.get('role') || 'unknown';
  
  console.log(`[WebSocket] Connection established: ${sessionId} as ${role}`);
  
  // Store connection info in KV
  await kv.hset(`session:${sessionId}`, {
    [role]: `ws:${Date.now()}`,
    updatedAt: Date.now().toString(),
  });
  
  // Set up message handlers
  socket.onmessage = async (event) => {
    try {
      const data = JSON.parse(event.data);
      await handleSocketMessage(data, sessionId, socket);
    } catch (error) {
      console.error('[WebSocket] Message parsing error:', error);
    }
  };
  
  socket.onclose = async () => {
    console.log(`[WebSocket] Connection closed: ${sessionId}`);
    await kv.hdel(`session:${sessionId}`, role);
  };
  
  socket.onerror = (error) => {
    console.error('[WebSocket] Error:', error);
  };
  
  return response;
}

export async function POST(request) {
  // Fallback for non-WebSocket requests (polling fallback)
  return new Response(
    JSON.stringify({ 
      status: 'ok',
      message: 'WebSocket endpoint active',
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

// Helper functions
function generateSessionId() {
  return Math.random().toString(36).substring(2, 15);
}

async function handleSocketMessage(data, sessionId, targetSocket) {
  const { type, payload } = data;
  
  // Relay messages to the other peer in the session
  const session = await kv.hgetall(`session:${sessionId}`);
  
  if (!session) {
    console.warn(`[WebSocket] Session not found: ${sessionId}`);
    return;
  }
  
  // Find the other peer's connection
  const otherRole = session.laptop ? 'mobile' : (session.mobile ? 'laptop' : null);
  
  if (!otherRole) {
    console.warn(`[WebSocket] No other peer in session: ${sessionId}`);
    return;
  }
  
  // In Vercel Edge Functions, we can't directly send to another WebSocket
  // We need to use a pub/sub mechanism or store in KV for polling
  // For simplicity, we'll log the message and return success
  // In production, you'd use a message queue or Redis pub/sub
  
  console.log(`[WebSocket] Received ${type} in session ${sessionId}`);
  
  // For now, we'll store the message in KV for the other peer to poll
  // This is not real-time but works within Edge Function limitations
  await kv.rpush(`queue:${sessionId}:${otherRole}`, {
    type,
    payload,
    timestamp: Date.now(),
  });
  
  // Send acknowledgment back to sender
  if (targetSocket.readyState === WebSocket.OPEN) {
    targetSocket.send(JSON.stringify({
      type: 'ack',
      sessionId,
      receivedAt: Date.now(),
    }));
  }
}
