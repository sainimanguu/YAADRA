import mongoose from 'mongoose';

const dailyTaskSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true
    },
    type: {
      type: String,
      trim: true,
      default: 'daily_care'
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    time: {
      type: String,
      trim: true,
      default: 'All Day'
    },
    desc: {
      type: String,
      trim: true,
      default: ''
    },
    tag: {
      type: String,
      trim: true,
      default: 'Daily Care'
    },
    icon: {
      type: String,
      trim: true,
      default: 'task_alt'
    },
    recommendedGameId: { type: String, default: '' },
    sourceAIRecommendationId: { type: String, default: '', index: true },
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: {
      type: Date,
      default: null
    },
    active: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export default mongoose.models.DailyTask || mongoose.model('DailyTask', dailyTaskSchema);
