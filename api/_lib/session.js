import crypto from 'node:crypto';

export const COOKIE_NAME = 'admin_session';
const TTL_SECONDS = 60 * 60 * 12; // 12 hours

function secretKey() {
  const base =
    process.env.SESSION_SECRET ||
    `${process.env.SUPABASE_SERVICE_ROLE_KEY || ''}::${process.env.ADMIN_PASSWORD || ''}`;
  return crypto.createHash('sha256').update(base).digest();
}

const sign = (data) => crypto.createHmac('sha256', secretKey()).update(data).digest('base64url');

/** Constant-time string comparison (hashes first so lengths never leak). */
export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function createToken() {
  const payload = Buffer.from(
    JSON.stringify({ exp: Math.floor(Date.now() / 1000) + TTL_SECONDS, n: crypto.randomBytes(8).toString('hex') }),
  ).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token) {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = sign(payload);
  if (!sig || sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof exp === 'number' && exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

function readCookie(req, name) {
  const raw = req.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}

export const isAuthed = (req) => verifyToken(readCookie(req, COOKIE_NAME));

const secureFlag = () => (process.env.VERCEL_ENV === 'development' ? '' : '; Secure');

export const sessionCookie = (token) =>
  `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${TTL_SECONDS}${secureFlag()}`;

export const clearCookie = () =>
  `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0${secureFlag()}`;
