#!/usr/bin/env node
"use strict";

/*
 * Logic test for hex-design/hex-design-core.js.
 *
 *   node porting/check-hex-design.mjs
 *
 * (1) The applet's rules: the number range 3..40, the default 10, wrap on,
 *     the three ways a click changes the picks, and the two drawn products.
 * (2) A second, literal transcription of HexDesignCanvas.DrawProducts and
 *     mouseClicked, compared with the core over every board 3..10 and every
 *     pair of picks (all 40 boards for random pairs), plus three-click
 *     sequences over the small boards.
 * (3) Every claim on the cut-the-knot page that can be tested: the clockwise
 *     rotation formula, idempotence, the two equilateral triangles on a pair,
 *     the quasigroup laws, the automorphism law, anticommutativity (and its
 *     failure on boards whose size is a multiple of 3), the factor-group
 *     order a^2+ab+b^2, the block-design parameters, the two sample tables.
 *
 * The page's first example mislabels its cosets: for a = b = 1 the point
 * (1, 1) generates H, so H, H+(1, 1) and H+(2, 2) are one coset, not three.
 * The test asserts what is true and names the fix in the page's maths section.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("hex-design/hex-design-core.js", "HexDesignCore");

/* ------------------------------------ a second transcription of the bytecode */

class Applet {
  constructor(n, wrap) {
    this.N = n;
    this.Wrap = wrap;
    this.S1 = null;                     // Point.x = row i, Point.y = column j
    this.S2 = null;
  }

  /** HexDesignCanvas.DrawProducts, line for line. */
  drawProducts() {
    if (!this.S1 || !this.S2) return [];
    const shown = [];
    let u2 = this.S2.x + this.S2.y - this.S1.y;
    let v2 = this.S1.x + this.S1.y - this.S2.x;
    if (u2 >= this.N && this.Wrap) u2 = u2 % this.N;
    if (v2 >= this.N && this.Wrap) v2 = v2 % this.N;
    if (u2 < 0 && this.Wrap) { u2 = u2 % this.N; u2 = u2 + this.N; }
    if (v2 < 0 && this.Wrap) { v2 = v2 % this.N; v2 = v2 + this.N; }
    if (u2 >= 0 && v2 >= 0 && u2 < this.N && v2 < this.N) shown.push([u2, v2]);
    let u3 = this.S1.x + this.S1.y - this.S2.y;
    let v3 = this.S2.x + this.S2.y - this.S1.x;
    if (u3 >= this.N && this.Wrap) u3 = u3 % this.N;
    if (v3 >= this.N && this.Wrap) v3 = v3 % this.N;
    if (u3 < 0 && this.Wrap) { u3 = u3 % this.N; u3 = u3 + this.N; }
    if (v3 < 0 && this.Wrap) { v3 = v3 % this.N; v3 = v3 + this.N; }
    if (u3 >= 0 && v3 >= 0 && u3 < this.N && v3 < this.N) shown.push([u3, v3]);
    return shown;                       // the applet sets each state to 0 again
  }

  /** mouseClicked, for a click exactly on dot (i, j). */
  click(i, j) {
    let found = false;
    let hit = null;
    for (let r = 0; r < this.N; r++) {
      if (found) break;
      for (let c = 0; c < this.N; c++) {
        if (r === i && c === j) { found = true; hit = { x: r, y: c }; break; }
      }
    }
    if (!found) return;
    if (this.S2 && hit.x === this.S2.x && hit.y === this.S2.y) { this.S2 = null; return; }
    if (this.S1 && hit.x === this.S1.x && hit.y === this.S1.y) {
      this.S1 = this.S2; this.S2 = null; return;
    }
    if (this.S2 !== null) { this.S2 = null; this.S2 = hit; return; }
    if (this.S1 !== null) { this.S2 = hit; return; }
    this.S1 = hit;
  }
}

