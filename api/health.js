/**
 * Vercel Serverless Function: /api/health
 */
export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'AR Interior Designer (Vercel)',
    version: '2.0.0',
  });
}
