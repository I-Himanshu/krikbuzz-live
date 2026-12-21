import mongoose from 'mongoose';
import { AppError } from '../../utils/AppError.js';
import { Match } from './match.model.js';

export async function resolveMatch(idOrSlug) {
  if (!idOrSlug || typeof idOrSlug !== 'string') {
    throw new AppError(404, 'Match not found', 'MATCH_NOT_FOUND');
  }

  let match = null;
  if (mongoose.isValidObjectId(idOrSlug)) {
    match = await Match.findById(idOrSlug);
  }
  if (!match) {
    match = await Match.findOne({ slug: idOrSlug.toLowerCase().trim() });
  }
  if (!match) {
    throw new AppError(404, `Match not found: ${idOrSlug}`, 'MATCH_NOT_FOUND');
  }
  return match;
}
