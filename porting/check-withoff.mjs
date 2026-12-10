#!/usr/bin/env node
"use strict";

/*
 * Logic test for withoff/withoff-core.js.
 *
 *   node porting/check-withoff.mjs
 *
 * 1. The rules: board sizes, starting squares on the top row or the
 *    far-right column, the three kinds of queen move, refused moves,
 *    and wins for either side.
 * 2. The page's claims, exhaustively: losing (cold) squares computed by
 *    dynamic programming up to 63 against the core's pairs; the A and B
 *    table for positions 1..15, B = A + position, A + B is the B-th A,
 *    the greedy smallest-unused growth, the golden-ratio formula, and
 *    the partition of the positive integers between A and B.
 * 3. The computer, transcribed a second time from the bytecode
 *    (FindGoal's L1..L4 scan over the stored table, MakeRandomMove's
 *    choices, and the one-in-ten random reply) and compared with the
 *    core over every square up to 39 (and the goal scan up to 60),
 *    under seeded streams and scripted random values.
 * 4. Perfect play, and where it breaks: a player who always moves to a
 *    cold square beats every computer reply from a non-cold start, and
 *    a cold start loses to a goal-following computer on every branch --
 *    yet one random reply in ten can hand the game back.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("withoff/withoff-core.js", "WithoffCore");
const jint = (x) => Math.trunc(x);

/** A random source playing back `values`, then repeating the last one. */
function seqRng(values) {
  let idx = 0;
  return () => values[Math.min(idx++, values.length - 1)];
}

const at = (i, j, turn) => C.startAt(40, i, j, turn || "you");
/** A plain state on a big board, for scans past the largest real board. */
const bigAt = (i, j, turn) => ({
  n: 100, i, j,
  turn: turn || "you", winner: null, over: false, moves: 0, history: [], last: null,
});

/* ------------------------------------------------------------ 1. the rules */

