"use strict";

/*
 * Three Point Iterations on a Circle, from Alexander Bogomolny's applet
 * ThreePointIterationsOnCircle (problem passed on by Prof. W. McWorter).
 *
 * Given a circle c and three points P, Q, R (inside or outside c), start at a
 * point X on c. Extend line XP to meet c again at X_P, extend X_P Q to meet c
 * at X_Q, and extend X_Q R to meet c at X_R. Define f(X) = X_R.
 *
 * Each single chord step X -> X_A is a projective involution of c (a Mobius
 * transformation of order 2). In stereographic parameter t = tan(theta / 2)
 * on the unit circle, X -> X_a has matrix
 *     M_a = [[a_y, a_x - 1], [a_x + 1, -a_y]],
 * with tr(M_a) = 0 and det(M_a) = 1 - |a|^2.
 *
 * Composing three steps gives M = M_r M_q M_p, whose trace and determinant are
 *     tr(M)  = 4 * Area_signed(PQR) / R^2,
 *     det(M) = (1 - OP^2 / R^2)(1 - OQ^2 / R^2)(1 - OR^2 / R^2).
 * The discriminant Delta = tr(M)^2 - 4 * det(M) decides whether f^n(X)
 * converges:
 *   - Delta > 0, tr != 0: hyperbolic (two fixed points on c, one attracting
 *     and one repelling); every orbit except the repelling fixed point
 *     converges to the attracting fixed point.
 *   - Delta = 0, det > 0: parabolic (one fixed point on c; every orbit
 *     converges to it).
 *   - Delta < 0: elliptic (no fixed points on c; orbits rotate around c
 *     forever and never converge).
 *   - Delta > 0, tr = 0 (det < 0): orientation-reversing involution (f^2 = id).
 *
 * This file is pure logic: no document, no window, no storage. It defines one
 * global, ThreePointIterationsOnCircleCore, so the page loads it with a plain
 * <script> and the logic test loads it in Node.
 */
