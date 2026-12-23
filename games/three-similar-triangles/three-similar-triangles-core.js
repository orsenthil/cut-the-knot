"use strict";

/*
 * Three Similar Triangles, from Alexander Bogomolny's applet
 * ThreeSimilarTriangles (generalization and synthetic proof by Nathan Bowler).
 *
 * Take three points A, B, C on a straight line and a point X off the line.
 * Build triangle BCY directly similar to ABX (same orientation), and then
 * triangle XYZ oppositely similar to ABX (reversed orientation, with X, Y
 * corresponding to A, B). Then Z always lands on the line through A, B, C.
 *
 * In complex coordinates with A, B, C on the real axis and shape ratio
 * lambda = (X - A) / (B - A), direct similarity gives Y = B + lambda (C - B)
 * and opposite similarity gives Z = X + conj(lambda) (Y - X). Expanding yields
 * Z = A + (2 Re(lambda) - |lambda|^2)(B - A) + |lambda|^2 (C - B), which is
 * purely real — so Z lies on line ABC for every placement of A, B, C and X
 * (with A != B and X off the line). Moreover B, X, Y, Z are always concyclic.
 *
 * The construction transcribes ThreeSimilarTrianglesCanvas:
 * init() places A, B, C on y = floor(6H/7) and X above AB; UpgradePointsV()
 * keeps A, B, C on a shared horizontal line when any of them is dragged;
 * FindApex(P, Q, dir) rotates the base rays by the signed base angles of ABX
 * (multiplied by dir = +1 for BCY and dir = -1 for XYZ) and intersects them.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ThreeSimilarTrianglesCore, so the page loads it with
 * a plain <script> and the logic test loads it in Node. The position is plain
 * data, so it can be saved and handed to the tutor as it is.
 */
