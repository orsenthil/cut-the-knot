#!/usr/bin/env node
"use strict";

/*
 * Logic test for translate-circle/translate-circle-core.js.
 *
 *   node porting/check-translate-circle.mjs
 *
 * The page's claims: "the problem may have 4, 3, 2, 1, or zero solutions";
 * "form a vector v in the direction of L with length a" (two such vectors);
 * "translate C(O) by v into C(O''); C(O') and C(O'') may have 2, 1 or no
 * common points"; "P', Q' are the images of P, Q under the translation, and
 * PP', QQ' are parallel to L and each a long". Checked here:
 *   - the applet's radical-axis intersection (ported as the core's `intersect`)
 *     against a second transcription (centre-line and chord), on every pair of
 *     circles on a grid, in both coordinate branches;
 *   - every solution is a real one, and every real solution is found, by a
 *     brute-force scan of C(O) that shares no code with the core;
 *   - the counts 0, 1, 2, 3 and 4 all occur, and 5 never does;
 *   - a case the page leaves out: infinitely many solutions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("translate-circle/translate-circle-core.js", "TranslateCircleCore");

const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const D = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mk = (vs, ve, c1, r1, c3, r3) =>
  C.refresh({ vs, ve, c1, r1: { x: c1.x + r1, y: c1.y }, c3, r3: { x: c3.x + r3, y: c3.y }, showHint: true, showNames: true, sol: null });
const P = (x, y) => ({ x, y });

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("applet start: Vs, Ve", [s.vs, s.ve], [P(320, 52), P(520, 52)]);
  equal("applet start: C1, R1, C3, R3", [s.c1, s.r1, s.c3, s.r3], [P(192, 294), P(292, 294), P(448, 294), P(528, 294)]);
  check("start: hint and names are off", !s.showHint && !s.showNames);
  equal("start: radii 100 and 80, |v| = 200", [C.radius1(s), C.radius3(s), C.vector(s)], [100, 80, P(200, 0)]);
  // Circle2 centre (392,294) r 100 meets C3 (448,294) r 80: centres 56 apart, |100-80| < 56 < 180
  check("start: the translated circle meets C(O') in two points", s.sol && s.sol.images && s.sol.images.length === 2);
}

/* ---------- 2. intersect: the applet's method against the textbook method */

{
  let pairs = 0, bad = 0, tangent = 0, none = 0, two = 0;
  for (let x1 = 0; x1 <= 12; x1 += 3) for (let y1 = 0; y1 <= 12; y1 += 3)
    for (let x2 = 0; x2 <= 12; x2 += 2) for (let y2 = 0; y2 <= 12; y2 += 2)
      for (let r1 = 1; r1 <= 9; r1 += 2) for (let r2 = 1; r2 <= 9; r2 += 2) {
        const a = { x: x1, y: y1, r: r1 }, b = { x: x2, y: y2, r: r2 };
        if (Math.abs(x1 - x2) <= 1 && Math.abs(y1 - y2) <= 1) continue; // the quirk, tested below
        pairs++;
        const mine = C.intersect(a, b);
        const ref = C.circleCircle(a, r1, b, r2);
        const d = D(a, b);
        const margin = Math.min(Math.abs(d - (r1 + r2)), Math.abs(d - Math.abs(r1 - r2)));
        // An exactly tangent pair is the edge of the discriminant: floating point may give
        // the point twice or (as in the applet) null. Either is right; two apart points are not.
        if (margin < 1e-7) { tangent++; if (mine && D(mine[0], mine[1]) > 1e-4) bad++; continue; }
        if (!!mine !== (ref.length > 0)) { bad++; continue; }
        if (!mine) { none++; continue; }
        two++;
        // each point on both circles, and the two sets of points agree
        for (const p of mine) if (!near(D(p, a), r1, 1e-6) || !near(D(p, b), r2, 1e-6)) bad++;
        const sameOrder = D(mine[0], ref[0]) + D(mine[1], ref[1]);
        const swapped = D(mine[0], ref[1]) + D(mine[1], ref[0]);
        if (Math.min(sameOrder, swapped) > 1e-5) bad++;
      }
  check("intersect agrees with the textbook method on every grid pair", bad === 0, `${bad} of ${pairs}`);
  check("the grid has two-point, tangent and empty cases", two > 1000 && tangent > 20 && none > 1000, `${two} ${tangent} ${none}`);
}