const ThreePointIterationsOnCircleCore = (() => {
  // From ThreePointIterationsOnCircle.getParameterInfo(): "(400 will do)" x "(300 will do)".
  const APPLET = {
    width: 400,
    height: 300,
    radius: 100,
    center: { x: 200, y: 150 },
    margin: 12,
    maxSteps: 2000,
  };
  const CIRCLE = { center: APPLET.center, radius: APPLET.radius };
  const SHOW_MODES = ["last1", "last3", "last6"];
  const EPS = 1e-10;

  const pt = (x, y) => ({ x, y });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pointOnCircle = (cx, cy, r, angle) => pt(cx + r * Math.cos(angle), cy + r * Math.sin(angle));

  /** Clamp a free point (P, Q, R) inside the board viewBox with a small margin. */
  function clampToBoard(p) {
    return pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
  }

  /** Project any point radially onto the circle (defaults to angle 0 at the center). */
  function projectToCircle(p, circle) {
    const c = circle || CIRCLE;
    const dx = p.x - c.center.x;
    const dy = p.y - c.center.y;
    const len = Math.hypot(dx, dy);
    if (len < EPS) return pt(c.center.x + c.radius, c.center.y);
    return pt(c.center.x + (dx / len) * c.radius, c.center.y + (dy / len) * c.radius);
  }

  /**
   * Default opening state from ThreePointIterationsOnCircleCanvas.init() at 400x300.
   * The applet picks X at Math.random() * 2 * PI; we use a fixed starting angle
   * (0.35 rad) so the opening view and Reset are reproducible.
   */
  function start(opts) {
    const o = opts || {};
    const cx = APPLET.width / 2.1;
    const cy = APPLET.height / 2.3;
    const rSmall = APPLET.radius / 2;
    const angleX = typeof o.angleX === "number" ? o.angleX : 0.35;

    const P = o.P ? clampToBoard(o.P) : pointOnCircle(cx, cy, rSmall, Math.PI / 3);
    const Q = o.Q ? clampToBoard(o.Q) : pointOnCircle(cx, cy, rSmall, (7 * Math.PI) / 9);
    const R = o.R ? clampToBoard(o.R) : pointOnCircle(cx, cy, rSmall, (5 * Math.PI) / 3);
    const X = o.X ? projectToCircle(o.X, CIRCLE) : pointOnCircle(CIRCLE.center.x, CIRCLE.center.y, CIRCLE.radius, angleX);
    const steps = clamp(Math.floor(o.steps || 0), 0, APPLET.maxSteps);
    const showNames = o.showNames !== undefined ? Boolean(o.showNames) : true;
    const showWhich = SHOW_MODES.includes(o.showWhich) ? o.showWhich : "last1";

    return { P, Q, R, X, steps, showNames, showWhich };
  }

  function withPoint(state, name, p) {
    if (name === "P" || name === "Q" || name === "R") {
      return Object.assign({}, state, { [name]: clampToBoard(p) });
    }
    if (name === "X") {
      return Object.assign({}, state, { X: projectToCircle(p, CIRCLE) });
    }
    return state;
  }

  function addSteps(state, delta) {
    const n = clamp(state.steps + Math.floor(delta), 0, APPLET.maxSteps);
    return Object.assign({}, state, { steps: n });
  }

  function clearSteps(state) {
    return Object.assign({}, state, { steps: 0 });
  }

  function withOption(state, key, value) {
    if (key === "showNames") return Object.assign({}, state, { showNames: Boolean(value) });
    if (key === "showWhich" && SHOW_MODES.includes(value)) {
      return Object.assign({}, state, { showWhich: value });
    }
    return state;
  }

  /**
   * Second intersection of the line through Y (on circle) and pivot S with circle.
   * For |Y - C| = r and d = S - Y, |(Y - C) + t d|^2 = r^2 gives t = 0 (Y itself)
   * and t = -2 * ((Y - C) . d) / |d|^2. Re-normalizing onto the circle prevents
   * floating-point drift over long runs.
   */
  function stepThroughPoint(circle, Y, S) {
    const dx = S.x - Y.x;
    const dy = S.y - Y.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < EPS * EPS) return pt(Y.x, Y.y);
    const rx = Y.x - circle.center.x;
    const ry = Y.y - circle.center.y;
    const t = (-2 * (rx * dx + ry * dy)) / d2;
    return projectToCircle(pt(Y.x + t * dx, Y.y + t * dy), circle);
  }

  /** One full f(X) = X_R cycle (three chord steps through P, Q, R). */
  function applyF(circle, P, Q, R, X) {
    const xp = stepThroughPoint(circle, X, P);
    const xq = stepThroughPoint(circle, xp, Q);
    const xr = stepThroughPoint(circle, xq, R);
    return { xp, xq, xr };
  }

  /**
   * CTKGeometryPlus.DefineLine(a, b, c): the shortest segment containing all
   * three collinear points a, b, c (so lines through an exterior pivot reach it).
   */
  function spanningSegment(a, b, c) {
    const pts = [a, b, c];
    let best = [a, b];
    let bestD = -1;
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const d = distance(pts[i], pts[j]);
        if (d > bestD) {
          bestD = d;
          best = [pts[i], pts[j]];
        }
      }
    }
    return best;
  }

  /** 2x2 Mobius matrix M_a for stereographic parameter t = tan(theta / 2). */
  function involutionMatrix(circle, A) {
    const ax = (A.x - circle.center.x) / circle.radius;
    const ay = (A.y - circle.center.y) / circle.radius;
    return [
      [ay, ax - 1],
      [ax + 1, -ay],
    ];
  }

  function matMul(A, B) {
    return [
      [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
      [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
    ];
  }

  /** Convert an eigenvector [u, v] in RP^1 (t = u/v) to a point on the circle. */
  function eigenToPoint(circle, u, v) {
    const denom = u * u + v * v;
    if (denom < EPS * EPS) return null;
    const ux = (v * v - u * u) / denom;
    const uy = (2 * u * v) / denom;
    return pt(circle.center.x + circle.radius * ux, circle.center.y + circle.radius * uy);
  }

  /** Find an eigenvector [u, v] of 2x2 matrix M for real eigenvalue lambda. */
  function eigenvector(M, lambda) {
    const a = M[0][0] - lambda;
    const b = M[0][1];
    const c = M[1][0];
    const d = M[1][1] - lambda;
    if (Math.hypot(a, b) >= Math.hypot(c, d)) {
      return Math.hypot(a, b) > EPS ? [-b, a] : [1, 0];
    }
    return Math.hypot(c, d) > EPS ? [-d, c] : [0, 1];
  }

  /**
   * Exact projective classification of f = sigma_R o sigma_Q o sigma_P.
   * Returns regime, matrix, trace, determinant, discriminant, signed triangle
   * area, inside/outside counts, fixed points, and (for elliptic) rotation angle.
   */
  function classify(circle, P, Q, R) {
    const M = matMul(involutionMatrix(circle, R), matMul(involutionMatrix(circle, Q), involutionMatrix(circle, P)));
    const tr = M[0][0] + M[1][1];
    const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    const disc = tr * tr - 4 * det;
    const areaSigned = 0.5 * ((Q.x - P.x) * (R.y - P.y) - (Q.y - P.y) * (R.x - P.x));

    let insideCount = 0;
    let outsideCount = 0;
    let onCircleCount = 0;
    for (const A of [P, Q, R]) {
      const d = distance(A, circle.center);
      if (Math.abs(d - circle.radius) < 1e-6) onCircleCount++;
      else if (d < circle.radius) insideCount++;
      else outsideCount++;
    }

    const base = {
      matrix: M,
      tr,
      det,
      disc,
      areaSigned,
      insideCount,
      outsideCount,
      onCircleCount,
      orientationPreserving: det > 0,
      converges: false,
      fixedPoints: [],
      attracting: null,
      repelling: null,
      rotationAngle: null,
    };

    if (onCircleCount > 0 || Math.abs(det) < 1e-9) {
      return Object.assign(base, { regime: "singular" });
    }

    if (disc < -1e-9) {
      const cosHalf = clamp(Math.abs(tr) / (2 * Math.sqrt(det)), 0, 1);
      const rotationAngle = 2 * Math.acos(cosHalf);
      return Object.assign(base, { regime: "elliptic", converges: false, rotationAngle });
    }

    if (Math.abs(disc) <= 1e-9) {
      const lam = tr / 2;
      const ev = eigenvector(M, lam);
      const fp = eigenToPoint(circle, ev[0], ev[1]);
      return Object.assign(base, {
        regime: "parabolic",
        converges: true,
        fixedPoints: fp ? [fp] : [],
        attracting: fp,
      });
    }

    const s = Math.sqrt(disc);
    const lam1 = (tr + s) / 2;
    const lam2 = (tr - s) / 2;
    const ev1 = eigenvector(M, lam1);
    const ev2 = eigenvector(M, lam2);
    const p1 = eigenToPoint(circle, ev1[0], ev1[1]);
    const p2 = eigenToPoint(circle, ev2[0], ev2[1]);

    if (Math.abs(tr) <= 1e-9) {
      return Object.assign(base, {
        regime: "involution",
        converges: false,
        fixedPoints: [p1, p2].filter(Boolean),
      });
    }

    const p1Attract = Math.abs(lam1) > Math.abs(lam2);
    const attracting = p1Attract ? p1 : p2;
    const repelling = p1Attract ? p2 : p1;
    const regime = det > 0 ? "hyperbolic" : "reversing-hyperbolic";
    return Object.assign(base, {
      regime,
      converges: true,
      fixedPoints: [attracting, repelling].filter(Boolean),
      attracting,
      repelling,
    });
  }

  /** Compute all N chord steps, displayed points, and Mobius analysis. */
  function compute(state) {
    const pivots = [state.P, state.Q, state.R];
    const points = [state.X];
    const segments = [];
    let cur = state.X;

    for (let i = 1; i <= state.steps; i++) {
      const pivot = pivots[(i - 1) % 3];
      const next = stepThroughPoint(CIRCLE, cur, pivot);
      points.push(next);
      segments.push(spanningSegment(cur, next, pivot));
      cur = next;
    }

    const n = state.steps;
    const last = points[n];
    const shownPrimary = [];
    const shownSecondary = [];

    if (state.showWhich === "last1") {
      if (n >= 1) shownPrimary.push(n);
    } else if (state.showWhich === "last3") {
      for (let i = n; i >= Math.max(1, n - 2); i--) shownPrimary.push(i);
    } else if (state.showWhich === "last6") {
      for (let i = n; i >= Math.max(1, n - 2); i--) shownPrimary.push(i);
      for (let i = n - 3; i >= Math.max(1, n - 5); i--) shownSecondary.push(i);
    }

    const analysis = classify(CIRCLE, state.P, state.Q, state.R);
    const cycleStepDist = n >= 3 ? distance(points[n], points[n - 3]) : null;
    const showYLabel = n >= 1 && distance(state.X, last) > 10;

    return {
      circle: CIRCLE,
      points,
      segments,
      steps: n,
      last,
      shownPrimary,
      shownSecondary,
      analysis,
      cycleStepDist,
      showYLabel,
    };
  }

  return {
    APPLET,
    CIRCLE,
    SHOW_MODES,
    start,
    clampToBoard,
    projectToCircle,
    withPoint,
    addSteps,
    clearSteps,
    withOption,
    stepThroughPoint,
    applyF,
    spanningSegment,
    involutionMatrix,
    classify,
    compute,
    distance,
    pointOnCircle,
  };
})();
