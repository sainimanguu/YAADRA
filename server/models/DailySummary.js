import mongoose from 'mongoose';

const plannedActivitySchema = new mongoose.Schema({
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'DailyTask', default: null },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  time: { type: String, default: 'All Day' },
  tag: { type: String, default: 'Daily Care' },
  type: { type: String, default: 'daily_care' },
  icon: { type: String, default: 'task_alt' },
  recommendedGameId: { type: String, default: '' }
}, { _id: false });

const gamePerformanceSchema = new mongoose.Schema({
  gameId: { type: String, required: true },
  gameName: { type: String, required: true },
  sessions: { type: Number, default: 0 },
  completedSessions: { type: Number, default: 0 },
  averageAccuracy: { type: Number, default: null },
  averageScore: { type: Number, default: null },
  averageResponseTime: { type: Number, default: null },
  averageAttempts: { type: Number, default: null },
  durationSeconds: { type: Number, default: null }
}, { _id: false });

const aiObservationSchema = new mongoose.Schema({
  text: { type: String, default: '' },
  translations: {
    English: { type: String, default: '' },
    Hindi: { type: String, default: '' },
    Assamese: { type: String, default: '' }
  },
  status: { type: String, enum: ['pending', 'generating', 'ready', 'unavailable'], default: 'pending' },
  provider: { type: String, default: 'local' },
  modelVersion: { type: String, default: 'pending' },
  generatedAt: { type: Date, default: null },
  nextRetryAt: { type: Date, default: null }
}, { _id: false });

const dailySummarySchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
  activityDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  timezone: { type: String, required: true, default: 'Asia/Kolkata' },
  archiveStatus: { type: String, enum: ['open', 'archived'], default: 'open', index: true },
  planCaptured: { type: Boolean, default: true },
  plannedActivities: { type: [plannedActivitySchema], default: [] },
  plannedActivitiesCount: { type: Number, default: null },
  completedActivitiesCount: { type: Number, default: 0 },
  completedActivityNames: { type: [String], default: [] },
  dailyProgressPercentage: { type: Number, default: null },
  gamesPlayed: { type: Number, default: 0 },
  completedGameSessions: { type: Number, default: 0 },
  totalActivityDurationSeconds: { type: Number, default: null },
  gamePerformanceSummary: { type: [gamePerformanceSchema], default: [] },
  mainHighlights: { type: [String], default: [] },
  aiObservation: { type: aiObservationSchema, default: () => ({ status: 'pending' }) },
  sourceSessionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'GameSession' }],
  sourceActivityCompletionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'DailyActivityCompletion' }],
  sourceVersion: { type: String, default: '' },
  archivedAt: { type: Date, default: null }
}, { timestamps: true });

dailySummarySchema.index({ patientId: 1, activityDate: 1 }, { unique: true });
dailySummarySchema.index({ patientId: 1, archiveStatus: 1, activityDate: -1 });

export default mongoose.models.DailySummary || mongoose.model('DailySummary', dailySummarySchema);
