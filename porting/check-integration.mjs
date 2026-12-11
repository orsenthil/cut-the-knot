#!/usr/bin/env node
"use strict";

/*
 * Logic test for integration/integration-core.js.
 *
 *   node porting/check-integration.mjs
 *
 * What is checked, and how far:
 *   1. the start position is the applet's (11 points on y = 25/3 - (i-5)^2,
 *      Random, 20 intervals, no integral);
 *   2. the natural cubic spline interpolates its knots, has zero curvature at
 *      the ends, and is C2 across every interior knot;
 *   3. the exact integral is the antiderivative (its slope is the spline),
 *      adds up over pieces, and matches a fine Simpson integration;
 *   4. a second, literal transcription of the applet's own classes
 *      (Scale/Inverse, Tridiagonal, CubicSpline.Resolve/Compute/
 *      ComputeIntegral/FillIntegralArray, and the six *Values methods, in the
 *      applet's screen coordinates) agrees with the core, over many random
 *      splines and the whole slider range;
 *   5. the page's claims: the six methods pick the six points, random is
 *      unbiased but usually farther out than midpoint, the lower/upper sums are
 *      only the two end values, and dragging changes a point's height only;
 *   6. every interval count 1..110, and the state functions' refusals.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("integration/integration-core.js", "IntegrationCore");
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const PIXEL = 1 / 6; // one screen pixel in world y: (H/2 - 40) / 25 = 6 px per unit

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  check("a new page has the applet's 11 control points", s.points.length === C.KNOTS && C.KNOTS === 11);
  check("its points are sorted and inside the plot", s.points.every((p, i) => (i === 0 || p.x > s.points[i - 1].x) && p.x >= C.XMIN && p.x <= C.XMAX));
  check("its x are the applet's (W - 2*XMargin)/11 apart", s.points.every((p, i) => near(p.x, C.XMIN + (i * 10) / 11)));
  check("its y are on 25/3 - (i-5)^2", s.points.every((p, i) => near(p.y, 25 / 3 - (i - 5) * (i - 5))));
  equal("the applet starts on Random", s.method, "random");
  equal("with 20 intervals", s.intervals, 20);
  equal("and the integral hidden", s.showIntegral, false);
  equal("six methods", [...C.METHODS].sort(), ["left", "lower", "midpoint", "random", "right", "upper"]);
}

/* ---------------------------------------- 2. the spline: interpolation, C2 */

function randomPoints(r) {
  const n = 3 + Math.floor(r() * 9);         // 3..11 points
  // Well-spaced x (at least 0.3 apart), like the app's own control points.
  const xs = Array.from({ length: n }, (_, i) => -5 + (10 * i) / (n - 1) + (r() - 0.5) * (8 / n));
  xs.sort((a, b) => a - b);
  return xs.map((x) => ({ x, y: r() * 40 - 20 }));
}

{
  const r = rng(7);
  let interpolates = true, natural = true, worstSlope = 0, worstCurv = 0;
  // Exact one-sided derivatives at a knot, from the cubic on piece i at A (0 = left end, 1 = right end).
  const slope = (P, M, i, A) => {
    const h = P[i + 1].x - P[i].x, B = 1 - A;
    const M0 = i === 0 ? 0 : M[i], M1 = i >= P.length - 2 ? 0 : M[i + 1];
    return (P[i + 1].y - P[i].y) / h + ((-3 * B * B + 1) * M0 + (3 * A * A - 1) * M1) * h / 6;
  };
  const curvature = (P, M, i, A) => {
    const B = 1 - A;
    const M0 = i === 0 ? 0 : M[i], M1 = i >= P.length - 2 ? 0 : M[i + 1];
    return B * M0 + A * M1;
  };
  for (let t = 0; t < 25; t++) {
    const P = randomPoints(r);
    const M = C.secondDerivatives(P);
    for (const p of P) if (!near(C.valueAt(P, M, p.x), p.y, 1e-9)) interpolates = false;
    if (!near(M[0], 0) || !near(M[M.length - 1], 0)) natural = false;
    for (let k = 1; k < P.length - 1; k++) {
      worstSlope = Math.max(worstSlope, Math.abs(slope(P, M, k - 1, 1) - slope(P, M, k, 0)));
      worstCurv = Math.max(worstCurv, Math.abs(curvature(P, M, k - 1, 1) - curvature(P, M, k, 0)), Math.abs(curvature(P, M, k, 0) - M[k]));
    }
  }
  check("the spline passes through every control point", interpolates);
  check("it is natural (M = 0 at both ends)", natural);
  check("it is C2 at every interior knot (exact one-sided derivatives)", worstSlope < 1e-9 && worstCurv < 1e-9, `slope ${worstSlope}, curvature ${worstCurv}`);
}

