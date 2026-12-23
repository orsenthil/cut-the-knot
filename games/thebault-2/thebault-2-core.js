"use strict";

/*
 * Thebault 2, from Alexander Bogomolny's applet Thebault2: a square ABCD with
 * equilateral triangles on the two sides at A. Their two free apices and the
 * far corner C form a third triangle; the surprise is that dragging either
 * apex to the right height makes that third triangle equilateral as well.
 *
 * The applet has one free slider. E (its name for the apex over AB) is fixed
 * in x and slides in y; F (the apex beside AD) is fixed in y and slides in x;
 * moving E sets F.x = A.x - E.y + A.y, and moving F sets the mirror equation.
 * A glides along the diagonal CA and resizes the square. The eyes in the
 * applet open when the angle at C is within 0.01 radians of 60 degrees.
 *
 * This file is only the geometry and the move rules: no document, no window,
 * no storage. It defines one global, Thebault2Core, so the browser page loads
 * it with a plain <script> and porting/check-thebault-2.mjs loads it in Node.
 * A position is plain data, so it can be saved and handed to the tutor as is.
 */
const Thebault2Core = (() => {
  const POINTS = ["A", "E", "F"];
  const TOLERANCE = 0.01; // the applet's Finished() test, in radians

  const copy = (p) => ({ x: p.x, y: p.y });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.ComputeAngle(v,p,q): the angle at v, by the cosine rule. */
  function angleAt(v, p, q) {
    const a = Math.sqrt(sqDist(v, p)), b = Math.sqrt(sqDist(v, q));
    if (!a || !b) return 0;
    const cos = (sqDist(v, p) + sqDist(v, q) - sqDist(p, q)) / (2 * a * b);
    return Math.acos(clamp(cos, -1, 1));
  }

  /** The position a new figure starts from, for a canvas of W by H units. */
  function start(options) {
    const o = options || {};
    const W = Number.isFinite(o.width) && o.width >= 40 ? Math.round(o.width) : 400;
    const H = Number.isFinite(o.height) && o.height >= 40 ? Math.round(o.height) : 300;
    // The applet: (int)((int)min(W/2,H/2) * 4 / 5).
    const s = Math.trunc(Math.trunc(Math.min(W / 2, H / 2)) * 4 / 5);
    const C = { x: s / 4, y: H - s / 4 };
    const B = { x: C.x, y: C.y - s };
    const D = { x: C.x + s, y: C.y };
    const A = { x: D.x, y: B.y };
    // E is pinned in x and free in y; F is pinned in y and free in x.
    const E = { x: (B.x + A.x) / 2, y: B.y - s / 2 };
    const F = { x: A.x + s / 2, y: A.y + s / 2 };
    return { W, H, C, A, E, F };
  }

  /** The derived corners, the triangle CEF and the applet's success test. */
  function compute(state) {
    const { C, A, E, F } = state;
    const B = { x: C.x, y: A.y };
    const D = { x: A.x, y: C.y };
    const CE = dist(C, E), CF = dist(C, F), EF = dist(E, F);
    const angle = angleAt(C, E, F);
    const orientation = Math.sign((E.x - C.x) * (F.y - C.y) - (E.y - C.y) * (F.x - C.x));
    return {
      C, A, B, D, E, F, CE, CF, EF,
      angle, orientation,
      side: A.x - C.x,
      finished: Math.abs(angle - Math.PI / 3) < TOLERANCE,
      equilateral: Math.abs(CE - CF) < 1e-9 && Math.abs(CE - EF) < 1e-9,
    };
  }

  /** True when the eyes are open (the applet's Finished() flag). */
  function finished(state) {
    return Math.abs(angleAt(state.C, state.E, state.F) - Math.PI / 3) < TOLERANCE;
  }

  /** GeoSDoub.NearestPoint: the projection of q onto the fixed diagonal CA. */
  function onDiagonal(state, q) {
    const C = state.C;
    const dx = 1, dy = -1; // the diagonal from C to the starting A
    const t = ((q.x - C.x) * dx + (q.y - C.y) * dy) / (dx * dx + dy * dy);
    return { x: C.x + dx * t, y: C.y + dy * t };
  }

  /**
   * Where a requested pointer position is allowed to go. This mirrors the
   * applet's Fix(1)/Fix(2)/RestrictToLine; the board bounds only keep a handle
   * on the picture, and do not change any of the geometry.
   */
  function clampPoint(state, name, raw) {
    if (name === "A") {
      const p = onDiagonal(state, raw);
      return {
        x: clamp(p.x, 0, state.W),
        y: clamp(p.y, 0, state.H),
      };
    }
    if (name === "E") return { x: state.E.x, y: clamp(raw.y, 0, state.H) };
    if (name === "F") return { x: clamp(raw.x, 0, state.W), y: state.F.y };
    throw new Error("unknown point " + name);
  }

  /**
   * The move rules from Thebault2Canvas.mouseDragged, with the pointer's
   * grab offset already removed. A move returns a new position.
   */
  function move(state, name, raw) {
    const p = clampPoint(state, name, raw);
    const next = {
      W: state.W, H: state.H,
      C: copy(state.C), A: copy(state.A), E: copy(state.E), F: copy(state.F),
    };
    if (name === "A") {
      next.A = p;
      // B.y = A.y, D.x = A.x; E.x and F.y follow the new side's midpoints.
      next.E.x = (state.C.x + p.x) / 2;
      next.F.y = (state.C.y + p.y) / 2;
    } else if (name === "E") {
      next.E = { x: state.E.x, y: p.y };
      next.F.x = state.A.x - p.y + state.A.y;
    } else if (name === "F") {
      next.F = { x: p.x, y: state.F.y };
      next.E.y = state.A.y - p.x + state.A.x;
    } else {
      throw new Error("unknown point " + name);
    }
    return next;
  }

  /** An illustration has no win or loss; the record explores it instead. */
  function result(state) {
    return null;
  }

  return {
    POINTS, TOLERANCE,
    start, compute, finished, onDiagonal, clampPoint, move, result,
    angleAt, dist,
  };
})();
