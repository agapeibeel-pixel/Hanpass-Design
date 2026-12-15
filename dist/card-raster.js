// SVG-as-image has a separate font loader. Its decode() can resolve while
// embedded fonts still have invisible glyphs. Paint the document's loaded
// fonts into the export clone, at the original position in the layer stack.
const NS = 'http://www.w3.org/2000/svg';

function paintLabel(text, density) {
  const parts = [...text.querySelectorAll('tspan'), text];
  const lines = [];
  for (const el of parts) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || !el.getNumberOfChars()) continue;
    if (el.children.length) {
      if ([...el.childNodes].some(n => n.nodeType === 3 && n.data.trim())) return;
      continue;
    }
    // Preserve native SVG layout for paint servers and individual glyph positioning.
    if (style.fill.startsWith('url(') || style.stroke.startsWith('url(') ||
        style.writingMode !== 'horizontal-tb' || style.direction !== 'ltr' ||
        el.rotate.baseVal.numberOfItems || [el.x, el.y, el.dx, el.dy].some(v => v.baseVal.numberOfItems > 1) ||
        (el !== text && (style.maskImage !== 'none' || style.clipPath !== 'none'))) return;
    if (style.visibility !== 'visible') continue;
    lines.push({ el, style, start: el.getStartPositionOfChar(0) });
  }
  if (!lines.length) return;
  const box = text.getBBox();
  if (!box.width || !box.height) return;
  const pad = Math.ceil(Math.max(...lines.map(({style}) =>
    parseFloat(style.fontSize) * 0.35 + parseFloat(style.strokeWidth))));
  const left = box.x - pad, top = box.y - pad;
  const width = box.width + 2 * pad, height = box.height + 2 * pad;
  const matrix = text.getCTM();
  const scale = Math.min(8192 / width, 8192 / height, Math.sqrt(8e6 / (width * height)),
    Math.max(1, density * Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d))));
  if (!Number.isFinite(scale) || scale <= 0) return;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.translate(-left, -top);
  for (const { el, style, start } of lines) {
    const value = style.whiteSpace.startsWith('pre') ? el.textContent : el.textContent.replace(/\s+/g, ' ');
    ctx.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    ctx.wordSpacing = style.wordSpacing === 'normal' ? '0px' : style.wordSpacing;
    const measured = ctx.measureText(value).width;
    if (!measured) continue;
    ctx.save();
    ctx.translate(start.x, start.y);
    const length = el.getComputedTextLength();
    if (length > 0) ctx.scale(length / measured, 1);
    let opacity = 1;
    for (let parent = el; parent !== text; parent = parent.parentElement)
      opacity *= Number(getComputedStyle(parent).opacity);
    if (style.fill !== 'none') {
      ctx.fillStyle = style.fill;
      ctx.globalAlpha = opacity * Number(style.fillOpacity);
      ctx.fillText(value, 0, 0);
      if (style.textDecorationLine.includes('underline'))
        ctx.fillRect(0, parseFloat(style.fontSize) * 0.1, measured, parseFloat(style.fontSize) / 17);
    }
    if (style.stroke !== 'none') {
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = parseFloat(style.strokeWidth);
      ctx.globalAlpha = opacity * Number(style.strokeOpacity);
      ctx.strokeText(value, 0, 0);
    }
    ctx.restore();
  }
  const image = document.createElementNS(NS, 'image');
  for (const key of ['id', 'transform', 'opacity', 'mask', 'clip-path', 'visibility', 'display'])
    if (text.hasAttribute(key)) image.setAttribute(key, text.getAttribute(key));
  image.setAttribute('x', left);
  image.setAttribute('y', top);
  image.setAttribute('width', canvas.width / scale);
  image.setAttribute('height', canvas.height / scale);
  image.setAttribute('href', canvas.toDataURL());
  canvas.width = canvas.height = 1;
  text.replaceWith(image);
}

export async function paintText(svg) {
  if (!svg.querySelector('text')) return;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-20000px;top:0;opacity:0;pointer-events:none';
  host.setAttribute('aria-hidden', 'true');
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.append(svg);
  document.body.append(host);
  try {
    svg.getBoundingClientRect();
    await document.fonts.ready;
    for (const text of svg.querySelectorAll('text')) {
      if (!text.closest('defs,mask,clipPath,pattern,symbol,[display="none"]')) paintLabel(text, 2);
    }
  } finally {
    svg.remove();
    host.remove();
  }
}
