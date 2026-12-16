// Work in the file's own viewBox units. Keep the original horizontal grid, and
// allocate extra height between rows, not between glyphs or within a logo.
export function arrangeRows(items, width, height, target, insets = [0, 0]) {
  // Linked layers can belong to different SVG parents. Treat their vertical
  // union as one region so changing format never pulls the group apart.
  const links = new Map();
  for (const { link, top, bottom } of items) {
    if (!link) continue;
    const span = links.get(link);
    links.set(link, {
      top: Math.min(span?.top ?? top, top),
      bottom: Math.max(span?.bottom ?? bottom, bottom),
    });
  }
  const rows = [];
  for (const item of [...items].sort((a, b) => a.top - b.top)) {
    const { top, bottom } = links.get(item.link) || item;
    const row = rows.at(-1);
    const gap = row && top - row.bottom;
    if (row && (gap <= 0 || (!item.media && !row.media && gap < width * 0.013))) {
      row.items.push(item);
      row.media ||= item.media;
      row.bottom = Math.max(row.bottom, bottom);
    } else {
      rows.push({ top, bottom, media: item.media, items: [item] });
    }
  }
  if (!rows.length) return rows;
  const [top, bottom] = insets;
  const available = target - top - bottom;
  const ink = rows.reduce((n, row) => n + row.bottom - row.top, 0);
  const space = height - ink;
  // On a shorter canvas use up whitespace first, keeping enough separation
  // between groups. If necessary scale each entire row uniformly about centre.
  const gapScale =
    available < height ? Math.max((0.5 * available) / height, (available - ink) / Math.max(space, 1e-6)) : 1;
  const scale = Math.min(1, (available - space * gapScale) / ink);
  const extra = Math.max(0, available - height);
  const step = extra / (rows.length - 1 + 1.3);
  let end = 0,
    cursor = top;
  rows.forEach((row, i) => {
    cursor += (row.top - end) * gapScale + (i ? step : 0.65 * step);
    row.start = cursor;
    row.scale = scale;
    cursor += (row.bottom - row.top) * scale;
    row.end = cursor;
    end = row.bottom;
  });
  return rows;
}

// An edge of a colour band follows its neighbours, retaining the original
// split of the gap (for example between the product and a call to action).
export function mapEdge(y, rows, height, target) {
  if (y <= 0) return 0;
  if (y >= height) return target;
  let from = 0,
    to = 0;
  for (const row of rows) {
    if (y < row.top) return to + ((y - from) * (row.start - to)) / (row.top - from);
    if (y <= row.bottom) return row.start + (y - row.top) * row.scale;
    from = row.bottom;
    to = row.end;
  }
  return to + ((y - from) * (target - to)) / (height - from);
}

const numbers = (m) => [m.a, m.b, m.c, m.d, m.e, m.f];
const matrix = (m) => 'matrix(' + numbers(m).join(' ') + ')';

// Only store the placement delta. A drag on the resized card changes the
// composed transform, so invert the delta instead of discarding the edit.
export function undoPlacement(svg) {
  for (const el of svg.querySelectorAll('[data-placement]')) {
    const saved = el.dataset.placement;
    delete el.dataset.placement;
    const transform = el.getAttribute('transform');
    if (!transform || !el.transform) continue;
    const prefix = 'matrix(' + saved + ')';
    if (transform.startsWith(prefix)) {
      const original = transform.slice(prefix.length).trim();
      if (original) el.setAttribute('transform', original);
      else el.removeAttribute('transform');
    } else {
      const movement = new DOMMatrix(saved.split(' ').map(Number));
      const current = el.transform.baseVal.consolidate()?.matrix;
      if (!current) continue;
      const result = movement.inverse().multiply(current);
      if (numbers(result).every(Number.isFinite)) el.setAttribute('transform', matrix(result));
    }
  }
}

function place({ el, parent }, change) {
  // Conjugate into the parent coordinate system for nested Illustrator groups.
  const local = parent.inverse().multiply(change).multiply(parent);
  if (local.isIdentity || !numbers(local).every(Number.isFinite)) return;
  el.dataset.placement = numbers(local).join(' ');
  el.setAttribute('transform', (matrix(local) + ' ' + (el.getAttribute('transform') || '')).trim());
}

function boxOf(b, m) {
  const points = [
    [b.x, b.y],
    [b.x + b.width, b.y],
    [b.x, b.y + b.height],
    [b.x + b.width, b.y + b.height],
  ].map(([x, y]) => m.transformPoint({ x, y }));
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}
function reference(el, attr) {
  const id = el.getAttribute(attr)?.match(/^url\(\s*['"]?#([^'"\s)]+)['"]?\s*\)$/)?.[1];
  return id && el.ownerSVGElement.getElementById(id);
}
function rectangle(el) {
  if (el.localName === 'rect') return true;
  if (el.localName !== 'path') return false;
  // Figma can export rectangular backgrounds as simple M/H/V paths.
  const path = el.getAttribute('d') || '';
  return /^[Mm][^a-z]*[Hh][^a-z]*[Vv][^a-z]*[Hh][^a-z]*[Zz]$/i.test(path.trim());
}

