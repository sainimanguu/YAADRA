import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true
    },
    age: {
      type: Number,
      default: null
    },
    gender: {
      type: String,
      enum: ['Female', 'Male', 'Other', ''],
      default: ''
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    address: {
      type: String,
      trim: true,
      default: ''
    },
    medicalNotes: {
      type: String,
      trim: true,
      default: ''
    },
    joinedDate: {
      type: String,
      trim: true,
      default: () =>
        new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date())
    },
    preferredLanguage: {
      type: String,
      enum: ['Assamese', 'Hindi', 'English'],
      default: 'Assamese'
    },
    timezone: { type: String, trim: true, default: () => process.env.APP_TIMEZONE || 'Asia/Kolkata' },
    caregiverRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Caregiver',
      default: null
    }
  },
  { timestamps: true }
);

export default mongoose.models.Patient || mongoose.model('Patient', patientSchema);
