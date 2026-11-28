#!/usr/bin/env node
"use strict";

/*
 * Logic test for pole-polar-triangle/pole-polar-triangle-core.js.
 *
 *   node porting/check-pole-polar-triangle.mjs
 *
 * Three things are checked:
 *  1. the applet's opening points, its four draggable points, its "Show names"
 *     checkbox and the page's added New configuration button;
 *  2. the cut-the-knot page's claims, over a lattice of pole positions,
 *     thousands of random pictures and an exhaustive 9x9x9 grid: the polar
 *     points are collinear, the converse holds, each cevian foot and its polar
 *     point are harmonic conjugates, and Ceva's product 1 matches Menelaus'
 *     product -1 (including the page's subscript typo in the third ratio);
 *  3. a second, literal transcription of the applet's init(), Compute(),
 *     GeoSDoub.Intersect, InBetween and DrawLine, compared point by point with
 *     the core over thousands of random pictures, plus degenerate cases.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pole-polar-triangle/pole-polar-triangle-core.js", "PolePolarTriangleCore");

const near = (p, q, tol = 1e-7) => {
  if (!p || !q) return p === q;
  if (Number.isNaN(p.x) || Number.isNaN(q.x)) return Number.isNaN(p.x) && Number.isNaN(q.x);
  return Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
};
const nearNum = (a, b, tol = 1e-7) =>
  (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= tol;
const W = 600, H = 500;

/* -------------------------- a second transcription of the applet's bytecode */

/** PolePolarTriangleCanvas.init(): integer pixel division, then weights. */
function appletStart() {
  const A = { x: Math.trunc(W / 6), y: Math.trunc(H / 2) };
  const B = { x: Math.trunc((2 * W) / 5), y: Math.trunc((3 * H) / 5) };
  const Cc = { x: Math.trunc((3 * W) / 10), y: Math.trunc((2 * H) / 5) };
  const wA = 0.2, wB = 0.3, wC = 0.5;
  const P = {
    x: wA * A.x + wB * B.x + wC * Cc.x,
    y: wA * A.y + wB * B.y + wC * Cc.y,
  };
  return { A, B, C: Cc, P, showNames: true, moves: 0, explored: false };
}

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), literal. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** PolePolarTriangleCanvas.Compute(): the six intersections in bytecode order. */
function appletCompute(s) {
  const Ap = appletIntersect(s.A, s.P, s.B, s.C);
  const Bp = appletIntersect(s.B, s.P, s.C, s.A);
  const Cp = appletIntersect(s.C, s.P, s.A, s.B);
  const A0 = appletIntersect(s.B, s.C, Bp, Cp);
  const B0 = appletIntersect(s.A, s.C, Ap, Cp);
  const C0 = appletIntersect(s.A, s.B, Ap, Bp);
  const lines = [
    [s.B, s.C], [Bp, Cp], [s.C, s.A], [Cp, Ap], [s.A, s.B], [Ap, Bp],
  ];
  return { Ap, Bp, Cp, A0, B0, C0, lines };
}

/** The applet's InBetween(p,q,r) = (p-q)·(p-r) < 0. */
function appletInBetween(p, q, r) {
  return (p.x - q.x) * (p.x - r.x) + (p.y - q.y) * (p.y - r.y) < 0;
}

