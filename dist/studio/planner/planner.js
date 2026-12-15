const $ = (id) => document.getElementById(id),
  canvas = document.querySelector('canvas'),
  c = canvas.getContext('2d');
// Original 340-unit Hanpass paths. Scale uniformly to keep the crossbars aligned.
const pathData = [
  'M340 0H0V78H27.027C9.927 104.519 0 136.1 0 170C0 263.888 76.112 340 170 340C263.888 340 340 263.888 340 170C340 136.1 330.073 104.519 312.973 78H340Z',
  'M340 0H0V78H25.943V262H0V340H340V262H314.058V78H340Z',
  'M340 340H0L75.35 0H264.569Z',
];
const glyphs = pathData.map((p) => new Path2D(p));
const logo = Array.from(document.querySelectorAll('.brand svg path'), (p) => [
  p.getAttribute('fill'),
  new Path2D(p.getAttribute('d')),
]);
const pictures = ['seoul', 'team', 'design'].map((name) => {
  const im = new Image();
  im.src = '/intro/' + name + '.webp';
  return im;
});
const palette = ['#114cd1', '#030c25', '#124acb', '#124cd2', '#ffffff'],
  names = ['한패스 블루', '네이비', '가로 A 참고', '가로 B 참고', '화이트'];
const sizes = [1080, 1350, 1920],
  lines = [
    'M0 15H40',
    'M8 15a12 12 0 1 0 24 0a12 12 0 1 0 -24 0',
    'M0 23Q12 1 20 14T40 5',
    'M0 22L13 9H28L40 0',
  ];
const options = {
  size: ['페이스북<small>피드 1:1</small>', '인스타그램<small>피드 4:5</small>', '스토리<small>9:16</small>'],
  color: names,
  motif: ['없음', 'ㅎ', 'ㅍ', 'ㅅ', '조합', '두 컷'],
  fill: ['단색 그래픽', '사진 채우기'],
  line: ['없음', '원형', '점선', '노선'],
  mark: ['로고', '심볼', '없음'],
  pos: ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'],
};
const copy = [
  ['한국에서 베트남으로\n마음을 보내요', '한패스 해외송금 가이드'],
  ['Từ Hàn Quốc đến Việt Nam\nGửi trọn yêu thương', 'Hướng dẫn chuyển tiền với Hanpass'],
];
let s,
  lang,
  ready = false,
  drafts,
  slot = 0,
  loadingPhoto = false;
const defaults = pictures.slice(),
  presets = [
    [1, 0, 4, 0],
    [0, 0, 1, 1],
    [1, 4, 5, 2],
  ];
$('reference').onclick = () => $('ref').showModal();
document.querySelectorAll('[data-style]').forEach(
  (el) =>
    (el.onclick = () => {
      s.style = +el.dataset.style;
      [s.size, s.color, s.motif, s.line] = presets[s.style];
      s.mark = 0;
      s.pos = 2;
      s.fill = 1;
      $('ref').close();
      draw();
    }),
);
['ㅎ', 'ㅍ', 'ㅅ'].forEach((l, i) => {
  const el = document.createElement('button');
  el.textContent = l + ' 사진 교체';
  el.onclick = () => {
    slot = i;
    $('photo').click();
  };
  $('photos').append(el);
});
$('photo').onchange = async () => {
  const file = $('photo').files[0];
  if (!file) return;
  loadingPhoto = true;
  $('save').disabled = true;
  $('reset').disabled = true;
  $('photos').inert = true;
  const index = slot;
  const im = new Image(),
    url = URL.createObjectURL(file);
  im.src = url;
  try {
    await im.decode();
    pictures[index] = im;
  } catch {
    alert('사진을 읽을 수 없습니다. PNG, JPEG 또는 WebP를 선택하세요.');
  } finally {
    URL.revokeObjectURL(url);
    $('photo').value = '';
    loadingPhoto = false;
    $('reset').disabled = false;
    $('photos').inert = false;
    draw();
  }
};

