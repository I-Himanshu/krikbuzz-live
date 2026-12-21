import mongoose from 'mongoose';

const predictionResultSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    innings: { type: Number, required: true, min: 1 },
    over: { type: Number, required: true, min: 0 },
    predictedBucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    actualBucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    actualRuns: { type: Number, required: true, min: 0 },
    points: { type: Number, enum: [0, 3, 10], required: true },
    scoredAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

predictionResultSchema.index({ matchId: 1, userId: 1, innings: 1, over: 1 }, { unique: true });
predictionResultSchema.index({ scoredAt: -1, points: -1 });
predictionResultSchema.index({ matchId: 1, points: -1 });

export const PredictionResult = mongoose.model('PredictionResult', predictionResultSchema);
