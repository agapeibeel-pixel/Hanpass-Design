// Preserve Illustrator's separate styled text runs. Only spans added by this
// editor belong to the preceding input when a multi-line document is reopened.
export function textRuns(el) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const runs = [];
  let node;
  while ((node = walker.nextNode())) {
    if (
      !node.parentElement.closest('[data-break="true"],title') &&
      (node.data.trim() || node.data === '\u200b')
    )
      runs.push(node);
  }
  if (!runs.length) {
    node = document.createTextNode('\u200b');
    el.append(node);
    runs.push(node);
  }
  return runs;
}
function continuation(node) {
  return node?.matches?.('tspan[data-break="true"]');
}
export function runIndex(el, target) {
  const runs = textRuns(el);
  while (continuation(target)) target = target.previousSibling;
  if (target?.nodeType === Node.TEXT_NODE) return Math.max(0, runs.indexOf(target));
  return Math.max(
    0,
    runs.findIndex((node) => node.parentElement === target),
  );
}
export function readRun(node) {
  let value = node.data;
  // Figma can encode the line boundary twice, as a trailing separator and
  // a positioned tspan. Don't expose the separator as an extra editable line.
  const span = node.parentElement;
  const next = span.nextElementSibling;
  if (span.localName === 'tspan' && node === span.lastChild &&
      next?.matches('tspan[x][y], tspan[x][dy]') && !continuation(next))
    value = value.replace(/(?:\r\n?|[\n\u2028\u2029])$/, '');
  while (continuation(node.nextSibling)) {
    node = node.nextSibling;
    value += '\n' + node.textContent;
  }
  return value.replaceAll('\u200b', '');
}
export function writeRun(node, value) {
  const parent = node.parentElement;
  const x = parent.closest('[x]')?.getAttribute('x')?.trim().split(/[ ,]+/)[0] || '0';
  const leading = continuation(node.nextSibling) ? node.nextSibling.getAttribute('dy') : '1.22em';
  while (continuation(node.nextSibling)) node.nextSibling.remove();
  const [first, ...lines] = value.split('\n');
  node.data = first || '\u200b';
  for (const line of lines) {
    const span = document.createElementNS(parent.namespaceURI, 'tspan');
    span.setAttribute('data-break', 'true');
    span.setAttribute('x', x);
    span.setAttribute('dy', leading);
    span.textContent = line || '\u200b';
    node.after(span);
    node = span;
  }
}

// Measure at the actual screen scale. Prefer word boundaries, then fall back
// to graphemes so long URLs and scripts without spaces can wrap safely.
export function wrapRuns(el, board) {
  const original = el.getBBox();
  const ctx = document.createElement('canvas').getContext('2d');
  const words = new Intl.Segmenter(undefined, { granularity: 'word' });
  const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  for (const run of textRuns(el)) {
    const owner = run.parentElement;
    const style = getComputedStyle(owner);
    const matrix = owner.getScreenCTM();
    const scale = Math.hypot(matrix.a, matrix.b);
    const range = document.createRange();
    range.selectNodeContents(run);
    const box = range.getBoundingClientRect();
    if (!scale || !box.width) continue;
    const anchor = style.textAnchor;
    const center = box.left + box.width / 2;
    const available =
      anchor === 'middle'
        ? 2 * Math.min(center - board.left, board.right - center)
        : anchor === 'end'
          ? box.right - board.left
          : board.right - box.left;
    const limit = (available - 5) / scale;
    if (limit <= 0) continue;
    ctx.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    const width = (text) => ctx.measureText(text).width;
    function wrap(line) {
      if (width(line) <= limit) return line;
      const rows = [];
      let row = '',
        used = 0;
      function add(piece) {
        const size = width(piece);
        if (row && used + size > limit) {
          rows.push(row.trimEnd());
          row = '';
          used = 0;
          if (!piece.trim()) return;
        }
        row += piece;
        used += size;
      }
      for (const { segment } of words.segment(line)) {
        if (width(segment) > limit) {
          for (const letter of letters.segment(segment)) add(letter.segment);
        } else add(segment);
      }
      if (row) rows.push(row);
      return rows.join('\n');
    }
    writeRun(run, readRun(run).split('\n').map(wrap).join('\n'));
  }
  // Extra lines must fit above the next section of the template. Scale
  // around the text anchor so a centered or right-aligned title stays put.
  const wrapped = el.getBBox();
  if (original.height > 0 && wrapped.height > original.height) {
    const anchor = getComputedStyle(el).textAnchor;
    const x = wrapped.x + wrapped.width * { start: 0, middle: 0.5, end: 1 }[anchor];
    const y = wrapped.y;
    const scale = original.height / wrapped.height;
    const matrix = el.transform.baseVal.consolidate()?.matrix;
    const result = (matrix ? DOMMatrix.fromMatrix(matrix) : new DOMMatrix())
      .translate(x, y)
      .scale(scale)
      .translate(-x, -y);
    el.setAttribute('transform', result.toString());
  }
}

export function alignText(el, anchor) {
  // Keep each line inside the original block, even with centered templates.
  const box = el.getBBox();
  const x = box.x + box.width * { start: 0, middle: 0.5, end: 1 }[anchor];
  el.setAttribute('text-anchor', anchor);
  el.setAttribute('x', x);
  for (const span of el.querySelectorAll('tspan')) {
    if (span.hasAttribute('x')) span.setAttribute('x', x);
    span.removeAttribute('text-anchor');
  }
}
