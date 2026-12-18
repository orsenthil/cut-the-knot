#!/usr/bin/env node
"use strict";

/*
 * Logic test for tactix/tactix-core.js.
 *
 *   1. Move legality: 64 contiguous line moves on 4x4; diagonals, L-shapes,
 *      empty cells, and gap-spanning lines are rejected.
 *   2. Exact P/N classification: 4x4 Misère and 4x4 Normal are both
 *      second-player wins (P-positions), verified independently and across
 *      sizes 1x1 through 4x4.
 *   3. Central symmetry: works for every first move on 4x4 Normal, and fails
 *      in Misère once only a symmetric pair remains.
 *   4. Rules & end conditions: taking the last chip loses in Misère and wins
 *      in Normal; no moves allowed after game over.
 *   5. Computer player: Expert plays an exact winning move from EVERY single
 *      winning state (all 65,535 non-empty boards in both Normal and Misère),
 *      wins 100% as second player against random play, and Beginner/Intermediate
 *      always play legal moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const T = loadCore("tactix/tactix-core.js", "TactixCore");
const {
  FULL_MASK,
  HUMAN,
  COMPUTER,
  MODE_MISERE,
  MODE_NORMAL,
  LEVEL_BEGINNER,
  LEVEL_INTERMEDIATE,
  LEVEL_EXPERT,
} = T;

/* ------------------------------------------------- 1. move legality */

equal("4x4 board has exactly 64 contiguous-line moves", T.ALL_MOVES.length, 64);
equal("full board has all 64 moves legal", T.legalMoves(FULL_MASK).length, 64);

// Single chip, horizontal line, vertical line
check("single chip (0,0) is legal", T.isLegalMove(FULL_MASK, 1 << 0));
check("full row 1 is legal", T.isLegalMove(FULL_MASK, 0b1111 << 4));
check("full col 2 is legal", T.isLegalMove(FULL_MASK, (1 << 2) | (1 << 6) | (1 << 10) | (1 << 14)));

// Illegal shapes: diagonal, L-shape, non-contiguous gap, empty move
check("diagonal pair (0,0)-(1,1) is illegal", !T.isLegalMove(FULL_MASK, (1 << 0) | (1 << 5)));
check("L-shape (0,0),(0,1),(1,0) is illegal", !T.isLegalMove(FULL_MASK, (1 << 0) | (1 << 1) | (1 << 4)));
check("gap in row (0,0)-(0,2) is illegal", !T.isLegalMove(FULL_MASK, (1 << 0) | (1 << 2)));
check("empty move 0 is illegal", !T.isLegalMove(FULL_MASK, 0));

// lineMask helper
const gappedRow = FULL_MASK ^ (1 << 1); // remove (0,1)
equal("lineMask builds contiguous row segment", T.lineMask(FULL_MASK, 0, 3), 0b1111);
equal("lineMask builds contiguous col segment", T.lineMask(FULL_MASK, 2, 10), (1 << 2) | (1 << 6) | (1 << 10));
equal("lineMask rejects selection across a gap", T.lineMask(gappedRow, 0, 2), 0);
equal("lineMask rejects diagonal selection", T.lineMask(FULL_MASK, 0, 5), 0);
equal("lineMask rejects empty endpoint", T.lineMask(gappedRow, 1, 2), 0);

/* ------------------------------------------- 2. exact P/N classification */

const t0 = Date.now();
const misereStartWin = T.isWinning(FULL_MASK, MODE_MISERE);
const normalStartWin = T.isWinning(FULL_MASK, MODE_NORMAL);
const solveMs = Date.now() - t0;

check("4x4 Misère is a second-player win (P-position)", misereStartWin === false);
check("4x4 Normal is a second-player win (P-position)", normalStartWin === false);
check(`solving both 4x4 tables takes under 500 ms (${solveMs} ms)`, solveMs < 500);

// Small boards 1x1..4x4: verify Normal follows parity of N, and Misère exact values
equal("1x1 Normal: first player wins", T.solveSquare(1, MODE_NORMAL), true);
equal("2x2 Normal: second player wins", T.solveSquare(2, MODE_NORMAL), false);
equal("3x3 Normal: first player wins", T.solveSquare(3, MODE_NORMAL), true);
equal("4x4 Normal: second player wins", T.solveSquare(4, MODE_NORMAL), false);

equal("1x1 Misère: second player wins", T.solveSquare(1, MODE_MISERE), false);
equal("2x2 Misère: second player wins", T.solveSquare(2, MODE_MISERE), false);
equal("3x3 Misère: first player wins", T.solveSquare(3, MODE_MISERE), true);
equal("4x4 Misère: second player wins", T.solveSquare(4, MODE_MISERE), false);