/* ----------------------------------------- 3. the exact integral (FTC etc.) */

{
  const r = rng(11);
  let antiderivative = true, atKnots = true, additive = true, worstFtc = 0, worstSimpson = 0;
  for (let t = 0; t < 12; t++) {
    const P = randomPoints(r);
    const M = C.secondDerivatives(P), cum = C.cumulativeAtKnots(P, M);
    if (!near(cum[0], 0)) atKnots = false;
    for (let k = 0; k < P.length; k++) if (!near(C.integralTo(P, M, cum, P[k].x), cum[k], 1e-8)) atKnots = false;
    for (let q = 0; q < 40; q++) {
      const x = C.XMIN + r() * (C.XMAX - C.XMIN), e = 1e-5;
      const slope = (C.integralTo(P, M, cum, x + e) - C.integralTo(P, M, cum, x - e)) / (2 * e);
      worstFtc = Math.max(worstFtc, Math.abs(slope - C.valueAt(P, M, x)));
      // Simpson on [x, x + 0.7] against the difference of the integral
      const a = x, b = Math.min(C.XMAX, x + 0.7), h = (b - a) / 64;
      let sim = 0;
      for (let i = 0; i < 64; i++) {
        const x0 = a + i * h;
        sim += (h / 6) * (C.valueAt(P, M, x0) + 4 * C.valueAt(P, M, x0 + h / 2) + C.valueAt(P, M, x0 + h));
      }
      worstSimpson = Math.max(worstSimpson, Math.abs(C.integralTo(P, M, cum, b) - C.integralTo(P, M, cum, a) - sim));
    }
    if (!near(C.integralTo(P, M, cum, 1) - C.integralTo(P, M, cum, -1), (C.integralTo(P, M, cum, 1) - C.integralTo(P, M, cum, 0)) + (C.integralTo(P, M, cum, 0) - C.integralTo(P, M, cum, -1)), 1e-9)) additive = false;
  }
  check("the integral is 0 at the first knot and matches In[] at every knot", atKnots);
  check("its slope is the spline (the fundamental theorem), at 480 places", antiderivative && worstFtc < 1e-4, String(worstFtc));
  check("it adds up over pieces, and matches Simpson to 1e-5", additive && worstSimpson < 1e-5, String(worstSimpson));
}

/* -------------------------------------------------------------------------
 * 4. The applet's own method, transcribed literally from the bytecode.
 *    Scale.Do(v) = a*v + b; Inverse() swaps a and b as in the class file.
 * ---------------------------------------------------------------------- */

function Scale(a, b) { this.a = a; this.b = b; }
Scale.prototype.Do = function (v) { return this.a * v + this.b; };
Scale.prototype.Reverse = function (v) { return (v - this.b) / this.a; };
Scale.prototype.Inverse = function () { return new Scale(1 / this.a, -this.b / this.a); };

const W = 600, H = 380, XM = 40; // the applet's page: 600x380, XMargin 40
const SCALE_X = new Scale((W - 2 * XM) / 10, W / 2); // world x -> screen x (Scale7)
const SCALE_Y = new Scale((H / 2 - 40) / 25, H / 2); // world y -> screen y (Scale6)
const XSCALE = SCALE_X.Inverse();                   // screen x -> world x
const YSCALE = SCALE_Y.Inverse();                   // screen y -> world y

/** The applet's Tridiagonal helper: Thomas' algorithm. */
function Tridiagonal(n, lower, diag, upper) {
  this.n = n; this.lower = lower; this.diag = diag; this.upper = upper;
  this.solve = function (rhs) {
    const c = [], d = [], x = [];
    c[0] = this.upper[0] / this.diag[0];
    d[0] = rhs[0] / this.diag[0];
    for (let i = 1; i < this.n; i++) {
      // The applet's lower array has n-1 entries: row i uses lower[i-1].
      const den = this.diag[i] - this.lower[i - 1] * c[i - 1];
      c[i] = this.upper[i] / den;
      d[i] = (rhs[i] - this.lower[i - 1] * d[i - 1]) / den;
    }
    x[this.n - 1] = d[this.n - 1];
    for (let i = this.n - 2; i >= 0; i--) x[i] = d[i] - c[i] * x[i + 1];
    return x;
  };
}

