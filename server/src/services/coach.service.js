// AI coach (COACH-1 / COACH-2). The LLM never "analyses" anything: it only receives
// structured engine facts (FEN, played move, best move, PV, eval before/after) and its
// answer is rejected if it mentions a move that is not in those facts. Without an API key
// (or if the LLM misbehaves) we fall back to a deterministic, engine-grounded explanation.
import { Chess } from 'chess.js';
import { env } from '../config/env.js';
import { uciToMove } from './rules.service.js';
import { evalToCp, winPct } from './classify.service.js';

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
    mateFor: typeof after?.mate === 'number' && Math.sign(after.mate) === sign,
    // Winning chances for the mover (0..100) before and after the move.
    winBefore: Math.round(winPct(sign * evalToCp(before))),
    winAfter: Math.round(winPct(sign * evalToCp(after))),
  };
}

export function templateExplanation(f) {
  const num = `${f.moveNumber}${f.moverColor === 'w' ? '.' : '...'}`;
  const line = (arr, n) => arr.slice(0, n).join(' ');
  const mates = f.played.includes('#');
  const decidedLost = f.winBefore <= 8;
  const decidedWon = f.winBefore >= 92 && f.winAfter >= 85;

  if (mates) return `${num}${f.played} delivers checkmate. Game over.`;

  if (f.playedWasBest || f.classification === 'Best') {
    const idea = f.pv.length > 1 ? ` The idea continues ${line(f.pv, 4)}.` : '';
    const mate = f.mateFor ? ' It keeps a forced mate on the board.' : '';
    return `${num}${f.played} is the engine's top choice; the evaluation stays at ${f.evalAfter}.${mate}${idea}`;
  }

  if (f.classification === 'Excellent' || f.classification === 'Good') {
    const alt = f.best ? ` The engine slightly preferred ${f.best}${f.pv.length > 1 ? ` (${line(f.pv, 3)})` : ''}.` : '';
    return `${num}${f.played} is ${f.classification === 'Excellent' ? 'an excellent' : 'a good'} move, only ${f.lossPawns.toFixed(1)} pawns from the best.${alt}`;
  }

  const parts = [];
  const article = /^[AEIOU]/.test(f.classification) ? 'an' : 'a';
  parts.push(`${num}${f.played} is ${article} ${f.classification.toLowerCase()}: the evaluation went from ${f.evalBefore} to ${f.evalAfter}, about ${f.lossPawns.toFixed(1)} pawns lost for ${f.mover}.`);
  if (f.refutation.length) {
    if (f.capturedPiece) parts.push(`It allows ${f.refutation[0]}, which wins the ${f.capturedPiece}.`);
    else if (f.mateAgainst) parts.push(`It allows a forced mate starting with ${f.refutation[0]}.`);
    else parts.push(`The strongest reply is ${line(f.refutation, 3)}.`);
  }
  if (f.best) parts.push(`Better was ${f.best}${f.pv.length > 1 ? `, for example ${line(f.pv, 5)}` : ''}.`);
  if (decidedLost) parts.push('The position was already lost, so this changed little in practice.');
  else if (decidedWon) parts.push(`${f.mover} is still winning, but ${f.best ?? 'the engine move'} was the cleaner way.`);
  else if (f.winBefore - f.winAfter >= 30) parts.push(`Winning chances dropped from ${f.winBefore}% to ${f.winAfter}%: this was a turning point.`);
  return parts.join(' ');
}

/** Engine notes for every move + summaries for both sides: instant, free, no LLM. */
export function reviewExtras(game, analysis) {
  const notes = game.moves.map((_, i) => {
    const f = buildFacts(game, analysis, i + 1);
    return f ? templateExplanation(f) : '';
  });
  return { notes, summary: { w: buildSummary(game, analysis, 'w'), b: buildSummary(game, analysis, 'b') } };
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
    `You are a friendly chess coach talking directly to the player who had ${f.mover === 'White' ? 'White' : 'Black'} (call them "you"), rated about 1200.`,
    'Use ONLY the facts below. Never mention any move that is not listed in "allowed moves".',
    'Do not invent evaluations or variations. Plain language, 2-3 sentences, at most 70 words, no markdown.',
    'Explain the chess IDEA in words (development, centre control, king safety, a hanging piece, a threat, a weakened square).',
    'Do not read out the engine line move by move; mention at most two moves by name.',
    '',
    `Position before the move (FEN): ${f.fenBefore}`,
    `Side to move: ${f.mover}`,
    `Move played: ${f.played} (classification: ${f.classification}, about ${f.lossPawns.toFixed(1)} pawns lost)`,
    `Engine best move: ${f.best ?? 'n/a'}`,
    `Engine best line: ${f.pv.join(' ') || 'n/a'}`,
    `Opponent's best reply after the played move: ${f.refutation.join(' ') || 'n/a'}`,
    f.capturedPiece ? `That reply captures the mover's ${f.capturedPiece}.` : '',
    `Evaluation before: ${f.evalBefore}, after: ${f.evalAfter} (positive = good for White)`,
    `${f.mover}'s winning chances: ${f.winBefore}% before, ${f.winAfter}% after.`,
    'Say WHY the move is good or bad (what it allows or misses) and, if it was not best, what the better idea was. If the position was already decided, say so.',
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
    if (m.by !== color) return;
    // Rank by lost winning chances, so blunders in already-decided positions don't crowd out real turning points.
    const sign = color === 'w' ? 1 : -1;
    const drop = winPct(sign * evalToCp(analysis.evals[i])) - winPct(sign * evalToCp(analysis.evals[i + 1]));
    moments.push({ ply: i + 1, loss: analysis.lossPawns[i] ?? 0, drop });
  });
  const key = moments
    .filter((m) => m.loss > 0.5 && m.drop > 3)
    .sort((a, b) => b.drop - a.drop || b.loss - a.loss)
    .slice(0, 3)
    .sort((a, b) => a.ply - b.ply)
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
