"use strict";

/*
 * Parallel Chords — the geometry behind Alexander Bogomolny's Java applet
 * ParallelChords (cut-the-knot.org/Curriculum/Geometry/ParallelChords.shtml;
 * the page still embeds the applet).
 *
 * Six points ride on one circle. Chords AB and CD are kept parallel, and P, Q
 * are two more points on the circle. X = BP ∩ CQ and Y = AQ ∩ DP; the page
 * asks us to prove XY || AB || CD. The applet also computes Z = AB ∩ CD, the
 * third vertex of Pascal's hexagram ABPDCQ: Z, X and Y are collinear.
 *
 * This is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them. The
 * construction follows the applet's Compute(), UpdatePoint(),
 * GeoSDoub.Intersect() and GeoSDoub.IntersectX/Y() bytecode, including its
 * pixel-scale |determinant| < 1 parallel test and its "other intersection"
 * choice. The exact variants are exported for the logic test's claims.
 */

const ParallelChordsCore = (() => {
  // The applet's getParameterInfo suggests WIDTH=400, HEIGHT=300. Its init()
  // puts the circle at (w/2, h/2) with radius 0.3*min(w/2, h/2).
  const WIDTH = 400;
  const HEIGHT = 300;
  const CENTRE = { x: WIDTH / 2, y: HEIGHT / 2 };
  const RADIUS = 0.3 * Math.min(WIDTH / 2, HEIGHT / 2);
  const PARALLEL_EPS = 1;   // GeoSDoub.Intersect and Intersect(line, circle)

  // init(): A at 4π/3, B at 8π/5, C at π, D at 0, Q at π/3, P at 2π/3.
  // CreatePointOnCircle uses (cx + r cos t, cy + r sin t) with y downward.
  const ANGLES = {
    A: 4.1887902047863905,
    B: 5.026548245743669,
    C: Math.PI,
    D: 0,
    Q: Math.PI / 3,
    P: (2 * Math.PI) / 3,
  };
  // SetPoint() is called in this order; the panel adds checkboxes in the
  // order hold, names (after a "Show" label), hint.
  const HANDLES = ["A", "B", "C", "D", "Q", "P"];
  const OPTIONS = ["hold", "names", "hint"];
  const LINES = ["AB", "CD", "XY"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const circlePoint = (t) => ({
    x: CENTRE.x + RADIUS * Math.cos(t),
    y: CENTRE.y + RADIUS * Math.sin(t),
  });

  /** CTKMoveableDoub.UpdateLocation: radial projection onto the circle. */
  function onCircle(p) {
    if (!finite(p)) return null;
    const v = sub(p, CENTRE);
    const d = Math.hypot(v.x, v.y);
    if (d < 1e-12) return null;          // the applet would divide by zero
    return add(CENTRE, mul(v, RADIUS / d));
  }

  /** DoubCircle.Tangent: the direction of the tangent at a point of the circle. */
  function tangentAt(p) {
    return { x: p.x + (CENTRE.y - p.y), y: p.y - (CENTRE.x - p.x) };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return { x: NaN, y: NaN };
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return null;
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.IntersectX(line, circle): solve x = m*y + c on the circle. */
  function intersectX(p, q) {
    const m = (p.x - q.x) / (p.y - q.y);
    const c = q.x - m * q.y;
    const a = m * m + 1;
    const b = m * (c - CENTRE.x) - CENTRE.y;
    const k = CENTRE.y * CENTRE.y + (c - CENTRE.x) * (c - CENTRE.x) - RADIUS * RADIUS;
    const disc = b * b - a * k;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-b + root) / a, y2 = (-b - root) / a;
    return [{ x: m * y1 + c, y: y1 }, { x: m * y2 + c, y: y2 }];
  }

  /** GeoSDoub.IntersectY(line, circle): solve y = m*x + c on the circle. */
  function intersectY(p, q) {
    const m = (p.y - q.y) / (p.x - q.x);
    const c = q.y - m * q.x;
    const a = m * m + 1;
    const b = m * (c - CENTRE.y) - CENTRE.x;
    const k = CENTRE.x * CENTRE.x + (c - CENTRE.y) * (c - CENTRE.y) - RADIUS * RADIUS;
    const disc = b * b - a * k;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x1 = (-b + root) / a, x2 = (-b - root) / a;
    return [{ x: x1, y: m * x1 + c }, { x: x2, y: m * x2 + c }];
  }

  /** GeoSDoub.Intersect(line, circle), including its two slope cut-offs. */
  function lineCircle(p, q) {
    if (Math.abs(p.y - q.y) > PARALLEL_EPS) return intersectX(p, q);
    if (Math.abs(p.x - q.x) > PARALLEL_EPS) return intersectY(p, q);
    return null;
  }

  /** ParallelChordsCanvas.Other: the intersection more than 1 away. */
  function other(anchor, points) {
    if (!points || points.length < 2) return null;
    return dist(anchor, points[0]) > PARALLEL_EPS ? points[0] : points[1];
  }

  /**
   * ParallelChordsCanvas.UpdatePoint(p, moved, anchor, target): draw through
   * `anchor` a line parallel to `p moved`, and move `target` to the other end
   * of its chord. This is how the applet keeps AB || CD.
   */
  function updatePoint(p, moved, anchor, target) {
    if (!finite(p) || !finite(moved) || !finite(anchor) || !target) return false;
    // GeoSDoub.GetParallelTo(anchor, p, moved) = anchor + 100*(p - moved).
    const direction = add(anchor, mul(sub(p, moved), 100));
    const point = other(anchor, lineCircle(anchor, direction));
    if (!point || !finite(point)) return false;  // applet: NullPointerException
    target.x = point.x;
    target.y = point.y;
    return true;
  }

  /* ------------------------------------------------------------- positions */

  /** The opening picture, with the applet's three checkbox defaults. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of HANDLES) s[name] = circlePoint(ANGLES[name]);
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = onCircle(o[name]) || s[name];
    }
    // init() calls UpdatePoint(A,B,C,D) before placing Q and P, so D is
    // adjusted to make AB parallel to CD even with the untouched angles.
    updatePoint(s.A, s.B, s.C, s.D);
    s.hold = typeof o.hold === "boolean" ? o.hold : true;
    s.names = typeof o.names === "boolean" ? o.names : false; // ShowNames != "1"
    s.hint = typeof o.hint === "boolean" ? o.hint && s.hold : false;
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /** The moves a player can make: six points on the circle, three switches, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /**
   * The position after a move, or null if the move is not allowed. A drag
   * first snaps to the circle; with "hold chords parallel" on, dragging A or
   * B moves D and dragging C or D moves B, exactly as mouseDragged() does.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = onCircle(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
      if (next.hold) {
        // A or B moves D; C or D moves B. The direction is the same line, so
        // the mouseReleased() variant that swaps D and C gives the same result.
        let ok;
        if (m.name === "A") ok = updatePoint(next.A, next.B, next.C, next.D);
        else if (m.name === "B") ok = updatePoint(next.B, next.A, next.C, next.D);
        else if (m.name === "C") ok = updatePoint(next.C, next.D, next.A, next.B);
        else if (m.name === "D") ok = updatePoint(next.D, next.C, next.A, next.B);
        if (ok === false) return null;
      }
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
      // itemStateChanged(): turning "hold chords parallel" off disables and
      // unchecks "hint"; with it off the hint cannot be switched back on.
      if (!next.hold) next.hint = false;
      if (m.key === "hint" && !next.hold) return null;
    } else if (m.type === "reset") {
      // The applet has no reset button; this page's New picture restores the
      // opening points and switches, as a convenience.
      next = start({
        hold: state.hold, names: state.names, hint: state.hint,
      });
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* ---------------------------------------------------------- the geometry */

  /** ParallelChordsCanvas.Compute(): the four lines and the three crossings. */
  function compute(s) {
    const ab = dist(s.A, s.B) > PARALLEL_EPS
      ? { name: "AB", a: s.A, b: s.B }
      : { name: "AB", a: s.A, b: tangentAt(s.A), tangent: true };
    const cd = dist(s.C, s.D) > PARALLEL_EPS
      ? { name: "CD", a: s.C, b: s.D }
      : { name: "CD", a: s.C, b: tangentAt(s.C), tangent: true };
    const X = intersect(s.B, s.P, s.C, s.Q);
    const Y = intersect(s.D, s.P, s.A, s.Q);
    const Z = intersect(s.A, s.B, s.C, s.D); // the unmodified endpoints
    const xy = { name: "XY", a: X, b: Y };
    return {
      AB: ab, CD: cd, XY: xy,
      X, Y, Z,
      xNan: !finite(X), yNan: !finite(Y), zNan: !finite(Z),
      lines: [ab, cd, xy],
    };
  }

  /** Exact crossings, for measuring the page's claims without pixel cut-offs. */
  function exact(s) {
    return {
      X: intersectExact(s.B, s.P, s.C, s.Q),
      Y: intersectExact(s.D, s.P, s.A, s.Q),
      Z: intersectExact(s.A, s.B, s.C, s.D),
    };
  }

  /** The (unsigned) angle at v between rays to p and q, in radians. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (!la || !lb) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (la * lb))));
  }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** |sin of the angle| between two directions: zero exactly when parallel. */
  function parallelResidual(a, b, c, d) {
    const u = sub(b, a), v = sub(d, c);
    const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
    if (!lu || !lv) return Infinity;
    return Math.abs(cross(u, v)) / (lu * lv);
  }

  /** residuals() is the independent measurement used by the logic test. */
  function residuals(s) {
    const e = exact(s);
    const scale = RADIUS;
    const xyParallel = e.X && e.Y
      ? parallelResidual(e.X, e.Y, s.A, s.B) / scale : Infinity;
    const cdParallel = e.X && e.Y
      ? parallelResidual(e.X, e.Y, s.C, s.D) / scale : Infinity;
    const pascal = e.X && e.Y && e.Z
      ? distanceToLine(e.Y, e.X, e.Z) / scale : Infinity;
    const angles = {
      AQC: angleAt(s.Q, s.A, s.C),
      BPD: angleAt(s.P, s.B, s.D),
      CQP: angleAt(s.Q, s.C, s.P),
      CDP: angleAt(s.D, s.C, s.P),
      XYP: e.X && e.Y ? angleAt(e.Y, e.X, s.P) : NaN,
      XQP: angleAt(s.Q, e.X, s.P),
    };
    return { exact: e, xyParallel, cdParallel, pascal, angles, scale };
  }

  return {
    WIDTH, HEIGHT, CENTRE, RADIUS, PARALLEL_EPS, ANGLES,
    HANDLES, OPTIONS, LINES,
    start, legalMoves, move, result, compute, exact, residuals,
    updatePoint, onCircle, circlePoint, tangentAt,
    intersect, intersectExact, intersectX, intersectY, lineCircle, other,
    angleAt, distanceToLine, parallelResidual,
    add, sub, mul, dot, cross, dist, finite,
  };
})();
