#!/usr/bin/env node
"use strict";

/*
 * Logic test for age-problem/age-problem-core.js.
 *
 *   node porting/check-age-problem.mjs
 *
 * 1. The core's two signs against a literal transcription of the applet's
 *    SimpleEquation.Compute for its two operations (+ is op 0, - is op 2),
 *    for every a, b, c, d from -12 to 12.
 * 2. The page's claims, exhaustively: 12 in all and 2 more of one kind
 *    gives 7 and 5; 12 in all with a difference of 3 has no solution in
 *    whole numbers, nor in integers at all; in general, a sum and a
 *    difference have an integer pair exactly when they have the same
 *    parity, and a pair of counting numbers exactly when they also fit
 *    0 <= difference <= total (checked against brute force search).
 * 3. New Target against a literal transcription of the applet's rolls,
 *    including the case where the first total rolled is 0, over a grid
 *    of roll values and maximum numbers; and the maximum-number controls
 *    (down to a floor of 10, up without limit, typed values below 10
 *    refused).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("age-problem/age-problem-core.js", "AgeProblemCore");

/** SimpleEquation.Compute for op 0 (+) and op 2 (-), straight from the bytecode. */
function appletCompute(op, n1, n2, n3) {
  let result;
  switch (op) {
    case 0: result = n1 + n2; break;
    case 2: result = n1 - n2; break;
    default: throw new Error(`op ${op} is not used by this applet`);
  }
  if (result > n3) return " >";
  if (result < n3) return " <";
  return " =";
}

/** AgeProblemCanvas.NewTarget, straight from the bytecode. */
function appletNewTarget(maxNum, rand) {
  let t1 = Math.floor(rand() * maxNum);
  let t2 = Math.floor(rand() * t1);
  while (t1 === 0) t1 = Math.floor(rand() * maxNum);
  return { c: t1, d: t2 };
}

/** A rand() that plays back `values` in order and records how many were used. */
function scripted(values) {
  let i = 0;
  const rand = () => {
    if (i >= values.length) throw new Error("scripted rand ran out");
    return values[i++];
  };
  rand.used = () => i;
  return rand;
}

/* ------------------------------------------------- 1. the start and the signs */

{
  const s = C.start();
  equal("it starts at 7 + 5 = 12 and 7 - 5 = 2", C.texts(s), { sum: "7 + 5 = 12", diff: "7 − 5 = 2" });
  equal("the maximum number starts at 20", s.maxNum, 20);
  equal("a start maximum below 10 falls back to 20", C.start({ maxNum: 7 }).maxNum, 20);
  equal("a start maximum of at least 10 is kept", C.start({ maxNum: 33 }).maxNum, 33);
  check("the starting position solves both equations", C.isSolved(s));
  equal("more and less are shown as signs", C.texts({ a: 7, b: 5, c: 11, d: 3, maxNum: 20 }),
    { sum: "7 + 5 > 11", diff: "7 − 5 < 3" });
  equal("a negative second number is bracketed in both lines",
    C.texts({ a: 3, b: -2, c: 1, d: 1, maxNum: 20 }),
    { sum: "3 + (-2) = 1", diff: "3 − (-2) > 1" });
}

{
  let n = 0, badSign = 0, badExact = 0;
  for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++)
    for (let c = -12; c <= 12; c++) for (let d = -12; d <= 12; d++) {
      const s = { a, b, c, d, maxNum: 20 };
      const r = C.relations(s);
      if (" " + r.sum !== appletCompute(0, a, b, c)) badSign++;
      if (" " + r.diff !== appletCompute(2, a, b, d)) badSign++;
      const exactSum = a + b > c ? ">" : a + b < c ? "<" : "=";
      const exactDiff = a - b > d ? ">" : a - b < d ? "<" : "=";
      if (r.sum !== exactSum || r.diff !== exactDiff) badExact++;
      n++;
    }
  equal("positions compared with the applet's Compute", n, 25 ** 4);
  equal("the core agrees with Compute on every one", badSign, 0);
  equal("and with exact arithmetic on every one", badExact, 0);
}

