#!/usr/bin/env node
"use strict";

/*
 * Logic test for dots-and-fractions/dots-and-fractions-core.js.
 *
 *   node porting/check-dots-and-fractions.mjs
 *
 * The core is compared with a second, literal transcription of the drawing
 * rules: the row spacing is 0 exactly when gcd(red, blue), gcd(red, yellow)
 * and gcd(yellow, blue) are all 1, and 10 otherwise, with gcd found here by
 * searching for the largest common divisor from scratch. Interior meetings
 * are found here by scanning every pair of interior dots and comparing the
 * fractions by cross-multiplication, never by the gcd formula. The two are
 * compared over every triple of counts the core's range allows in the small
 * ranges, and over every pair in the full 2..60 range where the counts are
 * linked. The claims checked are the ones the picture makes: a pair of rows
 * meets inside exactly when its counts share a factor, there are then
 * gcd(a, b) - 1 meetings, all rows share one line exactly when every pair
 * is coprime, and with yellow linked to red + blue every pair of gcds is
 * the same number.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("dots-and-fractions/dots-and-fractions-core.js", "DotsAndFractionsCore");

/* --------------------------------------- a second transcription, from scratch */

/** Largest common divisor by trying every candidate from the top down. */
function gcdBrute(a, b) {
  for (let d = Math.min(a, b); d >= 1; d--) {
    if (a % d === 0 && b % d === 0) return d;
  }
  return 1;
}

/** The drawing's spacing rule, in the same order of tests: 0 or 10. */
function spacingLiteral(r, b, y) {
  if (gcdBrute(r, b) !== 1) return 10;
  if (gcdBrute(r, y) !== 1) return 10;
  if (gcdBrute(y, b) !== 1) return 10;
  return 0;
}

/** k/n in lowest terms, by the brute gcd. */
function reduceLiteral(k, n) {
  const g = gcdBrute(k, n);
  return { num: k / g, den: n / g };
}

/** Interior fractions shared by a-parts and b-parts, found by scanning dots. */
function commonLiteral(a, b) {
  const out = [];
  for (let k = 1; k < a; k++) {
    for (let j = 1; j < b; j++) {
      if (k * b === j * a) out.push(reduceLiteral(k, a));
    }
  }
  return out;
}

/** Interior fractions shared by all three rows, found by scanning dots. */
function tripleLiteral(r, b, y) {
  const out = [];
  for (let k = 1; k < r; k++) {
    for (let j = 1; j < b; j++) {
      if (k * b !== j * r) continue;
      for (let m = 1; m < y; m++) {
        if (k * y === m * r) out.push(reduceLiteral(k, r));
      }
    }
  }
  return out;
}

const asPairs = (list) => list.map((f) => [f.num, f.den]);
const stateOf = (red, blue, yellow) => C.start({ red, blue, yellow, linked: false });

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start({});
  equal("default position is red 3, blue 5, yellow 8, linked", s, {
    red: 3, blue: 5, yellow: 8, linked: true, moves: 0, explored: false,
  });
  check("a new position is not done", C.result(s) === null);
  equal("linked start sets yellow to red + blue", C.start({ red: 4, blue: 6 }).yellow, 10);
  equal("an explicitly given yellow is kept at the start",
    C.start({ red: 4, blue: 6, yellow: 7 }).yellow, 7);
  check("the defaults are pairwise coprime and collapsed",
    C.pairwiseCoprime(s) && C.rowsCollapse(s) && C.rowSpacing(s) === 0);
  check("describe() reports the collapsed defaults",
    /pairwise|coprime/i.test(C.describe(s)) || /every pair is coprime/.test(C.describe(s)),
    C.describe(s));
}

/* ------------------------------------- 2. gcd, checked against a brute search */

{
  let bad = "";
  for (let a = 1; a <= 60 && !bad; a++) {
    for (let b = 1; b <= 60; b++) {
      if (C.gcd(a, b) !== gcdBrute(a, b)) { bad = `gcd(${a}, ${b})`; break; }
      if (C.lcm(a, b) * C.gcd(a, b) !== a * b) { bad = `lcm*gcd at ${a}, ${b}`; break; }
    }
  }
  check("gcd and lcm match a brute-force search for every pair 1..60", bad === "", bad);
}

