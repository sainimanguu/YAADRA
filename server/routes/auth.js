import express from 'express';
import mongoose from 'mongoose';
import AuthSession from '../models/AuthSession.js';
import AuthUser from '../models/AuthUser.js';
import Patient from '../models/Patient.js';
import { attachSession, requireAdmin, requireSession } from '../middleware/auth.js';
import { getCompletedOnboardingProgress, getOnboardingProgress, sanitizeOnboardingDraft } from '../services/onboarding.js';
import {
  createSessionToken, hashPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, normalizeLogin,
  normalizePatientIds, SESSION_DURATION_MS, sessionCookie, verifyPassword
} from '../services/authSecurity.js';

const router = express.Router();
const failures = new Map();
const MAX_LOGIN_FAILURES = 8;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;

function publicUser(user) {
  const patientIds = normalizePatientIds(user.patientIds || []);
  const hasPatients = patientIds.length > 0;
  const staleCompletion = user.role === 'caregiver' && !hasPatients && user.onboardingStatus === 'dashboard-unlocked';
  const status = user.role === 'caregiver' && !hasPatients
    ? (user.onboardingStatus && !staleCompletion ? user.onboardingStatus : 'account-created')
    : 'dashboard-unlocked';
  const onboardingProgress = user.role === 'caregiver' && !hasPatients
    ? staleCompletion ? ['account-created'] : [...new Set(['account-created', ...(user.onboardingProgress || [])])]
    : [...new Set([...getCompletedOnboardingProgress(), ...(user.onboardingProgress || [])])];
  return {
    id: String(user._id || user.id),
    username: user.username,
    email: user.email || '',
    displayName: user.displayName,
    role: user.role,
    patientIds,
    onboardingStatus: status,
    onboardingProgress,
    active: user.active !== false
  };
}

function registrationEnabled() {
  return process.env.AUTH_ALLOW_REGISTRATION !== 'false';
}

async function makeSession(user, res) {
  const { token, tokenHash } = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await AuthSession.create({ tokenHash, userId: user._id, expiresAt });
  res.setHeader('Set-Cookie', sessionCookie(token));
  return expiresAt;
}

function validateAccountInput({ username, email, displayName, password, role, patientIds }) {
  if (!displayName?.trim() || displayName.trim().length > 100) return 'Enter a name of 100 characters or fewer.';
  if (!username?.trim() || !/^[a-z0-9._-]{3,40}$/i.test(username.trim())) return 'Username must be 3 to 40 letters, numbers, dots, underscores, or dashes.';
  if (email && (String(email).length > 254 || !/^\S+@\S+\.\S+$/.test(String(email).trim()))) return 'Enter a valid email address.';
  if (String(password || '').length < MIN_PASSWORD_LENGTH) return `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (String(password || '').length > MAX_PASSWORD_LENGTH) return `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  if (!['patient', 'caregiver', 'admin'].includes(role)) return 'Choose a valid account role.';
  if (role === 'patient' && normalizePatientIds(patientIds || []).length !== 1) return 'A patient account must be assigned to exactly one patient record.';
  return '';
}

router.get('/session', attachSession, (req, res) => {
  if (!req.authUser) return res.status(401).json({ authenticated: false, registrationEnabled: registrationEnabled() });
  res.json({ authenticated: true, user: publicUser(req.authUser), expiresAt: req.authSessionExpiresAt, registrationEnabled: registrationEnabled() });
});

