import mongoose from 'mongoose';

const commentarySchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    seq: { type: Number, required: true, min: 1 },
    lang: { type: String, enum: ['en', 'hi', 'hinglish'], required: true, default: 'en' },
    text: { type: String, required: true },
    style: { type: String, default: 'balanced' },
    source: { type: String, enum: ['gemini', 'template'], default: 'template' },
    validated: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

commentarySchema.index({ matchId: 1, seq: 1, lang: 1 }, { unique: true });

export const Commentary = mongoose.model('Commentary', commentarySchema);
