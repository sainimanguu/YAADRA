import mongoose from 'mongoose';

const gameSessionSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true
    },
    activityDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    operationId: { type: String, trim: true },
    durationSeconds: { type: Number, min: 0, default: null },
    gameProgressId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GameProgress',
      required: true
    },
    gameId: {
      type: String,
      enum: ['basket', 'sequence', 'missing', 'recognition', 'difference'],
      required: true,
      index: true
    },
    gameName: {
      type: String,
      required: true,
      trim: true
    },
    level: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    responseTime: {
      type: Number,
      required: true,
      min: 0
    },
    correctAnswers: { type: Number, default: 0, min: 0 },
    incorrectAnswers: { type: Number, default: 0, min: 0 },
    attempts: { type: Number, default: 1, min: 1 },
    nextLevel: { type: Number, min: 1, max: 5 },
    adjustmentReason: { type: String, trim: true, default: '' },
    adjustmentType: { type: String, enum: ['automatic', 'manual', 'none'], default: 'none' },
    passed: {
      type: Boolean,
      required: true
    },
    starsEarned: {
      type: Number,
      default: 0
    },
    playedAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

gameSessionSchema.index({ patientId: 1, operationId: 1 }, {
  unique: true,
  partialFilterExpression: { operationId: { $type: 'string' } }
});

export default mongoose.models.GameSession || mongoose.model('GameSession', gameSessionSchema);
