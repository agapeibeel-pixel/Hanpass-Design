import { rememberLines } from '../card-layout.js';
import { T } from '../card-language.js';
import { node } from './artwork.js';
import { isLocked } from '../canvas-controls.js';

// Keep each styled fragment as editable SVG text. Its measured background
// travels with the parent text's transform, including rotation and scaling.
export function backgrounds(svg) {
  if (!svg?.isConnected) return;
  for (const old of svg.querySelectorAll('rect[data-underline]')) old.remove();
  for (const mark of svg.querySelectorAll('tspan[data-highlight]')) {
    const text = mark.closest('text');
    if (
      !text ||
      !mark.textContent.replaceAll('\u200b', '').trim() ||
      mark.closest('defs,mask,clipPath,[display="none"]')
    )
      continue;
    const { x, y, width, height } = mark.getBBox();
    if (!width || !height) continue;
    const rect = node('rect', {
      'data-underline': 'true',
      x: x - height * 0.055,
      y,
      width: width + height * 0.11,
      height,
      fill: mark.dataset.highlight,
    });
    for (const attr of ['transform', 'data-placement', 'opacity', 'visibility', 'clip-path', 'mask'])
      if (text.hasAttribute(attr)) rect.setAttribute(attr, text.getAttribute(attr));
    text.before(rect);
  }
}
export function emphasis(text, fields, runs, { snapshot, inspector, updatePage, controls, notice }) {
  const inputs = Array.from(fields.querySelectorAll('textarea'));
  let active = 0;
  const panel = document.createElement('div');
  panel.className = 'emphasis';
  const color = (title, hex) => {
    const input = document.createElement('input');
    input.type = 'color';
    input.value = hex;
    input.setAttribute('aria-label', T(title));
    input.title = T(title);
    panel.append(input);
    return input;
  };
  const fg = color('선택 글자색', '#ffffff'),
    bg = color('강조 배경색', '#e60012');
  function button(label, fn) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = T(label);
    btn.onclick = fn;
    panel.append(btn);
  }
  function change(kind) {
    const input = inputs[active],
      run = runs[active],
      span = run.parentElement;
    if (!text.isConnected || isLocked(text)) return;
    if (kind === 'clear') {
      const group = span.closest('[data-fragment]');
      if (!group) return notice('강조한 문구를 선택해 주세요.');
      snapshot();
      group.removeAttribute('fill');
      group.removeAttribute('data-highlight');
    } else {
      const a = input.selectionStart,
        b = input.selectionEnd;
      if (a === b || !input.value.slice(a, b).trim()) return notice('입력창에서 강조할 글자를 드래그하세요.');
      if (input.value.includes('\n') || run.nextSibling?.dataset?.break)
        return notice('한 줄씩 강조해 주세요.');
      snapshot();
      rememberLines(text, runs);
      const parts = [run.data.slice(0, a), run.data.slice(a, b), run.data.slice(b)];
      const fragments = [];
      for (const [i, s] of parts.entries()) {
        if (!s) continue;
        const part = node('tspan', { 'data-fragment': 'true' }, s);
        if (i === 1) {
          part.setAttribute('fill', fg.value);
          if (kind === 'highlight') part.dataset.highlight = bg.value;
        } else if (span.dataset.fragment) {
          for (const attr of ['fill', 'data-highlight'])
            if (span.hasAttribute(attr)) part.setAttribute(attr, span.getAttribute(attr));
        }
        fragments.push(part);
      }
      if (span.dataset.fragment && span.childNodes.length === 1) span.replaceWith(...fragments);
      else run.replaceWith(...fragments);
    }
    controls.choose(null);
    inspector();
    updatePage();
  }
  button('글자색', () => change('color'));
  button('배경 강조', () => change('highlight'));
  button('해제', () => change('clear'));
  inputs.forEach((input, i) => {
    const show = () => {
      active = i;
      panel.hidden = false;
      input.after(panel);
    };
    input.addEventListener('select', show);
    input.addEventListener('focus', () => {
      active = i;
      if (runs[i].parentElement.dataset.fragment) show();
      else panel.hidden = true;
    });
  });
  panel.hidden = true;
  fields.append(panel);
}
