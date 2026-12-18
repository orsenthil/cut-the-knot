#!/usr/bin/env node
"use strict";

/*
 * Logic test for Square and Multiply (square-and-multiply-core.js).
 * Verifies:
 *   - Gardner's 1977 RSA round-trip: 920^17 mod 2773 = 948 and 948^157 mod 2773 = 920
 *   - optimalPath(e) reaches exponent e and matches modPow for every e in 1..300
 *   - optimalSteps(e) equals the true BFS shortest path in {k -> 2k, k -> k+1} for e in 1..300
 *   - Every curated puzzle is solvable at par with all intermediate values in [0, n-1]
 *   - Win (par & non-par), overshoot loss, budget-exhausted loss, undo, and randomPuzzle
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const src = readFileSync(join(REPO, "square-and-multiply", "square-and-multiply-core.js"), "utf8");
const Core = new Function(`${src}\nreturn SquareMultiplyCore;`)();

let passed = 0;
let failed = 0;

function check(name, cond, detail) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// Independent BigInt reference for modular exponentiation.
function refModPow(base, exp, mod) {
  let r = 1n;
  const bm = BigInt(mod);
  let b = ((BigInt(base) % bm) + bm) % bm;
  for (let i = 0; i < exp; i++) {
    r = (r * b) % bm;
  }
  return Number(r);
}

// Independent BFS shortest path from 1 to e using {k -> 2k, k -> k+1}.
function bfsMinSteps(maxE) {
  const dist = new Int32Array(maxE + 1).fill(-1);
  dist[1] = 0;
  const q = [1];
  for (let i = 0; i < q.length; i++) {
    const k = q[i];
    const d = dist[k] + 1;
    if (k + 1 <= maxE && dist[k + 1] === -1) {
      dist[k + 1] = d;
      q.push(k + 1);
    }
    if (k * 2 <= maxE && dist[k * 2] === -1) {
      dist[k * 2] = d;
      q.push(k * 2);
    }
  }
  return dist;
}

// 1-2. Gardner's 1977 RSA round-trip.
const enc = Core.modPow(920, 17, 2773);
const dec = Core.modPow(enc, 157, 2773);
check("Gardner encrypt: 920^17 mod 2773 = 948", enc === 948, `got ${enc}`);
check("Gardner decrypt: 948^157 mod 2773 = 920", dec === 920, `got ${dec}`);

// 3. Gardner round-trip holds for all messages M in [0, 2772] coprime to 2773.
let allRoundTrip = true;
for (let m = 1; m < 2773; m++) {
  if (m % 47 === 0 || m % 59 === 0) continue;
  const c = Core.modPow(m, 17, 2773);
  const p = Core.modPow(c, 157, 2773);
  if (p !== m) {
    allRoundTrip = false;
    break;
  }
}
check("Gardner RSA (e=17, d=157, n=2773) inverts every coprime message", allRoundTrip);

// 4. optimalSteps matches BFS shortest path for all e in 1..300.
const bfs = bfsMinSteps(300);
let bfsMatch = true;
let bfsBad = "";
for (let e = 1; e <= 300; e++) {
  const got = Core.optimalSteps(e);
  if (got !== bfs[e]) {
    bfsMatch = false;
    bfsBad = `e=${e}: optimalSteps=${got}, bfs=${bfs[e]}`;
    break;
  }
}
check("optimalSteps(e) equals exact BFS minimum for all e in 1..300", bfsMatch, bfsBad);

// 5. optimalPath(e) reaches exponent e, has length optimalSteps(e), and matches modPow for all e in 1..300.
let pathAllOk = true;
let pathBad = "";
for (let e = 1; e <= 300; e++) {
  const ops = Core.optimalPath(e);
  if (ops.length !== Core.optimalSteps(e)) {
    pathAllOk = false;
    pathBad = `e=${e}: path len ${ops.length} != par ${Core.optimalSteps(e)}`;
    break;
  }
  let s = Core.start({ M: 37, e, n: 2773 });
  for (const op of ops) s = Core.step(s, op);
  const expected = Core.modPow(37, e, 2773);
  if (s.status !== "win" || s.reason !== "par" || s.k !== e || s.val !== expected) {
    pathAllOk = false;
    pathBad = `e=${e}: status=${s.status}, reason=${s.reason}, k=${s.k}, val=${s.val}, expected=${expected}`;
    break;
  }
}
check("optimalPath(e) wins at par and matches modPow for all e in 1..300", pathAllOk, pathBad);

// 6. modPow agrees with naive repeated BigInt multiplication on small/medium cases.
let naiveMatch = true;
for (const [M, e, n] of [[3, 5, 17], [3, 13, 35], [920, 17, 2773], [948, 157, 2773], [5, 255, 323], [123, 0, 97], [123, 1, 1]]) {
  const got = Core.modPow(M, e, n);
  const exp = n === 1 ? 0 : refModPow(M, e, n);
  if (got !== exp) {
    naiveMatch = false;
    break;
  }
}
check("modPow matches naive BigInt reference on all curated and edge cases", naiveMatch);

// 7. Specific par counts for key exponents.
check("optimalSteps(1) = 0", Core.optimalSteps(1) === 0);
check("optimalSteps(5) = 3", Core.optimalSteps(5) === 3);
check("optimalSteps(13) = 5", Core.optimalSteps(13) === 5);
check("optimalSteps(17) = 5", Core.optimalSteps(17) === 5);
check("optimalSteps(157) = 11", Core.optimalSteps(157) === 11);
check("optimalSteps(255) = 14", Core.optimalSteps(255) === 14);

// 8. Every curated puzzle is solvable at par and keeps all intermediate values in [0, n-1].
let curatedOk = true;
let curatedErr = "";
for (const p of Core.PUZZLES) {
  let s = Core.start({ puzzleId: p.id });
  const ops = Core.optimalPath(p.e);
  for (const op of ops) {
    s = Core.step(s, op);
    if (s.val < 0 || s.val >= p.n) {
      curatedOk = false;
      curatedErr = `${p.id}: intermediate val ${s.val} out of [0, ${p.n - 1}]`;
      break;
    }
  }
  if (s.status !== "win" || s.reason !== "par" || s.val !== Core.modPow(p.M, p.e, p.n)) {
    curatedOk = false;
    curatedErr = `${p.id}: failed to win at par (status=${s.status}, val=${s.val})`;
    break;
  }
}
check("All curated puzzles solve at par with values strictly < n", curatedOk, curatedErr);

// 9. Non-par win (within budget = par + 2).
// For e = 5 (par = 3, budget = 5): 1 -> 2 (mul) -> 3 (mul) -> 4 (mul) -> 5 (mul) takes 4 steps.
{
  let s = Core.start({ puzzleId: "warmup" });
  s = Core.step(s, "mul");
  s = Core.step(s, "mul");
  s = Core.step(s, "mul");
  s = Core.step(s, "mul");
  check("Non-par win within budget sets status='win', reason='win'", s.status === "win" && s.reason === "win" && s.steps === 4 && s.val === 5);
}

// 10. Overshoot loss (k > e).
{
  let s = Core.start({ puzzleId: "warmup" }); // e = 5
  s = Core.step(s, "square"); // 2
  s = Core.step(s, "square"); // 4
  s = Core.step(s, "square"); // 8 > 5
  check("Overshooting target exponent sets status='lose', reason='overshoot'", s.status === "lose" && s.reason === "overshoot" && s.k === 8);
  const frozen = Core.step(s, "mul");
  check("Further steps after loss are ignored", frozen === s);
}

// 11. Budget-exhausted loss.
// For e = 17 (par = 5, budget = 7): 7 multiplies reach k = 8 < 17.
{
  let s = Core.start({ puzzleId: "gardner-enc" });
  for (let i = 0; i < 7; i++) s = Core.step(s, "mul");
  check("Exhausting move budget before reaching e sets status='lose', reason='budget'", s.status === "lose" && s.reason === "budget" && s.k === 8 && s.steps === 7);
}

// 12. Undo restores previous state, including recovering from a loss.
{
  let s = Core.start({ puzzleId: "warmup" });
  s = Core.step(s, "square"); // 2
  s = Core.step(s, "square"); // 4
  s = Core.step(s, "square"); // 8 (overshoot lose)
  const u = Core.undo(s);
  check("Undo after overshoot restores playing state at k=4", u.status === "playing" && u.reason === null && u.k === 4 && u.steps === 2);
  const win = Core.step(u, "mul"); // 5
  check("Stepping after undo can win at par", win.status === "win" && win.reason === "par" && win.val === 5);
}

// 13. Undo at start is a no-op.
{
  const s = Core.start({ puzzleId: "warmup" });
  check("Undo at initial state returns state unchanged", Core.undo(s) === s);
}

// 14. randomPuzzle produces valid, solvable puzzles.
{
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let randOk = true;
  for (let i = 0; i < 20; i++) {
    const p = Core.randomPuzzle(rng);
    let s = Core.start(p);
    for (const op of Core.optimalPath(p.e)) s = Core.step(s, op);
    if (s.status !== "win" || s.reason !== "par" || s.val !== Core.modPow(p.M, p.e, p.n)) {
      randOk = false;
      break;
    }
  }
  check("randomPuzzle produces valid puzzles solvable at par", randOk);
}

console.log(`square-and-multiply: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
