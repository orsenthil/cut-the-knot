#!/usr/bin/env node
"use strict";

/*
 * Logic test for straight-edge-polar/straight-edge-polar-core.js.
 *
 *   node porting/check-straight-edge-polar.mjs
 *
 * Every claim of the applet's page is tried on thousands of generated
 * positions (seeded, so a failure repeats): MN is the polar of P, it does not
 * change when A or B move, the quadrilateral's diagonals are cut harmonically,
 * the diagonal triangle PMN is self-polar, OS . OP = r^2, and the tangent
 * points. The core is also compared with a second transcription of the
 * applet's method, written with homogeneous coordinates and a quadratic.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("straight-edge-polar/straight-edge-polar-core.js", "StraightEdgePolarCore");

let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const lineThrough = (p, q) => [p.y - q.y, q.x - p.x, p.x * q.y - q.x * p.y]; // a x + b y + c = 0
const side = (l, p) => l[0] * p.x + l[1] * p.y + l[2];
const norm = (l) => Math.hypot(l[0], l[1]);

/* a random position the applet could be in: O, r, two angles, a point P */
function randomState() {
  const s = C.start();
  const r = 15 + rnd() * 90;
  const o = { x: r + 5 + rnd() * (390 - 2 * r - 5), y: r + 5 + rnd() * (240 - 2 * r - 5) };
  return Object.assign({}, s, {
    O: o, r: r, a: rnd() * 2 * Math.PI, b: rnd() * 2 * Math.PI,
    P: { x: 12 + rnd() * 376, y: 12 + rnd() * 226 },
  });
}
const goodGap = (c, r) => dist(c.A, c.C) > 1 && dist(c.B, c.D) > 1 && dist(c.P, c.O) > 2 &&
  Math.abs(dist(c.P, c.O) - r) > 2 && dist(c.A, c.B) > 1;

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  const c = C.construct(s);
  check("the start position can be drawn", c !== null);
  // applet: w=400, h=250, r=50, O=(150, 166.67), P=(300, 144.0)
  check("start: O", near(s.O.x, 150) && near(s.O.y, 500 / 3));
  check("start: P", near(s.P.x, 300) && near(s.P.y, 500 / 3 - 50 / 2.2));
  check("start: A and B are on the circle", near(dist(c.A, c.O), 50) && near(dist(c.B, c.O), 50));
  check("start: P is outside the circle", c.outside === true);
  const m = C.move(s, "P", { x: 9999, y: -9999 });
  check("P is held inside the board", m.P.x === 388 && m.P.y === 12);
  check("a move records that the picture was explored", m.explored === true && s.explored === false);
  check("an unknown handle is refused", C.move(s, "Z", { x: 1, y: 1 }) === null);
}

/* ------------------------------ 2. the claims of the page, on many positions */

let tried = 0;
const bad = { polar: 0, perp: 0, inverse: 0, free: 0, harmonic: 0, selfpolar: 0, tangent: 0, onLine: 0, conj: 0 };

