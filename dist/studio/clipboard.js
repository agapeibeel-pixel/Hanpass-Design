import { unitFor, union, boundsFor } from './geometry.js';
import { isLocked } from '../canvas-controls.js';
import { node } from './artwork.js';

export function placement(source, dest, box, same) {
  const scale = Math.min(
    dest.width / source.width,
    dest.height / source.height,
    dest.width / box.width,
    dest.height / box.height,
  );
  const off = same ? dest.width * 0.022 : 0;
  const axis = (start, extent, from, length, min, width) => {
    const offset = start + (extent - length * scale) / 2 - from * scale + off;
    return Math.max(start - min * scale, Math.min(start + extent - (min + width) * scale, offset));
  };
  return {
    scale,
    x: axis(dest.x, dest.width, source.x, source.width, box.x, box.width),
    y: axis(dest.y, dest.height, source.y, source.height, box.y, box.height),
  };
}
const matrix = (m) => 'matrix(' + [m.a, m.b, m.c, m.d, m.e, m.f].join(' ') + ')';
function references(el, fn) {
  for (const part of [el, ...el.querySelectorAll('*')]) {
    for (const attr of ['clip-path', 'fill', 'stroke', 'mask', 'href']) {
      const value = part.getAttribute(attr);
      const id =
        attr === 'href'
          ? value?.match(/^#(.+)$/)?.[1]
          : value?.match(/^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)$/)?.[1];
      if (!id) continue;
      const next = fn(id);
      if (next) part.setAttribute(attr, attr === 'href' ? '#' + next : 'url(#' + next + ')');
    }
  }
}
// Only retain sanitized elements in memory, scoped to this open project.
// Flatten the source parents' coordinate systems and carry referenced definitions along.
export function clip(items, svg) {
  const inv = DOMMatrix.fromMatrix(svg.getScreenCTM()).inverse();
  const units = [...new Set(items.map(unitFor))].sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
  if (
    !units.length ||
    !Number.isFinite(inv.a) ||
    units.some((e) => isLocked(e) || e.querySelector('[data-locked="true"]'))
  )
    return;
  const rect = union(units.map(boundsFor));
  const point = inv.transformPoint(new DOMPoint(rect.left, rect.top));
  const bounds = { x: point.x, y: point.y, width: rect.width * inv.a, height: rect.height * inv.d };
  if (!bounds.width || !bounds.height) return;
  const roots = units.map((el) => {
    const clone = el.cloneNode(true);
    // A pasted element has its own destination geometry.
    clone.removeAttribute('data-placement');
    clone.setAttribute('transform', matrix(inv.multiply(el.getScreenCTM())));
    for (const attr of [
      'fill',
      'stroke',
      'font-size',
      'font-weight',
      'font-family',
      'letter-spacing',
      'text-anchor',
      'fill-opacity',
    ]) {
      const inherited = el.parentElement.closest('[' + attr + ']');
      if (!clone.hasAttribute(attr) && inherited) clone.setAttribute(attr, inherited.getAttribute(attr));
    }
    if (clone.dataset.part === 'heading') clone.removeAttribute('data-part');
    return clone;
  });
  const defs = node('defs');
  const ids = new Map([...svg.querySelectorAll('[id]')].map((e) => [e.id, e]));
  const seen = new Set(roots.flatMap((el) => [el.id, ...[...el.querySelectorAll('[id]')].map((n) => n.id)]));
  const pending = [...roots];
  for (const el of pending)
    references(el, (id) => {
      if (seen.has(id)) return;
      seen.add(id);
      const ref = ids.get(id);
      if (!ref || isLocked(ref) || ref.querySelector('[data-locked="true"]')) return;
      const extra = ref.cloneNode(true);
      defs.append(extra);
      pending.push(extra);
    });
  const { x, y, width, height } = svg.viewBox.baseVal;
  return { roots, defs, bounds, source: { x, y, width, height }, svg };
}
export function paste(data, svg) {
  const { scale, x, y } = placement(data.source, svg.viewBox.baseVal, data.bounds, data.svg === svg);
  const move = new DOMMatrix().translate(x, y).scale(scale);
  const defs = data.defs.cloneNode(true);
  const roots = data.roots.map((el) => el.cloneNode(true));
  const ids = new Map(),
    groups = new Map();
  for (const root of [defs, ...roots]) {
    for (const el of [root, ...root.querySelectorAll('[id],[data-link]')]) {
      if (el.id) {
        const id = 'paste-' + crypto.randomUUID();
        ids.set(el.id, id);
        el.id = id;
      }
      const g = el.dataset.link;
      if (g) {
        if (!groups.has(g)) groups.set(g, crypto.randomUUID());
        el.dataset.link = groups.get(g);
      }
    }
  }
  for (const el of [defs, ...roots]) references(el, (id) => ids.get(id));
  if (defs.childElementCount) svg.prepend(defs);
  for (const root of roots) {
    const local = root.transform.baseVal.consolidate()?.matrix || new DOMMatrix();
    root.setAttribute('transform', matrix(move.multiply(local)));
    svg.append(root);
  }
  return roots.map((el) => (el.dataset.part === 'frame' ? el.querySelector('image') : el));
}
