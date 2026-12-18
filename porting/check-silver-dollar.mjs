#!/usr/bin/env node
"use strict";

/*
 * Exhaustive logic checks for Conway's Silver Dollar Game (both two-step and
 * one-step "Grab dollar" variants), comparing SilverDollarCore against exact
 * minimax / Sprague-Grundy and testing every rule and page claim.
 */
import { loadCore, check, equal, done } from "./lib/load-core.mjs";
const C = loadCore("silver-dollar/silver-dollar-core.js", "SilverDollarCore");

/** Generate all valid sorted position arrays of length n in [0..maxVal] where >0 entries are strictly increasing. */
function allPositions(n, maxVal, arr = [], out = []) {
  if (arr.length === n) {
    out.push(arr.slice());
    return out;
  }
  const prev = arr.length ? arr[arr.length - 1] : 0;
  const start = prev === 0 ? 0 : prev + 1;
  for (let v = start; v <= maxVal; v++) {
    arr.push(v);
    allPositions(n, maxVal, arr, out);
    arr.pop();
  }
  return out;
}

// 1. Constants, defaults, and option bounds.
{
  equal("length minimum is five", C.MIN_LENGTH, 5);
  equal("length maximum is thirty", C.MAX_LENGTH, 30);
  equal("default length is twenty-five", C.DEFAULT_LENGTH, 25);
  equal("counter minimum is one", C.MIN_CHIPS, 1);
  equal("counter maximum is twelve", C.MAX_CHIPS, 12);
  equal("default counters is three", C.DEFAULT_CHIPS, 3);
  equal("five squares allow up to three starting counters (squares 2, 3, 4)", C.maxChips(5), 3);
  equal("thirty squares allow twelve counters", C.maxChips(30), 12);
}

// 2. Starting state, legal moves, moneybag stacking, and both win conditions.
{
  const vals = [0.05, 0.45, 0.9, 0.5];
  let ri = 0;
  const s = C.start({ length: 25, chips: 3, grab: false }, () => vals[ri++ % vals.length]);
  equal("start length matches option", s.length, 25);
  equal("start counter count matches option", s.positions.length, 3);
  check("starting counters are strictly increasing on squares >= 2",
    s.positions.every((p, i) => p >= 2 && (i === 0 || p > s.positions[i - 1])));
  check("silver index is within bounds", s.silver >= 0 && s.silver < s.positions.length);
  equal("player moves first", s.turn, "you");
  check("start is in progress", !s.over && s.winner === null && s.moves === 0);

  // Toggling grab works before move 1, locked after move 1.
  equal("setGrab toggles before first move", C.setGrab(s, true).grab, true);
  const firstMove = C.legalMoves(s)[0];
  const after1 = C.move(s, firstMove);
  check("legal move advances turn and move count", after1 && after1.turn === "computer" && after1.moves === 1);
  equal("setGrab does not change after a move has been made", C.setGrab(after1, true).grab, false);
  equal("computer cannot move on player turn", C.computerMove(s), null);

  // Moneybag (square 0) allows multiple counters.
  const bagState = {
    length: 10,
    positions: [0, 2, 6],
    silver: 2,
    grab: false,
    turn: "you",
    over: false,
    winner: null,
    moves: 2,
  };
  const bagMoves = C.legalMoves(bagState);
  check("leftmost active counter can enter square 0 even when square 0 already holds a counter",
    bagMoves.some((m) => m.chip === 1 && m.to === 0));
  check("counter already in square 0 has no legal moves",
    !bagMoves.some((m) => m.chip === 0));
  check("counter cannot jump over another active counter",
    !bagMoves.some((m) => m.chip === 2 && m.to <= 2));

  const stacked = C.move(bagState, { chip: 1, to: 0 });
  equal("moving second counter into square 0 stacks two counters at 0",
    JSON.stringify(stacked.positions), "[0,0,6]");
  check("stacking an ordinary counter into square 0 does not end the game", !stacked.over);

  // Two-step win rule: putting Silver Dollar in square 0 loses.
  const twoStepEnd = {
    length: 8, positions: [0, 1, 5], silver: 1, grab: false,
    turn: "you", over: false, winner: null, moves: 2,
  };
  const twoStepAfter = C.move(twoStepEnd, { chip: 1, to: 0 });
  check("two-step: moving Silver Dollar to square 0 ends the game and loses",
    twoStepAfter.over === true && twoStepAfter.winner === "computer");

  // One-step (Grab dollar) win rule: putting Silver Dollar in square 0 wins.
  const oneStepEnd = { ...twoStepEnd, grab: true };
  const oneStepAfter = C.move(oneStepEnd, { chip: 1, to: 0 });
  check("one-step (Grab dollar): moving Silver Dollar to square 0 ends the game and wins",
    oneStepAfter.over === true && oneStepAfter.winner === "you");

  // Snapshot / restore round-trip and validation.
  equal("snapshot round-trips through restore",
    JSON.stringify(C.snapshot(C.restore(C.snapshot(stacked)))),
    JSON.stringify(C.snapshot(stacked)));
  let badRestore = false;
  try { C.restore({ length: 8, positions: [2, 2], silver: 0, grab: false, turn: "you" }); }
  catch { badRestore = true; }
  check("restore rejects duplicate nonzero squares", badRestore);
}

