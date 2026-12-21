import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['international', 'domestic', 'franchise'],
      required: true,
    },
    country: { type: String, default: '' },
    primaryColor: { type: String, default: '#0ea5e9' },
    secondaryColor: { type: String, default: '#0f172a' },
  },
  { timestamps: true },
);

export const Team = mongoose.model('Team', teamSchema);
