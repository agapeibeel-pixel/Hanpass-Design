import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editHistory } from '../dist/card-history.js';

function page(name) {
  return { name, ref: 'saved', url: 'preview', svg: {
    text: name,
    cloneNode(deep) {
      assert.ok(deep);
      return { ...this };
    },
  } };
}
const invalidate = p => { p.url = null; };

test('undo follows edits across cards and a new edit discards redo', () => {
  const a = page('A'), b = page('B');
  const history = editHistory({ pages: [a, b] }, invalidate);
  assert.equal(history.step('undo'), null);
  history.artwork(a);
  a.svg.text = 'first';
  history.artwork(b);
  b.svg.text = 'second';
  assert.equal(history.step('undo'), 1);
  assert.deepEqual([a.svg.text, b.svg.text], ['first', 'B']);
  assert.equal(b.url, null);
  assert.equal(b.ref, null);
  assert.equal(a.url, 'preview');
  assert.equal(history.step('undo'), 0);
  assert.equal(a.svg.text, 'A');
  assert.equal(history.canUndo, false);
  assert.equal(history.step('redo'), 0);
  assert.equal(a.svg.text, 'first');
  history.artwork(a);
  a.svg.text = 'different';
  assert.equal(history.canRedo, false);
  assert.equal(history.step('redo'), null);
});

test('append, rename and reorder, and batch image changes round-trip in sequence', () => {
  const a = page('A'), b = page('B');
  const project = { title: 'original', pages: [a] };
  const history = editHistory(project, invalidate);
  history.structure(a, b);
  project.pages.push(b);
  history.structure(b);
  b.name = project.title = 'new';
  project.pages.reverse();
  history.artwork(b, [a, b]);
  a.svg.text = b.svg.text = 'linked';
  assert.equal(history.step('undo'), 0);
  assert.deepEqual([a.svg.text, b.svg.text], ['A', 'B']);
  assert.equal(history.step('undo'), 1);
  assert.deepEqual([project.title, b.name], ['original', 'B']);
  b.url = 'refreshed';
  assert.equal(history.step('undo'), 0);
  assert.equal(b.url, null);
  assert.deepEqual(project.pages, [a]);
  assert.equal(history.step('redo'), 1);
  assert.equal(history.step('redo'), 0);
  assert.equal(history.step('redo'), 0);
  assert.deepEqual(project.pages, [b, a]);
  assert.deepEqual([project.title, b.name, a.svg.text, b.svg.text], ['new', 'new', 'linked', 'linked']);
});

test('history is limited to the last 20 changes and belongs to one editor session', () => {
  const a = page('A');
  const project = { pages: [a] };
  const history = editHistory(project, invalidate);
  for (let i = 1; i <= 22; i++) {
    history.artwork(a);
    a.svg.text = i;
  }
  assert.equal(editHistory(project, invalidate).canUndo, false);
  while (history.canUndo) history.step('undo');
  assert.equal(a.svg.text, 2);
  while (history.canRedo) history.step('redo');
  assert.equal(a.svg.text, 22);
});
