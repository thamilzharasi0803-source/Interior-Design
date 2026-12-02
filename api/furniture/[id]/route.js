/**
 * Vercel Edge Function for getting a single furniture item
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const MODEL_MANIFEST = {
  'sofa-1': 'https://models.babylonjs.com/sofa.glb',
  'chair-1': 'https://models.babylonjs.com/chair.glb',
  'table-1': 'https://models.babylonjs.com/table.glb',
  'bed-1': 'https://models.babylonjs.com/bed.glb',
  'cupboard-1': 'https://models.babylonjs.com/cupboard.glb',
  'decor-1': 'https://models.babylonjs.com/decor.glb',
};

function formatFurniture(item) {
  let colors = [];
  try {
    colors = JSON.parse(item.availableColors);
  } catch (error) {
    console.error(`Invalid availableColors JSON for furniture ${item.id}:`, error);
  }
  
  return {
    ...item,
    modelUrl: MODEL_MANIFEST[`${item.category}-${item.id}`] || item.modelUrl,
    image: item.imageUrl,
    colors,
    dimensions: {
      width: item.width,
      depth: item.depth,
      height: item.height,
      unit: 'cm',
    },
  };
}

export async function GET(request, { params }) {
  try {
    const { id } = params;
    
    const item = await prisma.furniture.findUnique({
      where: { id },
    });
    
    if (!item) {
      return new Response(
        JSON.stringify({
          success: false,
          message: `Furniture piece with id "${id}" not found.`,
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const parsedItem = formatFurniture(item);
    
    return new Response(
      JSON.stringify({
        success: true,
        data: parsedItem,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Fetch furniture by id error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error fetching furniture piece details.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