/* --------------------------- 3. dot positions are the fractions k/n themselves */

{
  let bad = "";
  for (let n = 2; n <= 60 && !bad; n++) {
    const all = C.positions(n);
    const inside = C.interiorPositions(n);
    if (all.length !== n + 1 || inside.length !== n - 1) bad = `lengths at n=${n}`;
    else if (all[0].value !== 0 || all[n].value !== 1) bad = `ends at n=${n}`;
    else if (inside[0].num !== 1 || inside[0].den !== n) bad = `first interior at n=${n}`;
    else {
      for (let i = 0; i < all.length && !bad; i++) {
        const p = all[i];
        if (p.k !== i || p.value !== i / n) bad = `position ${i} of ${n}`;
        else if (p.num * n !== p.den * i && i !== 0) bad = `reduced value at ${i}/${n}`;
        else if (n % p.den !== 0) bad = `reduced denominator at ${i}/${n}`;
        else if (i > 0 && !(all[i - 1].value < p.value)) bad = `order at ${i}/${n}`;
      }
    }
  }
  check("every row 2..60 has n+1 dots at k/n, ends included, interior n-1", bad === "", bad);
  equal("row of 6 reduces its interior fractions",
    asPairs(C.interiorPositions(6)), [[1, 6], [1, 3], [1, 2], [2, 3], [5, 6]]);
  equal("row of 2 has the single interior dot 1/2", asPairs(C.interiorPositions(2)), [[1, 2]]);
}

/* --------- 4. interior meetings: gcd formula against a scan of every dot pair */

{
  let bad = "";
  for (let a = 2; a <= 40 && !bad; a++) {
    for (let b = 2; b <= 40; b++) {
      const got = asPairs(C.commonPositions(a, b));
      const want = asPairs(commonLiteral(a, b));
      // the scan meets each shared fraction once; sort both for the compare
      const norm = (xs) => xs.map((p) => p.join("/")).sort().join(" ");
      if (norm(got) !== norm(want)) { bad = `meetings of ${a} and ${b}: ${norm(got)} vs ${norm(want)}`; break; }
      if (got.length !== C.gcd(a, b) - 1) { bad = `count for ${a} and ${b}`; break; }
      if (got.some((f) => f[0] === 0 || f[0] === f[1])) { bad = `an end crept in for ${a} and ${b}`; break; }
    }
  }
  check("pair meetings match a dot-by-dot scan for every pair 2..40, all interior", bad === "", bad);

  check("4 and 6 meet only at 1/2; 4 and 5 never meet inside",
    JSON.stringify(asPairs(C.commonPositions(4, 6))) === JSON.stringify([[1, 2]]) &&
    C.commonPositions(4, 5).length === 0);
  check("6 and 15 meet at 1/3 and 2/3",
    JSON.stringify(asPairs(C.commonPositions(6, 15))) === JSON.stringify([[1, 3], [2, 3]]));
}

/* ---- 5. the whole picture: spacing and triple meetings, every small triple */

{
  let bad = "";
  for (let r = 2; r <= 20 && !bad; r++) {
    for (let b = 2; b <= 20 && !bad; b++) {
      for (let y = 2; y <= 20; y++) {
        const s = stateOf(r, b, y);
        if (C.rowSpacing(s) !== spacingLiteral(r, b, y)) { bad = `spacing at ${r},${b},${y}`; break; }
        if (C.rowsCollapse(s) !== (spacingLiteral(r, b, y) === 0)) { bad = `collapse at ${r},${b},${y}`; break; }
        const got = asPairs(C.coincidences(s).triple).join(" ");
        const want = asPairs(tripleLiteral(r, b, y)).join(" ");
        const norm = (t) => t.split(" ").filter(Boolean).sort().join(" ");
        if (norm(got) !== norm(want)) { bad = `triple meetings at ${r},${b},${y}`; break; }
        if (C.coincidences(s).triple.length !== C.gcdOf([r, b, y]) - 1) { bad = `triple count at ${r},${b},${y}`; break; }
      }
    }
  }
  check("spacing, collapse and triple meetings match the literal rules, every triple 2..20", bad === "", bad);
}

/* ----------------- 6. linked yellow: every pair of gcds is the gcd of red, blue */

