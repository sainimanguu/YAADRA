import AuthSession from '../models/AuthSession.js';
import AuthUser from '../models/AuthUser.js';
import { hashSessionToken, readSessionCookie } from '../services/authSecurity.js';

export async function attachSession(req, _res, next) {
  try {
    const token = readSessionCookie(req.headers.cookie);
    if (!token) return next();
    const session = await AuthSession.findOne({ tokenHash: hashSessionToken(token), expiresAt: { $gt: new Date() } })
      .select('+tokenHash')
      .lean();
    if (!session) return next();
    const user = await AuthUser.findOne({ _id: session.userId, active: true }).lean();
    if (user) req.authUser = user;
    req.authSessionId = session._id;
    req.authSessionExpiresAt = session.expiresAt;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireSession(req, res, next) {
  if (!req.authUser) return res.status(401).json({ error: 'Please sign in to continue.', code: 'AUTH_REQUIRED' });
  next();
}

export function requireAdmin(req, res, next) {
  if (req.authUser?.role !== 'admin') return res.status(403).json({ error: 'Administrator access is required.', code: 'ACCESS_DENIED' });
  next();
}

export function requireCaregiverOrAdmin(req, res, next) {
  if (!['caregiver', 'admin'].includes(req.authUser?.role)) {
    return res.status(403).json({ error: 'Caregiver access is required for this information.', code: 'ACCESS_DENIED' });
  }
  next();
}
