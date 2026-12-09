import mongoose from 'mongoose';

const moveSchema = new mongoose.Schema(
  {
    san: String,
    uci: String,
    fen: String,
    by: { type: String, enum: ['w', 'b'] },
    timeLeftMs: Number,
    at: Date,
  },
  { _id: false },
);

export const GAME_STATUS = ['WAITING', 'ACTIVE', 'FINISHED', 'ABORTED', 'VOIDED'];
export const END_REASONS = [
  'CHECKMATE',
  'TIMEOUT',
  'RESIGN',
  'STALEMATE',
  'REPETITION',
  'FIFTY_MOVE',
  'INSUFFICIENT',
  'AGREEMENT',
  'ABANDON',
  'TIMEOUT_VS_INSUFFICIENT',
  'ABORTED',
];

const gameSchema = new mongoose.Schema(
  {
    // For AI games the AI side is null and `aiColor` says which side the engine plays.
    white: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    black: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    aiLevel: { type: Number, min: 1, max: 8 },
    aiColor: { type: String, enum: ['w', 'b', null], default: null },
    timeControl: {
      baseMs: { type: Number, required: true },
      incMs: { type: Number, required: true },
      category: { type: String, enum: ['bullet', 'blitz', 'rapid'], required: true },
      label: String,
    },
    rated: { type: Boolean, default: true },
    mode: { type: String, enum: ['MATCHMAKING', 'CHALLENGE', 'AI'], required: true },
    status: { type: String, enum: GAME_STATUS, default: 'WAITING', index: true },
    initialFen: { type: String, default: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
    moves: { type: [moveSchema], default: [] },
    fen: { type: String, default: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
    turn: { type: String, enum: ['w', 'b'], default: 'w' },
    clocks: {
      wMs: Number,
      bMs: Number,
      // Server timestamp of the last state change; remaining = xMs - (now - lastMoveAt) for the side to move.
      lastMoveAt: Date,
    },
    drawOffer: { type: String, enum: ['w', 'b', null], default: null },
    result: { type: String, enum: ['1-0', '0-1', '1/2-1/2', null], default: null },
    endReason: { type: String, enum: [...END_REASONS, null], default: null },
    ratingBefore: { w: Number, b: Number },
    ratingDelta: { w: Number, b: Number },
    ratingDeltaExact: { w: Number, b: Number },
    pgn: String,
    startedAt: Date,
    endedAt: Date,
    voidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

gameSchema.index({ status: 1, createdAt: -1 });
gameSchema.index({ endedAt: -1 });

export const Game = mongoose.model('Game', gameSchema);
