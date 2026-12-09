import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useSettings = create(
  persist(
    (set) => ({
      sound: true,
      lowTimeSound: true,
      chatEnabled: true,
      toggle: (key) => set((s) => ({ [key]: !s[key] })),
    }),
    { name: 'chess-arena-settings' },
  ),
);
