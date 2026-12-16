import { reviewCopy } from './creative.js';
import { editableLines, applyTranslations } from './reflow.js';
import { isLocked } from '../canvas-controls.js';
import { visibleItems } from './geometry.js';
import { palette, safeArea } from './artwork.js';
import { T } from '../card-language.js';

import { glossary } from './phrases.js';
export { glossary };
const locales = ['ko', 'en', 'vi', 'mn'];
export function safety(box, board, insets) {
  const d = [box.top - board.top, board.right - box.right, board.bottom - box.bottom, box.left - board.left];
  if (d.some((n) => n < -1)) return '문구 잘림';
  return d.some((n, i) => n + 1 < ((i % 2 ? board.width : board.height) * insets[i]) / 100)
    ? '안전 여백 확인'
    : null;
}

export function checkTools(ctx, host, { html, button, row, heading, hint }) {
  const page = ctx.current(),
    svg = page.svg;
  const entries = visibleItems(svg);
  const copy = entries.filter((el) => el.localName === 'text' && !isLocked(el));
  heading('다국어 문구');
  const languages = row(host, 'locale-row');
  const selectors = [0, 1].map((i) => {
    const s = html('select', 'studio-select');
    s.setAttribute('aria-label', T(i ? '번역 언어' : '원문 언어'));
    ['한국어', 'English', 'Tiếng Việt', 'Монгол'].forEach((v, n) => s.add(new Option(v, locales[n])));
    languages.append(s);
    if (!i) languages.append('→');
    return s;
  });
  const [from, to] = selectors;
  from.value = copy.some((el) => /[가-힣]/.test(el.textContent)) ? 'ko' : 'vi';
  to.value = from.value === 'ko' ? 'vi' : 'en';
  const lines = html('div', 'translation-lines');
  const message = html('p', 'mini-hint');
  const getRows = () => editableLines(svg);
  let rows = [];
  function reset() {
    lines.replaceChildren();
    rows = getRows();
    for (const item of rows) {
      const l = html('label');
      l.textContent = item.original;
      const input = html('textarea');
      input.placeholder = T('번역문 입력');
      input.rows = 2;
      input.dir = 'auto';
      item.input = input;
      l.append(input);
      lines.append(l);
    }
    message.textContent = T(
      rows.length ? '비워 둔 줄은 원문을 유지합니다.' : '번역할 수 있는 문구가 없습니다.',
    );
  }
  reset();
  const auto = button(
    '문구집 적용',
    () => {
      if (from.value === to.value) {
        message.textContent = T('다른 언어를 선택해 주세요.');
        return;
      }
      const pending = rows.filter(
        (r) => !r.input.value.trim() && r.original.trim() && !/^\d+$/.test(r.original.trim()),
      );
      if (!pending.length) {
        message.textContent = T('입력한 번역문을 먼저 확인해 주세요.');
        return;
      }
      for (const item of pending) {
        const value = glossary(item.original, from.value, to.value);
        if (value) item.input.value = value;
      }
      message.textContent = T(
        pending.some((r) => !r.input.value)
          ? '문구집에 없는 줄은 직접 입력해 주세요.'
          : '번역문을 검토한 뒤 적용하세요.',
      );
    },
    'globe',
  );
  const apply = button('한 번에 적용', () => {
    if (ctx.busy || ctx.current() !== page) return;
    const fresh = getRows();
    if (
      fresh.length !== rows.length ||
      !rows.every(
        (r, i) =>
          r.run === fresh[i].run &&
          r.original === fresh[i].original &&
          r.run.isConnected &&
          !isLocked(r.run.parentElement),
      )
    ) {
      message.textContent = T('원문이 변경되었습니다. 도구를 다시 열어 주세요.');
      return;
    }
    const edits = rows.filter((r) => r.input.value.trim() && r.input.value !== r.original);
    if (!edits.length) return;
    ctx.controls.choose(null);
    ctx.snapshot();
    applyTranslations(
      svg,
      edits.map(({ run, input }) => ({ run, value: input.value })),
    );
    ctx.inspector();
    ctx.updatePage();
    const previous = from.value;
    from.value = to.value;
    to.value = previous;
    reset();
    message.textContent = T('현재 카드에 적용했습니다. 되돌리기로 복구할 수 있어요.');
  });
  apply.classList.add('primary-tool');
  from.onchange = to.onchange = () => {
    if (rows.some((r) => r.input.value)) message.textContent = T('입력한 번역문을 먼저 확인해 주세요.');
  };
  auto.disabled = apply.disabled = !rows.length;
  const actions = row(host);
  actions.append(auto, apply);
  host.append(message, lines);
  hint('한패스 문구집과 일치하는 문장만 빈칸에 채웁니다.');
  reviewCopy(ctx, host, { html, button, row, heading, hint });
  heading('디자인 검사');
  const result = html('div', 'check-results');
  const check = button(
    '현재 카드 검사',
    async () => {
      check.disabled = true;
      result.replaceChildren();
      const board = svg.getBoundingClientRect();
      const base = svg.querySelector(':scope > [data-part="base"]');
      const safe = safeArea(page.height, page.width);
      const warn = (title, el, detail = '') => {
        const msg = html('button', 'check-item', title);
        if (detail) {
          const sub = html('span');
          sub.textContent = detail;
          msg.append(sub);
        }
        if (el && !isLocked(el)) msg.onclick = () => ctx.controls.choose(el);
        else msg.disabled = true;
        result.append(msg);
      };
      try {
        if (base && !palette.includes(base.getAttribute('fill')?.toLowerCase()))
          warn('기본 팔레트 외 배경색');
        if (base && !svg.querySelector(':scope > [data-part="logo"]')) warn('로고 또는 심볼 확인');
        for (const el of visibleItems(svg)) {
          if (!result.isConnected) return;
          if (el.localName === 'text') {
            const issue = safety(el.getBoundingClientRect(), board, safe);
            if (issue) warn(issue, el, el.textContent.slice(0, 45));
            if (
              [...el.querySelectorAll('[data-line-size]')].some(
                (t) => parseFloat(getComputedStyle(t).fontSize) < Number(t.dataset.lineSize) * 0.65,
              )
            )
              warn('번역 후 글자 크기 확인', el, el.textContent.slice(0, 45));
          }
          if (el.localName !== 'image') continue;
          const src = el.getAttribute('href');
          if (!src?.startsWith('data:image/')) {
            warn('연결 이미지 확인', el);
            continue;
          }
          const image = new Image();
          image.src = src;
          try {
            await image.decode();
          } catch {
            warn('사진 읽기 실패', el);
            continue;
          }
          const m = el.getScreenCTM();
          if (!m) continue;
          const width = (el.width.baseVal.value * Math.hypot(m.a, m.b) * page.width) / board.width;
          const height = (el.height.baseVal.value * Math.hypot(m.c, m.d) * page.height) / board.height;
          const scale = el.getAttribute('preserveAspectRatio')?.includes('slice') ? Math.max : Math.min;
          if (scale(width / image.naturalWidth, height / image.naturalHeight) > 1.01)
            warn('사진 해상도 확인', el, image.naturalWidth + ' × ' + image.naturalHeight + ' px');
        }
        if (!result.childElementCount) result.append(html('p', 'mini-hint', '확인할 항목이 없습니다.'));
      } finally {
        check.disabled = false;
      }
    },
    'eye',
  );
  row(host).append(check);
  host.append(result);
  hint('문구 잘림, 안전 여백, 사진 해상도와 기본 시안의 브랜드 표시를 확인합니다.');
}
