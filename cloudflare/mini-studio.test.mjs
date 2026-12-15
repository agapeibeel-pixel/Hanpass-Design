import { test } from 'node:test';
import assert from 'node:assert/strict';
import { positions, fitBounds, safeArea } from '../dist/studio/artwork.js';
import { rearrange } from '../dist/studio/mini.js';

test('card reordering does not mutate the existing project or accept invalid drops', () => {
  const a = {},
    b = {},
    c = {},
    cards = [a, b, c];
  assert.deepEqual(rearrange(cards, 0, 2), [b, c, a]);
  assert.equal(rearrange(cards, 0, 2)[2], a);
  assert.equal(cards[0], a);
  for (const [i, j] of [
    [1, 1],
    [-1, 0],
    [0, 3],
    [1.5, 1],
  ])
    assert.equal(rearrange(cards, i, j), null);
});
test('resizing always contains the full original viewBox and preserves aspect ratio', () => {
  for (const h of [1080, 1350, 1920]) {
    const [x, y, w, extent] = fitBounds([-24, 7, 1080, 1350], h);
    assert.ok(x <= -24 && y <= 7 && w >= 1080 && extent >= 1350);
    assert.equal(x + w / 2, 516);
    assert.equal(y + extent / 2, 682);
    assert.ok(Math.abs(w / extent - 1080 / h) < 1e-9);
  }
});
test('grouped marks keep equal horizontal strokes and the guide reserves extra story space', () => {
  for (const mode of [4, 5]) {
    const both = positions(mode).filter(([index]) => index !== 2);
    assert.equal(both.length, 2);
    assert.equal(both[0][3], both[1][3]);
  }
  assert.deepEqual(safeArea(1350), [6, 8, 6, 8]);
  assert.deepEqual(safeArea(1920), [14, 8, 19, 8]);
});