// Single chip left: losing in Misère, winning in Normal
check("1 chip left is losing in Misère", !T.isWinning(1 << 0, MODE_MISERE));
check("1 chip left is winning in Normal", T.isWinning(1 << 0, MODE_NORMAL));

/* ----------------------------------------------- 3. central symmetry */

{
  let symmetryBreaks = 0;
  for (const m of T.ALL_MOVES) {
    const mirror = T.mirrorMask(m);
    if ((m & mirror) !== 0) {
      symmetryBreaks++;
      continue;
    }
    const afterFirst = FULL_MASK ^ m;
    const afterMirror = afterFirst ^ mirror;
    if (T.isWinning(afterMirror, MODE_NORMAL)) symmetryBreaks++;
  }
  equal(
    "4x4 Normal: every opening move is disjoint from its 180° mirror and mirroring leaves a P-position",
    symmetryBreaks,
    0
  );

  // In Misère, a symmetric pair (0,0) and (3,3) is a P-position? No: taking one leaves 1 chip (P), so it's N!
  const pair = (1 << 0) | (1 << 15);
  check("Misère: symmetric pair (0,0)+(3,3) is winning for the next player (mirroring loses)", T.isWinning(pair, MODE_MISERE));
}

/* ------------------------------------------- 4. rules & end conditions */

{
  const s = T.start({ mode: MODE_MISERE, humanFirst: true });
  s.mask = 1 << 7;
  check("Misère: taking the last chip is legal", T.applyMove(s, 1 << 7));
  equal("Misère: player who takes the last chip loses", s.winner, COMPUTER);
  check("no moves accepted after game over", !T.applyMove(s, 1 << 0));

  const n = T.start({ mode: MODE_NORMAL, humanFirst: true });
  n.mask = 1 << 7;
  check("Normal: taking the last chip is legal", T.applyMove(n, 1 << 7));
  equal("Normal: player who takes the last chip wins", n.winner, HUMAN);
}

/* ------------------------------------------------ 5. computer player */

{
  const r = rng(42);

  // Exhaustive check across ALL 65,535 non-empty states in both modes!
  for (const mode of [MODE_MISERE, MODE_NORMAL]) {
    let bad = 0;
    let winningCount = 0;
    for (let mask = 1; mask <= FULL_MASK; mask++) {
      if (!T.isWinning(mask, mode)) continue;
      winningCount++;
      const st = T.start({ mode, level: LEVEL_EXPERT, humanFirst: false });
      st.mask = mask;
      const mv = T.chooseMove(st, r);
      if (!T.isLegalMove(mask, mv) || T.isWinning(mask ^ mv, mode)) {
        bad++;
      }
    }
    equal(
      `Expert (${mode}): plays an exact winning move from all ${winningCount} winning states`,
      bad,
      0
    );
  }

  // Play 200 full games as second player (winning side) against random human in both modes
  for (const mode of [MODE_MISERE, MODE_NORMAL]) {
    const rr = rng(mode === MODE_MISERE ? 101 : 202);
    let compWins = 0;
    let illegal = 0;
    const games = 200;
    for (let g = 0; g < games; g++) {
      const st = T.start({ mode, level: LEVEL_EXPERT, humanFirst: true });
      while (st.winner === 0) {
        let mv;
        if (st.turn === HUMAN) {
          const ms = T.legalMoves(st.mask);
          mv = ms[Math.floor(rr() * ms.length)];
        } else {
          mv = T.chooseMove(st, rr);
        }
        if (!T.applyMove(st, mv)) {
          illegal++;
          break;
        }
      }
      if (st.winner === COMPUTER) compWins++;
    }
    equal(`Expert second player (${mode}): zero illegal moves`, illegal, 0);
    equal(`Expert second player (${mode}): wins 100% (${compWins}/${games})`, compWins, games);
  }

  // Beginner and Intermediate always return legal moves
  for (const level of [LEVEL_BEGINNER, LEVEL_INTERMEDIATE]) {
    const rr = rng(level === LEVEL_BEGINNER ? 303 : 404);
    let illegal = 0;
    for (let g = 0; g < 50; g++) {
      const st = T.start({ mode: MODE_MISERE, level, humanFirst: g % 2 === 0 });
      while (st.winner === 0) {
        const mv =
          st.turn === COMPUTER
            ? T.chooseMove(st, rr)
            : T.legalMoves(st.mask)[Math.floor(rr() * T.legalMoves(st.mask).length)];
        if (!T.applyMove(st, mv)) {
          illegal++;
          break;
        }
      }
    }
    equal(`${level}: zero illegal moves across 50 games`, illegal, 0);
  }
}

done("tactix");
