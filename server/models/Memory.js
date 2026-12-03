import mongoose from 'mongoose';

const memorySchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true
    },
    imageStorageRef: { type: String, required: true, unique: true },
    imageMimeType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    category: {
      type: String,
      enum: ['Family', 'Friends', 'Places', 'Household objects', 'Personal items'],
      required: true
    },
    tags: { type: [String], default: [] },
    uploadedByCaregiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Caregiver',
      required: true
    },
    uploadedByName: { type: String, required: true, trim: true },
    useInActivities: { type: Boolean, default: true }
  },
  { timestamps: true }
);

memorySchema.index({ patientId: 1, createdAt: -1 });

export default mongoose.models.Memory || mongoose.model('Memory', memorySchema);
