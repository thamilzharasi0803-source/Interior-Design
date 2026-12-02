# Quick Deploy - AR Interior Designer to Vercel

## One-Command Deploy

After logging in to Vercel, run:

```bash
vercel --prod
```

## Environment Variables

After first deployment, set:

```bash
vercel env add DATABASE_URL
# Enter: prisma/dev.db

vercel env add JWT_SECRET
# Enter: any random string (32+ chars)

vercel env add JWT_EXPIRES_IN
# Enter: 7d
```

Then redeploy:

```bash
vercel --prod
```

## Login First

If you haven't logged in yet:

```bash
vercel login
```

Then follow the instructions in your browser.

## Quick Links

- **Vercel Dashboard**: https://vercel.com
- **GitHub Repo**: https://github.com/thamilzharasi0803-source/Interior-Design
- **Deployment Guide**: See `DEPLOYMENT_GUIDE.md`

## What to Expect

After deployment:
- Frontend: `https://your-app.vercel.app`
- Mobile URL: Same domain, `/ar-mobile?session=xxx`
- Backend: Vercel Edge Functions (no separate URL needed)

## Testing

1. Open deployment URL on laptop
2. Click "AR Live Camera"
3. Scan QR code with phone
4. Test furniture placement

## Troubleshooting

- **"No credentials"**: Run `vercel login` first
- **"Database failed"**: Set `DATABASE_URL` environment variable
- **"CORS error"**: Check `CORS_ORIGIN` environment variable

---

**Status**: Ready for deployment ✅  
**Branch**: main  
**Last Commit**: `47387c2`
