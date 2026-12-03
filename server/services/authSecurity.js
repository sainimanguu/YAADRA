import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 256;

export function normalizeLogin(value) {
  return String(value || '').trim().toLowerCase();
}

export function normalizePatientIds(patientIds = []) {
  return [...new Set(patientIds.map((id) => String(id)))];
}

export function canAccessPatient(user, patientId) {
  return user?.role === 'admin' || normalizePatientIds(user?.patientIds || []).includes(String(patientId));
}

export function canUsePatientRoute(user, method, path, body = {}) {
  const verb = String(method || '').toUpperCase();
  const routePath = String(path || '/');
  if (user?.role === 'admin') return true;

  const match = routePath.match(/^\/([^/]+)(?:\/|$)/);
  if (match && !canAccessPatient(user, match[1])) return false;
  if (user?.role === 'caregiver') return true;
  if (user?.role !== 'patient') return false;

  if (verb === 'GET') return true;
  if (verb === 'POST' && /^\/[^/]+\/games\/[^/]+\/sessions$/.test(routePath)) return true;
  if (verb === 'POST' && /^\/[^/]+\/tasks\/[^/]+\/undo-completion$/.test(routePath)) return false;
  if (verb === 'PATCH' && /^\/[^/]+\/tasks\/[^/]+$/.test(routePath)) {
    const keys = Object.keys(body || {});
    const allowed = new Set(['completed', 'activityDate', 'completedAt', 'operationId', 'offlineSync']);
    return keys.length > 0
      && keys.every((key) => allowed.has(key))
      && body.completed === true
      && (body.offlineSync !== true || (typeof body.operationId === 'string' && body.operationId.length > 0));
  }
  return false;
}

export async function hashPassword(password) {
  const value = String(password || '');
  if (value.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (value.length > MAX_PASSWORD_LENGTH) throw new Error(`Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`);
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(value, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt}$${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
  const [algorithm, n, r, p, salt, expectedHex] = String(storedHash || '').split('$');
  if (algorithm !== 'scrypt' || !salt || !expectedHex) return false;
  try {
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = Buffer.from(await scrypt(String(password || ''), salt, expected.length, {
      N: Number(n), r: Number(r), p: Number(p)
    }));
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createSessionToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: createHash('sha256').update(token).digest('hex') };
}

export function hashSessionToken(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}

export function sessionCookie(token, maxAgeSeconds = Math.floor(SESSION_DURATION_MS / 1000)) {
  const parts = [
    `yaadra_session=${encodeURIComponent(token)}`,
    'Path=/api',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

export function readSessionCookie(header = '') {
  const entry = String(header).split(';').map((part) => part.trim()).find((part) => part.startsWith('yaadra_session='));
  if (!entry) return '';
  try { return decodeURIComponent(entry.slice('yaadra_session='.length)); } catch { return ''; }
}

