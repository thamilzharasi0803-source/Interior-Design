/**
 * Vercel Edge Function for user registration
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'scandinavian_ar_interior_designer_secret_key_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export async function POST(request) {
  try {
    const { fullName, email, password } = await request.json();
    
    // Validation
    if (!fullName || !email || !password) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Full name, email, and password are required.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Please provide a valid email address.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    if (password.length < 6) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Password must be at least 6 characters long.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    // Check existing email
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    
    if (existingUser) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'An account with this email address already exists.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    
    // Create user
    const newUser = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: normalizedEmail,
        passwordHash,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        createdAt: true,
      },
    });
    
    const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
    
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Account registered successfully.',
        token,
        user: newUser,
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Registration error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error during registration.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
