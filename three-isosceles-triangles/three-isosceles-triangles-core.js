"use strict";

/*
 * Three Isosceles Triangles, from Alexander Bogomolny's applet
 * ThreeIsoscelesTriangles.
 *
 * Three points A, B, C lie on a horizontal line, and X lies on the
 * perpendicular bisector of AB so triangle ABX is isosceles with apex X.
 * A second isosceles triangle BCY is built on BC with the same apex angle
 * and orientation as ABX, and a third isosceles triangle XYZ is built on XY
 * with the same apex angle and the opposite orientation. The apex Z always
 * lands back on the line through A, B, and C.
 *
 * The construction transcribes ThreeIsoscelesTrianglesCanvas.FindApex:
 * measure the signed base angle at A from AB to AX, rotate each side of the
 * new base by +theta and -theta, and intersect the two rays. In complex
 * numbers with c = 1/2 + k*i, X = (1-c)A + cB, Y = (1-c)B + cC and
 * Z = (1-c)Y + cX = (1/4 + k^2)A + (1/2 - 2k^2)B + (1/4 + k^2)C, a real
 * affine combination of A, B, C.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, ThreeIsoscelesTrianglesCore, so the page
 * loads it with a plain <script> and the logic test loads it in Node. The
 * position is plain data, so it can be saved and handed to the tutor as it is.
 */
