import { clearCookie, createToken, isAuthed, safeEqual, sessionCookie } from './_lib/session.js';

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });

/**
 * GET    /api/auth  -> { authenticated: boolean }   (session check)
 * POST   /api/auth  -> { password }  sets HTTP-only signed cookie on match
 * DELETE /api/auth  -> clears the cookie (logout)
 */
async function handler(req) {
  if (req.method === 'GET') return json({ authenticated: isAuthed(req) });

  if (req.method === 'DELETE') return json({ ok: true }, 200, { 'set-cookie': clearCookie() });

  if (req.method === 'POST') {
    if (!process.env.ADMIN_PASSWORD) return json({ error: 'ADMIN_PASSWORD is not configured on the server.' }, 500);

    let body = {};
    try {
      body = await req.json();
    } catch {
      /* ignore */
    }

    const ok = typeof body.password === 'string' && safeEqual(body.password, process.env.ADMIN_PASSWORD);
    if (!ok) {
      await new Promise((r) => setTimeout(r, 800)); // slow down brute-force guessing
      return json({ error: 'Incorrect password.' }, 401);
    }
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(createToken()) });
  }

  return json({ error: 'Method not allowed' }, 405);
}

export default { fetch: handler };
