import { translateRun } from '../card-layout.js';
import { textRuns, readRun } from '../card-text.js';
import { isLocked } from '../canvas-controls.js';
import { visibleItems } from './geometry.js';

export function editableLines(svg) {
  return visibleItems(svg)
    .filter((el) => el.localName === 'text' && !isLocked(el))
    .flatMap((el) => textRuns(el).map((run) => ({ run, original: readRun(run) })));
}

// Keep translated phrases in order. Only redistribute complete words on our
// two-line preset when both lines were translated and the type got too small.
export function balance(lines, measure) {
  let result = lines,
    best = Math.max(...lines.map(measure));
  const words = lines.join(' ').trim().split(/\s+/);
  if (words.length > 80) return result;
  for (let i = 1; i < words.length; i++) {
    const next = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const width = Math.max(...next.map(measure));
    if (width < best) {
      best = width;
      result = next;
    }
  }
  return result;
}
export function applyTranslations(svg, edits) {
  for (const { run, value } of edits) translateRun(run, value.replace(/[\r\n\u2028]+/g, ' '));
  const [title, caption] = svg.querySelectorAll(':scope > text[data-part="heading"]');
  if (!title || !caption || [title, caption].some((el) => isLocked(el) || el.hasAttribute('transform')))
    return;
  const runs = textRuns(title);
  if (runs.length !== 2 || !runs.every((r) => edits.some((e) => e.run === r))) return;
  const [first, second] = runs.map((r) => r.parentElement);
  const size = +first.dataset.lineSize;
  if (!size || size !== +second.dataset.lineSize || !first.hasAttribute('y') || !second.hasAttribute('y'))
    return;
  if (+first.getAttribute('font-size') < size * 0.88) {
    const probe = first.cloneNode(true);
    probe.setAttribute('visibility', 'hidden');
    probe.setAttribute('font-size', size);
    title.append(probe);
    let balanced;
    try {
      balanced = balance(runs.map(readRun), (s) => {
        probe.textContent = s;
        return probe.getComputedTextLength();
      });
    } finally {
      probe.remove();
    }
    balanced.forEach((s, i) => translateRun(runs[i], s));
  }
  const y = +first.getAttribute('y'),
    bottom = +second.getAttribute('y');
  const desc = caption.firstElementChild;
  if (!desc?.hasAttribute('y') || caption.children.length !== 1) return;
  const next = y + Math.ceil(+first.getAttribute('font-size') * 1.15);
  // Scale the line advance with the fitted type, preserving the subtitle gap.
  if (bottom > y && +desc.getAttribute('y') > bottom) {
    second.setAttribute('y', next);
    desc.setAttribute('y', +desc.getAttribute('y') + next - bottom);
    caption.setAttribute('y', desc.getAttribute('y'));
  }
}