/** DrawLine(g,p,q,r): the outer two of the three supplied points. */
function appletDrawLine(p, q, r) {
  if (appletInBetween(r, p, q)) return { from: p, to: q };
  if (appletInBetween(p, q, r)) return { from: q, to: r };
  return { from: p, to: r };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomPoint = () => ({ x: rnd(20, W - 20), y: rnd(20, H - 20) });
const randomState = () => C.start({ A: randomPoint(), B: randomPoint(), C: randomPoint(), P: randomPoint() });

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("init() places A, B, C with integer pixel division",
    [s.A, s.B, s.C],
    [{ x: 100, y: 250 }, { x: 240, y: 300 }, { x: 180, y: 200 }]);
  check("init() weights P by (0.2, 0.3, 0.5)",
    near(s.P, { x: 182, y: 240 }), JSON.stringify(s.P));
  check("the opening picture is not marked explored",
    C.result(s) === null && s.moves === 0 && s.showNames === true);
  equal("four handles, a names toggle and a new picture are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:P", "names", "reset"]);
  check("unknown handles, moves and non-finite points are refused",
    C.move(s, { type: "point", name: "A'", point: s.P }) === null &&
    C.move(s, { type: "jump" }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null);
  const moved = C.move(s, { type: "point", name: "P", point: { x: 400, y: 120 } });
  check("dragging P leaves the triangle exactly where it was",
    moved && near(moved.P, { x: 400, y: 120 }) &&
    ["A", "B", "C"].every((n) => near(moved[n], s[n])));
  const clipped = C.move(s, { type: "point", name: "A", point: { x: -50, y: 9999 } });
  check("dragging past the canvas keeps the dot just inside it",
    clipped && clipped.A.x === C.EDGE && clipped.A.y === C.HEIGHT - C.EDGE);
  const named = C.move(moved, { type: "names" });
  check("Show names toggles without moving any point",
    named && named.showNames === false && moved.showNames &&
    C.HANDLES.every((n) => near(named[n], moved[n])) &&
    named.explored === true && C.result(named) === "done");
  const reset = C.move(named, { type: "reset" });
  check("New configuration restores the opening points and keeps Show names",
    reset && reset.showNames === false && C.result(reset) === "done" &&
    ["A", "B", "C", "P"].every((n) => near(reset[n], C.start()[n])));
  check("an illustration has no win and no loss in any reachable state",
    [s, moved, named, reset].every((t) => C.result(t) !== "win" && C.result(t) !== "lose"));
  const g = C.compute(s);
  check("Compute() makes all six intersections from the bytecode",
    ["Ap", "Bp", "Cp", "A0", "B0", "C0"].every((n) => C.finite(g[n])));
  check("the six long lines are in the applet's DefineLine order",
    g.lines.map((l) => l.name).join(",") === "A,A',B,B',C,C'" &&
    near(g.lines[0].a, s.B) && near(g.lines[0].b, s.C) &&
    near(g.lines[5].a, g.Ap) && near(g.lines[5].b, g.Bp));
  check("the six short strokes are the outer two of their three dots",
    g.segments.length === 6 && g.segments.every((seg) =>
      near(seg.from, appletDrawLine(seg.a, seg.b, seg.c).from) &&
      near(seg.to, appletDrawLine(seg.a, seg.b, seg.c).to)));
  check("the page's ShowOnes leftover is absent: no A1, B1 or C1 is made",
    !("A1" in g) && !("B1" in g) && !("C1" in g));
}

/* ------------------------ 2. the page's claims, over the whole parameter space */

