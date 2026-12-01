import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planToWorld, worldToPlan } from './roomCoordinates.js';

test('2D and 3D conversions round-trip item centers and rotation', () => {
  const dimensions = { width: 6.5, length: 5 };
  const item = { x: 143, y: 177, width: 90, height: 55, scale: 1.2, rotation: 45 };
  const world = planToWorld(item, dimensions);
  const plan = worldToPlan(world, dimensions, item);

  assert.ok(Math.abs(plan.x - item.x) <= 1);
  assert.ok(Math.abs(plan.y - item.y) <= 1);
  assert.equal(world.ry, Math.PI / 4);
});

test('coordinate conversion preserves elevation', () => {
  const dimensions = { width: 6, length: 5 };
  const item = { x: 200, y: 120, width: 50, height: 40, rotation: 0, elevation: 0.8 };

  assert.equal(planToWorld(item, dimensions).y, 0.8);
});
