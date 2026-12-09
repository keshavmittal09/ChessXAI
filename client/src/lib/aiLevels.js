// 8 AI strengths ("Oracle" ranks in the UI): Stockfish skill level + search limits, plus a chance of a random legal move
// at the bottom levels so they genuinely feel different.
export const AI_LEVELS = [
  { level: 1, title: 'The Novice', label: 'Beginner', skill: 0, depth: 1, movetime: 50, randomness: 0.45, approx: 400 },
  { level: 2, title: 'The Scout', label: 'Novice', skill: 2, depth: 2, movetime: 100, randomness: 0.25, approx: 700 },
  { level: 3, title: 'The Sentinel', label: 'Casual', skill: 5, depth: 4, movetime: 150, randomness: 0.1, approx: 1000 },
  { level: 4, title: 'The Tactician', label: 'Club', skill: 8, depth: 6, movetime: 250, randomness: 0.03, approx: 1300 },
  { level: 5, title: 'The Warden', label: 'Strong club', skill: 11, depth: 8, movetime: 400, randomness: 0, approx: 1600 },
  { level: 6, title: 'The Conqueror', label: 'Expert', skill: 14, depth: 10, movetime: 600, randomness: 0, approx: 1900 },
  { level: 7, title: 'The Grandmaster', label: 'Master', skill: 17, depth: 12, movetime: 800, randomness: 0, approx: 2200 },
  { level: 8, title: 'The Inevitable', label: 'Maximum', skill: 20, depth: 16, movetime: 1200, randomness: 0, approx: 2700, quote: 'Doomsday has come.' },
];
