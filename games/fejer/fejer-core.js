"use strict";

/*
 * Fejér's solution of Fagnano's problem, from Alexander Bogomolny's applet
 * Fejer.
 *
 * Triangle ABC has an inscribed triangle PQR, with P on the line BC, Q on CA
 * and R on AB. Mirror P in CA to get P' and in AB to get P''. Then
 * PQ = P'Q and RP = RP'', so the way round PQR is as long as the broken path
 * P' Q R P'', which can never be shorter than the straight line P'P''.
 *
 * This file is the picture's geometry and nothing else: no document, no
 * window, no storage. It defines one global, FejerCore. The position is
 * plain data; functions return a new one and do not change their argument.
 *
 * Each of P, Q, R is kept as the applet keeps it, as a ratio along its line:
 *   P = tP B + (1 - tP) C,   Q = tQ C + (1 - tQ) A,   R = tR A + (1 - tR) B.
 * A ratio outside 0..1 puts the point on the line beyond a corner, which the
 * applet allows.
 */
const FejerCore = (() => {
  /* The applet is 500 wide; its canvas is about 350 high once the check box
     and the imprint line have taken their share of the 400. */
  const WIDTH = 500;
  const HEIGHT = 350;
  /* The box a dragging pointer must stay in (PointIsEligible). */
  const BOX = { x0: 3, x1: WIDTH - 1, y0: 1, y1: HEIGHT - 3 };

  const VERTICES = ["A", "B", "C"];
  /* The ratio's name and the two ends of the line each side point lives on. */
  const SIDE = {
    P: { t: "tP", one: "B", two: "C" },
    Q: { t: "tQ", one: "C", two: "A" },
    R: { t: "tR", one: "A", two: "B" },
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mix = (one, two, t) => ({ x: one.x * t + two.x * (1 - t), y: one.y * t + two.y * (1 - t) });
  const inBox = (p) => ({ x: clamp(p.x, BOX.x0, BOX.x1), y: clamp(p.y, BOX.y0, BOX.y1) });

  /** The opening picture, from the applet's init(). */
  function start() {
    const s = Math.min(Math.trunc(HEIGHT / 4), Math.trunc(WIDTH / 4));
    return {
      A: { x: 2 * s, y: s },
      B: { x: s, y: HEIGHT - s },
      C: { x: 3 * s, y: HEIGHT - 2 * s },
      tP: 0.4,
      tQ: 0.4,
      tR: 0.3,
      hint: false,
    };
  }

  /** The point P, Q or R. */
  function sidePoint(state, name) {
    const s = SIDE[name];
    return mix(state[s.one], state[s.two], state[s.t]);
  }

  /**
   * Drags a corner to a point, in whole units like the applet's mouse. P, Q
   * and R keep their ratios. Null if two corners would land on each other
   * (the applet has no picture to draw then).
   */
  function moveVertex(state, name, point) {
    if (!VERTICES.includes(name)) return null;
    const q = inBox({ x: Math.round(point.x), y: Math.round(point.y) });
    if (VERTICES.some((v) => v !== name && state[v].x === q.x && state[v].y === q.y)) return null;
    return Object.assign({}, state, { [name]: q });
  }

  /** The ratios along a line whose points are still on the board. */
  function ratioRange(one, two) {
    let lo = -Infinity;
    let hi = Infinity;
    for (const [axis, max] of [["x", WIDTH], ["y", HEIGHT]]) {
      const d = one[axis] - two[axis];
      if (!d) continue;
      const a = (0 - two[axis]) / d;
      const b = (max - two[axis]) / d;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    }
    return [lo, hi];
  }

  /**
   * Drags P, Q or R: the point goes to the foot of the perpendicular from the
   * pointer onto its line (DoubLine.UpdateMidPoint, not held to the side).
   */
  function slide(state, name, point) {
    const s = SIDE[name];
    if (!s) return null;
    const one = state[s.one];
    const two = state[s.two];
    const q = inBox(point);
    const dx = one.x - two.x;
    const dy = one.y - two.y;
    const t = (dx * (q.x - two.x) + dy * (q.y - two.y)) / (dx * dx + dy * dy);
    const [lo, hi] = ratioRange(one, two);
    return Object.assign({}, state, { [s.t]: clamp(t, lo, hi) });
  }

  function setHint(state, on) {
    return Object.assign({}, state, { hint: !!on });
  }

  /** The applet's ComputeReflection: p mirrored in the line through a and c. */
  function reflect(p, a, c) {
    if (Math.abs(a.x - c.x) < 1) return { x: 2 * a.x - p.x, y: p.y };
    const wx = a.x - c.x;
    const wy = a.y - c.y;
    const s = -((c.x - p.x) * wx + (c.y - p.y) * wy) / (wx * wx + wy * wy);
    return { x: 2 * (c.x + s * wx) - p.x, y: 2 * (c.y + s * wy) - p.y };
  }

  /** Foot of the altitude from v on the line through a and b. */
  function foot(v, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const s = ((v.x - a.x) * dx + (v.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + s * dx, y: a.y + s * dy };
  }

  /** The three altitude feet: from A, from B, from C. */
  function feet(state) {
    const { A, B, C } = state;
    return [foot(A, B, C), foot(B, A, C), foot(C, B, A)];
  }

  /** The largest angle of ABC, in degrees. */
  function largestAngle(state) {
    const at = (v, p, q) => {
      const c = ((p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)) / (dist(v, p) * dist(v, q));
      return (Math.acos(clamp(c, -1, 1)) * 180) / Math.PI;
    };
    const { A, B, C } = state;
    return Math.max(at(A, B, C), at(B, C, A), at(C, A, B));
  }

  /** Everything the picture shows, worked out from the position. */
  function measure(state) {
    const { A, B, C } = state;
    const P = sidePoint(state, "P");
    const Q = sidePoint(state, "Q");
    const R = sidePoint(state, "R");
    const P1 = reflect(P, A, C);
    const P2 = reflect(P, A, B);
    const perimeter = dist(P, Q) + dist(Q, R) + dist(R, P);
    const path = dist(P1, Q) + dist(Q, R) + dist(R, P2);
    const straight = dist(P1, P2);
    const H = feet(state);
    const on = (t) => t >= -1e-9 && t <= 1 + 1e-9;
    return {
      P, Q, R, P1, P2, perimeter, path, straight,
      feet: H,
      isStraight: path - straight < 0.1,
      atFoot: dist(P, H[0]) < 2,
      inside: on(state.tP) && on(state.tQ) && on(state.tR),
      acute: largestAngle(state) < 90 - 1e-9,
    };
  }

  /**
   * Where the line P'P'' crosses the lines CA and AB: the ratios tQ and tR of
   * the best triangle for this P. Null when P'P'' is parallel to a side or
   * has no length.
   */
  function best(state) {
    const m = measure(state);
    const cross = (name) => {
      const s = SIDE[name];
      const one = state[s.one];
      const two = state[s.two];
      const ux = one.x - two.x;
      const uy = one.y - two.y;
      const vx = m.P2.x - m.P1.x;
      const vy = m.P2.y - m.P1.y;
      const den = ux * vy - uy * vx;
      if (Math.abs(den) < 1e-9) return null;
      return ((m.P1.x - two.x) * vy - (m.P1.y - two.y) * vx) / den;
    };
    const tQ = cross("Q");
    const tR = cross("R");
    return tQ === null || tR === null ? null : { tQ, tR };
  }

  return {
    WIDTH, HEIGHT, BOX, SIDE, VERTICES,
    start, sidePoint, moveVertex, slide, setHint,
    reflect, foot, feet, largestAngle, measure, best,
  };
})();