for (let n = 0; n < 4000; n++) {
  const s = randomState();
  const c = C.construct(s);
  if (!c || !c.S || !goodGap(c, s.r)) continue;
  if (dist(c.M, c.N) < 1e-3) continue;
  tried++;
  const mn = lineThrough(c.M, c.N);

  // C and D really are the second points of the secants, on the circle and on the line through P.
  if (!near(dist(c.C, s.O), s.r, 1e-6) || !near(dist(c.D, s.O), s.r, 1e-6)) bad.onLine++;
  if (Math.abs(side(lineThrough(c.P, c.A), c.C)) / norm(lineThrough(c.P, c.A)) > 1e-6) bad.onLine++;

  // "MN is the polar of P": perpendicular to OP, and S is the inverse of P.
  const d = { x: c.P.x - s.O.x, y: c.P.y - s.O.y }, e = { x: c.N.x - c.M.x, y: c.N.y - c.M.y };
  if (Math.abs(d.x * e.x + d.y * e.y) / (Math.hypot(d.x, d.y) * Math.hypot(e.x, e.y)) > 1e-7) bad.perp++;
  if (!near(dist(s.O, c.P) * dist(s.O, c.S), s.r * s.r, 1e-6)) bad.inverse++;
  // the polar of P by the definition: points X with (X-O).(P-O) = r^2
  const pol = (X) => (X.x - s.O.x) * (c.P.x - s.O.x) + (X.y - s.O.y) * (c.P.y - s.O.y) - s.r * s.r;
  if (Math.abs(pol(c.M)) > 1e-6 * s.r * s.r * 100 || Math.abs(pol(c.N)) > 1e-6 * s.r * s.r * 100) bad.polar++;

  // "moving either A or B does not affect the line MN"
  const s2 = Object.assign({}, s, { a: rnd() * 6.28, b: rnd() * 6.28 });
  const c2 = C.construct(s2);
  if (c2 && c2.S && goodGap(c2, s.r) && dist(c2.M, c2.N) > 1e-3) {
    const dd = Math.abs(side(mn, c2.M)) / norm(mn) + Math.abs(side(mn, c2.N)) / norm(mn);
    if (dd > 1e-5 * (1 + dist(c.M, c.N))) bad.free++;
  }

  // "P is the intersection of the diagonals AC and BD", and MN cuts them harmonically.
  const PP = C.meet(c.A, c.C, c.B, c.D);
  if (!PP || dist(PP, c.P) > 1e-6) bad.onLine++;
  for (const [u, v] of [[c.A, c.C], [c.B, c.D]]) {
    const X = C.meet(u, v, c.M, c.N);
    if (!X) continue;
    // cross ratio (u, v; P, X) along the line = -1
    const t = (z) => (z.x - u.x) * (v.x - u.x) + (z.y - u.y) * (v.y - u.y);
    const tp = t(c.P), tx = t(X), tu = 0, tv = t(v);
    const cr = ((tp - tu) * (tx - tv)) / ((tp - tv) * (tx - tu));
    if (Math.abs(cr + 1) > 1e-5 * Math.max(1, Math.abs(cr))) bad.harmonic++;
  }

  // P, M, N is a self-polar triangle: the polar of M passes through N and P (La Hire).
  const polOf = (Z) => (X) => (X.x - s.O.x) * (Z.x - s.O.x) + (X.y - s.O.y) * (Z.y - s.O.y) - s.r * s.r;
  const scale = s.r * s.r * Math.max(1, dist(c.M, s.O), dist(c.N, s.O)) * 1e-6 * 100;
  if (Math.abs(polOf(c.M)(c.N)) > scale || Math.abs(polOf(c.M)(c.P)) > scale ||
      Math.abs(polOf(c.N)(c.P)) > scale) bad.selfpolar++;

  // "S is the conjugate of P with respect to R, Q": (Q, T; P, S) = -1 along OP.
  if (c.Q && c.T) {
    const u = c.Q, v = c.T;
    const t = (z) => (z.x - u.x) * (v.x - u.x) + (z.y - u.y) * (v.y - u.y);
    const cr = ((t(c.P) - 0) * (t(c.S) - t(v))) / ((t(c.P) - t(v)) * (t(c.S) - 0));
    if (Math.abs(cr + 1) > 1e-5 * Math.max(1, Math.abs(cr))) bad.conj++;
  }

  // outside P: K, L (MN meets the circle) are the tangent points, so PK is perpendicular to OK.
  if (c.outside && c.K && c.L) {
    for (const X of [c.K, c.L]) {
      const dot = (X.x - s.O.x) * (c.P.x - X.x) + (X.y - s.O.y) * (c.P.y - X.y);
      if (Math.abs(dot) > 1e-5 * s.r * dist(c.P, X)) bad.tangent++;
    }
  } else if (c.outside) bad.tangent++;
  else if (c.K !== null) bad.tangent++;
}
check("enough positions were tried (" + tried + ")", tried > 2000);
equal("C and D are the second points of the secants through P", bad.onLine, 0);
equal("MN is perpendicular to OP, on every position", bad.perp, 0);
equal("S, where MN meets OP, is the inverse of P: OP . OS = r^2", bad.inverse, 0);
equal("M and N lie on the polar of P (the defining equation)", bad.polar, 0);
equal("moving A and B leaves the line MN where it is", bad.free, 0);
equal("MN cuts AC and BD harmonically (conjugate to P)", bad.harmonic, 0);
equal("PMN is self-polar: each side is the polar of the opposite corner", bad.selfpolar, 0);
equal("S is the conjugate of P with respect to the ends of the diameter", bad.conj, 0);
equal("for P outside, MN meets the circle in the two tangent points", bad.tangent, 0);

/* ----- the page's claim fails at the centre: P = O has no polar ----- */
{
  const s = Object.assign(C.start(), { P: { x: 150, y: 500 / 3 } });
  s.P = s.O;
  const c = C.construct(s);
  // two diameters through the centre make a rectangle ABCD: AD and BC are parallel
  check("P = O: no polar (M or N at infinity, or no S)", c === null || c.S === null);
  check("P = O is described in words", /centre|infinity/.test(C.describe(s)));
}

/* ----------------------------- 3. the same answers as the applet's own method */