router.post('/login', async (req, res, next) => {
  try {
    const identifier = normalizeLogin(req.body?.identifier);
    if (identifier.length > 254 || String(req.body?.password || '').length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ error: 'Enter a valid username or email and password.' });
    }
    const key = `${req.ip || 'unknown'}:${identifier}`;
    if (failures.size > 10000) {
      for (const [attemptKey, attempt] of failures) {
        if (attempt.until <= Date.now()) failures.delete(attemptKey);
      }
    }
    const current = failures.get(key);
    if (current && current.until <= Date.now()) failures.delete(key);
    if ((failures.get(key)?.count || 0) >= MAX_LOGIN_FAILURES) {
      return res.status(429).json({ error: 'Too many sign-in attempts. Please wait 15 minutes and try again.', code: 'LOGIN_RATE_LIMIT' });
    }
    const user = await AuthUser.findOne({ $or: [{ username: identifier }, { email: identifier }], active: true }).select('+passwordHash');
    const valid = user && await verifyPassword(req.body?.password, user.passwordHash);
    if (!valid) {
      const previous = failures.get(key);
      failures.set(key, { count: (previous?.count || 0) + 1, until: Date.now() + FAILURE_WINDOW_MS });
      return res.status(401).json({ error: 'The username or password was not recognized.', code: 'INVALID_CREDENTIALS' });
    }
    failures.delete(key);
    const expiresAt = await makeSession(user, res);
    res.json({ authenticated: true, user: publicUser(user), expiresAt, registrationEnabled: registrationEnabled() });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', attachSession, async (req, res, next) => {
  try {
    if (req.authSessionId) await AuthSession.deleteOne({ _id: req.authSessionId });
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    if (!registrationEnabled()) return res.status(404).json({ error: 'Account registration is not enabled.' });
    const input = { ...req.body, role: 'caregiver', patientIds: [] };
    if (!String(input.email || '').trim()) return res.status(400).json({ error: 'Enter an email address.' });
    if (input.password !== input.confirmPassword) return res.status(400).json({ error: 'The passwords do not match.' });
    const validation = validateAccountInput(input);
    if (validation) return res.status(400).json({ error: validation });
    const user = await AuthUser.create({
      username: normalizeLogin(input.username),
      email: input.email ? normalizeLogin(input.email) : undefined,
      displayName: String(input.displayName).trim(),
      passwordHash: await hashPassword(input.password),
      role: 'caregiver',
      patientIds: [],
      onboardingStatus: 'account-created',
      onboardingProgress: ['account-created'],
      onboardingDraft: null
    });
    const expiresAt = await makeSession(user, res);
    res.status(201).json({ authenticated: true, user: publicUser(user), expiresAt, registrationEnabled: registrationEnabled() });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: 'That username or email is already in use.' });
    next(error);
  }
});

router.use(attachSession, requireSession);

router.get('/onboarding', async (req, res, next) => {
  try {
    if (req.authUser.role !== 'caregiver') return res.status(403).json({ error: 'Caregiver onboarding is not available for this account.', code: 'ACCESS_DENIED' });
    const user = await AuthUser.findById(req.authUser._id).select('patientIds onboardingStatus onboardingProgress onboardingDraft').lean();
    if (!user) return res.status(401).json({ error: 'Please sign in to continue.', code: 'AUTH_REQUIRED' });
    const hasPatients = (user.patientIds || []).length > 0;
    const staleCompletion = !hasPatients && user.onboardingStatus === 'dashboard-unlocked';
    res.json({
      onboardingStatus: hasPatients ? 'dashboard-unlocked' : (staleCompletion ? 'account-created' : user.onboardingStatus || 'account-created'),
      onboardingProgress: staleCompletion ? ['account-created'] : user.onboardingProgress || ['account-created'],
      hasPatientRecords: hasPatients,
      draft: hasPatients ? null : user.onboardingDraft || null
    });
  } catch (error) { next(error); }
});

router.put('/onboarding', async (req, res, next) => {
  try {
    if (req.authUser.role !== 'caregiver') return res.status(403).json({ error: 'Caregiver onboarding is not available for this account.', code: 'ACCESS_DENIED' });
    const patientIds = normalizePatientIds(req.authUser.patientIds || []);
    if (patientIds.length) return res.status(409).json({ error: 'This caregiver account already has a patient registration.' });
    let draft;
    try { draft = sanitizeOnboardingDraft(req.body?.draft); } catch (error) { return res.status(400).json({ error: error.message }); }

    const progress = getOnboardingProgress(draft);
    const onboardingStatus = progress.at(-1);
    const user = await AuthUser.findByIdAndUpdate(req.authUser._id, {
      $set: { onboardingDraft: draft, onboardingProgress: progress, onboardingStatus }
    }, { returnDocument: 'after' }).lean();
    res.json({ onboardingStatus: user.onboardingStatus, onboardingProgress: user.onboardingProgress, draft: user.onboardingDraft });
  } catch (error) { next(error); }
});

