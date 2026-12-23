"use strict";

/*
 * Wythoff's Nim as a queen game ("Corner the Lady").
 *
 * The queen sits on a square board. Coordinates are numbered from 0,
 * with the bottom-left corner at (0, 0): the first number counts columns
 * from the left, the second counts rows up from the bottom. A move takes
 * the queen west (same row, smaller column), south (same column, smaller
 * row), or diagonally south-west (both numbers smaller by the same
 * amount), always by at least one square. Whoever moves the queen to
 * (0, 0) wins. The player moves first; the computer answers.
 *
 * Those moves read as two piles: west reduces the first pile, south
 * reduces the second, and the diagonal move reduces both by the same
 * amount. The losing squares for the player to move are the cold pairs
 * (0,0), (1,2), (2,1), (3,5), (5,3), ... From a cold square every legal
 * move lands off the cold pairs, and from every other square some move
 * lands on one, which is the whole strategy.
 *
 * The pairs are generated here by the mex rule: a_0 = 0, and each next
 * smaller number is the smallest non-negative integer not used in an
 * earlier pair, with the larger number exactly k more than it for the
 * k-th pair. That gives the same pairs as the stored table of smaller
 * numbers below, whose 25 entries (0, 1, 3, ..., 38) are enough for
 * every square of the largest board, 40 by 40.
 *
 * The computer follows FindGoal: with probability one in ten it makes a
 * random move instead (a deliberate, visible weakness). Otherwise it
 * scans the cold pairs in increasing order -- (a_k, b_k) before
 * (b_k, a_k) for each k -- and takes the first cold square reachable by
 * a legal queen move. If no cold square is reachable it moves at random.
 * The random move chooses west, south, or diagonal with equal chance
 * when both coordinates are positive (the diagonal length is uniform
 * from 1 to min(i, j) - 1, and the straight moves land on a uniform
 * smaller coordinate); on an edge only the along-edge move remains.
 *
 * No document, no window, no storage: one global, WithoffCore. A state
 * is plain data, functions return new states, and inputs are not changed.
 */
