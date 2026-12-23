"use strict";

/*
 * Conway's Silver Dollar Game, from Alexander Bogomolny's SilverDollar applet.
 *
 * Counters sit on a row of squares numbered 0 to length-1. One counter is the
 * Silver Dollar. Square 0 is the moneybag and may hold any number of counters;
 * every other square holds at most one. On each turn a player slides one
 * counter left without jumping over another counter.
 *
 * The game ends as soon as the Silver Dollar lands on square 0:
 *   - Two-step (grab = false, default): the player forced to put the Silver
 *     Dollar on square 0 loses, because the opponent picks it up on their turn.
 *   - One-step (grab = true, "Grab dollar"): the player who moves the Silver
 *     Dollar onto square 0 grabs it on the same move and wins immediately.
 *
 * Conway's winning strategy reduces the active counters (those on squares > 0)
 * to alternating-gap Nim heaps from right to left. Square 0 acts as empty
 * (leftmost heap = pos[m]) except when:
 *   - two-step: the Silver Dollar is the leftmost active counter (heap = pos[m] - 1);
 *   - one-step: a single active counter stands between square 0 and the Silver
 *     Dollar (heap = pos[m] - 1). And if no active counter is to the left of
 *     the Silver Dollar, grabbing it to square 0 wins at once.
 *
 * Position is plain data:
 *   { length, positions (non-decreasing), silver, grab, turn, over, winner, moves }
 */
