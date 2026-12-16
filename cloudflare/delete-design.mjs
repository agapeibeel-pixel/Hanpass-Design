import { versionList } from './versions.mjs';
import { roleFor } from './admins.mjs';
import { removeCover } from './covers.mjs';
import { withTemplates } from './templates.mjs';

export async function deleteDesign(env, owner, id, params, projectSpace, json) {
  if (await roleFor(env, owner) === 'staff') return json({ error: '관리자 전용 작업입니다.' }, 403);
  const revision = Number(params.get('revision'));
  const published = Number(params.get('published') ?? -1);
  if (!Number.isSafeInteger(revision) || revision < 1 || !Number.isSafeInteger(published) || published < 0)
    return json({ error: '삭제할 버전을 확인해 주세요.' }, 400);

  const db = env.DB;
  const match = `owner=? AND id=? AND revision=? AND json_extract(document,'$.kind')='cardnews'
    AND ${projectSpace}='admin' AND COALESCE(
      (SELECT revision FROM card_templates WHERE owner=projects.owner AND id=projects.id),0)=?`;
  const args = [owner, id, revision, published];
  const conflict = () => json({ error: '디자인이 변경되었거나 삭제되었습니다. 새로고침해 주세요.' }, 409);
  const source = await withTemplates(db, () => db.prepare(`
    SELECT document, (SELECT document FROM card_templates WHERE owner=projects.owner AND id=projects.id) snapshot
    FROM projects WHERE ${match}`).bind(...args).first());
  if (!source) return conflict();

  const ids = new Set();
  for (const doc of [source.document, source.snapshot]) {
    if (doc) for (const page of JSON.parse(doc).pages) ids.add(page.svgRef.slice('/api/assets/'.length));
  }
  const history = await versionList(db, projectSpace, owner, id, 'admin');
  for (const { document } of history)
    for (const page of document.pages) ids.add(page.svgRef.slice('/api/assets/'.length));
  // Recheck both versions in the transaction. A stale draft must never unpublish a newer snapshot.
  const [draft, shared, files] = await db.batch([
    db.prepare(`DELETE FROM projects WHERE ${match} RETURNING id`).bind(...args),
    db.prepare(`DELETE FROM card_templates WHERE owner=? AND id=? AND revision=?
      AND NOT EXISTS (SELECT 1 FROM projects WHERE owner=? AND id=?)
      RETURNING json_extract(document,'$.publicCover.token') AS token`).bind(owner, id, published, owner, id),
    // Only retire this design's private uploads, never files shared with another working copy.
    db.prepare(`DELETE FROM assets WHERE owner=? AND object_key LIKE '%/admin/%'
      AND NOT EXISTS (SELECT 1 FROM projects WHERE owner=? AND id=?)
      AND id IN (SELECT value FROM json_each(?))
      AND NOT EXISTS (SELECT 1 FROM projects, json_each(projects.document,'$.pages') p
        WHERE projects.owner=assets.owner AND json_extract(p.value,'$.svgRef')='/api/assets/'||assets.id)
      AND NOT EXISTS (SELECT 1 FROM project_versions v, json_each(v.document,'$.pages') p
        WHERE v.owner=assets.owner AND json_extract(p.value,'$.svgRef')='/api/assets/'||assets.id)
      AND NOT EXISTS (SELECT 1 FROM card_templates, json_each(card_templates.document,'$.pages') p
        WHERE card_templates.owner=assets.owner AND json_extract(p.value,'$.svgRef')='/api/assets/'||assets.id)
      RETURNING object_key`).bind(owner, owner, id, JSON.stringify([...ids])),
  ]);
  if (!draft.results.length) return conflict();
  await removeCover(env, shared.results[0]?.token);
  if (files.results.length) {
    try {
      await env.FILES.delete(files.results.map(file => file.object_key));
    } catch (error) {
      console.error('Failed to remove retired design files', error);
    }
  }
  return json({ deleted: id });
}