/* ------------------------------------------- 2. nudging the four numbers */

{
  const s = C.start();
  // a and b are shared: nudging either moves both left sides.
  equal("raising a raises both left sides", C.leftValues(C.nudge(s, "a", 1)), { sum: 13, diff: 3 });
  equal("raising b raises the sum and lowers the difference", C.leftValues(C.nudge(s, "b", 1)), { sum: 13, diff: 1 });
  // c and d belong to one line each.
  equal("raising c changes only the first target", C.nudge(s, "c", 1), { ...s, c: 13 });
  equal("raising d changes only the second target", C.nudge(s, "d", 1), { ...s, d: 3 });
  // No limits on the numbers themselves.
  let t = s;
  for (let i = 0; i < 9; i++) t = C.nudge(t, "b", -1);
  equal("b can go below zero", t.b, -4);
  equal("both lines show the bracketed b", C.texts(t), { sum: "7 + (-4) < 12", diff: "7 − (-4) > 2" });
  check("bad nudges are refused", C.nudge(s, "e", 1) === null && C.nudge(s, "a", 0) === null && C.nudge(s, "a", 2) === null);
  const before = JSON.stringify(s);
  C.nudge(s, "a", 1);
  equal("nudge leaves the old position alone", JSON.stringify(s), before);
}

/* ------------------------------------------------- 3. the page's claims */

{
  // Apples and peaches: 12 in all, 2 more apples than peaches.
  equal("12 in all and 2 more of one kind gives 7 and 5", C.wholeNumberSolution(12, 2), { a: 7, b: 5 });
  check("7 and 5 really do add to 12 and differ by 2", C.isSolved({ a: 7, b: 5, c: 12, d: 2, maxNum: 20 }));

  // No pair of integers — searched, not just argued — adds to 12 and
  // differs by 3, while pairs that differ by 2 are found and unique.
  let found3 = 0, found2 = [];
  for (let a = -40; a <= 40; a++) for (let b = -40; b <= 40; b++) {
    if (a + b === 12 && a - b === 3) found3++;
    if (a + b === 12 && a - b === 2) found2.push([a, b]);
  }
  equal("no integer pair adds to 12 and differs by 3", found3, 0);
  equal("exactly one pair adds to 12 and differs by 2", found2, [[7, 5]]);

  // The general rule behind that example, for integers (negatives allowed):
  // a pair exists exactly when total and difference have the same parity,
  // and then the formulas give it and it is the only one.
  let badParity = 0, badSolves = 0, badUnique = 0, solvable = 0;
  for (let total = -20; total <= 30; total++) for (let difference = -20; difference <= 30; difference++) {
    const sol = C.integerSolution(total, difference);
    if (C.hasIntegerSolution(total, difference) !== ((total + difference) % 2 === 0)) badParity++;
    if (sol) {
      solvable++;
      if (sol.a + sol.b !== total || sol.a - sol.b !== difference) badSolves++;
      let count = 0;
      for (let a = -35; a <= 35; a++) for (let b = -35; b <= 35; b++)
        if (a + b === total && a - b === difference) count++;
      if (count !== 1) badUnique++;
    }
  }
  equal("integer pairs exist exactly for matching parity (total -20..30, difference -20..30)", badParity, 0);
  equal("the formula pair always has the given sum and difference", badSolves, 0);
  equal("and it is the only integer pair", badUnique, 0);
  check("some sum-and-difference problems have no solution, as the page says", solvable < 51 * 51);

  // Counting numbers (both at least 0): brute force over every pair.
  let badWhole = 0;
  for (let total = 0; total <= 30; total++) for (let difference = 0; difference <= 30; difference++) {
    const sol = C.wholeNumberSolution(total, difference);
    let brute = null;
    for (let a = 0; a <= 30; a++) for (let b = 0; b <= 30; b++)
      if (a + b === total && a - b === difference) brute = { a, b };
    if (JSON.stringify(sol) !== JSON.stringify(brute)) badWhole++;
  }
  equal("whole-number answers match brute force for every total and difference up to 30", badWhole, 0);
  check("a difference bigger than the total has no counting answer", C.wholeNumberSolution(5, 9) === null);
  check("a negative difference has no counting answer", C.wholeNumberSolution(5, -1) === null);
  equal("0 in all and 0 difference gives 0 and 0", C.wholeNumberSolution(0, 0), { a: 0, b: 0 });

  // The same rule read backwards: whenever two numbers solve both lines,
  // the formulas recover them from the targets.
  let badBack = 0;
  for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) {
    const sol = C.integerSolution(a + b, a - b);
    if (!sol || sol.a !== a || sol.b !== b) badBack++;
  }
  equal("every solving pair is recovered from its sum and difference", badBack, 0);
}