{
  const s0 = C.start({ n: 18 }, () => 0);
  equal("a zero stream starts the queen at (0, 17)", [s0.i, s0.j], [0, 17]);
  equal("the player moves first", s0.turn, "you");
  check("a fresh game is not over", C.result(s0) === null && !s0.over);

  const s1 = C.start({ n: 18 }, seqRng([0.6, 0.99]));
  equal("the other edge can put the queen at (17, 0)", [s1.i, s1.j], [17, 0]);
  const s2 = C.start({ n: 18 }, seqRng([0.6, 0]));
  equal("the far corner is a possible start", [s2.i, s2.j], [17, 17]);
  const s3 = C.start({ n: 6 }, seqRng([0.1, 0.5]));
  equal("the top row start uses the second random call", [s3.i, s3.j], [3, 5]);

  equal("the default board is 18", C.start({}, () => 0).n, 18);
  equal("the board is clamped below at 4", C.clampN(1), 4);
  equal("the board is clamped above at 40", C.clampN(99), 40);
  equal("a fractional board is truncated", C.clampN(7.9), 7);
  equal("a bad board falls back to 18", C.clampN("x"), 18);

  check("random starts always sit on the top row or far-right column", (() => {
    for (const n of [4, 6, 18, 40]) {
      for (let seed = 1; seed <= 60; seed++) {
        const s = C.start({ n }, rng(seed * 100 + n));
        if (!(s.i >= 0 && s.i < n && s.j >= 0 && s.j < n)) return false;
        if (!(s.j === n - 1 || s.i === n - 1)) return false;
      }
    }
    return true;
  })());

  const fixed = C.start({ n: 10, i: 2, j: 3 });
  equal("a fixed start is used as given", [fixed.n, fixed.i, fixed.j], [10, 2, 3]);

  const mid = at(5, 4);
  const moves = C.legalMoves(mid);
  equal("from (5,4) there are 5 west, 4 south and 4 diagonal moves", moves.length, 13);
  check("west moves keep the row and shrink the column",
    moves.filter((m) => m.kind === "west").every((m) => m.j === 4 && m.i < 5));
  check("south moves keep the column and shrink the row",
    moves.filter((m) => m.kind === "south").every((m) => m.i === 5 && m.j < 4));
  check("diagonal moves shrink both by the same amount",
    moves.filter((m) => m.kind === "diagonal").every((m) => 5 - m.i === 4 - m.j && m.i < 5));
  check("the queen's own square is not a move",
    !moves.some((m) => m.i === 5 && m.j === 4));

  equal("from the left edge only south moves remain", C.legalMoves(at(0, 5)).length, 5);
  equal("from the bottom edge only west moves remain", C.legalMoves(at(5, 0)).length, 5);
  equal("the corner has no moves", C.legalMoves(at(0, 0)).length, 0);

  const illegal = [
    [5, 5], [6, 5], [5, 6], [6, 6], [4, 6], [3, 2], [-1, 4], [5, -1],
    [40, 4], [5, 40], [2.5, 4], [4, 2.5],
  ];
  check("staying put, moving north or east, uneven diagonals and off-board squares are refused", (() => {
    const st = at(5, 5);
    return illegal.every(([i, j]) => C.playerMove(st, i, j) === null);
  })());
  check("a move by the wrong side is refused",
    C.playerMove(at(5, 5, "computer"), 0, 0) === null);
  check("the move wrapper refuses a missing move", C.move(at(5, 5), null) === null);

  const west = C.playerMove(mid, 2, 4);
  equal("a west move lands where clicked", [west.i, west.j], [2, 4]);
  equal("the turn passes to the computer", west.turn, "computer");
  equal("the move is counted and described", west.moves, 1);
  equal("history holds the player's move", west.history[0].kind, "west");
  equal("the old position is untouched", [mid.i, mid.j, mid.moves], [5, 4, 0]);

  const diag = C.move(at(5, 5), { i: 2, j: 2 });
  equal("the move wrapper makes a diagonal move", [diag.i, diag.j, diag.turn], [2, 2, "computer"]);

  const wonByPlayer = C.playerMove(at(2, 2), 0, 0);
  check("moving to the corner ends the game", wonByPlayer.over && wonByPlayer.turn === "over");
  equal("the player who corners the queen wins", C.result(wonByPlayer), "win");

  const wonByComputer = C.computerMove(at(3, 0, "computer"), seqRng([0.5]));
  equal("the computer can take the corner along the edge",
    [wonByComputer.i, wonByComputer.j], [0, 0]);
  equal("the computer taking the corner is a loss for the player", C.result(wonByComputer), "lose");

  check("no moves are legal once the game is over", (() => {
    return C.playerMove(wonByPlayer, 0, 0) === null &&
      C.computerMove(wonByPlayer, seqRng([0.5])) === null &&
      C.legalMoves(wonByPlayer).length === 0;
  })());
  check("a mid-game position has no result", C.result(at(5, 5)) === null);

  equal("moves are described in words",
    C.describe(west.last), "You moved left from (5, 4) to (2, 4)");
  equal("a diagonal is described in words",
    C.describe(diag.last), "You moved diagonally down-left from (5, 5) to (2, 2)");
}

/* ------------------------------------------ 2. cold squares, exhaustively */

const BOUND = 64;
const losingDP = Array.from({ length: BOUND }, () => Array(BOUND).fill(false));
for (let sum = 0; sum <= 2 * (BOUND - 1); sum++) {
  for (let a = 0; a < BOUND; a++) {
    const b = sum - a;
    if (b < 0 || b >= BOUND) continue;
    let lose = true;
    for (let x = 0; x < a && lose; x++) if (losingDP[x][b]) lose = false;
    for (let y = 0; y < b && lose; y++) if (losingDP[a][y]) lose = false;
    for (let t = 1; t <= Math.min(a, b) && lose; t++) {
      if (losingDP[a - t][b - t]) lose = false;
    }
    losingDP[a][b] = lose;
  }
}

const coldDests = (i, j) =>
  C.legalMoves(at(i, j)).filter((m) => C.isCold(m.i, m.j)).map((m) => [m.i, m.j]);