/* ------------------------------------ 3. the quirk: centers within 1 unit */

{
  const r = C.intersect({ x: 5, y: 5, r: 10 }, { x: 5.5, y: 5.9, r: 3 });
  equal("centers within 1 on both axes: a's center twice, whatever the radii", r, [P(5, 5), P(5, 5)]);
  check("exactly 1 apart on x still takes the y branch", C.intersect({ x: 0, y: 0, r: 5 }, { x: 1, y: 3, r: 5 }) !== null);
  check("more than 1 apart on x takes the x branch", C.intersect({ x: 0, y: 0, r: 5 }, { x: 1.5, y: 0, r: 5 }).length === 2);
  check("disjoint circles give null", C.intersect({ x: 0, y: 0, r: 1 }, { x: 10, y: 0, r: 1 }) === null);
  check("nested circles give null", C.intersect({ x: 0, y: 0, r: 10 }, { x: 3, y: 0, r: 1 }) === null);
}

/* ------------------------------ 4. every found solution is a real one */

const rand = rng(20261208);
const R = (lo, hi) => lo + rand() * (hi - lo);
const configs = [];
for (let i = 0; i < 4000; i++) {
  const a = R(5, 300), ang = R(0, 2 * Math.PI);
  const vs = P(R(50, 300), R(50, 300));
  configs.push(mk(vs, P(vs.x + a * Math.cos(ang), vs.y + a * Math.sin(ang)),
    P(R(50, 600), R(50, 400)), R(5, 200), P(R(50, 600), R(50, 400)), R(5, 200)));
}

{
  let bad = 0, segs = 0;
  for (const s of configs) {
    const v = C.vector(s), a = D(s.vs, s.ve);
    const r1 = C.radius1(s), r3 = C.radius3(s);
    for (const g of C.solutions(s).segments) {
      segs++;
      const d = P(g.to.x - g.from.x, g.to.y - g.from.y);
      const ok =
        near(D(g.from, s.c1), r1, 1e-6) && near(D(g.to, s.c3), r3, 1e-6) &&   // on the circles
        near(Math.hypot(d.x, d.y), a, 1e-6) &&                                  // length a
        Math.abs(d.x * v.y - d.y * v.x) <= 1e-6 * a * a + 1e-6 &&               // parallel to L
        near(d.x, g.dir * v.x, 1e-6) && near(d.y, g.dir * v.y, 1e-6);           // equal to +-v
      if (!ok) bad++;
    }
  }
  check("every solution: P on C(O), P' on C(O'), PP' parallel to L and of length a", bad === 0, `${bad} of ${segs}`);
  check("the sample has plenty of solutions", segs > 3000, String(segs));
}

/* ---- 5. the applet's own arrow: compute() = the solutions for +v only */

{
  let bad = 0, seen = 0;
  for (const s of configs) {
    const sol = s.sol;
    const mine = C.solutions(s).segments.filter((g) => g.dir === 1);
    if (!sol.images) { if (mine.length) bad++; continue; }
    seen++;
    for (const [i, im] of sol.images.entries()) {
      const src = sol.sources[i];
      if (!near(src.x, im.x - (s.ve.x - s.vs.x)) || !near(src.y, im.y - (s.ve.y - s.vs.y))) bad++; // Q = P' - v
    }
    const found = new Set(mine.map((g) => g.to.x.toFixed(3) + "," + g.to.y.toFixed(3)));
    for (const im of sol.images) if (![...found].some((k) => { const [x, y] = k.split(",").map(Number); return D(P(x, y), im) < 1e-2; })) bad++;
  }
  check("the applet's images P', Q' are the solutions for the shown vector", bad === 0 && seen > 1000, `${bad}, ${seen}`);
}

/* ---- 6. completeness: a brute-force scan of C(O), sharing no code ---- */

