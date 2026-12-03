import mongoose from 'mongoose';

const aiRecommendationSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: ['game', 'routine'], required: true },
    targetId: { type: String, required: true },
    targetName: { type: String, required: true, trim: true },
    recommendationType: { type: String, required: true, trim: true },
    reason: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    evidenceIds: { type: [String], default: [] },
    supportingData: { type: [String], default: [] },
    source: { type: String, enum: ['ai', 'data'], default: 'ai' },
    status: { type: String, enum: ['pending', 'accepted', 'rejected', 'dismissed'], default: 'pending' },
    reviewedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

const aiInsightSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    reportType: {
      type: String,
      enum: ['analysis', 'recommendations', 'weekly_report', 'monthly_report', 'custom_report'],
      required: true
    },
    language: { type: String, enum: ['Assamese', 'Hindi', 'English'], default: 'English', required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    sourceSessionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'GameSession' }],
    sourceRoutineIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DailyTask' }],
    sourceVersion: { type: String, required: true },
    cacheKey: { type: String, required: true, unique: true, index: true },
    generationStatus: { type: String, enum: ['generating', 'ready'], default: 'generating', index: true },
    generationMode: { type: String, enum: ['gemini', 'openai', 'data_fallback'], default: 'data_fallback' },
    provider: { type: String, default: 'local' },
    modelVersion: { type: String, default: 'data-template-v1' },
    fallbackReason: { type: String, trim: true, default: '' },
    summary: { type: String, trim: true, default: '' },
    observations: { type: [mongoose.Schema.Types.Mixed], default: [] },
    metrics: { type: mongoose.Schema.Types.Mixed, default: {} },
    unavailableMetrics: { type: [String], default: [] },
    recommendations: { type: [aiRecommendationSchema], default: [] },
    generatedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

aiInsightSchema.index({ patientId: 1, generatedAt: -1 });

export default mongoose.models.AIInsight || mongoose.model('AIInsight', aiInsightSchema);
