import mongoose from 'mongoose';

const challengeSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    token: { type: String, required: true, unique: true },
    timeControl: { type: String, required: true },
    rated: { type: Boolean, default: false },
    colour: { type: String, enum: ['white', 'black', 'random'], default: 'random' },
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// TTL index: MongoDB deletes the challenge once expiresAt passes.
challengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Challenge = mongoose.model('Challenge', challengeSchema);
