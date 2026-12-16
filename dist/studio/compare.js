import { T } from '../card-language.js';
import { outputSize } from '../export-size.js';

export async function compare(page, scale, raster, body) {
  const host = body.querySelector('.render-compare');
  const marker = document.createElement('p');
  marker.textContent = T('PNG를 준비하고 있습니다.');
  host.replaceChildren(marker);
  try {
    const blob = await raster(page, { scale });
    if (!marker.isConnected) return;
    const img = new Image(),
      url = URL.createObjectURL(blob);
    try {
      img.src = url;
      await img.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
    const { w, h } = outputSize(page, scale);
    if (img.naturalWidth !== w || img.naturalHeight !== h) throw Error(T('출력 크기를 확인해 주세요.'));
    if (!marker.isConnected) return;
    const box = document.createElement('div');
    box.className = 'compare-pair';
    const live = document.createElement('div'),
      root = live.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = 'svg{width:100%;height:100%;display:block}';
    root.append(style, page.svg.cloneNode(true));
    box.style.aspectRatio = w + '/' + h;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.value = 50;
    slider.setAttribute('aria-label', T('편집 화면과 PNG 비교'));
    const line = document.createElement('span');
    box.append(live, img, line);
    slider.oninput = () => {
      line.style.left = slider.value + '%';
      img.style.clipPath = 'inset(0 0 0 ' + slider.value + '%)';
    };
    slider.oninput();
    marker.textContent = T('왼쪽 편집 화면 · 오른쪽 PNG') + ' · ' + w + ' × ' + h + ' px';
    host.append(box, slider);
  } catch (e) {
    marker.textContent = T(e.message);
  }
}
