import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const serializeLayout = (items, roomDimensions, roomSettings, comparisonSnapshots) => {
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
};

const deserializeLayout = (layoutString) => {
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
};

export const createDesign = async (req, res) => {
  try {
    const {
      designName,
      roomType,
      furnitureItems,
      roomDimensions,
      roomSettings,
      comparisonSnapshots,
      thumbnail,
    } = req.body;
    const userId = req.user.id;

    if (!designName || !designName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Design name is required.',
      });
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
      return res.status(400).json({ success: false, message: error.message });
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
    res.status(201).json({
      success: true,
      message: 'Room design saved successfully.',
      data: {
        ...design,
        name: design.designName, // Alias for frontend
        ...layout,
      },
    });
  } catch (error) {
    console.error('Create design error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while saving design.',
    });
  }
};

export const getUserDesigns = async (req, res) => {
  try {
    const userId = req.user.id;

    const designs = await prisma.design.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });

    const parsedDesigns = designs.map((d) => ({
      ...d,
      name: d.designName, // Compatibility alias
      ...deserializeLayout(d.furnitureItems),
    }));

    res.status(200).json({
      success: true,
      count: parsedDesigns.length,
      data: parsedDesigns,
    });
  } catch (error) {
    console.error('Get user designs error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching designs.',
    });
  }
};

export const getDesignById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const design = await prisma.design.findUnique({
      where: { id },
    });

    if (!design) {
      return res.status(404).json({
        success: false,
        message: `Design with id "${id}" not found.`,
      });
    }

    // Strict ownership verification
    if (design.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to view this design.',
      });
    }

    const layout = deserializeLayout(design.furnitureItems);
    res.status(200).json({
      success: true,
      data: {
        ...design,
        name: design.designName,
        ...layout,
      },
    });
  } catch (error) {
    console.error('Get design by id error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while fetching design.',
    });
  }
};

export const updateDesign = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const {
      designName,
      roomType,
      furnitureItems,
      roomDimensions,
      roomSettings,
      comparisonSnapshots,
      thumbnail,
    } = req.body;

    const existingDesign = await prisma.design.findUnique({
      where: { id },
    });

    if (!existingDesign) {
      return res.status(404).json({
        success: false,
        message: `Design with id "${id}" not found.`,
      });
    }

    // Strict ownership verification
    if (existingDesign.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to modify this design.',
      });
    }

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
        return res.status(400).json({ success: false, message: error.message });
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
    res.status(200).json({
      success: true,
      message: 'Design updated successfully.',
      data: {
        ...updated,
        name: updated.designName,
        ...layout,
      },
    });
  } catch (error) {
    console.error('Update design error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while updating design.',
    });
  }
};

export const deleteDesign = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const existingDesign = await prisma.design.findUnique({
      where: { id },
    });

    if (!existingDesign) {
      return res.status(404).json({
        success: false,
        message: `Design with id "${id}" not found.`,
      });
    }

    // Strict ownership verification
    if (existingDesign.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to delete this design.',
      });
    }

    await prisma.design.delete({
      where: { id },
    });

    res.status(200).json({
      success: true,
      message: 'Design deleted successfully.',
    });
  } catch (error) {
    console.error('Delete design error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error while deleting design.',
    });
  }
};