for (const [k, arr] of Object.entries(options))
  arr.forEach((v, i) => {
    const b = document.createElement('button');
    b.innerHTML = v;
    if (k === 'color') {
      b.textContent = '';
      b.style.background = palette[i];
      b.title = v;
      b.setAttribute('aria-label', v);
    }
    if (k === 'motif')
      b.innerHTML =
        '<svg viewBox="0 0 1120 340" fill="currentColor">' +
        (i === 0
          ? '<path d="M440 160h240v20H440z"/>'
          : (i === 4 ? [0, 1, 2] : i === 5 ? [0, 1] : [i - 1])
              .map(
                (j, n) =>
                  '<path transform="translate(' +
                  (i === 4 ? n * 390 : i === 5 ? 190 + n * 390 : 390) +
                  ' 0)" d="' +
                  pathData[j] +
                  '"/>',
              )
              .join('')) +
        '</svg>' +
        v;
    if (k === 'line')
      b.innerHTML =
        '<svg viewBox="-3 -3 46 32"><path d="' +
        lines[i] +
        '" fill="none" stroke="currentColor" stroke-width="1.5" ' +
        (i === 2 ? 'stroke-dasharray="4 3"' : '') +
        (!i ? 'opacity=".4"' : '') +
        '/></svg>' +
        v;
    b.onclick = () => {
      s[k] = i;
      s.style = -1;
      draw();
    };
    $(k).append(b);
  });
