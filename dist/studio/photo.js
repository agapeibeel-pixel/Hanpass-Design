import { T } from '../card-language.js';
import { isLocked } from '../canvas-controls.js';

// Flood-fill from the sampled background, preserving disconnected foreground
// regions of the same color. Alpha is never increased.
export function removeConnected(data, w, h, seed, tolerance) {
  const queue = new Uint32Array(w * h),
    seen = new Uint8Array(w * h);
  const offset = 4 * seed;
  const [r, g, b] = data.subarray(offset, offset + 3);
  let head = 0,
    tail = 0;
  const visit = (i) => {
    if (seen[i]) return;
    seen[i] = 1;
    const p = i * 4;
    const delta = Math.max(Math.abs(data[p] - r), Math.abs(data[p + 1] - g), Math.abs(data[p + 2] - b));
    if (data[p + 3] && delta > tolerance + 8) return;
    data[p + 3] = Math.round(data[p + 3] * Math.max(0, (delta - tolerance) / 8));
    queue[tail++] = i;
  };
  visit(seed);
  while (head < tail) {
    const i = queue[head++],
      x = i % w;
    if (x) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i + w < w * h) visit(i + w);
  }
}
export async function editPhoto(el, { modal, action, snapshot, updatePage, inspector, controls, notice }) {
  const img = new Image();
  img.src = el.getAttribute('href');
  try {
    await img.decode();
  } catch {
    return notice('사진 읽기 실패');
  }
  if (!el.isConnected || isLocked(el)) return;
  const w = img.naturalWidth,
    h = img.naturalHeight;
  if (w * h > 24000000 || Math.max(w, h) > 8192)
    return notice('사진 편집은 2,400만 화소와 한 변 8192px까지 지원합니다.');
  const body = modal(
    '사진 편집',
    '<p class="dialog-note">사진 위에서 남길 영역을 드래그하세요. 단색 배경은 제거할 곳을 클릭하세요.</p><div class="photo-options"><button class="mini-btn">자르기</button><button class="mini-btn">배경 제거</button><button class="mini-btn">원래대로</button></div><div class="crop-area"><canvas></canvas><span hidden></span></div><label class="dialog-field" hidden>색상 허용 범위<input type="range" min="0" max="140" value="32"></label><p class="mini-hint" role="status"></p><p class="error"></p><div class="dialog-actions"></div>',
  );
  const [cut, remove, reset] = body.querySelectorAll('.photo-options button');
  const preview = body.querySelector('canvas'),
    frame = body.querySelector('.crop-area span'),
    slider = body.querySelector('input');
  const scale = Math.min(1, 820 / w, 720 / h);
  preview.width = Math.max(1, Math.round(w * scale));
  preview.height = Math.max(1, Math.round(h * scale));
  let mode = 'crop',
    start = null,
    crop,
    point;
  function draw(canvas, source) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    if (point) {
      const pixels = ctx.getImageData(0, 0, width, height);
      removeConnected(
        pixels.data,
        width,
        height,
        Math.floor(point[1] * height) * width + Math.floor(point[0] * width),
        +slider.value,
      );
      ctx.putImageData(pixels, 0, 0);
    }
  }
  const coords = (e) => {
    const r = preview.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map((x) =>
      Math.min(0.999999, Math.max(0, x)),
    );
  };
  function position() {
    const [x, y, x2, y2] = crop || [0, 0, 1, 1];
    frame.hidden = !crop;
    frame.style.inset = [y, 1 - x2, 1 - y2, x].map((n) => n * 100 + '%').join(' ');
    const left = Math.floor(x * w),
      top = Math.floor(y * h),
      width = Math.ceil(x2 * w) - left,
      height = Math.ceil(y2 * h) - top;
    body.querySelector('[role=status]').textContent = width + ' × ' + height + ' px';
    return { left, top, width, height };
  }
  function set(next) {
    mode = next;
    cut.setAttribute('aria-pressed', mode === 'crop');
    remove.setAttribute('aria-pressed', mode === 'erase');
    slider.parentElement.hidden = mode !== 'erase';
    start = null;
    draw(preview, img);
    position();
  }
  preview.onpointerdown = (e) => {
    if (mode === 'erase') {
      point = coords(e);
      draw(preview, img);
      return;
    }
    start = coords(e);
    preview.setPointerCapture(e.pointerId);
  };
  preview.onpointermove = (e) => {
    if (!start) return;
    const [x, y] = coords(e),
      [a, b] = start;
    if (Math.abs(x - a) < 0.015 || Math.abs(y - b) < 0.015) return;
    crop = [Math.min(x, a), Math.min(y, b), Math.max(x, a), Math.max(y, b)];
    position();
  };
  preview.onpointerup = preview.onpointercancel = () => {
    start = null;
  };
  slider.oninput = () => draw(preview, img);
  cut.onclick = () => set('crop');
  remove.onclick = () => set('erase');
  reset.onclick = () => {
    point = crop = null;
    set('crop');
  };
  set('crop');
  body.querySelector('.dialog-actions').append(
    action('적용', async () => {
      if (!point && !crop) throw Error(T('자르기 영역이나 제거할 배경을 선택해 주세요.'));
      const { left, top, width, height } = position();
      const full = document.createElement('canvas');
      full.width = w;
      full.height = h;
      draw(full, img);
      const out = document.createElement('canvas');
      out.width = width;
      out.height = height;
      out.getContext('2d').drawImage(full, left, top, width, height, 0, 0, width, height);
      const src = out.toDataURL('image/png');
      full.width = out.width = 1;
      if (!src.startsWith('data:image/png') || !el.isConnected || isLocked(el))
        throw Error(T('사진 읽기 실패'));
      snapshot();
      el.setAttribute('href', src);
      if (crop && !el.closest('[data-part="frame"],[clip-path],mask,pattern')) {
        const oldW = el.width.baseVal.value,
          oldH = el.height.baseVal.value;
        const fit = Math.min(oldW / width, oldH / height);
        el.setAttribute('x', el.x.baseVal.value + (oldW - width * fit) / 2);
        el.setAttribute('y', el.y.baseVal.value + (oldH - height * fit) / 2);
        el.setAttribute('width', width * fit);
        el.setAttribute('height', height * fit);
      }
      controls.choose(el);
      inspector();
      updatePage();
      document.getElementById('dialog').close();
    }),
  );
}
