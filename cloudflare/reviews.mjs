import { roleFor } from './admins.mjs';

// Only explicit submissions are visible to reviewers. Never resolve a review
// through the current draft: it may already contain unpublished changes.
const schema = `CREATE TABLE IF NOT EXISTS design_reviews (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, project TEXT NOT NULL,
  revision INTEGER NOT NULL, snapshot TEXT NOT NULL, submitted INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending', feedback TEXT, reviewer TEXT, decided INTEGER,
  UNIQUE(owner,project,revision)
)`;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function reviews(req, env, user, { readBody, json }) {
  const db = env.DB;
  const url = new URL(req.url);
  const [, , , id, index, ...extra] = url.pathname.split('/');
  const owner = user.email;
  const denied = () => json({ error: '검수 요청을 찾을 수 없습니다.' }, 404);
  const conflict = () =>
    json({ error: '저장 버전이나 검수 상태가 변경되었습니다. 다시 확인해 주세요.' }, 409);
  if (extra.length || (id !== undefined && !uuid.test(id))) return denied();
  const isAdmin = (await roleFor(env, owner)) !== 'staff';
  await db.prepare(schema).run();
  if (req.method === 'GET' && !id) {
    const inbox = url.searchParams.get('inbox') === 'team';
    if (inbox && !isAdmin) return json({ error: '관리자 전용 작업입니다.' }, 403);
    const page = Number(url.searchParams.get('page') || 0);
    if (!Number.isSafeInteger(page) || page < 0 || page > 100000) return denied();
    const q = db.prepare(`SELECT id,owner,project,revision,submitted,state,feedback,reviewer,decided,
      json_extract(snapshot,'$.title') title, json_array_length(snapshot,'$.pages') count
      FROM design_reviews ${inbox ? '' : 'WHERE owner=?'}
      ORDER BY submitted DESC,id DESC LIMIT 31 OFFSET ?`);
    const { results } = await q.bind(...(inbox ? [] : [owner]), page * 30).all();
    return json({ reviews: results.slice(0, 30), more: results.length > 30 });
  }
  if (req.method === 'GET' && id && /^(?:0|[1-9]\d?)$/.test(index)) {
    const row = await db.prepare('SELECT owner,snapshot FROM design_reviews WHERE id=?').bind(id).first();
    if (!row || (!isAdmin && row.owner !== owner)) return denied();
    const page = JSON.parse(row.snapshot).pages[Number(index)];
    if (!page) return denied();
    const asset = await db
      .prepare(
        "SELECT object_key FROM assets WHERE owner=? AND id=? AND content_type='application/octet-stream'",
      )
      .bind(row.owner, page.svgRef.slice('/api/assets/'.length))
      .first();
    if (!asset || asset.object_key.includes('/admin/')) return denied();
    const file = await env.FILES.get(asset.object_key);
    if (!file) return denied();
    return new Response(file.body, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': 'attachment',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }
  if (index !== undefined || req.method !== 'POST') return denied();
  if (!req.headers.get('Content-Type')?.startsWith('application/json'))
    return json({ error: 'JSON 요청이 필요합니다.' }, 415);
  const bytes = await readBody(req, 8192);
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {}
  if (!data || typeof data !== 'object') return json({ error: '잘못된 요청입니다.' }, 400);
  if (!id) {
    if (!uuid.test(data.project) || !Number.isSafeInteger(data.revision) || data.revision < 1)
      return json({ error: '저장 버전을 확인해 주세요.' }, 400);
    const reviewId = crypto.randomUUID();
    const result = await db
      .prepare(
        `INSERT OR IGNORE INTO design_reviews(id,owner,project,revision,snapshot,submitted)
      SELECT ?,owner,id,revision,document,? FROM projects WHERE owner=? AND id=? AND revision=?
      AND json_extract(document,'$.workspace')='staff' AND json_extract(document,'$.kind')='cardnews'`,
      )
      .bind(reviewId, Date.now(), owner, data.project, data.revision)
      .run();
    return result.meta.changes ? json({ id: reviewId }, 201) : conflict();
  }
  if (!isAdmin) return json({ error: '관리자 전용 작업입니다.' }, 403);
  if (
    !['approved', 'changes'].includes(data.state) ||
    typeof data.feedback !== 'string' ||
    data.feedback.length > 1000 ||
    (data.state === 'changes' && !data.feedback.trim())
  )
    return json({ error: '검수 의견을 확인해 주세요.' }, 400);
  const result = await db
    .prepare(
      `UPDATE design_reviews SET state=?,feedback=?,reviewer=?,decided=?
    WHERE id=? AND state='pending' AND owner<>?`,
    )
    .bind(data.state, data.feedback.trim(), owner, Date.now(), id, owner)
    .run();
  return result.meta.changes ? json({ id, state: data.state }) : conflict();
}
