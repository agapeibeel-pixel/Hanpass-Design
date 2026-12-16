import { prepareFonts } from './studio/fonts.js';
import { editPhoto } from './studio/photo.js';
import { emphasis, backgrounds } from './studio/emphasis.js';
import { compare } from './studio/compare.js';
import { seedAudit, review, publicSVG } from './studio/audit.js';
import { versions, recordLocal, clearLocal } from './studio/versions.js';
import { navigation } from './studio/navigation.js';
import { enableReviews } from './studio/review.js';
import { resized,loadBrand } from './studio/artwork.js';
import { translateRun, clearLayout } from './card-layout.js';
import { paintText } from './card-raster.js';
import { loadRemaining } from './card-pages.js';
import { outputSize } from './export-size.js';
import { readSvgFile } from './svg-source.js';
import { applyTheme, actionStyle, badgeStyle } from '/vendor/seed/hanpass.js';
import { canvasControls, isLocked } from './canvas-controls.js';
import { textRuns, runIndex, readRun, wrapRuns, alignText } from './card-text.js';
import { clean, serialize } from './card-svg.js';
import { T, chromeLabels } from './card-language.js';
import { editHistory } from './card-history.js';
import { miniStudio, starter } from './studio/mini.js';
import { icon } from './card-icons.js';

const $ = (id) => document.getElementById(id);
document.documentElement.lang = localStorage.getItem('hanpass-cardnews-language') === 'en' ? 'en' : 'ko';
$('language').value = document.documentElement.lang;
applyTheme();
const translateShell = chromeLabels(document.body);
translateShell();
const make = (tag, cls, value) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value !== undefined) el.textContent = value;
  return el;
};
for (const i of document.querySelectorAll('[data-icon]')) i.innerHTML = icon(i.dataset.icon);
const pad = (n) => String(n).padStart(2, '0');
const storageKey = 'hanpass-cardnews-v1';
const adminPage = ['/admin', '/admin/'].includes(location.pathname);
const canPublish = () => !cloud || cloud.role === 'admin';
const manager = () => adminPage && canPublish();
const workspace = adminPage ? 'admin' : 'staff';
let section = adminPage ? 'admin' : location.hash === '#mine' ? 'mine' : 'shared';
let country = '',
  filter = 'all',
  galleryRun = 0;
const shadow = $('artboard').attachShadow({ mode: 'open' });
const sheet = make('style');
sheet.textContent = `
  :host{display:block}
  :host>svg{display:block;width:100%;height:100%;user-select:none}
  :host>svg:has(image[data-missing-image]){background:#54627a}
  /* SVG masks hide pixels, but their oversized photo rectangles still intercept clicks.
     Only editable layers should receive pointer events. Keep this out of saved artwork. */
  :host>svg * {pointer-events:none}
  :host>svg :is(text,tspan,image,[data-part="shape"]) {pointer-events:visiblePainted;cursor:move;touch-action:none}
  text:hover, image:hover, [data-part="shape"]:hover {outline:1px dashed var(--ring)}
  [data-locked="true"] {cursor:default;outline:none!important;touch-action:auto}
`;
shadow.append(sheet);
let project,
  edits,
  docs = [],
  cloud,
  active = 0,
  tab = 'text',
  zoom = 1;
let lastStatus = '불러오는 중',
  statusError = false;
let change = 0,
  persisted = 0,
  timer,
  saving,
  messageTimer,
  historyFocus = false,
  busy = false;
const current = () => project.pages[active];
const fontReady = document.fonts.load('800 16px Pretendard').catch(() => {});
const retryMessage = '불러오지 못한 카드가 있습니다. 다시 시도해 주세요.';
const notice = (message) => {
  clearTimeout(messageTimer);
  $('notice').textContent = T(message);
  $('notice').hidden = false;
  messageTimer = setTimeout(() => ($('notice').hidden = true), 4800);
};
function status(message, error = false) {
  lastStatus = message;
  statusError = error;
  $('save-status').textContent = T(message);
  $('save-status').dataset.state = error ? 'error' : 'ok';
}
function pageFrom(source, name, ref = null, allowLinked = false) {
  const { svg, width, height } = clean(source, allowLinked);
  prepareFonts(svg);
  if(allowLinked)svg.removeAttribute('data-audit');
  return { svg, width, height, name, ref, url: null };
}
function invalidatePreview(page) {
  if (page.url) URL.revokeObjectURL(page.url);
  page.url = null;
}
function thumbnail(page) {
  invalidatePreview(page);
  page.url = URL.createObjectURL(new Blob([serialize(page.svg)], { type: 'image/svg+xml' }));
  return page.url;
}
function remember(doc) {
  docs = [doc, ...docs.filter((d) => d.id !== doc.id)];
}
async function persist() {
  if (saving) {
    await saving;
    if (change !== persisted) return persist();
    return;
  }
  if (change === persisted) return;
  // A template copy must always contain the whole, ordered set of cards.
  if (project.loading) {
    await project.loading;
    return persist();
  }
  if (project.pages.some(page => !page.svg)) throw Error(T(retryMessage));
  const version = change;
  const capture = project.pages.map((page) => ({
    page,
    ref: page.ref,
    source: page.ref ? null : serialize(page.svg),
    name: page.name,
  }));
  const doc = {
    id: project.id,
    kind: 'cardnews',
    workspace,
    country: project.country,
    title: project.title,
    pages: [],
    updated: Date.now(),
  };
  status('저장 중');
  saving = (async () => {
    for (const item of capture) {
      const ref = item.ref || (await window.HanpassDesignStorage.save(item.source));
      if (!item.ref && serialize(item.page.svg) === item.source) item.page.ref = ref;
      doc.pages.push({ name: item.name, svgRef: ref });
    }
    if (cloud) {
      cloud.save(doc);
    } else {
      const commit = () => {
        const all = JSON.parse(localStorage.getItem(storageKey) || '[]');
        const previous = all.find((x) => x.id === doc.id);
        if (!previous && project.savedAt && adminPage)
          throw Error('디자인이 변경되었거나 삭제되었습니다. 새로고침해 주세요.');
        if (previous && previous.updated !== project.savedAt) {
          doc.id = crypto.randomUUID();
          doc.title = doc.title.slice(0, 110) + ' (복사본)';
          project.id = doc.id;
          project.title = doc.title;
          $('project-title').textContent = doc.title;
          notice('다른 창의 수정 사항을 보존하고 복사본으로 저장했습니다.');
        }
        localStorage.setItem(storageKey, JSON.stringify([doc, ...all.filter((x) => x.id !== doc.id)]));
        try {
          recordLocal(doc, previous);
        } catch {
          notice('이전 버전을 보관할 공간이 부족합니다.');
        }
      };
      if (navigator.locks) await navigator.locks.request(storageKey, commit);
      else commit();
      status('이 브라우저에 저장됨');
    }
    project.savedAt = doc.updated;
    remember(doc);
    persisted = version;
    if (cloud?.conflict(doc.id)) status('저장 충돌 · 복사본 저장', true);
  })();
  try {
    await saving;
  } finally {
    saving = null;
  }
  if (change !== persisted) await persist();
}
function saveFailure(err) {
  status('저장 실패 · 다시 시도', true);
  notice(err.message || '저장에 실패했습니다.');
}
function changed() {
  change++;
  status('저장 대기');
  clearTimeout(timer);
  timer = setTimeout(() => persist().catch(saveFailure), 420);
}
window.addEventListener('online', () => persist().catch(saveFailure));
window.addEventListener('beforeunload', (event) => {
  controls.finishEdit();
  if (change !== persisted) {
    event.preventDefault();
    event.returnValue = '';
  }
});
function release() {
  if (project) project.pages.forEach(invalidatePreview);
  edits = null;
}
function mount(next, index = 0) {
  $('gallery-grid').replaceChildren();
  cards = [];
  $('gallery').hidden = true;
  $('workspace').hidden = false;
  galleryRun++;
  release();
  project = next;
  viewport.reset();
  mini.reset();
  edits = editHistory(project, invalidatePreview);
  active = index;
  tab = 'text';
  zoom = 1;
  historyFocus = false;
  change = persisted = 0;
  $('project-title').textContent = project.title;
  status(project.savedAt ? (cloud ? '클라우드에 저장됨' : '이 브라우저에 저장됨') : '편집 중');
  if (cloud?.conflict(project.id)) status('저장 충돌 · 복사본 저장', true);
  editorLabels();
  render();
  window.scrollTo(0, 0);
}
async function openDocument(doc) {
  const first = doc.pages[0];
  const cover = pageFrom(await readSource(first), first.name, first.svgRef);
  const pages = [cover, ...doc.pages.slice(1).map(item => ({ name: item.name, item }))];
  await fontReady;
  remember(doc);
  cloud?.opened(doc);
  mount({ id: doc.id, title: doc.title, pages, country: doc.country, savedAt: doc.updated });
  loadPendingCards();
}
function selectPage(index) {
  if (!project.pages[index]?.svg) return;
  controls.choose(null);
  active = index;
  tab = 'text';
  zoom = 1;
  historyFocus = false;
  render();
}
function pageButton(page, index) {
  const button = make('button', 'page-item');
  const label = pad(index + 1) + ' ' + page.name;
  button.setAttribute('aria-current', String(index === active));
  button.setAttribute('aria-label', label);
  const thumb = make('span', 'thumb');
  const copy = make('span', 'page-copy');
  copy.append(
    make('small', '', (manager() ? 'ARTBOARD ' : T('카드') + ' ') + pad(index + 1)),
    make('b', '', page.name),
  );
  button.append(thumb, copy);
  if (page.svg) {
    const img = make('img');
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    img.src = page.url || thumbnail(page);
    thumb.append(img);
    button.onclick = () => selectPage(index);
    button.draggable = true;
    button.ondragstart = event => event.dataTransfer.setData('application/x-hanpass-card',String(index));
    button.ondragover = event => {
      if (event.dataTransfer.types.includes('application/x-hanpass-card')) event.preventDefault();
    };
    button.ondrop = event => {
      event.preventDefault();
      const from = event.dataTransfer.getData('application/x-hanpass-card');
      if (/^\d+$/.test(from)) mini.movePage(Number(from),index);
    };
  } else {
    const retry = page.failed && !project.loading;
    const state = T(retry ? '다시 시도' : '불러오는 중');
    button.setAttribute('aria-label', label + ' · ' + state);
    button.disabled = !retry;
    button.toggleAttribute('data-failed', !!retry);
    thumb.textContent = retry ? state : pad(index + 1);
    button.onclick = loadPendingCards;
  }
  return button;
}
function updateNavigation() {
  $('prev').disabled = !project.pages[active - 1]?.svg;
  $('next').disabled = !project.pages[active + 1]?.svg;
}
function render() {
  missingControls();
  controls.choose(null);
  $('layer-list').replaceChildren();
  const page = current();
  seedAudit(page.svg);
  shadow.replaceChildren(sheet, page.svg);
  backgrounds(page.svg);
  $('page-count').textContent = project.pages.length;
  $('pages').replaceChildren();
  project.pages.forEach((p, i) => $('pages').append(pageButton(p, i)));
  $('board-label').textContent = pad(active + 1) + '  /  ' + page.name;
  $('dimensions').textContent = page.width + ' × ' + page.height + ' px';
  $('page-position').textContent = pad(active + 1) + ' / ' + pad(project.pages.length);
  updateNavigation();
  historyButtons();
  resize();
  inspector();
  mini.refresh();
  const strip = $('pages'),
    item = strip.children[active];
  const area = strip.getBoundingClientRect(),
    position = item.getBoundingClientRect();
  if (position.left < area.left || position.right > area.right) strip.scrollLeft += position.left - area.left;
  if (position.top < area.top || position.bottom > area.bottom) strip.scrollTop += position.top - area.top;
  document.querySelector('.props-scroll').scrollTop = 0;
}
function resize() {
  if (!project) return;
  const box = $('canvas-space'),
    style = getComputedStyle(box),
    p = current();
  const availableW = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const availableH = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 23;
  const scale = Math.max(0.015, Math.min(availableW / p.width, availableH / p.height)) * zoom;
  $('artboard').style.width = Math.max(1, Math.floor(p.width * scale)) + 'px';
  $('artboard').style.height = Math.max(1, Math.floor(p.height * scale)) + 'px';
  $('zoom').textContent = Math.round(scale * 100) + '%';
  $('zoom-in').disabled = zoom >= 3;
  $('zoom-out').disabled = zoom <= 0.5;
}
new ResizeObserver(resize).observe($('canvas-space'));
$('zoom').onclick = () => {
  viewport.reset();
  zoom = 1;
  resize();
};
$('zoom-in').onclick = () => {
  zoom = Math.min(3, zoom + 0.25);
  resize();
};
$('zoom-out').onclick = () => {
  zoom = Math.max(0.5, zoom - 0.25);
  resize();
};
$('prev').onclick = () => selectPage(active - 1);
$('next').onclick = () => selectPage(active + 1);
function historyButtons(pending = false) {
  $('undo').disabled = !pending && !edits.canUndo;
  $('redo').disabled = pending || !edits.canRedo;
}
function snapshot() {
  edits.artwork(current());
  historyButtons();
}
let thumbTimer;
function updatePage() {
  missingControls();
  controls.position();
  backgrounds(current().svg);
  mini.changed();
  const page = current();
  page.ref = null;
  refreshFit();
  // Serialize large, photo-heavy SVGs once after a burst of typing.
  invalidatePreview(page);
  clearTimeout(thumbTimer);
  thumbTimer = setTimeout(() => {
    if (project && page === current() && !page.url)
      $('pages').children[active].querySelector('img').src = thumbnail(page);
  }, 160);
  changed();
}
function restore(direction) {
  controls.choose(null);
  const index = edits.step(direction);
  if (index === null) return;
  if (active !== index) zoom = 1;
  active = index;
  historyFocus = false;
  $('project-title').textContent = project.title;
  if (tab === 'image' && !layers('image').length) tab = 'text';
  render();
  changed();
}
$('undo').onclick = () => restore('undo');
$('redo').onclick = () => restore('redo');
document.addEventListener('keydown', (event) => {
  if (!project || busy || document.querySelector('dialog[open]') || event.defaultPrevented || event.isComposing ||
      event.altKey || !(event.ctrlKey || event.metaKey)) return;
  // Keep the browser's character-level undo while typing, including IME input.
  if (event.target.isContentEditable || event.target.closest?.('input, textarea, select')) return;
  const key = event.key.toLowerCase();
  const redo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey && !event.shiftKey);
  if (key !== 'z' && !redo) return;
  event.preventDefault();
  restore(redo ? 'redo' : 'undo');
});
const layerName = (el, index) =>
  el.getAttribute('data-name') || el.id || T(tab === 'text' ? '텍스트' : '이미지') + ' ' + pad(index + 1);