/** CubicSpline from CTKCubicSpline.zip, in the applet's screen coordinates. */
function AppletSpline(points) {
  // VPoints: no pixel rounding here (the applet rounds to whole pixels when it
  // builds them; that is a drawing detail, so the transcription keeps exact x/y).
  const P = points.map((p) => ({ x: SCALE_X.Do(p.x), y: SCALE_Y.Do(p.y) }));
  const N = P.length - 1;
  const sx = (i) => XSCALE.Do(P[i].x), sy = (i) => YSCALE.Do(P[i].y);
  let M, In;

  function resolve() { // CubicSpline.Resolve()
    const h = [], s = [], lower = [], upper = [], yy = [], rhs = [];
    for (let i = 0; i < N; i++) h[i] = sx(i + 1) - sx(i);
    for (let i = 0; i < N - 1; i++) s[i] = (h[i] + h[i + 1]) / 3;
    for (let i = 0; i < N - 2; i++) { lower[i] = h[i + 1] / 6; upper[i] = h[i + 1] / 6; }
    for (let i = 0; i < N; i++) yy[i] = sy(i + 1) - sy(i);
    for (let i = 0; i < N - 1; i++) rhs[i] = yy[i + 1] / h[i + 1] - yy[i] / h[i];
    M = new Tridiagonal(N - 1, lower, s, upper).solve(rhs);
  }
  resolve();

  function findInterval(x) { // CubicSpline.FindInterval: x is a screen x
    let lo = 0, hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (P[mid].x > x) hi = mid; else lo = mid;
    }
    return lo;
  }

  function compute(i, x) { // CubicSpline.Compute(i, ScaledX(screenX))
    const h = sx(i + 1) - sx(i);
    const B = (sx(i + 1) - x) / h, A = (x - sx(i)) / h;
    const y0 = sy(i), y1 = sy(i + 1);
    const M0 = i === 0 ? 0 : M[i - 1], M1 = i > N - 2 ? 0 : M[i];
    return B * y0 + A * y1 + ((B * B * B - B) * M0 + (A * A * A - A) * M1) * h * h / 6;
  }

  function value(screenX) { // CubicSpline.Value
    return YSCALE.Reverse(compute(findInterval(screenX), XSCALE.Do(screenX)));
  }

  function fillIntegralArray() { // CubicSpline.FillIntegralArray
    In = [];
    for (let i = 0; i < N; i++) {
      const h = sx(i + 1) - sx(i);
      const M0 = i === 0 ? 0 : M[i - 1], M1 = i > N - 2 ? 0 : M[i];
      const part = (h * (sy(i + 1) + sy(i))) / 2 - (h * h * h * (M1 + M0)) / 24;
      In[i] = (i > 0 ? In[i - 1] : 0) + part;
    }
  }

  function computeIntegral(i, x) { // CubicSpline.ComputeIntegral
    if (i >= N) return In[N - 1];
    const h = sx(i + 1) - sx(i);
    const B = (sx(i + 1) - x) / h, A = (x - sx(i)) / h;
    const B2 = B * B, A2 = A * A;
    const M0 = i === 0 ? 0 : M[i - 1], M1 = i > N - 2 ? 0 : M[i];
    const y0 = sy(i), y1 = sy(i + 1);
    return (i > 0 ? In[i - 1] : 0)
      + (M1 * A2 * A2 - M0 * B2 * B2) * h * h * h / 24
      + (y1 * A2 - y0 * B2) * h / 2
      - (M1 * A2 - M0 * B2) * h * h * h / 12
      + h * y0 / 2
      - h * h * h * M0 / 24;
  }

  function integral(screenX) { // CubicSpline.Integral
    fillIntegralArray();
    return YSCALE.Reverse(computeIntegral(findInterval(screenX), XSCALE.Do(screenX)));
  }

  /** IntegrationCanvas.LeftValues/RightValues/RandomValues/MidpointValues, screen Points with rounded y. */
  function values(kind, num, random) {
    const x0 = SCALE_X.Do(C.XMIN), x1 = SCALE_X.Do(C.XMAX);
    const out = [];
    for (let i = 0; i <= num; i++) {
      const w = x0 + ((x1 - x0) * i) / num;
      let wx = w;
      if (kind === "right") wx = x0 + ((x1 - x0) * (i + 1)) / num;
      else if (kind === "midpoint") wx = x0 + ((x1 - x0) * (i + 0.5)) / num;
      else if (kind === "random") wx = x0 + ((x1 - x0) * (i + random())) / num;
      out.push({ x: Math.round(w), y: Math.round(value(wx)) });
    }
    return out;
  }

  /** LowerIntegrate/UpperIntegrate: max (Lower) or min (Upper) of the screen y of the two ends. */
  function lowerUpper(kind, num) {
    const a = values("left", num), b = values("right", num);
    for (let i = 0; i < a.length; i++) a[i].y = Math[kind === "lower" ? "max" : "min"](a[i].y, b[i].y);
    return a;
  }

  return { value, integral, values, lowerUpper, get N() { return N; } };
}

