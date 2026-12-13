#!/usr/bin/env node
"use strict";

/*
 * Logic test for spline-test/spline-test-core.js.
 *
 *   node porting/check-spline-test.mjs
 *
 * Three kinds of check:
 *
 *  1. The page's claims about the opening picture and the interaction:
 *     eleven points on y = 25/3 - x^2, a natural cubic spline through them,
 *     points that drag only up and down, and a point added when you press
 *     near the curve between two points.
 *  2. The core against a second, literal transcription of the applet's own
 *     classes (CubicSpline, Tridiagonal from CTKAlgebra, VPoint's scales),
 *     over a grid of point sets: every count from 4 to 10, three x layouts
 *     and four y layouts, sampled across the whole span and past both ends,
 *     comparing the spline, its derivative, its integral and the integral
 *     prefix array.
 *  3. The mathematics the page's maths section states: interpolation at every
 *     point, zero curvature at the two ends, the tridiagonal equations that
 *     make the curve smooth, and the derivative and integral against their
 *     numerical definitions.
 *
 * Where the applet's code is broken the test says what is true instead: its
 * Tridiagonal cannot solve the one-row system of a three-point spline, and its
 * SecondDerivatve (never called) is h times the real second derivative.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("spline-test/spline-test-core.js", "SplineTestCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------------------------ the applet, transcribed */

/** CTKGeometry's Scale: a*x + b, with Reverse and Inverse. */
class Scale {
  constructor(a, b) { this.a = a; this.b = b; }
  Do(x) { return this.a * x + this.b; }
  Reverse(x) { return (x - this.b) / this.a; }
  Inverse() { return new Scale(1 / this.a, -this.b / this.a); }
}

/**
 * CTKAlgebra's Tridiagonal, exactly as javap shows it (FindLU then Solve).
 * For a one-row system the real Java throws: C has length N-1 = 0 and the
 * code writes C[0]. JavaScript arrays just grow, so here it quietly gives NaN.
 */
class AppletTridiagonal {
  constructor(N, DM, D, DP) {
    this.N = N; this.DM = DM; this.D = D; this.DP = DP;
    const A = (this.A = new Array(N));
    const C = (this.C = new Array(N - 1));
    A[0] = D[0];
    C[0] = DP[0] / D[0];
    for (let i = 1; i < N - 1; i++) {
      A[i] = D[i] - DM[i - 1] * C[i - 1];
      C[i] = DP[i] / A[i];
    }
    A[N - 1] = D[N - 1] - DM[N - 2] * C[N - 2];
  }
  Solve(b) {
    const { N, DM, A, C } = this;
    const y = new Array(N);
    y[0] = b[0] / A[0];
    for (let i = 1; i < N; i++) y[i] = (b[i] - DM[i - 1] * y[i - 1]) / A[i];
    const x = new Array(N);
    x[N - 1] = y[N - 1];
    for (let i = N - 2; i >= 0; i--) x[i] = y[i] - C[i] * x[i + 1];
    return x;
  }
}

/**
 * CTKCubicSpline's CubicSpline, transcribed from javap with VPoint's scales
 * set to the identity: the core works in the graph's own coordinates, which is
 * exactly what the applet's scaled coordinates are. N is the number of gaps.
 */
