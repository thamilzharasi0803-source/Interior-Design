export const PLACEMENT_TYPES = Object.freeze([
  'FLOOR',
  'TABLETOP',
  'SHELF',
  'DESK',
  'CABINET',
  'WALL',
  'CEILING',
]);

export const FURNITURE_TAXONOMY = Object.freeze([
  {
    id: 'living-room',
    name: 'Living Room',
    categories: [
      { id: 'living-sofas', name: 'Sofas and Sectional Sofas' },
      { id: 'living-armchairs', name: 'Armchairs and Recliners' },
      { id: 'living-coffee-tables', name: 'Coffee Tables' },
      { id: 'living-side-tables', name: 'Side Tables' },
      { id: 'living-tv-units', name: 'TV Stands and TV Units' },
      { id: 'living-consoles', name: 'Consoles' },
      { id: 'living-accent-stools', name: 'Accent Stools' },
    ],
  },
  {
    id: 'bedroom',
    name: 'Bedroom',
    categories: [
      { id: 'bedroom-beds', name: 'Beds' },
      { id: 'bedroom-wardrobes', name: 'Wardrobes' },
      { id: 'bedroom-nightstands', name: 'Nightstands' },
      { id: 'bedroom-dressers', name: 'Dressers' },
      { id: 'bedroom-dressing-tables', name: 'Dressing Tables' },
      { id: 'bedroom-benches', name: 'Bedroom Benches' },
    ],
  },
  {
    id: 'dining-room',
    name: 'Dining Room',
    categories: [
      { id: 'dining-tables', name: 'Dining Tables' },
      { id: 'dining-chairs', name: 'Dining Chairs' },
      { id: 'dining-bar-stools', name: 'Bar Stools' },
      { id: 'dining-sideboards', name: 'Sideboards' },
      { id: 'dining-display-cabinets', name: 'Display Cabinets' },
    ],
  },
  {
    id: 'office',
    name: 'Office',
    categories: [
      { id: 'office-desks', name: 'Office Desks' },
      { id: 'office-chairs', name: 'Office Chairs' },
      { id: 'office-bookshelves', name: 'Bookshelves' },
      { id: 'office-filing-cabinets', name: 'Filing Cabinets' },
      { id: 'office-storage', name: 'Storage Units' },
    ],
  },
  {
    id: 'bathroom',
    name: 'Bathroom',
    categories: [
      { id: 'bathroom-vanities', name: 'Vanity Units' },
      { id: 'bathroom-cabinets', name: 'Bathroom Cabinets' },
      { id: 'bathroom-mirrors', name: 'Mirrors' },
      { id: 'bathroom-shelves', name: 'Shelves' },
    ],
  },
  {
    id: 'decorations',
    name: 'Decorations',
    categories: [
      { id: 'decor-plants', name: 'Indoor Plants' },
      { id: 'decor-vases', name: 'Vases' },
      { id: 'decor-table-lamps', name: 'Table Lamps' },
      { id: 'decor-floor-lamps', name: 'Floor Lamps' },
      { id: 'decor-books', name: 'Books' },
      { id: 'decor-rugs', name: 'Rugs' },
      { id: 'decor-wall-art', name: 'Wall Art' },
      { id: 'decor-clocks', name: 'Clocks' },
      { id: 'decor-accessories', name: 'Decorative Accessories' },
    ],
  },
]);

const CATEGORY_BY_ID = new Map(
  FURNITURE_TAXONOMY.flatMap((room) =>
    room.categories.map((category) => [
      category.id,
      { ...category, roomId: room.id, roomName: room.name },
    ])
  )
);

const ITEM_METADATA = Object.freeze({
  'sofa-oslo-boucle': { categoryId: 'living-sofas', placementType: 'FLOOR' },
  'sofa-bergen-linen': { categoryId: 'living-sofas', placementType: 'FLOOR' },
  'sofa-aarhus-chaise': { categoryId: 'living-sofas', placementType: 'FLOOR' },
  'sofa-gothenburg-daybed': { categoryId: 'living-sofas', placementType: 'FLOOR' },
  'chair-stockholm-lounge': { categoryId: 'living-armchairs', placementType: 'FLOOR' },
  'chair-helsinki-dining': { categoryId: 'dining-chairs', placementType: 'FLOOR' },
  'chair-fjord-armchair': { categoryId: 'living-armchairs', placementType: 'FLOOR' },
  'chair-lund-stool': { categoryId: 'living-accent-stools', placementType: 'FLOOR' },
  'table-nordic-dining': {
    categoryId: 'dining-tables',
    placementType: 'FLOOR',
    surfaceTypes: ['TABLETOP', 'DESK'],
  },
  'table-copenhagen-coffee': {
    categoryId: 'living-coffee-tables',
    placementType: 'FLOOR',
    surfaceTypes: ['TABLETOP'],
  },
  'table-malmo-nesting': {
    categoryId: 'living-side-tables',
    placementType: 'FLOOR',
    surfaceTypes: ['TABLETOP'],
  },
  'bed-visby-floating': { categoryId: 'bedroom-beds', placementType: 'FLOOR' },
  'bed-reykjavik-upholstered': { categoryId: 'bedroom-beds', placementType: 'FLOOR' },
  'bed-odense-tatami': { categoryId: 'bedroom-beds', placementType: 'FLOOR' },
  'cupboard-aarhus-sideboard': {
    categoryId: 'dining-sideboards',
    placementType: 'FLOOR',
    surfaceTypes: ['TABLETOP', 'CABINET'],
  },
  'cupboard-kalmar-wardrobe': { categoryId: 'bedroom-wardrobes', placementType: 'FLOOR' },
  'decor-lumina-floor-lamp': { categoryId: 'decor-floor-lamps', placementType: 'FLOOR' },
  'decor-lund-ceramic-vessel': {
    categoryId: 'decor-vases',
    placementType: 'TABLETOP',
    supportedSurfaces: ['FLOOR', 'TABLETOP', 'SHELF', 'DESK', 'CABINET'],
  },
});

const readDimensions = (furniture) => {
  const dimensions = furniture?.dimensions || {};
  return {
    width: Number(dimensions.width ?? furniture?.width) || 0,
    height: Number(dimensions.height ?? furniture?.height) || 0,
    depth: Number(dimensions.depth ?? furniture?.depth) || 0,
    unit: dimensions.unit || 'cm',
  };
};

export const getFurnitureCategory = (categoryId) => CATEGORY_BY_ID.get(categoryId) || null;

export const getFurnitureMetadata = (furniture) => {
  const spec = ITEM_METADATA[furniture?.id || furniture?.furnitureId] || {
    categoryId: null,
    placementType: 'FLOOR',
  };
  const category = getFurnitureCategory(spec.categoryId);
  const dimensions = readDimensions(furniture);
  const metersPerUnit = dimensions.unit === 'm' ? 1 : 0.01;
  const collisionDimensions = {
    width: dimensions.width * metersPerUnit,
    height: dimensions.height * metersPerUnit,
    depth: dimensions.depth * metersPerUnit,
  };

  return {
    roomId: category?.roomId || null,
    roomCategory: category?.roomName || 'Uncategorized',
    subcategoryId: category?.id || null,
    subcategoryName: category?.name || 'Uncategorized',
    placementType: spec.placementType,
    supportedSurfaces: spec.supportedSurfaces || [spec.placementType],
    surfaceTypes: spec.surfaceTypes || [],
    minScale: 0.5,
    maxScale: 2,
    collisionDimensions,
    materialOptions: [],
  };
};
