"use strict";

/*
 * Circles with Tangent Diameters — the geometry of Alexander Bogomolny's
 * applet IMO1984_4 (cut-the-knot.org/Curriculum/Geometry/IMO1984-4.shtml),
 * which illustrates Problem 4 of the 1984 IMO:
 *
 *   Let ABCD be a convex quadrilateral such that the line CD is tangent to
 *   the circle on AB as diameter. Prove that AB is tangent to the circle on
 *   CD as diameter if and only if BC and AD are parallel.
 *
 * O is the midpoint of AB and Q the midpoint of CD, so the two circles are
 * (O) with radius AB/2 and (Q) with radius CD/2.  R is the foot of the
 * perpendicular from O to CD, P the foot from Q to AB.  X is where CP meets
 * BR and Y where DP meets AR; the dotted line is XY.  The key idea is
 * Thales: when P really lies on (Q) and R on (O), the triangles ABR and CDP
 * are right, which makes PXRY a rectangle and puts X and Y on the radical
 * axis of the two circles.
 *
 * The applet's own guard is kept: if a foot comes within one pixel of the
 * circle it is a tangency point, the applet drops P or R (and X, Y), and the
 * "hint" checkbox is disabled.  So the construction, and the XY line, are
 * shown exactly when neither line is tangent to the other circle.
 *
 * This file is geometry and nothing else: no document, no window, no
 * storage.  It defines one global, Imo19844Core, and every function returns
 * fresh plain data, so a position can be saved and handed to the tutor.
 */