function layers(kind = tab) {
  return [...current().svg.querySelectorAll(kind)].filter(
    (el) =>
      (manager() || !isLocked(el)) &&
      !el.closest('clipPath,mask,pattern,[display="none"]') &&
      (!el.closest('defs,symbol') ||
        kind === 'image' ||
        (kind === 'text' && el.closest('[id]') && current().svg.querySelector('use'))),
  );
}
function changeTab(kind) {
  controls.choose(null);
  tab = kind;
  inspector();
}
$('text-tab').onclick = () => changeTab('text');
$('image-tab').onclick = () => changeTab('image');
$('artboard').parentElement.addEventListener('selectionchange',()=>{
  $('layer-list').querySelector('.current-field')?.classList.remove('current-field');
});
const controls = canvasControls({
  artboard: $('artboard'),
  shadow,
  manager,
  selectField,
  historyButtons,
  snapshot,
  updatePage,
  lock: toggleLock,
  refreshFields:inspector,
  replaceImage(el) {
    if (isLocked(el)) return;
    if (tab !== 'image') selectField(el, el);
    $('picture-' + layers('image').indexOf(el))?.click();
  },
  editText(el, target) {
    const runs = textRuns(el);
    const run = runs[runIndex(el, target)];
    return {
      run, runs,
      value: readRun(run),
      apply(value) {
        if (!el.isConnected || isLocked(el)) return;
        snapshot();
        translateRun(run, value);
        updatePage();
        inspector();
      },
    };
  },
});
function selectField(el, target, focus = true) {
  if(el.dataset.part==='shape')return;
  if(!focus && controls.selected===el && el.isConnected)document.querySelector('.props-scroll').scrollTop=0;
  if (tab !== el.localName) {
    tab = el.localName;
    inspector();
  }
  const field = $('layer-list').children[layers().indexOf(el)];
  if(field && !focus) {
    for(const item of $('layer-list').children)item.classList.toggle('current-field',item===field);
  }
  if (!field) return;
  const input = tab === 'text' && !isLocked(el) && field.querySelectorAll('textarea')[runIndex(el, target)];
  if (matchMedia('(min-width:791px)').matches) {
    if (input && focus) {
      input.focus({ preventScroll: true });
      input.select();
    }
    const pane = document.querySelector('.props-scroll');
    const area = pane.getBoundingClientRect();
    const box = (input || field).getBoundingClientRect();
    if (focus && (box.top < area.top || box.bottom > area.bottom)) pane.scrollTop += box.top - area.top - 40;
  }
}
function toggleLock(el) {
  if (!manager()) return;
  controls.choose(null);
  snapshot();
  delete el.dataset.link;
  if (isLocked(el)) el.removeAttribute('data-locked');
  else el.setAttribute('data-locked', 'true');
  inspector();
  updatePage();
  controls.choose(el);
}
function inspector() {
  const currentTab = $('text-tab').getAttribute('aria-pressed') === 'true' ? 'text' : 'image';
  const expanded = new Set();
  if (currentTab === tab) {
    for (const [i, field] of [...$('layer-list').children].entries())
      if (field.querySelector('details[open]')) expanded.add(i);
  }
  const list = layers(),
    textMode = tab === 'text';
  $('image-tab').hidden = !layers('image').length;
  $('text-tab').parentElement.hidden = $('image-tab').hidden;
  $('text-tab').setAttribute('aria-pressed', String(textMode));
  $('image-tab').setAttribute('aria-pressed', String(!textMode));
  $('layer-heading').textContent = T(textMode ? '문구 편집' : '이미지 교체');
  $('layer-count').textContent = list.length;
  $('layer-list').replaceChildren();
  if (!list.length) {
    $('layer-list').append(
      make(
        'p',
        'empty',
        T(
          textMode && current().svg.querySelector('text[data-locked="true"]')
            ? '관리자가 문구를 잠갔습니다.'
            : textMode
              ? '편집 가능한 문구가 없습니다. Figma에서는 SVG 옵션의 ‘텍스트 윤곽선’을 끄고, Illustrator에서는 문자를 텍스트로 유지해 다시 내보내세요.'
              : '이 아트보드에는 교체할 이미지가 없습니다.',
        ),
      ),
    );
    return;
  }
  list.forEach((el, index) => {
    const fields = make('div', 'quick-field');
    $('layer-list').append(fields);
    const label = make('label', '', layerName(el, index));
    const heading = make('div', 'field-heading');
    heading.append(label);
    fields.append(heading);
    fields.addEventListener('focusin', (event) => {
      if (event.target.matches('select, input')) controls.choose(el);
    });
    if (manager()) {
      const locked = isLocked(el);
      const button = make('button', 'field-lock');
      button.title = T(locked ? '잠금 해제' : '잠금');
      button.setAttribute('aria-label', label.textContent + ' ' + button.title);
      button.innerHTML = icon(locked ? 'lock' : 'unlock');
      button.onclick = () => toggleLock(el);
      heading.append(button);
      if (locked) {
        fields.classList.add('locked');
        button.append(button.title);
        return;
      }
    }
    if (textMode) {
      textFields(el, fields, index, label);
      fields.querySelector('details').open = expanded.has(index);
    } else imageFields(el, fields, index);
  });
  refreshFit();
}
function textFields(el, fields, index, label) {
  const suffix = index ? '-' + index : '';
  const runs = textRuns(el);
  for (const [i, node] of runs.entries()) {
    const input = make('textarea');
    input.rows = 1;
    input.id = 'run-' + i + suffix;
    input.value = readRun(node);
    input.rows = Math.min(6, input.value.split('\n').length);
    if (i === 0) label.htmlFor = input.id;
    input.setAttribute('aria-label', label.textContent + (runs.length > 1 ? ' ' + (i + 1) : ''));
    input.dir = 'auto';
    input.onfocus = () => {
      historyFocus = false;
      controls.choose(el, node);
    };
    input.oninput = () => {
      if (!historyFocus) {
        snapshot();
        historyFocus = true;
      }
      translateRun(node, input.value);
      for (const [j, field] of [...fields.querySelectorAll('textarea')].entries()) {
        const value = readRun(runs[j]);
        if (field.value !== value) field.value = value;
      }
      size.value = Math.round(parseFloat(getComputedStyle(styled).fontSize));
      input.rows = Math.min(6, input.value.split('\n').length);

      updatePage();
    };
    fields.append(input);
  }
  if (!suffix) fields.append(make('p', 'mini-hint', T('입력창에서 글자를 드래그하면 색상과 배경을 바꿀 수 있습니다.')));
  emphasis(el,fields,runs,{snapshot,inspector,updatePage,controls,notice});
  const details = make('details');
  const row = make('div', 'style-row');
  details.append(make('summary', '', T('글꼴과 서식')), row);
  fields.append(details);
  const sizeBox = make('div'),
    colorBox = make('div');
  row.append(sizeBox, colorBox);
  const sizeLabel = make('label', '', T('글자 크기'));
  sizeLabel.htmlFor = 'font-size' + suffix;
  const frame = make('div', 'size-input');
  const size = make('input');
  size.type = 'number';
  size.id = 'font-size' + suffix;
  size.min = '1';
  size.max = '2048';
  const styled = runs[0].parentElement;
  size.value = Math.round(parseFloat(getComputedStyle(styled).fontSize) || 16);
  frame.append(size, make('span', '', 'px'));
  sizeBox.append(sizeLabel, frame);
  function styleAll(key, value) {
    snapshot();
    if (key === 'fill') el.removeAttribute('data-ink');
    if (key === 'font-size') clearLayout(el);
    el.setAttribute(key, value);
    for (const span of el.querySelectorAll('tspan'))
      if (span.hasAttribute(key)) span.setAttribute(key, value);
    updatePage();
  }
  size.onchange = () => {
    if (!size.reportValidity() || !size.value) {
      inspector();
      return;
    }
    styleAll('font-size', size.value);
  };
  const colorLabel = make('label', '', T('글자 색상'));
  colorLabel.htmlFor = 'font-color' + suffix;
  const swatch = make('div', 'color-input');
  const picker = make('input');
  picker.type = 'color';
  picker.id = 'font-color' + suffix;
  const rgb = getComputedStyle(styled).fill.match(/^rgb[a]?\((\d+),\s*(\d+),\s*(\d+)/);
  const hex = rgb
    ? '#' +
      rgb
        .slice(1, 4)
        .map((n) => Number(n).toString(16).padStart(2, '0'))
        .join('')
    : '#000000';
  picker.value = hex;
  const value = make('span', '', rgb ? hex.toUpperCase() : T('혼합'));
  swatch.append(picker, value);
  colorBox.append(colorLabel, swatch);
  picker.onchange = () => {
    styleAll('fill', picker.value);
    value.textContent = picker.value.toUpperCase();
  };
  typography(el, styled, details, styleAll);
  const fit = make('div', 'fit-warning');
  fit.id = 'text-overflow' + suffix;
  fit.append(make('span', '', T('문구가 아트보드 밖으로 나갑니다.')));
  const button = make('button', '', T('폭에 맞추기'));
  fit.append(button);
  const wrap = make('button', 'wrap-text', T('자동 줄바꿈'));
  wrap.onclick = () => {
    snapshot();
    clearLayout(el);
    wrapRuns(el, $('artboard').getBoundingClientRect());
    updatePage();
    inspector();
  };
  fields.append(fit, wrap);
  button.onclick = () => {
    snapshot();
    clearLayout(el);
    const spans = [...el.querySelectorAll('tspan[font-size]')];
    const nodes = [el, ...spans].map((node) => ({
      node,
      size: parseFloat(getComputedStyle(node).fontSize) || 16,
    }));
    for (let factor = 0.96; outside(el) && factor > 0.02; factor *= 0.96) {
      for (const entry of nodes)
        entry.node.setAttribute('font-size', Math.max(1, entry.size * factor).toFixed(2));
    }
    updatePage();
    inspector();
  };
}
function typography(el, styled, details, styleAll) {
  const style = getComputedStyle(styled);
  const fonts = make('select', 'font-family');
  fonts.setAttribute('aria-label', T('글꼴'));
  const choices = new Map([
    [style.fontFamily, style.fontFamily.split(',')[0].replace(/["']/g, '')],
    ['Pretendard, sans-serif', 'Pretendard'],
    ['Arial, sans-serif', 'Arial'],
    ['sans-serif', T('고딕')],
    ['serif', T('명조')],
    ['monospace', T('고정폭')],
  ]);
  for (const [family, label] of choices) fonts.add(new Option(label, family));
  fonts.onchange = () => styleAll('font-family', fonts.value);
  const tools = make('div', 'text-tools');
  details.children[0].after(fonts, tools);
  function tool(label, content, pressed) {
    const button = make('button');
    button.title = T(label);
    button.setAttribute('aria-label', button.title);
    button.innerHTML = content;
    button.setAttribute('aria-pressed', String(pressed));
    tools.append(button);
    return button;
  }
  const align = [];
  for (const [anchor, label] of [
    ['start', '왼쪽 정렬'],
    ['middle', '가운데 정렬'],
    ['end', '오른쪽 정렬'],
  ]) {
    const button = tool(label, icon(anchor), style.textAnchor === anchor);
    align.push(button);
    button.onclick = () => {
      snapshot();
      alignText(el, anchor);
      updatePage();
      for (const item of align) item.setAttribute('aria-pressed', String(item === button));
    };
  }
  for (const [label, content, key, pressed, on] of [
    ['굵게', '<b>B</b>', 'font-weight', Number(style.fontWeight) >= 600, 'bold'],
    ['기울임', '<i>I</i>', 'font-style', style.fontStyle === 'italic', 'italic'],
    [
      '밑줄',
      '<u>U</u>',
      'text-decoration',
      !!el.querySelector('[text-decoration="underline"]') ||
        el.getAttribute('text-decoration') === 'underline',
      'underline',
    ],
  ]) {
    const button = tool(label, content, pressed);
    button.onclick = () => {
      const state = button.getAttribute('aria-pressed') !== 'true';
      styleAll(key, state ? on : key === 'text-decoration' ? 'none' : 'normal');
      button.setAttribute('aria-pressed', String(state));
    };
  }
  const spacing = make('div', 'style-row');
  details.append(spacing);
  function number(label, value, min, max, step, apply) {
    const field = make('label', '', T(label));
    const input = make('input');
    Object.assign(input, { type: 'number', min, max, step, value });
    input.onchange = () => {
      if (!input.value || !input.reportValidity()) return;
      apply(input.valueAsNumber);
    };
    field.append(input);
    spacing.append(field);
  }
  number('자간', parseFloat(style.letterSpacing) || 0, -100, 200, 'any', (value) =>
    styleAll('letter-spacing', value),
  );
  const spacedLines = () =>
    [...el.querySelectorAll('tspan[x][dy]')].filter((span) => parseFloat(span.getAttribute('dy')));
  const lines = spacedLines();
  if (lines.length) {
    const dy = lines[0].getAttribute('dy');
    const height = parseFloat(dy) / (dy.endsWith('em') ? 1 : parseFloat(getComputedStyle(lines[0]).fontSize));
    number('행간', height.toFixed(2), 0.1, 10, 'any', (value) => {
      snapshot();
      for (const line of spacedLines()) line.setAttribute('dy', value + 'em');
      updatePage();
    });
  }
}
function outside(el) {
  const canvas = $('artboard').getBoundingClientRect(),
    box = el.getBoundingClientRect();
  return box.width > 0 && (box.left < canvas.left - 1 || box.right > canvas.right + 1);
}
function refreshFit() {
  if (tab !== 'text') return;
  const elements = layers();
  for (const [i, field] of [...$('layer-list').children].entries()) {
    const warning = field.querySelector('.fit-warning');
    if (!warning) continue;
    warning.hidden = !elements[i] || !outside(elements[i]);
    field.querySelector('.wrap-text').hidden = warning.hidden;
  }
}
function imageFields(el, fields, index) {
  const preview = make('img', 'image-preview');
  preview.alt = layerName(el, index);
  const href = el.getAttribute('href') || '';
  if (href.startsWith('data:image/')) {
    preview.src = href;
    fields.append(preview);
  }
  const input = make('input');
  if(href.startsWith('data:image/')){
    const adjust=actionStyle(make('button','button',T('자르기 · 배경 제거')),'neutralOutline');
    adjust.onclick=()=>editPhoto(el,{modal,action,snapshot,updatePage,inspector,controls,notice});
    fields.append(adjust);
  }
  input.id = 'picture-' + index;
  fields.querySelector('label').htmlFor = input.id;
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  input.hidden = true;
  const button = actionStyle(make('button', 'button', T('사진 선택')), 'neutralOutline');
  button.onclick = () => {
    controls.choose(el);
    input.click();
  };
  fields.append(
    input,
    button,
    make('p', 'help-text', T('JPG, PNG, WebP · 원래 이미지 영역에 맞춰 교체합니다.')),
  );
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    const target = current();
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error('JPG, PNG 또는 WebP 파일을 선택해 주세요.');
      const source = await dataURL(file);
      const check = new Image();
      check.src = source;
      await check.decode();
      if (target !== current() || !el.isConnected || isLocked(el)) return;
      snapshot();
      el.setAttribute('href', source);
      el.removeAttribute('data-missing-image');
      updatePage();
      inspector();
    } catch (e) {
      notice(e.message || '이미지를 읽지 못했습니다.');
    }
  };
}
function dataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(Error('파일을 읽지 못했습니다.'));
    r.readAsDataURL(blob);
  });
}
function modal(title, markup) {
  $('dialog-title').textContent = T(title);
  $('dialog-body').innerHTML = markup;
  chromeLabels($('dialog-body'))();
  if (!$('dialog').open) $('dialog').showModal();
  return $('dialog-body');
}
$('close-dialog').onclick = () => $('dialog').close();
$('dialog').addEventListener('click', (e) => {
  if (e.target === $('dialog') && !busy) $('dialog').close();
});
$('dialog').addEventListener('cancel', (e) => {
  if (busy) e.preventDefault();
});
function dialogError(e) {
  const out = $('dialog-body').querySelector('.error');
  if (out) out.textContent = T(e.message) || '다시 시도해 주세요.';
  else notice(e.message);
}
function action(label, operation, variant = 'brandSolid') {
  const button = actionStyle(make('button', 'button primary', T(label)), variant);
  button.onclick = async () => {
    if (busy) return;
    busy = true;
    button.disabled = true;
    $('close-dialog').disabled = true;
    try {
      await operation();
    } catch (e) {
      dialogError(e);
    } finally {
      busy = false;
      button.disabled = false;
      $('close-dialog').disabled = false;
    }
  };
  return button;
}