{
  check("cold squares are exactly the losing squares up to 63", (() => {
    for (let i = 0; i < BOUND; i++) {
      for (let j = 0; j < BOUND; j++) {
        if (C.isCold(i, j) !== losingDP[i][j]) return false;
      }
    }
    return true;
  })());

  const found = [];
  for (let i = 0; i < BOUND; i++) {
    for (let j = i; j < BOUND; j++) if (losingDP[i][j]) found.push([i, j]);
  }
  const expected = [];
  for (let k = 0; ; k++) {
    const p = C.pair(k);
    if (p.b >= BOUND) break;
    expected.push([p.a, p.b]);
  }
  equal("the cold pairs below 64 are the computed losing squares", found, expected);
  equal("there are 25 cold pairs with both numbers below 64", found.length, 25);

  check("no move goes from a cold square to a cold square (up to 60)", (() => {
    for (let i = 0; i <= 60; i++) {
      for (let j = 0; j <= 60; j++) {
        if (C.isCold(i, j) && coldDests(i, j).length > 0) return false;
      }
    }
    return true;
  })());

  check("every non-cold square has a move to a cold square (up to 60)", (() => {
    for (let i = 0; i <= 60; i++) {
      for (let j = 0; j <= 60; j++) {
        if (!C.isCold(i, j) && coldDests(i, j).length === 0) return false;
      }
    }
    return true;
  })());

  check("cold squares are symmetric across the diagonal (up to 60)", (() => {
    for (let i = 0; i <= 60; i++) {
      for (let j = 0; j <= 60; j++) if (C.isCold(i, j) !== C.isCold(j, i)) return false;
    }
    return true;
  })());

  check("equal piles are never cold and can move diagonally to the corner", (() => {
    for (let d = 1; d <= 60; d++) {
      if (C.isCold(d, d)) return false;
      if (!C.isLegal(at(d, d), 0, 0)) return false;
    }
    return true;
  })());

  equal("from (2,3) both cold moves are available",
    coldDests(2, 3).sort(), [[1, 2], [2, 1]]);
  equal("from (2,2) three cold moves are available, one straight to the corner",
    coldDests(2, 2).sort(), [[0, 0], [1, 2], [2, 1]]);
  check("from (5,7) there are three ways to reach a cold square",
    coldDests(5, 7).length === 3);

  check("a square's cold status does not depend on the board size above it", (() => {
    // Recompute losing squares inside each small board; moves only ever
    // shrink coordinates, so the answer must match the unbounded DP.
    for (let n = 4; n <= 15; n++) {
      const lose = Array.from({ length: n }, () => Array(n).fill(false));
      for (let sum = 0; sum <= 2 * (n - 1); sum++) {
        for (let a = 0; a < n; a++) {
          const b = sum - a;
          if (b < 0 || b >= n) continue;
          let l = true;
          for (let x = 0; x < a && l; x++) if (lose[x][b]) l = false;
          for (let y = 0; y < b && l; y++) if (lose[a][y]) l = false;
          for (let t = 1; t <= Math.min(a, b) && l; t++) if (lose[a - t][b - t]) l = false;
          lose[a][b] = l;
        }
      }
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) if (lose[i][j] !== losingDP[i][j]) return false;
      }
    }
    return true;
  })());
}

/* ------------------------------------------- 3. the page's sequence claims */

{
  const tableA = [1, 3, 4, 6, 8, 9, 11, 12, 14, 16, 17, 19, 21, 22, 24];
  const tableB = [2, 5, 7, 10, 13, 15, 18, 20, 23, 26, 28, 31, 34, 36, 39];
  equal("the A table for positions 1..15 is as printed",
    tableA.map((_, idx) => C.pair(idx + 1).a), tableA);
  equal("the B table for positions 1..15 is as printed",
    tableB.map((_, idx) => C.pair(idx + 1).b), tableB);

  check("each B number is its A number plus its position number (to 200)", (() => {
    for (let k = 1; k <= 200; k++) {
      const p = C.pair(k);
      if (p.b !== p.a + k) return false;
    }
    return true;
  })());

  check("A + B is the B-th A number (to 60)", (() => {
    for (let n = 1; n <= 60; n++) {
      const p = C.pair(n);
      if (p.a + p.b !== C.pair(p.b).a) return false;
    }
    return true;
  })());
  equal("the printed example: 8 + 13 = 21, the 13th A number",
    C.pair(5).a + C.pair(5).b, C.pair(13).a);

  check("both sequences are strictly increasing (to 200)", (() => {
    for (let k = 2; k <= 200; k++) {
      if (!(C.pair(k).a > C.pair(k - 1).a)) return false;
      if (!(C.pair(k).b > C.pair(k - 1).b)) return false;
    }
    return true;
  })());

  check("every positive integer up to 200 appears exactly once in A and B together", (() => {
    const count = new Map();
    for (let k = 1; k <= 200; k++) {
      count.set(C.pair(k).a, (count.get(C.pair(k).a) || 0) + 1);
      count.set(C.pair(k).b, (count.get(C.pair(k).b) || 0) + 1);
    }
    for (let v = 1; v <= 200; v++) if (count.get(v) !== 1) return false;
    return true;
  })());

  check("the greedy smallest-unused growth gives the same pairs (to 100)", (() => {
    const used = new Set();
    for (let n = 1; n <= 100; n++) {
      let a = 1;
      while (used.has(a)) a++;
      const b = a + n;
      used.add(a);
      used.add(b);
      const p = C.pair(n);
      if (p.a !== a || p.b !== b) return false;
    }
    return true;
  })());

  check("A is the multiples of the golden ratio rounded down (to 200)", (() => {
    for (let k = 1; k <= 200; k++) {
      if (C.pair(k).a !== Math.floor(k * C.PHI)) return false;
      if (C.pair(k).b !== Math.floor(k * C.PHI * C.PHI)) return false;
      if (C.pair(k).b !== C.pair(k).a + k) return false;
    }
    return true;
  })());

  check("the stored table of smaller numbers matches the generated pairs", (() => {
    if (C.TABLE_A.length !== 25) return false;
    for (let k = 0; k < C.TABLE_A.length; k++) {
      if (C.TABLE_A[k] !== C.pair(k).a) return false;
    }
    return true;
  })());
}