const shownByCore = (s) => C.derived(s).filter((d) => d.inside).map((d) => [d.i, d.j]);
const picks = (a) => [a.S1 && [a.S1.x, a.S1.y], a.S2 && [a.S2.x, a.S2.y]];
const corePicks = (s) => [s.first, s.second];
const euclidMod = (v, n) => ((v % n) + n) % n;

/* ------------------------------------------------------------ 1. the rules */

{
  equal("applet limits and page parameter", [C.MIN_N, C.MAX_N, C.DEFAULT_N], [3, 40, 10]);
  equal("a fresh board has no picks", [C.start().first, C.start().second, C.start().wrap, C.start().n],
    [null, null, true, 10]);
  const s = C.start({ n: 100, wrap: false });
  equal("out-of-range n is clamped like CTKNumberLim", C.setN(C.start(), 100).n, C.MAX_N);
  equal("low n is clamped too", C.setN(C.start(), 0).n, C.MIN_N);
  equal("changing n keeps wrap but clears the picks", C.setN({ ...s, first: [1, 1], second: [2, 2] }, 12),
    { n: 12, wrap: false, first: null, second: null });
  equal("the wrap checkboxes keep the picks",
    C.setWrap({ n: 5, wrap: false, first: [0, 0], second: [1, 2] }, true),
    { n: 5, wrap: true, first: [0, 0], second: [1, 2] });
  check("nothing is derived before two picks",
    C.derived(C.start()).length === 0 && C.derived({ ...C.start(), first: [1, 1] }).length === 0);
  check("a board with no second pick is not finished", C.result(C.start()) === null);
  check("a board with two picks is finished", C.result(C.click(C.start(), 1, 2) && C.click(C.click(C.start(), 1, 2), 3, 4)) === "done");
  const s1 = C.click(C.start(), 1, 2);
  equal("the first click selects only the first point", corePicks(s1), [[1, 2], null]);
  const s2 = C.click(s1, 3, 4);
  equal("the second click selects the second point", corePicks(s2), [[1, 2], [3, 4]]);
  equal("a click on the second point unselects it", corePicks(C.click(s2, 3, 4)), [[1, 2], null]);
  equal("a click on the first point drops it and promotes the second",
    corePicks(C.click(s2, 1, 2)), [[3, 4], null]);
  equal("a third click replaces only the second point",
    corePicks(C.click(s2, 5, 6)), [[1, 2], [5, 6]]);
  equal("a click off the board does nothing", C.click(s2, -1, 0), s2);
  equal("the core does not change the position it is given", corePicks(s2), [[1, 2], [3, 4]]);
  const firstProduct = C.product([0, 0], [1, 0]);
  equal("a step along u turns into a step down v", firstProduct, [1, -1]);
  equal("a step along v turns into a step along u", C.product([0, 0], [0, 1]), [1, 0]);
}

/* --------------------------- 2. the core against the applet's own bytecode */