/* ------------------------- 4a. the same spline value and integral as the applet */

{
  const r = rng(23);
  let worstValue = 0, worstIntegral = 0;
  for (let t = 0; t < 20; t++) {
    const P = randomPoints(r);
    const A = AppletSpline(P);
    const M = C.secondDerivatives(P), cum = C.cumulativeAtKnots(P, M);
    for (let q = 0; q <= 120; q++) {
      const x = C.XMIN + ((C.XMAX - C.XMIN) * q) / 120;
      const screenX = SCALE_X.Do(x);
      worstValue = Math.max(worstValue, Math.abs(YSCALE.Do(A.value(screenX)) - C.valueAt(P, M, x)));
      worstIntegral = Math.max(worstIntegral, Math.abs(YSCALE.Do(A.integral(screenX)) - C.integralTo(P, M, cum, x)));
    }
  }
  check("applet Value() vs the core, 20 splines x 121 places", worstValue < 1e-9, String(worstValue));
  check("applet Integral() vs the core, 20 splines x 121 places", worstIntegral < 1e-7, String(worstIntegral));
}

/* ------------------- 4b. the six methods, over every interval count and splines */

{
  const r = rng(31);
  let worstHeight = 0, compared = 0;
  for (let t = 0; t < 6; t++) {
    const P = randomPoints(r);
    const base = { ...C.start(), points: P };
    const A = AppletSpline(P);
    for (const n of [1, 2, 3, 5, 8, 20, 50, 110]) {
      for (const method of C.METHODS) {
        const seed = 100 + t * 10 + n;
        const st = { ...C.setIntervals(base, n), seed };
        const rnd = C.makeRandom(seed);
        // The applet draws y downward, so its screen "Lower" (max y) is the
        // core's larger value: compare by role, not by name.
        const applet = method === "lower" ? A.lowerUpper("lower", n)
          : method === "upper" ? A.lowerUpper("upper", n)
            : A.values(method, n, rnd);
        const lower = C.rectangles(C.setMethod(st, "lower"));
        const upper = C.rectangles(C.setMethod(st, "upper"));
        const rects = method === "lower" ? upper : method === "upper" ? lower : C.rectangles(C.setMethod(st, method));
        for (let i = 0; i < n; i++) {
          // DrawSums draws rectangle i from point i: its height is v[i].y for
          // every method (RightValues already evaluates at x[i+1]).
          worstHeight = Math.max(worstHeight, Math.abs(YSCALE.Do(applet[i].y) - rects[i].y));
          compared++;
        }
      }
    }
  }
  check("the applet's six *Values methods match the core's heights", worstHeight <= PIXEL + 1e-9 && compared > 5000,
    `${compared} heights, worst ${worstHeight} (one pixel is ${PIXEL})`);
}

/* --------------- 4c. the applet's approximate-integral curve is one step ahead */

{
  // FillIntegralArray(Vector v) of IntegrationCanvas: width = ScaledX(v[1]) -
  // ScaledX(v[0]); running sum of width * ScaledY(v[i].y), stored back into v.
  const r = rng(41);
  const P = randomPoints(r);
  const st = C.setIntervals({ ...C.start(), points: P }, 10);
  const rects = C.rectangles(C.setMethod(st, "left"));
  const h = (C.XMAX - C.XMIN) / st.intervals;
  let running = 0;
  let same = true;
  const ours = C.runningSum(rects);
  for (let i = 0; i < rects.length; i++) {
    running += h * rects[i].y; // the applet adds the first point too, then each next
    if (!near(running, ours[i + 1].y, 1e-9)) same = false;
  }
  check("the applet's cumulative curve at point i is the port's running sum at i+1 (a one-step offset)",
    same && near(ours[0].y, 0));
}

/* ------------------------------------ 5. the page's claims about the sums */

