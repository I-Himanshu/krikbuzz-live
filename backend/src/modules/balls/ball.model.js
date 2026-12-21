import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    seq: { type: Number, required: true, min: 1 },
    loopNumber: { type: Number, default: 0 },
    innings: { type: Number, required: true, min: 1 },
    over: { type: Number, required: true, min: 0 },
    ballInOver: { type: Number, required: true, min: 0 },
    legal: { type: Boolean, required: true },
    batter: {
      id: { type: String, required: true },
      name: { type: String, required: true },
    },
    bowler: {
      id: { type: String, required: true },
      name: { type: String, required: true },
    },
    runs: { type: Number, required: true, min: 0 },
    extras: { type: Number, default: 0, min: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    totalRuns: { type: Number, required: true, min: 0 },
    wicket: { type: Boolean, default: false },
    wicketType: {
      type: String,
      enum: ['none', 'bowled', 'caught', 'lbw', 'run_out', 'stumped'],
      default: 'none',
    },
    dismissedBatter: { type: String, default: null },
    isFreeHit: { type: Boolean, default: false },
    phase: { type: String, default: 'middle' },
    totals: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      legalBalls: { type: Number, required: true },
      overs: { type: String, required: true },
      runRate: { type: Number, required: true },
      target: { type: Number, default: null },
      requiredRate: { type: Number, default: null },
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });
ballSchema.index({ matchId: 1, loopNumber: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