// A second transcription of Draw(): lines as homogeneous triples, intersections
// by cross products, circle hits by the quadratic in the line's parameter.
function theirs(s) {
  const A = { x: s.O.x + s.r * Math.cos(s.a), y: s.O.y + s.r * Math.sin(s.a) };
  const B = { x: s.O.x + s.r * Math.cos(s.b), y: s.O.y + s.r * Math.sin(s.b) };
  const hom = (p) => [p.x, p.y, 1];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const inter = (p, q, r, t) => {
    const x = cross(cross(hom(p), hom(q)), cross(hom(r), hom(t)));
    return Math.abs(x[2]) < 1e-12 ? null : { x: x[0] / x[2], y: x[1] / x[2] };
  };
  const hits = (p, q) => {
    const dx = q.x - p.x, dy = q.y - p.y, fx = p.x - s.O.x, fy = p.y - s.O.y;
    const a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - s.r * s.r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    return [(-b - sq) / (2 * a), (-b + sq) / (2 * a)].map((t) => ({ x: p.x + t * dx, y: p.y + t * dy }));
  };
  const oth = (arr, known) => (dist(arr[0], known) < 0.5 ? arr[1] : arr[0]);
  const ha = hits(s.P, A), hb = hits(s.P, B);
  if (!ha || !hb) return null;
  const Cc = oth(ha, A), D = oth(hb, B);
  const M = inter(A, D, B, Cc), N = inter(A, B, Cc, D);
  if (!M || !N) return null;
  return { C: Cc, D, M, N, S: inter(M, N, s.P, s.O) };
}

{
  let compared = 0, mism = 0, nulls = 0;
  for (let n = 0; n < 3000; n++) {
    const s = randomState();
    const mine = C.construct(s), their = theirs(s);
    if (!mine !== !their) { nulls++; continue; }
    if (!mine) continue;
    if (dist(mine.A, mine.C) < 1 || dist(mine.B, mine.D) < 1 || dist(mine.A, mine.B) < 1) continue; // a tangent secant: M and N collapse onto A
    compared++;
    const ok = ["C", "D", "M", "N"].every((k) => dist(mine[k], their[k]) < 1e-5 * (1 + dist(mine[k], mine.O))) &&
      ((!mine.S && !their.S) || (mine.S && their.S && dist(mine.S, their.S) < 1e-5 * (1 + dist(mine.S, mine.O))));
    if (!ok) { mism++; if (process.env.DBG) console.error(JSON.stringify([s, mine, their])); }
  }
  check("the second transcription draws the same C, D, M, N, S (" + compared + " positions)", compared > 1500 && mism === 0, "mismatches " + mism);
  check("both agree on which positions cannot be drawn", nulls <= 5, "disagreements " + nulls);
}

/* ------------------------------------------------ 4. the handles and the board */

{
  // dragging A stays on the circle; dragging O or R keeps the circle in the board
  let ok = true;
  const s0 = C.start();
  for (let n = 0; n < 500; n++) {
    const p = { x: rnd() * 600 - 100, y: rnd() * 400 - 70 };
    for (const name of ["O", "R", "A", "B", "P"]) {
      const s = C.move(s0, name, p);
      const A = C.pointA(s), B = C.pointB(s), R = C.radiusPoint(s);
      if (!near(dist(A, s.O), s.r, 1e-9) || !near(dist(B, s.O), s.r, 1e-9) || !near(dist(R, s.O), s.r, 1e-9)) ok = false;
      if (s.O.x - s.r < 0 || s.O.x + s.r > 400 || s.O.y - s.r < 0 || s.O.y + s.r > 250) ok = false;
      if (s.r < C.MIN_R - 1e-9) ok = false;
    }
  }
  check("every handle keeps A, B, R on the circle and the circle in the board", ok);
  const big = C.move(s0, "R", { x: 150 - 5000, y: 500 / 3 });
  check("the radius stops where the circle meets the board", big.r <= C.maxRadius(s0.O) + 1e-9 && big.r > 70);
  const small = C.move(s0, "R", { x: 150 - 1, y: 500 / 3 });
  check("the radius cannot shrink below the minimum", near(small.r, C.MIN_R));
  const moved = C.move(s0, "O", { x: 250, y: 120 });
  check("moving O carries A and B round with the circle", near(dist(C.pointA(moved), moved.O), s0.r) && moved.a === s0.a);
}

/* -------------------------------------- 5. the drawn segments cover their points */

{
  const c = C.construct(C.start());
  const sp = C.span(c.A, c.C, c.P);
  const along = (z) => (z.x - sp[0].x) * (sp[1].x - sp[0].x) + (z.y - sp[0].y) * (sp[1].y - sp[0].y);
  const len = along(sp[1]);
  check("span covers A, C and P", [c.A, c.C, c.P].every((z) => along(z) >= -1e-9 && along(z) <= len + 1e-9));
  check("the start position is described", /polar of P/.test(C.describe(C.start())));
}

done("straight-edge-polar");