{
  const s = C.start();
  const exact = C.totalIntegral(s);
  let quadratic = true, convergence = true;
  for (const n of [10, 20, 40]) {
    const midN = Math.abs(C.riemannSum(C.rectangles(C.setMethod(C.setIntervals(s, n), "midpoint"))) - exact);
    const mid2N = Math.abs(C.riemannSum(C.rectangles(C.setMethod(C.setIntervals(s, 2 * n), "midpoint"))) - exact);
    const leftN = Math.abs(C.riemannSum(C.rectangles(C.setMethod(C.setIntervals(s, n), "left"))) - exact);
    const left2N = Math.abs(C.riemannSum(C.rectangles(C.setMethod(C.setIntervals(s, 2 * n), "left"))) - exact);
    if (!(mid2N < midN && left2N < leftN)) convergence = false;
    if (!(midN / mid2N > 3.5 && midN / mid2N < 4.5)) quadratic = false; // midpoint is O(h^2)
  }
  check("every sum converges to the exact integral as n grows", convergence);
  check("midpoint's error quarters when n doubles (O(h^2))", quadratic);

  // The page: "random selection ... gives a better approximation than other
  // approaches". True as no bias, false as usual distance from the answer.
  let unbiased = true, closer = true;
  for (const n of [5, 20]) {
    const st = C.setIntervals(C.setMethod(s, "random"), n);
    let mean = 0;
    const draws = 3000;
    for (let k = 0; k < draws; k++) mean += C.riemannSum(C.rectangles({ ...st, seed: k + 1 })) - exact;
    mean /= draws;
    if (Math.abs(mean) > (n === 5 ? 1 : 0.2)) unbiased = false;
  }
  for (const n of [2, 5, 10, 20, 50, 110]) {
    const st = C.setIntervals(s, n);
    let absErr = 0;
    const draws = 1000;
    for (let k = 0; k < draws; k++) absErr += Math.abs(C.riemannSum(C.rectangles({ ...C.setMethod(st, "random"), seed: k + 1 })) - exact);
    absErr /= draws;
    const midErr = Math.abs(C.riemannSum(C.rectangles(C.setMethod(st, "midpoint"))) - exact);
    if (!(absErr > midErr)) closer = false;
  }
  check("page claim: the random sum is unbiased (its average error is 0)", unbiased);
  check("page claim: random is not usually closer - midpoint beats it at every n tried", closer);

  // The page also says errors "often cancel out": left and right err oppositely.
  const st20 = C.setIntervals(s, 20);
  const eLeft = C.riemannSum(C.rectangles(C.setMethod(st20, "left"))) - exact;
  const eRight = C.riemannSum(C.rectangles(C.setMethod(st20, "right"))) - exact;
  check("page claim: left and right errors cancel - opposite signs, and their average is closer",
    eLeft * eRight < 0 && Math.abs(eLeft + eRight) < Math.min(Math.abs(eLeft), Math.abs(eRight)),
    `left ${eLeft.toFixed(3)}, right ${eRight.toFixed(3)}`);

  // Lower/upper are only the smaller/larger of the two end values, not true bounds.
  const one = C.setIntervals(s, 1);
  const lower1 = C.riemannSum(C.rectangles(C.setMethod(one, "lower")));
  const upper1 = C.riemannSum(C.rectangles(C.setMethod(one, "upper")));
  check("both 'Lower' and 'Upper' at n=1 fall below the exact integral (they are end values, not bounds)",
    lower1 < exact && upper1 < exact, `${lower1} ${exact} ${upper1}`);
  let ordered = true;
  for (let n = 1; n <= 110; n++) {
    const st = C.setIntervals(s, n);
    const lo = C.rectangles(C.setMethod(st, "lower")), up = C.rectangles(C.setMethod(st, "upper"));
    for (let i = 0; i < n; i++) if (lo[i].y > up[i].y) ordered = false;
  }
  check("Lower is never above Upper, for every n", ordered);
  // A constant curve: the two end values are the function's value everywhere.
  const flat = { ...C.start(), points: [{ x: -5, y: 2 }, { x: 5, y: 2 }] };
  const flatExact = C.totalIntegral(flat);
  check("for a constant curve Lower = Upper = the exact integral", near(C.riemannSum(C.rectangles(C.setMethod(flat, "lower"))), flatExact, 1e-9) &&
    near(C.riemannSum(C.rectangles(C.setMethod(flat, "upper"))), flatExact, 1e-9));
}

/* -------------------------------- 6. the running sum and the integral curve */

