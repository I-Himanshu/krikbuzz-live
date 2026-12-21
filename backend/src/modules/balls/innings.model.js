import mongoose from 'mongoose';

const inningsSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    loopNumber: { type: Number, default: 0 },
    inningsNumber: { type: Number, required: true, min: 1 },
    battingTeamCode: { type: String, required: true },
    bowlingTeamCode: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    target: { type: Number, default: null },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'declared'],
      default: 'in_progress',
    },
    declared: { type: Boolean, default: false },
    followOn: { type: Boolean, default: false },
  },
  { timestamps: true },
);

inningsSchema.index({ matchId: 1, loopNumber: 1, inningsNumber: 1 }, { unique: true });

export const Innings = mongoose.model('Innings', inningsSchema);
