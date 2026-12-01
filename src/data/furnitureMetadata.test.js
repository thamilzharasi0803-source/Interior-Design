import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enrichFurnitureRecord, FURNITURE_DATA } from './furnitureData.js';
import {
  FURNITURE_TAXONOMY,
  PLACEMENT_TYPES,
  getFurnitureCategory,
} from './furnitureMetadata.js';

test('all existing catalogue records have valid placement metadata', () => {
  for (const furniture of FURNITURE_DATA) {
    assert.ok(getFurnitureCategory(furniture.subcategoryId), furniture.id);
    assert.ok(PLACEMENT_TYPES.includes(furniture.placementType), furniture.id);
    assert.ok(furniture.supportedSurfaces.length > 0, furniture.id);
    assert.ok(furniture.collisionDimensions.width > 0, furniture.id);
    assert.ok(furniture.collisionDimensions.height > 0, furniture.id);
    assert.ok(furniture.collisionDimensions.depth > 0, furniture.id);
    assert.ok(furniture.minScale > 0 && furniture.maxScale >= furniture.minScale, furniture.id);
  }
});

test('taxonomy includes every requested room category', () => {
  const categories = FURNITURE_TAXONOMY.flatMap((room) =>
    room.categories.map((category) => category.name)
  );
  for (const category of [
    'Sofas and Sectional Sofas', 'Armchairs and Recliners', 'Coffee Tables',
    'Side Tables', 'TV Stands and TV Units', 'Consoles', 'Beds', 'Wardrobes',
    'Nightstands', 'Dressers', 'Dressing Tables', 'Bedroom Benches',
    'Dining Tables', 'Dining Chairs', 'Bar Stools', 'Sideboards',
    'Display Cabinets', 'Office Desks', 'Office Chairs', 'Bookshelves',
    'Filing Cabinets', 'Storage Units', 'Vanity Units', 'Bathroom Cabinets',
    'Mirrors', 'Shelves', 'Indoor Plants', 'Vases', 'Table Lamps',
    'Floor Lamps', 'Books', 'Rugs', 'Wall Art', 'Clocks',
    'Decorative Accessories',
  ]) {
    assert.ok(categories.includes(category), `Missing category: ${category}`);
  }
});

test('surface metadata distinguishes floor furniture from surface-capable items', () => {
  const sofa = FURNITURE_DATA.find((item) => item.id === 'sofa-oslo-boucle');
  const table = FURNITURE_DATA.find((item) => item.id === 'table-nordic-dining');
  const vase = FURNITURE_DATA.find((item) => item.id === 'decor-lund-ceramic-vessel');

  assert.equal(sofa.placementType, 'FLOOR');
  assert.deepEqual(sofa.surfaceTypes, []);
  assert.ok(table.surfaceTypes.includes('TABLETOP'));
  assert.equal(vase.placementType, 'TABLETOP');
  assert.ok(vase.supportedSurfaces.includes('SHELF'));
  assert.deepEqual(vase.materialOptions, []);
});

test('legacy API records are enriched with local taxonomy and model metadata', () => {
  const sofa = enrichFurnitureRecord({
    id: 'sofa-oslo-boucle',
    category: 'sofas',
    dimensions: { width: 240, depth: 105, height: 74, unit: 'cm' },
  });

  assert.equal(sofa.subcategoryId, 'living-sofas');
  assert.equal(sofa.roomCategory, 'Living Room');
  assert.equal(sofa.placementType, 'FLOOR');
  assert.equal(sofa.modelUrl, FURNITURE_DATA[0].modelUrl);
});
