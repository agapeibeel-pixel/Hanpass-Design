import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readRun } from '../dist/card-text.js';

function spanText(data, nextElementSibling = null) {
  const node = { data };
  node.parentElement = { localName: 'tspan', lastChild: node, nextElementSibling };
  return node;
}

test('Figma line separators before another positioned span do not become editable blank lines', () => {
  const next = { matches: selector => selector.includes('[y]') };
  for (const end of ['\u2028', '\n', '\r\n', '\u2029']) {
    const node = spanText('A' + end, next);
    assert.equal(readRun(node), 'A');
    assert.equal(node.data, 'A' + end);
  }
});

test('intentional embedded breaks and editor-created continuations remain editable', () => {
  const node = spanText('A\nB');
  node.nextSibling = { matches: selector => selector.includes('data-break'), textContent: 'C' };
  assert.equal(readRun(node), 'A\nB\nC');
  assert.equal(readRun(spanText('A\n')), 'A\n');
});
