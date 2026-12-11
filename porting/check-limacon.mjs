#!/usr/bin/env node
"use strict";

/*
 * Logic test for limacon/limacon-core.js.
 *
 *   node porting/check-limacon.mjs
 *
 * There is no page to check against. porting/manifest.json has no cut-the-knot
 * address for Limacon, and the site's list of applet addresses
 * (porting/ctk-urls.json) has no entry under the name, so the applet's own
 * code is the only source of claims:
 *
 *   1. the opening position is LimaconCanvas.Reset();
 *   2. the four circumcircles of the four triangles meet at one point M
 *      (Miquel), their centres lie on a circle through M (Johnson);
 *   3. the drawn curve is a cardioid: |K1| = |K2|, K0 is minus the Johnson
 *      centre, its cusp is M and it touches all four circles.
 *
 * Section 4 is a second, literal transcription of the applet's own complex
 * arithmetic (DoubComplex, DoubLine.ComputeReflection, Coef, Products,
 * FinallyDraw) straight from the bytecode. The two implementations share no
 * code, and their answers are compared on every configuration: the three
 * coefficients, and all 101 points of FinallyDraw's drawn curve.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("limacon/limacon-core.js", "LimaconCore");

const P = (x, y) => ({ x: x, y: y });
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const samePoint = (a, b, tol = 1e-6) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);

/* ------------------------------------------- 1. the opening position */

/* LimaconCanvas.Reset(), transcribed with Java's int arithmetic. Its first
 * branch scales two dots' y by the canvas WIDTH; with width 400 and height 250
 * that puts the dots at y = 390, below the canvas. */
const APPLET_POINTS = [
  [80, 10], [50, -10],
  [90, 10], [10, -10],
  [10, 25], [-10, 70],
  [10, 50], [-10, 40],
];
const jdiv = (a, b) => Math.trunc(a / b);
function javaReset(width, height) {
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const a = APPLET_POINTS[2 * i], b = APPLET_POINTS[2 * i + 1];
    if (i < 2) {
      pts.push(P(jdiv(width * a[0], 100), a[1] > 0 ? a[1] : width + a[1]));
      pts.push(P(jdiv(width * b[0], 100), b[1] > 0 ? b[1] : width + b[1]));
    } else {
      pts.push(P(a[0] > 0 ? a[0] : width + a[0], jdiv(a[1] * height, 100)));
      pts.push(P(b[0] > 0 ? b[0] : width + b[0], jdiv(b[1] * height, 100)));
    }
  }
  return pts;
}

{
  const s = C.start();
  const j = javaReset(C.VIEW.width, C.VIEW.height);
  check("the picture opens with eight dots", s.points.length === 8);
  check("a fresh picture is not explored yet", s.explored === false);
  check("the four lines pair the dots in order", C.lines(s).length === 4 &&
    C.lines(s).every((l, i) => l[0] === s.points[2 * i] && l[1] === s.points[2 * i + 1]));
  const other = [0, 2, 4, 5, 6, 7];
  check("six dots open exactly where Reset() puts them",
    other.every((i) => samePoint(s.points[i], j[i], 0)));
  check("the two slipped dots use the canvas height, not its width",
    s.points[1].y === 240 && s.points[3].y === 240 && j[1].y === 390 && j[3].y === 390 &&
    s.points[1].x === j[1].x && s.points[3].x === j[3].x);
  check("every dot opens on the canvas, where it can be grabbed",
    s.points.every((p) => p.x > 0 && p.x < C.VIEW.width && p.y >= 0 && p.y < C.VIEW.height));
  check("Reset() keeps the explored flag", C.reset(s).explored === false &&
    C.reset({ points: s.points, explored: true }).explored === true);
}

/* ----------------------------------------------- 2. moving the dots */

