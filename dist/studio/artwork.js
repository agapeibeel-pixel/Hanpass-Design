import { reflowArtwork, undoPlacement } from './responsive.js';
// Each card is an ordinary, self-contained SVG, including its original photos.
// Only program-created artwork receives these hooks. Imports still go through clean().
const ns = 'http://www.w3.org/2000/svg';
export const palette = ['#114cd1', '#030c25', '#124acb', '#124cd2', '#ffffff', '#e6efff'];
export const masks = [
  'M340 0H0V78H27.027C9.927 104.519 0 136.1 0 170C0 263.888 76.112 340 170 340C263.888 340 340 263.888 340 170C340 136.1 330.073 104.519 312.973 78H340Z',
  'M340 0H0V78H25.943V262H0V340H340V262H314.058V78H340Z',
  'M340 340H0L75.35 0H264.569Z',
];
export const presets = [
  ['서비스 소개', '한국에서 베트남으로', '마음을 보내요', '한패스 해외송금 가이드', 0, 4, 0],
  ['해외 송금', '가까워지는 거리,', '이어지는 마음', '해외송금 시작하기', 2, 1, 1],
  ['상시 서비스', '언제 어디서나', '함께하는 한패스', '일상 속 금융 이야기', 4, 5, 2],
  ['브랜드 스토리', '당신의 일상에', '한 걸음 더 가까이', '한패스 이야기', 1, 2, 3],
  ['생활 팁', '한국 생활의 시작', '무엇이 필요할까요?', '처음 만나는 한패스', 5, 3, 0],
  ['베트남어 시안', 'Từ Hàn Quốc đến', 'Việt Nam', 'Gửi trọn yêu thương', 3, 1, 2],
  ['첫 송금 준비', '처음 보내는 송금', '무엇이 필요할까요?', '송금 전 체크리스트', 1, 5, 1],
  ['수취 정보', '받는 분의 정보', '한 번 더 확인해요', '이름과 계좌번호 확인하기', 4, 2, 3],
  ['환율 안내', '오늘의 환율', '어디서 확인할까요?', '한패스 앱 이용 가이드', 0, 1, 1],
  ['송금 내역', '지난 송금 내역을', '다시 보고 싶다면', '거래 내역 확인하기', 5, 3, 2],
  [
    '송금 순서',
    '해외송금',
    '세 단계로 알아봐요',
    '처음 이용하는 분을 위한 안내',
    4,
    0,
    0,
    ['받는 국가와 금액 선택', '수취인 정보 입력', '최종 금액과 수수료 확인'],
  ],
  [
    '송금 전 확인',
    '보내기 전에',
    '꼭 확인하세요',
    '한패스 해외송금',
    0,
    0,
    0,
    ['받는 분의 영문 이름', '은행과 계좌번호', '최종 수취 금액'],
  ],
  ['카드 소개', '일상에 더 가까이', '한패스 카드', '카드 서비스 살펴보기', 4, 3, 1],
  ['월렛 안내', '내 손안의 지갑', '한패스 월렛', '월렛 이용 방법 알아보기', 1, 1, 2],
  ['혜택 안내', '나를 위한 혜택', '어디서 확인할까요?', '한패스 앱에서 확인하세요', 0, 2, 3],
  ['사용 내역', '이번 달에는', '어디에 썼을까요?', '결제 내역 살펴보기', 5, 5, 0],
  [
    '결제 체크',
    '카드 결제 전',
    '체크리스트',
    '안전한 카드 사용을 위한 팁',
    1,
    0,
    0,
    ['카드 사용 가능 여부', '결제할 금액과 통화', '월렛 잔액'],
  ],
  [
    '분실 대응',
    '카드를 잃어버렸다면',
    '이렇게 하세요',
    '빠른 대처가 중요해요',
    4,
    0,
    0,
    ['카드사에 분실 신고', '최근 사용 내역 확인', '재발급 방법 문의'],
  ],
  ['친구 초대', '친구와 함께하는', '한패스 이야기', '친구에게 한패스를 소개해 보세요', 0, 5, 2],
  ['소식 예고', '곧 만나요', '새로운 한패스 소식', '자세한 내용은 다음 카드에서', 1, 3, 1],
  [
    '참여 안내',
    '이벤트 참여 전',
    '꼭 읽어주세요',
    '세 가지 확인 사항',
    5,
    0,
    0,
    ['참여 기간과 대상', '참여 방법과 유의 사항', '발표 일정과 확인 방법'],
  ],
  ['고객 설문', '여러분의 의견을', '들려주세요', '한패스 서비스 만족도 조사', 4, 1, 2],
  ['감사 인사', '함께해 주셔서', '감사합니다', '한패스가 전하는 마음', 1, 4, 0],
  ['이벤트 공지', '이번 달 이벤트', '무엇이 있을까요?', '앱에서 소식을 만나보세요', 3, 2, 1],
  [
    '금융 사기 예방',
    '수상한 전화',
    '잠깐 멈추세요',
    '금융 사기 예방 안내',
    1,
    0,
    0,
    ['모르는 링크는 열지 않기', '인증번호는 알려주지 않기', '공식 연락처로 확인하기'],
  ],
  ['안전한 로그인', '내 계정은', '내가 지켜요', '계정 보안 가이드', 0, 3, 3],
  [
    '출국 준비',
    '떠나기 전에',
    '챙겨야 할 것들',
    '해외여행 준비 가이드',
    5,
    0,
    0,
    ['여권 유효 기간', '결제 수단과 현지 통화', '현지 비상 연락처'],
  ],
  ['한국 생활', '한국에서의 하루', '더 편리하게', '한패스와 함께하는 생활 팁', 4, 4, 0],
  ['새해 목표', '올해의 목표를', '함께 세워봐요', '나만의 금융 계획 만들기', 0, 1, 2],
  ['상담 안내', '어려운 점이', '있으신가요?', '한패스 고객센터 이용 가이드', 5, 2, 1],
];
export function node(tag, attrs = {}, text) {
  const el = document.createElementNS(ns, tag);
  for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, val);
  if (text != null) el.textContent = text;
  return el;
}
export function safeArea(height, width = 1080) {
  return height / width > 1.6 ? [14, 8, 19, 8] : [6, 8, 6, 8];
}
function region(svg) {
  const { x, y, width: w, height: h } = svg.viewBox.baseVal;
  const [t, , b] = safeArea(h, w);
  return { x, y, w, h, top: y + (h * t) / 100, bottom: y + h * (1 - b / 100) };
}
function dark(svg) {
  const hex = svg.querySelector(':scope > [data-part="base"]')?.getAttribute('fill') || '#ffffff';
  const [r, g, b] =
    hex
      .slice(1)
      .match(/../g)
      ?.map((k) => parseInt(k, 16)) || [];
  return r * 0.299 + g * 0.587 + b * 0.114 < 155;
}
export function paintBase(svg, color) {
  let rect = svg.querySelector(':scope > [data-part="base"]');
  const { x, y, w, h } = region(svg);
  if (!rect) {
    rect = node('rect', { 'data-part': 'base', x, y, width: w, height: h });
    svg.prepend(rect);
  }
  rect.setAttribute('fill', color);
  for (const el of svg.querySelectorAll('[data-ink]')) {
    if (el.closest('[data-locked="true"]')) continue;
    const orig = el.getAttribute('data-ink');
    if (/^#[a-f0-9]{6}$/i.test(orig)) el.setAttribute('fill', dark(svg) ? '#ffffff' : orig);
  }
}
let brand;
export async function loadBrand() {
  if (brand) return;
  const res = await fetch('/intro/hanpass.svg');
  if (!res.ok) throw Error('로고를 불러올 수 없습니다.');
  const logo = new DOMParser().parseFromString(await res.text(), 'image/svg+xml');
  brand = [...logo.querySelectorAll('path')].map((p) => [p.getAttribute('d'), p.getAttribute('fill')]);
}
export function placeBrand(svg, mode, position = 2) {
  // Reserve a top row when moving the logo above preset copy.
  const previous = svg.querySelector(':scope > [data-part="logo"]');
  const topNow = mode && position < 2,
    topBefore = previous && Number(previous.dataset.position) < 2;
  if (Boolean(topNow) !== Boolean(topBefore)) {
    for (const text of svg.querySelectorAll(':scope > text[data-part="heading"]')) {
      if (text.hasAttribute('data-locked')) continue;
      for (const el of [text, ...text.querySelectorAll('tspan[y]')]) {
        if (el.hasAttribute('y') && Number.isFinite(Number(el.getAttribute('y'))))
          el.setAttribute('y', Number(el.getAttribute('y')) + (topNow ? 72 : -72));
      }
    }
  }
  previous?.remove();
  if (!mode) return;
  const { x, w, top, bottom } = region(svg);
  const symbol = mode === 2,
    width = w * (symbol ? 0.1 : 0.205),
    scale = width / (symbol ? 1655 : 5430);
  const px = x + (position % 2 ? w * 0.915 - width : w * 0.085);
  const py = position < 2 ? top + w * 0.018 : bottom - w * 0.057;
  const group = node('g', {
    'data-part': 'logo',
    'data-variant': mode,
    'data-position': position,
    transform: 'translate(' + px + ' ' + py + ') scale(' + scale + ')',
  });
  for (const [d, ink] of brand.slice(symbol ? -2 : 0))
    group.append(node('path', { d, 'data-ink': ink, fill: dark(svg) ? '#ffffff' : ink }));
  svg.append(group);
}
export function placeLine(svg, style) {
  svg.querySelector(':scope > [data-part="line"]')?.remove();
  if (!style) return;
  const { x, w, top, bottom } = region(svg);
  const g = node('g', {
    'data-part': 'line',
    'data-variant': style,
    transform: 'translate(' + x + ' ' + (top + (bottom - top) * 0.63) + ') scale(' + w / 1080 + ')',
    stroke: dark(svg) ? '#c3deff' : '#114cd1',
    'stroke-width': 4,
    fill: 'none',
    opacity: 0.72,
  });
  if (style === 1)
    g.append(node('circle', { cx: 540, cy: 0, r: 326, fill: '#86b8ff', 'fill-opacity': 0.24 }));
  if (style === 2)
    g.append(node('path', { d: 'M-30 210Q300 -370 540 0T1110 -210', 'stroke-dasharray': '12 14' }));
  if (style === 3) g.append(node('path', { d: 'M-5 240L374 -48H710L1086 -280' }));
  const base = svg.querySelector(':scope > [data-part="base"]');
  if (base) base.after(g);
  else svg.prepend(g);
}
// Normalized centres within the photo area. Equal sizes preserve the crossbar thickness.
export function positions(mode) {
  if (mode === 4)
    return [
      [2, 0.46, 0.72, 0.36],
      [0, 0.285, 0.31, 0.4],
      [1, 0.715, 0.455, 0.4],
    ];
  if (mode === 5)
    return [
      [0, 0.27, 0.38, 0.37],
      [1, 0.73, 0.62, 0.37],
    ];
  return mode ? [[mode - 1, 0.5, 0.5, 0.62]] : [];
}
export function frame(index, x, y, size, src, solid = false) {
  const key = 'clip-' + crypto.randomUUID();
  const g = node('g', {
    'data-part': 'frame',
    'data-variant': index,
    transform: 'translate(' + x + ' ' + y + ') scale(' + size / 340 + ')',
  });
  const clip = node('clipPath', { id: key });
  clip.append(node('path', { d: masks[index] }));
  const group = node('g', { 'clip-path': 'url(#' + key + ')' });
  const img = node('image', {
    'data-name': 'ㅎㅍㅅ'[index] + ' 사진',
    width: 340,
    height: 340,
    preserveAspectRatio: 'xMidYMid slice',
    href: src,
  });
  const shade = node('path', { d: masks[index], fill: '#89b7ff', opacity: 0.56 });
  if (solid) img.setAttribute('display', 'none');
  else shade.setAttribute('display', 'none');
  group.append(shade, img);
  g.append(clip, group);
  return g;
}
export function layout(svg, mode, photos, solid = false) {
  const old = svg.querySelector(':scope > [data-part="layout"]');
  const slots = [...(old?.querySelectorAll('[data-part="frame"]') || [])];
  const g = node('g', { 'data-part': 'layout', 'data-variant': mode });
  const { x, w, top, bottom } = region(svg),
    unit = w / 1080;
  const start = top + Math.min(420 * unit, (bottom - top) * 0.43);
  const available = bottom - start - 90 * unit;
  for (const [idx, cx, cy, f] of positions(mode)) {
    const d = Math.min(w * f, available * (mode === 4 ? 0.59 : mode === 5 ? 0.68 : 0.96));
    const prev = slots.find((el) => Number(el.dataset.variant) === idx)?.querySelector('image');
    const item = frame(
      idx,
      x + w * cx - d / 2,
      start + available * cy - d / 2,
      d,
      prev?.getAttribute('href') || photos[idx],
      solid,
    );
    if (prev) {
      for (const k of ['transform', 'data-locked'])
        if (prev.hasAttribute(k)) item.querySelector('image').setAttribute(k, prev.getAttribute(k));
    }
    g.append(item);
  }
  if (old) old.replaceWith(g);
  else svg.insertBefore(g, svg.querySelector(':scope > text, :scope > [data-part="logo"]'));
}
export function label(x, y, title, size, words, ink) {
  const el = node('text', {
    x,
    y,
    'data-name': title,
    'font-family': 'Pretendard, sans-serif',
    'font-weight': size >= 64 ? 800 : 550,
    'font-size': size,
    fill: ink,
    'text-anchor': 'start',
  });
  words.forEach((word, i) => el.append(node('tspan', { x, y: y + i * size * 1.15 }, word)));
  return el;
}
export function artwork(index, height, photos) {
  const [name, a, b, desc, bg, mode, line, steps] = presets[index] || ['빈 카드'];
  const svg = node('svg', { width: 1080, height, viewBox: '0 0 1080 ' + height });
  paintBase(svg, palette[bg ?? 4]);
  if (index >= 0) {
    const { top } = region(svg),
      size = Math.min(height === 1080 ? 78 : 90, Math.floor(890 / Math.max(a.length, b.length)));
    const headline = label(92, top + size + 8, '제목', size, [a, b], '#030c25');
    const subtitle = label(92, top + size * 2.15 + 96, '설명', 40, [desc], '#030c25');
    for (const t of [headline, subtitle]) {
      t.dataset.ink = '#030c25';
      t.dataset.part = 'heading';
    }
    // Allow translations to fill the approved text column, not just the
    // shorter Korean sample's ink width. Imported SVGs keep their own metrics.
    for (const t of [headline, subtitle])
      for (const line of t.children) {
        line.dataset.lineWidth = '896';
        line.dataset.lineSize = t.getAttribute('font-size');
      }
    svg.append(headline, subtitle);
    paintBase(svg, palette[bg]);
    placeLine(svg, line);
    layout(svg, mode, photos);
    if (Array.isArray(steps)) {
      const { bottom } = region(svg);
      const y0 = top + size * 2.15 + 176;
      const pitch = Math.min((bottom - y0 - 92) / 3, 208);
      steps.forEach((step, n) => {
        const y = y0 + n * pitch;
        const ink = dark(svg) ? '#ffffff' : '#030c25';
        const shade = node('rect', {
          'data-part': 'shape',
          'data-name': '항목 배경',
          x: 92,
          y,
          width: 896,
          height: pitch - 18,
          rx: 22,
          fill: dark(svg) ? '#ffffff' : '#114cd1',
          opacity: dark(svg) ? 0.14 : 0.08,
        });
        shade.dataset.ink = '#114cd1';
        const num = label(132, y + pitch * 0.55, '번호', 49, ['0' + (n + 1)], ink);
        const text = label(240, y + pitch * 0.55, '항목', 44, [step], ink);
        const id = crypto.randomUUID();
        for (const el of [shade, num, text]) el.dataset.link = id;
        num.setAttribute('font-weight', 800);
        if (!dark(svg)) num.setAttribute('fill', '#114cd1');
        num.dataset.ink = '#114cd1';
        text.dataset.ink = '#030c25';
        svg.append(shade, num, text);
      });
    }
    placeBrand(svg, 1);
  }
  return { svg, width: 1080, height, name, ref: null, url: null };
}

// Keep artwork in its original coordinate space. Repeated format changes must
// never scale down a previously padded canvas or stretch imported text.
export function fitBounds([x, y, w, h], height) {
  const width = Math.max(w, (h * 1080) / height),
    extent = (width * height) / 1080;
  return [x + (w - width) / 2, y + (h - extent) / 2, width, extent];
}
export function isImportedArtwork(svg) {
  return !svg.querySelector(':scope > [data-part="layout"], :scope > [data-part="heading"]');
}
export function resized(page, height, mode = page.svg.dataset.sizing || 'auto') {
  const svg = page.svg.cloneNode(true);
  const { x, y, width, height: extent } = page.svg.viewBox.baseVal;
  const box = svg.dataset.bounds || [x, y, width, extent].join(' ');
  svg.dataset.bounds = box;
  const bounds = box.split(' ').map(Number);
  undoPlacement(svg);
  let next = fitBounds(bounds, height);
  if (isImportedArtwork(svg)) {
    svg.dataset.sizing = mode;
    if (mode === 'auto') {
      const [left, top, w] = bounds;
      const target = (w * height) / 1080;
      next = [left, top, w, target];
      const [t, , b] = safeArea(height);
      reflowArtwork(svg, bounds, target, height === 1920 ? [(target * t) / 100, (target * b) / 100] : [0, 0]);
    }
  }
  svg.setAttribute('width', 1080);
  svg.setAttribute('height', height);
  svg.setAttribute('viewBox', next.join(' '));
  const base = svg.querySelector(':scope > rect[data-part="base"]');
  if (base) ['x', 'y', 'width', 'height'].forEach((attr, i) => base.setAttribute(attr, next[i]));
  const logo = svg.querySelector(':scope > g[data-part="logo"]');
  if (logo && brand) placeBrand(svg, Number(logo.dataset.variant), Number(logo.dataset.position));
  return { ...page, svg, width: 1080, height, url: null, ref: null };
}