{
  let badClick = 0, badDraw = 0, cases = 0;
  for (let n = C.MIN_N; n <= 10; n++) {
    for (const wrap of [true, false]) {
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const s0 = C.start({ n, wrap });
        const a0 = new Applet(n, wrap);
        for (let k = 0; k < n; k++) for (let l = 0; l < n; l++) {
          const s1 = C.click(s0, k, l), a1 = new Applet(n, wrap); a1.click(k, l);
          cases++;
          if (JSON.stringify(corePicks(s1)) !== JSON.stringify(picks(a1))) badClick++;
          for (let p = 0; p < n; p++) for (let q = 0; q < n; q++) {
            const s2 = C.click(s1, p, q), a2 = new Applet(n, wrap);
            a2.click(k, l); a2.click(p, q);
            if (JSON.stringify(corePicks(s2)) !== JSON.stringify(picks(a2))) badClick++;
            if (JSON.stringify(shownByCore(s2)) !== JSON.stringify(a2.drawProducts())) badDraw++;
          }
        }
      }
    }
  }
  check(`all picks and products on boards 3..10 (${cases} first picks)`,
    badClick === 0 && badDraw === 0, `${badClick} pick errors, ${badDraw} product errors`);

  let wideBad = 0;
  const random = rng(1967);
  for (let n = 11; n <= C.MAX_N; n++) {
    for (const wrap of [true, false]) {
      for (let t = 0; t < 200; t++) {
        const a = new Applet(n, wrap);
        let s = C.start({ n, wrap });
        const seq = [];
        for (let m = 0; m < 6; m++) {
          const i = Math.floor(random() * n), j = Math.floor(random() * n);
          seq.push([i, j]);
          s = C.click(s, i, j); a.click(i, j);
          if (JSON.stringify(corePicks(s)) !== JSON.stringify(picks(a)) ||
              JSON.stringify(shownByCore(s)) !== JSON.stringify(a.drawProducts())) wideBad++;
        }
      }
    }
  }
  check("random click sequences on every board 11..40", wideBad === 0, `${wideBad} differ`);

  let pathBad = 0;
  const keys = rng(31);
  for (let n = 3; n <= 8; n++) {
    for (const wrap of [true, false]) {
      for (let run = 0; run < 120; run++) {
        const a = new Applet(n, wrap);
        let s = C.start({ n, wrap });
        for (let step = 0; step < 5; step++) {
          const i = Math.floor(keys() * n), j = Math.floor(keys() * n);
          s = C.click(s, i, j); a.click(i, j);
        }
        if (JSON.stringify(corePicks(s)) !== JSON.stringify(picks(a))) pathBad++;
      }
    }
  }
  check("three-click paths keep the applet's first and second picks", pathBad === 0);

  let remBad = 0, expectedQuirk = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let v = -4 * n; v <= 4 * n; v++) {
      const mine = C.wrapIndex(v, n);
      const truth = euclidMod(v, n);
      if (v < 0 && v % n === 0) { expectedQuirk++; if (mine !== n) remBad++; }
      else if (mine !== truth) remBad++;
    }
  }
  check("the Java remainder rule, including its negative-multiple quirk",
    remBad === 0 && expectedQuirk > 0, `${remBad} differ, ${expectedQuirk} quirks`);
}

/* ------------------------------------------------ 3. the page's claims */

const mul = (p, q) => C.product(p, q);
const samePoint = (p, q) => p[0] === q[0] && p[1] === q[1];

/** q turned 60 degrees clockwise about p, computed independently in R^2. */
function rotateProduct(p, q) {
  const A = C.cartesian(p), B = C.cartesian(q);
  const dx = B.x - A.x, dy = B.y - A.y;
  const rx = dx * 0.5 + dy * C.SIN60;
  const ry = -dx * C.SIN60 + dy * 0.5;
  const j = (2 * (A.y + ry)) / Math.sqrt(3);
  return [A.x + rx - j / 2, j];
}

/** The applet's Java remainder applied to a wrapped grid point. */
const wrapPoint = (p, n) => [C.wrapIndex(p[0], n), C.wrapIndex(p[1], n)];

{
  let formula = 0, idempotent = 0, leftInv = 0, rightInv = 0, sides = 0;
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
    const p = [i, j];
    if (!samePoint(mul(p, p), p)) idempotent++;
    for (let k = -7; k <= 7; k++) for (let l = -7; l <= 7; l++) {
      const q = [k, l];
      const r = rotateProduct(p, q);
      formula = Math.max(formula, Math.abs(r[0] - mul(p, q)[0]), Math.abs(r[1] - mul(p, q)[1]));
      if (!samePoint(mul(q, mul(p, q)), p)) leftInv++;
      if (!samePoint(mul(mul(q, p), q), p)) rightInv++;
      sides++;
    }
  }
  check(`p * q is the 60-degree clockwise turn of q about p (${sides} pairs)`, formula < 1e-9, String(formula));
  check("p * p = p for every grid point", idempotent === 0);
  check("q * (p * q) = p for every pair", leftInv === 0);
  check("(q * p) * q = p for every pair", rightInv === 0);
}

