// AI coach (COACH-1 / COACH-2). The LLM never "analyses" anything: it only receives
// structured engine facts (FEN, played move, best move, PV, eval before/after) and its
// answer is rejected if it mentions a move that is not in those facts. Without an API key
// (or if the LLM misbehaves) we fall back to a deterministic, engine-grounded explanation.
import { Chess } from 'chess.js';
import { env } from '../config/env.js';
import { uciToMove } from './rules.service.js';
import { evalToCp } from './classify.service.js';

const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const SIDE = { w: 'White', b: 'Black' };

function sanLine(fen, ucis, max = 6) {
  const chess = new Chess(fen);
  const out = [];
  for (const u of (ucis ?? []).slice(0, max)) {
    try {
      out.push(chess.move(uciToMove(u)).san);
    } catch {
      break;
    }
  }
  return out;
}

export function formatEval(e) {
  if (!e) return '0.00';
  if (typeof e.mate === 'number') return e.mate > 0 ? `M${e.mate}` : `-M${Math.abs(e.mate)}`;
  if (Math.abs(e.cp ?? 0) >= 10000) return e.cp > 0 ? 'checkmate (White wins)' : 'checkmate (Black wins)';
  const p = (e.cp ?? 0) / 100;
  return (p > 0 ? '+' : '') + p.toFixed(2);
}

/** Builds the fact sheet for the move at 1-based `ply`. */
export function buildFacts(game, analysis, ply) {
  if (!Number.isInteger(ply) || ply < 1 || ply > game.moves.length) return null;
  const i = ply - 1;
  const move = game.moves[i];
  const fenBefore = i === 0 ? game.initialFen : game.moves[i - 1].fen;
  const before = analysis.evals[i];
  const after = analysis.evals[i + 1];
  const bestUci = before?.bestUci ?? null;
  const bestSan = bestUci ? sanLine(fenBefore, [bestUci])[0] ?? null : null;
  const pvSan = sanLine(fenBefore, before?.pv ?? []);
  const refutationSan = sanLine(move.fen, after?.pv ?? [], 4);

  // What does the opponent's best reply capture? (grounded "you hung your queen")
  let capturedPiece = null;
  if (after?.pv?.[0]) {
    const target = after.pv[0].slice(2, 4);
    const piece = new Chess(move.fen).get(target);
    if (piece && piece.color === move.by) capturedPiece = PIECE_NAMES[piece.type];
  }

  const sign = move.by === 'w' ? 1 : -1;
  return {
    ply,
    moveNumber: Math.ceil(ply / 2),
    mover: SIDE[move.by],
    moverColor: move.by,
    fenBefore,
    played: move.san,
    playedUci: move.uci,
    best: bestSan,
    bestUci,
    playedWasBest: bestUci === move.uci,
    pv: pvSan,
    refutation: refutationSan,
    capturedPiece,
    evalBefore: formatEval(before),
    evalAfter: formatEval(after),
    lossPawns: analysis.lossPawns?.[i] ?? Math.max(0, (sign * (evalToCp(before) - evalToCp(after))) / 100),
    classification: analysis.classifications?.[i] ?? 'Unknown',
    mateAgainst: typeof after?.mate === 'number' && Math.sign(after.mate) === -sign,
  };
}