function useCopy(i) {
  lang = i;
  $('title').value = drafts[i][0];
  $('subtitle').value = drafts[i][1];
  $('change').textContent = i ? '한국어 예시' : '베트남어 예시';
  draw();
}
function reset() {
  drafts = copy.map((a) => a.slice());
  defaults.forEach((p, j) => (pictures[j] = p));
  s = { style: 0, size: 1, color: 0, motif: 4, fill: 1, line: 0, mark: 0, pos: 2 };
  $('show').checked = true;
  useCopy(0);
}
$('reset').onclick = () => {
  if (confirm('작성한 문구와 교체한 사진을 지우고 초기 상태로 돌아갈까요?')) reset();
};
$('change').onclick = () => {
  drafts[lang] = [$('title').value, $('subtitle').value];
  useCopy(1 - lang);
};
$('title').oninput = draw;
$('subtitle').oninput = $('show').onchange = draw;
function draw() {
  $('swatch').textContent = palette[s.color].toUpperCase();
  document
    .querySelectorAll('#styles button')
    .forEach((btn, i) => btn.setAttribute('aria-pressed', s.style === i));
  Array.from($('photos').children).forEach(
    (btn, j) => (btn.hidden = !s.fill || !(s.motif === 4 || s.motif === j + 1 || (s.motif === 5 && j < 2))),
  );
  $('photos').style.display = !s.fill || !s.motif ? 'none' : 'flex';

  for (const k in options)
    Array.from($(k).children).forEach((b, i) => b.setAttribute('aria-pressed', s[k] === i));
  $('fill').style.display = s.motif === 0 ? 'none' : 'flex';
  $('pos').style.display = s.mark === 2 ? 'none' : 'flex';
  const h = sizes[s.size],
    t = s.size === 2 ? 270 : 64,
    b = s.size === 2 ? 360 : 64,
    light = s.color === 4,
    ink = light ? '#030c25' : '#ffffff',
    accent = light ? '#114cd1' : '#b9dbff';
  canvas.height = h;
  $('paper').style.width = 'min(100cqw,' + 108000 / h + 'cqh)';
  $('guide').style.inset = [(t / h) * 100 + '%', '8%', (b / h) * 100 + '%'].join(' ');
  $('guide').hidden = !$('show').checked;
  $('dims').textContent = '1080 × ' + h + ' px';
  $('margin').textContent = '시안용 여백 예시 · 위 ' + t + ' px / 아래 ' + b + ' px / 좌우 8%';
  if (!ready) return;
  c.fillStyle = palette[s.color];
  c.fillRect(0, 0, 1080, h);
  const top = s.pos < 2 && s.mark !== 2,
    start = t + (top ? 115 : 28),
    end = h - b - (!top && s.mark !== 2 ? 110 : 15),
    scale = s.size ? 1 : 0.87;
  if (s.mark !== 2) {
    const sym = s.mark === 1,
      w = sym ? 110 : 218,
      m = w / (sym ? 1655 : 5430);
    c.save();
    c.translate(s.pos % 2 ? 986 - w : 94, top ? t + 25 : h - b - 73);
    c.scale(m, m);
    for (const [f, path] of logo.slice(sym ? -2 : 0)) {
      c.fillStyle = light ? f : ink;
      c.fill(path);
    }
    c.restore();
  }

  const title = $('title').value.split('\n'),
    invalid = title.length > 3;
  $('save').disabled = loadingPhoto || invalid;
  $('warn').textContent = invalid ? '제목이 세 줄을 넘었습니다. 저장하려면 줄바꿈을 조정해 주세요.' : '';
  function write(rows, max, y, weight) {
    c.font = weight + ' ' + max + 'px HP';
    let size = max * Math.min(1, 888 / Math.max(1, ...rows.map((r) => c.measureText(r).width)));
    c.font = weight + ' ' + size + 'px HP';
    c.fillStyle = ink;
    rows.forEach((r, i) => c.fillText(r, 94, y + size * (0.88 + i * 1.15)));
    if (size < max * 0.7 && !invalid)
      $('warn').textContent = '문구가 작아졌습니다. 모바일에서 읽기 쉽도록 줄바꿈과 길이를 확인해 주세요.';
    return y + size * (rows.length * 1.15 - 0.18);
  }
  let edge = write(title.slice(0, 3), 92 * scale, start, 800);
  if ($('subtitle').value) edge = write([$('subtitle').value], 41 * scale, edge + 36 * scale, 550);
  edge += 38 * scale;
  const room = end - edge,
    mid = (end + edge) / 2;
  c.save();
  c.translate(0, mid);
  c.strokeStyle = accent;
  c.fillStyle = accent;
  if (s.line === 1) {
    c.globalAlpha = 0.2;
    c.beginPath();
    c.arc(540, 0, Math.min(460, room * 0.5), 0, 2 * Math.PI);
    c.fill();
    c.globalAlpha = 0.8;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(540, 0, Math.min(460, room * 0.5), 0, 2 * Math.PI);
    c.stroke();
  }
  if (s.line === 2) {
    c.lineWidth = 5;
    c.setLineDash([10, 13]);
    c.beginPath();
    c.moveTo(140, room * 0.28);
    c.bezierCurveTo(540, -room * 0.9, 575, room * 0.85, 930, -room * 0.29);
    c.stroke();
  }
  if (s.line === 3) {
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-10, room * 0.35);
    c.lineTo(426, -room * 0.12);
    c.lineTo(735, -room * 0.12);
    c.lineTo(1090, -room * 0.43);
    c.stroke();
    for (let x of [426, 735]) {
      c.beginPath();
      c.arc(x, -room * 0.12, 12, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.restore();
  function shape(j, x, y, d, photo) {
    c.save();
    c.translate(x - d / 2, y - d / 2);
    c.scale(d / 340, d / 340);
    if (photo && s.fill) {
      c.clip(glyphs[j]);
      const pic = pictures[j],
        side = Math.min(pic.naturalWidth, pic.naturalHeight);
      c.drawImage(
        pic,
        (pic.naturalWidth - side) / 2,
        (pic.naturalHeight - side) / 2,
        side,
        side,
        0,
        0,
        340,
        340,
      );
    } else {
      c.fillStyle = accent;
      c.globalAlpha = photo ? 0.42 : 0.18;
      c.fill(glyphs[j]);
    }
    c.restore();
  }
  if (s.motif === 4) {
    const d = Math.min(433, room * 0.59);
    shape(2, 498, mid + room * 0.22, d * 0.9, true);
    shape(0, 308, mid - room * 0.19, d, true);
    shape(1, 772, mid - room * 0.045, d, true);
  } else if (s.motif === 5) {
    const d = Math.min(398, room * 0.68);
    shape(0, 290, mid - room * 0.12, d, true);
    shape(1, 790, mid + room * 0.12, d, true);
  } else if (s.motif) {
    let d = Math.min(700, room * 0.94);
    shape(s.motif - 1, 540, mid, d, true);
  }
}
$('save').onclick = () => {
  const filename = 'hanpass-1080x' + canvas.height + '.png';
  canvas.toBlob((blob) => {
    if (!blob) {
      alert('PNG 저장에 실패했습니다. 다시 시도해 주세요.');
      return;
    }
    const a = document.createElement('a');
    a.download = filename;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }, 'image/png');
};
reset();
try {
  await Promise.all([...defaults.map((i) => i.decode()), document.fonts.load('800 80px HP')]);
  ready = true;
  draw();
  $('notice').textContent = '작업 내용은 자동 저장되지 않습니다. 페이지를 닫기 전에 PNG로 저장하세요.';
} catch {
  $('notice').setAttribute('role', 'alert');
  $('notice').textContent = '시안에 필요한 사진이나 서체를 불러오지 못했습니다. 새로고침해 주세요.';
}
