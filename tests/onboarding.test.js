import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCompletedOnboardingProgress,
  getOnboardingProgress,
  sanitizeOnboardingDraft
} from '../server/services/onboarding.js';

test('onboarding draft accepts only existing patient and caregiver form fields', () => {
  const draft = sanitizeOnboardingDraft({
    name: '  Asha Das  ',
    age: 74,
    caretakerName: '  Mira  ',
    caregiverName: '  Arun  ',
    patientIds: ['another-patient'],
    role: 'admin'
  });

  assert.deepEqual(draft, { name: 'Asha Das', age: '74', caretakerName: 'Mira', caregiverName: 'Arun' });
});

test('onboarding draft rejects invalid payloads and overlong values', () => {
  assert.throws(() => sanitizeOnboardingDraft(null), /must be an object/);
  assert.throws(() => sanitizeOnboardingDraft({ name: 'a'.repeat(101) }), /shorten name/);
});

test('onboarding progress advances only when matching registration details are saved', () => {
  assert.deepEqual(getOnboardingProgress({}), ['account-created']);
  assert.deepEqual(getOnboardingProgress({ name: 'Asha' }), [
    'account-created', 'patient-registration-started', 'patient-details-completed'
  ]);
  assert.deepEqual(getOnboardingProgress({ name: 'Asha', caretakerName: 'Mira', caregiverName: 'Arun' }), [
    'account-created', 'patient-registration-started', 'patient-details-completed', 'caregiver-information-completed'
  ]);
  assert.equal(getCompletedOnboardingProgress().at(-1), 'dashboard-unlocked');
});
