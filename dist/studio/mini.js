import { library } from './library.js';
import { compose } from './creative.js';
import { automation } from './automation.js';
import { showAudit } from './audit.js';
import { checkTools } from './checks.js';
import { objectPanel } from './objects.js';
import { visibleItems } from './geometry.js';
import {
  resized,
  isImportedArtwork,
  artwork,
  addMotif,
  brandGrid,
  frame,
  label,
  layout,
  loadBrand,
  masks,
  motifChoices,
  node,
  paintBase,
  palette,
  placeBrand,
  placeLine,
  presets,
  safeArea,
} from './artwork.js';
import { T } from '../card-language.js';
import { icon } from '../card-icons.js';
import { isLocked } from '../canvas-controls.js';
import { serialize } from '../card-svg.js';

const $ = (id) => document.getElementById(id);
function html(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = T(text);
  return el;
}
function button(label, action, symbol, compact = false) {
  const el = html('button', 'mini-btn');
  if (symbol) el.innerHTML = icon(symbol);
  el.title = T(label);
  el.setAttribute('aria-label', el.title);
  if (!compact) el.append(el.title);
  el.onclick = action;
  return el;
}
function row(host, cls = '') {
  const group = html('div', 'mini-row ' + cls);
  host.append(group);
  return group;
}
let originals;
async function resources() {
  if (!originals)
    originals = Promise.all(
      ['seoul', 'team', 'design'].map(async (name) => {
        const res = await fetch('/intro/' + name + '.webp');
        if (!res.ok) throw Error(T('사진을 불러오지 못했습니다.'));
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          res.blob().then((blob) => reader.readAsDataURL(blob), reject);
        });
      }),
    ).catch((e) => {
      originals = null;
      throw e;
    });
  const [photos] = await Promise.all([originals, loadBrand()]);
  return photos;
}
export async function starter() {
  return artwork(0, 1350, await resources());
}
const sizes = [1080, 1350, 1920];
const sizeNames = ['1:1', '4:5', '9:16'];
export function rearrange(items, from, to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || !items[from] || !items[to] || from === to)
    return null;
  const result = items.slice();
  result.splice(to, 0, ...result.splice(from, 1));
  return result;
}
export function miniStudio(ctx) {
  const { controls, current, notice } = ctx;
  const host = $('tool-content'),
    stage = $('artboard').parentElement;
  const inset = html('div', 'safe-area');
  inset.hidden = true;
  stage.append(inset);
  let category = 0;
  let motifStyle = 0;
  let mode = 'cards',
    size = 1350,
    renderId = 0;
  const previews = new Map();

  const heading = (s) => host.append(html('h3', null, s));
  const hint = (s) => host.append(html('p', 'mini-hint', s));
  function choices(words, index, change, cls = '') {
    const group = row(host, cls);
    words.forEach((word, i) => {
      const el = button(word, () => change(i));
      el.setAttribute('aria-pressed', i === index);
      group.append(el);
    });
    return group;
  }
  function reset() {
    stage.dispatchEvent(new Event('resetclipboard'));
    renderId++;
    previews.forEach((url) => URL.revokeObjectURL(url));
    previews.clear();
    host.replaceChildren();
    category = 0;
    motifStyle = 0;
    mode = 'cards';
    size = 1350;
    $('layer-actions').replaceChildren();
    $('stack-list').replaceChildren();
  }
  function canChangePages() {
    if (ctx.busy || !ctx.doc) return false;
    if (ctx.doc.pages.some((p) => !p.svg)) {
      notice('모든 카드를 불러온 후 다시 시도해 주세요.');
      return false;
    }
    return true;
  }
  function insert(page) {
    if (!canChangePages()) return;
    const next = ctx.doc.pages.slice();
    if (next.length >= 100) return notice('한 카드뉴스에는 최대 100장의 아트보드를 넣을 수 있습니다.');
    next.splice(ctx.index + 1, 0, page);
    ctx.restructure(next, page);
  }
  function movePage(from, to) {
    if (!canChangePages()) return;
    const next = rearrange(ctx.doc.pages, from, to);
    if (next) ctx.restructure(next, next[to]);
  }
  function pages() {
    const p = current(),
      index = ctx.index,
      all = ctx.doc.pages;
    const action = (name, symbol, fn, disabled = false) => {
      const btn = button(name, fn, symbol, true);
      btn.disabled = disabled;
      return btn;
    };
    $('page-actions').replaceChildren(
      action('빈 카드 추가', 'plus', () => insert(artwork(-1, size))),
      action('카드 복제', 'copy', () =>
        insert({
          ...p,
          svg: p.svg.cloneNode(true),
          url: null,
          name: p.name.slice(0, 108) + ' · ' + T('복사본'),
        }),
      ),
      action('카드 앞으로', 'left', () => movePage(index, index - 1), !index),
      action('카드 뒤로', 'right', () => movePage(index, index + 1), index === all.length - 1),
      action(
        '카드 삭제',
        'trash',
        () => {
          if (!canChangePages() || all.length < 2) return;
          const next = all.filter((el) => el !== p);
          ctx.restructure(next, next[Math.min(index, next.length - 1)]);
        },
        all.length < 2,
      ),
    );
  }
  function focus(el) {
    controls.choose(el);
    ctx.selectField(el, el, false);
  }
  function edit(op, refresh = false) {
    if (ctx.busy || !ctx.doc) return;
    controls.choose(null);
    ctx.snapshot();
    const selected = op(current().svg);
    ctx.inspector();
    ctx.updatePage();
    if (selected?.isConnected) focus(selected);
    if (refresh) tools();
  }
  function reference() {
    const box = $('proof-view');
    box.replaceChildren();
    const list = html('div', 'source-examples');
    ['services', 'transfer', 'everyday'].forEach((key, i) => {
      const photo = html('img');
      photo.alt = T(presets[i][0]);
      photo.src = '/studio/planner/' + key + '.jpeg';
      list.append(photo);
    });
    box.append(list);
    $('proof-nav').replaceChildren(
      html('span', null, '베트남 SNS 디자인 사례'),
      button('닫기', () => $('proof').close(), 'close'),
    );
    $('proof').showModal();
  }
  function showPreview(index) {
    const all = ctx.doc.pages;
    const view = $('proof-view');
    const artwork = all[index].svg.cloneNode(true);
    const root = html('div', 'proof-art').attachShadow({ mode: 'open' });
    const style = html('style');
    style.textContent = 'svg{width:100%;height:100%;display:block}';
    root.append(style, artwork);
    view.replaceChildren(root.host);
    const prev = button('이전 카드', () => showPreview(index - 1), 'left', true);
    const next = button('다음 카드', () => showPreview(index + 1), 'right', true);
    prev.disabled = index === 0;
    next.disabled = index === all.length - 1;
    $('proof-nav').replaceChildren(
      prev,
      html('b', null, index + 1 + ' / ' + all.length),
      next,
      button('닫기', () => $('proof').close(), 'close'),
    );
    $('proof').onkeydown = (e) => {
      if (e.key === 'ArrowLeft') prev.click();
      if (e.key === 'ArrowRight') next.click();
    };
    if (!$('proof').open) $('proof').showModal();
  }
  $('proof').onclose = () => {
    $('proof-view').replaceChildren();
    $('proof').onkeydown = null;
  };
  $('preview').onclick = () => {
    if (canChangePages()) showPreview(ctx.index);
  };
  $('safe').onclick = () => {
    inset.hidden = !inset.hidden;
    $('safe').setAttribute('aria-pressed', String(!inset.hidden));
  };
  function sizeChooser() {
    heading('캔버스 크기');
    const p = current();
    const index = p.width === 1080 ? sizes.indexOf(p.height) : -1;
    const custom = isImportedArtwork(p.svg);
    const mode = p.svg.dataset.sizing || (p.svg.dataset.bounds ? 'contain' : 'auto');
    async function apply(i, method) {
      if (!canChangePages() || current() !== p || (index === i && (!custom || mode === method))) return;
      try {
        if (p.svg.querySelector('[data-part="logo"]')) await loadBrand();
        if (!ctx.doc || current() !== p) return;
        const next = resized(p, sizes[i], method);
        ctx.restructure(
          ctx.doc.pages.map((page) => (page === p ? next : page)),
          next,
        );
      } catch (e) {
        notice(e.message);
      }
    }
    const list = choices(sizeNames, index, (i) => apply(i, p.svg.dataset.sizing || 'auto'));
    [...list.children].forEach((el, i) => {
      el.title = '1080 × ' + sizes[i] + ' px';
    });
    if (custom && index !== -1 && p.svg.dataset.bounds) {
      choices(['자동 배치', '여백 맞춤'], mode === 'auto' ? 0 : 1, (i) =>
        apply(index, i ? 'contain' : 'auto'),
      );
    }
    hint(
      index === -1
        ? current().width + ' × ' + current().height + ' px'
        : ['Facebook · 1080 × 1080 px', 'Instagram · 1080 × 1350 px', 'Story · 1080 × 1920 px'][index],
    );
  }
  const openComposer = () => compose(ctx, { html, button, resources, size, canChangePages });
  async function cards(id) {
    const planner = button('기획 문구로 시작', openComposer, 'spark');
    planner.classList.add('brief-open');
    host.append(planner);
    sizeChooser();
    heading('한패스 템플릿');
    const selector = html('select', 'template-category');
    selector.setAttribute('aria-label', T('템플릿 분류'));
    ['추천', '해외 송금', '카드와 월렛', '캠페인', '생활과 안전'].forEach((word, i) =>
      selector.add(new Option(T(word) + ' · 6', i)),
    );
    selector.value = category;
    selector.onchange = () => {
      category = Number(selector.value);
      tools();
    };
    host.append(selector);
    hint('선택한 시안을 다음 카드로 추가합니다.');
    const grid = html('div', 'presets');
    host.append(grid);
    const more = row(host);
    more.append(
      button('빈 카드 추가', () => insert(artwork(-1, size)), 'plus'),
      button('원본 사례', reference, 'book'),
    );
    const photos = await resources();
    if (id !== renderId) return;
    // Keep only the six visible previews in memory.
    for (const [key, url] of previews) {
      if (!key.startsWith(size + '-') || Math.floor(Number(key.split('-')[1]) / 6) !== category) {
        URL.revokeObjectURL(url);
        previews.delete(key);
      }
    }
    presets.forEach(([name], i) => {
      if (Math.floor(i / 6) !== category) return;
      const el = button(name, () => insert(artwork(i, size, photos)));
      const img = html('img');
      img.alt = '';
      img.loading = 'lazy';
      const key = size + '-' + i;
      if (!previews.has(key)) {
        const svg = artwork(i, size, photos).svg;
        previews.set(key, URL.createObjectURL(new Blob([serialize(svg)], { type: 'image/svg+xml' })));
      }
      img.src = previews.get(key);
      el.prepend(img);
      grid.append(el);
    });
  }
  function motifTools() {
    heading('ㅎㅍㅅ 모티브');
    const styles = ['outline', 'solid', 'small'];
    const tabs = choices(['배경 윤곽선', '배경 채움', '작은 요소'], motifStyle, (i) => {
      motifStyle = i;
      draw();
    });
    const group = row(host, 'motif-options');
    const helper = html('p', 'mini-hint');
    host.append(helper);
    function draw() {
      const style = styles[motifStyle];
      [...tabs.children].forEach((el, i) => el.setAttribute('aria-pressed', i === motifStyle));
      group.replaceChildren();
      motifChoices(style).forEach(({ name, d, width }, i) => {
        const btn = button(name, () => edit((svg) => addMotif(svg, i, style)));
        const pic = node('svg', { viewBox: `-30 -30 ${width + 60} 400`, 'aria-hidden': true });
        pic.append(node('path', {
          d,
          ...(style === 'outline'
            ? { fill: 'none', stroke: 'currentColor', 'stroke-width': 24 }
            : { fill: 'currentColor', opacity: style === 'solid' ? 0.45 : 1 }),
        }));
        btn.prepend(pic);
        group.append(btn);
      });
      helper.textContent = T(style === 'small'
        ? '모양을 누르면 작은 도형이 추가됩니다. 끌어서 원하는 곳에 놓으세요.'
        : '모양을 누르면 사진 뒤에 추가됩니다. 레이어에서 선택해 위치와 색상을 바꿀 수 있어요.');
    }
    draw();
  }
  async function design(id) {
    const svg = current().svg;
    const part = (name) => svg.querySelector(':scope > [data-part="' + name + '"]');
    heading('배경색');
    const group = row(host, 'swatches');
    for (const color of palette) {
      const el = button(color, () => edit((svg) => paintBase(svg, color), true), null, true);
      el.style.background = color;
      el.setAttribute('aria-pressed', color === part('base')?.getAttribute('fill'));
      group.append(el);
    }
    const custom = html('input');
    custom.type = 'color';
    custom.title = T('배경색');
    custom.value = part('base')?.getAttribute('fill') || '#ffffff';
    custom.onchange = () => edit((svg) => paintBase(svg, custom.value), true);
    group.append(custom);
    if (!part('base')) hint('원본의 불투명한 배경은 새 배경색을 가릴 수 있어요.');
    const photos = await resources();
    if (id !== renderId) return;
    heading('브랜드');
    const logo = Number(part('logo')?.dataset.variant || 0),
      pos = Number(part('logo')?.dataset.position ?? 2);
    choices(['없음', '로고', '심볼'], logo, (i) => edit((svg) => placeBrand(svg, i, pos), true));
    if (logo) {
      choices(
        brandGrid.map(([, name]) => name),
        brandGrid.findIndex(([id]) => id === pos),
        (i) => edit((svg) => placeBrand(svg, logo, brandGrid[i][0]), true),
        'anchors',
      );
    }
    motifTools();
    heading('ㅎㅍㅅ 사진 레이아웃');
    const layoutGroup = part('layout'),
      variant = Number(layoutGroup?.dataset.variant || 0);
    const solid = !!layoutGroup?.querySelector('image[display="none"]');
    function apply(next, flat) {
      if (layoutGroup?.querySelector('[data-locked="true"]')) return notice('관리자가 이미지를 잠갔습니다.');
      edit((svg) => layout(svg, next, photos, flat), true);
    }
    const modes = choices(
      ['없음', 'ㅎ', 'ㅍ', 'ㅅ', '조합', '두 컷', '대각선 두 컷'],
      variant,
      (i) => apply(i, solid),
      'shapes',
    );
    [...modes.children].forEach((btn, i) => {
      if (!i) return;
      const pic = node('svg', { viewBox: '0 0 340 340', fill: 'currentColor', 'aria-hidden': true });
      if (i === 6) {
        pic.append(
          node('path', { d: masks[0], transform: 'scale(0.55)' }),
          node('path', { d: masks[2], transform: 'translate(153 153) scale(0.55)' }),
        );
        btn.prepend(pic);
        return;
      }
      const parts = i < 4 ? [i - 1] : i === 5 ? [0, 1] : [0, 1, 2];
      parts.forEach((j, n) =>
        pic.append(
          node('path', {
            d: masks[j],
            transform:
              'translate(' +
              (n * 340) / parts.length +
              ' ' +
              (170 - 170 / parts.length) +
              ') scale(' +
              1 / parts.length +
              ')',
          }),
        ),
      );
      btn.prepend(pic);
    });
    if (variant) choices(['사진 채우기', '단색 그래픽'], +solid, (i) => apply(variant, !!i));
    heading('라인 디자인');
    choices(['없음', '원형', '점선', '노선'], Number(part('line')?.dataset.variant || 0), (i) =>
      edit((svg) => placeLine(svg, i), true),
    );
  }
  async function addPhoto(file, target = null, mask = -1, name = null) {
    const p = current();
    try {
      if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error(T('JPG, PNG 또는 WebP 파일을 선택해 주세요.'));
      const src = await ctx.dataURL(file),
        photo = new Image();
      photo.src = src;
      await photo.decode();
      if (!ctx.doc || p !== current() || (target && (!target.isConnected || isLocked(target)))) return;
      edit((svg) => {
        if (target) {
          target.setAttribute('href', src);
          target.removeAttribute('data-missing-image');
          return target;
        }
        const { x, y, width: w, height: h } = svg.viewBox.baseVal;
        let el;
        if (mask >= 0) {
          const d = Math.min(w, h) * 0.48;
          el = frame(mask, x + (w - d) / 2, y + (h - d) / 2, d, src);
        } else {
          const factor = Math.min((w * 0.56) / photo.naturalWidth, (h * 0.56) / photo.naturalHeight),
            width = photo.naturalWidth * factor,
            height = photo.naturalHeight * factor;
          el = node('image', {
            href: src,
            x: x + (w - width) / 2,
            y: y + (h - height) / 2,
            width,
            height,
            'data-name': name || T('사진'),
          });
        }
        svg.append(el);
        return el.localName === 'image' ? el : el.querySelector('image');
      });
    } catch (e) {
      notice(e.message);
    }
  }
  function insertPanel() {
    heading('텍스트');
    for (const [title, k] of [
      ['제목 추가', 0.075],
      ['부제목 추가', 0.05],
      ['본문 추가', 0.034],
    ]) {
      const btn = button(
        title,
        () =>
          edit((svg) => {
            const { x, y, width: w, height: h } = svg.viewBox.baseVal;
            const text = label(x + w * 0.12, y + h * 0.48, title, w * k, [T(title)], '#030c25');
            text.dataset.ink = '#030c25';
            const fill = svg.querySelector(':scope > [data-part="base"]')?.getAttribute('fill');
            if (palette.slice(0, 4).includes(fill)) text.setAttribute('fill', '#ffffff');
            svg.append(text);
            return text;
          }),
        'type',
      );
      btn.style.fontSize = Math.max(14, k * 270) + 'px';
      row(host).append(btn);
    }
    heading('도형');
    const shapesBar = row(host, 'shape-buttons');
    for (const [i, title] of ['사각형', '원', '삼각형', '말풍선'].entries()) {
      shapesBar.append(
        button(
          title,
          () =>
            edit((svg) => {
              const { x, y, width: w, height: h } = svg.viewBox.baseVal;
              const d = w * 0.24;
              const specs = [
                ['rect', { width: 200, height: 140, rx: 14 }],
                ['ellipse', { cx: 100, cy: 100, rx: 100, ry: 100 }],
                ['path', { d: 'M100 0 200 174H0Z' }],
                [
                  'path',
                  {
                    d: 'M18 0H182Q200 0 200 18V118Q200 136 182 136H75L35 170V136H18Q0 136 0 118V18Q0 0 18 0Z',
                  },
                ],
              ];
              const [tag, attr] = specs[i];
              const fill = svg.querySelector('[data-part="base"]')?.getAttribute('fill');
              const el = node(tag, {
                ...attr,
                'data-part': 'shape',
                'data-name': T(title),
                fill: palette.slice(0, 4).includes(fill) ? '#ffffff' : '#114cd1',
                transform:
                  'translate(' + (x + (w - d) / 2) + ' ' + (y + (h - d) / 2) + ') scale(' + d / 200 + ')',
              });
              svg.append(el);
              return el;
            }),
          'shape' + i,
          true,
        ),
      );
    }
    heading('이미지');
    const picker = html('input');
    picker.type = 'file';
    picker.hidden = true;
    picker.accept = 'image/png,image/jpeg,image/webp';
    let mask = -1;
    picker.onchange = () => {
      if (picker.files[0]) addPhoto(picker.files[0], null, mask);
      picker.value = '';
    };
    host.append(picker);
    const upload = button(
      '사진 추가',
      () => {
        mask = -1;
        picker.click();
      },
      'upload',
    );
    upload.classList.add('upload-photo');
    row(host).append(upload);
    hint('사진을 캔버스에 놓거나 기존 사진 위에 놓아 교체하세요.');
    heading('모양에 사진 넣기');
    const shapes = row(host);
    masks.forEach((d, i) => {
      const btn = button('ㅎㅍㅅ'[i], () => {
        mask = i;
        picker.click();
      });
      const pic = node('svg', { viewBox: '0 0 340 340', fill: 'currentColor' });
      pic.append(node('path', { d }));
      btn.prepend(pic);
      shapes.append(btn);
    });
    hint('사진을 끌어서 모양 안에서 위치를 조절할 수 있어요.');
  }
  const assets = library(ctx, host, { html, button, row, heading, edit, addPhoto });
  let recompute;
  function changed() {
    stack();
    if (mode !== 'auto') return;
    for (const el of host.querySelectorAll('.presets button')) el.disabled = true;
    clearTimeout(recompute);
    const id = renderId;
    recompute = setTimeout(() => {
      if (id === renderId && ctx.doc) tools();
    }, 350);
  }
  function tools() {
    const offset = host.scrollTop;
    const id = ++renderId;

    host.replaceChildren();
    for (const el of document.querySelectorAll('[data-tool]'))
      el.setAttribute('aria-pressed', el.dataset.tool === mode);
    Promise.resolve(
      mode === 'cards'
        ? cards(id)
        : mode === 'assets'
          ? assets()
          : mode === 'design'
            ? design(id)
            : mode === 'auto'
              ? automation(ctx, host, {
                  html,
                  button,
                  row,
                  heading,
                  hint,
                  resources,
                  insert,
                  size,
                  canChangePages,
                  openComposer,
                })
              : mode === 'checks'
                ? checkTools(ctx, host, { html, button, row, heading, hint })
                : insertPanel(),
    )
      .then(() => {
        if (id === renderId) host.scrollTop = offset;
      })
      .catch((e) => {
        if (id === renderId) notice(e.message);
      });
  }
  for (const el of document.querySelectorAll('[data-tool]'))
    el.onclick = () => {
      mode = el.dataset.tool;
      host.scrollTop = 0;
      tools();
    };
  const drop = $('canvas-space');
  drop.ondragover = (e) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      drop.classList.add('drag-photo');
    }
  };
  drop.ondragleave = () => drop.classList.remove('drag-photo');
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('drag-photo');
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const target = e.composedPath().find((el) => el.localName === 'image');
    if (isLocked(target)) return notice('관리자가 이미지를 잠갔습니다.');
    addPhoto(file, target);
  };
  $('audit-count').onclick = () => {
    mode = 'auto';
    tools();
    host.querySelector('.audit-list')?.scrollIntoView({ block: 'nearest' });
  };
  function stack() {
    if (ctx.doc) showAudit(ctx, host);
    const list = $('stack-list');
    list.replaceChildren();
    if (!$('stack-panel').open || !ctx.doc) return;
    const entries = visibleItems(current().svg);
    const selection = new Set(controls.items);
    for (const el of entries.reverse()) {
      const label = el.localName === 'text' ? el.textContent.slice(0, 64) : el.dataset.name || T('이미지');
      const btn = button(
        '',
        (e) => {
          controls.toggle(el, e.shiftKey);
          if (controls.items.length === 1 && controls.selected === el) ctx.selectField(el, el, false);
        },
        isLocked(el)
          ? 'lock'
          : el.localName === 'text'
            ? 'type'
            : el.dataset.part === 'shape'
              ? 'square'
              : 'image',
        true,
      );
      btn.title = label;
      btn.setAttribute('aria-label', label);
      const caption = html('span');
      caption.textContent = label;
      btn.append(caption);
      btn.disabled = isLocked(el);
      btn.setAttribute('aria-pressed', String(selection.has(el)));
      list.append(btn);
    }
  }
  $('stack-panel').ontoggle = stack;
  objectPanel(ctx, stage, { html, button, row, stack });
  function refresh() {
    const page = current();
    size = sizes.includes(page.height) && page.width === 1080 ? page.height : 1350;
    inset.style.inset = safeArea(page.height, page.width)
      .map((n) => n + '%')
      .join(' ');
    pages();
    tools();
    stack();
  }
  return { reset, refresh, movePage, pages, stack, changed };
}
