import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reportedId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game' },
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, enum: ['OPEN', 'DISMISSED', 'ACTIONED'], default: 'OPEN', index: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export const Report = mongoose.model('Report', reportSchema);