{
  let wrongThird = 0, notEquilateral = 0, extraThird = 0, pairs = 0;
  const dist = (p, q) => {
    const a = C.cartesian(p), b = C.cartesian(q);
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const p = [i, j];
    for (let k = -5; k <= 5; k++) for (let l = -5; l <= 5; l++) {
      const q = [k, l];
      if (samePoint(p, q)) continue;
      pairs++;
      const r = mul(p, q), s = mul(q, p);
      if (samePoint(r, s)) wrongThird++;
      for (const t of [r, s]) {
        const d = dist(p, q);
        if (Math.abs(dist(p, t) - d) > 1e-9 || Math.abs(dist(q, t) - d) > 1e-9) notEquilateral++;
      }
    }
  }
  check(`two distinct equilateral third points for each of ${pairs} pairs`,
    wrongThird === 0 && notEquilateral === 0, `${wrongThird} equal, ${notEquilateral} not equilateral`);
  // Nothing else near the pair is a grid third vertex: search a small window.
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const p = [i, j];
    for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) {
      const q = [k, l];
      if (samePoint(p, q)) continue;
      const d = dist(p, q);
      for (let a = -12; a <= 12; a++) for (let b = -12; b <= 12; b++) {
        const t = [a, b];
        if (Math.abs(dist(p, t) - d) < 1e-9 && Math.abs(dist(q, t) - d) < 1e-9 &&
            !samePoint(t, mul(p, q)) && !samePoint(t, mul(q, p))) extraThird++;
      }
    }
  }
  check("no third grid vertex beyond those two in a wide window", extraThird === 0, String(extraThird));
}

{
  let notLatin = 0;
  for (let n = 3; n <= 12; n++) {
    for (let pi = 0; pi < n; pi++) for (let pj = 0; pj < n; pj++) {
      const left = new Set(), right = new Set();
      for (let qi = 0; qi < n; qi++) for (let qj = 0; qj < n; qj++) {
        const p = [pi, pj], q = [qi, qj];
        left.add(wrapPoint(mul(p, q), n).join(","));
        right.add(wrapPoint(mul(q, p), n).join(","));
      }
      if (left.size !== n * n || right.size !== n * n) notLatin++;
    }
  }
  check("the wrapped board's table is a Latin square for n = 3..12", notLatin === 0, String(notLatin));

  let broken = 0, cases = 0;
  for (let n = 3; n <= 8; n++) {
    for (let pi = 0; pi < n; pi++) for (let pj = 0; pj < n; pj++) {
      const p = [pi, pj];
      for (let xi = 0; xi < n; xi++) for (let xj = 0; xj < n; xj++) {
        const x = [xi, xj];
        for (let yi = 0; yi < n; yi++) for (let yj = 0; yj < n; yj++) {
          const y = [yi, yj];
          const l = wrapPoint(mul(wrapPoint(mul(p, x), n), wrapPoint(mul(p, y), n)), n);
          const r = wrapPoint(mul(p, wrapPoint(mul(x, y), n)), n);
          cases++;
          if (!samePoint(l, r)) broken++;
        }
      }
    }
  }
  check(`left multiplication is a quasigroup automorphism (${cases} triples)`, broken === 0, String(broken));

  let infiniteTies = 0;
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
    for (let k = -7; k <= 7; k++) for (let l = -7; l <= 7; l++) {
      const p = [i, j], q = [k, l];
      if (!samePoint(p, q) && samePoint(mul(p, q), mul(q, p))) infiniteTies++;
    }
  }
  check("the infinite grid is anticommutative for distinct points", infiniteTies === 0);

  const ties = [];
  for (let n = 3; n <= 12; n++) {
    let count = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      for (let k = 0; k < n; k++) for (let l = 0; l < n; l++) {
        const p = [i, j], q = [k, l];
        if (!samePoint(p, q) && samePoint(wrapPoint(mul(p, q), n), wrapPoint(mul(q, p), n))) count++;
      }
    }
    ties.push(count);
    if (n % 3 !== 0 && count !== 0) broken++;
    if (n % 3 === 0 && count === 0) broken++;
  }
  check("wrapped anticommutativity holds exactly when 3 does not divide n",
    broken === 0, `counts for n=3..12: ${ties.join(",")}`);
  equal("the first wrapped collision appears at n = 3", ties[0] > 0 && ties[1] === 0, true);
}

