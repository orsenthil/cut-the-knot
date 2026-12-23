"use strict";

/*
 * Shuttle Puzzle, from Alexander Bogomolny's applet ShuttlePuzzle
 * (Shuttle Puzzle Practice I).
 *
 * N vertical poles are bridged by M random horizontal shuttles. A downward
 * arrow marks the starting pole at the top, and an upward arrow marks the
 * target pole at the bottom. Starting at the top of the start pole, you walk
 * down and cross every shuttle you meet to its other pole.
 *
 * The puzzle asks you to draw a fixed number of new shuttles (1..5, default 1)
 * so that the walk from the start pole ends at the bottom of the target pole.
 * As soon as the required number of shuttles has been drawn, the full path is
 * traced and checked automatically.
 *
 * The idea: every horizontal shuttle is a transposition swapping the two
 * travellers on its poles, so the whole board computes a permutation. With 3
 * or more poles, any target can be reached with any positive number of added
 * shuttles (unused poles absorb extra shuttles). With only 2 poles, every
 * shuttle swaps the two poles and flips parity, so half of all 2-pole
 * problems have no solution.
 *
 * Transcribed from ShuttlePuzzleCanvas, ShuttlePuzzlePanel, and ShuttleLib
 * (Pole, TransBar, BrokenLine): M = N + trunc(N * random()) + 2 pre-existing
 * shuttles at evenly spaced rows in 1..ROWS-1 (ROWS = 240), random StartPole
 * and TargetPole, and per-pole height collision check ("This location is
 * occupied! Select another.").
 *
 * This file is the game's logic and nothing else. It defines one global,
 * ShuttlePuzzleCore. The position is plain data.
 */
