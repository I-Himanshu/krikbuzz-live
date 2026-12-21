import mongoose from 'mongoose';

const chatReactionSchema = new mongoose.Schema(
  {
    emoji: { type: String, required: true },
    userIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: false },
);

const chatSchema = new mongoose.Schema(
  {
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    username: { type: String, required: true },
    avatar: { type: String, default: '' },
    text: { type: String, required: true, maxlength: 500 },
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', default: null },
    reactions: { type: [chatReactionSchema], default: [] },
    deleted: { type: Boolean, default: false },
    deletedBy: { type: String, enum: ['self', 'admin', null], default: null },
    moderationStatus: { type: String, enum: ['approved', 'removed'], default: 'approved' },
  },
  { timestamps: { createdAt: true, updatedAt: true } },
);

chatSchema.index({ matchId: 1, createdAt: -1 });

export const Chat = mongoose.model('Chat', chatSchema);
