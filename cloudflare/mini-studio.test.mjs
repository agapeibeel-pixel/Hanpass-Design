import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brandGrid, logoPlacement, motifChoices, positions, fitBounds, safeArea } from '../dist/studio/artwork.js';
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
test('all nine logo and symbol anchors center the visible mark and preserve saved corner IDs', () => {
  assert.deepEqual(brandGrid.map(([id]) => id), [0, 4, 1, 7, 5, 8, 2, 6, 3]);
  for (const h of [1080, 1350, 1920]) {
    const x = -71, y = 103, w = 1080;
    const [t, , b] = safeArea(h);
    const region = { x, y, w, h, top: y + h * t / 100, bottom: y + h * (1 - b / 100) };
    for (const symbol of [false, true]) {
      const width = w * (symbol ? 0.1 : 0.205);
      for (const [index, [id]] of brandGrid.entries()) {
        const { px, py, scale } = logoPlacement(region, symbol, id);
        const cx = px + scale * (symbol ? 1654.77 : 5320) / 2;
        const cy = py + scale * (symbol ? 713.5 : 895.37) / 2;
        if (index % 3 === 1) assert.ok(Math.abs(cx - x - w / 2) < 1e-6);
        else assert.equal(px, index % 3 === 0 ? x + w * 0.085 : x + w * 0.915 - width);
        if (index >= 3 && index < 6) assert.ok(Math.abs(cy - y - h / 2) < 1e-6);
        else assert.equal(py, index < 3 ? region.top + w * 0.018 : region.bottom - w * 0.057);
      }
    }
  }
});

test('the combined motif is one compound vector and the diagonal photo pair leaves ㅍ independent', () => {
  const motifs = motifChoices('small');
  assert.ok(motifChoices('outline')[1].width > motifs[1].width);
  assert.equal(motifChoices('outline')[1].d, motifChoices('solid')[1].d);
  assert.deepEqual(motifs.map(({ name }) => name), ['ㅎ', 'ㅍ', 'ㅅ', 'ㅎㅍㅅ']);
  assert.equal(motifs[3].d.match(/Z/g).length, 3);
  assert.equal(motifs[3].width, motifs[0].width + motifs[1].width + motifs[2].width + 48);
  const [a, b] = positions(6);
  assert.deepEqual([a[0], b[0]], [0, 2]);
  assert.ok(a[1] < b[1] && a[2] < b[2] && a[3] === b[3]);
});
