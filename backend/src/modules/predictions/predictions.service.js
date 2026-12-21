import { AppError } from '../../utils/AppError.js';
import { Ball, Prediction } from '../models.js';
import { resolveMatch } from '../matches/matchLookup.js';

export async function isOverStarted(matchId, loopNumber, innings, over) {
  const firstBall = await Ball.findOne({ matchId, loopNumber, innings, over }).select('_id').lean();
  return Boolean(firstBall);
}

export async function upsertPrediction({ matchIdOrSlug, userId, innings, over, bucket }) {
  const match = await resolveMatch(matchIdOrSlug);
  const loopNumber = match.demoLoopCount || 0;

  if (over >= (match.oversPerInnings || 20)) {
    throw new AppError(400, 'Over exceeds match overs limit', 'INVALID_OVER');
  }

  // Server-side lock: an over locks as soon as its first delivery (including wide/no-ball) exists.
  const locked = await isOverStarted(match._id, loopNumber, innings, over);
  if (locked) {
    throw new AppError(
      409,
      'Predictions are locked because this over has already started',
      'OVER_LOCKED',
    );
  }

  const filter = { matchId: match._id, userId, innings, over };
  const prediction = await Prediction.findOneAndUpdate(
    filter,
    { $set: { bucket } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );

  return {
    id: prediction._id.toString(),
    matchId: match._id.toString(),
    slug: match.slug,
    userId: userId.toString(),
    innings: prediction.innings,
    over: prediction.over,
    bucket: prediction.bucket,
    scored: prediction.scored,
    points: prediction.points,
    createdAt: prediction.createdAt,
    updatedAt: prediction.updatedAt,
  };
}

export async function listUserPredictions(matchIdOrSlug, userId) {
  const match = await resolveMatch(matchIdOrSlug);
  const docs = await Prediction.find({ matchId: match._id, userId })
    .sort({ innings: 1, over: 1 })
    .lean();

  return docs.map((p) => ({
    id: p._id.toString(),
    matchId: match._id.toString(),
    innings: p.innings,
    over: p.over,
    bucket: p.bucket,
    scored: p.scored,
    points: p.points,
    actualRuns: p.actualRuns,
    actualBucket: p.actualBucket,
    updatedAt: p.updatedAt,
  }));
}
