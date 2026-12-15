import { roleFor } from './admins.mjs';
import { decodeCover, saveCover, removeCover } from './covers.mjs';
// Workers Builds can deploy the Worker before the D1 migration is applied.
// Retry only the missing-table query, never the upload or request body.
const createTemplates = `CREATE TABLE IF NOT EXISTS card_templates (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  document TEXT NOT NULL,
  revision INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);`;
export async function withTemplates(db, query) {
  try {
    return await query();
  } catch (error) {
    if (!/no such table: (?:main\.)?card_templates\b/i.test(error.message)) throw error;
    await db.prepare(createTemplates).run();
    return query();
  }
}
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export async function templates(req, env, user, { json, readBody, validateDocument, ownsAssets }) {
  const url = new URL(req.url),
    parts = url.pathname.split('/').slice(3),
    id = parts[0];
  if (!id && req.method === 'GET') {
    const rows = await withTemplates(env.DB, () =>
      env.DB.prepare(
        "SELECT id,json_extract(document,'$.title') title,json_array_length(document,'$.pages') pageCount,json_extract(document,'$.publicCover.token') IS NOT NULL isPublic, (owner=? AND json_extract(document,'$.publicCover.token') IS NOT NULL AND json_extract(document,'$.publicCover.renderer') IS NULL) refreshCover,revision,updated_at updated FROM card_templates ORDER BY updated_at DESC",
      ).bind(user.email).all(),
    );
    return json({ templates: rows.results });
  }
  if (!uuid.test(id)) return json({ error: '템플릿을 찾을 수 없습니다.' }, 404);
  // Repair only the already public snapshot. A draft must never replace it.
  if (parts.length === 2 && parts[1] === 'cover' && req.method === 'PUT') {
    if ((await roleFor(env, user.email)) === 'staff') return json({ error: '관리자 전용 작업입니다.' }, 403);
    const revision = Number(url.searchParams.get('revision'));
    if (!Number.isSafeInteger(revision) || revision < 1) return json({ error: '잘못된 버전입니다.' }, 400);
    const where = `id=? AND owner=? AND revision=? AND json_extract(document,'$.publicCover.token') IS NOT NULL
      AND json_extract(document,'$.publicCover.renderer') IS NULL`;
    const previous = await env.DB.prepare(`SELECT json_extract(document,'$.publicCover') cover
      FROM card_templates WHERE ${where}`).bind(id, user.email, revision).first();
    if (!previous) return json({ error: '공개 표지가 변경되었습니다.' }, 409);
    const old = JSON.parse(previous.cover);
    const body = await readBody(req, 750 * 1024);
    let cover;
    try { cover = decodeCover(JSON.parse(new TextDecoder().decode(body))); } catch {}
    if (!cover || cover.width !== old.width || cover.height !== old.height)
      return json({ error: '표지의 크기와 형식을 확인해 주세요.' }, 400);
    const doc = {};
    await saveCover(env, doc, cover);
    let committed = false;
    try {
      const update = await env.DB.prepare(`UPDATE card_templates
        SET document=json_set(document,'$.publicCover',json(?))
        WHERE ${where} AND json_extract(document,'$.publicCover.token')=?`)
        .bind(JSON.stringify(doc.publicCover), id, user.email, revision, old.token).run();
      if (!update.meta.changes) return json({ error: '공개 표지가 변경되었습니다.' }, 409);
      committed = true;
      return json({ revision });
    } finally {
      await removeCover(env, committed ? old.token : doc.publicCover.token);
    }
  }
  if (parts.length === 1 && req.method === 'PUT') {
    if ((await roleFor(env, user.email)) === 'staff') return json({ error: '관리자만 공유할 수 있습니다.' }, 403);
    let input;
    try {
      input = JSON.parse(new TextDecoder().decode(await readBody(req, 850 * 1024)));
    } catch (e) {
      if (e.status) throw e;
      return json({ error: '잘못된 요청입니다.' }, 400);
    }
    const doc = validateDocument(input.document, id),
      rev = input.revision;
    if (doc.workspace !== 'admin')
      return json({ error: '관리자 화면의 원본만 공유할 수 있습니다.' }, 403);
    if (!Number.isSafeInteger(rev) || rev < 0) return json({ error: '공유 버전이 올바르지 않습니다.' }, 400);
    if (!(await ownsAssets(env, doc, user.email)))
      return json({ error: '사용할 수 없는 원본 파일입니다.' }, 403);
    const cover = input.publicCover == null ? null : decodeCover(input.publicCover);
    if (input.publicCover != null && !cover)
      return json({ error: '미리보기 표지가 올바르지 않습니다.' }, 400);
    const previous =
      rev > 0 &&
      (await withTemplates(env.DB, () =>
        env.DB.prepare(
          "SELECT json_extract(document,'$.publicCover.token') token FROM card_templates WHERE id=? AND owner=? AND revision=?",
        )
          .bind(id, user.email, rev)
          .first(),
      ));
    if (cover) await saveCover(env, doc, cover);
    let committed = false;
    try {
      const time = Date.now(),
        body = JSON.stringify(doc);
      const result = await withTemplates(env.DB, () =>
        rev === 0
          ? env.DB.prepare(
              'INSERT OR IGNORE INTO card_templates(id,owner,document,revision,updated_at) VALUES(?,?,?,1,?)',
            )
              .bind(id, user.email, body, time)
              .run()
          : env.DB.prepare(
              'UPDATE card_templates SET document=?,revision=revision+1,updated_at=? WHERE id=? AND owner=? AND revision=?',
            )
              .bind(body, time, id, user.email, rev)
              .run(),
      );
      if (!result.meta.changes)
        return json({ error: '공유 원본이 변경되었습니다. 목록을 다시 열어 주세요.' }, 409);
      committed = true;
      return json({ revision: rev + 1 });
    } finally {
      // A stale publisher must never overwrite or discard the winning cover.
      await removeCover(env, committed ? previous?.token : doc.publicCover?.token);
    }
  }
  if (req.method !== 'GET') return json({ error: '지원하지 않는 요청입니다.' }, 405);
  const row = await withTemplates(env.DB, () =>
    env.DB.prepare('SELECT owner,document,revision FROM card_templates WHERE id=?').bind(id).first(),
  );
  if (!row) return json({ error: '템플릿을 찾을 수 없습니다.' }, 404);
  const doc = JSON.parse(row.document);
  if (parts.length === 1)
    return json({
      id,
      title: doc.title,
      pages: doc.pages.map((p, i) => ({
        name: p.name,
        source: '/api/templates/' + id + '/pages/' + i + '?revision=' + row.revision,
      })),
    });
  if (parts.length !== 3 || parts[1] !== 'pages' || !/^\d+$/.test(parts[2]) || !doc.pages[Number(parts[2])])
    return json({ error: '아트보드를 찾을 수 없습니다.' }, 404);
  if (String(row.revision) !== url.searchParams.get('revision'))
    return json({ error: '템플릿이 변경되었습니다.' }, 409);
  const assetId = doc.pages[Number(parts[2])].svgRef.split('/').pop();
  const asset = await env.DB.prepare('SELECT object_key FROM assets WHERE id=? AND owner=?')
    .bind(assetId, row.owner)
    .first();
  const file = asset && (await env.FILES.get(asset.object_key));
  if (!file) return json({ error: '원본 파일을 찾을 수 없습니다.' }, 404);
  return new Response(file.body, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'attachment; filename="artboard.svg"',
      'Cache-Control': 'private, no-store',
    },
  });
}
