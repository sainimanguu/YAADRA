import mongoose from 'mongoose';

const dailyActivityCompletionSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'DailyTask', required: true },
  activityDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  scheduledTime: { type: String, trim: true, default: '' },
  timezone: { type: String, required: true, default: 'Asia/Kolkata' },
  completed: { type: Boolean, required: true, default: false },
  completedAt: { type: Date, default: null },
  operationId: { type: String, trim: true, default: '' },
  syncSource: { type: String, enum: ['online', 'offline', 'legacy'], default: 'online' }
}, { timestamps: true });

dailyActivityCompletionSchema.index({ patientId:  1, taskId: 1, activityDate: 1 }, { unique: true });
dailyActivityCompletionSchema.index({ patientId: 1, activityDate: 1 });

export default mongoose.models.DailyActivityCompletion || mongoose.model('DailyActivityCompletion', dailyActivityCompletionSchema);
