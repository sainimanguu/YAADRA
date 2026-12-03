import mongoose from 'mongoose';

const gameLevelProgressSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  gameId: { type: String, enum: ['basket', 'sequence', 'missing', 'recognition', 'difference'], required: true },
  gameName: { type: String, required: true, trim: true },
  level: { type: Number, required: true, min: 1, max: 5 },
  levelName: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['Locked', 'Active', 'Completed'], default: 'Locked' },
  isCurrent: { type: Boolean, default: false },
  progressPercentage: { type: Number, min: 0, max: 100, default: 0 },
  requiredSuccessfulSessions: { type: Number, min: 1, default: 3 },
  successfulSessions: { type: Number, min: 0, default: 0 },
  sessionsPlayed: { type: Number, min: 0, default: 0 },
  completedSessions: { type: Number, min: 0, default: 0 },
  averageAccuracy: { type: Number, min: 0, max: 100, default: null },
  averageResponseTime: { type: Number, min: 0, default: null },
  startDate: { type: Date, default: null },
  completionDate: { type: Date, default: null },
  mainHighlights: [{ type: String, trim: true }],
  performanceSummary: { type: String, trim: true, default: '' },
  aiObservation: {
    text: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['pending', 'generating', 'ready', 'unavailable'], default: 'pending' },
    language: { type: String, enum: ['Assamese', 'Hindi', 'English'], default: 'English' },
    provider: { type: String, default: 'local' },
    modelVersion: { type: String, trim: true, default: 'pending' },
    generatedAt: { type: Date, default: null }
  },
  sourceSessionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'GameSession' }]
}, { timestamps: true });

gameLevelProgressSchema.index({ patientId: 1, gameId: 1, level: 1 }, { unique: true });

export default mongoose.models.GameLevelProgress || mongoose.model('GameLevelProgress', gameLevelProgressSchema);
