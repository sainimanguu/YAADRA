import mongoose from 'mongoose';

const gameProgressSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true
    },
    gameId: {
      type: String,
      enum: ['basket', 'sequence', 'missing', 'recognition', 'difference'],
      required: true
    },
    gameName: {
      type: String,
      required: true,
      trim: true
    },
    cognitiveDomain: {
      type: String,
      required: true,
      trim: true
    },
    currentLevel: {
      type: Number,
      default: 1,
      min: 1,
      max: 5
    },
    previousLevel: { type: Number, default: 1, min: 1, max: 5 },
    automaticAdjustmentEnabled: { type: Boolean, default: true },
    successfulSessionsInRow: { type: Number, default: 0, min: 0 },
    challengingSessionsInRow: { type: Number, default: 0, min: 0 },
    totalSessions: {
      type: Number,
      default: 0
    },
    completedSessions: {
      type: Number,
      default: 0
    },
    currentLevelSessions: { type: Number, default: 0, min: 0 },
    latestScore: {
      type: Number,
      default: 0
    },
    bestScore: {
      type: Number,
      default: 0
    },
    averageScore: {
      type: Number,
      default: 0
    },
    averageResponseTime: {
      type: Number,
      default: 0
    },
    overallProgress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    starsEarned: {
      type: Number,
      default: 0
    },
    lastPlayedAt: {
      type: Date,
      default: null
    },
    completionStatus: {
      type: String,
      enum: ['Not Started', 'In Progress', 'Completed'],
      default: 'Not Started'
    }
  },
  { timestamps: true }
);

gameProgressSchema.index({ patientId: 1, gameId: 1 }, { unique: true });

export default mongoose.models.GameProgress || mongoose.model('GameProgress', gameProgressSchema);
