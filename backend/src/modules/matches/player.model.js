import mongoose from 'mongoose';

const playerSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', required: true, index: true },
    teamCode: { type: String, required: true, uppercase: true, index: true },
    role: {
      type: String,
      enum: ['batter', 'bowler', 'allrounder', 'wicketkeeper'],
      required: true,
    },
    battingStyle: { type: String, default: 'Right-hand bat' },
    bowlingStyle: { type: String, default: 'None' },
    attributes: {
      power: { type: Number, min: 0, max: 100, default: 60 },
      technique: { type: Number, min: 0, max: 100, default: 60 },
      aggression: { type: Number, min: 0, max: 100, default: 60 },
      wicketTaking: { type: Number, min: 0, max: 100, default: 40 },
      economy: { type: Number, min: 0, max: 100, default: 50 },
    },
    careerStats: {
      matches: { type: Number, default: 0 },
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      average: { type: Number, default: 0 },
      strikeRate: { type: Number, default: 0 },
      economy: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

export const Player = mongoose.model('Player', playerSchema);
