// Zoom around the cursor. The board can be smaller than the viewport on one axis.
export function navigation({ box, board, setZoom, zoom, controls, active }) {
  const hand = document.getElementById('pan-board');
  let enabled = false,
    space = false,
    drag;
  function cursor() {
    box.classList.toggle('can-pan', enabled || space);
    box.classList.toggle('panning', !!drag);
    hand.setAttribute('aria-pressed', String(enabled));
  }
  const typing = (e) =>
    e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open]');
  function change(multiplier, clientX, clientY) {
    if (controls.moving || !active()) return;
    const viewport = box.getBoundingClientRect(),
      before = board.getBoundingClientRect();
    const x = clientX ?? viewport.left + viewport.width / 2,
      y = clientY ?? viewport.top + viewport.height / 2;
    const fx = (x - before.left) / before.width,
      fy = (y - before.top) / before.height;
    setZoom(Math.max(0.5, Math.min(3, zoom() * multiplier)));
    const after = board.getBoundingClientRect();
    box.scrollLeft += after.left + fx * after.width - x;
    box.scrollTop += after.top + fy * after.height - y;
  }
  box.addEventListener(
    'wheel',
    (e) => {
      if (!active() || typing(e) || e.shiftKey || Math.abs(e.deltaY) < Math.abs(e.deltaX) || !e.deltaY)
        return;
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.clientHeight : 1);
      change(Math.exp(-Math.max(-160, Math.min(160, dy)) * 0.002), e.clientX, e.clientY);
    },
    { passive: false },
  );
  hand.onclick = () => {
    enabled = !enabled;
    cursor();
  };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !active() || typing(e) || e.isComposing) return;
    if (e.key === 'Escape') {
      reset();
      return;
    }
    if (
      e.code === 'Space' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.matches('button:focus-visible')
    ) {
      e.preventDefault();
      space = true;
      cursor();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      space = false;
      cursor();
    }
  });
  box.addEventListener(
    'pointerdown',
    (e) => {
      if (!active() || typing(e) || controls.moving || !e.isPrimary) return;
      if (e.button !== 1 && !(e.button === 0 && (enabled || space))) return;
      e.preventDefault();
      e.stopPropagation();
      drag = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop, id: e.pointerId };
      box.setPointerCapture(e.pointerId);
      cursor();
    },
    true,
  );
  box.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) {
      box.scrollLeft = drag.left + drag.x - e.clientX;
      box.scrollTop = drag.top + drag.y - e.clientY;
    }
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    box.addEventListener(name, (e) => {
      if (drag?.id === e.pointerId) {
        drag = null;
        cursor();
      }
    });
  function reset() {
    if (drag && box.hasPointerCapture(drag.id)) box.releasePointerCapture(drag.id);
    space = enabled = false;
    drag = null;
    cursor();
  }
  window.addEventListener('blur', reset);
  return { reset, change };
}
