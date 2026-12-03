import mongoose from 'mongoose';

const caregiverSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      unique: true,
      index: true
    },
    caretakerName: {
      type: String,
      required: true,
      trim: true
    },
    caregiverName: {
      type: String,
      required: true,
      trim: true
    },
    relationship: {
      type: String,
      trim: true,
      default: 'Family Caregiver'
    },
    caretakerPhone: {
      type: String,
      trim: true,
      default: ''
    },
    caregiverPhone: {
      type: String,
      trim: true,
      default: ''
    },
    locationStatus: {
      type: String,
      trim: true,
      default: 'At home'
    },
    notes: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

export default mongoose.models.Caregiver || mongoose.model('Caregiver', caregiverSchema);
