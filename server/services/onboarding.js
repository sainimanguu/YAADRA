export const ONBOARDING_STEPS = [
  'account-created',
  'patient-registration-started',
  'patient-details-completed',
  'caregiver-information-completed',
  'patient-record-saved',
  'registration-completed',
  'dashboard-unlocked'
];

const DRAFT_FIELD_LIMITS = {
  name: 100,
  age: 4,
  gender: 20,
  phone: 50,
  address: 300,
  medicalNotes: 1000,
  joinedDate: 80,
  preferredLanguage: 20,
  caretakerName: 100,
  caretakerPhone: 50,
  caregiverName: 100,
  caregiverPhone: 50,
  relationship: 80,
  locationStatus: 80
};

export function sanitizeOnboardingDraft(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Registration details must be an object.');
  const draft = {};
  for (const [field, maxLength] of Object.entries(DRAFT_FIELD_LIMITS)) {
    if (value[field] === undefined || value[field] === null) continue;
    const text = String(value[field]).trim();
    if (text.length > maxLength) throw new Error(`Please shorten ${field}.`);
    draft[field] = text;
  }
  return draft;
}

export function getOnboardingProgress(draft = {}) {
  const progress = ['account-created'];
  if (Object.values(draft).some(Boolean)) progress.push('patient-registration-started');
  if (draft.name) progress.push('patient-details-completed');
  if (draft.caretakerName && draft.caregiverName) progress.push('caregiver-information-completed');
  return progress;
}

export function getCompletedOnboardingProgress() {
  return [...ONBOARDING_STEPS];
}
