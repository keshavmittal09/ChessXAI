import mongoose from 'mongoose';

const categoryStats = { wins: { type: Number, default: 0 }, losses: { type: Number, default: 0 }, draws: { type: Number, default: 0 } };

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, minlength: 3, maxlength: 20 },
    usernameLower: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['PLAYER', 'ADMIN'], default: 'PLAYER' },
    ratings: {
      bullet: { type: Number, default: 1200 },
      blitz: { type: Number, default: 1200 },
      rapid: { type: Number, default: 1200 },
    },
    gamesPlayed: {
      bullet: { type: Number, default: 0 },
      blitz: { type: Number, default: 0 },
      rapid: { type: Number, default: 0 },
    },
    stats: {
      bullet: categoryStats,
      blitz: categoryStats,
      rapid: categoryStats,
      vsAI: categoryStats,
    },
    isBanned: { type: Boolean, default: false },
    flagged: { type: Boolean, default: false },
    flagReason: { type: String },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

userSchema.pre('validate', function setLower(next) {
  if (this.username) this.usernameLower = this.username.toLowerCase();
  next();
});

userSchema.index({ 'ratings.bullet': -1 });
userSchema.index({ 'ratings.blitz': -1 });
userSchema.index({ 'ratings.rapid': -1 });

/** Public-safe shape. Never includes passwordHash or moderation internals. */
userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    username: this.username,
    ratings: this.ratings,
    gamesPlayed: this.gamesPlayed,
    stats: this.stats,
    createdAt: this.createdAt,
  };
};

userSchema.methods.toSelf = function toSelf() {
  return { ...this.toPublic(), email: this.email, role: this.role, isBanned: this.isBanned };
};

export const User = mongoose.model('User', userSchema);
