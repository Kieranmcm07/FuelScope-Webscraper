import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice } from '../src/types.ts';

test('official price formatting preserves reported precision', () => {
  assert.equal(formatPrice(139.99), '139.99');
  assert.equal(formatPrice(139.9), '139.9');
  assert.equal(formatPrice(140), '140.0');
  assert.equal(formatPrice(139.999), '139.999');
});
