"use strict";

/*
 * TwoIntersectingCircles — Alexander Bogomolny's "Two Intersecting Circles".
 *
 * Two circles meet at C and D. Circle P passes through A, C, D and circle Q
 * passes through B, C, D, where A, B and C lie on one line. O is the
 * midpoint of PQ, and the third circle is centred at O through C and D.
 * The point of the picture: that third circle meets line AB again at T,
 * the midpoint of AB. This file is the geometry and nothing else: no
 * document, no window. It defines one global, TwoIntersectingCirclesCore,
 * so it loads with a plain <script> and
 * porting/check-two-intersecting-circles.mjs can load it in Node.
 *
 * The position is the four plain points A, B, C, D in the 400x300 board
 * units, plus the two display options. Dragging follows the applet:
 * dragging A slides B to the second meeting of line AC with the old
 * circle through B, C, D (so that circle does not change), dragging B
 * slides A the same way, C stays on line AB, and D moves freely.
 */

const TwoIntersectingCirclesCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 24;
  const EPS = 1e-9;

  const point = (x, y) => ({ x, y });
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  function unit(v) {
    const n = Math.hypot(v.x, v.y);
    return n ? point(v.x / n, v.y / n) : point(0, 0);
  }

  /** Keep a dragged point inside the board, with room for its label. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (!len2) return { x: a.x, y: a.y };
    const t = dot(sub(p, a), v) / len2;
    return add(a, mul(v, t));
  }

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Circumcentre of a, b, c, as the meeting of two perpendicular
   * bisectors, or null when the three points lie on one line (or two
   * coincide). */
  function circumcenter(a, b, c) {
    if (Math.abs(cross(sub(b, a), sub(c, a))) < 1e-7) return null;
    const m1 = midpoint(a, b), m2 = midpoint(a, c);
    const o = lineIntersection(
      m1, point(m1.x - (b.y - a.y), m1.y + (b.x - a.x)),
      m2, point(m2.x - (c.y - a.y), m2.y + (c.x - a.x)),
    );
    return o && Number.isFinite(o.x) && Number.isFinite(o.y) ? o : null;
  }

  /* The applet's starting points, as fractions of a 400x300 canvas:
   * A at (W/5, 2H/3), B at (3W/4, 2H/3), C at (W/3, 2H/3), D at (W/3, H/3). */
  function start(options) {
    const o = options || {};
    const W = VIEW.width, H = VIEW.height;
    return {
      A: point(W / 5, (2 * H) / 3),
      B: point((3 * W) / 4, (2 * H) / 3),
      C: point(W / 3, (2 * H) / 3),
      D: point(W / 3, H / 3),
      options: {
        names: o.names === undefined ? true : !!o.names,
        hint: !!o.hint,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  function setOption(state, name, on) {
    if (!(name in state.options)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /** All the points of the drawing, or null when the circles are not
   * defined: A and B together, or A, C, D on one line, or B, C, D on one
   * line. P and Q are the centres of the circles through ACD and BCD;
   * X, Y, Z are the feet from O, P, Q on line AB. */
  function geometry(state) {
    const { A, B, C, D } = state;
    if (![A, B, C, D].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
    if (dist(A, B) < EPS) return null;
    const P = circumcenter(A, C, D);
    const Q = circumcenter(B, C, D);
    if (!P || !Q) return null;
    const O = midpoint(P, Q);
    return {
      A: { x: A.x, y: A.y }, B: { x: B.x, y: B.y },
      C: { x: C.x, y: C.y }, D: { x: D.x, y: D.y },
      P: P, Q: Q, O: O,
      circleA: { c: P, r: dist(P, A) },
      circleB: { c: Q, r: dist(Q, B) },
      circle: { c: O, r: dist(O, C) },
      T: midpoint(A, B),
      X: foot(O, A, B),
      Y: foot(P, A, B),
      Z: foot(Q, A, B),
    };
  }

  /** The other meeting of the line from `moved` through C with `circle`:
   * along the line from `moved` the two meetings have parameters adding
   * to twice the centre's projection, and one meeting is C itself. */
  function otherOnCircle(moved, C, circle) {
    if (dist(moved, C) < EPS) return null;
    const u = unit(sub(C, moved));
    const tOther = 2 * dot(sub(circle.c, moved), u) - dist(moved, C);
    return add(moved, mul(u, tOther));
  }

  /** The projection of p onto line AB, kept inside the padded board by
   * clamping its parameter along the line (so it stays on the line). */
  function clampOnLineAB(p, A, B) {
    if (dist(A, B) < EPS) return clamp(p);
    const f = foot(p, A, B);
    const v = sub(B, A);
    let t = dot(sub(f, A), v) / dot(v, v);
    let lo = -Infinity, hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (delta === 0) return;
      let a = (min - start) / delta, b = (max - start) / delta;
      if (a > b) { const tmp = a; a = b; b = tmp; }
      lo = Math.max(lo, a); hi = Math.min(hi, b);
    };
    slab(A.x, v.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD);
    slab(A.y, v.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD);
    if (Number.isFinite(lo) && Number.isFinite(hi)) {
      t = Math.max(lo, Math.min(hi, t));
      return add(A, mul(v, t));
    }
    return clamp(f);
  }

  /** Move one named point, keeping the configuration as the applet does:
   * A and B slide each other along their unchanged circle, C stays on
   * line AB, D is free. Unknown names leave the state alone. */
  function move(state, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    if (name === "A") {
      const target = clamp(p);
      const g = geometry(state);
      const other = g ? otherOnCircle(target, state.C, g.circleB) : null;
      return Object.assign({}, state, {
        A: target, B: other || state.B, explored: true,
      });
    }
    if (name === "B") {
      const target = clamp(p);
      const g = geometry(state);
      const other = g ? otherOnCircle(target, state.C, g.circleA) : null;
      return Object.assign({}, state, {
        B: target, A: other || state.A, explored: true,
      });
    }
    if (name === "C") {
      return Object.assign({}, state, {
        C: clampOnLineAB(p, state.A, state.B), explored: true,
      });
    }
    if (name === "D") {
      return Object.assign({}, state, { D: clamp(p), explored: true });
    }
    return state;
  }

  /** The line under the drawing, for the status area. */
  function describe(state) {
    if (geometry(state)) {
      return "T is the midpoint of AB, and T lies on the dashed circle through C and D.";
    }
    if (dist(state.A, state.B) < EPS) {
      return "A and B are together, so line AB is not defined and no circle is drawn.";
    }
    return "No circle is drawn here: A, C, D or B, C, D lie on one line, so one of the circles is not defined.";
  }

  return { VIEW, PAD, start, reset, setOption, geometry, move, describe, clamp, foot, midpoint, dist };
})();