/* ------------------------------------- 4. New Target, against the applet */

{
  const s = { a: 99, b: -3, c: 12, d: 2, maxNum: 20 };
  const r1 = scripted([0.65, 0.3]);
  equal("a plain new target", C.newTarget(s, r1), { ...s, c: 13, d: 3 });
  equal("…using exactly two rolls", r1.used(), 2);

  // First total rolled is 0: the difference was already rolled (from 0,
  // so it stays 0) and only the total is rolled again.
  const r2 = scripted([0.0, 0.9, 0.45]);
  equal("a first roll of 0 keeps the rolled difference of 0", C.newTarget(s, r2), { ...s, c: 9, d: 0 });
  equal("…using three rolls", r2.used(), 3);

  let n = 0, bad = 0, badRolls = 0, badInvariant = 0;
  for (const maxNum of [10, 20, 37]) {
    for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) {
      const values = [x / 20, y / 20, 0.42, 0.13, 0.77];
      const base = { a: 1, b: 2, c: 3, d: 4, maxNum };
      const randCore = scripted(values);
      const randApplet = scripted(values);
      const got = C.newTarget(base, randCore);
      const want = appletNewTarget(maxNum, randApplet);
      if (got.c !== want.c || got.d !== want.d) bad++;
      if (randCore.used() !== randApplet.used()) badRolls++;
      if (!(got.c >= 1 && got.c < maxNum && got.d >= 0 && got.d < got.c)) badInvariant++;
      if (got.a !== 1 || got.b !== 2 || got.maxNum !== maxNum) bad++;
      n++;
    }
  }
  equal("new targets compared over the grid", n, 3 * 20 * 20);
  equal("the core rolls exactly as the applet does, including the 0 case", bad, 0);
  equal("…and uses the same number of rolls", badRolls, 0);
  equal("the total is always at least 1 and below the maximum, the difference below the total", badInvariant, 0);

  // With the real Math.random the same ranges always hold.
  let badRandom = 0;
  for (let i = 0; i < 500; i++) {
    const t = C.newTarget(C.start());
    if (!(t.c >= 1 && t.c < 20 && t.d >= 0 && t.d < t.c)) badRandom++;
  }
  equal("500 real new targets all lie in range", badRandom, 0);
}

/* ------------------------------------------ 5. the maximum-number controls */

{
  let s = C.start(); // 20
  s = C.decreaseMaxNum(s);
  equal("the < button takes one off", s.maxNum, 19);
  for (let i = 0; i < 30; i++) s = C.decreaseMaxNum(s);
  equal("…but never below 10", s.maxNum, 10);
  s = C.increaseMaxNum(s);
  equal("the > button adds one", s.maxNum, 11);
  for (let i = 0; i < 99; i++) s = C.increaseMaxNum(s);
  equal("…with no ceiling", s.maxNum, 110);

  const keep = { a: 7, b: 5, c: 12, d: 2, maxNum: 20 };
  equal("typing 25 sets the maximum", C.setMaxNum(keep, 25).maxNum, 25);
  equal("typing 10 sets the maximum", C.setMaxNum(keep, 10).maxNum, 10);
  for (const value of [9, 0, -4, 10.5, NaN]) {
    equal(`typing ${value} leaves the maximum at 20`, C.setMaxNum(keep, value), keep);
  }
  equal("changing the maximum leaves the numbers alone", C.setMaxNum(keep, 25), { ...keep, maxNum: 25 });
}

done("age-problem");
