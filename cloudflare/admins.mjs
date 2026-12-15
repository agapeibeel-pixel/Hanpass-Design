// Called only with identities from verified Cloudflare Access claims.
export function normalizeEmail(value) {
  if (typeof value !== 'string') return '';
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)
    ? email
    : '';
}

function configuredAdmins(env) {
  return new Set(
    (env.CARDNEWS_ADMIN_EMAILS || '')
      .split(',')
      .map(normalizeEmail)
      .filter(
        (email) => email && (!env.ALLOWED_EMAIL_DOMAIN || email.endsWith('@' + env.ALLOWED_EMAIL_DOMAIN)),
      ),
  );
}

export async function isOwner(env, email) {
  if (!env.CARDNEWS_OWNER_SHA256 || !email) return false;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email));
  const hex = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
  return hex === env.CARDNEWS_OWNER_SHA256;
}

// A Workers Build may precede D1 migrations. Retry only a missing table.
async function withAdmins(db, query) {
  try {
    return await query();
  } catch (error) {
    if (!/no such table: (?:main\.)?card_admins\b/i.test(error.message)) throw error;
    await db
      .prepare(
        'CREATE TABLE IF NOT EXISTS card_admins (email TEXT PRIMARY KEY, added_by TEXT NOT NULL, created_at INTEGER NOT NULL)',
      )
      .run();
    return query();
  }
}

export async function roleFor(env, email) {
  if (await isOwner(env, email)) return 'owner';
  if (configuredAdmins(env).has(email)) return 'admin';
  if (
    env.DB &&
    (await withAdmins(env.DB, () =>
      env.DB.prepare('SELECT 1 FROM card_admins WHERE email=?').bind(email).first(),
    ))
  )
    return 'admin';
  return 'staff';
}

export async function admins(req, env, user, { json, readBody }) {
  if (!(await isOwner(env, user.email))) return json({ error: '최고 관리자만 변경할 수 있습니다.' }, 403);
  const fixed = configuredAdmins(env);
  fixed.delete(user.email);
  if (req.method === 'GET') {
    const { results } = await withAdmins(env.DB, () =>
      env.DB.prepare('SELECT email FROM card_admins ORDER BY created_at DESC, email').all(),
    );
    return json({
      admins: [
        { email: user.email, role: 'owner' },
        ...Array.from(fixed, (email) => ({ email, role: 'configured' })),
        ...results
          .filter((row) => row.email !== user.email && !fixed.has(row.email))
          .map((row) => ({ email: row.email, role: 'admin' })),
      ],
      domain: env.ALLOWED_EMAIL_DOMAIN,
    });
  }
  if (!['POST', 'DELETE'].includes(req.method)) return json({ error: '지원하지 않는 요청입니다.' }, 405);
  if (req.headers.get('Content-Type')?.split(';')[0] !== 'application/json')
    return json({ error: 'JSON 요청이 필요합니다.' }, 415);
  const bytes = await readBody(req, 1024);
  let email;
  try {
    email = normalizeEmail(JSON.parse(new TextDecoder().decode(bytes))?.email);
  } catch {
    return json({ error: '올바른 JSON이 아닙니다.' }, 400);
  }
  if (email === user.email || fixed.has(email)) return json({ error: '고정된 관리자 계정입니다.' }, 409);
  if (!email || !email.endsWith('@' + env.ALLOWED_EMAIL_DOMAIN))
    return json({ error: '회사 이메일 주소를 확인해 주세요.' }, 400);
  if (req.method === 'POST') {
    const result = await withAdmins(env.DB, () =>
      env.DB.prepare(
        'INSERT INTO card_admins(email,added_by,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING',
      )
        .bind(email, user.email, Date.now())
        .run(),
    );
    if (!result.meta.changes) return json({ error: '이미 등록된 관리자입니다.' }, 409);
    return json({ email }, 201);
  }
  const result = await withAdmins(env.DB, () =>
    env.DB.prepare('DELETE FROM card_admins WHERE email=?').bind(email).run(),
  );
  if (!result.meta.changes) return json({ error: '이미 해제된 관리자입니다.' }, 404);
  return json({ email });
}