{
  const s = C.start();
  const moved = C.movePoint(s, 0, P(-40, 900));
  check("a dragged dot is clamped to the canvas",
    moved.points[0].x === 2 && moved.points[0].y === C.VIEW.height - 2);
  check("only the dragged dot moves",
    moved.points.slice(1).every((p, i) => samePoint(p, s.points[i + 1], 0)));
  check("dragging marks the picture explored", moved.explored === true && s.explored === false);
  check("an unknown dot is refused", C.movePoint(s, 8, P(10, 10)) === s);
  check("a missing point is refused", C.movePoint(s, 0, null) === s);
  check("the original position is not changed", s.points[0].x === 320 && s.points[0].y === 10);
}

/* --------------------- 4. the applet's own arithmetic, transcribed again */

/* DoubComplex: a complex number as the applet stores it, with its methods. */
class JC {
  constructor(x, y) { this.x = x; this.y = y; }
  static fromPoint(p) { return new JC(p.x, p.y); }
  conj() { return new JC(this.x, -this.y); }
  absSq() { return this.x * this.x + this.y * this.y; }
  prod(o) { return new JC(this.x * o.x - this.y * o.y, this.x * o.y + this.y * o.x); }
  diff(o) { return new JC(this.x - o.x, this.y - o.y); }
  sum(o) { return new JC(this.x + o.x, this.y + o.y); }
  times(d) { return new JC(d * this.x, d * this.y); }
  div(o) {
    if (o.absSq() < 0.001) return new JC(Infinity, Infinity); // s_Eps
    const d = o.absSq();
    return new JC((this.x * o.x + this.y * o.y) / d, (this.y * o.x - this.x * o.y) / d);
  }
  pow(e) {
    if (e === 0) return new JC(1, 0);
    let r = this;
    for (let i = 1; i < e; i++) r = r.prod(this);
    return r;
  }
  static primary(n, k) {
    const a = (2 * Math.PI * k) / n;
    return new JC(Math.cos(a), Math.sin(a));
  }
}

/* DoubLine.ComputeReflection, literally. */
function javaReflection(a, b) {
  if (Math.abs(a.x - b.x) >= 1) {
    const v = P(b.x - a.x, b.y - a.y);
    const t = -((a.x * v.x + a.y * v.y) / (v.x * v.x + v.y * v.y));
    return P(2 * (a.x + t * v.x), 2 * (a.y + t * v.y));
  }
  return P(2 * a.x, 0);
}
/* LimaconCanvas.Products, literally: prod_{j != i} (w_i - w_j). */
function javaProducts(w, i) {
  let r = new JC(1, 0);
  for (let j = 0; j < w.length; j++) if (j !== i) r = r.prod(w[i].diff(w[j]));
  return r;
}
/* LimaconCanvas.Coef, literally. */
function javaCoef(v1, v2, v3, k) {
  const n = v1.length;
  let sum = new JC(0, 0);
  for (let i = 0; i < n; i++) sum = sum.sum(v1[i].prod(v2[i].pow(n - k)).div(v3[i]));
  return sum;
}
/* LimaconCanvas.DoDrawLimacon: the three coefficients from four lines. */
function javaCoefficients(lines) {
  const v3 = [], v4 = [];
  for (const [a, b] of lines) {
    const z = JC.fromPoint(javaReflection(a, b));
    v3.push(z);
    v4.push(z.conj().div(z));
  }
  const v6 = v4.map((_, i) => javaProducts(v4, i));
  return [1, 2, 3].map((k) => javaCoef(v3, v4, v6, k));
}
/* LimaconCanvas.FinallyDraw, literally: z = K0 - 2 K1 t + K2 t^2. */
function javaCurvePoint(K, i) {
  const t = JC.primary(100, i);
  let p = K[2];
  p = p.prod(t).diff(K[1].times(2));
  return p.prod(t).sum(K[0]);
}
/* How well the w_i are separated: the smallest |P'(w_i)|. The applet's own
 * arithmetic loses all its digits as this approaches zero (parallel lines). */
function separation(lines) {
  const w = lines.map(([a, b]) => {
    const z = JC.fromPoint(javaReflection(a, b));
    return z.conj().div(z);
  });
  let smallest = Infinity;
  w.forEach((_, i) => { smallest = Math.min(smallest, Math.sqrt(javaProducts(w, i).absSq())); });
  return smallest;
}