const ShuttlePuzzleCore = (() => {
  const MIN_N = 2, MAX_N = 20, DEFAULT_N = 3;
  const MIN_SHUTTLES = 1, MAX_SHUTTLES = 5, DEFAULT_SHUTTLES = 1;
  const ROWS = 240;
  const MSG = {
    occupied: "This location is occupied! Select another.",
    seekNew: "Seek new problem",
  };

  function clampN(n) {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.max(MIN_N, Math.min(MAX_N, v)) : DEFAULT_N;
  }

  function clampShuttles(k) {
    const v = Math.round(Number(k));
    return Number.isFinite(v) ? Math.max(MIN_SHUTTLES, Math.min(MAX_SHUTTLES, v)) : DEFAULT_SHUTTLES;
  }

  /**
   * FillInBars from ShuttlePuzzleCanvas:
   * M = N + trunc(N * random()) + 2, step = trunc(ROWS / (M + 1)),
   * h_i = trunc(step / 2) + step * i, random distinct poles a != b.
   */
  function generateBars(n, rnd) {
    const m = n + Math.trunc(n * rnd()) + 2;
    const step = Math.trunc(ROWS / (m + 1));
    const bars = [];
    for (let i = 0; i < m; i++) {
      let a = Math.trunc(rnd() * n);
      let b = Math.trunc(rnd() * n);
      while (a === b) {
        a = Math.trunc(rnd() * n);
        b = Math.trunc(rnd() * n);
      }
      const h = Math.trunc(step / 2) + step * i;
      bars.push({ a, b, h, user: false });
    }
    return bars;
  }

  function start(options = {}) {
    const n = clampN(options.n ?? DEFAULT_N);
    const maxShuttles = clampShuttles(options.maxShuttles ?? DEFAULT_SHUTTLES);
    const rnd = typeof options.random === "function" ? options.random : Math.random;
    const bars = Array.isArray(options.bars)
      ? options.bars.map((b) => ({ a: b.a, b: b.b, h: b.h, user: Boolean(b.user) }))
      : generateBars(n, rnd);
    const startPole = Number.isInteger(options.startPole) && options.startPole >= 0 && options.startPole < n
      ? options.startPole
      : Math.trunc(rnd() * n);
    const targetPole = Number.isInteger(options.targetPole) && options.targetPole >= 0 && options.targetPole < n
      ? options.targetPole
      : Math.trunc(rnd() * n);
    const problems = Number.isInteger(options.problems) && options.problems >= 0 ? options.problems : 0;
    const solved = Number.isInteger(options.solved) && options.solved >= 0 ? options.solved : 0;
    return {
      n,
      maxShuttles,
      remaining: maxShuttles,
      bars,
      startPole,
      targetPole,
      needsReset: false,
      verdict: null,
      itinerary: null,
      problems,
      solved,
    };
  }

  /** Start a new problem while preserving session score and settings. */
  function nextProblem(s, options = {}) {
    return start({
      n: options.n ?? s.n,
      maxShuttles: options.maxShuttles ?? s.maxShuttles,
      problems: s.problems,
      solved: s.solved,
      random: options.random,
      bars: options.bars,
      startPole: options.startPole,
      targetPole: options.targetPole,
    });
  }

  const poleOk = (s, p) => Number.isInteger(p) && p >= 0 && p < s.n;

  /** Pole.Contains: whether this pole already has a shuttle at height h. */
  function poleHasBarAt(s, pole, h) {
    return s.bars.some((b) => b.h === h && (b.a === pole || b.b === pole));
  }

  /** Pole.GetNext: the first shuttle on this pole strictly below row h. */
  function nextBar(s, pole, h) {
    let best = null;
    for (const b of s.bars) {
      if ((b.a === pole || b.b === pole) && b.h > h && (!best || b.h < best.h)) {
        best = b;
      }
    }
    return best;
  }

  /** CollectItinerary: walk down from the top of a pole, crossing every shuttle met. */
  function itinerary(s, pole = s.startPole) {
    const pts = [{ pole, h: 0 }];
    let p = pole, h = 0;
    for (;;) {
      const b = nextBar(s, p, h);
      if (!b) break;
      pts.push({ pole: p, h: b.h });
      p = b.a === p ? b.b : b.a;
      pts.push({ pole: p, h: b.h });
      h = b.h;
    }
    pts.push({ pole: p, h: ROWS });
    return { from: pole, to: p, points: pts };
  }

  /** The full permutation: out[i] is the 0-based bottom pole reached from top pole i. */
  function permutation(s) {
    const out = [];
    for (let i = 0; i < s.n; i++) out.push(itinerary(s, i).to);
    return out;
  }

  /**
   * Add a user shuttle between poles a and b at row h.
   * Returns { state } or { refused: message | null }.
   * Same-pole or out-of-range drags cancel silently (refused: null).
   */
  function addBar(s, a, b, h) {
    if (s.needsReset) return { refused: MSG.seekNew };
    if (!Number.isInteger(h) || h < 1 || h >= ROWS) return { refused: null };
    if (!poleOk(s, a) || !poleOk(s, b) || a === b) return { refused: null };
    if (poleHasBarAt(s, a, h) || poleHasBarAt(s, b, h)) return { refused: MSG.occupied };

    const nextBars = s.bars.concat([{ a, b, h, user: true }]);
    const remaining = s.remaining - 1;
    if (remaining > 0) {
      return { state: { ...s, bars: nextBars, remaining } };
    }
    const base = { ...s, bars: nextBars, remaining: 0 };
    const itin = itinerary(base, s.startPole);
    const won = itin.to === s.targetPole;
    return {
      state: {
        ...base,
        needsReset: true,
        verdict: won ? "win" : "lose",
        itinerary: itin,
        problems: s.problems + 1,
        solved: s.solved + (won ? 1 : 0),
      },
    };
  }

  /**
   * Whether the current position can be solved in s.remaining shuttles.
   * For N >= 3, every problem is solvable for any remaining >= 1 (provided
   * enough free rows exist). For N = 2, every shuttle flips parity, so the
   * problem is solvable iff (currEnd !== targetPole) matches (remaining % 2 === 1).
   */
  function isSolvable(s) {
    const currEnd = itinerary(s, s.startPole).to;
    if (s.remaining <= 0) return currEnd === s.targetPole;
    if (s.n === 2) return (currEnd !== s.targetPole) === (s.remaining % 2 === 1);
    return true;
  }

  /**
   * Construct a valid list of s.remaining shuttles [{a, b, h}, ...] that solves s,
   * or null if the problem is impossible (N = 2 with wrong parity).
   */
  function solve(s) {
    if (s.needsReset || !isSolvable(s)) return null;
    const currEnd = itinerary(s, s.startPole).to;
    const k = s.remaining;
    let maxH = 0;
    for (const b of s.bars) if (b.h > maxH) maxH = b.h;
    const freeRows = [];
    for (let h = maxH + 1; h < ROWS && freeRows.length < k; h++) freeRows.push(h);
    if (freeRows.length < k) {
      // Fallback: pick any rows not occupied at all.
      const used = new Set(s.bars.map((b) => b.h));
      freeRows.length = 0;
      for (let h = ROWS - 1; h >= 1 && freeRows.length < k; h--) {
        if (!used.has(h)) freeRows.push(h);
      }
      freeRows.reverse();
      if (freeRows.length < k) return null;
    }
    if (s.n === 2) {
      return freeRows.map((h) => ({ a: 0, b: 1, h }));
    }
    // N >= 3: pick two distinct poles other than currEnd for dummy shuttles.
    const others = [];
    for (let p = 0; p < s.n; p++) if (p !== currEnd) others.push(p);
    const [u, v] = others;
    const plan = [];
    for (let i = 0; i < k - 1; i++) plan.push({ a: u, b: v, h: freeRows[i] });
    if (currEnd !== s.targetPole) {
      plan.push({ a: currEnd, b: s.targetPole, h: freeRows[k - 1] });
    } else {
      plan.push({ a: u, b: v, h: freeRows[k - 1] });
    }
    return plan;
  }

  function message(s) {
    if (s.verdict === "win") {
      return `Great! You solved ${s.solved} problem${s.solved === 1 ? "" : "s"} out of ${s.problems}.`;
    }
    if (s.verdict === "lose") {
      return `Oops! You solved ${s.solved} problem${s.solved === 1 ? "" : "s"} out of ${s.problems}.`;
    }
    if (s.remaining < s.maxShuttles && s.remaining > 0) {
      return `${s.remaining} more shuttle${s.remaining === 1 ? "" : "s"}.`;
    }
    return "";
  }

  const outcome = (s) => s.verdict;

  return {
    MIN_N, MAX_N, DEFAULT_N,
    MIN_SHUTTLES, MAX_SHUTTLES, DEFAULT_SHUTTLES,
    ROWS, MSG,
    clampN, clampShuttles, generateBars, start, nextProblem,
    poleHasBarAt, nextBar, itinerary, permutation, addBar,
    isSolvable, solve, message, outcome,
  };
})();