{
  const s = C.start();
  const rects = C.rectangles(C.setMethod(C.setIntervals(s, 20), "midpoint"));
  const run = C.runningSum(rects);
  let adds = true;
  for (let i = 0; i < rects.length; i++) {
    if (!near(run[i + 1].y - run[i].y, (rects[i].x1 - rects[i].x0) * rects[i].y, 1e-9)) adds = false;
    if (!near(run[i + 1].x, rects[i].x1)) adds = false;
  }
  check("the running sum starts at 0, adds each rectangle, and ends at the Riemann sum",
    near(run[0].y, 0) && near(run[run.length - 1].y, C.riemannSum(rects)) && adds);
  const curve = C.integralCurve(s, 100);
  check("the exact integral curve starts at 0 and ends at the total integral",
    curve.length === 101 && near(curve[0].y, 0) && near(curve[0].x, C.XMIN) &&
    near(curve[100].y, C.totalIntegral(s)) && near(curve[100].x, C.XMAX));
}

/* --------------------------- 7. the state functions: changes and refusals */

{
  const s = C.start();
  const frozen = JSON.stringify(s);
  const moved = C.movePoint(s, 3, 12.5);
  check("movePoint changes only that point's height", moved.points[3].y === 12.5 &&
    moved.points.every((p, i) => i === 3 || (p.x === s.points[i].x && p.y === s.points[i].y)) &&
    moved.points[3].x === s.points[3].x);
  check("movePoint clamps to the picture", C.movePoint(s, 3, 999).points[3].y === C.YLIMIT);
  check("movePoint refuses a bad index or a non-number",
    C.movePoint(s, -1, 1) === null && C.movePoint(s, 11, 1) === null && C.movePoint(s, 2, NaN) === null);
  check("the state is plain data and none of these changed it", JSON.stringify(s) === frozen);

  const added = C.insertPoint(s, 0.3, 5);
  check("insertPoint adds a point in x order", added && added.points.length === 12 &&
    added.points.every((p, i) => i === 0 || p.x >= added.points[i - 1].x) && added.points.some((p) => near(p.x, 0.3)));
  check("insertPoint refuses a point too close, outside, or with a bad y",
    C.insertPoint(s, s.points[2].x + 0.01, 0) === null && C.insertPoint(s, 99, 0) === null && C.insertPoint(s, 0, NaN) === null);
  const full = { ...s, points: Array.from({ length: C.MAX_POINTS }, (_, i) => ({ x: -5 + (10 * i) / (C.MAX_POINTS - 1), y: 0 })) };
  check("insertPoint refuses when the picture is full", C.insertPoint(full, 0, 0) === null);

  check("setIntervals takes 1..110 only",
    C.setIntervals(s, 0) === null && C.setIntervals(s, 111) === null && C.setIntervals(s, 2.5) === null &&
    C.setIntervals(s, 1).intervals === 1 && C.setIntervals(s, 110).intervals === 110);
  check("setMethod takes the applet's six names only",
    C.setMethod(s, "trapezoid") === null && C.METHODS.every((m) => C.setMethod(s, m).method === m));
  const rolled = C.reroll(s);
  check("reroll changes only the seed", rolled.seed !== s.seed && rolled.points === s.points &&
    rolled.method === s.method && rolled.intervals === s.intervals);
}

/* ------------------------------- 8. every interval count, every method */

{
  const s = C.start();
  let cover = true, finite = true, lengths = true;
  for (let n = 1; n <= 110; n++) {
    const st = C.setIntervals(s, n);
    for (const m of C.METHODS) {
      const rects = C.rectangles(C.setMethod(st, m));
      if (rects.length !== n) lengths = false;
      if (!near(rects[0].x0, C.XMIN) || !near(rects[n - 1].x1, C.XMAX)) cover = false;
      for (let i = 0; i < n; i++) {
        if (i > 0 && !near(rects[i].x0, rects[i - 1].x1)) cover = false;
        if (!Number.isFinite(rects[i].y)) finite = false;
      }
    }
  }
  check("n rectangles for every n in 1..110 and every method", lengths);
  check("they tile [XMIN, XMAX] exactly", cover);
  check("every height is a finite number", finite);
}

/* --------------------------------- 9. grabbing the curve (adding a point) */

{
  const s = C.start();
  const f = C.curve(s);
  check("a press on the curve grabs it", C.nearestOnCurve(s, 1.23, f(1.23)) !== null);
  check("a press far above it does not", C.nearestOnCurve(s, 1.23, f(1.23) + 5) === null);
  check("a grab outside the plot is clamped to it", C.nearestOnCurve(s, -99, f(-5)).x === C.XMIN);
}

done("integration");
