"use strict";

/*
 * Square out of a Quadrilateral: the geometry of Alexander Bogomolny's applet
 * SquareInQuadrilateral, transcribed from its bytecode.
 *
 * Four draggable points A, B, C, D make a quadrilateral. A right isosceles
 * triangle stands on each side, with the right angle at its apex: P on AB,
 * Q on BC, R on CD, S on DA, all on the same hand of the direction of travel.
 * K, L, M, N are the midpoints of PQ, QR, RS and SP, and KLMN is a square.
 *
 * The key idea is the quarter turn: S - Q is R - P turned through a right
 * angle (Van Aubel), and the sides of KLMN are halves of those two segments.
 *
 * No document, no window, no storage: one global. A position is plain data in
 * the applet's screen coordinates (y grows downwards).
 */
const SquareInQuadrilateralCore = (() => {
  // The applet's tag is gone from the page; its parameter notes say
  // "(400 seems optimal)" for the width and "(250 seems optimal)" for height.
  const WIDTH = 400;
  const HEIGHT = 250;
  // The page's board is a little taller than the applet's canvas.
  const VIEW = { x: 0, y: -25, width: 400, height: 300 };
  const MARGIN = 6;     // a corner stays this far inside the board
  const ZERO = 1e-6;    // shorter than this is "no length" (rounding)
  const NEAR = 1;       // ShowNames: closer than this is named as one point
  const MARK = 10;      // new RightAngle(10)
  const TICK_GAP = 4;   // new LineID(2, 4, 4)
  const TICK_HALF = 4;
  const NAMES = ["A", "B", "C", "D"];
  const OPTIONS = ["showNames", "showHint"];

  const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** init(): the corners on a circle about a point 20 below the middle. */
  function initialPoints(width, height) {
    const cx = width / 2;
    const cy = height / 2 + 20;
    const r = Math.floor(Math.min(width, height) / 3);
    const at = (a) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    return {
      A: at(0.1),
      B: at(5.235987755982989),
      C: at(4.1887902047863905),
      D: at(1.727875959474386),
    };
  }

  function start() {
    return Object.assign(initialPoints(WIDTH, HEIGHT),
      { showNames: true, showHint: false, moves: 0, explored: false });
  }

  /** Whole units, as the applet's mouse coordinates, and inside the board. */
  function snap(p) {
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    return {
      x: clamp(Math.round(p.x), VIEW.x + MARGIN, VIEW.x + VIEW.width - MARGIN),
      y: clamp(Math.round(p.y), VIEW.y + MARGIN, VIEW.y + VIEW.height - MARGIN),
    };
  }

  /** The position with one corner moved, or null if there is no such move. */
  function withPoint(state, name, p) {
    if (!NAMES.includes(name) || !isPoint(p)) return null;
    const q = snap(p);
    const old = state[name];
    if (old.x === q.x && old.y === q.y) return state;
    return Object.assign({}, state, { [name]: q, moves: state.moves + 1, explored: true });
  }

  /** The applet's two checkboxes, "names" and "hint". */
  function withOption(state, key, on) {
    if (!OPTIONS.includes(key)) return null;
    if (state[key] === !!on) return state;
    return Object.assign({}, state, { [key]: !!on, explored: true });
  }

  /** GetVertex(U, V, 1): the midpoint of UV plus half of VU turned a quarter. */
  function apex(u, v) {
    const m = midpoint(u, v);
    return { x: m.x + (u.y - m.y), y: m.y - (u.x - m.x) };
  }

  /** GeoSDoub.Intersect: the crossing of lines ab and cd, or null (|det| < 1). */
  function intersect(a, b, c, d) {
    const k = a.y - b.y, l = b.x - a.x, e = a.x * b.y - a.y * b.x;
    const m = c.y - d.y, n = d.x - c.x, f = c.x * d.y - c.y * d.x;
    const det = k * n - m * l;
    if (Math.abs(det) < 1) return null;
    return { x: (l * f - n * e) / det, y: (e * m - f * k) / det };
  }

  /** LineID.Mark: n short strokes across the middle of segment ab. */
  function ticks(n, a, b) {
    const d = dist(a, b);
    if (!(d > ZERO)) return [];
    const back = { x: (a.x - b.x) / d, y: (a.y - b.y) / d };
    const across = { x: (a.y - b.y) / d, y: (b.x - a.x) / d };
    const mid = midpoint(a, b);
    const out = [];
    for (let i = 0; i < n; i++) {
      const s = (i - Math.floor(n / 2)) * TICK_GAP;
      const c = { x: mid.x + s * back.x, y: mid.y + s * back.y };
      out.push([
        { x: c.x + across.x * TICK_HALF, y: c.y + across.y * TICK_HALF },
        { x: c.x - across.x * TICK_HALF, y: c.y - across.y * TICK_HALF },
      ]);
    }
    return out;
  }

  /*
   * The hint's four right-angle corners at T, between the rays to P and Q,
   * Q and R, R and S, S and P. If T sits on one of those points, the ray
   * takes the direction of its diagonal instead.
   */
  function cornerMarks(t, pts) {
    const unit = (i) => {
      let from = t, to = pts[i];
      if (dist(from, to) < ZERO) from = pts[(i + 2) % 4];
      const d = dist(from, to);
      return { x: ((to.x - from.x) / d) * MARK, y: ((to.y - from.y) / d) * MARK };
    };
    return [0, 1, 2, 3].map((i) => {
      const u = unit(i), v = unit((i + 1) % 4);
      return [
        { x: t.x + u.x, y: t.y + u.y },
        { x: t.x + u.x + v.x, y: t.y + u.y + v.y },
        { x: t.x + v.x, y: t.y + v.y },
      ];
    });
  }

  /** Twice the signed area of abc; positive is clockwise on the screen. */
  const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  const crosses = (a, b, c, d) =>
    turn(a, b, c) * turn(a, b, d) < -ZERO && turn(c, d, a) * turn(c, d, b) < -ZERO;

  /*
   * Which way the triangles point, for the words under the picture: "outward"
   * or "inward" for a quadrilateral that does not cross itself, "crossed" for
   * one that does, "flat" when it has no area or a corner lies on a far side.
   */
  function shape(s) {
    const pts = [s.A, s.B, s.C, s.D];
    if (crosses(pts[0], pts[1], pts[2], pts[3]) || crosses(pts[1], pts[2], pts[3], pts[0])) {
      return "crossed";
    }
    const twice = turn(pts[0], pts[1], pts[2]) + turn(pts[0], pts[2], pts[3]);
    if (Math.abs(twice) < ZERO) return "flat";
    const on = (p, a, b) => Math.abs(turn(a, b, p)) < ZERO &&
      (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) < -ZERO;
    for (let i = 0; i < 4; i++) {
      for (let k = 1; k <= 2; k++) {
        if (on(pts[i], pts[(i + k) % 4], pts[(i + k + 1) % 4])) return "flat";
      }
    }
    return twice > 0 ? "inward" : "outward";
  }

  const inView = (p) => p.x >= VIEW.x && p.x <= VIEW.x + VIEW.width &&
    p.y >= VIEW.y && p.y <= VIEW.y + VIEW.height;

  /** Everything the picture and the words need. */
  function compute(s) {
    const P = apex(s.A, s.B), Q = apex(s.B, s.C), R = apex(s.C, s.D), S = apex(s.D, s.A);
    const apexes = [P, Q, R, S];
    const mids = [midpoint(P, Q), midpoint(Q, R), midpoint(R, S), midpoint(S, P)];
    const PR = dist(P, R), QS = dist(Q, S);
    const sides = mids.map((p, i) => dist(p, mids[(i + 1) % 4]));
    const point = PR < ZERO;
    return {
      apexes: apexes,
      mids: mids,
      PR: point ? 0 : PR,
      QS: point ? 0 : QS,
      side: point ? 0 : (sides[0] + sides[1] + sides[2] + sides[3]) / 4,
      sides: sides,
      collapsed: point,          // KLMN is a single point
      nearPR: PR < NEAR,         // the applet writes "P, R"
      nearQS: QS < NEAR,         // the applet writes "Q, S"
      T: PR < NEAR || QS < NEAR ? null : intersect(P, R, Q, S),
      shape: shape(s),
      cut: !apexes.every(inView),
    };
  }

  /** A drawing, not a game: it counts as finished once something has changed. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, VIEW, MARGIN, ZERO, NEAR, MARK, NAMES,
    initialPoints, start, snap, withPoint, withOption, apex, intersect, ticks,
    cornerMarks, shape, compute, result,
  };
})();
