import { create } from 'zustand';

/** Matchmaking queue status pushed by the server (queue:joined / queue:status / queue:left). */
export const useQueue = create((set) => ({
  status: null, // { timeControl, rated, waitedMs, band, suggestAI }
  lobby: { online: 0, liveGames: 0, inQueue: 0 },
  setStatus: (status) => set({ status }),
  setLobby: (lobby) => set({ lobby }),
}));
