"use strict";

/*
 * TriPrelimCore — Alexander Bogomolny's TriPrelim applet ("The Star of David",
 * exercise 1, cut-the-knot.org/ctk/GeometryPraise.shtml).
 *
 * A triangle ABC is drawn, with A and B at the bottom and C on top.  A point P
 * slides on CA and a point Q slides on CB.  Through P draw the line parallel to
 * QA and let it meet BC at X; through Q draw the line parallel to PB and let it
 * meet AC at Y.  The surprising thing (the page's claim) is that XY is always
 * parallel to AB: the green segment is a shrunken copy of the base.
 *
 * The reason is a homothety centred at C.  Writing P = (1-u)A + uC and
 * Q = (1-v)B + vC, both X and Y come out at the same fraction
 * k = (1-u)(1-v) from C: X = C + k(B-C) and Y = C + k(A-C).  So triangle CXY
 * is triangle CBA scaled by k about C, and XY is parallel to AB with
 * |XY| = k|AB|.
 *
 * This file is the geometry and nothing else: no document, no window.  It
 * defines one global, TriPrelimCore, so the page loads it with a plain
 * <script> and porting/check-tri-prelim.mjs loads it in Node.  The position is
 * plain data (three points and two side fractions), so it can be saved and
 * handed to the tutor as it is.  Functions take a position and return a new
 * one; they never change what they are given.
 */

const TriPrelimCore = (() => {
  /* The applet's page tag is WIDTH=460 HEIGHT=300; the board keeps that. */
  const VIEW = { x: 0, y: 0, width: 460, height: 300 };
  const PAD = 18;
  const THIRD = 2 * Math.PI / 3; // the applet's 2.0943951023931953

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, t) => point(p.x * t, p.y * t);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const lerp = (p, q, t) => point(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);

  /** Intersection of line(a,b) with line(c,d), or null when they are parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    const scale = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
    if (!Number.isFinite(den) || !scale || Math.abs(den) <= 1e-12 * scale) return null;
    const p = add(a, mul(r, cross(sub(c, a), s) / den));
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
  }

  /** The fraction of the way from a to b that p projects to (no clamping). */
  function parameterOnSegment(p, a, b) {
    const ab = sub(b, a);
    const len2 = dot(ab, ab);
    return len2 ? dot(sub(p, a), ab) / len2 : 0;
  }

  /** Keep a dragged corner inside the board with room for its label. */
  function clampVertex(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** Slide P (on AC) or Q (on BC) to the nearest place on its side. */
  function clampGlider(state, name, p) {
    const t = name === "P"
      ? parameterOnSegment(p, state.A, state.C)
      : parameterOnSegment(p, state.B, state.C);
    return Math.max(0, Math.min(1, t));
  }

  /*
   * The applet's init(): centre (w/2, 2h/3), radius min(w/2, 2h/3)/2, and for
   * i = 0, 1, 2 the point (i+1)%3 at angle 120°(i-1) measured from the top.
   * The result is an equilateral triangle with its base at the bottom.
   */
  function start() {
    const cx = VIEW.width / 2, cy = VIEW.height * 2 / 3;
    const r = Math.min(VIEW.width / 2, VIEW.height * 2 / 3) / 2;
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const k = i - 1;
      pts[(i + 1) % 3] = point(cx + r * Math.sin(THIRD * k), cy - r * Math.cos(THIRD * k));
    }
    return {
      A: pts[0], B: pts[1], C: pts[2],
      // The applet's CreateMidPoint(0.7) on AC is 0.7A + 0.3C, so u = 0.3 is
      // the fraction of the way from A to C; likewise v = 0.2 from B to C.
      u: 0.3,
      v: 0.2,
      explored: false,
    };
  }

  function reset(state) {
    const s = start();
    s.explored = state.explored;
    return s;
  }

  /** Move a corner, or slide P or Q along its side. */
  function move(state, name, p) {
    if (name === "A" || name === "B" || name === "C") {
      return Object.assign({}, state, { [name]: clampVertex(point(p.x, p.y)), explored: true });
    }
    if (name === "P" || name === "Q") {
      const t = clampGlider(state, name, p);
      return Object.assign({}, state, name === "P" ? { u: t } : { v: t }, { explored: true });
    }
    return state;
  }

  /** P and Q from the position, whether or not the rest of the figure exists. */
  function points(state) {
    return { P: lerp(state.A, state.C, state.u), Q: lerp(state.B, state.C, state.v) };
  }

  /**
   * The whole figure, or null when the triangle is flat (or a corner is on
   * another) and the parallels no longer meet the sides.  The two parallels
   * are built exactly as the applet does it: GetParallelTo(p, q, r) is
   * p + 100(q - r), and then that line is cut with the opposite side.
   */
  function compute(state) {
    const { P, Q } = points(state);
    const X = lineIntersection(P, add(P, mul(sub(Q, state.A), 100)), state.B, state.C);
    if (!X) return null;
    const Y = lineIntersection(Q, add(Q, mul(sub(P, state.B), 100)), state.A, state.C);
    if (!Y) return null;
    return { A: state.A, B: state.B, C: state.C, P, Q, X, Y, k: (1 - state.u) * (1 - state.v) };
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result() {
    return null;
  }

  /** What the status line says: the claim, with its measured ratio. */
  function describe(state) {
    const g = compute(state);
    if (!g) return "Move a corner so the three points make a triangle.";
    return "XY is parallel to AB: the green segment is "
      + (100 * g.k).toFixed(0) + "% of the base, a shrunken copy from C.";
  }

  return {
    VIEW, PAD,
    point, add, sub, mul, cross, dot, dist, lerp,
    lineIntersection, parameterOnSegment, clampVertex, clampGlider,
    start, reset, move, points, compute, result, describe,
  };
})();
