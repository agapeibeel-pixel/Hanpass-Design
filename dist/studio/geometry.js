// All boxes here are in the same viewport coordinates, including nested SVG transforms.
export function union(boxes) {
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map((b) => b.left)),
    top = Math.min(...boxes.map((b) => b.top));
  const right = Math.max(...boxes.map((b) => b.right)),
    bottom = Math.max(...boxes.map((b) => b.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export const axes = [
  ['left', 'right', 'width'],
  ['top', 'bottom', 'height'],
];
export function anchors(box, axis) {
  const [start, end] = axes[axis];
  return [box[start], (box[start] + box[end]) / 2, box[end]];
}
export function snap(box, axis, delta, guides, threshold = 5) {
  let distance = threshold,
    offset = delta,
    guide = null;
  for (const anchor of anchors(box, axis)) {
    for (const target of guides) {
      const gap = target - anchor - delta;
      if (Math.abs(gap) < distance) {
        distance = Math.abs(gap);
        offset = target - anchor;
        guide = target;
      }
    }
  }
  return { offset, guide };
}

// Return offsets in selection order. The outside edges remain fixed during distribution.
export function arrange(boxes, board, axis, edge) {
  const [start, end, size] = axes[axis];
  const bounds = boxes.length === 1 ? board : union(boxes);
  if (edge !== 3) {
    const target = anchors(bounds, axis)[edge];
    return boxes.map((box) => target - anchors(box, axis)[edge]);
  }
  if (boxes.length < 3) return boxes.map(() => 0);
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a][start] - boxes[b][start]);
  const gap =
    (boxes[order.at(-1)][end] - boxes[order[0]][start] - boxes.reduce((s, b) => s + b[size], 0)) /
    (boxes.length - 1);
  const result = [];
  let next = boxes[order[0]][start];
  for (const i of order) {
    result[i] = next - boxes[i][start];
    next += boxes[i][size] + gap;
  }
  return result;
}

export const editable =
  'text,image,rect[data-part="shape"],ellipse[data-part="shape"],path[data-part="shape"]';
export function visibleItems(svg) {
  return [...svg.querySelectorAll(editable)].filter(
    (el) =>
      !el.closest(
        'defs,mask,symbol,pattern,clipPath,[display="none"],[visibility="hidden"],[data-part="logo"]',
      ),
  );
}
export const unitFor = (el) => el.closest('[data-part="frame"]') || el;
export function boundsFor(el) {
  // A cropped photo can extend well beyond its mask. Use the unscaled mask outline.
  if (el.dataset.part === 'frame') {
    const m = el.getScreenCTM();
    const pts = [
      [0, 0],
      [340, 0],
      [340, 340],
      [0, 340],
    ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
    return union(pts.map((p) => ({ left: p.x, right: p.x, top: p.y, bottom: p.y })));
  }
  return el.getBoundingClientRect();
}