// 3. Exhaustive minimax / Sprague-Grundy verification of Conway's theorem & page claims
//    for BOTH two-step (grab = false) and one-step (grab = true) across all positions
//    with 1..5 counters on boards up to square 9.
for (const grab of [false, true]) {
  const memo = new Map();
  function wins(pos, silver) {
    const key = `${pos.join(",")}|${silver}`;
    if (memo.has(key)) return memo.get(key);
    const s = { length: 10, positions: pos, silver, grab, turn: "you", over: false, winner: null, moves: 0 };
    let w = false;
    for (const m of C.legalMoves(s)) {
      if (m.chip === silver && m.to === 0) {
        if (grab) { w = true; break; }
        continue; // moving Silver Dollar to 0 loses immediately in two-step
      }
      const next = pos.slice();
      next[m.chip] = m.to;
      if (!wins(next, silver)) { w = true; break; }
    }
    memo.set(key, w);
    return w;
  }

  let total = 0;
  let formulaWrong = 0;
  let moveIllegal = 0;
  let moveNotWinning = 0;
  let randomIllegal = 0;

  for (let n = 1; n <= 5; n++) {
    for (const pos of allPositions(n, 9)) {
      for (let silver = 0; silver < n; silver++) {
        if (pos[silver] === 0) continue;
        total++;
        const s = { length: 10, positions: pos, silver, grab, turn: "computer", over: false, winner: null, moves: 0 };
        const trueWin = wins(pos, silver);
        const predictedWin = C.canGrabNow(s) || C.nimSum(s) !== 0;
        if (trueWin !== predictedWin) formulaWrong++;

        const wm = C.winningMove(s);
        if (predictedWin) {
          if (!wm) {
            moveNotWinning++;
          } else {
            const after = C.computerMove(s);
            if (!after) {
              moveIllegal++;
            } else if (after.over) {
              if (after.winner !== "computer") moveNotWinning++;
            } else {
              if (wins(after.positions, silver)) moveNotWinning++;
            }
          }
        } else {
          if (wm !== null) moveNotWinning++;
          // Check randomMove is always legal in lost positions
          const rm0 = C.computerChoice(s, () => 0);
          const rm1 = C.computerChoice(s, () => 0.999);
          const legal = C.legalMoves(s);
          if (!legal.some((x) => x.chip === rm0.chip && x.to === rm0.to)) randomIllegal++;
          if (!legal.some((x) => x.chip === rm1.chip && x.to === rm1.to)) randomIllegal++;
        }
      }
    }
  }

  const label = grab ? "one-step (Grab dollar)" : "two-step";
  check(`${label}: Conway Nim-sum matches exact minimax in all ${total} positions`,
    formulaWrong === 0, `${formulaWrong} mismatches`);
  check(`${label}: winningMove is always legal and leaves a lost position (or immediate win)`,
    moveIllegal === 0 && moveNotWinning === 0, `${moveIllegal} illegal, ${moveNotWinning} non-winning`);
  check(`${label}: computer fallback move in lost positions is always legal`,
    randomIllegal === 0, `${randomIllegal} illegal`);
}

// 4. Verify the specific page claims about when square 0 is "occupied" vs "empty".
{
  // Two-step: leftmost square is occupied iff nearest active counter is Silver Dollar.
  const a = { length: 10, positions: [0, 4, 7], silver: 1, grab: false, turn: "you", over: false, winner: null, moves: 0 };
  const b = { length: 10, positions: [0, 4, 7], silver: 2, grab: false, turn: "you", over: false, winner: null, moves: 0 };
  equal("two-step: square 0 is forbidden when Silver Dollar is leftmost active counter", C.isBagForbidden(a), true);
  equal("two-step: square 0 is empty when another counter is closer to square 0", C.isBagForbidden(b), false);

  // One-step: leftmost square is occupied iff exactly one active counter is between square 0 and Silver Dollar.
  const c = { length: 12, positions: [0, 3, 6, 9], silver: 2, grab: true, turn: "you", over: false, winner: null, moves: 0 };
  const d = { length: 12, positions: [0, 3, 6, 9], silver: 3, grab: true, turn: "you", over: false, winner: null, moves: 0 };
  equal("one-step: square 0 is forbidden when exactly one active counter precedes Silver Dollar", C.isBagForbidden(c), true);
  equal("one-step: square 0 is empty when two active counters precede Silver Dollar", C.isBagForbidden(d), false);
}

// 5. Verify full games on small boards always terminate with a valid winner.
{
  let finished = 0;
  let badEnd = 0;
  for (const grab of [false, true]) {
    for (let chips = 1; chips <= 3; chips++) {
      for (let seed = 0; seed < 8; seed++) {
        let k = seed + 1;
        const rnd = () => { k = (k * 16807) % 2147483647; return (k - 1) / 2147483646; };
        let s = C.start({ length: 8, chips, grab }, rnd);
        let guard = 0;
        while (!s.over && guard++ < 200) {
          if (s.turn === "you") {
            const moves = C.legalMoves(s);
            s = C.move(s, moves[0]);
          } else {
            s = C.computerMove(s, rnd);
          }
        }
        if (!s.over || (s.winner !== "you" && s.winner !== "computer") || s.positions[s.silver] !== 0) badEnd++;
        else finished++;
      }
    }
  }
  check(`simulated games always terminate with Silver Dollar in square 0 (${finished} games)`,
    badEnd === 0, `${badEnd} invalid endings`);
}

done("silver-dollar");