const Imo19844Core = (() => {
  // The page embeds the applet at 500 by 450; the drawing uses that space.
  const VIEW = { x: 0, y: 0, width: 500, height: 450 };
  // The applet lets a point reach the canvas edge; a margin keeps the handle
  // reachable with a finger or a mouse.
  const MARGIN = 12;
  const GUARD = 1;        // Canvas.Compute(): |radius - distance| < 1 hides the foot
  const NEAR = 0.1;       // GeoSDoub.NearestPoint(): squared-distance early return
  const PARALLEL = 1;     // GeoSDoub.Intersect(): |determinant| < 1 means parallel

  const NAMES = ["A", "B", "C", "D"];
  const OPTIONS = ["names", "hint"];
  // The page passes Show=0, so both checkboxes start unchecked.
  const DEFAULT_OPTIONS = { names: false, hint: false };

  // init() with width 500 and height 450: W/4, H/4, W/2, W/2, H/3, W/5, H/2.
  const START = {
    A: { x: 125, y: 112.5 },
    B: { x: 250, y: 112.5 },
    C: { x: 250, y: 150 },
    D: { x: 100, y: 225 },
  };

  const point = (x, y) => ({ x, y });
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  /**
   * GeoSDoub.NearestPoint(p, a, b), transcribed: the foot of the
   * perpendicular from p to the line ab, except that when p is (nearly) on a
   * it returns p itself.  The applet's odd early return is kept.
   */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < NEAR) return copy(p);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return point(a.x + dx * t, a.y + dy * t);
  }

  /**
   * GeoSDoub.Intersect(p, q, u, v): the crossing of line pq and line uv, with
   * the applet's determinant forms.  |determinant| < 1 gives a point of NaNs.
   */
  function intersect(p, q, u, v) {
    const a1 = p.y - q.y;
    const b1 = q.x - p.x;
    const c1 = p.x * q.y - p.y * q.x;
    const a2 = u.y - v.y;
    const b2 = v.x - u.x;
    const c2 = u.x * v.y - u.y * v.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** Keep a handle inside the drawing with room for a finger. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return point(
      Math.max(VIEW.x + MARGIN, Math.min(VIEW.x + VIEW.width - MARGIN, p.x)),
      Math.max(VIEW.y + MARGIN, Math.min(VIEW.y + VIEW.height - MARGIN, p.y)),
    );
  }

  const bool = (value, fallback) => (typeof value === "boolean" ? value : fallback);

  /** The position the page opens with: the applet's four handles and options. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of NAMES) s[name] = clampPoint(finite(o[name]) ? o[name] : START[name]);
    s.options = {};
    for (const name of OPTIONS) s.options[name] = bool(o[name], DEFAULT_OPTIONS[name]);
    s.explored = false;
    return s;
  }

  /** Reset the figure to its start, keeping the two checkboxes as they are. */
  function reset(state) {
    const s = start(state ? state.options : null);
    s.explored = state ? state.explored : false;
    return s;
  }

  /**
   * A move on the figure: drag one corner, drag the whole quadrilateral, flip
   * a checkbox, or reset.  Returns the new position, or null if the move is
   * not one of those.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next;
    if (m.type === "point") {
      const p = clampPoint(m.point);
      if (!NAMES.includes(m.name) || !p) return null;
      next = start(state.options);
      for (const name of NAMES) next[name] = copy(state[name]);
      next[m.name] = p;
    } else if (m.type === "shape") {
      if (!finite(m.delta)) return null;
      const xs = NAMES.map((n) => state[n].x);
      const ys = NAMES.map((n) => state[n].y);
      const dx = Math.max(VIEW.x + MARGIN - Math.min(...xs),
        Math.min(VIEW.x + VIEW.width - MARGIN - Math.max(...xs), m.delta.x));
      const dy = Math.max(VIEW.y + MARGIN - Math.min(...ys),
        Math.min(VIEW.y + VIEW.height - MARGIN - Math.max(...ys), m.delta.y));
      next = start(state.options);
      for (const name of NAMES) next[name] = point(state[name].x + dx, state[name].y + dy);
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = start(state.options);
      for (const name of NAMES) next[name] = copy(state[name]);
      next.options[m.name] = m.value;
    } else if (m.type === "reset") {
      return reset(state);
    } else {
      return null;
    }
    next.explored = true;
    return next;
  }

  /** Everything the figure shows, from the four corners. */
  function geometry(state) {
    const A = state.A, B = state.B, C = state.C, D = state.D;
    const O = midpoint(A, B);
    const Q = midpoint(C, D);
    const abRadius = dist(A, B) / 2;   // circle on AB as diameter
    const cdRadius = dist(C, D) / 2;   // circle on CD as diameter
    const rawR = nearestPoint(O, C, D); // foot from O on line CD
    const rawP = nearestPoint(Q, A, B); // foot from Q on line AB
    const dOR = dist(O, rawR);
    const dQP = dist(Q, rawP);
    // Canvas.Compute(): a foot within a pixel of its circle is a tangency
    // point, and the applet hides it (and X, Y) rather than draw it.
    const cdTangentToO = Math.abs(abRadius - dOR) < GUARD;
    const abTangentToQ = Math.abs(cdRadius - dQP) < GUARD;
    const R = cdTangentToO ? null : rawR;
    const P = abTangentToQ ? null : rawP;
    const X = P && R ? intersect(P, C, R, B) : null;
    const Y = P && R ? intersect(P, D, R, A) : null;
    return {
      A, B, C, D, O, Q, abRadius, cdRadius,
      rawP, rawR, P, R, X, Y,
      dOR, dQP, cdTangentToO, abTangentToQ,
      finished: !!(P && R),
    };
  }

  /** A picture has nothing to win: it is done once it has been explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The moves available now, in the same shapes move() accepts. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: copy(state[name]) })),
      ...OPTIONS.map((name) => ({ type: "option", name, value: !state.options[name] })),
      { type: "reset" },
    ];
  }

  /** What the status line says about the current figure. */
  function describe(state) {
    const g = geometry(state);
    if (!g.finished) {
      return "One circle is just touching the other side, so the extra points are hidden.";
    }
    if (state.options.hint) {
      return "X is where CP meets BR, Y where DP meets AR; the dotted line is XY.";
    }
    return "Drag a corner, or drag inside the quadrilateral to move all four.";
  }

  return {
    VIEW, MARGIN, GUARD, NEAR, PARALLEL, NAMES, OPTIONS, DEFAULT_OPTIONS, START,
    point, finite, dist, sqDist, midpoint, nearestPoint, intersect, clampPoint,
    start, reset, move, geometry, result, legalMoves, describe,
  };
})();