function measure(svg, [x, y, w, h]) {
  const items = [],
    bands = [],
    backgrounds = [],
    clips = new Set();
  const inverse = DOMMatrix.fromMatrix(svg.getScreenCTM()).inverse();
  const local = (el) => inverse.multiply(el.getScreenCTM());
  const fullWidth = (b) => b.left <= x + w * 0.003 && b.right >= x + w * 0.997;
  const full = (b) => fullWidth(b) && b.top <= y + h * 0.003 && b.bottom >= y + h * 0.997;
  function visit(group) {
    const parent = local(group);
    for (const el of group.children) {
      if (
        !el.getBBox ||
        el.matches(
          'defs,clipPath,mask,symbol,pattern,[display="none"],[visibility="hidden"],[data-part="logo"],[data-part="base"],path[data-motif]',
        )
      )
        continue;
      const m = local(el);
      const b = boxOf(el.getBBox(), m);
      const mask = reference(el, 'mask'),
        clip = reference(el, 'clip-path');
      let frame = false;
      // A Figma frame usually clips the entire artboard. Expand that clip
      // along with the background. Keep all smaller photo masks intact.
      const shape = clip?.firstElementChild;
      if (
        shape &&
        !shape.nextElementSibling &&
        shape.localName === 'rect' &&
        !shape.hasAttribute('transform') &&
        !clip.hasAttribute('transform') &&
        clip.getAttribute('clipPathUnits') !== 'objectBoundingBox'
      ) {
        const rect = boxOf(shape.getBBox(), m);
        if (full(rect)) {
          frame = true;
          if (!clips.has(shape)) {
            clips.add(shape);
            bands.push({ el: shape, parent: m, top: 0, bottom: h });
          }
        } else {
          b.top = Math.max(b.top, rect.top);
          b.bottom = Math.min(b.bottom, rect.bottom);
        }
      }
      if (mask?.getAttribute('maskUnits') === 'userSpaceOnUse' && mask.hasAttribute('height')) {
        const region = boxOf(
          {
            x: mask.x.baseVal.value,
            y: mask.y.baseVal.value,
            width: mask.width.baseVal.value,
            height: mask.height.baseVal.value,
          },
          m,
        );
        b.top = Math.max(b.top, region.top);
        b.bottom = Math.min(b.bottom, region.bottom);
      }
      if (
        el.localName === 'g' &&
        !mask &&
        (!clip || frame) &&
        !el.dataset.part &&
        !el.dataset.link &&
        (frame || fullWidth(b) || b.bottom - b.top > h * 0.4)
      ) {
        visit(el);
        continue;
      }
      const top = Math.max(0, b.top - y),
        bottom = Math.min(h, b.bottom - y);
      if (bottom <= top || b.right < x || b.left > x + w) continue;
      const item = { el, parent, top, bottom, link: el.dataset.link };
      const media =
        el.localName === 'image' ||
        !!mask ||
        !!clip ||
        el.hasAttribute('data-missing-image') ||
        el.dataset.part === 'frame' ||
        el.dataset.part === 'layout' ||
        !!el.querySelector('image') ||
        reference(el, 'fill')?.localName === 'pattern';
      if (media && full(b) && !mask && (el.localName === 'image' || rectangle(el))) {
        backgrounds.push({ ...item, box: b });
      } else if (
        rectangle(el) &&
        fullWidth(b) &&
        !media &&
        !el.dataset.link &&
        !el.hasAttribute('data-underline')
      ) {
        bands.push(item);
      } else {
        items.push({ ...item, media });
      }
    }
  }
  visit(svg);
  return { items, bands, backgrounds };
}

export function reflowArtwork(svg, box, target, insets) {
  const [x, y, w, h] = box;
  if (Math.abs(target - h) < 1e-6) return;
  // A detached or inactive page has no text metrics. Measure a clone in a
  // shadow root to isolate duplicate SVG IDs, even during multi-page export.
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;visibility:hidden;pointer-events:none';
  svg.setAttribute('viewBox', box.join(' '));
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  host.attachShadow({ mode: 'open' }).append(svg);
  document.body.append(host);
  try {
    // Resolve viewport percentages before changing the viewBox. Otherwise a
    // percentage-based footer or background would move or scale twice.
    for (const el of svg.querySelectorAll('[y], [height], [cy]')) {
      if (
        el.closest(
          'pattern, symbol, linearGradient, radialGradient, mask, clipPath[clipPathUnits="objectBoundingBox"]',
        )
      )
        continue;
      for (const name of ['y', 'height', 'cy']) {
        const raw = el.getAttribute(name);
        if (raw?.endsWith('%') && Number.isFinite(Number(raw.slice(0, -1)))) {
          el.setAttribute(name, (Number(raw.slice(0, -1)) * h) / 100);
        }
      }
    }
    const { items, bands, backgrounds } = measure(svg, box);
    const rows = arrangeRows(items, w, h, target, insets);
    for (const row of rows) {
      const change = new DOMMatrix()
        .translate(x + w / 2, y + row.start)
        .scale(row.scale)
        .translate(-x - w / 2, -y - row.top);
      for (const item of row.items) place(item, change);
    }
    for (const band of bands) {
      const start = mapEdge(band.top, rows, h, target);
      const end = mapEdge(band.bottom, rows, h, target);
      const factor = (end - start) / (band.bottom - band.top);
      place(
        band,
        new DOMMatrix()
          .translate(0, y + start)
          .scale(1, factor)
          .translate(0, -y - band.top),
      );
    }
    // Crop only full-bleed pictures. Keep product shots and logos proportional.
    for (const item of backgrounds) {
      const b = item.box;
      const scale = Math.max(w / (b.right - b.left), target / (b.bottom - b.top));
      place(
        item,
        new DOMMatrix()
          .translate(x + w / 2, y + target / 2)
          .scale(scale)
          .translate(-(b.left + b.right) / 2, -(b.top + b.bottom) / 2),
      );
    }
  } finally {
    svg.remove();
    host.remove();
  }
}
