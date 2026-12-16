import { prepareSvg, linkedName } from './svg-source.js';
const NS = 'http://www.w3.org/2000/svg';
const tags = new Set(
  'svg g defs rect circle ellipse line polyline polygon path text tspan image linearGradient radialGradient stop clipPath mask use symbol pattern title desc'.split(
    ' ',
  ),
);
const attrs = new Set(
  'id data-motif data-placement data-sizing data-fragment data-highlight data-underline data-audit data-required data-name data-link data-bounds data-part data-variant data-position data-ink data-line-width data-line-size data-locked data-break x y x1 x2 y1 y2 cx cy r rx ry width height viewBox preserveAspectRatio d points transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset opacity font-family font-size font-weight font-style text-decoration text-anchor dominant-baseline letter-spacing dx dy offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod fx fy fr clip-path clip-rule mask maskUnits maskContentUnits clipPathUnits display visibility rotate textLength lengthAdjust patternUnits patternContentUnits patternTransform vector-effect paint-order font-stretch white-space word-spacing stroke-miterlimit'.split(
    ' ',
  ),
);
const paints = new Set('fill stroke clip-path mask'.split(' '));
export function clean(source, allowLinked = false) {
  const doc = new DOMParser().parseFromString(prepareSvg(source), 'image/svg+xml'),
    root = doc.documentElement;
  const error = doc.querySelector('parsererror');
  if (error) {
    const position = error.textContent.match(/line\s+(\d+)[^\d]+column\s+(\d+)/i);
    const where = position ? ' (' + position[1] + '행 ' + position[2] + '열)' : '';
    throw Error('SVG의 XML 문법을 읽을 수 없습니다' + where + '. Illustrator에서 SVG로 다시 내보내 주세요.');
  }
  if (root.localName !== 'svg' || root.namespaceURI !== NS)
    throw Error('SVG 문서와 네임스페이스를 확인해 주세요. Illustrator에서 SVG로 다시 내보내 주세요.');
  if (root.querySelectorAll('*').length > 20000)
    throw Error('요소가 너무 많습니다. 20,000개 이하로 나누어 내보내 주세요.');
  // Illustrator often stores presentation attributes in simple CSS classes.
  const rules = [];
  for (const sheet of root.querySelectorAll('style')) {
    if (/@|\\/i.test(sheet.textContent))
      throw Error(
        '외부 글꼴·복잡한 CSS는 지원하지 않습니다. SVG 스타일을 프레젠테이션 속성으로 내보내 주세요.',
      );
    for (const match of sheet.textContent.matchAll(/([^{}]+)\{([^{}]*)\}/g))
      rules.push([match[1].trim(), match[2]]);
  }
  let omitted = 0;
  function safeAttr(out, name, value) {
    if (name === 'filter' && value !== 'none')
      throw Error('SVG 필터 효과는 이미지로 변환한 뒤 다시 내보내 주세요.');
    if (!attrs.has(name)) return;
    if (name === 'data-fragment' && (out.localName!=='tspan'||value!=='true'))return;
    if (name === 'data-underline' && (out.localName!=='rect'||value!=='true'))return;
    if (name === 'data-highlight' && (out.localName!=='tspan'||!/^#[0-9a-f]{6}$/i.test(value)))return;
    if (name === 'data-audit' && (out.localName !== 'svg' || value.length > 262144 || !value.startsWith('%5B'))) return;
    if (name === 'data-required' && (out.localName !== 'text' || value !== 'true')) return;
    if (name === 'data-sizing' && (out.localName !== 'svg' || !['auto', 'contain'].includes(value))) return;
    if (name === 'data-placement') {
      const coefficients = value.split(' ');
      if (!out.transform || coefficients.length !== 6 ||
          coefficients.some(s => !/^[+.0-9eE-]+$/.test(s) || !Number.isFinite(Number(s)) || Math.abs(Number(s)) > 1e8)) return;
    }
    if (name === 'data-bounds') {
      const box = value.split(' ').map(Number);
      if (out.localName !== 'svg' || box.length !== 4 || !(box[2] > 0 && box[3] > 0) ||
          !box.every(n => Number.isFinite(n) && Math.abs(n) <= 1e8)) return;
    }
    if (name === 'data-link' && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) return;
    if (name === 'data-part') {
      const roles = {rect: ['base','shape'],ellipse:['shape'],path:['shape'], g: ['logo','layout','frame','line'], text: ['heading']};
      if (!roles[out.localName]?.includes(value)) return;
    }
    if (name === 'data-position' && !/^[0-8]$/.test(value)) return;
    if (name === 'data-variant' && !/^[0-5]$/.test(value) && !(out.localName === 'g' && value === '6')) return;
    if (name === 'data-motif' && (out.localName !== 'path' || !['small','outline','solid'].includes(value))) return;
    if (name === 'data-ink' && !/^#[a-f0-9]{6}$/i.test(value)) return;
    if (name === 'data-line-width' || name === 'data-line-size') {
      if (!['text', 'tspan'].includes(out.localName) || !(Number(value) > 0 && Number(value) <= 100000)) return;
    }
    if (name === 'data-locked' && (!['text', 'image'].includes(out.localName) || value !== 'true')) return;
    if (name === 'data-break' && (out.localName !== 'tspan' || value !== 'true')) return;
    if (/[\\<>]/.test(value) || /javascript:|data:|https?:|expression\s*\(/i.test(value))
      throw Error('외부 참조 또는 지원하지 않는 속성이 포함되어 있습니다.');
    if (
      /url\s*\(/i.test(value) &&
      (!paints.has(name) || !/^url\(\s*['"]?#[^\s#()'"<>]+['"]?\s*\)$/.test(value))
    )
      throw Error('외부 리소스는 지원하지 않습니다. 이미지를 포함하여 내보내 주세요.');
    out.setAttribute(name, value);
  }
  function declarations(out, text) {
    for (const part of text.split(';')) {
      const colon = part.indexOf(':');
      if (colon > 0) safeAttr(out, part.slice(0, colon).trim(), part.slice(colon + 1).trim());
    }
  }
  function copy(node) {
    if (node.nodeType === 3 || node.nodeType === 4) return document.createTextNode(node.data);
    if (node.nodeType !== 1) return null;
    if (['style', 'metadata', 'desc'].includes(node.localName)) {
      omitted++;
      return null;
    }
    if (!tags.has(node.localName))
      throw Error(
        '지원하지 않는 SVG 요소: ' + node.localName + ' (필터 효과는 이미지로 변환해서 내보내 주세요.)',
      );
    const out = document.createElementNS(NS, node.localName);
    for (const attr of node.attributes) {
      if (attr.name === 'xml:space') {
        out.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', attr.value);
        continue;
      }
      if (attr.name === 'data-missing-image' && node.localName === 'image') {
        if (linkedName(encodeURIComponent(attr.value)) === attr.value)
          out.setAttribute('data-missing-image', attr.value);
        continue;
      }
      if (attr.name === 'href' || attr.name === 'xlink:href') {
        const v = attr.value;
        if (allowLinked && node.localName === 'image' && !/^(?:data:|#)/i.test(v)) {
          const name = linkedName(v);
          if (name) {
            out.setAttribute('data-missing-image', name);
            continue;
          }
        }
        if (
          !/^#[^\s#()'"<>]+$/.test(v) &&
          !(node.localName === 'image' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(v))
        )
          throw Error('외부 연결 이미지는 포함(Embed)한 뒤 다시 내보내 주세요.');
        out.setAttribute('href', v);
      } else safeAttr(out, attr.name, attr.value);
    }
    for (const [selector, body] of rules) {
      try {
        if (node.matches(selector)) declarations(out, body);
      } catch {
        throw Error('지원하지 않는 CSS 선택자가 있습니다.');
      }
    }
    declarations(out, node.getAttribute('style') || '');
    for (const child of node.childNodes) {
      const next = copy(child);
      if (next) out.append(next);
    }
    return out;
  }
  const svg = copy(root);
  const ids = new Set();
  for (const element of [svg, ...svg.querySelectorAll('[id]')]) {
    if (!element.id) continue;
    if (ids.has(element.id)) throw Error('중복된 SVG 요소 ID가 있습니다. 다시 내보내 주세요.');
    ids.add(element.id);
  }
  inlinePhotos(svg);
  const units = { px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 101.6 };
  function dimension(name) {
    const raw = (svg.getAttribute(name) || '').trim().match(/^([\d.+eE-]+)(px|pt|pc|in|cm|mm|q)?$/i);
    return raw ? Number(raw[1]) * units[(raw[2] || 'px').toLowerCase()] : NaN;
  }
  let width = dimension('width'),
    height = dimension('height');
  let vb = (svg.getAttribute('viewBox') || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (!svg.hasAttribute('viewBox')) {
    vb = [0, 0, width, height];
    svg.setAttribute('viewBox', vb.join(' '));
  }
  if (vb.length !== 4 || !vb.every(Number.isFinite) || vb[2] <= 0 || vb[3] <= 0)
    throw Error('SVG 아트보드의 크기를 확인해 주세요.');
  if (!Number.isFinite(width)) width = Number.isFinite(height) ? (height * vb[2]) / vb[3] : vb[2];
  if (!Number.isFinite(height)) height = (width * vb[3]) / vb[2];
  if (width < 1 || height < 1 || width > 8192 || height > 8192)
    throw Error('SVG 크기는 1~8192px 범위여야 합니다.');
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  return { svg, width, height, omitted };
}
export const serialize = (svg) => new XMLSerializer().serializeToString(svg);
// Illustrator sometimes puts the bitmap in defs and draws it through use.
// Move a single-use bitmap into its rendered group so canvas events reach
// the image itself. Keep shared definitions intact to avoid copying bytes.
function inlinePhotos(svg) {
  const references = new Map();
  for (const use of svg.querySelectorAll('use[href]')) {
    const id = use.getAttribute('href').slice(1);
    references.set(id, references.has(id) ? null : use);
  }
  for (const image of svg.querySelectorAll('defs > image[id]')) {
    const use = references.get(image.id);
    if (!use || use.closest('defs,clipPath,mask,pattern,symbol')) continue;
    const x = Number(use.getAttribute('x')),
      y = Number(use.getAttribute('y'));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const group = document.createElementNS(NS, 'g');
    for (const attr of use.attributes) {
      if (!['href', 'x', 'y', 'width', 'height'].includes(attr.name))
        group.setAttribute(attr.name, attr.value);
    }
    const transform = group.getAttribute('transform') || '';
    group.setAttribute('transform', (transform + ' translate(' + x + ' ' + y + ')').trim());
    if (use.hasAttribute('data-name')) image.setAttribute('data-name', use.getAttribute('data-name'));
    group.append(image);
    use.replaceWith(group);
  }
}