const ThreeSimilarTrianglesCore = (() => {
  // From ThreeSimilarTriangles.getParameterInfo(): "(400 seems optimal)" x "(250 seems optimal)".
  const APPLET = { width: 400, height: 250, hitRadius: 5, margin: 4 };
  const EPS = 1e-9;

  const pt = (x, y) => ({ x, y });
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Twice the signed area of triangle (a, b, c) in standard screen coordinates. */
  function signedArea2(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /**
   * Signed angle from ray (origin -> p) to ray (origin -> q), in (-PI, PI].
   * Matches GeoSDoub.ComputeSignedAngle(origin, p, q) in orientation and value.
   */
  function signedAngle(origin, p, q) {
    const ux = p.x - origin.x, uy = p.y - origin.y;
    const vx = q.x - origin.x, vy = q.y - origin.y;
    return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  }

  /**
   * Rotate point q about center p by dir * theta radians.
   * Matches GeoSDoub.Rotate(p, q, theta, dir).
   */
  function rotate(p, q, theta, dir) {
    const a = dir * theta;
    const c = Math.cos(a), s = Math.sin(a);
    const dx = q.x - p.x, dy = q.y - p.y;
    return pt(p.x + c * dx - s * dy, p.y + s * dx + c * dy);
  }

  /** Intersection of infinite lines (a, b) and (c, d), or null if parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    const res = pt(a.x + rx * t, a.y + ry * t);
    if (!Number.isFinite(res.x) || !Number.isFinite(res.y)) return null;
    return res;
  }

  /**
   * ThreeSimilarTrianglesCanvas.FindApex(P, Q, dir):
   * Build the apex of a triangle on base PQ similar to triangle ABX, with
   * P corresponding to A and Q corresponding to B. dir = +1 preserves
   * orientation; dir = -1 reverses it.
   */
  function findApex(A, B, X, P, Q, dir) {
    if (distance(P, Q) < 0.1) return pt(P.x, P.y);
    if (distance(A, B) < 0.1) return null;
    if (Math.abs(signedArea2(A, B, X)) < 1e-6) return null;
    const angleA = signedAngle(A, B, X);
    const angleB = signedAngle(B, A, X);
    const r1 = rotate(P, Q, angleA, dir);
    const r2 = rotate(Q, P, angleB, dir);
    return lineIntersection(P, r1, Q, r2);
  }

  /** Circumcircle of three non-collinear points, or null if collinear. */
  function circumcircle(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!(Math.abs(d) >= EPS)) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    const center = pt(
      (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
      (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d
    );
    const radius = (distance(center, a) + distance(center, b) + distance(center, c)) / 3;
    if (!Number.isFinite(radius) || radius > 1e6) return null;
    return { center, radius };
  }

  /** Unsigned interior angles (in radians) of triangle (p, q, r) at p, q, r. */
  function triangleAngles(p, q, r) {
    const a = Math.abs(signedAngle(p, q, r));
    const b = Math.abs(signedAngle(q, p, r));
    const c = Math.abs(signedAngle(r, p, q));
    return [a, b, c];
  }

  /**
   * Initial positions from ThreeSimilarTrianglesCanvas.init() for 400 x 250:
   * yLine = floor(6H / 7) = 214,
   * A = (floor(W / 6), yLine), B = (floor(15W / 36), yLine), C = (floor(3W / 4), yLine),
   * X = ((2 A.x + 3 B.x) / 5, 2 yLine / 3).
   */
  function start() {
    const yLine = Math.floor((APPLET.height * 6) / 7);
    const A = pt(Math.floor(APPLET.width / 6), yLine);
    const B = pt(Math.floor((APPLET.width * 15) / 36), yLine);
    const C = pt(Math.floor((APPLET.width * 3) / 4), yLine);
    const X = pt((2 * A.x + 3 * B.x) / 5, (yLine * 2) / 3);
    return {
      A, B, C, X,
      showNames: true,
      showHint: false,
    };
  }

  /**
   * Move one of the four draggable points A, B, C, X inside the canvas.
   * Dragging A, B, or C vertically shifts the shared horizontal line ABC
   * (matching ThreeSimilarTrianglesCanvas.UpgradePointsV).
   */
  function withPoint(state, name, p) {
    if (!/^[ABCX]$/.test(name)) return state;
    const q = pt(
      clamp(p.x, APPLET.margin, APPLET.width - APPLET.margin),
      clamp(p.y, APPLET.margin, APPLET.height - APPLET.margin)
    );
    if (name === "X") {
      return { ...state, X: q };
    }
    const y = q.y;
    return {
      ...state,
      A: name === "A" ? q : pt(state.A.x, y),
      B: name === "B" ? q : pt(state.B.x, y),
      C: name === "C" ? q : pt(state.C.x, y),
    };
  }

  /** The two checkboxes of ThreeSimilarTrianglesPanel: Show names, Show hint. */
  function withFlag(state, flag, on) {
    if (flag !== "showNames" && flag !== "showHint") return state;
    return { ...state, [flag]: Boolean(on) };
  }

  /** Compute Y, Z, the cyclic circle BXYZ, and geometric diagnostics. */
  function compute(state) {
    const { A, B, C, X } = state;
    const lineY = A.y;
    const abDist = distance(A, B);
    const bcDist = distance(B, C);
    const xOffLine = Math.abs(X.y - lineY);

    const Y = xOffLine < 0.5 ? null : findApex(A, B, X, B, C, 1);
    const Z = Y ? findApex(A, B, X, X, Y, -1) : null;

    if (!Y || !Z) {
      return {
        A, B, C, X, Y, Z,
        lineY,
        valid: false,
        reason: abDist < 0.1 ? "AB-coincident" : "X-on-line",
        cyclicCircle: null,
        angles: null,
        collinearError: null,
        bBetweenAC: (A.x - B.x) * (C.x - B.x) <= 0,
      };
    }

    const cyclicCircle = circumcircle(B, X, Y);
    const angles = {
      ABX: triangleAngles(A, B, X),
      BCY: triangleAngles(B, C, Y),
      XYZ: triangleAngles(X, Y, Z),
      XBY: Math.abs(signedAngle(B, X, Y)),
    };

    return {
      A, B, C, X, Y, Z,
      lineY,
      valid: true,
      reason: bcDist < 0.1 ? "BC-coincident" : null,
      cyclicCircle,
      angles,
      collinearError: Math.abs(Z.y - lineY),
      bBetweenAC: (A.x - B.x) * (C.x - B.x) <= 0,
    };
  }

  return {
    APPLET, start, withPoint, withFlag, compute,
    findApex, signedAngle, rotate, lineIntersection,
    circumcircle, signedArea2, triangleAngles, distance, midpoint,
  };
})();
