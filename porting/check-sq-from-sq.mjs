#!/usr/bin/env node
"use strict";

/*
 * Logic test for sq-from-sq/sq-from-sq-core.js.
 *
 *   node porting/check-sq-from-sq.mjs
 *
 * Checked: the applet's init, FormSquares, GeoSDoub.Rotate and GetMidPoint,
 * transcribed a second time from the bytecode, against the core on every
 * triple O, A, P of a coarse grid (all coincident and collinear cases among
 * them) and 20000 random triples; every claim on the page (KMLN a square, the
 * congruent triangles, AR = CP at right angles, the four midline statements,
 * the three-rotation proof, Neuberg's theorem, the special case of the theorem
 * on directly similar figures, the link with Thebault's parallelogram); the
 * orientation the claim needs; the drag limit, against a brute-force search;
 * and the status line.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sq-from-sq/sq-from-sq-core.js", "SqFromSqCore");

const P = (x, y) => ({ x, y });
const add = (p, q) => P(p.x + q.x, p.y + q.y);
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const half = (p) => P(p.x / 2, p.y / 2);
const mid = (p, q) => half(add(p, q));
const len = (v) => Math.hypot(v.x, v.y);
const dist = (p, q) => len(sub(p, q));
const dot = (u, v) => u.x * v.x + u.y * v.y;
const cross = (u, v) => u.x * v.y - u.y * v.x;
const near = (p, q, tol = 1e-7) => dist(p, q) <= tol;
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;

/** Is WXYZ a square (possibly a single point)? */
function isSquare([W, X, Y, Z], tol = 1e-6) {
  const sides = [sub(X, W), sub(Y, X), sub(Z, Y), sub(W, Z)];
  const s = len(sides[0]);
  return sides.every((v) => close(len(v), s, tol)) &&
    sides.every((v, i) => close(dot(v, sides[(i + 1) % 4]), 0, tol * (s + 1)));
}

/* ------------------------------------------- the applet, transcribed again */

/* GeoSDoub.Rotate(DoubPoint P, DoubPoint Q, double angle, int s). */
function Rotate(p, q, angle, s) {
  const c = Math.cos(angle), n = Math.sin(angle);
  const x = p.x + c * (q.x - p.x) - s * n * (q.y - p.y);
  const y = p.y + s * n * (q.x - p.x) + c * (q.y - p.y);
  return P(x, y);
}

/* SqFromSqCanvas.init, for the canvas size. */
function appletInit(width, height) {
  const cx = width / 2.0, cy = height / 2.0;
  return { O: P(cx, cy), A: P(cx - 100.0, cy + 80.0), P: P(cx + 120.0, cy + 40.0) };
}

/* FormSquares, then the GetMidPoint calls of DrawSquares. */
function appletDraw(O, A, Pp) {
  const B = Rotate(A, O, 1.5707963267948966, -1);
  const Cc = Rotate(B, A, 1.5707963267948966, -1);
  const Q = Rotate(Pp, O, 1.5707963267948966, 1);
  const R = Rotate(Q, Pp, 1.5707963267948966, 1);
  const GetMidPoint = (a, b) => P((a.x + b.x) / 2.0, (a.y + b.y) / 2.0);
  return {
    O, A, B, C: Cc, P: Pp, Q, R,
    M: GetMidPoint(A, Cc), N: GetMidPoint(Pp, R), K: GetMidPoint(A, Pp), L: GetMidPoint(Cc, R),
  };
}

const NAMES = ["O", "A", "B", "C", "P", "Q", "R", "M", "N", "K", "L"];

/* ------------------------------------------------------------ the triples */

const triples = [];
{
  const grid = [];
  for (const x of [0, 80, 200, 201, 320, 400]) for (const y of [0, 65, 125, 126, 250]) grid.push(P(x, y));
  for (const O of grid) for (const A of grid) for (const Q of grid) triples.push([O, A, Q]);
}
const gridCount = triples.length;
{
  const r = rng(20261205);
  const pt = () => P(Math.floor(r() * 501) - 60, Math.floor(r() * 401) - 90);
  for (let i = 0; i < 20000; i++) triples.push([pt(), pt(), pt()]);
}
const pos = ([O, A, Q]) => ({ O, A, P: Q, explored: false });

