import { clip, paste } from './clipboard.js';
import { geometry, isLocked } from '../canvas-controls.js';
import { arrange, union, boundsFor, unitFor, visibleItems } from './geometry.js';
import { T } from '../card-language.js';

// A logical group keeps each layer in its original SVG parent, preserving clip paths
// and source paint order even when the children have different coordinate systems.
export function objectPanel(ctx, stage, { html, button, row, stack }) {
  const { controls, current } = ctx;
  const area = document.getElementById('layer-actions');
  const board = document.getElementById('artboard');
  const menu = html('div', 'object-menu');
  menu.hidden = true;
  document.body.append(menu);
  const blocked = (el) =>
    !el?.isConnected ||
    isLocked(el) ||
    unitFor(el).querySelector('[data-locked="true"]') ||
    el.closest('defs,symbol,mask,clipPath,[data-part="logo"]');
  const ready = () =>
    ctx.doc && !ctx.busy && !controls.moving && controls.items.length && !controls.items.some(blocked);
  function mutate(fn, redraw = false) {
    if (!ready()) return;
    ctx.snapshot();
    const next = fn();
    if (redraw) {
      ctx.inspector();
      controls.setItems(next || []);
    }
    ctx.updatePage();
  }
  function targets() {
    const items = controls.items;
    return items.map((el) => (items.length === 1 && controls.cropping ? el : unitFor(el)));
  }
  const parts = () => targets().map(geometry);
  function scaleFactors() {
    const rect = board.getBoundingClientRect();
    return [rect.width / current().width, rect.height / current().height];
  }
  function transform(fn) {
    if (!ready()) return;
    const list = parts();
    if (list.some((p) => !p)) return;
    const moves = fn(list.map((p) => p.box));
    if (
      !moves ||
      moves.some((m) => !Number.isFinite(m.a + m.b + m.c + m.d + m.e + m.f)) ||
      moves.every((m) => m.isIdentity)
    )
      return;
    mutate(() => {
      list.forEach((part, i) => part.element.setAttribute('transform', part.matrix(moves[i])));
    });
  }
  function shift(x, y) {
    const [sx, sy] = scaleFactors();
    transform((boxes) => boxes.map(() => new DOMMatrix().translate(x * sx, y * sy)));
  }
  function lineUp(axis, edge) {
    transform((boxes) =>
      arrange(boxes, board.getBoundingClientRect(), axis, edge).map((d) =>
        new DOMMatrix().translate(axis ? 0 : d, axis ? d : 0),
      ),
    );
  }
  function grouped() {
    const id = controls.selected?.dataset.link;
    return id && controls.items.every((el) => el.dataset.link === id);
  }
  function link() {
    const items = controls.items;
    if (items.length < 2) return;
    const id = grouped() ? null : crypto.randomUUID();
    mutate(() => {
      for (const el of items) {
        if (id) el.dataset.link = id;
        else delete el.dataset.link;
      }
      return items;
    }, true);
  }
  function copy() {
    const list = controls.items;
    const copies = [];
    const links = new Map();
    const linkCount = new Map();
    for (const { dataset } of list) linkCount.set(dataset.link, 1 + (linkCount.get(dataset.link) || 0));
    const [sx, sy] = scaleFactors();
    const original = list.map((el) => geometry(unitFor(el)));
    if (original.some((p) => !p)) return;
    mutate(() => {
      for (const { element, matrix } of original) {
        const clone = element.cloneNode(true);
        const ids = new Map();
        for (const part of [clone, ...clone.querySelectorAll('[id]')]) {
          if (!part.id) continue;
          const id = 'copy-' + crypto.randomUUID();
          ids.set(part.id, id);
          part.id = id;
        }
        for (const part of [clone, ...clone.querySelectorAll('*')]) {
          for (const name of ['clip-path', 'mask', 'fill', 'stroke']) {
            const ref = part.getAttribute(name)?.match(/^url\(#(.+)\)$/);
            if (ref && ids.has(ref[1])) part.setAttribute(name, 'url(#' + ids.get(ref[1]) + ')');
          }
        }
        const item = clone.dataset.part === 'frame' ? clone.querySelector('image') : clone;
        const id = item.dataset.link;
        if (id) {
          if (linkCount.get(id) < 2) delete item.dataset.link;
          else {
            if (!links.has(id)) links.set(id, crypto.randomUUID());
            item.dataset.link = links.get(id);
          }
        }
        clone.setAttribute('transform', matrix(new DOMMatrix().translate(24 * sx, 24 * sy)));
        // Keep each copy beside its source in the original SVG parent.
        element.after(clone);
        copies.push(item);
      }
      return copies;
    }, true);
  }
  function remove() {
    mutate(() => {
      for (const item of controls.items) unitFor(item).remove();
    }, true);
  }
  function step(dir) {
    const unit = unitFor(controls.selected);
    const siblings = [...unit.parentElement.children].filter((el) =>
      el.matches('text,image,[data-part="shape"],[data-part="frame"],[data-part="layout"]'),
    );
    const other = siblings[siblings.indexOf(unit) + dir];
    if (!other || blocked(other)) return null;
    return () =>
      mutate(() => {
        dir > 0 ? other.after(unit) : other.before(unit);
        return [controls.selected];
      }, true);
  }
  const pasteButton = document.getElementById('paste-layer');
  let data;
  function capture(cut) {
    if (!ready()) return;
    data = clip(controls.items, current().svg);
    if (!data) return;
    pasteButton.hidden = false;
    if (cut) remove();
    ctx.notice(
      cut ? '잘라냈습니다. 붙여넣을 카드를 선택하세요.' : '복사했습니다. 다른 카드에도 붙여넣을 수 있어요.',
    );
  }
  function insertClip() {
    if (!data || !ctx.doc || ctx.busy || controls.moving) return;
    controls.choose(null);
    ctx.snapshot();
    const next = paste(data, current().svg);
    ctx.inspector();
    ctx.updatePage();
    controls.setItems(next, null, false);
  }
  pasteButton.onclick = insertClip;
  stage.addEventListener('copyobjects', () => capture(false));
  stage.addEventListener('cutobjects', () => capture(true));
  stage.addEventListener('resetclipboard', () => {
    data = null;
    pasteButton.hidden = true;
  });
  function actions() {
    const multiple = controls.items.length > 1;
    return [
      ...(multiple
        ? [[grouped() ? '그룹 해제' : '그룹화', 'group', link, 'toggle-group']]
        : [
            ['앞으로 가져오기', 'up', step(1)],
            ['뒤로 보내기', 'down', step(-1)],
          ]),
      ['요소 복제', 'copy', copy, 'copy-layer'],
      ['요소 삭제', 'trash', remove, 'remove-layer'],
    ];
  }
  function draw() {
    menu.hidden = true;
    menu.replaceChildren();
    stack();
    area.replaceChildren();
    const el = controls.selected;
    if (!el || controls.items.some(blocked)) return;
    const count = controls.items.length;
    const multi = count > 1;
    const head = row(area, 'object-heading');
    if (!document.activeElement?.closest('.props-scroll')) area.closest('.props-scroll').scrollTop = 0;
    head.append(
      html(
        'strong',
        null,
        multi
          ? count + (document.documentElement.lang === 'en' ? ' selected' : '개 선택')
          : el.dataset.part === 'shape'
            ? el.dataset.name
            : el.localName === 'image'
              ? '사진'
              : '텍스트',
      ),
    );
    for (const [title, symbol, fn, id] of actions()) {
      const btn = button(title, fn, symbol, !multi || id !== 'toggle-group');
      if (id) btn.id = id;
      btn.disabled = !fn;
      head.append(btn);
    }
    if (!multi && unitFor(el) !== el) {
      const group = row(area);
      for (const [i, title] of ['사진 조정', '프레임 이동'].entries()) {
        const b = button(title, () => controls.setItems([el], null, !i));
        b.setAttribute('aria-pressed', controls.cropping === !i);
        group.append(b);
      }
      if (controls.cropping) {
        const crop = row(area);
        for (const [title, scale] of [
          ['축소', 0.9],
          ['확대', 1.1],
          ['원래대로', 0],
        ]) {
          crop.append(
            button(title, () =>
              mutate(() => {
                if (!scale) el.removeAttribute('transform');
                else {
                  const m = el.transform.baseVal.consolidate()?.matrix || new DOMMatrix();
                  const v = new DOMMatrix()
                    .translate(170, 170)
                    .scale(scale)
                    .translate(-170, -170)
                    .multiply(m);
                  el.setAttribute('transform', 'matrix(' + [v.a, v.b, v.c, v.d, v.e, v.f].join(' ') + ')');
                }
              }),
            ),
          );
        }
      }
    }
    if (!multi && el.dataset.part === 'shape') {
      const fill = html('input');
      fill.type = 'color';
      const paint = el.dataset.motif === 'outline' ? 'stroke' : 'fill';
      fill.value = el.getAttribute(paint);
      fill.onchange = () => mutate(() => {
        el.removeAttribute('data-ink');
        el.setAttribute(paint, fill.value);
      });
      const l = html('label', 'object-fill', '도형 색상');
      l.append(fill);
      area.append(l);
    }
    const align = row(area, 'align-tools');
    const labels = [
      '왼쪽 정렬',
      '가로 중앙 정렬',
      '오른쪽 정렬',
      '위쪽 정렬',
      '세로 중앙 정렬',
      '아래쪽 정렬',
    ];
    labels.forEach((label, i) =>
      align.append(button(label, () => lineUp(Math.floor(i / 3), i % 3), 'align' + i, true)),
    );
    if (count > 2) {
      const distribute = row(area);
      ['가로 간격 동일하게', '세로 간격 동일하게'].forEach((l, i) =>
        distribute.append(button(l, () => lineUp(i, 3))),
      );
    }
    const group = row(area, 'values');
    for (const [key, title] of [
      ['x', '가로 위치'],
      ['y', '세로 위치'],
      ['w', '너비'],
      ['h', '높이'],
      ['angle', '회전'],
      ['opacity', '불투명도'],
    ]) {
      const label = html('label', null, { x: 'X', y: 'Y', w: 'W', h: 'H', angle: '°', opacity: '%' }[key]);
      const input = html('input');
      input.type = 'number';
      input.step = 'any';
      input.dataset.coord = key;
      input.setAttribute('aria-label', T(title));
      label.title = T(title);
      if (key === 'opacity') {
        input.max = 100;
        input.min = 0;
      }
      input.onchange = () => {
        const value = input.valueAsNumber,
          last = Number(input.dataset.last);
        if (!Number.isFinite(value) || Math.abs(value) > 1e5) return sync();
        if (key === 'opacity') {
          mutate(() => {
            for (const t of targets()) t.setAttribute('opacity', Math.min(100, Math.max(0, value)) / 100);
          });
        } else if (key === 'angle' || key === 'w' || key === 'h') {
          transform((boxes) => {
            const b = union(boxes);
            const angle = key === 'angle';
            const ratio = angle ? 1 : value / last;
            if (ratio < 0.01 || ratio > 100) return;
            const x = angle ? b.left + b.width / 2 : b.left,
              y = angle ? b.top + b.height / 2 : b.top;
            return boxes.map(() =>
              new DOMMatrix()
                .translate(x, y)
                .rotate(angle ? value - last : 0)
                .scale(ratio)
                .translate(-x, -y),
            );
          });
        } else shift(key === 'x' ? value - last : 0, key === 'y' ? value - last : 0);
        sync();
      };
      label.append(input);
      group.append(label);
    }
    const hint = html(
      'p',
      'mini-hint',
      multi
        ? '선택 영역 기준 정렬 · 너비와 높이는 비율 유지'
        : '카드 기준 정렬 · Shift + 클릭으로 여러 개 선택',
    );
    area.append(hint);
    sync();
  }
  function sync() {
    if (!area.childElementCount || !controls.selected?.isConnected) return;
    const list = targets();
    const boxes = list.map(boundsFor);
    const b = union(boxes);
    const boardBox = board.getBoundingClientRect();
    const [sx, sy] = scaleFactors();
    const m = list[0].getScreenCTM();
    if (!m || !sx || !sy) return;
    const vals = {
      x: (b.left - boardBox.left) / sx,
      y: (b.top - boardBox.top) / sy,
      w: b.width / sx,
      h: b.height / sy,
      angle: (Math.atan2(m.b, m.a) * 180) / Math.PI,
      opacity: Number(list[0].getAttribute('opacity') ?? 1) * 100,
    };
    for (const input of area.querySelectorAll('input[data-coord]')) {
      const value = String(Math.round(vals[input.dataset.coord] * 10) / 10);
      input.value = input.dataset.last = value;
    }
  }
  stage.addEventListener('selectionchange', draw);
  stage.addEventListener('selectionposition', sync);
  stage.addEventListener('objectmenu', ({ detail }) => {
    if (!ready()) return;
    menu.replaceChildren();
    const clipboard = [
      ['복사', 'copy', () => capture(false)],
      ['잘라내기', 'cut', () => capture(true)],
      ['붙여넣기', 'paste', data && insertClip],
    ];
    for (const [title, symbol, fn] of [...clipboard, ...actions()]) {
      const b = button(
        title,
        () => {
          menu.hidden = true;
          fn();
        },
        symbol,
      );
      b.disabled = !fn;
      menu.append(b);
    }
    menu.hidden = false;
    menu.style.left = Math.max(4, Math.min(detail.x, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(4, Math.min(detail.y, innerHeight - menu.offsetHeight - 8)) + 'px';
  });
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!menu.contains(e.target)) menu.hidden = true;
    },
    true,
  );
  document.addEventListener('scroll', () => (menu.hidden = true), true);
  document.addEventListener('keydown', (e) => {
    if (
      !ctx.doc ||
      ctx.busy ||
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.target.closest('input,textarea,select,[contenteditable]') ||
      document.querySelector('dialog[open]')
    )
      return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key === 'v' && data) {
        e.preventDefault();
        insertClip();
        return;
      }
      if ((key === 'c' || key === 'x') && ready()) {
        e.preventDefault();
        capture(key === 'x');
        return;
      }
      if (key === 'a') {
        e.preventDefault();
        controls.setItems(visibleItems(current().svg).filter((el) => !blocked(el)));
        return;
      }
      if (!ready()) return;
      if (key === 'd') {
        e.preventDefault();
        copy();
      }
      if (key === 'g' && controls.items.length > 1) {
        e.preventDefault();
        if (!!e.shiftKey === !!grouped()) link();
      }
      return;
    }
    if (!ready()) return;
    if (key === 'delete' || key === 'backspace') {
      e.preventDefault();
      remove();
    }
    const n = e.shiftKey ? 10 : 1;
    const d = { arrowleft: [-n, 0], arrowright: [n, 0], arrowup: [0, -n], arrowdown: [0, n] }[key];
    if (d) {
      e.preventDefault();
      shift(...d);
    }
  });
}
