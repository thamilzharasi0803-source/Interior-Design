/**
 * Vercel Edge Function for furniture catalog
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Furniture metadata mappings
const MODEL_TYPE_BY_CATEGORY = {
  sofas: 'sofa',
  chairs: 'chair',
  tables: 'table',
  beds: 'bed',
  cupboards: 'cupboard',
  decorations: 'decor',
};

// Mock model URLs (in production, use your actual model manifest)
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
    modelType: MODEL_TYPE_BY_CATEGORY[item.category] || 'sofa',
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

export async function GET(request) {
  try {
    const url = new URL(request.url);
    const { searchParams } = url;
    
    const category = searchParams.get('category');
    const search = searchParams.get('search');
    const sortBy = searchParams.get('sortBy') || 'featured';
    const maxPrice = searchParams.get('maxPrice');
    
    const where = {};
    
    // Filter by Category
    if (category && category !== 'all') {
      where.category = category.toLowerCase();
    }
    
    // Filter by Maximum Price
    if (maxPrice && !isNaN(parseFloat(maxPrice))) {
      where.price = {
        lte: parseFloat(maxPrice),
      };
    }
    
    // Search by Name, Description, Designer, or Material
    if (search && search.trim() !== '') {
      const q = search.trim();
      where.OR = [
        { name: { contains: q } },
        { description: { contains: q } },
        { designer: { contains: q } },
        { material: { contains: q } },
      ];
    }
    
    // Sort order
    let orderBy = {};
    if (sortBy === 'price-low') {
      orderBy = { price: 'asc' };
    } else if (sortBy === 'price-high') {
      orderBy = { price: 'desc' };
    } else if (sortBy === 'name') {
      orderBy = { name: 'asc' };
    } else {
      orderBy = { featured: 'desc' };
    }
    
    const items = await prisma.furniture.findMany({
      where,
      orderBy,
    });
    
    const parsedItems = items.map(formatFurniture);
    
    return new Response(
      JSON.stringify({
        success: true,
        count: parsedItems.length,
        data: parsedItems,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error('Fetch furniture error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: 'Internal server error fetching furniture catalogue.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