const SilverDollarCore = (function () {
  const MIN_LENGTH = 5;
  const MAX_LENGTH = 30;
  const DEFAULT_LENGTH = 25;
  const MIN_CHIPS = 1;
  const MAX_CHIPS = 12;
  const DEFAULT_CHIPS = 3;

  /** At most length - 2 counters fit on the starting squares 2 .. length - 1. */
  function maxChips(length) {
    return Math.min(MAX_CHIPS, Math.max(MIN_CHIPS, length - 2));
  }

  /** Index of the leftmost counter still outside the moneybag (square 0). */
  function activeStart(positions) {
    let m = 0;
    while (m < positions.length && positions[m] === 0) m++;
    return m;
  }

  /** Whether square 0 is effectively "occupied" (forbidden) for the leftmost active counter. */
  function isBagForbidden(s) {
    const m = activeStart(s.positions);
    if (m >= s.positions.length) return false;
    return s.grab ? (s.silver === m + 1) : (s.silver === m);
  }

  /** Whether the player to move can immediately grab the Silver Dollar to square 0 and win. */
  function canGrabNow(s) {
    if (!s.grab || s.over) return false;
    const m = activeStart(s.positions);
    return s.silver === m && s.positions[s.silver] > 0;
  }

  /** Start a new game: counters placed randomly on squares 2 .. length-1, one chosen as Silver Dollar. */
  function start(options = {}, rnd = Math.random) {
    const length = Math.max(MIN_LENGTH, Math.min(MAX_LENGTH, Math.trunc(Number(options.length)) || DEFAULT_LENGTH));
    const rawChips = Number(options.chips);
    const count = Math.max(MIN_CHIPS, Math.min(maxChips(length), Number.isFinite(rawChips) && rawChips > 0 ? Math.trunc(rawChips) : DEFAULT_CHIPS));
    const grab = Boolean(options.grab);

    const positions = [];
    while (positions.length < count) {
      const p = Math.trunc(rnd() * (length - 2)) + 2;
      if (!positions.includes(p)) positions.push(p);
    }
    positions.sort((a, b) => a - b);
    const silver = Math.min(count - 1, Math.max(0, Math.trunc(rnd() * count)));

    return {
      length,
      positions,
      silver,
      grab,
      turn: "you",
      over: false,
      winner: null,
      moves: 0,
    };
  }

  /** Toggle the variant (only allowed before any move has been made, as in the applet). */
  function setGrab(s, grab) {
    if (s.over || s.moves > 0) return s;
    return { ...s, grab: Boolean(grab) };
  }

  /** All legal moves from position s. Square 0 accepts any number of counters. */
  function legalMoves(s) {
    if (s.over || s.positions[s.silver] === 0) return [];
    const out = [];
    const pos = s.positions;
    for (let i = 0; i < pos.length; i++) {
      if (pos[i] === 0) continue;
      const prev = i > 0 ? pos[i - 1] : 0;
      const floor = prev === 0 ? 0 : prev + 1;
      for (let to = floor; to < pos[i]; to++) {
        out.push({ chip: i, from: pos[i], to });
      }
    }
    return out;
  }

  /** Apply a move for `turn` ("you" or "computer"), returning the next state or null if illegal. */
  function apply(s, m, turn) {
    if (s.over || s.turn !== turn || !m || !Number.isInteger(m.chip) || !Number.isInteger(m.to)) return null;
    if (!legalMoves(s).some((x) => x.chip === m.chip && x.to === m.to)) return null;

    const positions = s.positions.slice();
    positions[m.chip] = m.to;
    const other = turn === "you" ? "computer" : "you";
    const finished = positions[s.silver] === 0;
    const winner = finished ? (s.grab ? turn : other) : null;

    return {
      ...s,
      positions,
      moves: s.moves + 1,
      turn: other,
      over: finished,
      winner,
    };
  }

  /** Heap size for active counter index i (m <= i < positions.length). */
  function heapAt(s, i) {
    const pos = s.positions;
    const m = activeStart(pos);
    if (i === m) return isBagForbidden(s) ? pos[m] - 1 : pos[m];
    return pos[i] - pos[i - 1] - 1;
  }

  /** Conway's alternating-gap Nim heaps from right to left among active counters. */
  function heaps(s) {
    const pos = s.positions;
    const m = activeStart(pos);
    const out = [];
    for (let i = pos.length - 1; i >= m; i -= 2) {
      out.push(heapAt(s, i));
    }
    return out;
  }

  /** XOR (Nim-sum) of Conway's heaps. */
  function nimSum(s) {
    return heaps(s).reduce((x, v) => x ^ v, 0);
  }

  /**
   * Winning move using Conway's heaps and the applet's MakeRightMove selection:
   * - In one-step mode, grab the Silver Dollar immediately if no active counter blocks it.
   * - Otherwise, if Nim-sum x != 0, scan heaps from right to left and pick the first
   *   with the largest (heap & x), shrinking it to (heap ^ x).
   * Returns null in a losing (Nim-sum 0) position.
   */
  function winningMove(s) {
    if (s.over || s.positions[s.silver] === 0) return null;
    const pos = s.positions;
    const m = activeStart(pos);

    if (canGrabNow(s)) {
      return { chip: s.silver, from: pos[s.silver], to: 0 };
    }

    const x = nimSum(s);
    if (x === 0) return null;

    let best = 0;
    let chosen = -1;
    for (let i = pos.length - 1; i >= m; i -= 2) {
      const g = heapAt(s, i);
      if (g !== 0 && best < (g & x)) {
        best = g & x;
        chosen = i;
      }
    }
    if (chosen < 0) return null;

    const g = heapAt(s, chosen);
    const target = g ^ x;
    const to = chosen === m
      ? (isBagForbidden(s) ? target + 1 : target)
      : pos[chosen - 1] + 1 + target;

    return { chip: chosen, from: pos[chosen], to };
  }

  /**
   * Random move for a lost (Nim-sum 0) position. Avoids immediately handing the
   * opponent a win (moving the Silver Dollar to 0 in two-step, or moving its sole
   * blocker to 0 in one-step) whenever any other legal move exists.
   */
  function randomMove(s, rnd) {
    const all = legalMoves(s);
    if (!all.length) return null;
    const m = activeStart(s.positions);
    const safe = all.filter((mv) => {
      if (!s.grab && mv.chip === s.silver && mv.to === 0) return false;
      if (s.grab && s.silver === m + 1 && mv.chip === m && mv.to === 0) return false;
      return true;
    });
    const pool = safe.length ? safe : all;
    const idx = Math.min(pool.length - 1, Math.max(0, Math.trunc(rnd() * pool.length)));
    return pool[idx];
  }

  /** The move the computer makes in position s, or null if it is not its turn. */
  function computerChoice(s, rnd = Math.random) {
    if (s.over || s.turn !== "computer" || !legalMoves(s).length) return null;
    return winningMove(s) || randomMove(s, rnd);
  }

  function computerMove(s, rnd = Math.random) {
    const m = computerChoice(s, rnd);
    return m ? apply(s, m, "computer") : null;
  }

  function snapshot(s) {
    return {
      length: s.length,
      positions: s.positions.slice(),
      silver: s.silver,
      grab: s.grab,
      turn: s.turn,
      over: s.over,
      winner: s.winner,
      moves: s.moves,
    };
  }

  function restore(data) {
    if (
      !data ||
      !Number.isInteger(data.length) ||
      data.length < MIN_LENGTH ||
      data.length > MAX_LENGTH ||
      !Array.isArray(data.positions) ||
      data.positions.length < MIN_CHIPS ||
      data.positions.length > maxChips(data.length) ||
      !data.positions.every((p, i, a) => {
        if (!Number.isInteger(p) || p < 0 || p >= data.length) return false;
        if (i === 0) return true;
        return a[i - 1] === 0 ? p >= 0 : p > a[i - 1];
      }) ||
      !Number.isInteger(data.silver) ||
      data.silver < 0 ||
      data.silver >= data.positions.length ||
      typeof data.grab !== "boolean" ||
      (data.turn !== "you" && data.turn !== "computer")
    ) {
      throw new Error("not a Silver Dollar position");
    }
    return {
      length: data.length,
      positions: data.positions.slice(),
      silver: data.silver,
      grab: data.grab,
      turn: data.turn,
      over: Boolean(data.over),
      winner: data.winner === "you" || data.winner === "computer" ? data.winner : null,
      moves: Number.isInteger(data.moves) && data.moves >= 0 ? data.moves : 0,
    };
  }

  return {
    MIN_LENGTH,
    MAX_LENGTH,
    DEFAULT_LENGTH,
    MIN_CHIPS,
    MAX_CHIPS,
    DEFAULT_CHIPS,
    maxChips,
    activeStart,
    isBagForbidden,
    canGrabNow,
    start,
    setGrab,
    legalMoves,
    move: (s, m) => apply(s, m, "you"),
    computerChoice,
    computerMove,
    heaps,
    nimSum,
    winningMove,
    snapshot,
    restore,
  };
})();
