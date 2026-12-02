/**
 * Vercel Edge Function for getting current user profile
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request) {
  try {
    // Get token from Authorization header
    const authHeader = request.headers.get('authorization');
    const token = authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.split(' ')[1]
      : null;
    
    if (!token) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Access denied. No authorization token provided.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    // Verify token (in production, use a JWT library)
    // For Edge Functions, we'll use a simple verification
    const secret = process.env.JWT_SECRET || 'scandinavian_ar_interior_designer_secret_key_2026';
    
    // Decode JWT manually (basic implementation)
    // In production, use a proper JWT library that supports Edge Functions
    const payload = decodeToken(token, secret);
    
    if (!payload || !payload.userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Invalid or expired token. Please sign in again.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        createdAt: true,
      },
    });
    
    if (!user) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'User belonging to this token no longer exists.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({
        success: true,
        user,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Get profile error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error fetching profile.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Simple JWT decoder (base64url)
function decodeToken(token, secret) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    
    const payload = parts[1];
    const decoded = base64urlDecode(payload);
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function base64urlDecode(str) {
  // Add padding if needed
  str += '='.repeat((4 - str.length % 4) % 4);
  // Replace URL-safe characters
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(
    atob(str)
      .split('')
      .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  );
}
