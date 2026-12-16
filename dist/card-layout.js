import { textRuns, writeRun } from './card-text.js';

const fractions = { start: 0, middle: 0.5, end: 1 };
const round = n => Math.round(n * 1000) / 1000;

// Illustrator exports centered/right-aligned paragraphs as a list of absolute
// left edges. Infer a guide only when the rows agree, preferring explicit SVG anchors.
export function guide(rows, center) {
  const position = (row, anchor) => row.x + row.width * fractions[anchor];
  const spread = anchor => {
    const xs = rows.map(row => position(row, anchor));
    return Math.max(...xs) - Math.min(...xs);
  };
  const tolerance = Math.min(...rows.map(row => row.size)) * 0.22;
  if (rows.length > 1) {
    if (spread('start') < 0.5) return 'start';
    const best = ['start', 'middle', 'end'].sort((a, b) => spread(a) - spread(b))[0];
    if (spread(best) <= tolerance) return best;
  }
  return rows.every(row => Math.abs(position(row, 'middle') - center) <= tolerance) ? 'middle' : 'start';
}

function capture(text, runs) {
  const svg = text.ownerSVGElement;
  if (!text.isConnected || !svg || text.querySelector('[data-break]') || runs.length > 200) return null;
  const rows = [];
  for (const run of runs) {
    const el = run.parentElement;
    // A styled fragment inside a line must continue to flow with its siblings.
    if (el.children.length || !el.getNumberOfChars() || (runs.length > 1 && !el.hasAttribute('x')) ||
        el.x.baseVal.numberOfItems > 1 || el.y.baseVal.numberOfItems > 1 ||
        el.dx.baseVal.numberOfItems || el.hasAttribute('textLength')) return null;
    const width = el.getComputedTextLength();
    const { x, y } = el.getStartPositionOfChar(0);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (!(width > 0 && size > 0) || rows.some(row => Math.abs(row.y - y) < 0.5)) return null;
    rows.push({ el, x, y, width, size });
  }
  const vb = svg.viewBox.baseVal;
  const local = text.getCTM().inverse().multiply(svg.getCTM());
  const center = new DOMPoint(vb.x + vb.width / 2, vb.y + vb.height / 2).matrixTransform(local).x;
  const anchor = guide(rows, center);
  for (const { el, x, y, width, size } of rows) {
    // Keep all baselines fixed, including Illustrator's font-relative dy offsets.
    if (el.hasAttribute('dy') && /em|ex|%/.test(el.getAttribute('dy'))) {
      el.removeAttribute('dy');
      el.setAttribute('y', round(y));
    }
    if (!el.closest('[text-anchor]') && anchor !== 'start') {
      el.setAttribute('text-anchor', anchor);
      el.setAttribute('x', round(x + width * fractions[anchor]));
    }
    el.setAttribute('data-line-width', round(width));
    el.setAttribute('data-line-size', round(size));
  }
  return rows.map(row => row.el);
}

export function clearLayout(text) {
  for (const el of [text, ...text.querySelectorAll('[data-line-width]')]) {
    el.removeAttribute('data-line-width');
    el.removeAttribute('data-line-size');
  }
}

// Capture the original line metrics before introducing nested color spans.
export function rememberLines(text, runs) {
  const elements = [...new Set(runs.map(n => n.parentElement.closest('[data-line-width]') || n.parentElement))];
  return elements.every(el => +el.dataset.lineWidth && +el.dataset.lineSize)
    ? elements : capture(text, runs);
}

export function translateRun(run, value) {
  const text = run.parentElement.closest('text');
  const runs = textRuns(text);
  if (runs.length === 1 && (value.includes('\n') || text.querySelector('[data-break]'))) {
    clearLayout(text);
    writeRun(run, value);
    return;
  }
  const rows = rememberLines(text, runs);
  if (!rows) {
    writeRun(run, value);
    return;
  }
  // A pasted block fills the existing baselines. Extra lines stay on the
  // final available line instead of creating a line on top of another label.
  const index = runs.indexOf(run);
  const lines = value.split(/\r\n?|\n|\u2028/);
  const count = Math.min(lines.length, runs.length - index);
  for (let i = 0; i < count; i++) {
    const line = i === count - 1 ? lines.slice(i).join(' ') : lines[i];
    runs[index + i].data = line || '\u200b';
  }
  // Fit the whole block proportionately. Recalculate from the initial sizes
  // each time so shortening the translation restores the original type scale.
  for (const row of rows) row.setAttribute('font-size', row.dataset.lineSize);
  for (let pass = 0; pass < 3; pass++) {
    let factor = 1;
    for (const row of rows) {
      const width = row.getComputedTextLength();
      if (width > +row.dataset.lineWidth + 0.1) factor = Math.min(factor, +row.dataset.lineWidth / width);
    }
    if (factor === 1) break;
    for (const row of rows)
      row.setAttribute('font-size', Math.max(1, round(+row.getAttribute('font-size') * factor)));
  }
}
