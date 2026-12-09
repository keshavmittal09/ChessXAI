import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema({
  gameId: { type: mongoose.Schema.Types.ObjectId, ref: 'Game', unique: true, required: true },
  messages: [
    {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      username: String,
      text: String,
      at: { type: Date, default: Date.now },
    },
  ],
});

export const Chat = mongoose.model('Chat', chatSchema);
