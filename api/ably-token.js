/**
 * Vercel Serverless Function: /api/ably-token
 * 
 * Issues a short-lived Ably token request so the browser never
 * needs the secret API key directly.
 * 
 * Required env variable: ABLY_API_KEY  (set in Vercel dashboard)
 */

import Ably from 'ably';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const apiKey = process.env.ABLY_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'ABLY_API_KEY not configured on server.' });
  }

  const clientId = req.query.clientId || `client-${Date.now()}`;

  try {
    const client = new Ably.Rest(apiKey);
    const tokenRequest = await client.auth.createTokenRequest({
      clientId,
      capability: { '*': ['publish', 'subscribe', 'presence'] },
      ttl: 3600 * 1000, // 1 hour in ms
    });
    res.status(200).json(tokenRequest);
  } catch (err) {
    console.error('[Ably Token] Error:', err);
    res.status(500).json({ error: 'Failed to create Ably token.' });
  }
}
