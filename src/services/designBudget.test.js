import test from 'node:test';
import assert from 'node:assert/strict';
import { getDesignBudget } from './designBudget.js';

test('budget aggregates item quantities and subtotals by catalogue category', () => {
  const budget = getDesignBudget([
    { furnitureId: 'chair', subcategoryName: 'Dining Chairs', quantity: 2 },
    { furnitureId: 'table', subcategoryName: 'Dining Tables' },
    { furnitureId: 'missing', subcategoryName: 'Decorations', price: 12 },
  ], [
    { id: 'chair', price: 100 },
    { id: 'table', price: 300 },
  ]);

  assert.equal(budget.quantity, 4);
  assert.equal(budget.total, 512);
  assert.deepEqual(budget.categories, [
    { name: 'Decorations', quantity: 1, subtotal: 12 },
    { name: 'Dining Chairs', quantity: 2, subtotal: 200 },
    { name: 'Dining Tables', quantity: 1, subtotal: 300 },
  ]);
});