/* ------------------- the factor group and the page's two sample coset sets */

const euclid = (v, n) => ((v % n) + n) % n;

/** H = <(a, b), (-b, a + b)>; a coset is a pair of residues modulo det. */
function coset(a, b, p) {
  const v = a * a + a * b + b * b;
  return [euclid((a + b) * p[0] + b * p[1], v), euclid(-b * p[0] + a * p[1], v)].join(",");
}

{
  let badOrder = 0;
  for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) {
    if (!a && !b) continue;
    const v = a * a + a * b + b * b;
    const det = a * (a + b) - (-b) * b;
    if (det !== v) badOrder++;
    const seen = new Set();
    for (let i = 0; i < v; i++) for (let j = 0; j < v; j++) seen.add(coset(a, b, [i, j]));
    if (seen.size !== v) badOrder++;
    // The generator pair lies in H, and a 60-degree turn fixes H.
    if (coset(a, b, [a + b, -a]) !== "0,0") badOrder++;
    if (coset(a, b, [a, b]) !== "0,0") badOrder++;
    if (coset(a, b, [a + (a + b), b - a]) !== "0,0") badOrder++;
  }
  check("the factor group has a^2+ab+b^2 cosets and f fixes H", badOrder === 0, String(badOrder));

  const achieved = new Set();
  for (let a = -40; a <= 40; a++) for (let b = -40; b <= 40; b++) {
    if (a || b) achieved.add(a * a + a * b + b * b);
  }
  check("the page's list 4, 7, 13, 16, 19, 25, 31 is produced",
    [4, 7, 13, 16, 19, 25, 31].every((v) => achieved.has(v)));
  check("v = 6 is never produced", !achieved.has(6));

  let badDesign = 0, cases = 0;
  for (const [a, b] of [[2, 0], [2, 1], [3, 1], [1, 2], [4, 2], [3, 2]]) {
    if ((a - b) % 3 === 0) continue;
    const v = a * a + a * b + b * b;
    const reps = [];
    for (let i = 0; i < v && reps.length < v; i++) for (let j = 0; j < v && reps.length < v; j++) {
      const key = coset(a, b, [i, j]);
      if (!reps.some((r) => r.key === key)) reps.push({ key, p: [i, j] });
    }
    if (reps.length !== v) badDesign++;
    const blocks = new Map();
    for (const left of reps) for (const right of reps) {
      if (left.key === right.key) continue;
      const third = coset(a, b, mul(left.p, right.p));
      const block = [left.key, right.key, third].sort().join("|");
      if (new Set([left.key, right.key, third]).size !== 3) badDesign++;
      blocks.set(block, (blocks.get(block) || 0) + 1);
    }
    const pairCount = new Map();
    for (const key of blocks.keys()) {
      const trio = key.split("|");
      for (let x = 0; x < 3; x++) for (let y = x + 1; y < 3; y++) {
        const pk = trio[x] + "|" + trio[y];
        pairCount.set(pk, (pairCount.get(pk) || 0) + 1);
      }
    }
    cases++;
    if (blocks.size !== (v * (v - 1)) / 3) badDesign++;
    if ([...pairCount.values()].some((n) => n !== 2) || pairCount.size !== (v * (v - 1)) / 2) badDesign++;
    if (reps.length !== v) badDesign++;
  }
  check(`block designs for six (a,b): b=v(v-1)/3, r=v-1, k=3, lambda=2`,
    badDesign === 0 && cases === 6, String(badDesign));

  // The page's a = 2, b = 0 table, read with its own abbreviations:
  // H = 4, H+(1,0) = 1, H+(0,1) = 2, H+(1,1) = 3.
  const named = [[[0, 0], 4], [[1, 0], 1], [[0, 1], 2], [[1, 1], 3]];
  const labelOf = new Map(named.map(([p, k]) => [coset(2, 0, p), k]));
  const pointOf = new Map(named.map(([p, k]) => [k, p]));
  const table = [[1, 3, 4, 2], [4, 2, 1, 3], [2, 4, 3, 1], [3, 1, 2, 4]];
  let tableBad = 0;
  for (let pi = 1; pi <= 4; pi++) for (let qj = 1; qj <= 4; qj++) {
    const entry = labelOf.get(coset(2, 0, mul(pointOf.get(pi), pointOf.get(qj))));
    if (entry !== table[pi - 1][qj - 1]) tableBad++;
  }
  check("the page's 4 by 4 multiplication table is correct", tableBad === 0, String(tableBad));

  // The page's a = b = 1 example: H contains (1, 1) and (2, 2), so its three
  // "cosets" are one. The table is right if read by x - y modulo 3 instead.
  equal("for a=b=1 the point (1,1) is already in H", coset(1, 1, [1, 1]), coset(1, 1, [0, 0]));
  equal("for a=b=1 the point (2,2) is already in H", coset(1, 1, [2, 2]), coset(1, 1, [0, 0]));
  check("distinct representatives are (1,0) and (2,0), not (1,1) and (2,2)",
    coset(1, 1, [1, 0]) !== coset(1, 1, [0, 0]) && coset(1, 1, [2, 0]) !== coset(1, 1, [0, 0]) &&
    coset(1, 1, [1, 0]) !== coset(1, 1, [2, 0]));

  // The page displays this table, with rows/columns H, H+(1,1), H+(2,2).
  // Read those labels as d = x - y = 0, 1, 2 and it is correct.
  const pageThree = [[0, 2, 1], [2, 1, 0], [1, 0, 2]];
  let threeBad = 0;
  for (let pi = 0; pi < 3; pi++) for (let qj = 0; qj < 3; qj++) {
    const product = mul([pi, 0], [qj, 0]);
    const rep = [0, 1, 2].find((k) => coset(1, 1, [k, 0]) === coset(1, 1, product));
    if (rep !== pageThree[pi][qj] || pageThree[pi][qj] !== euclid(-(pi + qj), 3)) threeBad++;
  }
  check("the page's 3 by 3 table is right once the cosets are labelled by x-y", threeBad === 0, String(threeBad));
}

/* ---------------------------------------------------------- 4. the drawing */

{
  let outside = 0, tiny = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const r = C.dotRadius(n);
    if (!(r >= 2 && r <= 8)) tiny++;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = C.pointAt(n, i, j);
      if (p.x - r < 0 || p.x + r > 360 || p.y - r < 0 || p.y + r > 300) outside++;
    }
  }
  check("every dot of every board fits the SVG viewBox", outside === 0 && tiny === 0,
    `${outside} outside, ${tiny} bad radii`);
  const a = C.pointAt(3, 0, 0), b = C.pointAt(3, 1, 0), c = C.pointAt(3, 0, 1);
  check("the basis directions are one step right and half a step up-right at 60 degrees",
    b.y === a.y && Math.abs((c.x - a.x) * 2 - (b.x - a.x)) < 1e-9 &&
    Math.abs((a.y - c.y) / (c.x - a.x) - Math.sqrt(3)) < 1e-9);
}

done("hex-design");
