/**
 * arSessionLoader.js
 * Dynamic loader that selects the correct AR session implementation
 * based on the environment (local dev vs Vercel Edge Functions)
 */

// Check if we're running on Vercel Edge Functions
const isVercelEdge = 
  typeof process !== 'undefined' && 
  (process.env?.VERCEL === '1' || process.env?.NODE_ENV === 'production');

// Import both implementations
import { createARSession as createEdgeSession } from './arSessionEdge';
import { createARSession as createSocketSession } from './arSession';

/**
 * Create AR session with the appropriate implementation
 * @param {'laptop' | 'mobile'} role
 * @param {string} sessionId
 * @param {(stream: MediaStream) => void | null} onRemoteStream
 * @param {(data: {placedItems, roomDimensions}) => void | null} onPlacement
 * @param {(data: {instanceId, pos3D}) => void | null} onDrag
 */
export function createARSession(role, sessionId, onRemoteStream, onPlacement, onDrag) {
  console.log(`[AR Session Loader] Using ${isVercelEdge ? 'Edge' : 'Socket'} implementation`);
  
  if (isVercelEdge) {
    return createEdgeSession(
      role,
      sessionId,
      onRemoteStream,
      onPlacement,
      onDrag
    );
  } else {
    return createSocketSession(
      role,
      sessionId,
      onRemoteStream,
      onPlacement,
      onDrag
    );
  }
}

export { isVercelEdge };
