"use strict";

/*
 * Spline Test: a natural cubic spline through draggable points, with its
 * derivative and its integral, after Alexander Bogomolny's applet SplineTest.
 *
 * The applet keeps eleven points on the parabola y = 25/3 - x^2 (x from -5 to
 * 5), lets you drag any point up or down (its x never changes) and add a point
 * by pressing near the curve, and draws three graphs from the same points: the
 * spline S, its derivative S', and the integral of S from the first point to x.
 *
 * The spline is the natural cubic spline: piecewise cubic, with the value, the
 * slope and the curvature matching at every interior point, and zero curvature
 * at the two ends. Its second derivatives M at the interior points solve
 *
 *   h[i-1] M[i-1]/6 + (h[i-1] + h[i]) M[i]/3 + h[i] M[i+1]/6
 *       = (y[i+1] - y[i])/h[i] - (y[i] - y[i-1])/h[i-1],
 *
 * with M at the two ends taken as 0 and h[i] = x[i+1] - x[i]. That is exactly
 * the system CubicSpline.Resolve builds in the applet. On the interval
 * [x[i], x[i+1]], with A = (x[i+1] - x)/h and B = (x - x[i])/h:
 *
 *   S(x)   = A y[i] + B y[i+1] + ((A^3 - A) M[i] + (B^3 - B) M[i+1]) h^2 / 6
 *   S'(x)  = (y[i+1] - y[i])/h - (M[i+1] - M[i]) h/6
 *            + h (M[i+1] B^2 - M[i] A^2) / 2
 *   S''(x) = A M[i] + B M[i+1]
 *
 * and the integral over [x[i], x] is the exact antiderivative of that cubic.
 *
 * This file is the maths and nothing else: no document, no window, no storage.
 * It defines one global, SplineTestCore. Coordinates are the graph's own
 * numbers (x across, y as a value); the page maps them to the picture, with the
 * applet's convention that a larger y is drawn lower.
 */
