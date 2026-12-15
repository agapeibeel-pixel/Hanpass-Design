import { T } from '../card-language.js';
import { clean } from '../card-svg.js';

const labels = { pending: '검수 대기', changes: '수정 요청', approved: '승인 완료' };
const $ = (id) => document.getElementById(id);
const post = (data) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});
export function enableReviews({
  cloud,
  request,
  admin,
  modal,
  action,
  make,
  submitVersion,
  raster,
  filename,
  notice,
}) {
  const trigger = $('review-list');
  trigger.hidden = false;
  if (!admin) {
    $('review-send').hidden = false;
    $('review-send').onclick = () => {
      const body = modal(
        '검수 요청',
        '<p class="dialog-note">현재 작업의 모든 카드를 저장한 후 브랜드팀 관리자에게 공유합니다. 이후 수정은 새로 검수를 요청해야 반영됩니다.</p><p class="error" role="alert"></p><div class="dialog-actions"></div>',
      );
      body.querySelector('.dialog-actions').append(
        action('이 버전 검수 요청', async () => {
          const version = await submitVersion();
          await request('/api/reviews', post(version));
          $('dialog').close();
          notice('검수 요청을 보냈습니다.');
        }),
      );
    };
  }
  function soft(title, fn) {
    const b = make('button', 'mini-btn', T(title));
    b.onclick = fn;
    return b;
  }
  let run = 0;
  async function list(page = 0) {
    const now = ++run;
    const body = modal(
      admin ? '팀 검수함' : '내 검수함',
      '<div class="review-list"></div><p class="error" role="alert"></p>',
    );
    const box = body.firstElementChild;
    box.textContent = T('불러오는 중');
    try {
      const { reviews, more } = await request(
        '/api/reviews?inbox=' + (admin ? 'team' : 'mine') + '&page=' + page,
      );
      if (!box.isConnected || run !== now) return;
      box.textContent = reviews.length ? '' : T('검수 내역이 없습니다.');
      for (const record of reviews) {
        const item = soft('', () => detail(record, page));
        item.append(
          make('b', '', record.title),
          make('span', record.state, T(labels[record.state])),
          make(
            'small',
            '',
            record.owner + ' · v' + record.revision + ' · ' + new Date(record.submitted).toLocaleDateString(),
          ),
        );
        box.append(item);
      }
      if (page > 0) box.append(soft('이전', () => list(page - 1)));
      if (more) box.append(soft('다음', () => list(page + 1)));
    } catch (e) {
      box.textContent = e.message;
    }
  }
  function detail(record, page) {
    const body = modal(
      labels[record.state],
      '<div class="review-body"></div><p class="error" role="alert"></p>',
    );
    const box = body.firstElementChild;
    const url = '/api/reviews/' + record.id;
    const error = box.nextElementSibling;
    const preview = make('div', 'review-preview');
    const pos = make('span');
    const nav = make('div', 'mini-row');
    let index = 0;
    const prev = soft('이전 카드', () => show(index - 1)),
      next = soft('다음 카드', () => show(index + 1));
    nav.append(prev, pos, next);
    box.append(
      soft('검수 목록', () => list(page)),
      make('h3', '', record.title),
      make('p', 'mini-hint', record.owner + ' · v' + record.revision),
      preview,
      nav,
    );
    const actions = make('div', 'dialog-actions');
    if (record.state !== 'pending') {
      box.append(
        make('p', 'mini-hint', record.reviewer + ' · ' + new Date(record.decided).toLocaleString()),
        make('p', 'feedback', record.feedback),
      );
    }
    const seen = new Set();
    let approve;
    if (admin && record.state === 'pending' && record.owner !== cloud.email) {
      const comment = make('textarea');
      comment.placeholder = T('검수 의견을 작성하세요.');
      comment.maxLength = 1000;
      comment.rows = 3;
      box.append(comment);
      const decide = (state) => async () => {
        if (state === 'changes' && !comment.value.trim()) throw Error(T('수정할 내용을 입력해 주세요.'));
        await request(url, post({ state, feedback: comment.value }));
        await list(page);
      };
      approve = action('승인', decide('approved'));
      approve.disabled = true;
      actions.append(action('수정 요청', decide('changes'), 'neutralOutline'), approve);
      box.append(make('p', 'mini-hint', '' + T('모든 카드를 확인한 후 승인할 수 있습니다.')));
    }
    // Always download the reviewed revision, even after the original has changed.
    if (record.state === 'approved') {
      actions.append(
        action('승인본 PNG 다운로드', async () => {
          const files = [];
          for (let n = 0; n < record.count; n++) {
            const blob = await raster(await load(n));
            files.push({
              name: String(n + 1).padStart(2, '0') + '.png',
              bytes: new Uint8Array(await blob.arrayBuffer()),
            });
          }
          window.HanpassExport.download(
            window.HanpassExport.zip(files),
            filename(record.title) + '-v' + record.revision + '.zip',
          );
        }),
      );
    }
    box.append(actions);
    async function load(n) {
      const r = await fetch(url + '/' + n, { redirect: 'error' });
      if (!r.ok) throw Error(T('원본 파일을 불러오지 못했습니다.'));
      return clean(await r.text());
    }
    async function show(n) {
      const now = ++run;
      index = n;
      error.textContent = '';
      preview.textContent = T('불러오는 중');
      pos.textContent = n + 1 + ' / ' + record.count;
      prev.disabled = n === 0;
      next.disabled = n + 1 === record.count;
      try {
        const { svg } = await load(n);
        if (!box.isConnected || run !== now) return;
        const surface = make('div');
        const root = surface.attachShadow({ mode: 'closed' });
        svg.style.cssText = 'width:100%;height:100%;display:block';
        root.append(svg);
        preview.replaceChildren(surface);
        seen.add(n);
        if (approve) approve.disabled = seen.size !== record.count;
      } catch (e) {
        if (run === now) {
          preview.replaceChildren();
          error.textContent = e.message;
        }
      }
    }
    show(0);
  }
  trigger.onclick = () => list();
}
