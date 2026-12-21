import mongoose from 'mongoose';

const inningsSummarySchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    loopNumber: { type: Number, default: 0 },
    innings: { type: Number, required: true, min: 1 },
    highlights: [
      {
        label: { type: String, required: true },
        title: { type: String, required: true },
        text: { type: String, required: true },
      },
    ],
    facts: { type: mongoose.Schema.Types.Mixed, default: {} },
    source: { type: String, enum: ['gemini', 'template'], default: 'template' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

inningsSummarySchema.index({ matchId: 1, loopNumber: 1, innings: 1 }, { unique: true });

export const InningsSummary = mongoose.model('InningsSummary', inningsSummarySchema);
