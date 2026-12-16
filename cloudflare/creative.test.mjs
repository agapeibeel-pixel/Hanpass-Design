import { test } from 'node:test';
import assert from 'node:assert/strict';
import { removeConnected } from '../dist/studio/photo.js';
import { localNotes, draftFromBrief, changedFigures } from '../dist/studio/creative.js';
import { fontStack } from '../dist/studio/fonts.js';

test('a background sample leaves disconnected matching colors and transparent alpha intact', () => {
  const data = Uint8ClampedArray.from([
    255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 0, 5, 5, 5, 255, 255, 255, 255, 255,
  ]);
  removeConnected(data, 3, 2, 0, 20);
  assert.deepEqual(
    [...data].filter((_, i) => i % 4 === 3),
    [0, 255, 255, 0, 255, 255],
  );
});
test('three-card fallback maintains the brief figures and flags risky promises', () => {
  const brief = '첫 송금 안내\n수수료 5,000원';
  const cards = draftFromBrief(brief);
  assert.equal(cards.length, 3);
  assert.ok(cards.every((c) => c.length === 3));
  assert.equal(changedFigures([brief], cards.flat()), false);
  assert.ok(changedFigures(['5,000원'], ['5,000 USD']));
  assert.ok(changedFigures(['5%'], ['5']));
  assert.ok(!changedFigures(['100 USD'], ['USD 100']));
  assert.ok(localNotes(['무조건 100% 보장', '캐쉬백', '환율']).length >= 3);
  assert.deepEqual(localNotes(['송금액 1000원']), []);
});
test('font fallback preserves named fonts, honors serif and is idempotent', () => {
  const family = fontStack('Custom, sans-serif');
  assert.equal(family, 'Custom, Pretendard, sans-serif');
  assert.equal(fontStack(family), family);
  assert.equal(fontStack('serif'), 'serif');
  assert.equal(fontStack('Unknown'), 'Unknown, Pretendard, sans-serif');
});