router.get('/users', requireAdmin, async (_req, res, next) => {
  try {
    const users = await AuthUser.find().sort({ createdAt: -1 }).lean();
    res.json({ users: users.map(publicUser) });
  } catch (error) { next(error); }
});

router.post('/users', requireAdmin, async (req, res, next) => {
  try {
    const input = req.body || {};
    const validation = validateAccountInput(input);
    if (validation) return res.status(400).json({ error: validation });
    const patientIds = normalizePatientIds(input.patientIds || []);
    if (patientIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) return res.status(400).json({ error: 'Choose valid patient records.' });
    const patientCount = await Patient.countDocuments({ _id: { $in: patientIds } });
    if (patientCount !== patientIds.length) return res.status(400).json({ error: 'One or more patient records could not be found.' });
    const user = await AuthUser.create({
      username: normalizeLogin(input.username),
      email: input.email ? normalizeLogin(input.email) : undefined,
      displayName: String(input.displayName).trim(),
      passwordHash: await hashPassword(input.password),
      role: input.role,
      patientIds,
      ...(input.role === 'caregiver' ? {
        onboardingStatus: patientIds.length ? 'dashboard-unlocked' : 'account-created',
        onboardingProgress: patientIds.length ? getCompletedOnboardingProgress() : ['account-created']
      } : {})
    });
    res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: 'That username or email is already in use.' });
    next(error);
  }
});

router.patch('/users/:userId', requireAdmin, async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ error: 'Invalid account ID.' });
    const user = await AuthUser.findById(userId);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    const updates = req.body || {};
    if (updates.role !== undefined && !['patient', 'caregiver', 'admin'].includes(updates.role)) {
      return res.status(400).json({ error: 'Choose a valid account role.' });
    }
    if (updates.patientIds !== undefined && !Array.isArray(updates.patientIds)) return res.status(400).json({ error: 'Patient assignments must be a list of patient IDs.' });
    const previousPatientIds = normalizePatientIds(user.patientIds);
    const patientIds = updates.patientIds === undefined ? previousPatientIds : normalizePatientIds(updates.patientIds || []);
    const role = updates.role || user.role;
    if (role === 'patient' && patientIds.length !== 1) return res.status(400).json({ error: 'A patient account must be assigned to exactly one patient record.' });
    if (patientIds.some((id) => !mongoose.Types.ObjectId.isValid(id)) || await Patient.countDocuments({ _id: { $in: patientIds } }) !== patientIds.length) {
      return res.status(400).json({ error: 'One or more patient records could not be found.' });
    }
    const disablingOrDemoting = updates.active === false || (updates.role && updates.role !== user.role);
    if (String(user._id) === String(req.authUser._id) && disablingOrDemoting) {
      return res.status(400).json({ error: 'You cannot disable or change your own administrator account.' });
    }
    if (user.role === 'admin' && disablingOrDemoting) {
      const otherAdmins = await AuthUser.countDocuments({ role: 'admin', active: true, _id: { $ne: user._id } });
      if (!otherAdmins) return res.status(400).json({ error: 'Keep at least one active administrator account.' });
    }
    if (updates.displayName !== undefined && (!String(updates.displayName).trim() || String(updates.displayName).trim().length > 100)) {
      return res.status(400).json({ error: 'Enter a name of 100 characters or fewer.' });
    }
    if (updates.active !== undefined && typeof updates.active !== 'boolean') return res.status(400).json({ error: 'Account status must be active or disabled.' });
    const accessChanged = (updates.role !== undefined && updates.role !== user.role)
      || (updates.patientIds !== undefined && [...patientIds].sort().join(',') !== [...previousPatientIds].sort().join(','));
    if (updates.displayName !== undefined) user.displayName = String(updates.displayName).trim();
    if (updates.role !== undefined) user.role = updates.role;
    if (updates.patientIds !== undefined || updates.role !== undefined) user.patientIds = patientIds;
    if (updates.active !== undefined) user.active = Boolean(updates.active);
    await user.save();
    if (!user.active || accessChanged) await AuthSession.deleteMany({ userId: user._id });
    res.json({ user: publicUser(user) });
  } catch (error) { next(error); }
});

export default router;