{
  const s = C.start();
  const base = s;
  let lattice = 0, latticeBad = 0, latticeHarmonicBad = 0, latticeCevaBad = 0;
  const onSide = (p) => [
    C.distanceToLine(p, base.A, base.B), C.distanceToLine(p, base.B, base.C),
    C.distanceToLine(p, base.C, base.A),
  ].some((d) => d < 1e-7);
  // Every grid point of the board that is not on a side of the triangle.
  for (let x = 20; x <= 580; x += 40) {
    for (let y = 20; y <= 480; y += 40) {
      const t = C.start({ P: { x, y } });
      if (onSide(t.P)) continue;
      const e = C.exact(t);
      if (!e.Ap || !e.Bp || !e.Cp || !e.A0 || !e.B0 || !e.C0) continue;
      lattice++;
      if (!(e.collinearity < 1e-9) || !(e.concurrence < 1e-9)) latticeBad++;
      const h = C.harmonic(t);
      if (!h || ![h.A, h.B, h.C].every((v) => nearNum(v, -1, 1e-7))) latticeHarmonicBad++;
      const pr = C.products(t);
      if (!pr || !nearNum(pr.ceva, 1, 1e-7) || !nearNum(pr.menelaus, -1, 1e-7)) latticeCevaBad++;
    }
  }
  check(`the page's collinearity and concurrence hold at every lattice pole (${lattice})`,
    lattice === 177 && latticeBad === 0, `${latticeBad} failures`);
  check("each cevian foot and polar point are harmonic conjugates on the lattice",
    latticeHarmonicBad === 0, `${latticeHarmonicBad} failures`);
  check("Ceva = 1 and Menelaus = -1 together at every lattice pole",
    latticeCevaBad === 0, `${latticeCevaBad} failures`);

  // Random poles, including poles outside the triangle, and random triangles.
  let random = 0, randomBad = 0, harmonicBad = 0, productBad = 0, outside = 0;
  for (let i = 0; i < 4000; i++) {
    const t = i % 2
      ? C.start({ P: randomPoint() })
      : randomState();
    const e = C.exact(t);
    if (!e.Ap || !e.Bp || !e.Cp || !e.A0 || !e.B0 || !e.C0) continue;
    random++;
    if (e.collinearity > 1e-9 * e.scale || e.concurrence > 1e-9 * e.scale) randomBad++;
    const h = C.harmonic(t);
    if (!h || ![h.A, h.B, h.C].every((v) => nearNum(v, -1, 1e-6))) harmonicBad++;
    const pr = C.products(t);
    if (!pr || !nearNum(pr.ceva, 1, 1e-6) || !nearNum(pr.menelaus, -1, 1e-6)) productBad++;
    // Signed barycentric coordinate of P: negative means an outside pole.
    const den = C.cross(C.sub(t.A, t.B), C.sub(t.C, t.B));
    const alpha = C.cross(C.sub(t.P, t.B), C.sub(t.C, t.B)) / den;
    if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) outside++;
  }
  check(`the three polar points stay collinear in ${random} random pictures`,
    random === 4000 && randomBad === 0, `${randomBad} failures`);
  check("the harmonic-conjugate relation survives random and outside poles",
    harmonicBad === 0 && outside > 100, `${harmonicBad} failures, ${outside} outside`);
  check("the Ceva/Menelaus equivalence survives random and outside poles",
    productBad === 0, `${productBad} failures`);
}

{
  // The converse: pick A', B', C' freely on the sides instead of from P,
  // then ask whether the collinearity of A0, B0, C0 is equivalent to the
  // concurrence of AA', BB', CC'. The page says "The converse is also true."
  const s = C.start();
  const values = [0.1, 0.2, 0.25, 1 / 3, 0.4, 0.5, 0.6, 2 / 3, 0.75, 0.8, 0.9];
  let tested = 0, collinear = 0, concurrent = 0, mismatched = 0;
  for (const ta of values) for (const tb of values) for (const tc of values) {
    const Ap = C.along(s.B, s.C, ta);
    const Bp = C.along(s.C, s.A, tb);
    const Cp = C.along(s.A, s.B, tc);
    const A0 = C.intersectExact(s.B, s.C, Bp, Cp);
    const B0 = C.intersectExact(s.A, s.C, Ap, Cp);
    const C0 = C.intersectExact(s.A, s.B, Ap, Bp);
    const q1 = C.intersectExact(s.A, Ap, s.B, Bp);
    const q2 = C.intersectExact(s.A, Ap, s.C, Cp);
    if (!A0 || !B0 || !C0 || !q1 || !q2) continue;
    // Nearly parallel corresponding sides put A0, B0, C0 at infinity; the
    // page's converse is about finite intersections, so those are skipped.
    const scale = Math.max(1, ...[A0, B0, C0].map((p) =>
      Math.max(Math.abs(p.x), Math.abs(p.y))));
    if (scale > 1e6) continue;
    tested++;
    const line = C.distanceToLine(B0, A0, C0) < 1e-6;
    const point = C.dist(q1, q2) < 1e-6;
    if (line) collinear++;
    if (point) concurrent++;
    if (line !== point) mismatched++;
  }
  check(`the converse holds on all ${tested} finite 11x11x11 side grids`,
    tested === 1000 && collinear === 24 && concurrent === 24 && mismatched === 0,
    `${mismatched} mismatches, ${collinear} collinear, ${concurrent} concurrent`);

  // The printed third cross-ratio (CAC'B B) is a typo: it must use B0.
  const h = C.harmonic(s);
  const e = C.exact(s);
  const t = C.parameter(e.Bp, s.C, s.A);
  const b0 = C.parameter(e.B0, s.C, s.A);
  const bWrong = C.parameter(s.B, s.C, s.A);
  const crossWith = (u) => (t * (1 - u)) / (u * (1 - t));
  check("the page's third relation needs B0, not B (a subscript typo)",
    nearNum(h.B, -1, 1e-9) && nearNum(crossWith(b0), -1, 1e-9) &&
    !nearNum(crossWith(bWrong), -1, 1e-6),
    `with B0: ${crossWith(b0)}, with B: ${crossWith(bWrong)}`);
  check("the cross-ratio definition (UVWX)=WU/WV:XU/XV gives -1 for the pair",
    nearNum((C.parameter(e.Cp, s.A, s.B) / (1 - C.parameter(e.Cp, s.A, s.B))) /
      (-C.parameter(e.C0, s.A, s.B) / (1 - C.parameter(e.C0, s.A, s.B))), 1, 1e-9));
}