{
  let bad = "";
  for (let r = 2; r <= 60 && !bad; r++) {
    for (let b = 2; b <= 60; b++) {
      const s = C.start({ red: r, blue: b });
      const g = C.pairwiseGcds(s);
      if (s.yellow !== r + b) { bad = `yellow at ${r},${b}`; break; }
      if (g.redBlue !== g.redYellow || g.redYellow !== g.blueYellow || g.redBlue !== C.gcd(r, b)) {
        bad = `pair gcds at ${r},${b}`; break;
      }
      if (g.allThree !== C.gcd(r, b)) { bad = `triple gcd at ${r},${b}`; break; }
      if (C.rowsCollapse(s) !== (C.gcd(r, b) === 1)) { bad = `collapse at ${r},${b}`; break; }
      const c = C.coincidences(s);
      const want = C.gcd(r, b) - 1;
      if (c.redBlue.length !== want || c.redYellow.length !== want || c.blueYellow.length !== want) {
        bad = `meeting counts at ${r},${b}`; break;
      }
    }
  }
  check("linked, every pair 2..60: all pair gcds equal gcd(red, blue), collapse iff it is 1", bad === "", bad);
}

/* ---------- 7. a correction: coprime all together is not coprime in pairs */

{
  const s = stateOf(6, 10, 15);
  const g = C.pairwiseGcds(s);
  const c = C.coincidences(s);
  check("6, 10, 15 have overall gcd 1 but no pair is coprime",
    g.allThree === 1 && g.redBlue === 2 && g.redYellow === 3 && g.blueYellow === 5, JSON.stringify(g));
  check("6, 10, 15 are drawn apart even though the three together are coprime",
    !C.rowsCollapse(s) && C.rowSpacing(s) === 10);
  check("6, 10, 15: each pair meets inside, but no point is shared by all three",
    c.redBlue.length === 1 && c.redYellow.length === 2 && c.blueYellow.length === 4 && c.triple.length === 0,
    JSON.stringify({ rb: asPairs(c.redBlue), ry: asPairs(c.redYellow), by: asPairs(c.blueYellow) }));
  check("the ends 0 and 1 meet in every row, whatever the counts",
    [6, 10, 15].every((n) => C.positions(n)[0].value === 0 && C.positions(n).at(-1).value === 1));
}

/* ------------------------------------------------------- 8. refusals and ends */

{
  const linkedStart = C.start({});
  const free = C.start({ red: 4, blue: 6, yellow: 9, linked: false });
  check("counts below 2 are refused, as are fractions and words",
    C.setCount(free, "red", 1) === null && C.setCount(free, "red", 0) === null &&
    C.setCount(free, "red", 2.5) === null && C.setCount(free, "red", "many") === null &&
    C.setCount(free, "green", 5) === null);
  check("the yellow count is refused while Link is on, and its steppers rest",
    C.setCount(linkedStart, "yellow", 20) === null && C.step(linkedStart, "yellow", 1) === null &&
    C.step(linkedStart, "yellow", -1) === null);
  check("a count above the control range is clamped to it",
    C.setCount(free, "red", 999).red === C.MAX_COUNT);
  check("stepping down at 2 and up at the top are refused",
    C.step(C.start({ red: 2, blue: 3, linked: false }), "red", -1) === null &&
    C.step(C.start({ red: C.MAX_COUNT, blue: 3, linked: false }), "red", 1) === null);
  check("stepping yellow freely works once Link is off",
    C.step(free, "yellow", 1).yellow === 10 && C.step(free, "yellow", -1).yellow === 8);
}

/* ------------------------------------------------ 9. link behaviour, step by step */

{
  let s = C.start({ red: 3, blue: 5 });
  s = C.setCount(s, "red", 4);
  check("while linked, red 4 makes yellow 9", s.red === 4 && s.yellow === 9 && s.linked);
  s = C.setCount(s, "blue", 6);
  check("while linked, blue 6 makes yellow 10", s.blue === 6 && s.yellow === 10);
  const unlinked = C.setLinked(s, false);
  check("turning Link off leaves yellow where it is", unlinked.yellow === 10 && !unlinked.linked);
  const moved = C.setCount(unlinked, "red", 7);
  check("unlinked, red changes alone", moved.red === 7 && moved.yellow === 10 && moved.blue === 6);
  const relinked = C.setLinked(moved, true);
  check("turning Link back on resets yellow to red + blue", relinked.yellow === 13 && relinked.linked);
  check("relinking an already linked position changes nothing",
    C.setLinked(relinked, true).yellow === 13 && C.setLinked(relinked, true).moves === relinked.moves);
  check("moves are counted and the position becomes done",
    relinked.moves > 0 && relinked.explored && C.result(relinked) === "done");
  const before = C.start({ red: 4, blue: 6, yellow: 9, linked: false });
  const snapshot = JSON.stringify(before);
  C.setCount(before, "red", 12); C.step(before, "blue", 1); C.setLinked(before, true);
  check("changing a position never changes the position handed in", JSON.stringify(before) === snapshot);
}

