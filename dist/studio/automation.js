import { T } from '../card-language.js';
import { serialize } from '../card-svg.js';
import { isLocked } from '../canvas-controls.js';
import { visibleItems } from './geometry.js';
import { artwork, layout, paintBase, palette, placeLine } from './artwork.js';
import { editableLines, applyTranslations } from './reflow.js';
import { editions } from './editions.js';
import { seedAudit, showAudit, trackNotice } from './audit.js';

export function suggest(count, length, images, tall) {
  if (count > 4 || length > 60)
    return {
      reason: '문구가 많아 가독성 중심의 구성을 추천합니다.',
      options: [
        [1, 4, 0],
        [2, 1, 2],
      ],
    };
  if (images > 1)
    return {
      reason: '여러 사진을 함께 보여 주는 구성을 추천합니다.',
      options: [
        [5, 4, 2],
        [4, 0, 1],
      ],
    };
  if (tall)
    return {
      reason: '세로 공간을 활용한 구성을 추천합니다.',
      options: [
        [4, 1, 3],
        [3, 5, 1],
      ],
    };
  return {
    reason: '짧은 제목에 어울리는 한 컷 구성을 추천합니다.',
    options: [
      [1, 0, 1],
      [2, 5, 3],
    ],
  };
}

export async function automation(
  ctx,
  host,
  { html, button, row, heading, hint, resources, insert, size, canChangePages, openComposer },
) {
  const page = ctx.current();
  const { svg } = page;
  const plan = button('기획 문구로 시작', openComposer, 'spark');
  plan.classList.add('brief-open');
  host.append(plan);
  heading('국가별 시안');
  hint('전체 카드를 번역하고 국가별로 따로 저장합니다.');
  const create = button(
    '국가별 시안 만들기',
    () => {
      if (!canChangePages()) return;
      ctx.controls.choose(null);
      editions(ctx, { html, button });
    },
    'globe',
  );
  create.classList.add('primary-tool');
  row(host).append(create);
  heading('추천 레이아웃');
  const lines = editableLines(svg).map(({ original }) => original);
  const photos = visibleItems(svg)
    .filter((el) => el.localName === 'image' && !isLocked(el))
    .map((el) => el.getAttribute('href'))
    .filter((v) => v?.startsWith('data:image/'));
  const { reason, options } = suggest(lines.length, lines.join('').length, photos.length, size === 1920);
  hint(reason);
  const grid = html('div', 'presets');
  host.append(grid);
  hint('최대 세 줄로 새 표지를 추가합니다. 원본 카드는 유지됩니다.');
  heading('금액·고지 검토');
  const list = html('div', 'audit-list');
  host.append(list);
  showAudit(ctx, host);
  hint('금액, 환율, 수수료, 고지 문구의 변경을 표시합니다. 자동 검사는 누락될 수 있어요.');
  row(host).append(
    button('선택 문구를 필수 고지로', () => {
      const el = ctx.controls.selected;
      if (ctx.busy || el?.localName !== 'text' || isLocked(el))
        return ctx.notice('문구를 먼저 선택해 주세요.');
      if (el.dataset.required) return ctx.notice('이미 필수 고지로 지정했습니다.');
      ctx.snapshot();
      if (!trackNotice(svg, el)) return;
      ctx.updatePage();
      ctx.notice('필수 고지로 지정했습니다.');
    }),
  );
  row(host).append(
    button('현재 카드를 비교 기준으로', () => {
      if (ctx.busy) return;
      ctx.snapshot();
      seedAudit(svg, true);
      ctx.updatePage();
      ctx.notice('비교 기준을 저장했습니다.');
    }),
  );
  const defaults = await resources();
  if (!grid.isConnected) return;
  const pictures = defaults.map((photo, i) => photos[i] || photo);
  // A single photo belongs in whichever silhouette the recommendation uses.
  if (photos.length === 1) pictures.fill(photos[0]);
  for (const [mode, bg, style] of options) {
    const name =
      ['', 'ㅎ', 'ㅍ', 'ㅅ', 'ㅎㅍㅅ', 'ㅎㅍ'][mode] +
      ' · ' +
      T(['블루', '네이비', '', '', '화이트', '스카이'][bg]);
    const cover = artwork(0, size, pictures);
    cover.name = name;
    layout(cover.svg, mode, pictures);
    placeLine(cover.svg, style);
    paintBase(cover.svg, palette[bg]);
    const box = html('div');
    box.style.cssText = 'position:fixed;visibility:hidden;left:-20000px';
    box.attachShadow({ mode: 'open' }).append(cover.svg);
    document.body.append(box);
    try {
      applyTranslations(
        cover.svg,
        editableLines(cover.svg).map(({ run }, i) => ({ run, value: lines[i] || '\u200b' })),
      );
    } finally {
      box.remove();
      cover.svg.remove();
    }
    const option = button(name, () => insert(cover));
    const img = html('img');
    img.alt = '';
    const url = URL.createObjectURL(new Blob([serialize(cover.svg)], { type: 'image/svg+xml' }));
    img.onload = img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
    option.prepend(img);
    grid.append(option);
  }
}