const SplineTestCore = (() => {
  const POINT_COUNT = 11;
  const X_FIRST = -5;
  const X_STEP = 1;
  const Y_VERTEX = 25 / 3;

  /** The applet's opening picture: eleven points on y = 25/3 - x^2. */
  function start() {
    const points = [];
    for (let i = 0; i < POINT_COUNT; i++) {
      const x = X_FIRST + i * X_STEP;
      points.push({ x, y: Y_VERTEX - x * x });
    }
    return { points };
  }

  const firstX = (pos) => pos.points[0].x;
  const lastX = (pos) => pos.points[pos.points.length - 1].x;

  /**
   * CubicSpline.FindInterval: the index i with x[i] <= x < x[i+1] (or the first
   * or last interval for x outside the points), by the applet's own bisection.
   */
  function findInterval(pos, x) {
    const p = pos.points;
    let lo = 0;
    let hi = p.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (p[mid].x > x) hi = mid;
      else lo = mid;
    }
    return lo;
  }

  /**
   * The second derivatives M[0..n-3] at the interior points, solving the
   * tridiagonal system above. (The applet's Tridiagonal fails on a one-row
   * system, i.e. a three-point spline; solveTridiagonal handles it.)
   */
  function secondDerivatives(pos) {
    const p = pos.points;
    const N = p.length - 1;
    if (N < 2) return [];
    const h = new Array(N);
    for (let i = 0; i < N; i++) h[i] = p[i + 1].x - p[i].x;
    const diag = new Array(N - 1);
    const lower = new Array(N - 1);
    const upper = new Array(N - 1);
    for (let i = 0; i < N - 1; i++) {
      diag[i] = (h[i] + h[i + 1]) / 3;
      lower[i] = h[i + 1] / 6;
      upper[i] = h[i + 1] / 6;
    }
    const rhs = new Array(N - 1);
    for (let i = 0; i < N - 1; i++) {
      rhs[i] = (p[i + 2].y - p[i + 1].y) / h[i + 1] - (p[i + 1].y - p[i].y) / h[i];
    }
    return solveTridiagonal(lower, diag, upper, rhs);
  }

  /**
   * Tridiagonal.FindLU + Solve, with the one-row case done properly: LU with
   * A[0] = diag[0], A[i] = diag[i] - lower[i-1] C[i-1], C[i] = upper[i]/A[i],
   * then forward and back substitution.
   */
  function solveTridiagonal(lower, diag, upper, rhs) {
    const n = diag.length;
    if (n === 0) return [];
    const A = new Array(n);
    const C = new Array(n - 1);
    A[0] = diag[0];
    if (n > 1) C[0] = upper[0] / A[0];
    for (let i = 1; i < n; i++) {
      A[i] = diag[i] - lower[i - 1] * C[i - 1];
      if (i < n - 1) C[i] = upper[i] / A[i];
    }
    const y = new Array(n);
    y[0] = rhs[0] / A[0];
    for (let i = 1; i < n; i++) y[i] = (rhs[i] - lower[i - 1] * y[i - 1]) / A[i];
    for (let i = n - 2; i >= 0; i--) y[i] -= C[i] * y[i + 1];
    return y;
  }

  /** The interval containing x, and the pieces every formula below shares. */
  function pieces(pos, x) {
    const p = pos.points;
    const M = secondDerivatives(pos);
    const I = findInterval(pos, x);
    const h = p[I + 1].x - p[I].x;
    const A = (p[I + 1].x - x) / h;
    const B = (x - p[I].x) / h;
    const M0 = I === 0 ? 0 : M[I - 1];
    const M1 = I > p.length - 3 ? 0 : M[I];
    return { p, I, h, A, B, M0, M1, y0: p[I].y, y1: p[I + 1].y };
  }

  /** CubicSpline.Value: the spline's y at x. */
  function value(pos, x) {
    if (pos.points.length < 2) return 0;
    const { h, A, B, M0, M1, y0, y1 } = pieces(pos, x);
    return A * y0 + B * y1 + ((((A * A * A - A) * M0 + (B * B * B - B) * M1) * h * h) / 6);
  }

  /** CubicSpline.Derivative: the spline's slope at x. */
  function derivative(pos, x) {
    if (pos.points.length < 2) return 0;
    const { h, A, B, M0, M1, y0, y1 } = pieces(pos, x);
    return (y1 - y0) / h - ((M1 - M0) * h) / 6 + (h / 2) * (M1 * B * B - M0 * A * A);
  }

  /** The spline's curvature at x (the applet's dead SecondDerivatve forgot a factor). */
  function secondDerivative(pos, x) {
    if (pos.points.length < 2) return 0;
    const { A, B, M0, M1 } = pieces(pos, x);
    return A * M0 + B * M1;
  }

  /** CubicSpline.FillIntegralArray: the area from the first point to each point. */
  function integralPrefix(pos) {
    const p = pos.points;
    const n = p.length;
    const M = secondDerivatives(pos);
    const In = new Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
      const h = p[i + 1].x - p[i].x;
      const M0 = i === 0 ? 0 : M[i - 1];
      const M1 = i > n - 3 ? 0 : M[i];
      const area = (h * (p[i + 1].y + p[i].y)) / 2 - (h * h * h * (M0 + M1)) / 24;
      In[i] = (i > 0 ? In[i - 1] : 0) + area;
    }
    return In;
  }

  /** CubicSpline.Integral: the area from the first point to x. */
  function integral(pos, x, prefix) {
    if (pos.points.length < 2) return 0;
    const In = prefix || integralPrefix(pos);
    const p = pos.points;
    const n = p.length;
    const I = findInterval(pos, x);
    if (I >= n - 1) return In[n - 2];
    const M = secondDerivatives(pos);
    const h = p[I + 1].x - p[I].x;
    const A = (p[I + 1].x - x) / h;
    const B = (x - p[I].x) / h;
    const A2 = A * A;
    const B2 = B * B;
    const M0 = I === 0 ? 0 : M[I - 1];
    const M1 = I > n - 3 ? 0 : M[I];
    let r = I > 0 ? In[I - 1] : 0;
    r += (h * h * h * (M1 * B2 * B2 - M0 * A2 * A2)) / 24;
    r += (h * (p[I + 1].y * B2 - p[I].y * A2)) / 2;
    r -= (h * h * h * (M1 * B2 - M0 * A2)) / 12;
    r += (h * p[I].y) / 2;
    r -= (h * h * h * M0) / 24;
    return r;
  }

  /**
   * The tangent line where it is drawn: on the spline it has the spline's
   * slope; on the integral graph it has the spline's height, because the
   * integral's slope is the function it accumulates.
   */
  function tangent(pos, x, curve) {
    if (curve === "integral") return { x, y: integral(pos, x), slope: value(pos, x) };
    return { x, y: value(pos, x), slope: derivative(pos, x) };
  }

  /** The position with point `index` at the new y; its x never changes. */
  function movePoint(pos, index, y) {
    const points = pos.points.map((p, i) => (i === index ? { x: p.x, y } : p));
    return { points };
  }

  /** MMover.IsHit: the last point within the box, or -1. */
  function hitPoint(pos, x, y, dx, dy) {
    for (let i = pos.points.length - 1; i >= 0; i--) {
      const p = pos.points[i];
      if (Math.abs(x - p.x) < dx && Math.abs(y - p.y) < dy) return i;
    }
    return -1;
  }

  /**
   * CubicSpline.CloseEnough: when (x, y) is within `threshold` of the curve and
   * safely between two points, insert a point there and return the new
   * position with its index; otherwise null. (The applet also inserted
   * outside the end points, which left the points out of order.)
   */
  function addPointNear(pos, x, y, threshold, minGap) {
    const p = pos.points;
    const I = findInterval(pos, x);
    if (!(x > p[I].x + minGap && x < p[I + 1].x - minGap)) return null;
    if (Math.abs(value(pos, x) - y) >= threshold) return null;
    const points = p.slice();
    points.splice(I + 1, 0, { x, y });
    return { pos: { points }, index: I + 1 };
  }

  return {
    POINT_COUNT,
    X_FIRST,
    X_STEP,
    Y_VERTEX,
    start,
    firstX,
    lastX,
    findInterval,
    secondDerivatives,
    value,
    derivative,
    secondDerivative,
    integralPrefix,
    integral,
    tangent,
    movePoint,
    hitPoint,
    addPointNear,
  };
})();
