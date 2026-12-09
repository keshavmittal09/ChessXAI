// 8 AI strengths: Stockfish skill level + search limits, plus a chance of a random legal move
// at the bottom levels so they genuinely feel different.
export const AI_LEVELS = [
  { level: 1, label: 'Beginner', skill: 0, depth: 1, movetime: 50, randomness: 0.45, approx: 400 },
  { level: 2, label: 'Novice', skill: 2, depth: 2, movetime: 100, randomness: 0.25, approx: 700 },
  { level: 3, label: 'Casual', skill: 5, depth: 4, movetime: 150, randomness: 0.1, approx: 1000 },
  { level: 4, label: 'Club', skill: 8, depth: 6, movetime: 250, randomness: 0.03, approx: 1300 },
  { level: 5, label: 'Strong club', skill: 11, depth: 8, movetime: 400, randomness: 0, approx: 1600 },
  { level: 6, label: 'Expert', skill: 14, depth: 10, movetime: 600, randomness: 0, approx: 1900 },
  { level: 7, label: 'Master', skill: 17, depth: 12, movetime: 800, randomness: 0, approx: 2200 },
  { level: 8, label: 'Maximum', skill: 20, depth: 16, movetime: 1200, randomness: 0, approx: 2700 },
];