const WithoffCore = (() => {
  const PHI = (1 + Math.sqrt(5)) / 2;

  // Board size N: the spin ranges over 4..40 and starts at 18.
  const MIN_N = 4;
  const MAX_N = 40;
  const DEFAULT_N = 18;

  // Smaller numbers of the cold pairs, k = 0..24.
  const TABLE_A = [
    0, 1, 3, 4, 6, 8, 9, 11, 12, 14, 16, 17, 19,
    21, 22, 24, 25, 27, 29, 30, 32, 33, 35, 37, 38,
  ];

  const jint = (x) => Math.trunc(x);

  function clampN(value) {
    const n = jint(Number(value));
    if (!Number.isFinite(n)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, n));
  }

  /* ---------------------------------------------------------- cold pairs */

  // Lazily grown mex table: pair k is {k, a, b} with b - a = k.
  const pairCache = [{ k: 0, a: 0, b: 0 }];
  const usedNumbers = new Set([0]);

  function pair(k) {
    while (pairCache.length <= k) {
      const n = pairCache.length;
      let a = 0;
      while (usedNumbers.has(a)) a++;
      const p = { k: n, a, b: a + n };
      pairCache.push(p);
      usedNumbers.add(p.a);
      usedNumbers.add(p.b);
    }
    return pairCache[k];
  }

  /** Cold pairs for k = 0..count, as fresh {k, a, b} objects. */
  function coldPairs(count) {
    const out = [];
    for (let k = 0; k <= count; k++) out.push({ ...pair(k) });
    return out;
  }

  /** True when (i, j) is a cold (losing for the player to move) square. */
  function isCold(i, j) {
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0) return false;
    const small = Math.min(i, j);
    const diff = Math.abs(i - j);
    return pair(diff).a === small;
  }

  /* -------------------------------------------------------------- states */

  function makeState(n, i, j) {
    return {
      n, i, j,
      turn: "you",
      winner: null,
      over: false,
      moves: 0,
      history: [],
      last: null,
    };
  }

  /**
   * A new game. `n` is the board size (clamped to 4..40, default 18).
   * With `i` and `j` both given the queen starts exactly there (used by
   * tests); otherwise it starts on the top row or the far-right column,
   * chosen as in reset(): one random call picks the edge, a second
   * picks the coordinate along it.
   */
  function start(options, rnd) {
    const opts = options || {};
    const random = rnd || opts.random || Math.random;
    const n = clampN(opts.n === undefined ? DEFAULT_N : opts.n);
    let i, j;
    if (Number.isInteger(opts.i) && Number.isInteger(opts.j) &&
        opts.i >= 0 && opts.i < n && opts.j >= 0 && opts.j < n) {
      i = opts.i;
      j = opts.j;
    } else if (jint(random() * 2) === 0) {
      i = jint(random() * n);
      j = n - 1;
    } else {
      const rawJ = jint(random() * n);
      j = n - 1 - rawJ;
      i = n - 1;
    }
    const state = makeState(n, i, j);
    if (opts.turn === "computer" && !state.over) state.turn = "computer";
    return state;
  }

  /** A state with the queen on a given square, for tests and demos. */
  function startAt(n, i, j, turn) {
    const state = makeState(clampN(n), i, j);
    if (turn === "computer") state.turn = "computer";
    return state;
  }

  /* --------------------------------------------------------------- moves */

  function moveKind(from, i, j) {
    if (i === from.i && j < from.j) return "south";
    if (j === from.j && i < from.i) return "west";
    if (from.i - i === from.j - j && i < from.i) return "diagonal";
    return null;
  }

  /** True when the queen may move from this state to (i, j) in one move. */
  function isLegal(state, i, j) {
    if (!state || state.over) return false;
    if (!Number.isInteger(i) || !Number.isInteger(j)) return false;
    if (i < 0 || j < 0 || i >= state.n || j >= state.n) return false;
    return moveKind(state, i, j) !== null;
  }

  /** Every square the queen can move to, west then south then diagonal. */
  function legalMoves(state) {
    if (!state || state.over) return [];
    const out = [];
    for (let i = 0; i < state.i; i++) out.push({ i, j: state.j, kind: "west" });
    for (let j = 0; j < state.j; j++) out.push({ i: state.i, j, kind: "south" });
    const tMax = Math.min(state.i, state.j);
    for (let t = 1; t <= tMax; t++) {
      out.push({ i: state.i - t, j: state.j - t, kind: "diagonal" });
    }
    return out;
  }

  function applyMove(state, i, j, mode) {
    const from = { i: state.i, j: state.j };
    const entry = {
      by: state.turn,
      from,
      to: { i, j },
      kind: moveKind(state, i, j),
      distance: Math.max(from.i - i, from.j - j),
      mode: mode || null,
    };
    const corner = i === 0 && j === 0;
    return {
      ...state,
      i, j,
      history: [...state.history, entry],
      last: entry,
      moves: state.moves + 1,
      over: corner,
      winner: corner ? state.turn : null,
      turn: corner ? "over" : (state.turn === "you" ? "computer" : "you"),
    };
  }

  /** The player's move to (i, j); null when it is not a legal move. */
  function playerMove(state, i, j) {
    if (!state || state.over || state.turn !== "you") return null;
    if (!isLegal(state, i, j)) return null;
    return applyMove(state, i, j, null);
  }

  /** Template-style move: the player's move to m = {i, j}, or null. */
  function move(state, m) {
    if (!m) return null;
    return playerMove(state, m.i, m.j);
  }

  /** "win" when the player took the corner, "lose" when the computer did. */
  function result(state) {
    if (!state || !state.over) return null;
    return state.winner === "you" ? "win" : "lose";
  }

  /* ------------------------------------------------------------ computer */

  /**
   * The first cold square the computer can move to, scanning pairs in
   * increasing k with (a_k, b_k) before (b_k, a_k); null when there is
   * none (exactly when the queen already sits on a cold square).
   */
  function goalMove(state) {
    if (!state || state.over) return null;
    const top = Math.max(state.i, state.j);
    for (let k = 0; ; k++) {
      const p = pair(k);
      if (p.a > top) return null;
      const targets = [[p.a, p.b], [p.b, p.a]];
      for (const [ti, tj] of targets) {
        if (isLegal(state, ti, tj)) {
          return { i: ti, j: tj, kind: moveKind(state, ti, tj), k };
        }
      }
    }
  }

  /**
   * A random legal move, with the original's choice of random calls:
   * when both coordinates are positive, a third of the time it steps
   * diagonally by 1..min(i,j)-1 (the last step is excluded by the
   * original's (min - 1) multiplier, 1 when min is 1), a third south to
   * a uniform smaller row, a third west to a uniform smaller column.
   * On an edge it moves along the edge to a uniform smaller coordinate.
   */
  function randomMove(state, rnd) {
    const random = rnd || Math.random;
    const { i, j } = state;
    const m = Math.min(i, j);
    let ti, tj;
    if (m > 0) {
      const choice = jint(random() * 3);
      if (choice === 0) {
        const t = 1 + jint(random() * (m - 1));
        ti = i - t;
        tj = j - t;
      } else if (choice === 1) {
        ti = i;
        tj = jint(random() * j);
      } else {
        ti = jint(random() * i);
        tj = j;
      }
    } else if (i > 0) {
      ti = jint(random() * i);
      tj = j;
    } else {
      ti = i;
      tj = jint(random() * j);
    }
    return { i: ti, j: tj, kind: moveKind(state, ti, tj) };
  }

  /**
   * The computer's reply as a new state. One time in ten (the first
   * random call truncates to 0 out of ten) it takes its random move
   * even when a cold square was reachable; otherwise it takes the
   * goal move when there is one and a random move when there is not.
   * The move's `mode` in the state history is "goal" or "random", and
   * `blunder` marks the one-in-ten replies that skipped a goal.
   */
  function computerMove(state, rnd) {
    if (!state || state.over || state.turn !== "computer") return null;
    const random = rnd || Math.random;
    let target, mode, blunder = false;
    if (jint(random() * 10) === 0) {
      target = randomMove(state, random);
      mode = "random";
      blunder = goalMove(state) !== null;
    } else {
      const goal = goalMove(state);
      if (goal) {
        target = goal;
        mode = "goal";
      } else {
        target = randomMove(state, random);
        mode = "random";
      }
    }
    const next = applyMove(state, target.i, target.j, mode);
    const entry = { ...next.last, blunder };
    return {
      ...next,
      last: entry,
      history: [...next.history.slice(0, -1), entry],
    };
  }

  /** Words for a move entry, e.g. "moved diagonally down-left to (2, 1)". */
  function describe(entry) {
    if (!entry) return "";
    const where = entry.kind === "west" ? "left"
      : entry.kind === "south" ? "down" : "diagonally down-left";
    const who = entry.by === "you" ? "You" : "Computer";
    return `${who} moved ${where} from (${entry.from.i}, ${entry.from.j}) ` +
      `to (${entry.to.i}, ${entry.to.j})`;
  }

  return {
    PHI, MIN_N, MAX_N, DEFAULT_N, TABLE_A,
    clampN, pair, coldPairs, isCold,
    start, startAt, legalMoves, isLegal, moveKind,
    move, playerMove, result,
    goalMove, randomMove, computerMove, describe,
  };
})();