/* ---------------------------------------------------------- 10. legal moves */

{
  const linkedStart = C.start({});
  const free = C.start({ red: 3, blue: 5, yellow: 8, linked: false });
  const lmLinked = C.legalMoves(linkedStart);
  const lmFree = C.legalMoves(free);
  check("legal moves: no yellow move while linked, yellow moves when free",
    lmLinked.every((m) => m.colour !== "yellow") && lmFree.some((m) => m.colour === "yellow"));
  check("legal move counts are red and blue (plus Link), or all three (plus Link)",
    lmLinked.length === 2 * (C.MAX_COUNT - C.MIN_COUNT) + 1 &&
    lmFree.length === 3 * (C.MAX_COUNT - C.MIN_COUNT) + 1,
    `${lmLinked.length}, ${lmFree.length}`);
  let bad = "";
  for (const [s, moves] of [[linkedStart, lmLinked], [free, lmFree]]) {
    for (const m of moves) {
      const next = C.move(s, m);
      if (!next) { bad = `refused ${JSON.stringify(m)}`; break; }
      if (typeof m.linked === "boolean" && next.linked === s.linked) { bad = "link did not flip"; break; }
      if (m.colour && next[m.colour] !== m.value) { bad = `value not set by ${JSON.stringify(m)}`; break; }
    }
    if (bad) break;
  }
  check("every legal move applies and sets what it promises, from linked and free starts", bad === "", bad);
  check("unknown moves are refused", C.move(free, null) === null && C.move(free, {}) === null &&
    C.move(free, { colour: "red", value: 1 }) === null);
}

/* --------------------------------------------- 11. big and awkward corners */

{
  const all60 = stateOf(60, 60, 60);
  const c60 = C.coincidences(all60);
  check("60, 60, 60: 59 interior meetings for every pair and for all three",
    c60.redBlue.length === 59 && c60.redYellow.length === 59 && c60.blueYellow.length === 59 &&
    c60.triple.length === 59 && !C.rowsCollapse(all60));
  check("60, 60, 60: meetings are the reduced fractions of 1/60 .. 59/60",
    asPairs(c60.triple.slice(0, 3)).map((p) => p.join("/")).join(" ") === "1/60 1/30 1/20" &&
    asPairs([c60.triple.at(-1)]).map((p) => p.join("/")).join(" ") === "59/60");
  const primes = stateOf(59, 58, 57);
  check("59, 58, 57 are pairwise coprime and sit on one line",
    C.pairwiseCoprime(primes) && C.rowsCollapse(primes) && C.coincidences(primes).triple.length === 0);
  check("describe() and meetingsText() name the meetings for 4, 6 linked to 10",
    /red meets blue/.test(C.describe(C.start({ red: 4, blue: 6 }))) &&
    C.meetingsText(C.start({ red: 4, blue: 6 })).includes("1/2"),
    C.meetingsText(C.start({ red: 4, blue: 6 })));
  const p = C.position(C.start({ red: 4, blue: 6 }));
  check("position() is plain data that survives a JSON round trip",
    JSON.stringify(JSON.parse(JSON.stringify(p))) === JSON.stringify(p) &&
    p.yellow === 10 && p.gcds.redBlue === 2 && p.collapsed === false);
  const offsets = C.rowOffsets(stateOf(4, 6, 10));
  check("apart rows sit red two gaps up, blue one gap up, yellow at the base",
    offsets.red === -2 && offsets.blue === -1 && offsets.yellow === 0 &&
    C.rowOffsets(stateOf(3, 5, 8)).red === 0);
}

done("dots-and-fractions");