{
  // For each direction, count the sign changes of f(t) = |Q(t)+v - O'| - r' around C(O).
  let bad = 0, tested = 0;
  for (const s of configs.slice(0, 1500)) {
    const v = C.vector(s), r1 = C.radius1(s), r3 = C.radius3(s);
    let scanned = 0, nearEdge = false;
    for (const dir of [1, -1]) {
      const N = 4000;
      const f = (t) => Math.hypot(s.c1.x + r1 * Math.cos(t) + dir * v.x - s.c3.x, s.c1.y + r1 * Math.sin(t) + dir * v.y - s.c3.y) - r3;
      let prev = f(0), first = prev;
      for (let k = 1; k <= N; k++) {
        const cur = f((2 * Math.PI * k) / N);
        if (Math.abs(cur) < 0.05) nearEdge = true;
        if ((prev < 0) !== (cur < 0)) scanned++;
        prev = cur;
      }
    }
    if (nearEdge) continue; // too close to a tangent for a sign scan to be trusted
    tested++;
    const got = C.solutions(s).segments.length;
    if (got !== scanned) bad++;
  }
  check("brute-force scan finds exactly the solutions the core finds", bad === 0 && tested > 500, `${bad} of ${tested}`);
}

/* -------------------------- 7. the count: 0, 1, 2, 3, 4 occur, never more */

{
  const hist = {};
  for (const s of configs) { const n = C.solutions(s).segments.length; hist[n] = (hist[n] || 0) + 1; }
  check("random sample reaches 0, 2 and 4 solutions", hist[0] > 0 && hist[2] > 0 && hist[4] > 0, JSON.stringify(hist));
  check("never more than 4 solutions", Object.keys(hist).every((k) => +k <= 4), JSON.stringify(hist));
  // Exact cases with tangencies (integer data): 3, 1 and 1+1 = 2.
  // C(O) = (0,0) r 5, v = (10,0), C(O') = (10,0) r 5: +v moves C(O) onto C(O'): infinite.
  const inf = mk(P(0, 0), P(10, 0), P(0, 0), 5, P(10, 0), 5);
  check("O'' = O', equal radii: infinitely many solutions", C.solutions(inf).infinite && C.summary(inf).count === Infinity);
  // C(O)=(0,0) r3, C(O')=(8,0) r3, v=(2,0): +v: centre (2,0) vs (8,0): d=6=3+3 tangent (1); -v: (-2,0) d=10 > 6 none. => 1
  equal("one tangency in one direction, none in the other: 1 solution",
    C.solutions(mk(P(0, 0), P(2, 0), P(0, 0), 3, P(8, 0), 3)).segments.length, 1);
  // v=(2,0), C(O)=(0,0) r5, C(O')=(7,0) r 3: +v centre (2,0): d=5, |5-3|<5<8 two; -v centre (-2,0): d=9 > 8 none => 2
  equal("two in one direction, none in the other: 2",
    C.solutions(mk(P(0, 0), P(2, 0), P(0, 0), 5, P(7, 0), 3)).segments.length, 2);
  // +v: centre (2,0) r5 vs C(O')=(7,0) r3: two. -v: centre (-2,0): d=9 vs 8: none. Use C(O')=(6,0) r3:
  // +v: d=4 two; -v: d=8 = 5+3 tangent => 1: total 3.
  equal("two plus one tangent: 3 solutions",
    C.solutions(mk(P(0, 0), P(2, 0), P(0, 0), 5, P(6, 0), 3)).segments.length, 3);
  // +v two, -v two: C(O')=(0,0)-ish: c1=(0,0) r5, c3=(0,0)... use c3=(1,0) r4: d(+v)=1 (|5-4|=1 tangent!) use c3=(0,3) r4
  equal("two in each direction: 4 solutions",
    C.solutions(mk(P(0, 0), P(2, 0), P(0, 0), 5, P(0, 3), 4)).segments.length, 4);
  equal("far apart: zero solutions",
    C.solutions(mk(P(0, 0), P(2, 0), P(0, 0), 5, P(100, 0), 4)).segments.length, 0);
}