function appletSpline(points) {
  const P = points.map((p) => ({ x: p.x, y: p.y }));
  const N = P.length - 1;
  const XScale = new Scale(1, 0);
  const YScale = new Scale(1, 0);
  let M = [];
  let In = [];

  const scaledX = (i) => XScale.Do(P[i].x);
  const scaledY = (i) => YScale.Do(P[i].y);
  const reverseY = (v) => YScale.Reverse(v);

  function findInterval(x) {
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = ((lo + hi) / 2) | 0;
      if (P[mid].x > x) hi = mid;
      else lo = mid;
    }
    return lo;
  }

  function resolve() {
    if (N < 2) return;
    const dh = new Array(N);
    for (let i = 0; i < N; i++) dh[i] = scaledX(i + 1) - scaledX(i);
    const L3 = new Array(N - 1);
    for (let i = 0; i < N - 1; i++) L3[i] = (dh[i] + dh[i + 1]) / 3;
    const L5 = new Array(N - 1);
    const L6 = new Array(N - 1);
    for (let i = 0; i < N - 1; i++) { L5[i] = dh[i + 1] / 6; L6[i] = dh[i + 1] / 6; }
    const tri = new AppletTridiagonal(N - 1, L5, L3, L6);
    const dy = new Array(N);
    for (let i = 0; i < N; i++) dy[i] = scaledY(i + 1) - scaledY(i);
    const L11 = new Array(N - 1);
    for (let i = 0; i < N - 1; i++) L11[i] = dy[i + 1] / dh[i + 1] - dy[i] / dh[i];
    M = tri.Solve(L11);
  }

  function parts(I, x) {
    const h = scaledX(I + 1) - scaledX(I);
    const A = (scaledX(I + 1) - x) / h;
    const B = (x - scaledX(I)) / h;
    const y0 = scaledY(I);
    const y1 = scaledY(I + 1);
    const M0 = I === 0 ? 0 : M[I - 1];
    const M1 = I > N - 2 ? 0 : M[I];
    return { h, A, B, y0, y1, M0, M1 };
  }

  function compute(I, x) {
    const { h, A, B, y0, y1, M0, M1 } = parts(I, x);
    return A * y0 + B * y1 + (((A * A * A - A) * M0 + (B * B * B - B) * M1) * h * h) / 6;
  }

  function computeDerivative(I, x) {
    const { h, A, B, y0, y1, M0, M1 } = parts(I, x);
    return (y1 - y0) / h - ((M1 - M0) * h) / 6 + (h / 2) * (M1 * B * B - M0 * A * A);
  }

  function computeSecondDerivative(I, x) {
    const { h, A, B, M0, M1 } = parts(I, x);
    return (A * M0 + B * M1) * h;
  }

  function fillIntegral() {
    const dh = new Array(N);
    for (let i = 0; i < N; i++) dh[i] = scaledX(i + 1) - scaledX(i);
    In = new Array(N);
    for (let i = 0; i < N; i++) {
      const M0 = i === 0 ? 0 : M[i - 1];
      const M1 = i > N - 2 ? 0 : M[i];
      const y0 = scaledY(i);
      const y1 = scaledY(i + 1);
      const area = (dh[i] * (y1 + y0)) / 2 - (dh[i] * dh[i] * dh[i] * (M1 + M0)) / 24;
      In[i] = i > 0 ? In[i - 1] + area : area;
    }
  }

  function computeIntegral(I, x) {
    if (I >= N) return In[N - 1];
    const h = scaledX(I + 1) - scaledX(I);
    const A = (scaledX(I + 1) - x) / h;
    const B = (x - scaledX(I)) / h;
    const A2 = A * A;
    const B2 = B * B;
    const M0 = I === 0 ? 0 : M[I - 1];
    const M1 = I > N - 2 ? 0 : M[I];
    const y0 = scaledY(I);
    const y1 = scaledY(I + 1);
    let r = I > 0 ? In[I - 1] : 0;
    r += (h * h * h * (M1 * B2 * B2 - M0 * A2 * A2)) / 24;
    r += (h * (y1 * B2 - y0 * A2)) / 2;
    r -= (h * h * h * (M1 * B2 - M0 * A2)) / 12;
    r += (h * y0) / 2;
    r -= (h * h * h * M0) / 24;
    return r;
  }

  return {
    resolve,
    getM: () => M,
    getIn: () => In,
    value: (x) => reverseY(compute(findInterval(x), x)),
    derivative: (x) => reverseY(computeDerivative(findInterval(x), x)),
    secondDerivative: (x) => reverseY(computeSecondDerivative(findInterval(x), x)),
    fillIntegral,
    integral: (x) => reverseY(computeIntegral(findInterval(x), x)),
  };
}

/* ------------------------------------------------------ 1. the page's picture */

