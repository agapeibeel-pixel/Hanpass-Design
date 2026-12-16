import { union, anchors, snap, boundsFor, unitFor, editable, visibleItems } from './studio/geometry.js';
import { T } from './card-language.js';
import { icon } from './card-icons.js';

export function isLocked(element) {
  return !!element?.closest('[data-locked="true"]');
}

function matrixText(matrix) {
  return 'matrix(' + [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].join(',') + ')';
}

// Apply movements in screen coordinates, including the current zoom and Illustrator group transforms.
export function geometry(element) {
  const parent = element.parentElement.getScreenCTM();
  const local = element.getScreenCTM();
  const box = boundsFor(element);
  if (!parent || !local || !box.width || !box.height) return null;
  const inverse = DOMMatrix.fromMatrix(parent).inverse();
  if (!Number.isFinite(inverse.a)) return null;
  return { element, box, matrix: (movement) => matrixText(inverse.multiply(movement).multiply(local)) };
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
  refreshFields,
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

  let items = [],
    crop = true;
  const target = (el) => (items.length > 1 || !crop ? unitFor(el) : el);
  const outlines = document.createElement('div');
  outlines.className = 'multi-outlines';
  stage.prepend(outlines);
  function action(name, label, handler, compact = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = icon(name);
    if (!compact) button.append(T(label));
    button.title = T(label);
    button.setAttribute('aria-label', button.title);
    button.onclick = handler;
    bar.append(button);
  }

  function position(box) {
    if (!box) {
      const boxes = items.filter((el) => el.isConnected).map((el) => boundsFor(target(el)));
      box = union(boxes);
      outlines.replaceChildren();
      if (boxes.length > 1) {
        const origin = artboard.getBoundingClientRect();
        for (const b of boxes) {
          const line = document.createElement('span');
          Object.assign(line.style, {
            left: b.left - origin.left + 'px',
            top: b.top - origin.top + 'px',
            width: b.width + 'px',
            height: b.height + 'px',
          });
          outlines.append(line);
        }
      }
      stage.dispatchEvent(new Event('selectionposition'));
    }
    if (!box || !selected?.isConnected || (!box.width && !box.height)) {
      frame.hidden = true;
      return;
    }
    const bounds = artboard.getBoundingClientRect();
    frame.hidden = false;
    frame.classList.toggle(
      'stretchable',
      items.length === 1 &&
        selected.dataset.part === 'shape' &&
        !selected.dataset.motif &&
        !['ㅎ', 'ㅍ', 'ㅅ'].includes(selected.dataset.name) &&
        box.width > 44 &&
        box.height > 44,
    );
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

  function members(el) {
    if (!el?.dataset.link || isLocked(el)) return [el];
    return visibleItems(shadow.querySelector('svg')).filter(
      (other) => other.dataset.link === el.dataset.link && !isLocked(other),
    );
  }
  function choose(element, run = null) {
    if (element === selected && items.length <= 1) {
      if (run) activeRun = run;
      return;
    }
    setItems(element ? [element] : [], run);
  }
  function toggle(el, add = false) {
    const part = members(el);
    if (!add || isLocked(el)) return setItems(part);
    const existing = items.filter((e) => !isLocked(e));
    setItems(
      existing.includes(el)
        ? existing.filter((e) => !part.includes(e))
        : [...new Set([...existing, ...part])],
    );
  }
  function setItems(next, run = null, inner = true) {
    finishEdit();
    cancel();
    items = next;
    selected = items[0] || null;
    crop = inner;
    const element = selected;
    activeRun = run;
    frame.hidden = true;
    bar.replaceChildren();
    outlines.replaceChildren();
    stage.dispatchEvent(new Event('selectionchange'));
    if (!selected) return;
    if (items.length > 1) {
      frame.classList.remove('locked');
      rotate.title = T('끌어서 회전 · 클릭하면 15° 회전');
      rotate.setAttribute('aria-label', rotate.title);
      const grouped = items.every((el) => el.dataset.link && el.dataset.link === selected.dataset.link);
      action('group', grouped ? '그룹 해제' : '그룹화', () =>
        document.getElementById('toggle-group').click(),
      );
      action('copy', '복제', () => document.getElementById('copy-layer').click());
      quickActions();
      return position();
    }
    rotate.title = T('끌어서 회전 · 클릭하면 15° 회전');
    rotate.setAttribute('aria-label', rotate.title);
    const locked = isLocked(element);
    frame.classList.toggle('locked', locked);
    if (!locked) {
      if (element.localName === 'text')
        action('edit', '문구 편집', () => beginText(activeRun?.isConnected ? activeRun : element));
      else if (element.localName === 'image') action('image', '이미지 교체', () => replaceImage(element));
    }
    if (!locked) {
      if (element.localName === 'image' && unitFor(element) !== element)
        action('hand', crop ? '프레임 이동' : '사진 조정', () => setItems([element], null, !crop), true);
      if (element.localName === 'text') {
        const color = document.createElement('input');
        color.type = 'color';
        color.title = T('글자 색상');
        color.setAttribute('aria-label', color.title);
        const rgb = getComputedStyle(element.querySelector('tspan') || element).fill.match(/\d+/g);
        if (rgb?.length >= 3)
          color.value =
            '#' +
            rgb
              .slice(0, 3)
              .map((n) => Number(n).toString(16).padStart(2, '0'))
              .join('');
        color.onchange = () => {
          if (!element.isConnected || isLocked(element)) return;
          snapshot();
          element.removeAttribute('data-ink');
          for (const part of [element, ...element.querySelectorAll('tspan[fill]')])
            part.setAttribute('fill', color.value);
          updatePage();
          refreshFields();
        };
        bar.append(color);
      }
      quickActions();
    }
    if (manager()) action(locked ? 'unlock' : 'lock', locked ? '잠금 해제' : '잠금', () => lock(element));
    position();
  }

  function quickActions() {
    action('copy', '복사', () => stage.dispatchEvent(new Event('copyobjects')), true);
    action('cut', '잘라내기', () => stage.dispatchEvent(new Event('cutobjects')), true);
    action('trash', '삭제', () => document.getElementById('remove-layer')?.click(), true);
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
        if (step < 0) tip.append(index + 1 + ' / ' + runs.length);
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
    for (const item of gesture.parts) item.animation?.cancel();
    outlines.hidden = false;
    gesture = null;
    stage.classList.remove('snap-x', 'snap-y');
    frame.classList.remove('dragging');
    frame.style.transform = '';
    position();
  }

  function start(e, corner) {
    if (e.button !== 0 || !e.isPrimary || gesture || !selected || isLocked(selected)) return;
    const parts = items.map((el) => geometry(target(el)));
    if (parts.some((p) => !p)) return;
    const box = union(parts.map((p) => p.box));
    const board = artboard.getBoundingClientRect();
    const chosen = new Set(items);
    const other = visibleItems(shadow.querySelector('svg'))
      .filter((el) => !chosen.has(el))
      .map((el) => boundsFor(unitFor(el)));
    const guides = [0, 1].map((axis) => [...anchors(board, axis), ...other.flatMap((b) => anchors(b, axis))]);
    dragged = false;
    gesture = { parts, box, guides, corner, x: e.clientX, y: e.clientY, id: e.pointerId };
    e.target.setPointerCapture(e.pointerId);
  }

  function move(e) {
    if (!gesture || e.pointerId !== gesture.id) return;
    const { corner, box, x, y } = gesture;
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
      const clamp = (n) => Math.max(0.06, Math.min(8, n));
      const scale = clamp(1 + (vx * dx + vy * dy) / (vx * vx + vy * vy));
      const free = corner.length === 1;
      const sx = free ? (corner === 'e' || corner === 'w' ? clamp(1 + dx / vx) : 1) : scale;
      const sy = free ? (corner === 'n' || corner === 's' ? clamp(1 + dy / vy) : 1) : scale;
      movement = movement.translate(ax, ay).scale(sx, sy).translate(-ax, -ay);
    } else {
      const margin = Math.min(18, box.width / 2, box.height / 2);
      dx = Math.max(board.left - box.right + margin, Math.min(board.right - box.left - margin, dx));
      dy = Math.max(board.top - box.bottom + margin, Math.min(board.bottom - box.top - margin, dy));
      const offset = [dx, dy].map((d, i) => {
        const { offset, guide } = snap(box, i, d, e.altKey ? [] : gesture.guides[i]);
        const axis = i ? 'y' : 'x';
        stage.classList.toggle('snap-' + axis, guide !== null);
        if (guide !== null)
          stage.style.setProperty('--guide-' + axis, guide - (i ? board.top : board.left) + 'px');
        return offset;
      });
      movement = movement.translate(...offset);
    }
    dragged = true;
    gesture.transform = movement;
    outlines.hidden = true;
    for (const item of gesture.parts) {
      const transform = item.matrix(movement);
      // Preview without touching the artwork being saved.
      if (item.animation) item.animation.effect.setKeyframes([{ transform }, { transform }]);
      else
        item.animation = item.element.animate([{ transform }, { transform }], { duration: 1, fill: 'both' });
    }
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
    const { transform, parts } = gesture;
    cancel();
    if (!transform) return;
    snapshot();
    for (const part of parts) part.element.setAttribute('transform', part.matrix(transform));
    if (items.length === 1) selectField(selected, selected, false);
    updatePage();
  }

  rotate.onpointerdown = (e) => {
    e.preventDefault();
    start(e, 'rotation');
  };
  rotate.onclick = (e) => {
    if (!selected || isLocked(selected) || (e.detail && dragged)) return;
    const parts = items.map((el) => geometry(target(el)));
    if (parts.some((p) => !p)) return;
    const box = union(parts.map((p) => p.box));
    const cx = box.left + box.width / 2,
      cy = box.top + box.height / 2;
    const turn = new DOMMatrix().translate(cx, cy).rotate(15).translate(-cx, -cy);
    snapshot();
    for (const part of parts) part.element.setAttribute('transform', part.matrix(turn));
    updatePage();
  };
  for (const corner of ['nw', 'ne', 'se', 'sw', 'n', 's', 'w', 'e']) {
    const handle = document.createElement('span');
    handle.className = 'corner ' + corner;
    handle.onpointerdown = (e) => {
      e.preventDefault();
      start(e, corner);
    };
    frame.append(handle);
  }
  const marquee = document.createElement('div');
  marquee.className = 'selection-marquee';
  marquee.hidden = true;
  stage.append(marquee);
  let origin = null;
  function clearRange() {
    origin = null;
    marquee.hidden = true;
  }
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== origin?.id) return;
    const board = artboard.getBoundingClientRect();
    const w = e.clientX - origin.x,
      h = e.clientY - origin.y;
    if (Math.hypot(w, h) < 4) return;
    marquee.hidden = false;
    Object.assign(marquee.style, {
      left: Math.min(e.clientX, origin.x) - board.left + 'px',
      top: Math.min(e.clientY, origin.y) - board.top + 'px',
      width: Math.abs(w) + 'px',
      height: Math.abs(h) + 'px',
    });
  });
  stage.addEventListener('pointerup', (e) => {
    if (e.pointerId !== origin?.id) return;
    if (!marquee.hidden) {
      const range = marquee.getBoundingClientRect();
      const matches = visibleItems(shadow.querySelector('svg')).filter((el) => {
        const b = boundsFor(unitFor(el));
        return (
          !isLocked(el) &&
          b.top < range.bottom &&
          b.bottom > range.top &&
          b.right > range.left &&
          b.left < range.right
        );
      });
      const links = new Set(matches.map((el) => el.dataset.link).filter(Boolean));
      const group = visibleItems(shadow.querySelector('svg')).filter(
        (el) => !isLocked(el) && links.has(el.dataset.link),
      );
      setItems([...new Set([...items, ...matches, ...group])], null, false);
    }
    clearRange();
  });
  for (const event of ['pointercancel', 'lostpointercapture']) stage.addEventListener(event, clearRange);
  window.addEventListener('blur', clearRange);
  shadow.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    const el = e.target.closest?.(editable);
    if (!el || (!manager() && isLocked(el))) {
      if (!e.shiftKey || isLocked(selected)) choose(null);
      if (!el && e.pointerType === 'mouse') {
        origin = { x: e.clientX, y: e.clientY, id: e.pointerId };
        artboard.setPointerCapture(e.pointerId);
      }
      return;
    }
    if (e.shiftKey) {
      toggle(el, true);
      return;
    }
    if (!items.includes(el) || (items.length === 1 && el.dataset.link && members(el).length > 1)) toggle(el);
    activeRun = e.target;
    start(e, null);
  });
  shadow.addEventListener('contextmenu', (e) => {
    const el = e.target.closest?.(editable);
    if (!el || isLocked(el)) return;
    e.preventDefault();
    if (!items.includes(el)) toggle(el);
    stage.dispatchEvent(new CustomEvent('objectmenu', { detail: { x: e.clientX, y: e.clientY } }));
  });
  stage.addEventListener('pointermove', move);
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', cancel);
  stage.addEventListener('lostpointercapture', cancel);
  window.addEventListener('blur', cancel);
  shadow.addEventListener('click', (e) => {
    if (dragged || e.shiftKey) return;
    const el = e.target.closest?.(editable);
    if (!el || (!manager() && isLocked(el))) return;
    if (items.length > 1 && e.detail !== 2) return;
    if (items.length > 1) choose(el);
    if (el.dataset.part !== 'shape') selectField(el, e.target, false);
    if (el.localName === 'image' && !isLocked(el) && e.detail === 2) replaceImage(el);
  });
  shadow.addEventListener('dblclick', (e) => {
    if (!dragged && selected && e.target.closest?.('text') === selected) beginText(e.target);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || editor || document.querySelector('dialog[open]')) return;
    clearRange();
    if (gesture) {
      dragged = true;
      cancel();
    } else choose(null);
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!stage.contains(e.target) && !e.target.closest('.props,.toolbox,.object-menu')) choose(null);
    },
    true,
  );
  new ResizeObserver(() => position()).observe(artboard);
  return {
    choose,
    toggle,
    setItems,
    position,
    finishEdit,
    get items() {
      return [...items];
    },
    get cropping() {
      return crop;
    },
    get moving() {
      return !!gesture;
    },
    get selected() {
      return selected;
    },
  };
}
