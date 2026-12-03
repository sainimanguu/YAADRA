import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessPatient, canUsePatientRoute, hashPassword, readSessionCookie,
  sessionCookie, verifyPassword
} from '../server/services/authSecurity.js';
import { requireSession } from '../server/middleware/auth.js';
import { authorizeAIInsightsPatient, authorizePatientRoutes } from '../server/middleware/patientAccess.js';

const patientA = '65ab00000000000000000001';
const patientB = '65ab00000000000000000002';

function responseMock() {
  return {
    code: 200,
    body: null,
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('backend middleware rejects requests without a verified session', () => {
  const res = responseMock();
  let continued = false;
  requireSession({}, res, () => { continued = true; });
  assert.equal(res.code, 401);
  assert.equal(res.body.code, 'AUTH_REQUIRED');
  assert.equal(continued, false);
});

test('patient APIs and AI insights middleware reject cross-patient requests', () => {
  const user = { role: 'caregiver', patientIds: [patientA] };
  const patientRes = responseMock();
  authorizePatientRoutes({ authUser: user, method: 'GET', path: `/${patientB}`, body: {} }, patientRes, () => {});
  assert.equal(patientRes.code, 403);

  const insightRes = responseMock();
  authorizeAIInsightsPatient({ authUser: user, params: { patientId: patientB } }, insightRes, () => {});
  assert.equal(insightRes.code, 403);
});

test('patient and caregiver access remains scoped to assigned patient IDs', () => {
  const caregiver = { role: 'caregiver', patientIds: [patientA] };
  assert.equal(canAccessPatient(caregiver, patientA), true);
  assert.equal(canAccessPatient(caregiver, patientB), false);
  assert.equal(canUsePatientRoute(caregiver, 'GET', `/${patientB}`), false);
  assert.equal(canUsePatientRoute(caregiver, 'GET', `/${patientA}`), true);
  assert.equal(canUsePatientRoute(caregiver, 'POST', `/${patientA}/tasks/task-id/undo-completion`, {}), true);
  assert.equal(canAccessPatient({ role: 'admin', patientIds: [] }, patientB), true);
});

test('patient role can only read own records, record sessions, and complete tasks', () => {
  const patient = { role: 'patient', patientIds: [patientA] };
  assert.equal(canUsePatientRoute(patient, 'GET', `/${patientA}`), true);
  assert.equal(canUsePatientRoute(patient, 'GET', `/${patientB}`), false);
  assert.equal(canUsePatientRoute(patient, 'POST', `/${patientA}/games/basket/sessions`, { accuracy: 100 }), true);
  assert.equal(canUsePatientRoute(patient, 'POST', `/${patientA}/memories`, {}), false);
  assert.equal(canUsePatientRoute(patient, 'PUT', `/${patientA}`, {}), false);
  assert.equal(canUsePatientRoute(patient, 'PATCH', `/${patientA}/tasks/task-id`, { completed: true }), true);
  assert.equal(canUsePatientRoute(patient, 'PATCH', `/${patientA}/tasks/task-id`, { completed: false }), false);
  assert.equal(canUsePatientRoute(patient, 'PATCH', `/${patientA}/tasks/task-id`, { completed: true, title: 'Edit' }), false);
  assert.equal(canUsePatientRoute(patient, 'POST', `/${patientA}/tasks/task-id/undo-completion`, {}), false);
  assert.equal(canUsePatientRoute(patient, 'DELETE', `/${patientA}/tasks/task-id`), false);
});

test('password hashing uses a salted verifier and rejects mismatches', async () => {
  const hash = await hashPassword('A safe test password 44');
  assert.notEqual(hash, 'A safe test password 44');
  assert.equal(await verifyPassword('A safe test password 44', hash), true);
  assert.equal(await verifyPassword('incorrect password 1', hash), false);
  await assert.rejects(() => hashPassword('short'), /at least 12 characters/);
});

test('session cookie is HttpOnly, path-limited, and parseable', () => {
  const cookie = sessionCookie('opaque-test-token');
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Path=\/api/);
  assert.equal(readSessionCookie(`theme=light; ${cookie}`), 'opaque-test-token');
  assert.equal(readSessionCookie('theme=light'), '');
});
