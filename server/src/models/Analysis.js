import mongoose from 'mongoose';

const evalSchema = new mongoose.Schema(
  { ply: Number, cp: Number, mate: Number, bestUci: String, pv: [String] },
  { _id: false },
);

const analysisSchema = new mongoose.Schema(
  {
    gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', unique: true, required: true },
    depth: Number,
    // evals[i] = evaluation of the position after i plies, always from White's point of view.
    evals: [evalSchema],
    classifications: [String],
    lossPawns: [Number],
    moveAccuracy: [Number],
    accuracy: { w: Number, b: Number },
    // Bumped when the accuracy/classification algorithm changes; older docs are recomputed on read.
    algo: { type: Number, default: 1 },
    explanations: { type: Map, of: String, default: {} },
    summary: { type: Object },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Analysis = mongoose.model('Analysis', analysisSchema);
