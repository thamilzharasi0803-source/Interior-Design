/**
 * Vercel Edge Function for design CRUD operations
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'scandinavian ar_interior_designer_secret_key_2026';

function serializeLayout(items, roomDimensions, roomSettings, comparisonSnapshots) {
  let placedItems = items;
  if (typeof placedItems === 'string') {
    placedItems = JSON.parse(placedItems);
  }
  if (placedItems && !Array.isArray(placedItems) && Array.isArray(placedItems.items)) {
    roomDimensions = roomDimensions || placedItems.roomDimensions;
    roomSettings = roomSettings || placedItems.roomSettings;
    comparisonSnapshots = comparisonSnapshots || placedItems.comparisonSnapshots;
    placedItems = placedItems.items;
  }
  if (!Array.isArray(placedItems)) {
    throw new Error('Furniture layout must be an array.');
  }
  
  return JSON.stringify({
    version: 3,
    items: placedItems,
    roomDimensions: roomDimensions || null,
    roomSettings: roomSettings || null,
    comparisonSnapshots: comparisonSnapshots || null,
  });
}

function deserializeLayout(layoutString) {
  if (!layoutString) {
    return { placedItems: [], roomDimensions: null, roomSettings: null, comparisonSnapshots: null };
  }
  const layout = JSON.parse(layoutString);
  if (Array.isArray(layout)) {
    return { placedItems: layout, roomDimensions: null, roomSettings: null, comparisonSnapshots: null };
  }
  if (layout && Array.isArray(layout.items)) {
    return {
      placedItems: layout.items,
      roomDimensions: layout.roomDimensions || null,
      roomSettings: layout.roomSettings || null,
      comparisonSnapshots: layout.comparisonSnapshots || null,
    };
  }
  throw new Error('Saved furniture layout has an unsupported format.');
}

function decodeToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

// POST - Create design
export async function POST(request) {
  try {
    // Verify token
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
    
    const payload = decodeToken(token);
    if (!payload || !payload.userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Invalid or expired token.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const userId = payload.userId;
    const {
      designName,
      roomType,
      furnitureItems,
      roomDimensions,
      roomSettings,
      comparisonSnapshots,
      thumbnail,
    } = await request.json();
    
    if (!designName || !designName.trim()) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Design name is required.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    let serializedLayout;
    try {
      serializedLayout = serializeLayout(
        furnitureItems || [],
        roomDimensions,
        roomSettings,
        comparisonSnapshots
      );
    } catch (error) {
      return new Response(
        JSON.stringify({ success: false, message: error.message }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const design = await prisma.design.create({
      data: {
        userId,
        designName: designName.trim(),
        roomType: roomType || 'Living Room',
        furnitureItems: serializedLayout,
        thumbnail: thumbnail || 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      },
    });
    
    const layout = deserializeLayout(design.furnitureItems);
    
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Room design saved successfully.',
        data: {
          ...design,
          name: design.designName,
          ...layout,
        },
      }),
      { status: 201, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Create design error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error while saving design.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// GET - Get user designs
export async function GET(request) {
  try {
    // Verify token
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
    
    const payload = decodeToken(token);
    if (!payload || !payload.userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Invalid or expired token.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const userId = payload.userId;
    
    const designs = await prisma.design.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
    
    const parsedDesigns = designs.map((d) => ({
      ...d,
      name: d.designName,
      ...deserializeLayout(d.furnitureItems),
    }));
    
    return new Response(
      JSON.stringify({
        success: true,
        count: parsedDesigns.length,
        data: parsedDesigns,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Get user designs error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error while fetching designs.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