/* --------------------------------- 4. the computer, transcribed a second time */

const WNUMS = [
  0, 1, 3, 4, 6, 8, 9, 11, 12, 14, 16, 17, 19,
  21, 22, 24, 25, 27, 29, 30, 32, 33, 35, 37, 38,
];

/** FindGoal, as literally as the bytecode: L1..L4 differences, in order. */
function appletGoal(i, j) {
  for (let k = 0; k < WNUMS.length; k++) {
    const a = WNUMS[k];
    const b = a + k;
    const L1 = a - i;
    const L2 = b - j;
    const L3 = a - j;
    const L4 = b - i;
    if (L1 === L2 && L1 < 0) return { i: a, j: b };
    if (L1 === 0 && L2 < 0) return { i: a, j: b };
    if (L1 < 0 && L2 === 0) return { i: a, j: b };
    if (L3 === L4 && L3 < 0) return { i: b, j: a };
    if (L3 === 0 && L4 < 0) return { i: b, j: a };
    if (L3 < 0 && L4 === 0) return { i: b, j: a };
  }
  return null;
}

/** MakeRandomMove, with the same random calls in the same order. */
function appletRandom(i, j, rnd) {
  const m = Math.min(i, j);
  if (m > 0) {
    const choice = jint(rnd() * 3);
    if (choice === 0) {
      const t = 1 + jint(rnd() * (m - 1));
      return { i: i - t, j: j - t };
    }
    if (choice === 1) return { i, j: jint(rnd() * j) };
    return { i: jint(rnd() * i), j };
  }
  if (i > 0) return { i: jint(rnd() * i), j };
  return { i, j: jint(rnd() * j) };
}

/** FindGoal whole: the one-in-ten random reply, else the goal, else random. */
function appletComputer(i, j, rnd) {
  if (jint(rnd() * 10) === 0) {
    const t = appletRandom(i, j, rnd);
    return { ...t, mode: "random", blunder: appletGoal(i, j) !== null };
  }
  const goal = appletGoal(i, j);
  if (goal) return { ...goal, mode: "goal", blunder: false };
  const t = appletRandom(i, j, rnd);
  return { ...t, mode: "random", blunder: false };
}