/* --------------------------------- 3. what the picture claims, tested */

const rand = rng(20261211);
function randomState() {
  const points = [];
  for (let i = 0; i < 8; i++) points.push(P(5 + rand() * 390, 5 + rand() * 240));
  return { points: points, explored: true };
}

/* The closest the curve gets to o, refined past the sampling error. */
function minDistanceToCurve(card, o) {
  const at = (th) => {
    const z = C.cardioidPoint(card, P(Math.cos(th), Math.sin(th)));
    return Math.hypot(z.x - o.x, z.y - o.y);
  };
  const N = 360;
  let best = Infinity, bestTh = 0;
  for (let i = 0; i < N; i++) {
    const th = (2 * Math.PI * i) / N;
    const d = at(th);
    if (d < best) { best = d; bestTh = th; }
  }
  let lo = bestTh - (2 * Math.PI) / N, hi = bestTh + (2 * Math.PI) / N;
  for (let k = 0; k < 80; k++) {
    const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618;
    if (at(m1) < at(m2)) hi = m2; else lo = m1;
  }
  return at((lo + hi) / 2);
}

let live = 0;
let maxMiquelGap = 0, maxJohnsonGap = 0, maxMOnJohnson = 0;
let maxModGap = 0, maxK0Gap = 0, maxCuspGap = 0, maxTouchGap = 0;
for (let trial = 0; trial < 600; trial++) {
  const s = randomState();
  /* The applet's one-unit vertical shortcut is kept in the core; keep the
   * random cases away from it so the claims are about the maths. Also keep
   * away from nearly parallel lines, where the applet's own arithmetic
   * loses its digits. */
  const ls = C.lines(s);
  if (ls.some((l) => Math.abs(l[0].x - l[1].x) < 2) || separation(ls) < 0.2) continue;
  const g = C.geometry(s);
  if (g.circles.length < 4 || !g.johnson || !g.miquel || !g.cardioid) continue;
  if (g.circles.some((c) => !Number.isFinite(c.r) || c.r > 5000) || g.johnson.r > 5000) continue;
  live++;

  /* Miquel: every circle passes through M. */
  for (const c of g.circles) {
    maxMiquelGap = Math.max(maxMiquelGap,
      Math.abs(Math.hypot(g.miquel.x - c.c.x, g.miquel.y - c.c.y) - c.r));
  }
  /* Johnson: the four centres lie on one circle, and M is on it too. */
  for (const c of g.circles) {
    maxJohnsonGap = Math.max(maxJohnsonGap,
      Math.abs(Math.hypot(c.c.x - g.johnson.c.x, c.c.y - g.johnson.c.y) - g.johnson.r));
  }
  maxMOnJohnson = Math.max(maxMOnJohnson,
    Math.abs(Math.hypot(g.miquel.x - g.johnson.c.x, g.miquel.y - g.johnson.c.y) - g.johnson.r));

  /* The curve: a cardioid whose cusp is M, touching every circle. */
  const K = g.coefficients;
  maxModGap = Math.max(maxModGap, Math.abs(Math.hypot(K[1].x, K[1].y) - g.johnson.r),
    Math.abs(Math.hypot(K[2].x, K[2].y) - g.johnson.r));
  maxK0Gap = Math.max(maxK0Gap, Math.hypot(K[0].x - g.johnson.c.x, K[0].y - g.johnson.c.y));
  maxCuspGap = Math.max(maxCuspGap,
    Math.hypot(g.cardioid.cusp.x - g.miquel.x, g.cardioid.cusp.y - g.miquel.y));
  for (const c of g.circles) {
    maxTouchGap = Math.max(maxTouchGap, Math.abs(minDistanceToCurve(g.cardioid, c.c) - c.r));
  }
}
check("enough configurations survived to mean something", live >= 200, `${live} of 600`);
check("the four triangle circles meet at one point M", maxMiquelGap < 1e-6,
  `worst gap ${maxMiquelGap}`);
check("the four centres lie on Johnson's circle", maxJohnsonGap < 1e-6,
  `worst gap ${maxJohnsonGap}`);
