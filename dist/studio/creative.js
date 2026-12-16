import { briefPhrases } from './phrases.js';
import { T } from '../card-language.js';
import { artwork, paintBase, layout, placeLine, palette } from './artwork.js';
import { applyTranslations, editableLines, balance } from './reflow.js';
import { visibleItems } from './geometry.js';
import { serialize } from '../card-svg.js';

export function localNotes(lines) {
  const hints = new Set();
  for (const s of lines) {
    if (
      /(무조건|100\s*%\s*(보장|확실)|손실 없|원금 보장|수익 보장|guaranteed|risk.free|cam kết 100%)/i.test(s)
    )
      hints.add('보장·단정 표현의 근거를 확인하세요.');
    if (/(최고|유일|최저|업계\s*1위|최초|가장 저렴|cheapest|best rate)/i.test(s))
      hints.add('비교 우위 표현은 기준과 근거가 필요합니다.');
    if (/(무료|(?<![0-9,])0\s*원|혜택|캐시백|면제|free transfer|miễn phí)/i.test(s))
      hints.add('적용 대상과 기간, 예외 조건을 확인하세요.');
    if (/(환율|exchange rate|tỷ giá|ханш)/i.test(s)) hints.add('환율의 출처와 기준 시각을 확인하세요.');
    for (const [word, fix] of [
      ['수숫료', '수수료'],
      ['송금액을을', '송금액을'],
      ['할수', '할 수'],
      ['받을수', '받을 수'],
      ['되요', '돼요'],
      ['됬', '됐'],
      ['캐쉬백', '캐시백'],
      ['한페스', '한패스'],
    ])
      if (s.includes(word)) hints.add(word + ' → ' + fix);
    if (/(\S+)\s+\1(?=\s|$)/u.test(s)) hints.add('반복된 단어를 확인하세요.');
  }
  return [...hints];
}
export function draftFromBrief(brief) {
  const lines = brief
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const topic = lines.shift() || '한패스';
  const rest = lines.join(' ');
  const korean = /[가-힣]/.test(brief);
  const pair = balance([topic, ''], (s) => Array.from(s).length);
  const language = korean ? 0 : /[а-яөү]/i.test(brief) ? 3 : /[ăâđêôơưẠ-ỹ]/i.test(brief) ? 2 : 1;
  const steps = briefPhrases.map((entry) => entry[language]);
  return [
    [pair[0], pair[1] || steps[0], pair[1] ? steps[0] : 'Hanpass'],
    [steps[1], steps[2], rest || steps[3]],
    [steps[4], steps[5], steps[6]],
  ];
}
export function changedFigures(source, result) {
  const extract = (lines) =>
    lines
      .join(' ')
      .normalize('NFKC')
      .match(/\d+(?:[.,]\d+)*%?|(?<=\d)\s*원|KRW|VND|MNT|USD|₩|₮|₫|\$/gi)
      ?.map((s) => s.trim().toUpperCase())
      .sort() || [];
  return JSON.stringify(extract(source)) !== JSON.stringify(extract(result));
}
export function reviewCopy(ctx, host, { html, button, row, heading, hint }) {
  heading('광고 문구 검사');
  const result = html('div', 'copy-alerts');
  const page = ctx.current();
  const lines = () =>
    visibleItems(page.svg)
      .filter((el) => el.localName === 'text')
      .map((el) =>
        Array.from(el.childNodes, (n) => n.textContent)
          .join(' ')
          .trim(),
      )
      .filter(Boolean);
  const show = (notes) => {
    result.replaceChildren();
    for (const note of notes.length ? notes : ['검출된 항목이 없습니다.'])
      result.append(html('p', 'mini-hint', note));
  };
  const actions = row(host);
  actions.append(button('기본 검사', () => show(localNotes(lines()))));
  host.append(result);
  hint('자주 틀리는 단어와 광고 표현을 찾습니다. 게시 전 담당자의 검토가 필요합니다.');
}
const designs = [
  [0, 4, 1],
  [4, 5, 2],
  [1, 1, 3],
];
function makeCard(copy, variant, index, height, photos) {
  const [bg, mode, line] = designs[variant];
  const card = artwork(0, height, photos);
  card.name = copy.filter(Boolean).join(' ').slice(0, 85) || T('카드') + ' ' + (index + 1);
  const { svg } = card;
  layout(svg, index === 1 ? 2 : mode, photos, index === 2);
  placeLine(svg, line);
  paintBase(svg, palette[bg]);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;visibility:hidden;left:-20000px';
  box.attachShadow({ mode: 'open' }).append(svg);
  document.body.append(box);
  try {
    applyTranslations(
      svg,
      editableLines(svg).map(({ run }, i) => ({ run, value: copy[i] || '\u200b' })),
    );
  } finally {
    svg.remove();
    box.remove();
  }
  return card;
}
export function compose(ctx, { html, button, resources, size, canChangePages }) {
  if (!canChangePages()) return;
  ctx.controls.choose(null);
  const doc = ctx.doc;
  const body = ctx.modal(
    '카드뉴스 기획',
    '<label class="dialog-field">기획 문구<textarea class="brief" maxlength="800" rows="3" placeholder="첫 줄에 주제, 다음 줄에 대상과 혜택을 적어 주세요."></textarea></label><div class="brief-actions"></div><p role="status" class="mini-hint"></p><div class="draft-grid"></div><div class="draft-lines"></div><p class="error" role="alert"></p><div class="dialog-actions"></div>',
  );
  const input = body.querySelector('.brief'),
    buttons = body.querySelector('.brief-actions'),
    message = body.querySelector('[role=status]'),
    grid = body.querySelector('.draft-grid'),
    details = body.querySelector('.draft-lines'),
    error = body.querySelector('.error');
  let photos,
    variant = 0,
    copy,
    revision = 0,
    delay;
  const add = ctx.action('카드 3장 추가', async () => {
    if (doc !== ctx.doc || doc.pages.length > 97)
      throw Error(T('한 카드뉴스에는 최대 100장의 아트보드를 넣을 수 있습니다.'));
    const pages = copy.map((words, i) => makeCard(words, variant, i, size, photos));
    const next = doc.pages.slice();
    next.splice(ctx.index + 1, 0, ...pages);
    ctx.restructure(next, pages[0]);
    document.getElementById('dialog').close();
  });
  add.disabled = true;
  body.querySelector('.dialog-actions').append(add);
  function preview() {
    if (!grid.isConnected || !copy) return;
    grid.replaceChildren();
    designs.forEach((_, n) => {
      const btn = button(['블루', '화이트', '네이비'][n], () => {
        variant = n;
        [...grid.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n));
      });
      btn.setAttribute('aria-pressed', n === variant);
      const pic = html('img');
      pic.alt = '';
      const url = URL.createObjectURL(
        new Blob([serialize(makeCard(copy[0], n, 0, size, photos).svg)], { type: 'image/svg+xml' }),
      );
      pic.onload = pic.onerror = () => URL.revokeObjectURL(url);
      pic.src = url;
      btn.prepend(pic);
      grid.append(btn);
    });
    const lines = copy.flat();
    const notes = localNotes(lines);
    if (changedFigures([input.value], lines)) notes.unshift('기획 문구와 숫자 또는 통화가 다릅니다.');
    error.textContent = notes.map(T).join(' ');
    add.disabled = copy.some((card) => !card.some((v) => v.trim()));
  }
  async function generate() {
    if (!input.value.trim()) return input.focus();
    const brief = input.value.trim(),
      token = ++revision;
    buttons.inert = true;
    details.inert = true;
    add.disabled = true;
    error.textContent = '';
    message.textContent = T('시안을 준비하고 있습니다.');
    try {
      photos = await resources();
      const next = draftFromBrief(brief);
      if (!body.contains(grid) || token !== revision) return;
      copy = next;
      message.textContent = T('표지 스타일을 선택하고 세 장의 문구를 검토하세요.');
      details.replaceChildren();
      copy.forEach((words, i) => {
        const group = html('details', 'country-copy');
        group.open = i === 0;
        group.append(html('summary', null, ['01 · 표지', '02 · 상세', '03 · 마무리'][i]));
        words.forEach((s, j) => {
          const field = html('textarea');
          field.rows = 1;
          field.value = s;
          field.dir = 'auto';
          field.setAttribute('aria-label', T('카드') + ' ' + (i + 1) + ' · ' + (j + 1));
          field.oninput = () => {
            words[j] = field.value;
            add.disabled = true;
            clearTimeout(delay);
            delay = setTimeout(preview, 250);
          };
          group.append(field);
        });
        details.append(group);
      });
      preview();
    } catch (e) {
      if (token === revision) {
        error.textContent = T(e.message);
        message.textContent = '';
        if (copy) add.disabled = false;
      }
    } finally {
      buttons.inert = false;
      details.inert = false;
    }
  }
  input.oninput = () => {
    revision++;
    copy = null;
    grid.replaceChildren();
    details.replaceChildren();
    add.disabled = true;
    message.textContent = error.textContent = '';
  };
  const build = button('시안 3개 보기', generate, 'stack');
  build.classList.add('primary-tool');
  buttons.append(build);
  input.focus();
}