{
  let compared = 0;
  let mismatch = null;
  for (let i = 0; i <= 60 && !mismatch; i++) {
    for (let j = 0; j <= 60; j++) {
      if (i === 0 && j === 0) continue;
      const core = C.goalMove(bigAt(i, j, "computer"));
      const mine = appletGoal(i, j);
      const a = core ? [core.i, core.j] : null;
      const b = mine ? [mine.i, mine.j] : null;
      if (JSON.stringify(a) !== JSON.stringify(b)) {
        mismatch = `at (${i},${j}): core ${JSON.stringify(a)}, bytecode ${JSON.stringify(b)}`;
        break;
      }
      compared++;
    }
  }
  check("the goal scan matches the bytecode scan on every square up to 60",
    mismatch === null && compared === 60 * 61 + 61 - 1, mismatch || "");

  check("a goal exists exactly on the non-cold squares (up to 39)", (() => {
    for (let i = 0; i <= 39; i++) {
      for (let j = 0; j <= 39; j++) {
        if (i === 0 && j === 0) continue;
        const goal = C.goalMove(at(i, j, "computer"));
        if (C.isCold(i, j) ? goal !== null : goal === null) return false;
        if (goal && !C.isCold(goal.i, goal.j)) return false;
        if (goal && !C.isLegal(at(i, j), goal.i, goal.j)) return false;
      }
    }
    return true;
  })());

  {
    let comparedStreams = 0;
    let streamMismatch = null;
    for (const seed of [1, 7, 12345, 999]) {
      for (let i = 0; i <= 39 && !streamMismatch; i++) {
        for (let j = 0; j <= 39; j++) {
          if (i === 0 && j === 0) continue;
          const key = seed * 100000 + i * 41 + j + 1;
          const expected = appletComputer(i, j, rng(key));
          const next = C.computerMove(at(i, j, "computer"), rng(key));
          const actual = {
            i: next.i, j: next.j, mode: next.last.mode, blunder: next.last.blunder,
          };
          if (JSON.stringify(actual) !== JSON.stringify(expected)) {
            streamMismatch = `seed ${seed} at (${i},${j}): core ${JSON.stringify(actual)}, bytecode ${JSON.stringify(expected)}`;
            break;
          }
          comparedStreams++;
        }
      }
      if (streamMismatch) break;
    }
    check("the computer matches the bytecode on every square to 39, four seeded streams",
      streamMismatch === null && comparedStreams === 4 * (40 * 40 - 1),
      streamMismatch || "");
  }

  for (const value of [0, 0.0999, 0.1, 0.5, 0.99]) {
    check(`the computer matches the bytecode with every random call ${value}`, (() => {
      for (let i = 0; i <= 39; i++) {
        for (let j = 0; j <= 39; j++) {
          if (i === 0 && j === 0) continue;
          const expected = appletComputer(i, j, () => value);
          const next = C.computerMove(at(i, j, "computer"), () => value);
          if (next.i !== expected.i || next.j !== expected.j ||
              next.last.mode !== expected.mode || next.last.blunder !== expected.blunder) {
            return false;
          }
        }
      }
      return true;
    })());
  }

  {
    const blunder = C.computerMove(at(5, 5, "computer"), seqRng([0.099, 0, 0]));
    equal("a roll under one in ten makes a random reply from (5,5)",
      [blunder.i, blunder.j, blunder.last.mode, blunder.last.blunder],
      [4, 4, "random", true]);
    const aimed = C.computerMove(at(5, 5, "computer"), seqRng([0.1]));
    equal("a roll of one in ten takes the goal straight to the corner",
      [aimed.i, aimed.j, aimed.last.mode, aimed.last.blunder],
      [0, 0, "goal", false]);
  }

  check("every random reply is a legal move to a different square (to 39)", (() => {
    const values = [0, 0.24, 0.33, 0.5, 0.66, 0.9, 0.999];
    for (let i = 0; i <= 39; i++) {
      for (let j = 0; j <= 39; j++) {
        if (i === 0 && j === 0) continue;
        const st = at(i, j, "computer");
        for (const a of values) {
          for (const b of values) {
            const t = C.randomMove(st, seqRng([a, b]));
            if (!C.isLegal(st, t.i, t.j)) return false;
          }
        }
      }
    }
    return true;
  })());

  check("the diagonal random reply from (d,d) stays diagonal and misses the corner for d > 1", (() => {
    // Its length is 1 + trunc(random * (d - 1)): at most d - 1 when
    // d > 1, so (d,d) goes to (d-t, d-t) with t < d and never to (0,0).
    // From (1,1) the only diagonal step is the whole way to the corner.
    const t1 = C.randomMove(at(1, 1), seqRng([0, 0.5]));
    if (t1.i !== 0 || t1.j !== 0) return false;
    for (let d = 2; d <= 39; d++) {
      for (const v of [0, 0.25, 0.5, 0.75, 0.999]) {
        const t = C.randomMove(at(d, d), seqRng([0, v]));
        if (t.i === 0 && t.j === 0) return false;
        if (t.i !== t.j) return false;
      }
    }
    return true;
  })());
}

/* --------------------------- 5. perfect play, its limit, and the one-in-ten */