/** Counts the failures of a property over all triples and reports once. */
function every(label, property) {
  let bad = null, n = 0;
  for (const t of triples) {
    const s = pos(t);
    if (!property(C.figure(s), s)) { n++; bad = bad || JSON.stringify(t); }
  }
  check(`${label} (${triples.length} triples)`, n === 0, `${n} fail, first ${bad}`);
}

/* ----------------------------------------------------------- 1. the start */

{
  const s = C.start(), a = appletInit(400, 250);
  equal("the applet's preferred canvas", [C.WIDTH, C.HEIGHT], [400, 250]);
  equal("start as in init()", [s.O, s.A, s.P], [a.O, a.A, a.P]);
  equal("starting numbers", [s.O, s.A, s.P], [P(200, 125), P(100, 205), P(320, 165)]);
  check("the whole starting figure is on the board", C.fits(s));
  check("a new picture is not explored", C.result(s) === null && s.explored === false);
  const f = C.figure(s);
  equal("derived corners at the start", [f.B, f.C, f.Q, f.R], [P(20, 105), P(120, 25), P(360, 45), P(240, 5)]);
}

/* ------------------------------------------- 2. core against the applet */

every("all eleven points agree with the applet's own method", (f, s) => {
  const a = appletDraw(s.O, s.A, s.P);
  return NAMES.every((k) => Number.isFinite(f[k].x) && Number.isFinite(f[k].y) && near(f[k], a[k], 1e-9));
});

/* ------------------------------------------------ 3. the page's claims */

every("OABC and OPQR are squares", (f) => isSquare([f.O, f.A, f.B, f.C]) && isSquare([f.O, f.P, f.Q, f.R]));
every("M and N are the centres of the squares", (f) =>
  near(f.M, mid(f.O, f.B)) && near(f.N, mid(f.O, f.Q)));
every("the letters of the two squares run round opposite ways", (f) =>
  cross(sub(f.A, f.O), sub(f.C, f.O)) * cross(sub(f.P, f.O), sub(f.R, f.O)) <= 0);
every("KMLN is a square (Finsler-Hadwiger)", (f) => isSquare([f.K, f.M, f.L, f.N]));

/* One quarter turn about O takes A to C and R to P: triangles AOR, COP. */
every("a quarter turn about O takes triangle AOR to triangle COP", (f) =>
  near(C.quarter(f.O, f.A, 1), f.C) && near(C.quarter(f.O, f.R, 1), f.P) &&
  close(dist(f.O, f.R), dist(f.O, f.P)) && close(dist(f.O, f.A), dist(f.O, f.C)));
every("AR = CP and AR is perpendicular to CP", (f) =>
  close(dist(f.A, f.R), dist(f.C, f.P)) && close(dot(sub(f.R, f.A), sub(f.P, f.C)), 0));
every("KN is parallel and equal to half AR (triangle APR)", (f) => near(sub(f.N, f.K), half(sub(f.R, f.A))));
every("KM is parallel and equal to half CP (triangle ACP)", (f) => near(sub(f.M, f.K), half(sub(f.C, f.P))));
every("KM = KN, at right angles", (f) =>
  close(dist(f.K, f.M), dist(f.K, f.N)) && close(dot(sub(f.M, f.K), sub(f.N, f.K)), 0));
every("LM = LN, at right angles, from triangles CPR and ACR", (f) =>
  near(sub(f.N, f.L), half(sub(f.P, f.C))) && near(sub(f.M, f.L), half(sub(f.A, f.R))) &&
  close(dist(f.L, f.M), dist(f.L, f.N)) && close(dot(sub(f.M, f.L), sub(f.N, f.L)), 0));
every("KMLN is the midpoint parallelogram of the quadrilateral ACRP", (f) => {
  const q = [f.A, f.C, f.R, f.P];
  const m = q.map((p, i) => mid(p, q[(i + 1) % 4]));
  return near(m[0], f.M) && near(m[1], f.L) && near(m[2], f.N) && near(m[3], f.K);
});

