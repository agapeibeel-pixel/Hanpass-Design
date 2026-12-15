import { applyTheme } from '/vendor/seed/hanpass.js';

applyTheme();
const styles = getComputedStyle(document.documentElement);
const feedback = document.querySelector('#feedback');
let timer;
function announce(message) {
  clearTimeout(timer);
  feedback.textContent = message;
  timer = setTimeout(() => (feedback.textContent = ''), 2200);
}
for (const [token, label] of [
  ['blue-600', '한패스 블루'],
  ['navy', '제목과 본문'],
  ['red', '오류와 경고'],
  ['blue-50', '선택 배경'],
  ['blue-100', '포커스 배경'],
  ['blue-200', '강조 테두리'],
  ['blue-700', '마우스 오버'],
  ['blue-800', '누른 상태'],
]) {
  const hex = styles
    .getPropertyValue('--hp-' + token)
    .trim()
    .toUpperCase();
  const button = document.createElement('button');
  button.className = 'swatch';
  button.title = '--hp-' + token;
  button.setAttribute('aria-label', label + ' ' + hex + ' 복사');
  button.innerHTML = '<i></i><div><span></span><code></code></div>';
  button.querySelector('i').style.background = hex;
  button.querySelector('span').textContent = label;
  button.querySelector('code').textContent = hex;
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(hex);
      announce(hex + ' 코드를 복사했습니다.');
    } catch {
      announce('색상 코드 ' + hex + '를 직접 복사하세요.');
    }
  };
  document.querySelector('#palette').append(button);
}
for (const group of document.querySelectorAll('[role=group]')) {
  const items = group.querySelectorAll('button');
  for (const item of items)
    item.onclick = () => {
      for (const el of items) el.setAttribute('aria-pressed', String(el === item));
    };
}
for (const item of document.querySelectorAll('button[data-action]')) {
  item.onclick = () => announce(item.textContent + ' 버튼 예시입니다.');
}
for (const size of [1, 2, 3, 4, 6, 8]) {
  const item = document.createElement('span');
  const bar = document.createElement('div');
  bar.style.cssText =
    'height:24px;margin:auto;background:var(--accent);border-radius:4px;width:var(--seed-dimension-x' +
    size +
    ')';
  item.append(bar, size * 4 + 'px');
  document.querySelector('#sizes').append(item);
}
