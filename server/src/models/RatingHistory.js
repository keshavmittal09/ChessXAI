import mongoose from 'mongoose';

const ratingHistorySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, enum: ['bullet', 'blitz', 'rapid'], required: true },
  rating: { type: Number, required: true },
  gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game' },
  at: { type: Date, default: Date.now },
});

ratingHistorySchema.index({ userId: 1, category: 1, at: 1 });

export const RatingHistory = mongoose.model('RatingHistory', ratingHistorySchema);