/* The second proof: three rotations. -1 is the direction that sends A to O. */
every("the quarter turn about M takes A to O, about N takes O to P; the half turn about K takes P to A", (f) => {
  const halfTurn = (c, p) => sub(add(c, c), p);
  return near(C.quarter(f.M, f.A, -1), f.O) && near(C.quarter(f.N, f.O, -1), f.P) &&
    near(halfTurn(f.K, f.P), f.A);
});
every("the three rotations compose to the identity", (f) => {
  const go = (z) => {
    const w = C.quarter(f.N, C.quarter(f.M, z, -1), -1);
    return sub(add(f.K, f.K), w);
  };
  return [P(0, 0), P(1, 0), P(0, 1), P(317, -41), f.A, f.M].every((z) => near(go(z), z));
});
every("K is the midpoint of MM', where M' is M turned about N, so MKN is a right isosceles triangle", (f) => {
  const M2 = C.quarter(f.N, f.M, -1);
  return near(mid(f.M, M2), f.K);
});

/* Remark 1, Neuberg: a square on MN has its centre at K (and the other at L). */
every("K and L are the centres of the two squares that can be built on MN", (f) => {
  const centres = [1, -1].map((s) => mid(f.M, C.quarter(f.N, f.M, s)));
  return (near(centres[0], f.K) && near(centres[1], f.L)) || (near(centres[0], f.L) && near(centres[1], f.K));
});

/* Remark 2: midpoints of corresponding corners of OABC and QPOR. */
every("N, K, M, L are the midpoints of corresponding corners of the directly similar squares OABC and QPOR", (f) => {
  const one = [f.O, f.A, f.B, f.C], two = [f.Q, f.P, f.O, f.R];
  const turn = (q) => cross(sub(q[1], q[0]), sub(q[3], q[0]));
  const mids = one.map((p, i) => mid(p, two[i]));
  return turn(one) * turn(two) >= 0 &&
    [f.N, f.K, f.M, f.L].every((p, i) => near(mids[i], p));
});

/* Remark 3, Thebault: squares on the sides of a parallelogram O, U, U+V-O, V,
   with U = N and V = M turned a quarter back about O. */
every("KMLN is a shifted copy of Thebault's square on a matching parallelogram", (f) => {
  const U = f.N, V = C.quarter(f.O, f.M, -1);
  const W = sub(add(U, V), f.O);
  const walk = [f.O, U, W, V];
  const centre = mid(f.O, W);
  const centres = walk.map((p, i) => {
    const q = walk[(i + 1) % 4];
    return mid(p, C.quarter(q, p, 1));
  });
  const other = walk.map((p, i) => mid(p, C.quarter(walk[(i + 1) % 4], p, -1)));
  const square = [f.K, f.M, f.L, f.N];
  const home = half(add(f.M, f.N));
  const matches = (cs) => cs.every((c) => square.some((q) => near(sub(c, centre), sub(q, home))));
  return matches(centres) || matches(other);
});

/* What the page does not say: squares lettered the same way round fail. */
{
  let squares = 0, tried = 0;
  for (let i = gridCount; i < gridCount + 2000; i++) {
    const [O, A, Q0] = triples[i];
    const f = C.figure(pos(triples[i]));
    const Q = C.quarter(Q0, O, -1), R = C.quarter(Q, Q0, -1);
    const quad = [mid(A, Q0), f.M, mid(f.C, R), mid(Q0, R)];
    tried++;
    if (isSquare(quad)) squares++;
  }
  check("with both squares lettered the same way round, AP and CR do not give a square", squares < tried / 100,
    `${squares} of ${tried}`);
}

/* ------------------------------------------------------- 4. measurements */

every("the measurements are finite and honest", (f, s) => {
  const m = C.measure(s);
  const ok = [m.KM, m.KN, m.ML, m.LN, m.area, m.AR, m.CP].every(Number.isFinite);
  return ok && close(m.KM, m.KN) && close(m.ML, m.KM) && close(m.LN, m.KM) &&
    close(m.AR, 2 * m.KM) && close(m.CP, 2 * m.KM) &&
    (m.KM === 0 ? m.angle === null : close(m.angle, 90, 1e-6));
});
every("KMLN shrinks to a point exactly when P is on C", (f, s) =>
  (C.measure(s).KM === 0) === (f.P.x === f.C.x && f.P.y === f.C.y));
every("the status line never holds NaN, undefined or null", (f, s) =>
  !/NaN|undefined|null|Infinity/.test(C.describe(s)));

