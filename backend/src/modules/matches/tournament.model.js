import mongoose from 'mongoose';

const tournamentSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    format: {
      type: String,
      enum: ['T20I', 'T20', 'ODI', 'Test', 'The Hundred'],
      required: true,
    },
    category: {
      type: String,
      enum: ['international', 'domestic', 'franchise'],
      required: true,
    },
    season: { type: String, default: '2026' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Tournament = mongoose.model('Tournament', tournamentSchema);