function guide() {
  const body = modal(
    'Illustrator 파일 준비',
    '<ol class="guide-list"><li><b>Figma에서 SVG 내보내기</b><br>사진과 문구를 담은 프레임을 선택하세요. SVG 옵션에서 텍스트 윤곽선을 끄고 ID 속성을 포함하세요.</li><li><b>아트보드 한 장이 카드 한 장입니다.</b><br>표지부터 순서대로 아트보드를 준비하세요.</li><li><b>SVG는 문자를 텍스트로 유지하세요.</b><br>내보내기에서 아트보드 사용, 이미지 포함, 프레젠테이션 속성을 선택하세요. 윤곽선 처리된 글자는 도형으로 유지됩니다.</li><li><b>AI는 PDF 호환 파일로 저장하세요.</b><br>여러 아트보드를 함께 가져옵니다. 문자 외의 그림은 배경으로 합쳐지므로 사진 교체가 필요할 때는 SVG를 사용하세요.</li><li><b>관리자가 공유하면 직원은 복사본을 편집합니다.</b><br>담당자 화면에서 국가와 템플릿을 선택하고 문구를 수정한 뒤 PNG로 내보내세요.</li></ol>',
  );
  const system = actionStyle(make('a', '', T('한패스 디자인 시스템 보기')), 'neutralWeak');
  system.href = '/design-system';
  system.target = '_blank';
  system.rel = 'noopener';
  system.insertAdjacentHTML('beforeend', icon('arrow-up-right'));
  body.append(system);
}
if (adminPage) {
  $('guide').onclick = guide;
  $('ai-guide').onclick = guide;
}
const imageFile = (file) => /\.(png|jpe?g|webp)$/i.test(file.name);
function missingImages(pages) {
  const names = new Set();
  for (const { svg } of pages)
    for (const image of svg.querySelectorAll('image[data-missing-image]'))
      names.add(image.getAttribute('data-missing-image'));
  return [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
async function linkImages(pages, files) {
  const sources = new Map();
  for (const name of missingImages(pages)) {
    const matches = files.filter((file) => file.name.normalize('NFC') === name);
    if (!matches.length) continue;
    if (matches.length > 1) throw Error(name + ' · ' + T('같은 이름의 이미지가 여러 개입니다.'));
    const file = matches[0];
    const type = /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg';
    const source = await dataURL(file.slice(0, file.size, type));
    const check = new Image();
    check.src = source;
    try {
      await check.decode();
    } catch {
      throw Error(name + ' · ' + T('이미지를 읽지 못했습니다.'));
    }
    sources.set(name, source);
  }
  const affected = pages.filter(page => missingImages([page]).some(name => sources.has(name)));
  if (affected.length && pages === project?.pages) edits.artwork(current(), affected);
  for (const page of affected) {
    invalidatePreview(page);
    for (const image of page.svg.querySelectorAll('image[data-missing-image]')) {
      const source = sources.get(image.getAttribute('data-missing-image'));
      if (!source) continue;
      image.setAttribute('href', source);
      image.removeAttribute('data-missing-image');
      page.ref = null;
    }
  }
  return sources.size;
}
function imagePrompt(pages, onDone, draft = false) {
  const body = modal(
    '연결 이미지 추가',
    '<p class="dialog-note">SVG에 사진 대신 파일 이름만 들어 있습니다. 같은 폴더에서 아래 이미지를 선택하거나 Illustrator에서 이미지를 포함해 다시 내보내세요.</p><ul id="linked-list"></ul><input hidden id="linked-files" type="file" accept=".png,.jpg,.jpeg,.webp" multiple><p class="help-text">이미지를 모두 연결할 때까지 초안 편집만 가능합니다.</p><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  const list = $('linked-list');
  const update = () => list.replaceChildren(...missingImages(pages).map((name) => make('li', '', name)));
  update();
  const actions = body.querySelector('.dialog-actions');
  if (draft) actions.append(actionStyle(action('초안 열기', onDone), 'neutralWeak'));
  const picker = $('linked-files');
  const choose = actionStyle(make('button', 'button', T('이미지 선택')));
  choose.onclick = () => picker.click();
  picker.onchange = async () => {
    const files = Array.from(picker.files);
    picker.value = '';
    if (!files.length || busy) return;
    busy = true;
    choose.disabled = $('close-dialog').disabled = true;
    try {
      if (!(await linkImages(pages, files))) throw Error(T('목록에 있는 파일과 이름이 일치하지 않습니다.'));
      body.querySelector('.error').textContent = '';
      if (!draft || !missingImages(pages).length) await onDone();
      else update();
    } catch (error) {
      dialogError(error);
    } finally {
      busy = false;
      choose.disabled = $('close-dialog').disabled = false;
    }
  };
  actions.append(choose);
}
function missingControls() {
  if (!manager() || !project) return;
  const count = missingImages(project.pages).length;
  $('publish').hidden = Boolean(count);
  $('export').hidden = Boolean(count);
  $('link-images').hidden = !count;
  $('link-images').textContent = T('연결 이미지 추가') + ' (' + count + ')';
}
if (adminPage) $('link-images').onclick = () => imagePrompt(project.pages, () => {
  $('dialog').close();
  render();
  changed();
});
function importDialog(append = false, initialFiles = []) {
  if (!manager()) return;
  const body = modal(
    append ? '아트보드 추가' : '디자인 가져오기',
    '<p class="dialog-note">SVG, SVGZ 또는 PDF 호환 Illustrator 파일을 선택하세요. 파일명의 숫자 순서대로 추가합니다.</p><label class="dialog-field">카드뉴스 이름<input id="import-name" type="text" maxlength="120" placeholder="예: 첫 해외송금 가이드"></label><input hidden id="upload-files" type="file" accept=".svg,.svgz,.ai,.png,.jpg,.jpeg,.webp,image/svg+xml" multiple><button class="drop" id="drop"><strong>파일 선택 또는 여기에 놓기</strong><small>SVG · SVGZ · Illustrator (.ai)</small><small>연결된 PNG, JPG, WebP도 함께 선택하세요.</small></button><div id="file-list" class="help-text"></div><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  if (append) body.querySelector('label').hidden = true;
  let files = [];
  function take(inputFiles) {
    const selected = Array.from(inputFiles);
    if (selected.length && selected.every(imageFile)) selected.push(...files.filter((file) => !imageFile(file)));
    files = selected.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    body.querySelector('.error').textContent = '';
    $('file-list').textContent = files.map((f) => f.name).join(' · ');
    const first = files.find((file) => !imageFile(file));
    if (first && !$('import-name').value)
      $('import-name').value = first.name.replace(/\.[^.]+$/, '').slice(0, 120);
  }
  if (initialFiles.length) take(initialFiles);
  $('drop').onclick = () => $('upload-files').click();
  $('upload-files').onchange = (e) => {
    take(e.target.files);
    e.target.value = '';
  };
  const drop = $('drop');
  drop.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add('drag');
  };
  drop.ondragleave = () => drop.classList.remove('drag');
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('drag');
    take(e.dataTransfer.files);
  };
  body.querySelector('.dialog-actions').append(
    action('가져오기', async () => {
      if (!files.some((file) => !imageFile(file))) throw Error(T('SVG 또는 PDF 호환 AI 파일을 선택해 주세요.'));
      const incoming = [];
      for (const file of files) {
        if (imageFile(file)) continue;
        try {
          const name = file.name.replace(/\.[^.]+$/, '').slice(0, 120);
          if (/\.ai$/i.test(file.name)) {
            const { illustratorPages } = await import('./illustrator.js');
            const sources = await illustratorPages(file);
            sources.forEach((source, i) =>
              incoming.push(pageFrom(source, sources.length > 1 ? name.slice(0, 115) + ' ' + (i + 1) : name)),
            );
          } else if (/\.svgz?$/i.test(file.name)) incoming.push(pageFrom(await readSvgFile(file), name, null, true));
          else throw Error('SVG 또는 PDF 호환 AI 파일을 선택해 주세요.');
        } catch (e) {
          throw Error(file.name + ' · ' + e.message);
        }
      }
      if (incoming.length + (append ? project.pages.length : 0) > 100)
        throw Error('한 카드뉴스에는 최대 100장의 아트보드를 넣을 수 있습니다.');
      const title = $('import-name').value.trim() || '새 카드뉴스';
      await linkImages(incoming, files);
      const finish = async () => {
        await persist();
        if (append) {
          const index = project.pages.length;
          edits.structure(current(), incoming[0]);
          project.pages.push(...incoming);
          selectPage(index);
        } else mount({ id: crypto.randomUUID(), title, pages: incoming });
        changed();
        $('dialog').close();
        notice(incoming.length + '장의 아트보드를 가져왔습니다.');
      };
      if (missingImages(incoming).length) imagePrompt(incoming, finish, true);
      else await finish();
    }),
  );
}
if (adminPage) {
  $('new-brand').onclick = async () => {
    if(busy) return;
    busy = true;
    try {
      const page = await starter();
      await fontReady;
      mount({id:crypto.randomUUID(),title:T('새 카드뉴스'),pages:[page]});
    } catch(error) { notice(error.message); }
    finally { busy=false; }
  };
  $('import').onclick = () => $('source-files').click();
  $('source-files').onchange = (e) => {
    if (e.target.files.length) importDialog(false, e.target.files);
    e.target.value = '';
  };
  $('import').ondragover = (e) => {
    e.preventDefault();
    $('import').classList.add('drag');
  };
  $('import').ondragleave = () => $('import').classList.remove('drag');
  $('import').ondrop = (e) => {
    e.preventDefault();
    $('import').classList.remove('drag');
    if (e.dataTransfer.files.length) importDialog(false, e.dataTransfer.files);
  };
  $('add').onclick = $('drop-add').onclick = () => importDialog(true);
}
$('rename').onclick = () => {
  const body = modal(
    '작업 설정',
    '<label class="dialog-field">카드뉴스 이름<input type="text" id="new-name" maxlength="120"></label><label class="dialog-field">현재 아트보드 이름<input type="text" id="board-name" maxlength="120"></label><label class="dialog-field">아트보드 순서<select id="board-order"></select></label><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  $('board-name').parentElement.hidden = $('board-order').parentElement.hidden = !manager();
  $('new-name').value = project.title;
  $('board-name').value = current().name;
  project.pages.forEach((p, i) => $('board-order').add(new Option(pad(i + 1) + ' · ' + p.name, i)));
  $('board-order').value = active;
  body.querySelector('.dialog-actions').append(
    action('적용', () => {
      if (!$('new-name').value.trim() || !$('board-name').value.trim()) throw Error('이름을 입력해 주세요.');
      const p = current();
      const dest = Number($('board-order').value);
      const title = $('new-name').value.trim();
      const name = $('board-name').value.trim();
      if (title === project.title && name === p.name && dest === active) return $('dialog').close();
      edits.structure(p);
      project.title = title;
      $('project-title').textContent = project.title;
      p.name = name;
      project.pages.splice(active, 1);
      project.pages.splice(dest, 0, p);
      active = dest;
      render();
      changed();
      $('dialog').close();
    }),
  );
};
let exportFont;
async function raster(page, { cover = false, scale = 1 } = {}) {
  const { width, height } = page;
  const { w, h, supported } = outputSize(page, cover ? Math.min(1, 900 / Math.max(width, height)) : scale);
  if (!cover && !supported)
    throw Error('PNG 크기 제한을 초과했습니다. 낮은 배율이나 SVG를 선택해 주세요.');
  const svg = page.svg.cloneNode(true);
  // Render vectors and type at the requested pixel density before decoding the image.
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  await fontReady;
  await paintText(svg);
  if ([...svg.querySelectorAll('text')].some(el => !el.closest('[display="none"]')) && svg.querySelector('[font-family*="Pretendard" i]')) {
    if (!exportFont) {
      const res = await fetch('/assets/fonts/PretendardVariable.woff2');
      if (!res.ok) throw Error('글꼴을 읽지 못했습니다.');
      exportFont = await dataURL(await res.blob());
    }
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent =
      "@font-face{font-family:Pretendard;font-display:swap;font-weight:100 900;src:url('" + exportFont + "') format('woff2')}";
    svg.prepend(style);
  }
  const url = URL.createObjectURL(new Blob([serialize(svg)], { type: 'image/svg+xml' }));
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext('2d');
    if (!context) throw Error('PNG 변환에 실패했습니다.');
    context.imageSmoothingQuality = 'high';
    if (cover) {
      context.fillStyle = 'white';
      context.fillRect(0, 0, w, h);
    }
    context.drawImage(image, 0, 0, w, h);
    if (cover)
      return {
        width: Math.ceil(width),
        height: Math.ceil(height),
        cover: canvas.toDataURL('image/jpeg', 0.85),
      };
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('PNG 변환에 실패했습니다.');
    return blob;
  } finally {
    canvas.width = canvas.height = 1;
    URL.revokeObjectURL(url);
  }
}
function filename(text) {
  return text.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 100) || 'cardnews';
}
$('export').onclick = () => {
  if (missingImages(project.pages.filter(page => page.svg)).length) return;
  const body = modal(
    '카드뉴스 내보내기',
    `<label class="dialog-field">파일 형식<select id="format"><option value="png">PNG 이미지</option><option value="svg">편집 가능한 SVG</option></select></label>
    <label class="dialog-field">아트보드 범위<select id="range"><option value="all">전체 아트보드</option><option value="current">현재 아트보드</option></select></label>
    <label class="dialog-field">출력 규격<select id="campaign"><option value="original">원본 비율</option><option value="social">SNS 세 가지 규격 · 1:1, 4:5, 9:16</option></select></label>
    <label class="dialog-field" id="size-field">PNG 해상도<select id="export-scale"></select></label>
    <p class="help-text" id="size-info" role="status"></p>
    <p class="dialog-note" id="zip-note">여러 장을 선택하면 순서대로 ZIP 파일에 담습니다.</p>
    <p class="error" role="alert"></p><div class="dialog-actions"></div>`,
  );
  if(review(project.pages).length) body.prepend(make('p','audit-alert',T('금액이나 고지 등 변경된 문구가 있습니다. 자동화에서 확인하세요.')));
  // Keep edited cards downloadable even if a later card is unavailable.
  if (project.pages.some(page => !page.svg)) {
    $('range').value = 'current';
    $('range').disabled = true;
    const hint = make('p', 'help-text', T('모든 카드를 불러오면 전체를 내보낼 수 있습니다.'));
    hint.id = 'range-hint';
    $('range').after(hint);
  }
  const selection = () => $('range').value === 'all' ? project.pages : [current()];
  const scales = $('export-scale');
  const proof=make('button','mini-btn',T('현재 카드 PNG 비교'));
  const pair=make('div','render-compare');
  $('size-info').after(proof,pair);
  proof.onclick=()=>compare(current(),Number(scales.value),raster,body);
  scales.onchange=()=>pair.replaceChildren();
  const download = action('다운로드', async () => {
    const format = $('format').value, pages = selection(), scale = Number(scales.value);
    const files = [];
    const social=$('campaign').value==='social';
    if(social && pages.some(p=>p.svg.querySelector('[data-part="logo"]')))await loadBrand();
    for (const source of pages) for(const height of (social?[1080,1350,1920]:[null])){
      // Preserve manual adjustments in the already arranged format.
      const sameLayout=source.width===1080 && source.height===height && source.svg.dataset.sizing;
      const page=height && !sameLayout ? resized(source,height) : source;
      const blob =
        format === 'png' ? await raster(page, { scale }) : new Blob([publicSVG(page.svg)], { type: 'image/svg+xml' });
      const name = pad(project.pages.indexOf(source) + 1) + '-' + filename(page.name) + (height?'-1080x'+height:'') + '.' + format;
      if (pages.length === 1 && !social) window.HanpassExport.download(blob, name);
      else files.push({ name, bytes: new Uint8Array(await blob.arrayBuffer()) });
    }
    if (files.length)
      window.HanpassExport.download(window.HanpassExport.zip(files), filename(project.title) + '.zip');
    $('dialog').close();
  });
  body.querySelector('.dialog-actions').append(download);
  function updateSizes() {
    const png = $('format').value === 'png';
    const pages = selection();
    const social=$('campaign').value==='social';
    $('zip-note').hidden = !social && pages.length === 1;
    $('zip-note').textContent=T(social?'카드별 배치 설정에 따라 세 규격을 ZIP으로 저장합니다. 전체 배경 사진은 일부 잘릴 수 있습니다.':'여러 장을 선택하면 순서대로 ZIP 파일에 담습니다.');
    proof.hidden=!png||social;pair.replaceChildren();
    $('size-field').hidden = !png;
    body.querySelector('.error').textContent = '';
    download.disabled = false;
    if (!png) {
      $('size-info').textContent = T(social?'벡터와 포함된 이미지를 유지합니다.':'원본 크기와 벡터, 포함된 이미지를 유지합니다.');
      return;
    }
    const previous = scales.value;
    scales.replaceChildren();
    for (const scale of [1, 2]) {
      const sizes = (social?[1080,1350,1920].map(height=>({width:1080,height})):pages).map(page => outputSize(page, scale));
      const dimensions = new Set(sizes.map(({w,h}) => w + ' × ' + h + ' px'));
      const label = T(scale === 1 ? '원본 크기 (1×)' : '고해상도 (2×)');
      const size = social ? 1080*scale+' × '+[1080,1350,1920].map(h=>h*scale).join(' / ')+' px' : dimensions.size === 1 ? [...dimensions][0] : T('카드별 크기 적용');
      const option = new Option(label + ' · ' + size, scale);
      option.disabled = sizes.some(size => !size.supported);
      scales.add(option);
    }
    const available = [...scales.options].filter(option => !option.disabled);
    proof.disabled=download.disabled = !available.length;
    scales.value = available.find(option => option.value === previous)?.value || '1';
    $('size-info').textContent = T(available.length === 2
      ? '화면 확대 비율과 관계없이 무손실 PNG로 저장합니다.'
      : 'PNG는 한 변 8,192px, 총 2,400만 픽셀까지 지원합니다. 더 큰 원본은 SVG로 저장하세요.');
  }
  $('campaign').onchange = $('format').onchange = $('range').onchange = updateSizes;
  updateSizes();
};
const sharedKey = 'hanpass-cardnews-templates-v1';
async function request(path, options) {
  const res = await fetch(path, { ...options, redirect: 'error' });
  const body = await res.json();
  if (!res.ok) throw Object.assign(Error(body.error || '요청을 처리하지 못했습니다.'), { status: res.status });
  return body;
}
if (adminPage) $('manage-admins').onclick = () => {
  if (!manager() || !cloud?.canManageAdmins) return;
  const body = modal(
    '관리자 관리',
    `<p class="dialog-note">관리자는 디자인을 등록하고 템플릿을 공유할 수 있습니다. 관리자 추가와 해제는 최고 관리자만 할 수 있습니다.</p>
    <form id="admin-form">
      <label for="member-email">회사 이메일</label>
      <div class="admin-entry">
        <input class="hp-input" type="email" id="member-email" required maxlength="254" autocomplete="off" disabled>
        <button type="submit" data-action="brandSolid" disabled>추가</button>
      </div>
    </form>
    <p id="admin-feedback" role="status"></p>
    <ul id="admin-list"></ul>
    <p class="help-text">추가한 관리자에게 /admin 주소를 알려 주세요. 초대 메일은 발송되지 않습니다.</p>`,
  );
  applyTheme(body);
  const form = $('admin-form'),
    input = $('member-email'),
    list = $('admin-list'),
    feedback = $('admin-feedback');
  const setBusy = (value) => {
    for (const control of [...form.elements, ...list.querySelectorAll('button')]) control.disabled = value;
  };
  async function update(method = 'GET', email) {
    const adding = method === 'POST';
    if (email && !confirm(email + '\n' + T(adding ? '관리자로 추가할까요?' : '관리자 권한을 해제할까요?'))) return;
    setBusy(true);
    feedback.className = '';
    feedback.textContent = T('불러오는 중');
    let message = '';
    try {
      if (email) {
        await request('/api/admins', {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (adding) input.value = '';
        message = T(adding ? '관리자를 추가했습니다.' : '관리자 권한을 해제했습니다.');
        list.replaceChildren();
      }
      const data = await request('/api/admins');
      input.placeholder = 'name@' + data.domain;
      list.replaceChildren();
      for (const member of data.admins) {
        const item = make('li');
        item.append(make('span', '', member.email));
        if (member.role === 'admin') {
          const remove = actionStyle(make('button', '', T('권한 해제')), 'neutralOutline', 'small');
          remove.setAttribute('aria-label', member.email + ' ' + T('권한 해제'));
          remove.onclick = () => update('DELETE', member.email);
          item.append(remove);
        } else {
          const owner = member.role === 'owner';
          item.append(badgeStyle(make('span', '', T(owner ? '최고 관리자' : '고정 관리자')), owner ? 'brand' : 'neutral'));
        }
        list.append(item);
      }
      feedback.textContent = message;
    } catch (error) {
      feedback.className = 'error';
      feedback.textContent = [message, T(error.message)].filter(Boolean).join(' ');
    } finally {
      setBusy(!list.childElementCount);
    }
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (input.value.trim() && !input.disabled) update('POST', input.value.trim().toLowerCase());
  };
  update();
};
async function templateList() {
  return cloud
    ? (await request('/api/templates')).templates
    : JSON.parse(localStorage.getItem(sharedKey) || '[]');
}
const refreshing = new Set();
async function refreshCovers(shared) {
  for (const entry of shared) {
    if (!entry.refreshCover || refreshing.has(entry.id)) continue;
    refreshing.add(entry.id);
    try {
      const path = '/api/templates/' + entry.id;
      const source = await readSource({ source: path + '/pages/0?revision=' + entry.revision });
      const cover = await raster(pageFrom(source, entry.title), { cover: true });
      await request(path + '/cover?revision=' + entry.revision, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cover),
      });
      notice('홈 표지에 문구를 반영했습니다.');
    } catch (error) {
      if (error.status !== 409) notice('홈 표지 갱신에 실패했습니다. 새로고침해 주세요.');
    } finally {
      refreshing.delete(entry.id);
    }
  }
}
async function publishDialog() {
  if (!manager() || !project || missingImages(project.pages).length) return;
  const body = modal(
    '템플릿 공유 설정',
    '<p class="dialog-note">현재 아트보드를 공유 템플릿으로 등록합니다. 각국 직원은 자신의 복사본에서 문구와 이미지를 편집할 수 있습니다.</p><label class="public-choice"><input type="checkbox" id="public-cover" disabled><span>홈에 제목과 표지 공개</span></label><p class="help-text">선택하면 로그인 전에도 제목과 첫 장을 볼 수 있습니다. 선택을 해제하고 다시 공유하면 홈에서 사라집니다.</p><p class="help-text" id="scope"></p><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  $('scope').textContent = T(
    cloud
      ? '편집 권한 · 로그인한 한패스 직원'
      : '로컬 미리보기 · 이 브라우저에서 공유 흐름을 확인할 수 있습니다.',
  );
  const choice = $('public-cover');
  const expected = templateList().then(
    (value) => {
      const existing = value.find((t) => t.id === project.id);
      choice.checked = Boolean(existing?.isPublic || existing?.publicCover);
      choice.disabled = false;
      return { value };
    },
    (error) => ({ error }),
  );
  body.querySelector('.dialog-actions').append(
    action('템플릿 공유', async () => {
      const snapshot = await expected;
      if (snapshot.error) throw snapshot.error;
      const previous = snapshot.value.find((t) => t.id === project.id);
      if (cloud?.conflict(project.id)) throw Error('저장 충돌을 해결한 뒤 공유해 주세요.');
      if (!project.savedAt) changed();
      await persist();
      const doc = structuredClone(docs.find((d) => d.id === project.id));
      if (!doc) throw Error('원본을 저장한 후 다시 시도해 주세요.');
      // Staff start from the published wording. Never share retired notices
      // or prior financial terms stored in an administrator's private baseline.
      for (const [index, page] of project.pages.entries()) {
        if (page.svg.dataset.audit && page.svg.dataset.audit !== '%5B%5D')
          doc.pages[index].svgRef = await window.HanpassDesignStorage.save(publicSVG(page.svg,true));
      }
      const publicCover = choice.checked ? await raster(project.pages[0], { cover: true }) : null;
      if (cloud)
        await request('/api/templates/' + doc.id, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document: doc, publicCover, revision: previous?.revision || 0 }),
        });
      else {
        const templates = JSON.parse(localStorage.getItem(sharedKey) || '[]'),
          existing = templates.find((t) => t.id === doc.id);
        const originals = JSON.parse(localStorage.getItem(storageKey) || '[]');
        if (!originals.some((row) => row.id === doc.id && row.updated === doc.updated))
          throw Error('디자인이 변경되었거나 삭제되었습니다. 새로고침해 주세요.');
        if (existing?.revision !== previous?.revision)
          throw Error('공유 원본이 변경되었습니다. 창을 다시 열어 주세요.');
        localStorage.setItem(
          sharedKey,
          JSON.stringify([
            { ...doc, publicCover, revision: (previous?.revision || 0) + 1, pageCount: doc.pages.length },
            ...templates.filter((t) => t.id !== doc.id),
          ]),
        );
      }
      $('dialog').close();
      notice('공유 템플릿에 등록했습니다.');
    }),
  );
}
if (adminPage) $('publish').onclick = publishDialog;
$('save-status').addEventListener('click', async () => {
  if (project.pages.some(page => page.failed)) return loadPendingCards();
  if (cloud?.conflict(project.id)) {
    const old = project.id;
    project.id = crypto.randomUUID();
    project.title += ' (복사본)';
    $('project-title').textContent = project.title;
    changed();
    try {
      await persist();
      cloud.discardConflict(old);
    } catch (e) {
      saveFailure(e);
    }
  } else persist().catch(saveFailure);
});

