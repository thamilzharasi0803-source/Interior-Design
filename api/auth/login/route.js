/**
 * Vercel Edge Function for user login
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'scandinavian_ar_interior_designer_secret_key_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    
    if (!email || !password) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Email and password are required.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const normalizedEmail = email.trim().toLowerCase();
    
    // Find user
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    
    if (!user) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Invalid email or password.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Invalid email or password.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Login successful.',
        token,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          createdAt: user.createdAt,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Login error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error during login.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
