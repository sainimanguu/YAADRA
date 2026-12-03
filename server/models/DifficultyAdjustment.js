import mongoose from 'mongoose';

const difficultyAdjustmentSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    gameId: { type: String, required: true, index: true },
    previousLevel: { type: Number, required: true, min: 1, max: 5 },
    currentLevel: { type: Number, required: true, min: 1, max: 5 },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    adjustmentType: { type: String, enum: ['automatic', 'manual', 'setting'], required: true },
    adjustedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

difficultyAdjustmentSchema.index({ patientId: 1, gameId: 1, adjustedAt: -1 });

export default mongoose.models.DifficultyAdjustment || mongoose.model('DifficultyAdjustment', difficultyAdjustmentSchema);
