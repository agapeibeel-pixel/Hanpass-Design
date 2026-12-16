import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrangeRows, mapEdge } from '../dist/studio/responsive.js';
import { safeArea } from '../dist/studio/artwork.js';

const card = [
  { top: 71, bottom: 103 }, // logo
  { top: 56, bottom: 180 },
  { top: 170, bottom: 294 },
  { top: 305, bottom: 784, media: true },
  { top: 842, bottom: 901 },
  { top: 889, bottom: 1053 },
];

test('square to portrait distributes free space around the illustration and keeps footer copy together', () => {
  const rows = arrangeRows(card, 1080, 1080, 1350);
  assert.deepEqual(
    rows.map((r) => r.items.length),
    [3, 1, 2],
  );
  const [title, photo, contact] = rows;
  assert.ok(rows.every((r) => r.scale === 1));
  assert.ok(title.start > 56 && photo.start > title.end && contact.end < 1350);
  assert.ok(photo.start - title.end > 305 - 294);
  const boundary = mapEdge(805, rows, 1080, 1350);
  assert.ok(boundary > photo.end && boundary < contact.start);
  assert.equal(mapEdge(0, rows, 1080, 1350), 0);
  assert.equal(mapEdge(1080, rows, 1080, 1350), 1350);
});

test('a story keeps foreground content in the vertical safe region and leaves its background full bleed', () => {
  const [top, , bottom] = safeArea(1920).map((n) => n * 19.2);
  const rows = arrangeRows(card, 1080, 1080, 1920, [top, bottom]);
  assert.ok(rows[0].start >= top && rows.at(-1).end <= 1920 - bottom);
  assert.equal(mapEdge(1080, rows, 1080, 1920), 1920);
});

test('a shorter canvas proportionally fits crowded rows, nested highlights and linked layers', () => {
  const rows = arrangeRows(
    [
      { top: 100, bottom: 380 },
      { top: 200, bottom: 298 },
      { top: 415, bottom: 1120, media: true },
      { top: 1180, bottom: 1200, link: 'a' },
      { top: 1260, bottom: 1320, link: 'a' },
    ],
    1080,
    1350,
    1080,
  );
  assert.deepEqual(
    rows.map((r) => r.items.length),
    [2, 1, 2],
  );
  assert.ok(rows.every((r) => r.scale === rows[0].scale && r.scale > 0 && r.scale < 1));
  assert.ok(rows[0].end < rows[1].start && rows[1].end < rows[2].start && rows[2].end <= 1080);
});

test('blank artboards and edge-to-edge layouts produce finite monotone band positions', () => {
  for (const items of [[], [{ top: 0, bottom: 1350 }], card]) {
    const rows = arrangeRows(items, 1080, 1350, 1080);
    let last = -1;
    for (let i = 0; i <= 1350; i++) {
      const y = mapEdge(i, rows, 1350, 1080);
      assert.ok(y >= last && y <= 1080);
      last = y;
    }
  }
});
