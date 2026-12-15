import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRemaining } from '../dist/card-pages.js';

function project() {
  return [{ svg: 'cover' }, ...[1, 2, 3, 4].map(item => ({ item }))];
}

test('a five-card template loads at most three more pages concurrently without replacing the edited cover', async () => {
  const pages = project();
  const originalPages = [...pages];
  const waits = new Map();
  const refreshed = [];
  const done = loadRemaining(pages, new AbortController().signal, item =>
    new Promise(resolve => waits.set(item, () => resolve({ svg: item }))),
    index => refreshed.push(index));
  assert.deepEqual([...waits.keys()], [1, 2, 3]);
  pages[0].svg = 'edited';
  waits.get(3)();
  await Promise.resolve();
  assert.deepEqual(refreshed, [3]);
  waits.get(4)();
  waits.get(2)();
  waits.get(1)();
  await done;
  assert.deepEqual(refreshed, [3, 4, 2, 1]);
  pages.forEach((page, i) => assert.equal(page, originalPages[i]));
  assert.deepEqual(pages.map(p => p.svg), ['edited', 1, 2, 3, 4]);
});

test('retry only fetches failed cards and keeps the original revision and order', async () => {
  const pages = project();
  const { signal } = new AbortController();
  const failed = { source: '/pages/2?revision=8' };
  pages[2].item = failed;
  await loadRemaining(pages, signal, async item => {
    if (item === failed) throw new Error('temporary error');
    return { svg: item };
  }, () => {});
  assert.ok(pages[2].failed);
  assert.equal(pages[2].item, failed);
  pages[1].svg = 'translated';
  const retries = [];
  await loadRemaining(pages, signal, async item => {
    retries.push(item);
    return { svg: 2 };
  }, () => {});
  assert.deepEqual(retries, [failed]);
  assert.deepEqual(pages.map(p => p.svg), ['cover', 'translated', 2, 3, 4]);
});

test('leaving the editor drops late responses and cancels queued work', async () => {
  const controller = new AbortController();
  const pages = project();
  const calls = [];
  const done = loadRemaining(pages, controller.signal, async item => {
    calls.push(item);
    if (item === 2) throw Error('cancelled');
    return { svg: item };
  }, () => assert.fail('updated a closed editor'));
  controller.abort();
  await done;
  assert.deepEqual(calls, [1, 2, 3]);
  assert.deepEqual(pages, project());
});