{
  const pos = C.start();
  equal("the opening picture has eleven points", pos.points.length, 11);
  const xs = pos.points.map((p) => p.x);
  equal("the x's run from -5 to 5 a step apart", xs, [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
  let onParabola = 0;
  for (const p of pos.points) if (near(p.y, 25 / 3 - p.x * p.x, 1e-12)) onParabola++;
  check("every opening point lies on y = 25/3 - x^2", onParabola === 11, `${onParabola} of 11`);
  check("the opening spline is natural at the left end", near(C.secondDerivative(pos, -5), 0, 1e-12));
  check("the opening spline is natural at the right end", near(C.secondDerivative(pos, 5), 0, 1e-12));
  let through = 0;
  for (const p of pos.points) if (near(C.value(pos, p.x), p.y, 1e-9)) through++;
  check("the opening spline passes through all eleven points", through === 11, `${through} of 11`);
}

/* ----------------------------------- 2. the core against the applet's method */

const rnd = rng(20261212);

const xLayouts = {
  even: (n) => Array.from({ length: n }, (_, i) => -5 + (10 * i) / (n - 1)),
  uneven: (n) => {
    const xs = [-4];
    for (let i = 1; i < n; i++) xs.push(xs[i - 1] + 0.4 + (i % 3) * 0.9);
    return xs;
  },
  random: (n) => {
    const xs = [-4];
    for (let i = 1; i < n; i++) xs.push(xs[i - 1] + 0.3 + rnd() * 2);
    return xs;
  },
};

const yLayouts = {
  parabola: (xs) => xs.map((x) => 8 - (x - 1) * (x - 1)),
  wave: (xs) => xs.map((x) => 6 * Math.sin(2 * x)),
  zigzag: (xs) => xs.map((_, i) => (i % 2 ? 7 : -4)),
  random: (xs) => xs.map(() => (rnd() - 0.5) * 30),
};

let compared = 0;
let literalCrash = 0;

for (let n = 4; n <= 10; n++) {
  for (const [xName, xOf] of Object.entries(xLayouts)) {
    for (const [yName, yOf] of Object.entries(yLayouts)) {
      const xs = xOf(n);
      const ys = yOf(xs);
      const points = xs.map((x, i) => ({ x, y: ys[i] }));
      const pos = { points };
      const app = appletSpline(points);
      app.resolve();
      app.fillIntegral();
      const M = C.secondDerivatives(pos);
      const In = C.integralPrefix(pos);
      const appM = app.getM();
      const appIn = app.getIn();
      let maxM = 0, maxV = 0, maxD = 0, maxI = 0, maxIn = 0;
      for (let i = 0; i < M.length; i++) maxM = Math.max(maxM, Math.abs(M[i] - appM[i]) / Math.max(1, Math.abs(appM[i])));
      for (let i = 0; i < In.length; i++) maxIn = Math.max(maxIn, Math.abs(In[i] - appIn[i]) / Math.max(1, Math.abs(appIn[i])));
      const x0 = xs[0], x1 = xs[n - 1];
      for (let k = 0; k <= 100; k++) {
        const x = x0 - 0.5 + ((x1 - x0 + 1) * k) / 100;
        maxV = Math.max(maxV, Math.abs(C.value(pos, x) - app.value(x)) / Math.max(1, Math.abs(app.value(x))));
        maxD = Math.max(maxD, Math.abs(C.derivative(pos, x) - app.derivative(x)) / Math.max(1, Math.abs(app.derivative(x))));
        maxI = Math.max(maxI, Math.abs(C.integral(pos, x) - app.integral(x)) / Math.max(1, Math.abs(app.integral(x))));
      }
      const label = `n=${n} ${xName}/${yName}`;
      check(`second derivatives match the applet (${label})`, maxM < 1e-9, `max relative ${maxM}`);
      check(`values match the applet (${label})`, maxV < 1e-9, `max relative ${maxV}`);
      check(`derivatives match the applet (${label})`, maxD < 1e-9, `max relative ${maxD}`);
      check(`integrals match the applet (${label})`, maxI < 1e-9, `max relative ${maxI}`);
      check(`integral prefix matches the applet (${label})`, maxIn < 1e-9, `max relative ${maxIn}`);
      compared++;
    }
  }
}
check("the applet comparison covered 84 point sets", compared === 84, String(compared));

/* the applet's dead SecondDerivatve is h times the real one */
{
  const pos = C.start();
  const app = appletSpline(pos.points);
  app.resolve();
  const x = 1.3;
  const I = C.findInterval(pos, x);
  const h = pos.points[I + 1].x - pos.points[I].x;
  check("the applet's SecondDerivatve is h times the true second derivative",
    near(app.secondDerivative(x), h * C.secondDerivative(pos, x), 1e-9),
    `${app.secondDerivative(x)} vs h*${C.secondDerivative(pos, x)}`);
}

/* the applet's Tridiagonal cannot do a three-point spline; the core can */
{
  const points = [{ x: -1, y: 1 }, { x: 0, y: -2 }, { x: 2, y: 3 }];
  const app = appletSpline(points);
  app.resolve();
  literalCrash = Number.isNaN(app.getM()[0]) ? literalCrash + 1 : literalCrash;
  check("the applet's own method gives NaN for a three-point spline", literalCrash === 1);
  const pos = { points };
  check("the core solves the three-point spline", Number.isFinite(C.secondDerivatives(pos)[0]));
  check("the three-point spline passes through its middle point", near(C.value(pos, 0), -2, 1e-12));
  check("the three-point spline is natural at both ends",
    near(C.secondDerivative(pos, -1), 0, 1e-12) && near(C.secondDerivative(pos, 2), 0, 1e-12));
}

/* ------------------------------------------------ 3. the mathematics itself */

let worstInterp = 0, worstNatural = 0, worstSystem = 0, worstDeriv = 0, worstInt = 0, worstFtc = 0, worstJoin = 0;
let sets = 0;

for (let n = 4; n <= 9; n++) {
  for (const xOf of [xLayouts.even, xLayouts.uneven, xLayouts.random]) {
    for (const yOf of [yLayouts.parabola, yLayouts.wave, yLayouts.random]) {
      const xs = xOf(n);
      const ys = yOf(xs);
      const points = xs.map((x, i) => ({ x, y: ys[i] }));
      const pos = { points };
      const M = C.secondDerivatives(pos);
      const h = [];
      for (let i = 0; i < n - 1; i++) h.push(xs[i + 1] - xs[i]);
      sets++;

      for (let i = 0; i < n; i++) worstInterp = Math.max(worstInterp, Math.abs(C.value(pos, xs[i]) - points[i].y));
      worstNatural = Math.max(worstNatural, Math.abs(C.secondDerivative(pos, xs[0])), Math.abs(C.secondDerivative(pos, xs[n - 1])));

      // The tridiagonal equations: curvature matching at each interior point.
      for (let i = 1; i < n - 1; i++) {
        const Mm = i - 1 === 0 ? 0 : M[i - 2];
        const Mc = M[i - 1];
        const Mp = i + 1 === n - 1 ? 0 : M[i];
        const lhs = (h[i - 1] * Mm) / 6 + ((h[i - 1] + h[i]) * Mc) / 3 + (h[i] * Mp) / 6;
        const rhs = (points[i + 1].y - points[i].y) / h[i] - (points[i].y - points[i - 1].y) / h[i - 1];
        worstSystem = Math.max(worstSystem, Math.abs(lhs - rhs));
      }

      for (let k = 1; k < 20; k++) {
        const x = xs[0] + ((xs[n - 1] - xs[0]) * k) / 20;
        const d = 1e-5;
        const slope = (C.value(pos, x + d) - C.value(pos, x - d)) / (2 * d);
        worstDeriv = Math.max(worstDeriv, Math.abs(slope - C.derivative(pos, x)));

        // Simpson on the spline, which is piecewise cubic.
        const slices = 4000;
        let sum = 0;
        const a = xs[0], b = x;
        const step = (b - a) / slices;
        for (let s = 0; s <= slices; s++) {
          const t = a + s * step;
          const w = s === 0 || s === slices ? 1 : s % 2 ? 4 : 2;
          sum += w * C.value(pos, t);
        }
        worstInt = Math.max(worstInt, Math.abs((sum * step) / 3 - C.integral(pos, x)));

        const ip = (C.integral(pos, x + d) - C.integral(pos, x - d)) / (2 * d);
        worstFtc = Math.max(worstFtc, Math.abs(ip - C.value(pos, x)));
      }

      // The joins: both one-sided limits agree, for value and for slope.
      for (let i = 1; i < n - 1; i++) {
        const e = 1e-9;
        worstJoin = Math.max(worstJoin,
          Math.abs(C.value(pos, xs[i] - e) - C.value(pos, xs[i] + e)),
          Math.abs(C.derivative(pos, xs[i] - e) - C.derivative(pos, xs[i] + e)));
      }
    }
  }
}
check("the spline passes through every point of every set", worstInterp < 1e-9, `worst ${worstInterp}`);
check("the curvature is zero at both ends of every set", worstNatural < 1e-9, `worst ${worstNatural}`);
check("the second derivatives satisfy the smoothness equations", worstSystem < 1e-9, `worst ${worstSystem}`);
check("the slope matches a numerical derivative", worstDeriv < 1e-3, `worst ${worstDeriv}`);
check("the integral matches a numerical area", worstInt < 1e-6, `worst ${worstInt}`);
check("the integral's slope is the curve's height", worstFtc < 1e-3, `worst ${worstFtc}`);
check("the curve and its slope join up at every point", worstJoin < 1e-5, `worst ${worstJoin}`);
check("the properties ran on 54 point sets", sets === 54, String(sets));

/* --------------------------------------------------- 4. the interaction */

{
  const pos = C.start();

  // Dragging changes y only, and only the point it is given.
  let onlyY = true, others = true;
  for (let i = 0; i < pos.points.length; i++) {
    const next = C.movePoint(pos, i, 12.5);
    if (next.points[i].x !== pos.points[i].x || next.points[i].y !== 12.5) onlyY = false;
    for (let j = 0; j < pos.points.length; j++) {
      if (j !== i && (next.points[j].x !== pos.points[j].x || next.points[j].y !== pos.points[j].y)) others = false;
    }
  }
  check("a dragged point keeps its x and takes the new y", onlyY);
  check("dragging one point leaves the others alone", others);
  check("the old position is not changed", pos.points[3].y === 25 / 3 - 4);

  // Hit testing, from the last point backwards like MMover.
  let hits = 0;
  for (let i = 0; i < pos.points.length; i++) {
    if (C.hitPoint(pos, pos.points[i].x, pos.points[i].y, 0.2, 2) === i) hits++;
  }
  check("every point can be hit", hits === 11, `${hits} of 11`);
  const two = { points: [{ x: 0, y: 0 }, { x: 0.1, y: 0.1 }] };
  check("with two points in reach the later one wins", C.hitPoint(two, 0.05, 0.05, 0.2, 0.2) === 1);
  check("nothing far from a point is hit", C.hitPoint(pos, 100, 100, 0.2, 2) === -1);

  // Adding a point: only near the curve, only safely between two points.
  const x = 2.5;
  const y = C.value(pos, x);
  const added = C.addPointNear(pos, x, y, 1.5, 0.25);
  check("pressing on the curve adds a point", added !== null);
  check("it is inserted after its left neighbour", added && added.index === 8, added ? String(added.index) : "null");
  check("the new point is where it was pressed", added && added.pos.points[8].x === x && added.pos.points[8].y === y);
  check("the old points are still all there", added && added.pos.points.length === 12);
  check("the new curve still passes through the old points",
    added && pos.points.every((p) => near(C.value(added.pos, p.x), p.y, 1e-9)));
  check("pressing far from the curve adds nothing", C.addPointNear(pos, x, y + 20, 1.5, 0.25) === null);
  check("pressing too close to a neighbour adds nothing", C.addPointNear(pos, pos.points[7].x + 0.1, C.value(pos, pos.points[7].x + 0.1), 1.5, 0.25) === null);
  check("pressing left of the first point adds nothing", C.addPointNear(pos, -6, C.value(pos, -5), 1.5, 0.25) === null);
  check("pressing right of the last point adds nothing", C.addPointNear(pos, 6, C.value(pos, 5), 1.5, 0.25) === null);

  // The tangent lines the page offers.
  const t1 = C.tangent(pos, 1.5, "function");
  check("the curve's tangent sits on the curve and has the curve's slope",
    near(t1.y, C.value(pos, 1.5)) && near(t1.slope, C.derivative(pos, 1.5)));
  const t2 = C.tangent(pos, 1.5, "integral");
  check("the integral's tangent sits on the integral and has the curve's height as its slope",
    near(t2.y, C.integral(pos, 1.5)) && near(t2.slope, C.value(pos, 1.5)));
}

/* ------------------------------------------------------- 5. the edge cases */

{
  const two = { points: [{ x: 0, y: 0 }, { x: 2, y: 4 }] };
  check("two points draw the straight line", near(C.value(two, 1), 2) && near(C.derivative(two, 1), 2));
  check("two points have no second derivatives to store", C.secondDerivatives(two).length === 0);
  const three = { points: [{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 3, y: 1 }] };
  check("three points give one interior second derivative", C.secondDerivatives(three).length === 1);
}

done("spline-test");
