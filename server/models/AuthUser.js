import mongoose from 'mongoose';

const authUserSchema = new mongoose.Schema({
  username: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
  email: { type: String, trim: true, lowercase: true, sparse: true, unique: true, index: true },
  displayName: { type: String, required: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['patient', 'caregiver', 'admin'], required: true, index: true },
  patientIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Patient', index: true }],
  onboardingStatus: {
    type: String,
    enum: ['account-created', 'patient-registration-started', 'patient-details-completed', 'caregiver-information-completed', 'patient-record-saved', 'registration-completed', 'dashboard-unlocked'],
    default: 'account-created'
  },
  onboardingProgress: [{
    type: String,
    enum: ['account-created', 'patient-registration-started', 'patient-details-completed', 'caregiver-information-completed', 'patient-record-saved', 'registration-completed', 'dashboard-unlocked']
  }],
  onboardingDraft: { type: mongoose.Schema.Types.Mixed, default: null },
  onboardingCompletedAt: { type: Date, default: null },
  active: { type: Boolean, default: true, index: true },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.models.AuthUser || mongoose.model('AuthUser', authUserSchema);