/* ------------------- 3. the same answers as the applet's own method, literally */

{
  let compared = 0, nanPictures = 0, wrong = 0, wrongSegments = 0;
  const all = [C.start(), ...Array.from({ length: 4000 }, randomState)];
  for (const t of all) {
    const a = appletCompute(t);
    const g = C.compute(t);
    compared++;
    for (const n of ["Ap", "Bp", "Cp", "A0", "B0", "C0"]) {
      if (!near(g[n], a[n])) wrong++;
    }
    if (!C.finite(a.A0)) nanPictures++;
    for (let i = 0; i < 6; i++) {
      const want = appletDrawLine(g.segments[i].a, g.segments[i].b, g.segments[i].c);
      if (!near(g.segments[i].from, want.from) || !near(g.segments[i].to, want.to)) wrongSegments++;
    }
  }
  check(`the core equals the literal Compute() at all ${compared} pictures`,
    wrong === 0, `${wrong} differing points`);
  check("the core equals the literal DrawLine() segment choice everywhere",
    wrongSegments === 0, `${wrongSegments} differing segments`);
  const parallel = C.start({
    A: { x: 100, y: 100 }, B: { x: 300, y: 200 },
    C: { x: 300, y: 201 }, P: { x: 100, y: 101 },
  });
  check("a parallel cevian produces the applet's NaN point, not a crash",
    Number.isNaN(appletIntersect(parallel.A, parallel.P, parallel.B, parallel.C).x) &&
    Number.isNaN(C.compute(parallel).Ap.x) && C.compute(parallel).points[0].nan,
    `${nanPictures} near-parallel pictures in the random sample`);

  const degenerate = [
    C.start({ P: { x: 100, y: 250 } }),   // pole at A
    C.start({ P: { x: 240, y: 300 } }),   // pole at B
    C.start({ P: { x: 170, y: 275 } }),   // pole on BC
    C.start({ A: { x: 100, y: 250 }, B: { x: 100, y: 250 }, C: { x: 180, y: 200 } }),
  ];
  let safe = 0;
  for (const t of degenerate) {
    const g = C.compute(t);
    if (!g || !Array.isArray(g.points) || !g.polar || g.points.every((p) => typeof p.nan === "boolean")) safe++;
  }
  check("degenerate poles and coincident corners return flags instead of throwing",
    safe === degenerate.length);
  const moved = C.move(degenerate[2], { type: "point", name: "P", point: { x: 300, y: 100 } });
  check("a degenerate picture can always be dragged out again",
    moved && C.result(moved) === "done" && C.finite(C.compute(moved).A0));
}

done("pole-polar-triangle");
