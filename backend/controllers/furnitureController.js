import { PrismaClient } from '@prisma/client';
import { getModelAssetUrl } from '../../src/data/modelManifest.js';
import { getFurnitureCategory, getFurnitureMetadata } from '../../src/data/furnitureMetadata.js';

const prisma = new PrismaClient();

const MODEL_TYPE_BY_CATEGORY = {
  sofas: 'sofa',
  chairs: 'chair',
  tables: 'table',
  beds: 'bed',
  cupboards: 'cupboard',
  decorations: 'decor',
};

const formatFurniture = (item) => {
  let colors = [];
  try {
    colors = JSON.parse(item.availableColors);
  } catch (error) {
    console.error(`Invalid availableColors JSON for furniture ${item.id}:`, error);
  }

  return {
    ...item,
    ...getFurnitureMetadata({
      id: item.id,
      width: item.width,
      height: item.height,
      depth: item.depth,
    }),
    modelUrl: getModelAssetUrl({ id: item.id, modelUrl: item.modelUrl }),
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
};

export const getAllFurniture = async (req, res) => {
  try {
    const { category, search, sortBy = 'featured', maxPrice } = req.query;

    const where = {};

    // Filter by Category
    const taxonomyCategory = getFurnitureCategory(category);
    if (category && category !== 'all' && !taxonomyCategory) {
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

    let parsedItems = items.map(formatFurniture);
    if (taxonomyCategory) {
      parsedItems = parsedItems.filter((item) => item.subcategoryId === category);
    }

    res.status(200).json({
      success: true,
      count: parsedItems.length,
      data: parsedItems,
    });
  } catch (error) {
    console.error('Fetch furniture error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error fetching furniture catalogue.',
      code: error.code,
      detail: error.message,
    });
  }
};

export const getFurnitureById = async (req, res) => {
  try {
    const { id } = req.params;

    const item = await prisma.furniture.findUnique({
      where: { id },
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: `Furniture piece with id "${id}" not found.`,
      });
    }

    const parsedItem = formatFurniture(item);

    res.status(200).json({
      success: true,
      data: parsedItem,
    });
  } catch (error) {
    console.error('Fetch furniture by id error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error fetching furniture piece details.',
    });
  }
};
