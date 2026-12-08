"use strict";

/*
 * Straight Edge Polar, from Alexander Bogomolny's applet StraightEdgePolar
 * (cut-the-knot.org/pythagoras/StraightEdgePolar.shtml).
 *
 * Given a circle (centre O, radius r) and a point P, draw two secants through
 * P. One cuts the circle at A and C, the other at B and D. Let M = AD ∩ BC
 * and N = AB ∩ CD. Then the line MN is the polar of P, drawn with a straight
 * edge alone: no compass, no perpendicular. The idea the code relies on is
 * that A, B, C, D, M, N, P form a complete quadrilateral, whose three
 * diagonal points P, M, N make a self-polar triangle, so MN does not depend
 * on which two secants were drawn.
 *
 * The applet's draggable points are O, a radius point R, A and B (both held
 * on the circle) and P. Here A and B are kept as angles round O, so they stay
 * on the circle when O or the radius change, as the applet's circle does.
 * C and D are "the other" intersection of PA and PB with the circle, picked
 * by the applet's own Other(): the one that is not within 0.5 of A (or B).
 *
 * The board is the applet's recommended 400 by 250, and the start position
 * is the applet's: with r = min(w, h) / 5, O = (w/2 - r, 2h/3), P = (w/2 + 2r,
 * 2h/3 - r/2.2), A and B at angles 0.4 and -1 radian.
 *
 * No document, no window, no storage. It defines one global,
 * StraightEdgePolarCore. The position is plain data and no function changes
 * its input.
 */
const StraightEdgePolarCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const PAD = 12;          // room for a handle on the edge
  const MIN_R = 10;
  const R0 = Math.min(VIEW.width, VIEW.height) / 5;
  const OTHER_EPS = 0.5;   // the applet's Other(): "not within half a pixel"
  const EPS = 1e-9;

  const pt = (x, y) => ({ x: x, y: y });
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (p, q) => p.x * q.x + p.y * q.y;

  /** The applet's start position. */
  function start() {
    const w = VIEW.width, h = VIEW.height;
    const o = pt(w / 2 - R0, 2 * h / 3);
    return {
      O: o,
      r: R0,
      rho: Math.PI,                     // the radius point R sits left of O
      a: 0.4,
      b: -1,
      P: pt(w / 2 + 2 * R0, 2 * h / 3 - R0 / 2.2),
      explored: false,
    };
  }

  const onCircle = (s, ang) => pt(s.O.x + s.r * Math.cos(ang), s.O.y + s.r * Math.sin(ang));
  const radiusPoint = (s) => onCircle(s, s.rho);
  const pointA = (s) => onCircle(s, s.a);
  const pointB = (s) => onCircle(s, s.b);

  /** Largest radius that keeps the whole circle inside the board. */
  function maxRadius(o) {
    return Math.min(o.x - PAD / 3, VIEW.width - PAD / 3 - o.x, o.y - PAD / 3, VIEW.height - PAD / 3 - o.y);
  }

  function clampView(p) {
    return pt(
      Math.max(PAD, Math.min(VIEW.width - PAD, p.x)),
      Math.max(PAD, Math.min(VIEW.height - PAD, p.y)));
  }

  /** Where a handle may go: the point is pulled into the board (and onto the circle for A and B). */
  function clamp(state, name, p) {
    if (name === "O") {
      const r = state.r;
      return pt(
        Math.max(r + PAD / 3, Math.min(VIEW.width - r - PAD / 3, p.x)),
        Math.max(r + PAD / 3, Math.min(VIEW.height - r - PAD / 3, p.y)));
    }
    if (name === "R") {
      const v = sub(p, state.O);
      const len = Math.hypot(v.x, v.y) || 1;
      const r = Math.max(MIN_R, Math.min(maxRadius(state.O), len));
      return pt(state.O.x + v.x / len * r, state.O.y + v.y / len * r);
    }
    if (name === "A" || name === "B") {
      const v = sub(p, state.O);
      const len = Math.hypot(v.x, v.y) || 1;
      return pt(state.O.x + v.x / len * state.r, state.O.y + v.y / len * state.r);
    }
    return clampView(p);
  }

  /** The position after dragging handle `name` ("O", "R", "A", "B", "P") to p. */
  function move(state, name, p) {
    const q = clamp(state, name, p);
    const s = Object.assign({}, state, { explored: true });
    if (name === "O") {
      s.O = q;
    } else if (name === "R") {
      s.r = dist(q, state.O);
      s.rho = Math.atan2(q.y - state.O.y, q.x - state.O.x);
    } else if (name === "A") {
      s.a = Math.atan2(q.y - state.O.y, q.x - state.O.x);
    } else if (name === "B") {
      s.b = Math.atan2(q.y - state.O.y, q.x - state.O.x);
    } else if (name === "P") {
      s.P = q;
    } else {
      return null;
    }
    return s;
  }

  /* ---- plane geometry on plain points ---- */

  /** The line through p and q meets the circle in 0 or 2 points (the foot of O, plus and minus the half-chord). */
  function lineCircle(p, q, o, r) {
    const len = dist(p, q);
    if (len < EPS) return null;
    const d = pt((q.x - p.x) / len, (q.y - p.y) / len);
    const t = dot(sub(o, p), d);
    const foot = pt(p.x + d.x * t, p.y + d.y * t);
    const h2 = r * r - dot(sub(o, foot), sub(o, foot));
    if (h2 < 0) return null;
    const h = Math.sqrt(h2);
    return [pt(foot.x - d.x * h, foot.y - d.y * h), pt(foot.x + d.x * h, foot.y + d.y * h)];
  }

  /** The intersection of line ab with line cd, or null if they are parallel. */
  function meet(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < EPS) return null;
    const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
    return pt(a.x + t * r.x, a.y + t * r.y);
  }

  /** The applet's Other(): the intersection that is not (within 0.5 of) `known`. */
  function other(pair, known) {
    return dist(pair[0], known) < OTHER_EPS ? pair[1] : pair[0];
  }

  /**
   * The whole construction for a position, or null when it cannot be drawn
   * (a secant through P and A or B that is not a line, or M, N at infinity).
   */
  function construct(s) {
    const A = pointA(s), B = pointB(s), P = s.P, O = s.O;
    const pa = lineCircle(P, A, O, s.r), pb = lineCircle(P, B, O, s.r);
    if (!pa || !pb) return null;
    const C = other(pa, A), D = other(pb, B);
    const M = meet(A, D, B, C);
    const N = meet(A, B, C, D);
    if (!M || !N) return null;
    const S = meet(M, N, P, O);              // null when P is the centre
    const outside = dist(P, O) - s.r >= 0;
    const ends = lineCircle(O, P, O, s.r);   // the line through the centre
    const tangents = outside ? lineCircle(M, N, O, s.r) : null;
    return {
      O: O, r: s.r, A: A, B: B, C: C, D: D, M: M, N: N, P: P, S: S,
      Q: ends ? ends[0] : null, T: ends ? ends[1] : null,
      K: tangents ? tangents[0] : null, L: tangents ? tangents[1] : null,
      outside: outside,
    };
  }

  /** The three collinear points' shortest covering segment (the applet's Connect). */
  function span(p, q, r) {
    const pts = [p, q, r];
    const d = sub(q, p);
    const dir = Math.abs(dist(p, q)) > EPS ? d : sub(r, p);
    const key = (x) => dot(sub(x, p), dir);
    pts.sort((u, v) => key(u) - key(v));
    return [pts[0], pts[2]];
  }

  function fmt(n) { return String(Math.round(n * 10) / 10); }

  /** One line of words about the position, for the status line. */
  function describe(state) {
    const c = construct(state);
    if (!c) return "The two secants make a parallel pair, so M or N is at infinity: move A, B or P.";
    if (!c.S) return "P is the centre O, which has no polar: move P away from O.";
    const where = c.outside
      ? "P is outside the circle: MN cuts the circle at the two tangent points."
      : (dist(c.P, c.O) - c.r > -0.5 ? "P is on the circle: MN is its tangent." : "P is inside the circle: MN lies outside it.");
    return "MN is the polar of P, drawn with a straight edge alone. " + where +
      " Check: OP · OS = " + fmt(dist(c.O, c.P) * dist(c.O, c.S)) + ", r² = " + fmt(c.r * c.r) + ".";
  }

  return {
    VIEW, PAD, MIN_R, start, move, clamp, construct, describe, span,
    pointA, pointB, radiusPoint, maxRadius, lineCircle, meet, other,
  };
})();
