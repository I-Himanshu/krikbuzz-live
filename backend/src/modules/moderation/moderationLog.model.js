import mongoose from 'mongoose';

const moderationLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    chatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', default: null },
    action: {
      type: String,
      enum: ['block', 'warn', 'restrict', 'mute', 'ban', 'delete', 'override', 'unrestrict'],
      required: true,
    },
    reason: { type: String, required: true },
    source: { type: String, enum: ['blocklist', 'gemini', 'admin'], required: true },
    textExcerpt: { type: String, default: '' },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

moderationLogSchema.index({ createdAt: -1 });

export const ModerationLog = mongoose.model('ModerationLog', moderationLogSchema);
