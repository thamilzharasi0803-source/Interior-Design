/**
 * Vercel Edge Function for single design CRUD operations
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

// GET - Get design by ID
export async function GET(request, { params }) {
  try {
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
    
    const { id } = params;
    const userId = payload.userId;
    
    const design = await prisma.design.findUnique({
      where: { id },
    });
    
    if (!design) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Design with id "${id}" not found.`,
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    if (design.userId !== userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Access denied. You do not have permission to view this design.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const layout = deserializeLayout(design.furnitureItems);
    
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          ...design,
          name: design.designName,
          ...layout,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Get design by id error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error while fetching design.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// PUT - Update design
export async function PUT(request, { params }) {
  try {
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
    
    const { id } = params;
    const userId = payload.userId;
    
    const existingDesign = await prisma.design.findUnique({
      where: { id },
    });
    
    if (!existingDesign) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Design with id "${id}" not found.`,
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    if (existingDesign.userId !== userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Access denied. You do not have permission to modify this design.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const {
      designName,
      roomType,
      furnitureItems,
      roomDimensions,
      roomSettings,
      comparisonSnapshots,
      thumbnail,
    } = await request.json();
    
    const existingLayout = deserializeLayout(existingDesign.furnitureItems);
    let serializedLayout = existingDesign.furnitureItems;
    if (
      furnitureItems !== undefined ||
      roomDimensions !== undefined ||
      roomSettings !== undefined ||
      comparisonSnapshots !== undefined
    ) {
      try {
        serializedLayout = serializeLayout(
          furnitureItems !== undefined ? furnitureItems : existingLayout.placedItems,
          roomDimensions !== undefined ? roomDimensions : existingLayout.roomDimensions,
          roomSettings !== undefined ? roomSettings : existingLayout.roomSettings,
          comparisonSnapshots !== undefined
            ? comparisonSnapshots
            : existingLayout.comparisonSnapshots
        );
      } catch (error) {
        return new Response(
          JSON.stringify({ success: false, message: error.message }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
    
    const updated = await prisma.design.update({
      where: { id },
      data: {
        designName: designName ? designName.trim() : existingDesign.designName,
        roomType: roomType || existingDesign.roomType,
        furnitureItems: serializedLayout,
        thumbnail: thumbnail || existingDesign.thumbnail,
      },
    });
    
    const layout = deserializeLayout(updated.furnitureItems);
    
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Design updated successfully.',
        data: {
          ...updated,
          name: updated.designName,
          ...layout,
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Update design error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error while updating design.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// DELETE - Delete design
export async function DELETE(request, { params }) {
  try {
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
    
    const { id } = params;
    const userId = payload.userId;
    
    const existingDesign = await prisma.design.findUnique({
      where: { id },
    });
    
    if (!existingDesign) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Design with id "${id}" not found.`,
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    if (existingDesign.userId !== userId) {
      return new Response(
        JSON.stringify({
          success: false,
          message: 'Access denied. You do not have permission to delete this design.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    await prisma.design.delete({
      where: { id },
    });
    
    return new Response(
      JSON.stringify({
        success: true,
        message: 'Design deleted successfully.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Delete design error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error while deleting design.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
