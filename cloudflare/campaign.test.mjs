import test from 'node:test';
import assert from 'node:assert/strict';
import { signature, differences } from '../dist/studio/audit.js';
import { suggest } from '../dist/studio/automation.js';
import { balance } from '../dist/studio/reflow.js';
import { placement } from '../dist/studio/clipboard.js';
import { recordLocal, clearLocal } from '../dist/studio/versions.js';

test('review includes changes to exchange, fees, percentages, currency and removed notices', () => {
  const original = signature([
    { text: '환율 1 USD = 1,350원' },
    { text: '수수료 무료' },
    { text: '추가 혜택 5%' },
    { text: '본인만 신청 가능', required: true },
  ]);
  const next = signature([
    { text: '환율 1 USD = 1,350원' },
    { text: '수수료 1,000원' },
    { text: '추가 혜택 6%' },
  ]);
  assert.deepEqual(
    differences(original, next).map((c) => c.key),
    ['금액·비율', '수수료', '필수 고지'],
  );
  assert.deepEqual(differences(original, [...original].reverse()), []);
  const compare = (a, b) => differences(signature([{ text: a }]), signature([{ text: b }])).map((c) => c.key);
  assert.deepEqual(compare('수수료 무료', '수수료 유료'), ['수수료']);
  assert.deepEqual(compare('Tỷ giá 15,000 VND', 'Tỷ giá 14,000 VND'), ['금액·비율', '환율']);
  assert.deepEqual(compare('10,000원 10,000원', '10,000원'), ['금액·비율']);
  assert.deepEqual(compare('※ 조건 적용', ''), ['필수 고지']);
  assert.deepEqual(compare('새해 인사', '신년 인사'), []);
});
test('preset reflow keeps words in order and improves the longest translated line', () => {
  const original = ['Send money from Korea to', 'Vietnam'];
  const result = balance(original, (s) => s.length);
  assert.equal(result.join(' '), original.join(' '));
  assert.ok(Math.max(...result.map((s) => s.length)) < original[0].length);
  assert.deepEqual(
    balance(['첫줄', '둘째줄'], (s) => s.length),
    ['첫줄', '둘째줄'],
  );
});
test('tall, multiple-image and text-heavy cards have distinct suggested layouts', () => {
  const single = suggest(2, 18, 1, false).options;
  assert.notDeepEqual(single, suggest(2, 18, 1, true).options);
  assert.notDeepEqual(single, suggest(2, 18, 2, false).options);
  assert.notDeepEqual(single, suggest(7, 18, 1, false).options);
});
test('paste fits a cropped source and preserves scale across different view boxes', () => {
  const src = { x: 0, y: 0, width: 1080, height: 1920 },
    dst = { x: 40, y: 80, width: 1080, height: 1080 };
  const rect = { x: -50, y: 1820, width: 300, height: 200 };
  const out = placement(src, dst, rect, false);
  assert.equal(out.scale, 1080 / 1920);
  assert.equal(out.y + (rect.y + rect.height) * out.scale, 1160);
  assert.ok(out.x + rect.x * out.scale >= 40);
  assert.deepEqual(placement(src, src, { x: 0, y: 0, width: 1080, height: 1920 }, true), {
    scale: 1,
    x: 0,
    y: 0,
  });
});
test('local versions are capped per project and workspace and cleared on deletion', () => {
  const values = new Map();
  globalThis.localStorage = {
    getItem: (k) => values.get(k),
    setItem: (k, v) => values.set(k, v),
    removeItem: (k) => values.delete(k),
  };
  try {
    const doc = { workspace: 'admin', id: 'one' };
    for (let updated = 0; updated < 24; updated++) recordLocal(doc, { ...doc, updated });
    const list = JSON.parse([...values.values()][0]);
    assert.equal(list.length, 20);
    assert.equal(list[0].updated, 23);
    clearLocal({ ...doc, workspace: 'staff' });
    assert.equal(values.size, 1);
    clearLocal(doc);
    assert.equal(values.size, 0);
  } finally {
    delete globalThis.localStorage;
  }
});
