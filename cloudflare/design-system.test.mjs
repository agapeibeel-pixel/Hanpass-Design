import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { landing } from './landing.mjs';
import { actionStyle, badgeStyle } from '../dist/vendor/seed/hanpass.js';

const asset = (path) => readFileSync(new URL('../dist/' + path, import.meta.url), 'utf8');

test('Home, studio and component guide share the light Hanpass theme after SEED', () => {
  for (const html of [landing, asset('index.html'), asset('design-system.html')]) {
    assert.match(html, /data-seed-color-mode="light-only"/);
    assert.match(html, /href="\/vendor\/seed\/hanpass.css"[\s\S]*href="\/hanpass.css"/);
    const logo = html.match(/<a class="brand"[^>]*>.*?<\/a>/s)?.[0];
    assert.match(logo, /src="\/intro\/hanpass.svg" alt="hanpass"/);
    assert.doesNotMatch(logo, /design/i);
  }
});

test('SEED recipes for controls created after initial render are included in the bundle', () => {
  const css = asset('vendor/seed/hanpass.css');
  for (const [decorate, expected] of [
    [(el) => actionStyle(el), 'seed-action-button--variant_brandSolid'],
    [(el) => actionStyle(el, 'neutralOutline'), 'seed-action-button--variant_neutralOutline'],
    [(el) => badgeStyle(el, 'positive'), 'seed-badge__root--tone_positive-variant_weak'],
  ]) {
    const classes = new Set();
    decorate({ classList: { add: (...values) => values.forEach((value) => classes.add(value)) } });
    assert.ok(classes.has(expected));
    assert.ok(css.includes('.' + expected));
  }
});
