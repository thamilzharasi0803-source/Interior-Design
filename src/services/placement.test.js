import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computePlacement, getPlacementWarnings } from './placement.js';

const room = { width: 6, length: 5 };

const table = {
  instanceId: 'table-1',
  name: 'Table',
  pos3D: { x: 0, y: 0, z: 0, ry: 0 },
  dimensions: { width: 120, depth: 80, height: 75 },
  collisionDimensions: { width: 1.2, depth: 0.8, height: 0.75 },
  surfaceTypes: ['TABLETOP'],
  supportedSurfaces: ['FLOOR'],
  scale: 1,
};

const vase = {
  instanceId: 'vase-1',
  name: 'Vase',
  dimensions: { width: 20, depth: 20, height: 35 },
  collisionDimensions: { width: 0.2, depth: 0.2, height: 0.35 },
  placementType: 'TABLETOP',
  supportedSurfaces: ['FLOOR', 'TABLETOP'],
  scale: 1,
};

test('tabletop placement snaps the object base to the surface top', () => {
  const result = computePlacement({
    item: vase,
    items: [table, vase],
    desiredPosition: { x: 0.2, y: 0, z: 0.1, ry: 0 },
    roomDimensions: room,
    snapEnabled: true,
  });

  assert.equal(result.attachment.targetInstanceId, 'table-1');
  assert.equal(result.attachment.surfaceType, 'TABLETOP');
  assert.equal(result.position.y, 0.75);
});

test('placement reports out-of-bounds and overlapping furniture', () => {
  const warnings = getPlacementWarnings(
    { ...vase, instanceId: 'vase-2' },
    [table],
    { x: 0, y: 0, z: 0 },
    room
  );
  assert.ok(warnings.some((warning) => warning.type === 'collision'));

  const boundaryWarnings = getPlacementWarnings(
    table,
    [],
    { x: 2.9, y: 0, z: 0 },
    room
  );
  assert.ok(boundaryWarnings.some((warning) => warning.type === 'room-boundary'));
});

test('unsupported tabletop items stay grounded and report incompatible surfaces', () => {
  const shelfOnlyDecoration = {
    ...vase,
    instanceId: 'shelf-only',
    placementType: 'SHELF',
    supportedSurfaces: ['SHELF'],
  };
  const result = computePlacement({
    item: shelfOnlyDecoration,
    items: [shelfOnlyDecoration],
    desiredPosition: { x: 0.34, y: 1.1, z: 0.16, ry: 0 },
    roomDimensions: room,
    snapEnabled: true,
    gridSize: 0.1,
  });

  assert.equal(result.position.y, 0);
  assert.ok(Math.abs(result.position.x - 0.3) < 1e-9);
  assert.ok(result.warnings.some((warning) => warning.type === 'incompatible-surface'));
});

test('wall-supported items align to a nearby wall without exceeding the room bounds', () => {
  const wallArt = {
    instanceId: 'wall-art',
    name: 'Wall art',
    placementType: 'WALL',
    supportedSurfaces: ['WALL'],
    dimensions: { width: 80, height: 60, depth: 5 },
    collisionDimensions: { width: 0.8, height: 0.6, depth: 0.05 },
    scale: 1,
  };
  const result = computePlacement({
    item: wallArt,
    items: [wallArt],
    desiredPosition: { x: 0.34, y: 1.4, z: -2.3, ry: 0 },
    roomDimensions: room,
    snapEnabled: true,
  });

  assert.equal(result.attachment.surfaceType, 'WALL');
  assert.equal(result.attachment.targetInstanceId, 'wall-north');
  assert.equal(result.position.z, -2.44);
  assert.equal(result.position.x, 0.34);
});

test('disabling snapping preserves free coordinates while clamping below-floor elevation', () => {
  const result = computePlacement({
    item: vase,
    items: [vase],
    desiredPosition: { x: 0.34, y: -0.5, z: 0.16, ry: 0 },
    roomDimensions: room,
    snapEnabled: false,
  });

  assert.equal(result.position.x, 0.34);
  assert.equal(result.position.z, 0.16);
  assert.equal(result.position.y, 0);
});

test('floor furniture snaps to nearby wall and corner alignment positions', () => {
  const floorFurniture = {
    instanceId: 'floor-item',
    placementType: 'FLOOR',
    supportedSurfaces: ['FLOOR'],
    dimensions: { width: 100, height: 100, depth: 100 },
    collisionDimensions: { width: 1, height: 1, depth: 1 },
    scale: 1,
  };
  const corner = computePlacement({
    item: floorFurniture,
    items: [floorFurniture],
    desiredPosition: { x: -2.3, y: 0, z: -1.85, ry: 0 },
    roomDimensions: room,
    snapEnabled: true,
    gridSize: 0.1,
  });
  const wall = computePlacement({
    item: floorFurniture,
    items: [floorFurniture],
    desiredPosition: { x: -2.35, y: 0, z: 0, ry: 0 },
    roomDimensions: room,
    snapEnabled: true,
    gridSize: 0.1,
  });

  assert.equal(corner.alignment, 'corner');
  assert.equal(corner.position.x, -2.5);
  assert.equal(corner.position.z, -2);
  assert.equal(wall.alignment, 'wall');
  assert.equal(wall.position.x, -2.5);
});
