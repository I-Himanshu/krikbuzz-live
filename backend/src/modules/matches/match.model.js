import mongoose from 'mongoose';

const matchTeamSchema = new mongoose.Schema(
  {
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: 'Team' },
    code: { type: String, required: true, uppercase: true },
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    playingXI: [
      {
        playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player' },
        name: { type: String, required: true },
        role: { type: String, default: 'batter' },
        attributes: {
          power: { type: Number, default: 60 },
          technique: { type: Number, default: 60 },
          aggression: { type: Number, default: 60 },
          wicketTaking: { type: Number, default: 40 },
          economy: { type: Number, default: 50 },
        },
      },
    ],
  },
  { _id: false },
);

const batterLineSchema = new mongoose.Schema(
  {
    id: String,
    name: String,
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    out: { type: Boolean, default: false },
    dismissal: { type: String, default: '' },
  },
  { _id: false },
);

const bowlerLineSchema = new mongoose.Schema(
  {
    id: String,
    name: String,
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
  },
  { _id: false },
);

const matchSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    tournamentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Tournament', index: true },
    tournamentCode: { type: String, default: '' },
    tournamentName: { type: String, default: '' },
    format: {
      type: String,
      enum: ['T20I', 'T20', 'ODI', 'Test', 'The Hundred'],
      required: true,
      index: true,
    },
    venue: { type: String, required: true },
    pitch: {
      type: String,
      enum: ['flat', 'green', 'dusty', 'balanced'],
      default: 'balanced',
    },
    oversPerInnings: { type: Number, default: 20 },
    maxDays: { type: Number, default: 1 },
    isDemo: { type: Boolean, default: false },
    isSimulated: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'paused', 'completed', 'archived'],
      default: 'scheduled',
      index: true,
    },
    teams: {
      home: { type: matchTeamSchema, required: true },
      away: { type: matchTeamSchema, required: true },
    },
    toss: {
      winnerCode: { type: String, default: '' },
      decision: { type: String, enum: ['bat', 'bowl', ''], default: '' },
    },
    currentInnings: { type: Number, default: 1 },
    lastSeq: { type: Number, default: 0, min: 0 },
    demoLoopCount: { type: Number, default: 0, min: 0 },
    simState: {
      running: { type: Boolean, default: false },
      intervalMs: { type: Number, default: 2500 },
      phase: { type: String, default: 'powerplay' },
      forcedAction: { type: String, default: null },
      battingTeamCode: { type: String, default: '' },
      bowlingTeamCode: { type: String, default: '' },
      strikerId: { type: String, default: '' },
      nonStrikerId: { type: String, default: '' },
      bowlerId: { type: String, default: '' },
      nextBatterIndex: { type: Number, default: 2 },
      bowlerIndex: { type: Number, default: 0 },
      freeHit: { type: Boolean, default: false },
      day: { type: Number, default: 1 },
      result: { type: String, default: '' },
    },
    scoreboard: {
      battingTeamCode: { type: String, default: '' },
      bowlingTeamCode: { type: String, default: '' },
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      legalBalls: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      runRate: { type: Number, default: 0 },
      target: { type: Number, default: null },
      requiredRate: { type: Number, default: null },
      inningsTotals: {
        type: [
          {
            innings: Number,
            teamCode: String,
            runs: Number,
            wickets: Number,
            overs: String,
          },
        ],
        default: [],
      },
      batters: { type: [batterLineSchema], default: [] },
      bowlers: { type: [bowlerLineSchema], default: [] },
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

matchSchema.index({ status: 1, archivedAt: 1 });
matchSchema.index({ format: 1, status: 1 });
matchSchema.index({ tournamentId: 1, status: 1 });

export const Match = mongoose.model('Match', matchSchema);
