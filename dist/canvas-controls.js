import { T } from './card-language.js';
import { icon } from './card-icons.js';

export function isLocked(element) {
  return !!element?.closest('[data-locked="true"]');
}

function matrixText(matrix) {
  return 'matrix(' + [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].join(',') + ')';
}

// Apply movements in screen coordinates, including the current zoom and Illustrator group transforms.
function geometry(element) {
  const parent = element.parentElement.getScreenCTM();
  const local = element.getScreenCTM();
  const box = element.getBoundingClientRect();
  if (!parent || !local || !box.width || !box.height) return null;
  const inverse = DOMMatrix.fromMatrix(parent).inverse();
  if (!Number.isFinite(inverse.a)) return null;
  return { box, matrix: (movement) => matrixText(inverse.multiply(movement).multiply(local)) };
}

export function canvasControls({
  artboard,
  shadow,
  manager,
  selectField,
  historyButtons,
  snapshot,
  updatePage,
  lock,
  editText,
  replaceImage,
}) {
  const stage = artboard.parentElement;
  const frame = document.createElement('div');
  frame.className = 'selection-frame';
  frame.hidden = true;
  const bar = document.createElement('div');
  bar.className = 'selection-tools';
  const rotate = document.createElement('button');
  rotate.type = 'button';
  rotate.className = 'rotation';
  rotate.innerHTML = icon('rotate');
  frame.append(bar, rotate);
  stage.append(frame);
  let selected = null,
    gesture = null,
    editor = null,
    dragged = false,
    activeRun = null;

  function action(name, label, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = icon(name);
    button.append(T(label));
    button.onclick = handler;
    bar.append(button);
  }

  function position(box = selected?.getBoundingClientRect()) {
    if (!box || !selected?.isConnected || (!box.width && !box.height)) {
      frame.hidden = true;
      return;
    }
    const bounds = artboard.getBoundingClientRect();
    frame.hidden = false;
    const left = box.left - bounds.left,
      top = box.top - bounds.top;
    Object.assign(frame.style, {
      left: left + 'px',
      top: top + 'px',
      width: box.width + 'px',
      height: box.height + 'px',
    });
    const end = Math.min(bounds.width - left, box.width) - bar.offsetWidth;
    bar.style.left = Math.max(-left, end) + 'px';
    // The toolbar must remain reachable even for a full-bleed background.
    const above = top - 46;
    const below = top + box.height + 11;
    const barY =
      above >= 0 && above < bounds.height - 35 ? above : below >= 0 && below < bounds.height - 35 ? below : 8;
    bar.style.top = barY - top + 'px';
    rotate.style.right =
      left + box.width > bounds.width - 24
        ? Math.max(7, left + box.width - bounds.width + 7) + 'px'
        : '-36px';
  }

  function finishEdit(commit = true) {
    if (!editor) return;
    const { input, apply, original, tip } = editor;
    tip.remove();
    editor = null;
    input.remove();
    frame.classList.remove('editing');
    if (commit && original !== input.value) apply(input.value);
    historyButtons();
    position();
  }

  function choose(element, run = null) {
    if (element === selected) {
      if (run) activeRun = run;
      return;
    }
    finishEdit();
    cancel();
    selected = element;
    stage.dispatchEvent(new Event('selectionchange'));
    activeRun = run;
    frame.hidden = true;
    bar.replaceChildren();
    if (!selected) return;
    rotate.title = T('끌어서 회전 · 클릭하면 15° 회전');
    rotate.setAttribute('aria-label', rotate.title);
    const locked = isLocked(element);
    frame.classList.toggle('locked', locked);
    if (!locked) {
      if (element.localName === 'text')
        action('edit', '문구 편집', () => beginText(activeRun?.isConnected ? activeRun : element));
      else action('image', '이미지 교체', () => replaceImage(element));
    }
    if (manager()) action(locked ? 'unlock' : 'lock', locked ? '잠금 해제' : '잠금', () => lock(element));
    position();
  }

  function beginText(target) {
    if (!selected || isLocked(selected) || selected.localName !== 'text') return;
    finishEdit();
    const { value, apply, run, runs } = editText(selected, target);
    activeRun = run;
    const index = runs.indexOf(run);
    const range = document.createRange();
    range.selectNodeContents(run);
    const box = range.getBoundingClientRect();
    const block = runs.length > 1 ? selected.getBoundingClientRect() : box;
    const bounds = artboard.getBoundingClientRect();
    const style = getComputedStyle(run.parentElement);
    const matrix = selected.getScreenCTM();
    const fontSize = Math.max(16, Math.min(60, parseFloat(style.fontSize) * Math.hypot(matrix.c, matrix.d)));
    const input = document.createElement('textarea');
    input.className = 'inline-copy';
    input.rows = 1;
    input.setAttribute('aria-label', T('카드에서 문구 편집'));
    input.dir = 'auto';
    input.value = value;
    const width = Math.min(bounds.width, Math.max(156, box.width + 28));
    Object.assign(input.style, {
      left: Math.max(0, Math.min(bounds.width - width, box.left - bounds.left - 7)) + 'px',
      top: Math.max(0, Math.min(bounds.height - fontSize * 1.6 - 10, box.top - bounds.top - 5)) + 'px',
      width: width + 'px',
      fontSize: fontSize + 'px',
      fontFamily: style.fontFamily,
      fontWeight: style.fontWeight,
      letterSpacing: (parseFloat(style.letterSpacing) || 0) * Math.hypot(matrix.a, matrix.b) + 'px',
    });
    const tip = document.createElement('span');
    tip.className = 'edit-tip';
    if (runs.length > 1) {
      tip.classList.add('edit-navigation');
      for (const step of [-1, 1]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.title = T(step < 0 ? '이전 문구' : '다음 문구');
        button.setAttribute('aria-label', button.title);
        button.innerHTML = icon(step < 0 ? 'left' : 'right');
        button.disabled = !runs[index + step];
        // Commit before switching, without the button blurring the input first.
        button.onpointerdown = (event) => event.preventDefault();
        button.onclick = () => beginText(runs[index + step]);
        tip.append(button);
        if (step < 0) tip.append((index + 1) + ' / ' + runs.length);
      }
      tip.append(T('Enter로 적용'));
    } else tip.textContent = T('Enter로 적용 · Shift+Enter로 줄바꿈');
    stage.append(tip);
    editor = { input, apply, original: value, tip };
    frame.classList.add('editing');
    stage.append(input);
    input.oninput = () => {
      historyButtons(input.value !== value);
      input.style.height = 'auto';
      input.style.height = Math.min(bounds.height, input.scrollHeight + 4) + 'px';
      input.style.top =
        Math.max(0, Math.min(bounds.height - input.offsetHeight, box.top - bounds.top - 5)) + 'px';
      // Leave the other lines unobstructed while switching between them.
      const above = Math.min(block.top - bounds.top - 5, input.offsetTop) - tip.offsetHeight - 4;
      const below = Math.max(block.bottom - bounds.top, input.offsetTop + input.offsetHeight) + 4;
      tip.style.top = (above >= 0 ? above : below) + 'px';
      tip.style.left = Math.min(input.offsetLeft, Math.max(0, bounds.width - tip.offsetWidth)) + 'px';
    };
    input.oninput();
    input.onblur = () => finishEdit();
    input.onkeydown = (e) => {
      if (e.isComposing) return;
      if (e.key === 'Tab' && runs.length > 1) {
        const next = runs[index + (e.shiftKey ? -1 : 1)];
        if (next) {
          e.preventDefault();
          beginText(next);
        }
        return;
      }
      if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        e.stopPropagation();
        finishEdit(e.key === 'Enter');
      }
    };
    input.focus({ preventScroll: true });
    input.select();
  }

  function cancel() {
    if (!gesture) return;
    gesture.animation?.cancel();
    gesture = null;
    stage.classList.remove('snap-x','snap-y');
    frame.classList.remove('dragging');
    frame.style.transform = '';
    position();
  }

  function start(e, corner) {
    if (e.button !== 0 || !e.isPrimary || gesture || !selected || isLocked(selected)) return;
    const initial = geometry(selected);
    if (!initial) return;
    dragged = false;
    gesture = { ...initial, corner, x: e.clientX, y: e.clientY, id: e.pointerId };
    e.target.setPointerCapture(e.pointerId);
  }

  function move(e) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const { corner, box, x, y, matrix } = gesture;
    let dx = e.clientX - x,
      dy = e.clientY - y;
    if (!gesture.transform && Math.hypot(dx, dy) < 3) return;
    const board = artboard.getBoundingClientRect();
    let movement = new DOMMatrix();
    if (corner === 'rotation') {
      const cx = box.left + box.width / 2,
        cy = box.top + box.height / 2;
      const radians = Math.atan2(e.clientY - cy, e.clientX - cx) - Math.atan2(y - cy, x - cx);
      const degrees = (radians * 180) / Math.PI;
      movement = movement
        .translate(cx, cy)
        .rotate(e.shiftKey ? Math.round(degrees / 15) * 15 : degrees)
        .translate(-cx, -cy);
    } else if (corner) {
      const ax = corner.includes('w') ? box.right : box.left;
      const ay = corner.includes('n') ? box.bottom : box.top;
      const vx = corner.includes('w') ? -box.width : box.width;
      const vy = corner.includes('n') ? -box.height : box.height;
      const scale = Math.max(0.06, Math.min(8, 1 + (vx * dx + vy * dy) / (vx * vx + vy * vy)));
      movement = movement.translate(ax, ay).scale(scale).translate(-ax, -ay);
    } else {
      const margin = Math.min(18, box.width / 2, box.height / 2);
      dx = Math.max(board.left - box.right + margin, Math.min(board.right - box.left - margin, dx));
      dy = Math.max(board.top - box.bottom + margin, Math.min(board.bottom - box.top - margin, dy));
      const xGap = (board.left + board.right - box.left - box.right) / 2 - dx;
      const yGap = (board.top + board.bottom - box.top - box.bottom) / 2 - dy;
      const snapX = !e.altKey && Math.abs(xGap) < 5;
      const snapY = !e.altKey && Math.abs(yGap) < 5;
      stage.classList.toggle('snap-x', snapX);
      stage.classList.toggle('snap-y', snapY);
      movement = movement.translate(dx + (snapX ? xGap : 0), dy + (snapY ? yGap : 0));
    }
    const transform = matrix(movement);
    dragged = true;
    gesture.transform = transform;
    // A preview animation keeps transient coordinates out of autosave and history.
    if (gesture.animation) gesture.animation.effect.setKeyframes([{ transform }, { transform }]);
    else gesture.animation = selected.animate([{ transform }, { transform }], { duration: 1, fill: 'both' });
    frame.classList.add('dragging');
    if (corner === 'rotation') {
      frame.style.transform = 'rotate(' + Math.atan2(movement.b, movement.a) + 'rad)';
      return;
    }
    const origin = movement.transformPoint(new DOMPoint(box.left, box.top));
    position({
      left: origin.x,
      top: origin.y,
      width: box.width * movement.a,
      height: box.height * movement.d,
    });
  }

  function end(e) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const { transform } = gesture;
    cancel();
    if (!transform) return;
    snapshot();
    selected.setAttribute('transform', transform);
    selectField(selected, selected, false);
    updatePage();
  }

  rotate.onpointerdown = (e) => {
    e.preventDefault();
    start(e, 'rotation');
  };
  rotate.onclick = (e) => {
    if (!selected || isLocked(selected) || (e.detail && dragged)) return;
    const initial = geometry(selected);
    if (!initial) return;
    const { box, matrix } = initial;
    const cx = box.left + box.width / 2,
      cy = box.top + box.height / 2;
    snapshot();
    selected.setAttribute(
      'transform',
      matrix(new DOMMatrix().translate(cx, cy).rotate(15).translate(-cx, -cy)),
    );
    updatePage();
  };
  for (const corner of ['nw', 'ne', 'se', 'sw']) {
    const handle = document.createElement('span');
    handle.className = 'corner ' + corner;
    handle.onpointerdown = (e) => {
      e.preventDefault();
      start(e, corner);
    };
    frame.append(handle);
  }
  shadow.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    const el = e.target.closest?.('text,image');
    if (!el || (!manager() && isLocked(el))) {
      choose(null);
      return;
    }
    choose(el);
    activeRun = e.target;
    start(e, null);
  });
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', cancel);
  stage.addEventListener('lostpointercapture', cancel);
  window.addEventListener('blur', cancel);
  shadow.addEventListener('click', (e) => {
    if (dragged) return;
    const el = e.target.closest?.('text,image');
    if (!el || (!manager() && isLocked(el))) return;
    choose(el);
    selectField(el, e.target, false);
    if (el.localName === 'image' && !isLocked(el) && e.detail === 2) replaceImage(el);
  });
  shadow.addEventListener('dblclick', (e) => {
    if (!dragged && selected && e.target.closest?.('text') === selected) beginText(e.target);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || editor || document.querySelector('dialog[open]')) return;
    if (gesture) {
      dragged = true;
      cancel();
    } else choose(null);
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!stage.contains(e.target) && !e.target.closest('.props,.toolbox')) choose(null);
    },
    true,
  );
  new ResizeObserver(() => position()).observe(artboard);
  return { choose, position, finishEdit, get selected(){ return selected; } };
}
