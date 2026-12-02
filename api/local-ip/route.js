/**
 * Vercel Edge Function for local IP endpoint
 * Returns the public IP of the Vercel edge node (not the client LAN IP)
 * For mobile AR connection, use VITE_BACKEND_URL environment variable
 */

export async function GET() {
  // Edge Functions run on Vercel's edge network
  // We can't get the server's LAN IP like in Node.js
  // Instead, return Vercel's deployment domain for mobile connection
  const deploymentUrl = process.env.VERCEL_URL || 'ar-interior-designer.vercel.app';
  
  return new Response(
    JSON.stringify({ ip: deploymentUrl }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
    }
  );
}
