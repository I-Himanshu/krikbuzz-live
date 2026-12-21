import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', default: null },
    type: {
      type: String,
      enum: ['wicket', 'match_start', 'prediction_scored', 'moderation', 'push_subscription'],
      required: true,
    },
    title: { type: String, default: '' },
    body: { type: String, default: '' },
    read: { type: Boolean, default: false },
    subscription: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Notification = mongoose.model('Notification', notificationSchema);
