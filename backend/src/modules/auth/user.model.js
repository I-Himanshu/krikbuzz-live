import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['fan', 'admin'], default: 'fan', index: true },
    username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    displayName: { type: String, trim: true, default: '' },
    avatar: { type: String, default: '' },
    favouriteTeam: { type: String, default: '' },
    country: { type: String, default: '' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    warningCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'restricted', 'banned'], default: 'active' },
    mutedUntil: { type: Date, default: null },
    restrictionReason: { type: String, default: null },
  },
  { timestamps: true },
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    role: this.role,
    username: this.username || null,
    displayName: this.displayName || this.name,
    avatar: this.avatar || '',
    favouriteTeam: this.favouriteTeam || '',
    country: this.country || '',
    timezone: this.timezone || 'Asia/Kolkata',
    status: this.status,
    warningCount: this.warningCount,
    mutedUntil: this.mutedUntil,
  };
};

export const User = mongoose.model('User', userSchema);
