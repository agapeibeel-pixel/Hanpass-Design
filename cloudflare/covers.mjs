// Only a new raster, supplied explicitly by the publishing administrator, may be
// read anonymously. Never use an editable asset ID or a client-provided R2 key.
const coverPath = /^\/covers\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/(\d+)\.jpg$/i;
const key = (token) => 'public-covers/' + token + '.jpg';

export function decodeCover(input) {
  if (!input || ![input.width, input.height].every((n) => Number.isInteger(n) && n > 0 && n <= 8192))
    return null;
  if (typeof input.cover !== 'string' || !input.cover.startsWith('data:image/jpeg;base64,')) return null;
  let bytes;
  try {
    bytes = Uint8Array.from(atob(input.cover.slice('data:image/jpeg;base64,'.length)), (c) =>
      c.charCodeAt(0),
    );
  } catch {
    return null;
  }
  if (
    bytes.length < 4 ||
    bytes.length > 512 * 1024 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    return null;
  return { bytes, width: input.width, height: input.height };
}

export async function saveCover(env, doc, cover) {
  const token = crypto.randomUUID();
  await env.FILES.put(key(token), cover.bytes, { httpMetadata: { contentType: 'image/jpeg' } });
  doc.publicCover = { token, width: cover.width, height: cover.height, renderer: 2 };
}

export async function removeCover(env, token) {
  if (token) await env.FILES.delete(key(token)).catch(() => {});
}

export async function publicGallery(req, env, json) {
  const path = new URL(req.url).pathname;
  if (path === '/gallery.json') {
    try {
      const result = await env.DB.prepare(
        `SELECT id,revision,json_extract(document,'$.title') title,
        json_array_length(document,'$.pages') pageCount,
        json_extract(document,'$.publicCover.width') width,
        json_extract(document,'$.publicCover.height') height
        FROM card_templates WHERE json_extract(document,'$.publicCover.token') IS NOT NULL
        ORDER BY updated_at DESC`,
      ).all();
      return json({
        templates: result.results.map(({ id, title, pageCount, width, height, revision }) => ({
          id,
          title,
          pageCount,
          width,
          height,
          cover: '/covers/' + id + '/' + revision + '.jpg',
        })),
      });
    } catch (err) {
      if (/no such table: (?:main\.)?card_templates\b/i.test(err.message)) return json({ templates: [] });
      throw err;
    }
  }
  const match = path.match(coverPath);
  if (match) {
    const row = await env.DB.prepare(
      "SELECT json_extract(document,'$.publicCover.token') token FROM card_templates WHERE id=? AND revision=?",
    )
      .bind(match[1], Number(match[2]))
      .first();
    if (row?.token) {
      const file = await env.FILES.get(key(row.token));
      if (file)
        return new Response(file.body, {
          headers: {
            'Content-Type': 'image/jpeg',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Cross-Origin-Resource-Policy': 'same-origin',
          },
        });
    }
  }
  return json({ error: '표지를 찾을 수 없습니다.' }, 404);
}
