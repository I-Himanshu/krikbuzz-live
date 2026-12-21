import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    innings: { type: Number, required: true, min: 1 },
    over: { type: Number, required: true, min: 0 },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    lockedAt: { type: Date, default: null },
    scored: { type: Boolean, default: false },
    points: { type: Number, default: null },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, enum: ['0-5', '6-10', '11+', null], default: null },
  },
  { timestamps: true },
);

predictionSchema.index({ matchId: 1, userId: 1, innings: 1, over: 1 }, { unique: true });
predictionSchema.index({ matchId: 1, innings: 1, over: 1, scored: 1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
