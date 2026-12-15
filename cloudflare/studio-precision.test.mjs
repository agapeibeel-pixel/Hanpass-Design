import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, snap, union } from '../dist/studio/geometry.js';
import { glossary, safety } from '../dist/studio/checks.js';
import { presets } from '../dist/studio/artwork.js';

const rect = (left, top, width, height) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
  width,
  height,
});
const board = rect(25, 34, 1080, 1350);
test('alignment respects the board origin for one selection and the selection for many', () => {
  const a = rect(55, 60, 40, 70),
    b = rect(110, 100, 15, 10);
  assert.deepEqual(union([a, b]), rect(55, 60, 70, 70));
  assert.deepEqual(arrange([a], board, 0, 0), [-30]);
  assert.deepEqual(arrange([a, b], board, 0, 1), [15, -27.5]);
  assert.deepEqual(arrange([b, a], board, 1, 2), [20, 0]);
});
test('equal gaps preserve endpoints across different widths, heights and selection order', () => {
  const boxes = [rect(99, 99, 15, 10), rect(30, 20, 22, 30), rect(10, 10, 10, 5)];
  assert.deepEqual(arrange(boxes, board, 0, 3), [0, 18.5, 0]);
  assert.deepEqual(arrange(boxes, board, 1, 3), [0, 22, 0]);
});
test('snap uses closest edge or centre and can be bypassed', () => {
  const box = rect(10, 12, 20, 80);
  assert.deepEqual(snap(box, 0, 8, [16, 29]), { guide: 29, offset: 9 });
  assert.deepEqual(snap(box, 1, 5, []), { guide: null, offset: 5 });
  assert.deepEqual(snap(box, 1, 5, [95]), { guide: 95, offset: 3 });
});
test('all 30 campaign presets have headings, valid palettes and optional three-step bodies', () => {
  assert.equal(new Set(presets.map((p) => p[0])).size, 30);
  for (const [, a, b, desc, bg, mask, line, steps] of presets) {
    assert.ok(a && b && desc && bg >= 0 && bg <= 5 && mask >= 0 && mask <= 5 && line >= 0 && line <= 3);
    if (steps) assert.equal(steps.length, 3);
  }
});
test('brand checks distinguish clipping from safe margin warnings at nonzero screen origins', () => {
  const insets = [6, 8, 6, 8];
  assert.equal(safety(rect(20, 200, 22, 80), board, insets), '문구 잘림');
  assert.equal(safety(rect(45, 200, 22, 80), board, insets), '안전 여백 확인');
  assert.equal(safety(rect(120, 200, 22, 80), board, insets), null);
});
test('glossary is exact and never guesses brand copy or financial numbers', () => {
  assert.equal(glossary('마음을 보내요', 'ko', 'vi'), 'Gửi trọn yêu thương');
  assert.equal(glossary('From Korea to Vietnam', 'en', 'mn'), 'Солонгосоос Вьетнам руу');
  assert.equal(glossary('마음을 보내요 1,000원', 'ko', 'en'), undefined);
});
