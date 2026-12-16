import { T } from '../card-language.js';
import { loadBrand, placeBrand, masks, node, motifs, addMotif } from './artwork.js';
import { icon } from '../card-icons.js';
import { clean, serialize } from '../card-svg.js';

const categories = {
  brand: '브랜드',
  product: '앱·카드',
  people: '사진',
  flag: '국기',
  currency: '통화',
  other: '기타',
};
const currencies = {
  KR: 'KRW',
  VN: 'VND',
  MN: 'MNT',
  US: 'USD',
  JP: 'JPY',
  CN: 'CNY',
  PH: 'PHP',
  TH: 'THB',
  ID: 'IDR',
  NP: 'NPR',
  IN: 'INR',
  BD: 'BDT',
  KH: 'KHR',
  UZ: 'UZS',
  LK: 'LKR',
  MM: 'MMK',
};
const vector = (content, w = 340, h = w) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '">' +
      content +
      '</svg>',
  );
function builtIns() {
  const list = [
    { id: 'logo', name: T('한패스 로고'), category: 'brand', src: '/intro/hanpass.svg', mode: 1 },
    { id: 'symbol', name: T('심볼'), category: 'brand', src: '/assets/studio-mark.svg', mode: 2 },
    {
      id: 'hps',
      name: motifs[3].name,
      category: 'brand',
      src: vector('<path fill="#114cd1" d="' + motifs[3].d + '"/>', motifs[3].width, 340),
    },
    ...masks.map((d, i) => ({
      id: 'mask' + i,
      category: 'brand',
      name: 'ㅎㅍㅅ'[i],
      path: d,
      src: vector('<path fill="#114cd1" d="' + d + '"/>'),
    })),
    ...['services', 'transfer'].map((id, i) => ({
      id,
      category: 'product',
      name: T(['한패스 카드 · 베트남 시안', '송금 앱 · 베트남 시안'][i]),
      src: '/studio/planner/' + id + '.jpeg',
    })),
    ...['seoul', 'team', 'design'].map((id, i) => ({
      id,
      name: T(['서울의 일상', '팀 작업', '디자인 작업'][i]),
      category: 'people',
      src: '/intro/' + id + '.webp',
    })),
  ];
  const names = new Intl.DisplayNames([document.documentElement.lang], { type: 'region' });
  for (const [country, code] of Object.entries(currencies)) {
    const title = names.of(country);
    const tags = [
      country,
      code,
      title,
      new Intl.DisplayNames(['en'], { type: 'region' }).of(country),
      new Intl.DisplayNames(['ko'], { type: 'region' }).of(country),
    ].join(' ');
    list.push(
      {
        id: country,
        category: 'flag',
        name: title,
        src: '/studio/flags/' + country.toLowerCase() + '.svg',
        tags,
      },
      {
        id: code,
        category: 'currency',
        name: code,
        tags,
        src: vector(
          '<circle cx="170" cy="170" r="165" fill="#114cd1"/><circle cx="170" cy="170" r="143" stroke="#82adff" stroke-width="5" fill="none"/><text x="170" y="198" fill="white" text-anchor="middle" font-family="sans-serif" font-size="84" font-weight="bold">' +
            code +
            '</text>',
        ),
      },
    );
  }
  return list;
}
async function asPng(src, flag = false) {
  const photo = new Image();
  photo.src = src;
  await photo.decode();
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = flag ? 1200 : Math.round((1600 * photo.naturalHeight) / photo.naturalWidth);
  if (!c.height || c.height > 8192) throw Error(T('이미지 비율을 확인해 주세요.'));
  c.getContext('2d').drawImage(photo, 0, 0, c.width, c.height);
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(Error(T('사진 읽기 실패'))))));
}
const localKey = 'hanpass-brand-library-v1';
function localList() {
  return JSON.parse(localStorage.getItem(localKey) || '[]');
}
async function entries(ctx) {
  if (ctx.cloud)
    return (await ctx.request('/api/brand')).assets.map((a) => ({ ...a, src: '/api/brand/' + a.id }));
  return Promise.all(
    localList().map(async (a) => ({ ...a, src: await window.HanpassDesignStorage.load(a.ref) })),
  );
}
async function upload(ctx, file, name, category) {
  if (file.size > 12 * 1024 * 1024) throw Error(T('이미지는 12MB 이하로 선택해 주세요.'));
  if (file.name.toLowerCase().endsWith('.svg')) {
    const { svg } = clean(await file.text());
    const url = URL.createObjectURL(new Blob([serialize(svg)], { type: 'image/svg+xml' }));
    try {
      file = await asPng(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error(T('JPG, PNG 또는 WebP 파일을 선택해 주세요.'));
  const bitmap = await createImageBitmap(file);
  bitmap.close();
  if (ctx.cloud)
    return ctx.request('/api/brand?' + new URLSearchParams({ name, category }), {
      method: 'POST',
      body: file,
    });
  const ref = await window.HanpassDesignStorage.save(await ctx.dataURL(file));
  localStorage.setItem(
    localKey,
    JSON.stringify([{ id: crypto.randomUUID(), name, category, ref, mime: file.type }, ...localList()]),
  );
}
export function library(ctx, host, { html, button, row, heading, hint, edit, addPhoto }) {
  let category = 'all',
    query = '';
  const endpoint = () => ctx.cloud?.key || 'local';
  const favorites = () => new Set(JSON.parse(localStorage.getItem('star:' + endpoint()) || '[]'));
  return async function show() {
    const page = ctx.current();
    const scope = html('div', 'library-panel');
    heading('브랜드 자산');
    host.append(scope);
    const search = html('input', 'asset-search');
    search.type = 'search';
    search.placeholder = T('이름, 국가, 통화 검색');
    search.value = query;
    search.setAttribute('aria-label', search.placeholder);
    scope.append(search);
    const filters = html('div', 'asset-filters');
    scope.append(filters);
    const state = html('p', 'mini-hint');
    const grid = html('div', 'asset-grid');
    let shared = [],
      list = builtIns();
    const stars = favorites();
    async function refresh() {
      try {
        shared = await entries(ctx);
        render();
      } catch (e) {
        state.textContent = T(e.message);
      }
    }
    function manage() {
      const body = ctx.modal(
        '팀 자산 등록',
        '<p class="dialog-note">등록한 이미지는 로그인한 팀원 모두가 사용합니다. SVG는 PNG로 변환합니다.</p><input type="file" multiple accept=".png,.jpg,.jpeg,.webp,.svg" class="asset-file"/><label class="dialog-field">분류<select></select></label><label class="dialog-field">자산 이름<input type="text" maxlength="80"/></label><p class="error" role="alert"></p><div class="dialog-actions"></div>',
      );
      const files = body.querySelector('.asset-file'),
        name = body.querySelector('input[type=text]'),
        cat = body.querySelector('select');
      for (const [id, label] of Object.entries(categories)) cat.add(new Option(T(label), id));
      cat.value = categories[category] ? category : 'product';
      const title = (f) =>
        f.name
          .replace(/\.[^.]+$/, '')
          .slice(0, 80)
          .trim();
      files.onchange = () => {
        if (!files.files.length) return;
        name.disabled = files.files.length !== 1;
        name.value = name.disabled ? T('파일 이름 사용') : title(files.files[0]);
      };
      const commit = ctx.action('등록', async () => {
        const selected = [...files.files];
        if (!selected.length) throw Error(T('파일을 선택해 주세요.'));
        const errors = [];
        for (const file of selected) {
          try {
            await upload(ctx, file, (selected.length === 1 && name.value.trim()) || title(file), cat.value);
          } catch (e) {
            errors.push(file.name + ' · ' + T(e.message));
          }
        }
        category = 'team';
        query = search.value = '';
        await refresh();
        if (errors.length) {
          files.value = '';
          throw Error(errors.join(' / '));
        }
        document.getElementById('dialog').close();
      });
      body.querySelector('.dialog-actions').append(commit);
    }
    function remove(item) {
      const body = ctx.modal(
        '팀 자산 삭제',
        '<b></b><p class="dialog-note">팀 목록에서 삭제합니다. 기존 카드에 넣은 이미지는 유지됩니다.</p><p class="error"></p><div class="dialog-actions"></div>',
      );
      body.querySelector('b').textContent = item.name;
      body.querySelector('.dialog-actions').append(
        ctx.action('삭제', async () => {
          if (ctx.cloud) await ctx.request('/api/brand/' + item.id, { method: 'DELETE' });
          else localStorage.setItem(localKey, JSON.stringify(localList().filter((a) => a.id !== item.id)));
          document.getElementById('dialog').close();
          await refresh();
        }),
      );
    }
    async function use(item) {
      try {
        if (item.mode) {
          await loadBrand();
          if (scope.isConnected)
            edit((svg) =>
              placeBrand(
                svg,
                item.mode,
                Number(svg.querySelector('[data-part="logo"]')?.dataset.position ?? 2),
              ),
            );
        } else if (item.id === 'hps') {
          edit((svg) => addMotif(svg, 3, 'small'));
        } else if (item.path) {
          edit((svg) => {
            const { x, y, width: w, height: h } = svg.viewBox.baseVal,
              d = Math.min(w, h) * 0.32;
            const fill =
              svg.querySelector('[data-part="base"]')?.getAttribute('fill') === '#114cd1'
                ? '#ffffff'
                : '#114cd1';
            const shape = node('path', {
              'data-part': 'shape',
              'data-name': item.name,
              d: item.path,
              fill,
              transform:
                'translate(' + (x + (w - d) / 2) + ' ' + (y + (h - d) / 2) + ') scale(' + d / 340 + ')',
            });
            svg.append(shape);
            return shape;
          });
        } else {
          const src = item.src;
          let blob;
          if ((item.category === 'currency' && !item.mime) || (item.category === 'flag' && !item.mime))
            blob = await asPng(src, item.category === 'flag');
          else {
            const res = await fetch(src, { redirect: 'error' });
            if (!res.ok) throw Error(T('사진 읽기 실패'));
            blob = await res.blob();
          }
          if (scope.isConnected && ctx.current() === page) await addPhoto(blob, null, -1, item.name);
        }
      } catch (e) {
        ctx.notice(e.message);
      }
    }
    const groups = { all: '전체', star: '즐겨찾기', team: '팀 자산', ...categories };
    for (const [key, title] of Object.entries(groups)) {
      const btn = button(title, () => {
        category = key;
        render();
      });
      btn.dataset.category = key;
      filters.append(btn);
    }
    function render() {
      for (const btn of filters.children) btn.setAttribute('aria-pressed', btn.dataset.category === category);
      grid.replaceChildren();
      const visible = [...shared, ...list].filter(
        (a) =>
          (category === 'all' ||
            category === a.category ||
            (category === 'team' && a.mime) ||
            (category === 'star' && stars.has(a.id))) &&
          (a.name + ' ' + (a.tags || '') + ' ' + T(categories[a.category]))
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase()),
      );
      state.textContent = visible.length
        ? T('클릭하면 현재 카드에 추가합니다.') + ' · ' + visible.length
        : T('표시할 자산이 없습니다.');
      for (const a of visible) {
        const tile = html('div', 'asset-tile');
        const pick = html('button', 'asset-pick'),
          pic = html('img'),
          caption = html('span');
        pic.loading = 'lazy';
        pic.alt = '';
        pic.src = a.src;
        caption.textContent = a.name;
        pick.title = a.name;
        pick.onclick = () => use(a);
        pick.append(pic, caption);
        const star = button(
          '즐겨찾기',
          () => {
            if (stars.has(a.id)) stars.delete(a.id);
            else stars.add(a.id);
            localStorage.setItem('star:' + endpoint(), JSON.stringify([...stars]));
            star.setAttribute('aria-pressed', stars.has(a.id));
            if (category === 'star') render();
          },
          'star',
          true,
        );
        star.setAttribute('aria-pressed', stars.has(a.id));
        star.className = 'asset-star';
        tile.append(pick, star);
        if (ctx.manager() && a.mime) {
          const del = button('팀 자산 삭제', () => remove(a), 'trash', true);
          del.className = 'asset-delete';
          tile.append(del);
        }
        grid.append(tile);
      }
    }
    search.oninput = () => {
      query = search.value;
      render();
    };
    if (ctx.manager()) row(scope).append(button('팀 자산 등록', manage, 'upload'));
    scope.append(state, grid);
    render();
    await refresh();
  };
}
