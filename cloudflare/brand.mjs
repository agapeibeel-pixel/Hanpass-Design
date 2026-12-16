import { roleFor } from './admins.mjs';

// Keep shared media independent from private design references. Never accept an
// object key or an existing asset id from the upload request.
const table = `CREATE TABLE IF NOT EXISTS brand_library(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
 mime TEXT NOT NULL, created INTEGER NOT NULL, owner TEXT NOT NULL)`;
const categories = ['brand', 'product', 'people', 'flag', 'currency', 'other'];
export function imageType(bytes) {
  const head = String.fromCharCode(...bytes.slice(0, 12));
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (head.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (head.startsWith('RIFF') && head.slice(8) === 'WEBP') return 'image/webp';
}
export async function brand(req, env, user, { json, readBody }) {
  const url = new URL(req.url),
    db = env.DB;
  const match = url.pathname.match(/^\/api\/brand(?:\/([a-f0-9-]{36}))?$/);
  if (!match) return json({ error: '잘못된 자산 주소입니다.' }, 404);
  const id = match[1];
  const write = req.method !== 'GET';
  if (write && (await roleFor(env, user.email)) === 'staff')
    return json({ error: '관리자 전용 작업입니다.' }, 403);
  const sql = async (query, ...params) => {
    const run = () =>
      db
        .prepare(query)
        .bind(...params)
        .all();
    try {
      return await run();
    } catch (e) {
      if (!/no such table: (?:main\.)?brand_library\b/i.test(e.message)) throw e;
      await db.prepare(table).run();
      return run();
    }
  };
  if (!write && !id) {
    const rows = await sql('SELECT id,name,category,mime FROM brand_library ORDER BY created DESC,id');
    return json({ assets: rows.results });
  }
  if (!write && id) {
    const [row] = (await sql('SELECT mime FROM brand_library WHERE id=?', id)).results;
    const file = row && (await env.FILES.get('brand/' + id));
    if (!file) return json({ error: '자산을 찾을 수 없습니다.' }, 404);
    return new Response(file.body, {
      headers: {
        'Content-Type': row.mime,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  }
  if (req.method === 'POST' && !id) {
    const name = url.searchParams.get('name')?.trim(),
      category = url.searchParams.get('category');
    if (!name || name.length > 80 || /[\x00-\x1f]/.test(name) || !categories.includes(category))
      return json({ error: '자산 이름과 분류를 확인해 주세요.' }, 400);
    const bytes = await readBody(req, 12 * 1024 * 1024);
    const mime = imageType(bytes);
    if (!mime || mime !== req.headers.get('Content-Type'))
      return json({ error: 'JPG, PNG 또는 WebP 파일을 선택해 주세요.' }, 415);
    const key = crypto.randomUUID();
    await env.FILES.put('brand/' + key, bytes, { httpMetadata: { contentType: mime } });
    try {
      await sql(
        'INSERT INTO brand_library(id,name,category,mime,created,owner) VALUES(?,?,?,?,?,?)',
        key,
        name,
        category,
        mime,
        Date.now(),
        user.email,
      );
    } catch (e) {
      await env.FILES.delete('brand/' + key);
      throw e;
    }
    return json({ id: key, name, category, mime }, 201);
  }
  if (req.method === 'DELETE' && id) {
    const result = await sql('DELETE FROM brand_library WHERE id=? RETURNING id', id);
    if (!result.results.length) return json({ error: '자산을 찾을 수 없습니다.' }, 404);
    await env.FILES.delete('brand/' + id);
    return json({ deleted: id });
  }
  return json({ error: '지원하지 않는 요청입니다.' }, 405);
}