const markets =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(
    ' ',
  );
const countryKey = () => (cloud?.key || storageKey) + ':country';
const marketName = (code) =>
  new Intl.DisplayNames([document.documentElement.lang], { type: 'region' }).of(code);
function countryOptions() {
  if (adminPage) return;
  const names = new Intl.DisplayNames([document.documentElement.lang], { type: 'region' });
  const collator = new Intl.Collator(document.documentElement.lang);
  const options = markets.map((code) => new Option(names.of(code), code));
  options.sort((a, b) => collator.compare(a.text, b.text));
  $('country').replaceChildren(new Option(T(section === 'mine' ? '전체 국가' : '국가 선택'), ''), ...options);
  $('country').value = country;
}
function setCountry(value) {
  country = markets.includes(value) ? value : '';
  localStorage.setItem(countryKey(), country);
  const url = new URL(location.href);
  if (country) url.searchParams.set('country', country);
  else url.searchParams.delete('country');
  history.replaceState(null, '', url);
}
function editorLabels() {
  $('back-label').textContent = T(adminPage ? '템플릿 관리' : section === 'mine' ? '내 작업' : '템플릿');
  document.querySelector('.pages h2').textContent = T(adminPage ? '아트보드' : '카드');
  if (!adminPage) $('market').hidden = !$('workspace').hidden;
}
function shell() {
  document.body.dataset.role = workspace;
  if (adminPage) {
    $('guide').hidden = false;
    $('admin-upload').hidden = !manager();
    $('new-brand').hidden = !manager();
    $('admin-account').hidden = !manager() || !cloud;
  }
  if (manager() && cloud) {
    $('admin-role').textContent = T(cloud.canManageAdmins ? '최고 관리자' : '관리자');
    $('admin-email').textContent = cloud.email;
    $('manage-admins').hidden = !cloud.canManageAdmins;
  }
  if (project) countryOptions();
  editorLabels();
}

