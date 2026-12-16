import { T } from '../card-language.js';
import { serialize } from '../card-svg.js';

function historyKey(doc) {
  return 'hanpass-versions:' + doc.workspace + ':' + doc.id;
}
export function recordLocal(doc, previous) {
  if (!previous || previous.id !== doc.id) return;
  const key = historyKey(doc);
  const entries = JSON.parse(localStorage.getItem(key) || '[]');
  localStorage.setItem(
    key,
    JSON.stringify([{ document: previous, updated: previous.updated }, ...entries].slice(0, 20)),
  );
}
export function clearLocal(doc) {
  localStorage.removeItem(historyKey(doc));
}

export function versions({ modal, make, action, request, workspace, project, cloud, save, load, apply }) {
  const body = modal(
    '버전 기록',
    '<p class="dialog-note">이전 저장본을 최대 20개까지 보관합니다. 복구하면 현재 작업에 새 버전으로 저장됩니다.</p><div class="revisions"></div><p class="error" role="alert"></p>',
  );
  const panel = body.querySelector('.revisions');
  panel.textContent = T('불러오는 중');
  async function list() {
    await save();
    const records = cloud
      ? (await request('/api/projects/' + project.id + '/versions?workspace=' + workspace)).versions
      : JSON.parse(localStorage.getItem(historyKey({ id: project.id, workspace })) || '[]');
    if (!panel.isConnected) return;
    panel.replaceChildren();
    if (!records.length) panel.textContent = T('아직 이전 저장본이 없습니다.');
    for (const item of records) {
      const doc = item.document;
      const btn = make('button', 'version-row');
      const time = new Date(item.updated).toLocaleString();
      btn.append(
        make('b', '', doc.title),
        make('span', '', String(doc.pages.length) + ' ' + T('카드')),
        make('small', '', (item.revision ? 'v' + item.revision + ' · ' : '') + time),
      );
      btn.onclick = () => preview(doc, time);
      panel.append(btn);
    }
  }
  async function preview(doc, time) {
    const preview = make('div', 'version-grid');
    const back = make('button', 'mini-btn', T('버전 기록'));
    back.onclick = () => list().catch(fail);
    panel.replaceChildren(back, make('h3', '', doc.title), make('small', '', time), preview);
    const restore = action('이 버전 복구', async () => {
      const pages = [];
      for (const entry of doc.pages) pages.push(await load(entry));
      await apply(doc, pages);
      document.getElementById('dialog').close();
    });
    panel.append(restore);
    try {
      for (const page of doc.pages) {
        if (!preview.isConnected) break;
        const img = make('img');
        img.alt = page.name;
        const url = URL.createObjectURL(
          new Blob([serialize((await load(page)).svg)], { type: 'image/svg+xml' }),
        );
        img.onload = img.onerror = () => URL.revokeObjectURL(url);
        img.src = url;
        preview.append(img);
      }
    } catch (e) {
      if (preview.isConnected) {
        restore.disabled = true;
        fail(e);
      }
    }
  }
  function fail(e) {
    if (panel.isConnected) body.querySelector('.error').textContent = T(e.message);
  }
  list().catch(fail);
}