const ThreeIsoscelesTrianglesCore = (() => {
  // Applet's getParameterInfo(): WIDTH 400, HEIGHT 250; hit radius 5 in SetPoint.
  const APPLET = { width: 400, height: 250, hitRadius: 5, margin: 8 };
  const EPS = 1e-9;
  const MIN_DIST = 0.1; // FindApex returns null when base length < 0.1

  const pt = (x, y) => ({ x, y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /**
   * Signed angle at p from ray p->q to ray p->r, in (-PI, PI].
   * Matches GeoSDoub.ComputeSignedAngle(p, q, r).
   */
  function signedAngle(p, q, r) {
    const ux = q.x - p.x, uy = q.y - p.y;
    const vx = r.x - p.x, vy = r.y - p.y;
    return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  }

  /**
   * Unsigned angle at v between rays v->p and v->q, in [0, PI].
   */
  function unsignedAngle(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const vx = q.x - v.x, vy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (nu < EPS || nv < EPS) return null;
    const cos = clamp((ux * vx + uy * vy) / (nu * nv), -1, 1);
    return Math.acos(cos);
  }

  /**
   * Rotate point q around pivot p by dir * theta radians.
   * Matches GeoSDoub.Rotate(p, q, theta, dir).
   */
  function rotate(p, q, theta, dir) {
    const a = dir * theta;
    const c = Math.cos(a), s = Math.sin(a);
    const dx = q.x - p.x, dy = q.y - p.y;
    return pt(p.x + dx * c - dy * s, p.y + dx * s + dy * c);
  }

  /**
   * Intersection of line(p, q) and line(r, s), or null if parallel.
   * Matches GeoSDoub.Intersect(p, q, r, s).
   */
  function intersect(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
    const det = a * e - b * d;
    if (!(Math.abs(det) >= EPS)) return null;
    return pt((b * f - c * e) / det, (c * d - a * f) / det);
  }

  /**
   * ThreeIsoscelesTrianglesCanvas.FindApex(P, Q): construct the apex of an
   * isosceles triangle on base PQ directly similar to ABX.
   */
  function findApex(A, B, X, P, Q) {
    if (distance(P, Q) < MIN_DIST || distance(A, B) < MIN_DIST) return null;
    const theta = signedAngle(A, B, X);
    const r1 = rotate(P, Q, theta, 1);
    const r2 = rotate(Q, P, theta, -1);
    const apex = intersect(P, r1, Q, r2);
    if (!apex) return null;
    if (!Number.isFinite(apex.x) || !Number.isFinite(apex.y)) return null;
    if (apex.x === 0 && apex.y === 0) return null;
    return apex;
  }

  /**
   * Starting configuration from ThreeIsoscelesTrianglesCanvas.init() for
   * WIDTH=400, HEIGHT=250.
   */
  function start() {
    const { width: w, height: h } = APPLET;
    const y = Math.floor((h * 6) / 7);
    const A = pt(Math.floor(w / 6), y);
    const B = pt(Math.floor((w * 15) / 36), y);
    const C = pt(Math.floor((w * 3) / 4), y);
    const X = pt((A.x + B.x) / 2, (y * 2) / 3);
    return {
      A,
      B,
      C,
      X,
      showNames: false,
      showHint: false,
    };
  }

  /**
   * Move one of the four draggable points (A, B, C, or X).
   * Faithful to UpgradePoints and UpgradeX:
   * - Moving A, B, or C moves the horizontal line so A.y = B.y = C.y,
   *   and keeps X.x = (A.x + B.x) / 2.
   * - Moving X moves only X.y; X.x stays locked to (A.x + B.x) / 2.
   */
  function withPoint(state, name, p) {
    if (!/^[ABCX]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    let A = pt(state.A.x, state.A.y);
    let B = pt(state.B.x, state.B.y);
    let C = pt(state.C.x, state.C.y);
    let X = pt(state.X.x, state.X.y);

    if (name === "A") {
      A = q;
      B.y = q.y;
      C.y = q.y;
    } else if (name === "B") {
      B = q;
      A.y = q.y;
      C.y = q.y;
    } else if (name === "C") {
      C = q;
      A.y = q.y;
      B.y = q.y;
    } else if (name === "X") {
      X.y = q.y;
    }
    X.x = (A.x + B.x) / 2;
    return Object.assign({}, state, { A, B, C, X });
  }

  /** Toggle one of the applet's two checkboxes ("showNames", "showHint"). */
  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showHint") return state;
    return Object.assign({}, state, { [flag]: Boolean(value) });
  }

  /**
   * Compute Y, Z and derived geometric quantities from the current state.
   * Matches ThreeIsoscelesTrianglesCanvas.Draw:
   *   Y = FindApex(B, C)
   *   Z = FindApex(Y, X)
   */
  function compute(state) {
    const { A, B, C, X } = state;
    const Y = findApex(A, B, X, B, C);
    const Z = Y ? findApex(A, B, X, Y, X) : null;
    const apexRad = unsignedAngle(X, A, B);
    const baseRad = unsignedAngle(A, B, X);
    const apexAngleDeg = apexRad === null ? null : (apexRad * 180) / Math.PI;
    const baseAngleDeg = baseRad === null ? null : (baseRad * 180) / Math.PI;
    const dxAB = B.x - A.x;
    const k = Math.abs(dxAB) >= MIN_DIST ? (X.y - A.y) / dxAB : null;
    const collinearError = Z ? Math.abs(Z.y - A.y) : null;
    const zInView = Boolean(
      Z &&
      Z.x >= 0 && Z.x <= APPLET.width &&
      Z.y >= 0 && Z.y <= APPLET.height
    );
    return {
      A,
      B,
      C,
      X,
      Y,
      Z,
      baseY: A.y,
      apexAngleDeg,
      baseAngleDeg,
      k,
      collinearError,
      zInView,
    };
  }

  /**
   * Complex linear combination (1 - c)P + cQ for complex c = { re, im }.
   */
  function complexCombine(P, Q, c) {
    const dx = Q.x - P.x, dy = Q.y - P.y;
    return pt(
      P.x + c.re * dx - c.im * dy,
      P.y + c.re * dy + c.im * dx
    );
  }

  return {
    APPLET,
    distance,
    midpoint,
    signedAngle,
    unsignedAngle,
    rotate,
    intersect,
    findApex,
    complexCombine,
    start,
    withPoint,
    withFlag,
    compute,
  };
})();
