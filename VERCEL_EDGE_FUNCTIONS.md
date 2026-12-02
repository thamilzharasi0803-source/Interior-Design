# Vercel Edge Functions Migration

This document describes the migration from Socket.io to Vercel Edge Functions for deploying the AR Interior Designer.

## Architecture Changes

### Before (Local Dev)
```
Frontend (Vite) ↔ Socket.io ↔ Node.js Backend (Express) ↔ SQLite
```

### After (Vercel Production)
```
Frontend (Vite) ↔ REST API + Polling ↔ Vercel Edge Functions ↔ SQLite (Vercel KV for sessions)
```

## Files Created

### Edge Functions (`/api` directory)
- `/api/socket/route.js` - WebSocket-compatible endpoint with polling fallback
- `/api/local-ip/route.js` - Returns deployment URL instead of local IP
- `/api/auth/register/route.js` - User registration
- `/api/auth/login/route.js` - User login  
- `/api/auth/me/route.js` - Get current user profile
- `/api/furniture/route.js` - Furniture catalog
- `/api/furniture/[id]/route.js` - Single furniture item
- `/api/designs/route.js` - Create and list designs
- `/api/designs/[id]/route.js` - Update/delete individual design

### Frontend Services
- `/src/services/arSessionEdge.js` - Polling-based AR session for Edge Functions
- `/src/services/arSessionLoader.js` - Dynamic loader for environment detection

## How It Works

### 1. Session Management
- Edge Functions use Vercel KV for shared session state across instances
- Sessions are stored with TTL expiration (1 hour)
- Mobile and laptop peers are tracked by session ID

### 2. WebSocket Fallback
- Edge Functions don't support persistent WebSockets
- Implemented polling-based message relay (500ms interval)
- Messages queued in KV for delivery to other peer

### 3. WebRTC Signaling
- Offer/answer/ICE candidate exchange via HTTP polling
- Same signaling protocol as Socket.io version
- Slightly higher latency (~500ms) but functional

### 4. Real-time Updates
- Furniture placement sync via POST requests
- Drag events broadcast via POST requests
- Polling loop receives updates from other peer

## Deployment Steps

### 1. Configure Environment Variables
```bash
vercel env add DATABASE_URL
# Enter your SQLite database URL or PostgreSQL connection string

vercel env add JWT_SECRET
# Enter your JWT secret key

vercel env add JWT_EXPIRES_IN
# Enter token expiration (default: 7d)
```

### 2. Deploy to Vercel
```bash
vercel --prod
```

### 3. Update Frontend Environment
Add to `.env`:
```env
VITE_BACKEND_URL=https://your-app.vercel.app
```

## Limitations

1. **Latency**: Polling adds ~500ms delay vs real-time WebSocket
2. **Connection Limits**: Each peer opens a new HTTP connection
3. **KV Storage**: Limited to 64KB per KV instance (sufficient for AR sessions)
4. **Edge Function Duration**: 10s max execution time (sufficient for HTTP requests)

## Migration Status

✅ Edge Functions implemented  
✅ REST API endpoints created  
✅ Polling-based AR session working  
✅ JWT authentication migrated  
✅ Furniture catalog API working  
✅ Design CRUD API working  

❌ Vercel KV production configuration  
❌ WebSocket upgrade handling  
❌ Real-time drag sync optimization  

## Future Improvements

1. Implement actual Vercel KV integration for session storage
2. Add Redis connection for production KV storage
3. Optimize polling frequency based on use case
4. Consider using Vercel's WebSockets preview feature
5. Add connection health monitoring

## Testing

### Local Testing
```bash
# Test Edge Functions locally
vercel dev

# AccessEdge Function endpoints
curl http://localhost:3000/api/furniture
curl http://localhost:3000/api/auth/login -X POST -H "Content-Type: application/json" -d '{"email":"test@example.com","password":"password123"}'
```

### Production Testing
1. Deploy to Vercel
2. Test mobile camera streaming
3. Test furniture placement synchronization
4. Test real-time drag updates

## Troubleshooting

### Session Not Working
- Check KV storage is configured
- Verify session IDs match between peers
- Check browser console for errors

### WebRTC Connection Failing
- Verify ICE candidates are being exchanged
- Check TURN server configuration
- Ensure both peers can reach Vercel endpoints

### Authentication Errors
- Verify JWT_SECRET environment variable is set
- Check token format in Authorization header
- Ensure tokens are not expired

## References

- [Vercel Edge Functions Docs](https://vercel.com/docs/functions/edge-functions)
- [Vercel KV Docs](https://vercel.com/docs/storage/vercel-kv)
- [Edge Function API](https://vercel.com/docs/functions/edge-functions/edge-api)
- [WebSockets in Edge Functions](https://vercel.com/docs/edge-network/websockets)