{
  const base = C.start();
  const say = (o) => C.describe(Object.assign({}, base, o));
  check("status: the ordinary square", /Each side of KMLN is .* angle MKN is 90\.0°: KMLN is a square\./.test(say({})));
  check("status: A on O", /square OABC has shrunk/.test(say({ A: base.O })));
  check("status: P on O", /square OPQR has shrunk/.test(say({ P: base.O })));
  check("status: both on O", /both squares have shrunk/.test(say({ A: base.O, P: base.O })));
  const f = C.figure(base);
  check("status: P on C", /K, M, L and N meet in one point/.test(say({ P: f.C })));
  const off = say({ P: P(f.C.x + 1, f.C.y) });
  check("status: one step off C is still reported as a small square", /Each side of KMLN is 0\.5,/.test(off), off);
}

/* ------------------------------------------------------------ 5. dragging */

{
  const r = rng(7);
  let s = C.start(), bad = 0, moved = 0, worse = 0;
  for (let i = 0; i < 6000; i++) {
    const name = C.FREE[Math.floor(r() * 3)];
    const target = P(r() * 900 - 260, r() * 800 - 290);
    const next = C.move(s, { type: "drag", name, x: target.x, y: target.y });
    const ints = C.CORNERS.every((k) => {
      const q = C.figure(next)[k];
      return Number.isInteger(q.x) && Number.isInteger(q.y);
    });
    const others = C.FREE.filter((k) => k !== name).every((k) => near(next[k], s[k], 0));
    if (!C.fits(next) || !ints || !others || !next.explored) bad++;
    if (!near(next[name], s[name], 0)) moved++;
    if (dist(next[name], target) > dist(s[name], target) + 0.75) worse++;
    s = next;
  }
  check("6000 wild drags: whole numbers, everything on the board, only the dragged point moves", bad === 0, `${bad}`);
  check("wild drags do move the points", moved > 2000, `${moved}`);
  check("a drag never takes a point further from the pointer", worse === 0, `${worse}`);
}

{
  /* The limit against brute force: no allowed whole-number place is more than
     a rounding step nearer to the pointer than the one chosen. */
  const r = rng(99);
  let s = C.start(), worst = 0;
  for (let i = 0; i < 45; i++) {
    const name = C.FREE[i % 3];
    const target = P(Math.round(r() * 900 - 260), Math.round(r() * 800 - 290));
    let best = Infinity;
    for (let x = C.BOUNDS.minX; x <= C.BOUNDS.maxX; x++) {
      for (let y = C.BOUNDS.minY; y <= C.BOUNDS.maxY; y++) {
        const t = Object.assign({}, s, { [name]: P(x, y) });
        const d = Math.hypot(x - target.x, y - target.y);
        if (d < best && C.fits(t)) best = d;
      }
    }
    const got = C.nearest(s, name, target);
    worst = Math.max(worst, dist(got, target) - best);
    s = C.move(s, { type: "drag", name, x: target.x, y: target.y });
  }
  check("the drag limit is the nearest allowed place, to within rounding", worst <= 1, `${worst}`);
}

{
  const s = C.start();
  const n = C.move(s, { type: "drag", name: "A", x: 101.4, y: 204.6 });
  equal("a drag inside the board goes where it was sent, in whole numbers", n.A, P(101, 205));
  check("a drag explores the picture", C.result(n) === "done");
  check("the old position is not changed", s.explored === false && s.A.x === 100);
  check("B cannot be dragged", C.move(s, { type: "drag", name: "B", x: 0, y: 0 }) === null);
  check("a drag to nowhere is refused", C.move(s, { type: "drag", name: "A", x: NaN, y: 0 }) === null);
  check("an unknown move is refused", C.move(s, { type: "jump" }) === null && C.move(s, null) === null);
  equal("Reset goes back to the start", C.move(n, { type: "reset" }), s);
  const on = C.move(s, { type: "drag", name: "A", x: s.O.x, y: s.O.y });
  equal("A can be put on O", on.A, s.O);
  const f = C.figure(s);
  const onC = C.move(s, { type: "drag", name: "P", x: f.C.x, y: f.C.y });
  equal("P can be put on C", onC.P, f.C);
}

done("sq-from-sq");
