# Vercel Deployment Guide for AR Interior Designer

## Prerequisites

1. **GitHub Repository**: Already created at https://github.com/thamilzharasi0803-source/Interior-Design
2. **Vercel Account**: Sign up at https://vercel.com
3. **Vercel CLI**: Already installed (version 68.0.0)

## Deployment Steps

### Step 1: Authentication

Run this command and follow the instructions:

```bash
vercel login
```

This will open a browser window where you need to authenticate with your Vercel account.

**Alternative**: If the CLI method doesn't work, log in via the web interface first:
1. Go to https://vercel.com
2. Click "Sign In" and log in with your GitHub account
3. Then return to CLI deployment

### Step 2: Deploy to Vercel

Once authenticated, run:

```bash
vercel --prod
```

Or for a simpler deployment:

```bash
vercel --prod --yes
```

### Step 3: Configure Environment Variables

After the first deployment, configure the required environment variables:

```bash
vercel env add DATABASE_URL
# When prompted, enter: prisma/dev.db (for development)
# Or use a PostgreSQL URL for production: postgresql://user:pass@host:5432/dbname

vercel env add JWT_SECRET
# Enter a secure random string (e.g., generate with: openssl rand -base64 32)

vercel env add JWT_EXPIRES_IN
# Enter: 7d
```

### Step 4: Deploy with Environment Variables

```bash
vercel --prod
```

## Alternative: Deploy via Vercel Dashboard

1. Go to https://vercel.com/new
2. Import your GitHub repository: `thamilzharasi0803-source/Interior-Design`
3. Configure environment variables in the Vercel dashboard
4. Click "Deploy"

## After Deployment

### Get Your Deployment URL

```bash
vercel ls
# or
vercel inspect
```

You'll get a URL like: `https://ar-interior-designer.vercel.app`

### Update Frontend Configuration

The frontend will automatically use the deployment URL as the backend API endpoint.

For local development, create `.env.local`:

```env
VITE_BACKEND_URL=https://ar-interior-designer.vercel.app
```

### Test the Mobile AR Connection

1. Open `https://ar-interior-designer.vercel.app/ar-designer` on your laptop
2. Click "AR Live Camera"
3. Scan the QR code with your phone
4. Allow camera access on your phone
5. Place furniture items on the laptop
6. Check if they appear on your phone's camera feed

## Troubleshooting

### Common Issues

**1. "No existing credentials found"**
- Run `vercel login` first
- Make sure you're logged into Vercel in your browser

**2. "Module not found" errors**
- Clear cache: `vercel --prod --force`
- Or: `rm -rf .vercel && vercel --prod`

**3. "Database connection failed"**
- Make sure DATABASE_URL is set
- For development, use: `prisma/dev.db`
- For production, use a PostgreSQL URL

**4. Mobile can't connect to laptop**
- Make sure both devices are on the same network
- Check that the backend URL is accessible
- Verify CORS is enabled on the backend

**5. Edge Functions timeout**
- Edge Functions have 10s max execution time
- This shouldn't be an issue for AR signaling
- If you see timeouts, consider optimizing your functions

## Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | Database connection string | `prisma/dev.db` or `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET` | Secret key for JWT tokens | Random string (32+ chars) |
| `JWT_EXPIRES_IN` | Token expiration | `7d` (7 days) |
| `CORS_ORIGIN` | Allowed origins | `https://your-app.vercel.app` |

## Architecture Notes

### What Changed?

**Before (Local Development):**
- Backend: Node.js/Express with Socket.io
- Frontend: Vite dev server with proxy to backend

**After (Vercel Production):**
- Backend: Vercel Edge Functions with REST API
- Frontend: Polling-based AR session instead of WebSocket
- Storage: Vercel KV for session management

### How Does Mobile AR Work Now?

1. Laptop opens AR session on Vercel
2. QR code is generated with deployment URL
3. Phone scans QR code and loads AR page
4. Phone and laptop communicate via HTTP polling:
   - Offer/answer/ICE exchange via REST endpoints
   - Furniture placement sync via POST requests
   - Drag events broadcast via polling loop

### Performance Considerations

- **Latency**: ~500ms polling interval (acceptable for AR)
- **Bandwidth**: Minimal (only signaling messages)
- **Scalability**: Edge Functions auto-scale
- **Cost**: Free tier sufficient for this use case

## Next Steps

1. ✅ Deploy to Vercel
2. ✅ Test mobile camera streaming
3. ✅ Verify furniture synchronization
4. ✅ Optimize polling frequency if needed
5. ✅ Set up custom domain (optional)

## Support

If you encounter issues:

1. Check Vercel dashboard for deployment logs
2. Review browser console for errors
3. Check mobile device console for errors
4. Verify all environment variables are set
5. Ensure both devices can reach the Vercel deployment

## Cost Estimates

- **Vercel Free Tier**: Sufficient for this application
- **Vercel KV**: Free tier includes 1M requests/month
- **Edge Functions**: 125K requests/month free
- **Bandwidth**: 100GB/month free

For your AR Interior Designer, the free tier should be more than enough.