{
  // Player strategy: always take the first move to a cold square.
  // Computer: any legal reply at all (goal moves and blunders alike).
  // Memoised over squares up to 15; the player must win from every
  // non-cold start and lose from every cold start's alternatives are
  // handled by the DP checks above, so here only non-cold starts.
  const memo = new Map();
  const playerWinsVsAnyReply = (i, j) => {
    const key = i * 100 + j;
    if (memo.has(key)) return memo.get(key);
    let win;
    const dests = coldDests(i, j);
    if (dests.length === 0) {
      win = false; // at the corner, or -- impossibly -- no cold move
    } else {
      const [di, dj] = dests[0];
      if (di === 0 && dj === 0) {
        win = true;
      } else {
        win = true;
        for (const reply of C.legalMoves(at(di, dj, "computer"))) {
          if (reply.i === 0 && reply.j === 0) { win = false; break; }
          if (!playerWinsVsAnyReply(reply.i, reply.j)) { win = false; break; }
        }
        // The computer in reply must have a move; cold squares other
        // than the corner always do, and the corner was handled above.
      }
    }
    memo.set(key, win);
    return win;
  };
  check("moving to a cold square every time beats every possible computer reply (starts to 15)", (() => {
    for (let i = 0; i <= 15; i++) {
      for (let j = 0; j <= 15; j++) {
        if (C.isCold(i, j)) continue;
        if (!playerWinsVsAnyReply(i, j)) return false;
      }
    }
    return true;
  })());

  // Computer strategy: always take its goal move. From a cold start the
  // player to move must lose on every branch.
  const memo2 = new Map();
  const computerGoalWins = (i, j) => {
    // Player to move at (i, j); computer answers with its goal move.
    const key = i * 100 + j;
    if (memo2.has(key)) return memo2.get(key);
    let win = true;
    for (const m of C.legalMoves(at(i, j))) {
      if (m.i === 0 && m.j === 0) { win = false; break; } // player corners it
      const goal = C.goalMove(at(m.i, m.j, "computer"));
      if (!goal) { win = false; break; } // should not happen after a move off cold
      if (goal.i === 0 && goal.j === 0) continue; // computer corners it
      if (!computerGoalWins(goal.i, goal.j)) { win = false; break; }
    }
    memo2.set(key, win);
    return win;
  };
  check("from a cold start, a goal-following computer wins on every branch (to 10)", (() => {
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) {
        if (!C.isCold(i, j) || (i === 0 && j === 0)) continue;
        if (!computerGoalWins(i, j)) return false;
      }
    }
    return true;
  })());

  // The limit of that claim here: one reply in ten is random, and it can
  // hand the game back. From the cold square (3,5) every move leaves a
  // non-cold square; after the move west to (0,5) a goal-following
  // computer wins at once by going south to the corner, but a random
  // reply to (0,4) lets the player win on the next move.
  {
    const afterPlayer = C.playerMove(at(3, 5), 0, 5);
    const perfect = C.computerMove(afterPlayer, seqRng([0.5]));
    equal("with a goal reply the computer wins at once from (0,5)",
      [perfect.i, perfect.j, C.result(perfect)], [0, 0, "lose"]);
    const blundered = C.computerMove(afterPlayer, seqRng([0.05, 0.9]));
    equal("a random reply instead leaves the queen at (0,4)",
      [blundered.i, blundered.j, blundered.last.mode, blundered.last.blunder],
      [0, 4, "random", true]);
    const recovered = C.playerMove(blundered, 0, 0);
    equal("the player then wins at once, so a cold start is not hopeless here",
      C.result(recovered), "win");
  }

  const edgeStarts = (n) => {
    const seen = new Set();
    const out = [];
    for (let i = 0; i < n; i++) { out.push([i, n - 1]); seen.add(`${i},${n - 1}`); }
    for (let j = 0; j < n; j++) {
      if (!seen.has(`${n - 1},${j}`)) out.push([n - 1, j]);
    }
    return out;
  };
  const coldEdgeStarts = (n) => edgeStarts(n).filter(([i, j]) => C.isCold(i, j));

  equal("on a 4 by 4 board no starting square is cold",
    coldEdgeStarts(4), []);
  equal("on a 6 by 6 board the cold starts are (3,5) and (5,3)",
    coldEdgeStarts(6), [[3, 5], [5, 3]]);
  equal("on the default 18 by 18 board no starting square is cold",
    coldEdgeStarts(18), []);
  equal("on a 40 by 40 board the cold starts are (24,39) and (39,24)",
    coldEdgeStarts(40), [[24, 39], [39, 24]]);
}

done("withoff");