/* ------- 8. "two vectors": the same solutions whichever end is the head */

{
  let bad = 0;
  for (const s of configs.slice(0, 800)) {
    const flip = Object.assign({}, s, { vs: s.ve, ve: s.vs });
    const a = C.solutions(s).segments, b = C.solutions(flip).segments;
    if (a.length !== b.length) { bad++; continue; }
    for (const g of a) if (!b.some((h) => D(h.from, g.from) < 1e-6 && D(h.to, g.to) < 1e-6)) bad++;
  }
  check("reversing the vector leaves the whole set of solutions unchanged", bad === 0, String(bad));
}

/* ---------- 9. existence: solutions exist iff |O' - O - dir*v| is in range */

{
  let bad = 0;
  for (const s of configs) {
    const v = C.vector(s), r1 = C.radius1(s), r3 = C.radius3(s);
    let expected = 0;
    for (const dir of [1, -1]) {
      const d = D(P(s.c3.x - s.c1.x - dir * v.x, s.c3.y - s.c1.y - dir * v.y), P(0, 0));
      if (d <= r1 + r3 && d >= Math.abs(r1 - r3)) expected += d === r1 + r3 || d === Math.abs(r1 - r3) ? 1 : 2;
    }
    if (expected !== C.solutions(s).segments.length) bad++;
  }
  check("a direction has solutions iff |r - r'| <= |OO' - v| <= r + r'", bad === 0, String(bad));
}

/* -------------------------------- 10. the applet's early return in Compute */

{
  const s = C.start();
  const short = C.withPoint(s, "ve", P(s.vs.x + 1, s.vs.y));
  equal("a vector shorter than 2: the old solution stays", short.sol, s.sol);
  const tiny = C.withPoint(s, "c1", P(s.r1.x - 1, s.r1.y));
  equal("a radius under 2: the old solution stays", tiny.sol, s.sol);
  const moved = C.withPoint(s, "ve", P(s.ve.x, s.ve.y + 30));
  equal("a normal drag recomputes: the translated circle moves with the vector", moved.sol.circle2.y, s.c1.y + 30);
  check("compute returns null for a zero vector", C.compute(Object.assign({}, s, { ve: s.vs })) === null);
}

/* ---------------------------------------------------------------- 11. moves */

{
  const s = C.start();
  const c = C.withPoint(s, "c1", P(150, 294));
  equal("dragging a center alone changes the radius (the radius point stays)", [C.radius1(c), c.r1], [142, s.r1]);
  const m = C.moveCircle(s, 1, 30, -20);
  equal("dragging a circle whole keeps its radius", [C.radius1(m), m.c1, m.r1], [100, P(222, 274), P(322, 274)]);
  const w = C.moveVector(s, -40, 10);
  equal("dragging the vector whole keeps v", [C.vector(w), w.vs], [P(200, 0), P(280, 62)]);
  const edge = C.moveVector(s, 1000, 0);
  equal("a whole move stops at the board edge, vector unchanged", [C.vector(edge), edge.ve.x], [P(200, 0), 640]);
  const out = C.withPoint(s, "vs", P(-5, 9999));
  equal("a point stays on the board", [out.vs.x, out.vs.y], [0, 420]);
  const o = C.withOptions(s, { showHint: true });
  equal("options change only what is named", [o.showHint, o.showNames], [true, false]);
  check("moves do not change the position they are given", s.vs.x === 320 && s.c1.x === 192);
}

/* ------------------------- 12. translation and rotation of the whole figure */

{
  let bad = 0;
  for (const s of configs.slice(0, 300)) {
    const t = (p) => P(p.x + 7.5, p.y - 3.25);
    const moved = Object.assign({}, s, { vs: t(s.vs), ve: t(s.ve), c1: t(s.c1), r1: t(s.r1), c3: t(s.c3), r3: t(s.r3) });
    if (C.solutions(moved).segments.length !== C.solutions(s).segments.length) bad++;
  }
  check("sliding the whole figure never changes the number of solutions", bad === 0, String(bad));
}

done("translate-circle");
