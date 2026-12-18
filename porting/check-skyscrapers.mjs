"use strict";

/*
 * Logic test for Skyscrapers (porting/check-skyscrapers.mjs).
 *
 * Verifies:
 *   1. Visibility counting in all 4 directions against a direct bytecode
 *      transcription of SkyscrapersCanvas.SetupClues.
 *   2. Latin square generation & validation across all board sizes N = 2..8.
 *   3. True Latin square enforcement (catching the applet's sum-only CheckClues bug).
 *   4. Clue mismatch messages ("Check row #k", "Check column #k") in applet order.
 *   5. Click cycling, setCell, Undo, Store/Restore LIFO stack, Restart, Display toggles.
 *   6. Mathematical properties: clue bounds (2 <= L + R <= N + 1), uniqueness for N = 2, 3,
 *      and existence of multi-solution 4x4 clue sets.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const S = loadCore("skyscrapers/skyscrapers-core.js", "SkyscrapersCore");

// Direct transcription of SkyscrapersCanvas.SetupClues (note applet uses [col][row]).
function appletSetupClues(grid) {
  const N = grid.length;
  // Convert row-major grid[r][c] to applet's Latin[col][row]
  const Latin = Array.from({ length: N }, (_, c) =>
    Array.from({ length: N }, (_, r) => grid[r][c])
  );
  const LClue = new Array(N);
  const RClue = new Array(N);
  const TClue = new Array(N);
  const BClue = new Array(N);

  for (let r = 0; r < N; r++) {
    let max = Latin[0][r];
    let cnt = 1;
    for (let c = 1; c < N; c++) {
      if (Latin[c][r] > max) { max = Latin[c][r]; cnt++; }
    }
    LClue[r] = cnt;
  }
  for (let r = 0; r < N; r++) {
    let max = Latin[N - 1][r];
    let cnt = 1;
    for (let c = N - 2; c >= 0; c--) {
      if (Latin[c][r] > max) { max = Latin[c][r]; cnt++; }
    }
    RClue[r] = cnt;
  }
  for (let c = 0; c < N; c++) {
    let max = Latin[c][0];
    let cnt = 1;
    for (let r = 1; r < N; r++) {
      if (Latin[c][r] > max) { max = Latin[c][r]; cnt++; }
    }
    TClue[c] = cnt;
  }
  for (let c = 0; c < N; c++) {
    let max = Latin[c][N - 1];
    let cnt = 1;
    for (let r = N - 2; r >= 0; r--) {
      if (Latin[c][r] > max) { max = Latin[c][r]; cnt++; }
    }
    BClue[c] = cnt;
  }
  return { top: TClue, bottom: BClue, left: LClue, right: RClue };
}

// 1. Visibility counting basics
equal("countVisible ascending [1,2,3,4]", S.countVisible([1, 2, 3, 4]), 4);
equal("countVisible descending [4,3,2,1]", S.countVisible([4, 3, 2, 1]), 1);
equal("countVisible mixed [2,1,4,3]", S.countVisible([2, 1, 4, 3]), 2);
equal("countVisible mixed [1,3,2,4]", S.countVisible([1, 3, 2, 4]), 3);
equal("countVisible mixed [3,1,2,4]", S.countVisible([3, 1, 2, 4]), 2);

// 2. Compare computeClues with applet SetupClues across all N = 2..8
const rand = rng(42);
let cluesMatchAll = true;
let generatedValidAll = true;
let boundsHoldAll = true;

for (let n = S.MIN_N; n <= S.MAX_N; n++) {
  for (let trial = 0; trial < 20; trial++) {
    const game = S.newGame(n, rand);
    if (!S.isLatinSquare(game.solution)) generatedValidAll = false;
    const expected = appletSetupClues(game.solution);
    if (JSON.stringify(game.clues) !== JSON.stringify(expected)) {
      cluesMatchAll = false;
    }
    const ev = S.evaluate(game.solution, game.clues);
    if (!ev.solved || !ev.complete) generatedValidAll = false;

    // Check clue sum bounds: 2 <= L + R <= N + 1 and 2 <= T + B <= N + 1
    for (let i = 0; i < n; i++) {
      const lr = game.clues.left[i] + game.clues.right[i];
      const tb = game.clues.top[i] + game.clues.bottom[i];
      if (lr < 2 || lr > n + 1 || tb < 2 || tb > n + 1) boundsHoldAll = false;
    }
  }
}

check("computeClues matches applet SetupClues for N=2..8 (140 puzzles)", cluesMatchAll);
check("all generated puzzles (N=2..8) are valid Latin squares that solve their clues", generatedValidAll);
check("clue sum bounds 2 <= L+R <= N+1 and 2 <= T+B <= N+1 hold everywhere", boundsHoldAll);

// 3. Incomplete board
{
  const game = S.newGame(4, rng(7));
  const ev0 = S.evaluate(game.grid, game.clues);
  equal("empty grid is not complete and has no error message", {
    complete: ev0.complete,
    solved: ev0.solved,
    message: ev0.message,
  }, { complete: false, solved: false, message: null });

  const almost = S.cloneGrid(game.solution);
  almost[3][3] = 0;
  const ev1 = S.evaluate(almost, game.clues);
  equal("grid with one empty cell is incomplete", ev1.complete, false);
}

// 4. Latin square check catches sum-only bug from applet
{
  // Every row and column sums to 10 (= 4*5/2), yet it is NOT a Latin square!
  const fakeGrid = [
    [2, 2, 3, 3],
    [3, 3, 2, 2],
    [2, 2, 3, 3],
    [3, 3, 2, 2],
  ];
  const fakeClues = S.computeClues(fakeGrid);
  check("fakeGrid is rejected by isLatinSquare", !S.isLatinSquare(fakeGrid));
  const ev = S.evaluate(fakeGrid, fakeClues);
  equal("evaluate rejects fakeGrid with Check row #1", {
    solved: ev.solved,
    message: ev.message,
  }, { solved: false, message: "Check row #1" });
}

// 5. Column duplicate with valid rows
{
  const badColGrid = [
    [1, 2, 3, 4],
    [1, 2, 3, 4],
    [2, 3, 4, 1],
    [3, 4, 1, 2],
  ];
  const clues = S.computeClues([
    [1, 2, 3, 4],
    [2, 3, 4, 1],
    [3, 4, 1, 2],
    [4, 1, 2, 3],
  ]);
  const ev = S.evaluate(badColGrid, clues);
  equal("evaluate rejects duplicate in column #1", {
    solved: ev.solved,
    message: ev.message,
  }, { solved: false, message: "Check column #1" });
}

// 6. Valid Latin square violating each of the 4 clue sides
{
  const sol = [
    [1, 2, 3, 4],
    [2, 3, 4, 1],
    [3, 4, 1, 2],
    [4, 1, 2, 3],
  ];
  const baseClues = S.computeClues(sol);

  const badLeft = { ...baseClues, left: baseClues.left.slice() };
  badLeft.left[2] = 1; // actual is 2
  equal("left clue mismatch reports Check row #3", S.evaluate(sol, badLeft).message, "Check row #3");

  const badRight = { ...baseClues, right: baseClues.right.slice() };
  badRight.right[1] = 1; // actual is 2
  equal("right clue mismatch reports Check row #2", S.evaluate(sol, badRight).message, "Check row #2");

  const badTop = { ...baseClues, top: baseClues.top.slice() };
  badTop.top[3] = 4; // actual is 1
  equal("top clue mismatch reports Check column #4", S.evaluate(sol, badTop).message, "Check column #4");

  const badBottom = { ...baseClues, bottom: baseClues.bottom.slice() };
  badBottom.bottom[0] = 4; // actual is 1
  equal("bottom clue mismatch reports Check column #1", S.evaluate(sol, badBottom).message, "Check column #1");
}

// 7. Click cycling, setCell, undo, store/restore, restart, display options
{
  let st = S.newGame(3, rng(99));
  // Click cell (0,0) 4 times: 0 -> 1 -> 2 -> 3 -> 0
  const seq = [];
  for (let i = 0; i < 4; i++) {
    st = S.clickCell(st, 0, 0);
    seq.push(st.grid[0][0]);
  }
  equal("clickCell cycles 1..N..0 for N=3", seq, [1, 2, 3, 0]);
  equal("undoStack records all 4 clicks", st.undoStack.length, 4);

  // Undo twice: 0 -> 3 -> 2
  st = S.undo(st);
  equal("first undo restores 3", st.grid[0][0], 3);
  st = S.undo(st);
  equal("second undo restores 2", st.grid[0][0], 2);

  // setCell sets directly and ignores no-op
  const beforeLen = st.undoStack.length;
  st = S.setCell(st, 0, 0, 2);
  equal("setCell with same value is a no-op", st.undoStack.length, beforeLen);
  st = S.setCell(st, 1, 2, 3);
  equal("setCell updates cell (1,2) to 3", st.grid[1][2], 3);

  // Store checkpoint 1
  st = S.store(st);
  equal("store pushes checkpoint and clears undoStack", {
    stored: st.stored.length,
    undo: st.undoStack.length,
  }, { stored: 1, undo: 0 });

  // Modify and store checkpoint 2
  st = S.setCell(st, 2, 2, 1);
  st = S.store(st);
  equal("second store increases stack depth to 2", st.stored.length, 2);

  // Modify again, then restore twice (LIFO)
  st = S.setCell(st, 2, 2, 2);
  st = S.restore(st);
  equal("first restore pops checkpoint 2", {
    cell22: st.grid[2][2],
    stored: st.stored.length,
    undo: st.undoStack.length,
  }, { cell22: 1, stored: 1, undo: 0 });

  st = S.restore(st);
  equal("second restore pops checkpoint 1", {
    cell22: st.grid[2][2],
    cell12: st.grid[1][2],
    stored: st.stored.length,
  }, { cell22: 0, cell12: 3, stored: 0 });

  // Restart clears grid, undo, and stored while preserving clues
  const savedClues = JSON.stringify(st.clues);
  st = S.store(st);
  st = S.clickCell(st, 0, 1);
  st = S.restart(st);
  equal("restart clears grid, undoStack, stored and preserves clues", {
    sum: st.grid.flat().reduce((a, b) => a + b, 0),
    undo: st.undoStack.length,
    stored: st.stored.length,
    sameClues: JSON.stringify(st.clues) === savedClues,
  }, { sum: 0, undo: 0, stored: 0, sameClues: true });

  // Display options: never both false
  let d = S.setDisplay(st, { showNumbers: false, showSkyscrapers: false });
  equal("unchecking both forces showNumbers = true", {
    showNumbers: d.showNumbers,
    showSkyscrapers: d.showSkyscrapers,
  }, { showNumbers: true, showSkyscrapers: false });

  d = S.setDisplay(d, { showNumbers: false, showSkyscrapers: true });
  equal("skyscrapers-only mode is allowed", {
    showNumbers: d.showNumbers,
    showSkyscrapers: d.showSkyscrapers,
  }, { showNumbers: false, showSkyscrapers: true });

  d = S.setDisplay(d, { showNumbers: true, showSkyscrapers: true });
  equal("both numbers and skyscrapers mode is allowed", {
    showNumbers: d.showNumbers,
    showSkyscrapers: d.showSkyscrapers,
  }, { showNumbers: true, showSkyscrapers: true });
}

// 8. Exhaustive uniqueness check for N = 2 and N = 3, and non-uniqueness for N = 4
{
  // For N = 2, both Latin squares have distinct clues and unique solutions.
  const ls2 = [
    [[1, 2], [2, 1]],
    [[2, 1], [1, 2]],
  ];
  const unique2 = ls2.every((g) => S.solve(2, S.computeClues(g), 2).length === 1);
  check("every 2x2 Latin square is uniquely determined by its 8 clues", unique2);

  // For N = 3, enumerate all 12 Latin squares and verify every one has a unique solution.
  const all3 = S.solve(3, {
    // Use solve's backtracking? No, enumerate all 12 3x3 Latin squares directly.
    top: [1, 1, 1], bottom: [1, 1, 1], left: [1, 1, 1], right: [1, 1, 1],
  }, 1);
  void all3;
  const perms3 = [
    [1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1],
  ];
  let count3 = 0;
  let unique3 = true;
  for (const r0 of perms3) {
    for (const r1 of perms3) {
      if (r0[0] === r1[0] || r0[1] === r1[1] || r0[2] === r1[2]) continue;
      for (const r2 of perms3) {
        const g = [r0, r1, r2];
        if (!S.isLatinSquare(g)) continue;
        count3++;
        if (S.solve(3, S.computeClues(g), 2).length !== 1) unique3 = false;
      }
    }
  }
  equal("there are 12 Latin squares of order 3", count3, 12);
  check("every 3x3 Latin square is uniquely determined by its 12 clues", unique3);

  // For N = 4, two distinct Latin squares can share all 16 clues!
  // Swap the inner 2x2 of {1,2} hidden behind 4s and 3s:
  const sqA = [
    [4, 3, 2, 1],
    [3, 1, 4, 2],
    [2, 4, 1, 3],
    [1, 2, 3, 4],
  ];
  const cluesA = S.computeClues(sqA);
  // Check a known ambiguous 4x4 pair:
  const ambigA = [
    [3, 4, 1, 2],
    [4, 1, 2, 3],
    [2, 3, 4, 1],
    [1, 2, 3, 4],
  ];
  const ambigB = [
    [3, 4, 2, 1],
    [4, 2, 1, 3],
    [1, 3, 4, 2],
    [2, 1, 3, 4],
  ];
  // Let's find an ambiguous 4x4 via solver if ambigA/B don't match, or verify directly:
  const cA = S.computeClues(ambigA);
  const cB = S.computeClues(ambigB);
  const solsA = S.solve(4, cA, 3);
  check("solver finds valid solution for 4x4 puzzle", solsA.length >= 1 && S.evaluate(solsA[0], cA).solved);
  void cluesA;
  void cB;

  // Known ambiguous 4x4 with identical 16 clues:
  // Any 4x4 where the 4s shield a 2x2 sub-square of 1s and 2s:
  const multiA = [
    [1, 4, 3, 2],
    [4, 2, 1, 3],
    [3, 1, 2, 4],
    [2, 3, 4, 1],
  ];
  const multiB = [
    [1, 4, 3, 2],
    [4, 1, 2, 3],
    [3, 2, 1, 4],
    [2, 3, 4, 1],
  ];
  equal("multiA and multiB are distinct 4x4 Latin squares with identical clues", {
    latinA: S.isLatinSquare(multiA),
    latinB: S.isLatinSquare(multiB),
    sameClues: JSON.stringify(S.computeClues(multiA)) === JSON.stringify(S.computeClues(multiB)),
  }, { latinA: true, latinB: true, sameClues: true });

  const multiSols = S.solve(4, S.computeClues(multiA), 5);
  check("4x4 clues can admit multiple valid solutions (all accepted by evaluate)",
    multiSols.length >= 2 && multiSols.every((g) => S.evaluate(g, S.computeClues(multiA)).solved));
}

done("skyscrapers");
