import { outputSize } from './export-size.js';
import { getDocument, GlobalWorkerOptions, OPS, Util } from '/vendor/pdfjs/build/pdf.min.mjs';
GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/build/pdf.worker.min.mjs';
const ns = 'http://www.w3.org/2000/svg';
function element(name, attrs) {
  const el = document.createElementNS(ns, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}
function textPaint(ops) {
  const runs = [],
    stack = [];
  let fill = '#000000';
  for (let i = 0; i < ops.fnArray.length; i++) {
    const fn = ops.fnArray[i],
      args = ops.argsArray[i];
    if (fn === OPS.save || fn === OPS.paintFormXObjectBegin) stack.push(fill);
    if (fn === OPS.restore || fn === OPS.paintFormXObjectEnd) fill = stack.pop() || '#000000';
    if (fn === OPS.setFillRGBColor) fill = args[0];
    if (fn === OPS.showText) {
      const text = args[0]
        .map((g) => g.unicode || '')
        .join('')
        .replace(/\s/g, '');
      if (text) runs.push({ text, fill });
    }
  }
  return runs;
}
async function convert(page) {
  const view = page.getViewport({ scale: 1 });
  if (!outputSize(view).supported)
    throw Error('아트보드를 8,192px, 2,400만 픽셀 이하로 줄여 주세요.');
  const canvas = document.createElement('canvas');
  // Keep extra detail in the flattened artwork without changing the page's logical coordinates.
  const background = outputSize(view, 2).supported ? page.getViewport({ scale: 2 }) : view;
  canvas.width = Math.ceil(background.width);
  canvas.height = Math.ceil(background.height);
  const content = await page.getTextContent(),
    items = content.items.filter((item) => item.str?.trim());
  const ops = await page.getOperatorList(),
    paint = textPaint(ops);
  const textOps = new Set([
    OPS.showText,
    OPS.showSpacedText,
    OPS.nextLineShowText,
    OPS.nextLineSetSpacingShowText,
  ]);
  await page.render({
    canvas,
    viewport: background,
    background: 'rgba(0,0,0,0)',
    operationsFilter: (i, list) => !items.length || !textOps.has(list.fnArray[i]),
  }).promise;
  const svg = element('svg', {
    viewBox: '0 0 ' + view.width + ' ' + view.height,
    width: view.width,
    height: view.height,
  });
  svg.append(
    element('image', {
      'data-name': 'Illustrator 배경',
      'data-locked': 'true',
      width: view.width,
      height: view.height,
      href: canvas.toDataURL('image/png'),
    }),
  );
  let run = 0,
    offset = 0;
  items.forEach((item, i) => {
    const [a, b, c, d, x, y] = Util.transform(view.transform, item.transform);
    const size = Math.hypot(c, d) || 1;
    const text = element('text', {
      'data-name': '문구 ' + (i + 1),
      'font-family': 'Pretendard, sans-serif',
      'font-size': size,
      fill: paint[run]?.fill || '#000000',
      transform: 'matrix(' + [a / size, b / size, -c / size, -d / size, x, y].join(' ') + ')',
    });
    text.textContent = item.str;
    svg.append(text);
    offset += item.str.replace(/\s/g, '').length;
    while (run < paint.length && offset >= paint[run].text.length) {
      offset -= paint[run].text.length;
      run++;
    }
  });
  canvas.width = canvas.height = 1;
  page.cleanup();
  return new XMLSerializer().serializeToString(svg);
}
export async function illustratorPages(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder().decode(bytes.subarray(0, 1024)).includes('%PDF-'))
    throw Error('Illustrator에서 “PDF 호환 파일 만들기”를 켜고 다시 저장하거나 SVG로 내보내 주세요.');
  const root = '/vendor/pdfjs/';
  const task = getDocument({
    data: bytes,
    cMapUrl: root + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: root + 'standard_fonts/',
    wasmUrl: root + 'wasm/',
    iccUrl: root + 'iccs/',
    isEvalSupported: false,
    enableXfa: false,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 100) throw Error('100장 이하로 나누어 가져와 주세요.');
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) pages.push(await convert(await doc.getPage(i)));
    return pages;
  } finally {
    await task.destroy();
  }
}
