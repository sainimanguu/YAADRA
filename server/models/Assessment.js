import mongoose from 'mongoose';

const assessmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      unique: true,
      index: true
    },
    overallAccuracy: {
      type: Number,
      default: 0
    },
    averageResponseTime: {
      type: Number,
      default: 0
    },
    totalSessionsPlayed: {
      type: Number,
      default: 0
    },
    totalSessionsCompleted: {
      type: Number,
      default: 0
    },
    totalStars: {
      type: Number,
      default: 0
    },
    strongestDomain: {
      type: String,
      default: 'Baseline Pending'
    },
    focusArea: {
      type: String,
      default: 'Baseline Pending'
    },
    cognitiveStatus: {
      type: String,
      default: 'Baseline Pending'
    },
    improvementDelta: {
      type: Number,
      default: 0
    },
    caregiverRemarks: {
      type: String,
      trim: true,
      default: ''
    },
    lastAssessedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

export default mongoose.models.Assessment || mongoose.model('Assessment', assessmentSchema);
