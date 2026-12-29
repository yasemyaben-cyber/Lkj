export const DICE_ROLL_MS = 840;
export const GRID = 15;
export const CELL = 40;
export const MAX_PROGRESS = 57;
export const TRACK = [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7], [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14], [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7]];
export const STAR_CELLS = [0, 1, 9, 13, 14, 22, 26, 27, 35, 39, 40, 48];
export const SAFE = new Set(STAR_CELLS);
export const REFERENCE_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const safeForState = state => state.players.length > 4 ? SIX_SAFE : state.boardVersion === 'reference-zip-v1' ? REFERENCE_SAFE : SAFE;
export const PLAYER_DEFS = [{
  key: 'red',
  name: 'Kırmızı',
  color: '#c2504a',
  light: '#edb3ad',
  dark: '#6f2622',
  start: 0,
  yardRect: [0, 0, 6, 6],
  yard: [[1.968, 1.945], [3.745, 1.945], [1.968, 3.7], [3.745, 3.7]],
  yard2: [[1.968, 1.945], [3.745, 3.7]],
  home: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]]
}, {
  key: 'green',
  name: 'Yeşil',
  color: '#3d8d72',
  light: '#a9d8c5',
  dark: '#1d4a3b',
  start: 13,
  yardRect: [9, 0, 6, 6],
  yard: [[10.289, 1.923], [12.043, 1.923], [10.289, 3.689], [12.043, 3.689]],
  yard2: [[10.289, 1.923], [12.043, 3.689]],
  home: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]]
}, {
  key: 'yellow',
  name: 'Sarı',
  color: '#c99a3e',
  light: '#ecd294',
  dark: '#6b4c14',
  start: 26,
  yardRect: [9, 9, 6, 6],
  yard: [[10.968, 10.379], [12.745, 10.379], [10.968, 12.111], [12.745, 12.111]],
  yard2: [[10.968, 10.379], [12.745, 12.111]],
  home: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
}, {
  key: 'blue',
  name: 'Mavi',
  color: '#4e6fa6',
  light: '#adc3e2',
  dark: '#253b62',
  start: 39,
  yardRect: [0, 9, 6, 6],
  yard: [[1.266, 10.345], [3.043, 10.345], [1.266, 12.1], [3.043, 12.1]],
  yard2: [[1.266, 10.345], [3.043, 12.1]],
  home: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]]
}];
export { SIX_TRACK } from './six-board.js';
import { SIX_TRACK, sixDefinitions } from './six-board.js';
const extraDefs = [{
  key: 'purple',
  name: 'Mor',
  color: '#9d72c8',
  light: '#d5b9ed',
  dark: '#503165'
}, {
  key: 'cyan',
  name: 'Turkuaz',
  color: '#39aab9',
  light: '#a6e5eb',
  dark: '#20555d'
}];
export const COLOR_DEFS = [...PLAYER_DEFS, ...extraDefs];
export const SIX_DEFS = sixDefinitions(COLOR_DEFS);
export const SIX_SAFE = new Set(SIX_DEFS.flatMap((p, s) => [p.start, s * 13 + 2]));
export const trackLength = (playerCount = 4) => playerCount > 4 ? 78 : 52;
export const maxProgress = (playerCount = 4) => trackLength(playerCount) + 5;
export const globalIndex = (seat, progress, playerCount = 4) => ((playerCount > 4 ? SIX_DEFS : PLAYER_DEFS)[seat].start + progress) % trackLength(playerCount);
export function yardSlots(seat, tokenCount = 4, playerCount = 4) {
  const p = (playerCount > 4 ? SIX_DEFS : PLAYER_DEFS)[seat];
  return tokenCount === 2 ? p.yard2 : p.yard;
}
export function cellFor(seat, progress, tokenIndex = 0, tokenCount = 4, playerCount = 4) {
  if (progress < 0) {
    const [x, y] = yardSlots(seat, tokenCount, playerCount)[tokenIndex];
    return {
      x,
      y,
      yard: true
    };
  }
  if (progress < trackLength(playerCount)) {
    const gi = globalIndex(seat, progress, playerCount);
    const [x, y] = (playerCount > 4 ? SIX_TRACK : TRACK)[gi];
    return {
      x,
      y,
      track: true,
      gi
    };
  }
  const [x, y] = (playerCount > 4 ? SIX_DEFS : PLAYER_DEFS)[seat].home[Math.min(progress - trackLength(playerCount), 5)];
  return {
    x,
    y,
    home: true
  };
}
export function isActive(p) {
  return !!p && p.rank == null && !p.out;
}
export function activePlayers(state) {
  return state.players.filter(isActive);
}
export function rankPlayer(state, seat, reason = 'home') {
  const p = state.players[seat];
  if (!p || p.rank != null) return null;
  p.rank = state.nextRank++;
  state.rankOrder.push({
    seat,
    rank: p.rank,
    reason,
    name: p.name,
    bot: p.bot
  });
  return {
    t: 'rank',
    seat,
    rank: p.rank,
    reason,
    name: p.name
  };
}
export function finalizeIfNeeded(state) {
  if (state.status !== 'playing') return [];
  const active = activePlayers(state);
  if (active.length > 1) return [];
  const events = [];
  if (active.length === 1) {
    const e = rankPlayer(state, active[0].seat, 'last');
    if (e) events.push(e);
  }
  state.status = 'finished';
  state.phase = 'done';
  state.winner = state.rankOrder[0]?.seat ?? null;
  events.push({
    t: 'win',
    seat: state.winner
  });
  return events;
}
export function createState(players, opts = {}) {
  const tokenCount = opts.tokenCount === 4 ? 4 : 2;
  return {
    tokenCount,
    boardVersion: players.length <= 4 ? 'reference-zip-v1' : 'six-arm-v1',
    status: 'playing',
    phase: 'roll',
    turn: 0,
    turnNo: 0,
    round: 1,
    dice: null,
    sixStreak: 0,
    winner: null,
    rankOrder: [],
    nextRank: 1,
    mode: opts.mode || 'bots',
    startedAt: Date.now(),
    players: players.map((p, seat) => ({
      seat,
      id: p.id || `p${seat}`,
      name: p.name || `Oyuncu ${seat + 1}`,
      avatar: p.avatar || '',
      bot: !!p.bot,
      online: p.bot ? true : !!p.online,
      premium: !!p.premium,
      tokens: Array(tokenCount).fill(-1),
      finished: 0,
      captures: 0,
      rank: null,
      out: false
    }))
  };
}
export function legalMoves(state, seat, dice = state.dice) {
  if (!dice || state.status !== 'playing') return [];
  const p = state.players[seat];
  if (!isActive(p) || p.finished === p.tokens.length) return [];
  const out = [];
  for (let i = 0; i < p.tokens.length; i++) {
    const t = p.tokens[i];
    if (t === maxProgress(state.players.length)) continue;
    if (t < 0) {
      if (dice === 6) out.push(i);
    } else if (t + dice <= maxProgress(state.players.length)) out.push(i);
  }
  return out;
}
export function performRoll(state, rng = Math.random) {
  const dice = 1 + Math.floor(rng() * 6);
  const seat = state.turn;
  state.dice = dice;
  if (!isActive(state.players[seat])) {
    return {
      dice,
      events: [{
        t: 'roll',
        seat,
        dice
      }],
      autoPass: true,
      moves: []
    };
  }
  state.sixStreak = dice === 6 ? state.sixStreak + 1 : 0;
  const events = [{
    t: 'roll',
    seat,
    dice
  }];
  if (state.sixStreak >= 3) {
    events.push({
      t: 'sixOut',
      seat
    });
    state.phase = 'pass';
    return {
      dice,
      events,
      autoPass: true,
      moves: []
    };
  }
  const moves = legalMoves(state, seat, dice);
  state.phase = moves.length ? 'move' : 'pass';
  if (!moves.length) events.push({
    t: 'noMoves',
    seat
  });
  return {
    dice,
    events,
    autoPass: false,
    moves
  };
}
export function performMove(state, seat, token) {
  const p = state.players[seat];
  const dice = state.dice;
  const from = p.tokens[token];
  const to = from < 0 ? 0 : from + dice;
  const path = [];
  if (from < 0) path.push(cellFor(seat, 0, token, state.tokenCount, state.players.length));else for (let s = from + 1; s <= to; s++) path.push(cellFor(seat, s, token, state.tokenCount, state.players.length));
  p.tokens[token] = to;
  const capture = [];
  if (to < trackLength(state.players.length)) {
    const gi = globalIndex(seat, to, state.players.length);
    if (!safeForState(state).has(gi)) {
      for (const q of state.players) {
        if (q.seat === seat || !isActive(q)) continue;
        for (let k = 0; k < q.tokens.length; k++) {
          const t = q.tokens[k];
          if (t >= 0 && t < trackLength(state.players.length) && globalIndex(q.seat, t, state.players.length) === gi) {
            q.tokens[k] = -1;
            capture.push({
              seat: q.seat,
              token: k,
              cell: (state.players.length > 4 ? SIX_TRACK : TRACK)[gi]
            });
            p.captures++;
          }
        }
      }
    }
  }
  const finished = to === maxProgress(state.players.length);
  if (finished) p.finished++;
  const win = p.finished === p.tokens.length;
  const events = [{
    t: 'move',
    seat,
    token,
    from,
    to,
    path,
    capture,
    finished,
    win
  }];
  if (win) {
    const r = rankPlayer(state, seat, 'home');
    if (r) events.push(r);
    events.push(...finalizeIfNeeded(state));
  }
  return events;
}
export function extraTurn(state, events) {
  const mv = events.find(e => e.t === 'move');
  if (!mv || state.status !== 'playing') return false;
  if (!isActive(state.players[mv.seat])) return false;
  return state.dice === 6 || mv.capture.length > 0 || mv.finished;
}
export function endTurn(state, extra) {
  const seat = state.turn;
  let next = seat;
  if (!extra) {
    let guard = 0;
    do {
      next = (next + 1) % state.players.length;
      guard++;
    } while (!isActive(state.players[next]) && guard < state.players.length);
    state.sixStreak = 0;
    if (next <= seat) state.round++;
  }
  state.turn = next;
  state.dice = null;
  state.phase = 'roll';
  state.turnNo++;
  return next;
}
export function pickBotMove(state, seat, rng = Math.random) {
  const moves = legalMoves(state, seat);
  if (!moves.length) return null;
  const p = state.players[seat];
  let best = null,
    bestScore = -Infinity;
  for (const i of moves) {
    const from = p.tokens[i];
    const to = from < 0 ? 0 : from + state.dice;
    let score = to * 0.6 + rng() * 3;
    if (from < 0) score += 14;
    if (to === maxProgress(state.players.length)) score += 40;
    if (to >= trackLength(state.players.length)) score += 12;
    if (to < trackLength(state.players.length)) {
      const gi = globalIndex(seat, to, state.players.length);
      if (safeForState(state).has(gi)) score += 8;
      for (const q of state.players) {
        if (q.seat === seat || !isActive(q)) continue;
        for (const t of q.tokens) {
          if (t >= 0 && t < trackLength(state.players.length) && globalIndex(q.seat, t, state.players.length) === gi) score += 55;
        }
      }
      if (!safeForState(state).has(gi)) score -= 3;
    }
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}
export function publicState(state, extra = {}) {
  return {
    trackLength: trackLength(state.players.length),
    maxProgress: maxProgress(state.players.length),
    boardVersion: state.boardVersion,
    tokenCount: state.tokenCount,
    status: state.status,
    phase: state.phase,
    turn: state.turn,
    turnNo: state.turnNo,
    startedAt: state.startedAt,
    serverNow: Date.now(),
    round: state.round,
    dice: state.dice,
    sixStreak: state.sixStreak,
    winner: state.winner,
    mode: state.mode,
    players: state.players.map(p => ({
      seat: p.seat,
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      bot: p.bot,
      online: p.online,
      premium: p.premium,
      tokens: [...p.tokens],
      finished: p.finished,
      captures: p.captures,
      rank: p.rank,
      out: !!p.out
    })),
    rankOrder: state.rankOrder.map(r => ({
      ...r
    })),
    ...extra
  };
}