check("Johnson's circle also passes through M", maxMOnJohnson < 1e-6,
  `worst gap ${maxMOnJohnson}`);
check("the curve is a cardioid: |K1| = |K2| = the Johnson radius", maxModGap < 1e-6,
  `worst gap ${maxModGap}`);
check("K0 is the Johnson centre", maxK0Gap < 1e-6, `worst gap ${maxK0Gap}`);
check("the cardioid's cusp is exactly M", maxCuspGap < 1e-6, `worst gap ${maxCuspGap}`);
check("the cardioid touches all four circles", maxTouchGap < 1e-6, `worst gap ${maxTouchGap}`);

/* --------------------- 4b. the port against the applet's transcription */

{
  let compared = 0;
  let maxCoefGap = 0, maxDrawGap = 0, maxAppletCusp = 0;
  for (let trial = 0; trial < 300; trial++) {
    const s = randomState();
    const ls = C.lines(s);
    if (ls.some((l) => Math.abs(l[0].x - l[1].x) < 2) || separation(ls) < 0.2) continue;
    const g = C.geometry(s);
    if (!g.coefficients || !g.cardioid || !g.miquel) continue;
    const jk = javaCoefficients(ls);
    if (jk.some((z) => !Number.isFinite(z.x) || !Number.isFinite(z.y))) continue;
    compared++;
    for (let k = 0; k < 3; k++) {
      maxCoefGap = Math.max(maxCoefGap,
        Math.hypot(g.coefficients[k].x - jk[k].x, g.coefficients[k].y - jk[k].y));
    }
    for (let i = 0; i <= 100; i++) {
      const applet = javaCurvePoint(jk, i);
      const t = P(Math.cos((2 * Math.PI * i) / 100), Math.sin((2 * Math.PI * i) / 100));
      const port = C.cardioidPoint(g.cardioid, t);
      maxDrawGap = Math.max(maxDrawGap, Math.hypot(port.x - applet.x, port.y - applet.y));
    }
    /* And its cusp is the Miquel point. */
    const cusp = new JC(jk[0].x, jk[0].y).diff(jk[1].prod(jk[1]).div(jk[2]));
    maxAppletCusp = Math.max(maxAppletCusp, Math.hypot(cusp.x - g.miquel.x, cusp.y - g.miquel.y));
  }
  check("enough configurations for the transcription", compared >= 80, `${compared} of 300`);
  check("the port computes the applet's own coefficients", maxCoefGap < 1e-6,
    `worst gap ${maxCoefGap}`);
  check("the port draws the applet's curve point for point", maxDrawGap < 1e-6,
    `worst gap ${maxDrawGap}`);
  check("the applet's cusp is M", maxAppletCusp < 1e-6, `worst gap ${maxAppletCusp}`);
}

/* ------------------------------------------------- 5. broken positions */

{
  /* Lines 1 and 2 parallel. */
  const s = {
    points: [P(10, 10), P(100, 10), P(10, 80), P(100, 80),
             P(20, 120), P(300, 200), P(40, 200), P(300, 40)],
    explored: false,
  };
  const g = C.geometry(s);
  check("parallel lines leave the lines drawn", g.lines.length === 4);
  check("parallel lines leave no circles", g.circles.length === 0);
  check("parallel lines leave no curve", g.cardioid === null && g.coefficients === null);
  check("the applet's intersection gives up on them too",
    C.intersectLines(P(0, 0), P(10, 0), P(0, 5), P(10, 5)) === null);

  /* A line exactly through the canvas corner: its reflection is the origin,
   * so w = conj(0)/0 is undefined and the applet draws no curve. */
  const through = {
    points: [P(0, 0), P(100, 50), P(50, 200), P(300, 30), P(100, 100), P(380, 220), P(30, 220), P(300, 120)],
    explored: false,
  };
  const gt = C.geometry(through);
  check("a line through the corner still leaves the circles", gt.circles.length === 4);
  check("a line through the corner leaves no curve", gt.cardioid === null);
}

done("limacon");