export function templateExplanation(f) {
  const num = `${f.moveNumber}${f.moverColor === 'w' ? '.' : '...'}`;
  if (f.playedWasBest || f.classification === 'Best') {
    return `${num}${f.played} was the engine's top choice${f.played.includes('#') ? ' and delivers checkmate' : `; the evaluation stays at ${f.evalAfter} (White's view)`}. ${
      f.pv.length > 1 ? `The idea continues ${f.pv.slice(0, 4).join(' ')}.` : ''
    }`.trim();
  }
  const parts = [];
  parts.push(
    `${num}${f.played} is ${/^[AEIOU]/.test(f.classification) ? 'an' : 'a'} ${f.classification.toLowerCase()}: the evaluation went from ${f.evalBefore} to ${f.evalAfter} (White's view), about ${f.lossPawns.toFixed(1)} pawns lost for ${f.mover}.`,
  );
  if (f.refutation.length) {
    if (f.capturedPiece) parts.push(`It allows ${f.refutation[0]}, which wins your ${f.capturedPiece}.`);
    else if (f.mateAgainst) parts.push(`It allows a forced mate starting with ${f.refutation[0]}.`);
    else parts.push(`The opponent's best reply is ${f.refutation.slice(0, 3).join(' ')}.`);
  }
  if (f.best) {
    parts.push(
      `Better was ${f.best}${f.pv.length > 1 ? `, with the line ${f.pv.slice(0, 5).join(' ')}` : ''}, keeping the position around ${f.evalBefore}.`,
    );
  }
  return parts.join(' ');
}

const SAN_TOKEN = /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])(?:=[QRBN])?[+#]?/g;
const norm = (s) => s.replace(/[+#!?]/g, '');

/** True when every move-like token in `text` is one of the allowed SAN moves. */
export function isGrounded(text, allowed) {
  const allowedSet = new Set(allowed.filter(Boolean).map(norm));
  const tokens = text.match(SAN_TOKEN) ?? [];
  return tokens.every((t) => allowedSet.has(norm(t)));
}

function coachPrompt(f) {
  return [
    'You are a friendly chess coach explaining one move to a 1200-rated player.',
    'Use ONLY the facts below. Never mention any move that is not listed in "allowed moves".',
    'Do not invent evaluations or variations. Plain language, at most 80 words, no markdown.',
    '',
    `Position before the move (FEN): ${f.fenBefore}`,
    `Side to move: ${f.mover}`,
    `Move played: ${f.played} (classification: ${f.classification}, about ${f.lossPawns.toFixed(1)} pawns lost)`,
    `Engine best move: ${f.best ?? 'n/a'}`,
    `Engine best line: ${f.pv.join(' ') || 'n/a'}`,
    `Opponent's best reply after the played move: ${f.refutation.join(' ') || 'n/a'}`,
    f.capturedPiece ? `That reply captures the mover's ${f.capturedPiece}.` : '',
    `Evaluation before: ${f.evalBefore}, after: ${f.evalAfter} (positive = good for White)`,
    `Allowed moves: ${[f.played, f.best, ...f.pv, ...f.refutation].filter(Boolean).join(', ')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

async function callLlm(prompt) {
  if (!env.aiApiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.aiModel)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.aiApiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 400 },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`LLM HTTP ${res.status}`);
  const json = await res.json();
  return json.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() || null;
}

/** Returns { text, source: 'llm' | 'engine', facts }. */
export async function explainMove(facts) {
  const fallback = templateExplanation(facts);
  try {
    const text = await callLlm(coachPrompt(facts));
    const allowed = [facts.played, facts.best, ...facts.pv, ...facts.refutation];
    if (text && isGrounded(text, allowed)) return { text, source: 'llm', facts };
  } catch (err) {
    console.warn('[coach] LLM unavailable, using engine template:', err.message);
  }
  return { text: fallback, source: 'engine', facts };
}

/** COACH-2: 3 key moments for a side + 1 thing to practise. Fully engine-derived. */
export function buildSummary(game, analysis, color) {
  const moments = [];
  game.moves.forEach((m, i) => {
    if (m.by === color) moments.push({ ply: i + 1, loss: analysis.lossPawns[i] ?? 0 });
  });
  const key = moments
    .sort((a, b) => b.loss - a.loss)
    .slice(0, 3)
    .filter((m) => m.loss > 0.2)
    .map((m) => {
      const f = buildFacts(game, analysis, m.ply);
      return { ply: m.ply, san: f.played, classification: f.classification, best: f.best, lossPawns: f.lossPawns, text: templateExplanation(f) };
    });

  const facts = key.map((k) => buildFacts(game, analysis, k.ply));
  let practise = 'Calculation: before each move, list all checks, captures and threats for both sides.';
  if (facts.some((f) => f.capturedPiece)) practise = 'Blunder-check: before you move, ask "what can my opponent capture now?" Your biggest losses came from leaving pieces undefended.';
  else if (facts.some((f) => f.mateAgainst)) practise = 'King safety: your worst moments let the opponent start a mating attack. Keep pawn cover in front of your king.';
  else if (key.length && key.every((k) => k.ply <= 20)) practise = 'Opening principles: develop knights and bishops, castle early, and avoid moving the same piece twice.';
  else if (!key.length) practise = 'You played accurately. Practise converting advantages in endgames.';

  return { color, accuracy: analysis.accuracy?.[color] ?? null, keyMoments: key, practise };
}