async function readSource(item, signal) {
  if (item.svgRef) return window.HanpassDesignStorage.load(item.svgRef);
  const timeout = AbortSignal.timeout(60000);
  const res = await fetch(item.source, {
    redirect: 'error',
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw Error(T('템플릿을 다시 불러와 주세요.'));
  return res.text();
}
function loadPendingCards() {
  const doc = project;
  if (doc.loading || doc.pages.every(page => page.svg)) return;
  const controller = new AbortController();
  doc.controller = controller;
  function refresh(index) {
    // Only replace this thumbnail. Rebuilding the inspector interrupts typing.
    $('pages').children[index].replaceWith(pageButton(doc.pages[index], index));
    updateNavigation();
  }
  doc.pages.forEach((page, index) => {
    if (page.failed) {
      page.failed = false;
      refresh(index);
    }
  });
  if (statusError) status(change === persisted ? '편집 중' : '저장 대기');
  doc.loading = loadRemaining(doc.pages, controller.signal, async (item, signal) => {
    const source = await readSource(item, signal);
    signal.throwIfAborted();
    return pageFrom(source, item.name, item.svgRef || null);
  }, refresh).then(() => {
    doc.loading = null;
    if (project !== doc) return;
    mini.pages();
    mini.stack();
    if (doc.pages.some(page => page.failed)) {
      doc.pages.forEach((page, index) => { if (page.failed) refresh(index); });
      status('카드 불러오기 실패 · 다시 시도', true);
      notice(retryMessage);
    } else {
      if ($('range')?.disabled) {
        $('range').disabled = false;
        $('range-hint')?.remove();
      }
      if (change !== persisted) persist().catch(saveFailure);
    }
  });
}
async function editTemplate(entry, preview) {
  const doc = entry.pages ? entry : await request('/api/templates/' + entry.id);
  const first = doc.pages[0];
  // Only reuse the authenticated gallery artwork for the exact published revision.
  const cached = first.source && first.source === preview?.source ? await preview.ready : null;
  const cover = cached || pageFrom(await readSource(first), first.name, first.svgRef || null);
  cover.name = first.name;
  const pages = [cover, ...doc.pages.slice(1).map(item => ({ name: item.name, item }))];
  await fontReady;
  const suffix = country ? ' · ' + marketName(country) : '';
  const title = doc.title.slice(0, 120 - suffix.length) + suffix;
  // The new id is independent of both the template and any earlier translations.
  mount({ id: crypto.randomUUID(), title, country: country || undefined, pages });
  loadPendingCards();
}

function matchesFilter(card) {
  if (!card.title.toLocaleLowerCase().includes($('query').value.trim().toLocaleLowerCase())) return false;
  return filter === 'all' || card.ratio === filter;
}
let cards = [];
function showResults() {
  const sorted = [...cards];
  if ($('sort').value === 'title')
    sorted.sort((a, b) => a.title.localeCompare(b.title, document.documentElement.lang));
  const visible = sorted.filter(matchesFilter);
  $('gallery-grid').replaceChildren(...visible.map((c) => c.el));
  let message = '';
  if (!visible.length) {
    message = cards.length
      ? '검색 조건에 맞는 카드뉴스가 없습니다.'
      : section === 'mine'
        ? '저장한 카드뉴스가 없습니다.'
        : adminPage
          ? '등록한 원본이 없습니다.'
          : '등록된 공유 템플릿이 없습니다.';
  }
  $('result-count').textContent = visible.length;
  const state = $('gallery-state');
  state.replaceChildren();
  if (!message) return;
  state.innerHTML = icon(cards.length ? 'search' : 'folder');
  state.append(make('span', '', T(message)));
  if (cards.length || section === 'mine') {
    const reset = actionStyle(
      make('button', '', T(cards.length ? '검색 조건 초기화' : '템플릿 둘러보기')),
      'neutralWeak',
      'small',
    );
    reset.onclick = () => {
      if (!cards.length) return navigate('shared');
      $('query').value = '';
      $('filters').firstElementChild.click();
      $('query').focus();
    };
    state.append(reset);
  }
}
async function deleteLocalDesign(entry, revision) {
  const commit = () => {
    const all = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const shared = JSON.parse(localStorage.getItem(sharedKey) || '[]');
    const current = all.find((doc) => doc.id === entry.id);
    const snapshot = shared.find((doc) => doc.id === entry.id);
    if (!current || current.updated !== entry.updated || (snapshot?.revision || 0) !== revision ||
        (current.workspace || (snapshot ? 'admin' : 'staff')) !== 'admin')
      throw Error('디자인이 변경되었거나 삭제되었습니다. 새로고침해 주세요.');
    if (snapshot) localStorage.setItem(sharedKey, JSON.stringify(shared.filter((doc) => doc.id !== entry.id)));
    localStorage.setItem(storageKey, JSON.stringify(all.filter((doc) => doc.id !== entry.id)));
    clearLocal({id:entry.id,workspace:'admin'});
  };
  if (navigator.locks) await navigator.locks.request(storageKey, commit);
  else commit();
}

function confirmDelete(entry, published, card) {
  if (busy || !manager()) return;
  const body = modal(
    '디자인을 삭제할까요?',
    '<p class="delete-title"></p><p class="dialog-note"></p><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  body.querySelector('.delete-title').textContent = entry.title;
  body.querySelector('.dialog-note').textContent = T(
    !published ? '초안의 모든 카드가 삭제됩니다. 삭제 후에는 되돌릴 수 없습니다.'
      : published.isPublic || published.publicCover
        ? '원본과 홈 표지, 직원용 템플릿이 삭제됩니다. 직원이 저장한 작업은 유지됩니다. 삭제 후에는 되돌릴 수 없습니다.'
        : '원본과 직원용 템플릿이 삭제됩니다. 직원이 저장한 작업은 유지됩니다. 삭제 후에는 되돌릴 수 없습니다.',
  );
  const cancel = actionStyle(make('button', '', T('취소')), 'neutralWeak');
  cancel.onclick = () => { if (!busy) $('dialog').close(); };
  const remove = action('삭제', async () => {
    const revision = published?.revision || 0;
    if (cloud) await cloud.deleteDesign(entry, revision);
    else await deleteLocalDesign(entry, revision);
    docs = docs.filter((doc) => doc.id !== entry.id);
    cards = cards.filter((item) => item !== card);
    $('dialog').close();
    showResults();
    $('query').focus({ preventScroll: true });
    notice('디자인을 삭제했습니다.');
  }, 'criticalSolid');
  body.querySelector('.dialog-actions').append(cancel, remove);
  cancel.focus();
}

function galleryCard(entry, published) {
  const el = make('button', 'template');
  const cover = make('span', 'cover'),
    art = make('span', 'cover-art');
  const count = make('span', 'cover-count');
  count.innerHTML = icon('stack');
  const total = entry.pageCount ?? entry.pages.length;
  count.append(total + (document.documentElement.lang === 'en' ? (total === 1 ? ' page' : ' pages') : '장'));
  cover.append(art, count);
  const line = make('span', 'template-title'),
    meta = make('small');
  if (adminPage) {
    meta.textContent = T(
      !published ? '초안' : published.isPublic || published.publicCover ? '홈 공개' : '직원 공유',
    );
    if (published) meta.className = 'published';
    badgeStyle(meta, published ? 'positive' : 'neutral');
  } else if (entry.country) meta.textContent = marketName(entry.country);
  line.append(make('b', '', entry.title), meta);
  const edit = make('span', 'open-card', T('편집하기'));
  edit.setAttribute('aria-hidden', 'true');
  edit.insertAdjacentHTML('beforeend', icon('edit'));
  cover.append(edit);
  el.append(cover, line);
  el.onclick = async () => {
    if (busy) return;
    busy = true;
    document.body.dataset.loading = 'true';
    try {
      if (section === 'shared') await editTemplate(entry, card.previewPage);
      else await openDocument(entry);
    } catch (err) {
      notice(err.message);
    } finally {
      busy = false;
      document.body.dataset.loading = 'false';
    }
  };
  const card = { title: entry.title, el };
  if (manager()) {
    const wrapper = make('div', 'admin-template');
    const remove = make('button', 'delete-design');
    remove.title = T('디자인 삭제');
    remove.setAttribute('aria-label', entry.title + ' · ' + remove.title);
    remove.innerHTML = icon('trash');
    remove.onclick = () => confirmDelete(entry, published, card);
    wrapper.append(el, remove);
    card.el = wrapper;
  }
  card.preview = async () => {
    try {
      const item = entry.pages?.[0] || {
        source: '/api/templates/' + entry.id + '/pages/0?revision=' + entry.revision,
      };
      const ready = readSource(item).then(source => pageFrom(source, item.name)).catch(() => null);
      if (item.source) card.previewPage = { source: item.source, ready };
      const page = await ready;
      if (!page) throw Error();
      const { svg, width, height } = page;
      const root = art.attachShadow({ mode: 'closed' });
      const styles = make('style');
      styles.textContent = 'svg{display:block;width:100%;height:100%;pointer-events:none}';
      root.append(styles, svg);
      const ratio = width / height;
      card.ratio =
        Math.abs(ratio - 1) < 0.005 ? 'square' : Math.abs(ratio - 0.8) < 0.005 ? 'portrait' : 'other';
      // Constrain artwork by both axes without cropping the original.
      art.style.aspectRatio = width + ' / ' + height;
      art.style.width = Math.min(100, ratio * 110) + '%';
      if (!meta.textContent)
        meta.textContent =
          card.ratio === 'square'
            ? '1:1'
            : card.ratio === 'portrait'
              ? '4:5'
              : Math.round(width) + ' × ' + Math.round(height);
    } catch {
      art.textContent = T('미리보기를 불러오지 못했습니다.');
    }
  };
  return card;
}
async function gallery(target) {
  controls.choose(null);
  await persist();
  const run = ++galleryRun;
  section = target;
  project?.controller?.abort();
  release();
  viewport.reset();
  mini.reset();
  project = null;
  shadow.replaceChildren(sheet);
  $('layer-list').replaceChildren();
  $('pages').replaceChildren();
  countryOptions();
  $('workspace').hidden = true;
  $('gallery').hidden = false;
  if (!adminPage) $('market').hidden = false;
  $('gallery-grid').replaceChildren();
  $('gallery-state').textContent = T('불러오는 중');
  $('result-count').textContent = '';
  $('catalog-caption').textContent = T(
    adminPage
      ? '디자인 원본을 등록하고 국가별 담당자에게 공유하세요.'
      : section === 'mine'
        ? '저장한 카드뉴스를 이어서 편집하세요.'
        : '국가를 선택하고 템플릿에서 문구와 사진을 바꿔 보세요.',
  );
  $('query').value = '';
  $('query').placeholder = T(section === 'mine' ? '내 작업 검색' : '템플릿 검색');
  $('shared')?.setAttribute('aria-current', String(section === 'shared'));
  $('library')?.setAttribute('aria-current', String(section === 'mine'));
  $('catalog-title').textContent = T(
    adminPage ? '템플릿 관리' : section === 'mine' ? '내 작업' : '카드뉴스 템플릿',
  );
  document.title = $('catalog-title').textContent + ' · Hanpass Design';
  filter = 'all';
  cards = [];
  for (const button of $('filters').children)
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
  const url = new URL(location.href);
  url.hash = section === 'mine' ? 'mine' : '';
  history.replaceState(null, '', url);
  window.scrollTo(0, 0);
  try {
    const shared = section === 'mine' && !canPublish() ? [] : await templateList();
    if (adminPage && cloud) void refreshCovers(shared);
    const published = new Map(shared.map((t) => [t.id, t]));
    let list = shared;
    if (section !== 'shared') {
      const stored = cloud ? await cloud.load() : JSON.parse(localStorage.getItem(storageKey) || '[]');
      list = stored.filter((doc) => {
        const role = doc.workspace || (published.has(doc.id) ? 'admin' : 'staff');
        if (doc.kind !== 'cardnews' || role !== workspace) return false;
        return adminPage || !country || doc.country === country;
      });
    }
    if (run !== galleryRun) return;
    cards = list.map((doc) => galleryCard(doc, published.get(doc.id)));
    showResults();
    let index = 0;
    async function worker() {
      while (run === galleryRun && index < cards.length) {
        const card = cards[index++];
        await card.preview();
        if (run === galleryRun && filter !== 'all') showResults();
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
  } catch (e) {
    if (run === galleryRun) $('gallery-state').textContent = e.message;
  }
}
function navigate(target) {
  if (!busy) gallery(target).catch(saveFailure);
}
$('query').oninput = showResults;
$('sort').onchange = showResults;
for (const button of $('filters').children)
  button.onclick = () => {
    filter = button.dataset.filter;
    for (const item of $('filters').children) item.setAttribute('aria-pressed', String(item === button));
    showResults();
  };
if (!adminPage) {
  $('country').onchange = () => {
    setCountry($('country').value);
    if (section === 'mine') navigate(section);
  };
  $('shared').onclick = () => navigate('shared');
  $('library').onclick = () => navigate('mine');
}
$('back').onclick = () => navigate(section);
for (const link of document.querySelectorAll('a.brand,#switch-view')) {
  link.onclick = async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (busy) return;
    try {
      await persist();
      location.assign(link.href);
    } catch (err) {
      saveFailure(err);
    }
  };
}
$('language').onchange = () => {
  document.documentElement.lang = $('language').value;
  localStorage.setItem('hanpass-cardnews-language', $('language').value);
  translateShell();
  if (!$('admin-denied').hidden) return;
  shell();
  status(lastStatus, statusError);
  if (project) render();
  else navigate(section);
};
async function saveAndWait() {
  if (!project || project.pages.some((p) => !p.svg)) throw Error(T(retryMessage));
  await persist();
  if (cloud && project.savedAt) {
    for (let n = 0; n < 100; n++) {
      if (cloud.savedRevision(project.id)) return;
      if (cloud.conflict(project.id)) break;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    throw Error(T('클라우드 저장 상태를 확인해 주세요.'));
  }
}
$('versions').onclick = () => {
  if (!project || busy) return;
  controls.choose(null);
  versions({
    modal,
    make,
    action,
    request,
    workspace,
    project,
    cloud,
    save: saveAndWait,
    async load(item) {
      return pageFrom(await window.HanpassDesignStorage.load(item.svgRef), item.name, item.svgRef);
    },
    async apply(doc, pages) {
      edits.structure(current(), pages[0]);
      for (const page of project.pages) invalidatePreview(page);
      project.pages = pages;
      project.title = doc.title;
      $('project-title').textContent = doc.title;
      selectPage(0);
      changed();
      await saveAndWait();
      notice('이전 버전을 복구했습니다.');
    },
  });
};
const viewport = navigation({
  box: $('canvas-space'),
  board: $('artboard'),
  zoom: () => zoom,
  setZoom(value) {
    zoom = value;
    resize();
    controls.position();
  },
  controls,
  active: () => !!project && !busy,
});
const mini = miniStudio({
  request, manager, get cloud(){return cloud},
  modal,
  action,
  marketName,
  async saveOriginal() {
    if (missingImages(project.pages).length) throw Error(T('연결 이미지 확인'));
    if (!project.savedAt) changed();
    await saveAndWait();
  },
  async saveEdition(region, pages) {
    const suffix = ' · ' + marketName(region);
    const doc = {
      id: crypto.randomUUID(),
      kind: 'cardnews',
      workspace,
      country: region,
      title: project.title.slice(0, 120 - suffix.length) + suffix,
      pages,
      updated: Date.now(),
    };
    if (cloud) {
      const result = await request('/api/projects/' + doc.id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: doc, revision: 0 }),
      });
      doc.updated = result.updated;
    } else {
      const commit = () => {
        const all = JSON.parse(localStorage.getItem(storageKey) || '[]');
        localStorage.setItem(storageKey, JSON.stringify([doc, ...all]));
      };
      if (navigator.locks) await navigator.locks.request(storageKey, commit);
      else commit();
    }
    return doc;
  },
  async openEdition(doc) {
    if (cloud) doc = (await cloud.load()).find((d) => d.id === doc.id);
    if (!doc) throw Error(T(retryMessage));
    if (!adminPage) {
      section = 'mine';
      setCountry(doc.country);
      countryOptions();
    }
    await openDocument(doc);
    $('dialog').close();
  },
  current,
  controls,
  snapshot,
  inspector,
  updatePage,
  selectField,
  selectPage,
  notice,
  dataURL,
  get doc() {
    return project;
  },
  get index() {
    return active;
  },
  get busy() {
    return busy;
  },
  restructure(pages, next) {
    controls.choose(null);
    edits.structure(current(), next);
    for (const p of project.pages) if (!pages.includes(p)) invalidatePreview(p);
    project.pages = pages;
    selectPage(pages.indexOf(next));
    changed();
  },
});
async function start() {
  try {
    cloud = await window.HanpassCloud;
    if (adminPage && !canPublish()) {
      location.replace('/studio?open=admin');
      return;
    }
    const url = new URL(location.href);
    if (!canPublish() && url.searchParams.get('open') === 'admin') {
      document.title = T('관리자 로그인') + ' · Hanpass';
      $('admin-denied').querySelector('strong').textContent = cloud.email;
      $('admin-denied').hidden = false;
      $('gallery').replaceChildren($('admin-denied'));
      $('gallery').hidden = false;
      $('sections').hidden = $('market').hidden = true;
      return;
    }
    if (!adminPage)
      setCountry(new URLSearchParams(location.search).get('country') ?? localStorage.getItem(countryKey()));
    shell();
    if (cloud) {
      enableReviews({cloud,admin:adminPage,request,modal,action,make,raster,filename,notice,
        async submitVersion(){
          if(project.pages.some(page=>!page.svg)||missingImages(project.pages).length)
            throw Error(T('모든 카드를 불러온 후 다시 시도해 주세요.'));
          if(!project.savedAt&&change===persisted)changed();
          await persist();
          const id=project.id;
          for(let i=0;i<40;i++){
            const revision=cloud.savedRevision(id);
            if(revision)return {project:id,revision};
            if(cloud.conflict(id))break;
            await new Promise(resolve=>setTimeout(resolve,200));
          }
          throw Error(T('클라우드 저장 상태를 확인하고 다시 요청해 주세요.'));
        }
      });
      cloud.listen((message, doc, result, source) => {
        if (project && (!source || source.id === project.id) && change === persisted)
          status(message, message.includes('충돌') || message.includes('다른 창'));
      });
    }
    if (!adminPage && /^\/studio\/planner\/?$/.test(url.pathname)) {
      const page = await starter();
      await fontReady;
      section = 'mine';
      mount({id:crypto.randomUUID(),title:T('새 카드뉴스'),country:country||undefined,pages:[page]});
      document.title = T('카드뉴스 기획') + ' · Hanpass';
      url.pathname = '/studio';
      history.replaceState(null,'',url);
    }
    const requested = !project && !adminPage && url.searchParams.get('template');
    if (requested) {
      busy = true;
      // Accept only template IDs. The API resolves the current published revision.
      const entry =
        /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requested) &&
        (cloud ? { id: requested } : (await templateList()).find((t) => t.id === requested));
      if (entry) {
        try {
          await editTemplate(entry);
          document.title = project.title + ' · Hanpass Design';
        } catch (error) {
          notice(error.message);
        }
      } else notice('템플릿을 다시 불러와 주세요.');
      busy = false;
      url.searchParams.delete('template');
      history.replaceState(null, '', url);
    }
    if (!project) await gallery(section);
    $('desk').setAttribute('aria-busy', 'false');
  } catch (e) {
    const body = modal(
      '작업을 불러오지 못했습니다.',
      '<p class="error"></p><div class="dialog-actions"></div>',
    );
    dialogError(e);
    body.querySelector('.dialog-actions').append(action('다시 불러오기', () => location.reload()));
  }
}
start();
