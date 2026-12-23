"use strict";

/*
 * Phantom Circle — the geometry of Alexander Bogomolny's Java applet
 * PhantomCircle (cut-the-knot.org/Curriculum/Geometry/PhantomCircle.shtml).
 *
 * The applet draws a circle k through two points A and B on its vertical
 * v-axis (the page's y-axis), with that axis as a diameter. A third point P
 * rides on k. The line AP meets the horizontal axis through O (the page's
 * x-axis) at Q. Though no circle is drawn through B, O, P and Q, those four
 * points always lie on one: the right angles at O and at P make BQ a
 * diameter of that "phantom" circle, so the angles BQP and BOP are equal.
 *
 * Positions here are plain board data in the applet's screen coordinates
 * (x right, y down). O is fixed at (W/2, 7H/8), A and B slide only along the
 * vertical line through O, and P slides only along circle k. The two
 * transcription quirks that matter are kept: UpgradeCircleP puts P at the
 * same signed angle from (centre.x + 200, centre.y) when A or B moves (and
 * uses 45 degrees on startup), and GetCircle averages three distances for
 * the phantom circle's radius instead of using half of BQ.
 *
 * This file is the logic only: no document, no window, no storage. It
 * defines one global, PhantomCircleCore, so the page loads it with a plain
 * <script> and porting/check-phantom-circle.mjs loads it in Node.
 */

const PhantomCircleCore = (() => {
  // PhantomCircleCanvas.init(), with a 480 by 400 board in place of the
  // applet's 550 by 450 one. The ratios 7/8, 1/5 and 1/4 are the applet's.
  const WIDTH = 480;
  const HEIGHT = 400;
  const O = Object.freeze({ x: WIDTH / 2, y: (7 * HEIGHT) / 8 });
  const REF = Object.freeze({ x: O.x + 200, y: O.y });
  const START_ANGLE = Math.PI / 4;   // UpgradeCircleP's dAngle = 0.785398...
  const PARALLEL_EPS = 1;            // GeoSDoub.Intersect's pixel cut-off
  const EDGE = 1;                    // keep draggable points inside the board
  const AXIS = "y-axis";             // the applet's XAxis: x = O.x
  const SHOW_DEFAULT = Object.freeze({ names: true, statement: false, hint: true });
  const HANDLES = Object.freeze(["A", "B", "P"]);
  const TOGGLES = Object.freeze(["names", "statement", "hint"]);

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /** Keep a moved handle in the board, leaving the other coordinate alone. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, WIDTH - EDGE), y: clamp(p.y, EDGE, HEIGHT - EDGE) };
  }

  /** GeoSDoub.Intersect(a,b,c,d): the same line equations and |det| < 1 test. */
  function intersect(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return { x: NaN, y: NaN };
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter: the intersection of two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const p1 = { x: m1.x + b.y - a.y, y: m1.y + a.x - b.x };
    const p2 = { x: m2.x + c.y - b.y, y: m2.y + b.x - c.x };
    return intersect(m1, p1, m2, p2);
  }

  /**
   * GeoSDoub.ComputeSignedAngle(vertex, reference, point): the law-of-cosines
   * angle, signed by FindOrientation. The applet's unreachable extra pi
   * branch (a sum of squares compared with zero) is deliberately omitted.
   */
  function signedAngle(vertex, reference, point) {
    const d1 = dist(vertex, reference), d2 = dist(vertex, point);
    const d3 = dist(reference, point);
    if (!d1 || !d2 || !Number.isFinite(d1 * d2)) return NaN;
    const cos = (d1 * d1 + d2 * d2 - d3 * d3) / (2 * d1 * d2);
    const angle = Math.acos(clamp(cos, -1, 1));
    const cross = (reference.x - vertex.x) * (point.y - vertex.y) -
      (reference.y - vertex.y) * (point.x - vertex.x);
    return cross > 0 ? angle : -angle;
  }

  /** UpgradeCircleP(): circle k, then P at its old angle on the new circle. */
  function circleOf(s) {
    if (!finite(s.A) || !finite(s.B)) return null;
    return {
      center: { x: O.x, y: (s.A.y + s.B.y) / 2 },
      r: Math.abs(s.B.y - s.A.y) / 2,
    };
  }

  function upgradeP(s) {
    const k = circleOf(s);
    if (!k) return { x: NaN, y: NaN };
    let angle = START_ANGLE;
    // The literal applet test is (P.x != 0 || P.y != 0).
    if (s.P && !(s.P.x === 0 && s.P.y === 0)) {
      const ref = { x: k.center.x + 200, y: k.center.y };
      angle = signedAngle(k.center, ref, s.P);
    }
    if (!Number.isFinite(angle)) return { x: NaN, y: NaN };
    return {
      x: k.center.x + k.r * Math.cos(angle),
      y: k.center.y + k.r * Math.sin(angle),
    };
  }

  /** CTKMoveableDoub.UpdateLocation for a circle glider: radial projection. */
  function onCircle(p, k) {
    if (!finite(p) || !k || !k.r) return null;
    const d = dist(p, k.center);
    if (!d || !Number.isFinite(d)) return null;
    return {
      x: k.center.x + (k.r * (p.x - k.center.x)) / d,
      y: k.center.y + (k.r * (p.y - k.center.y)) / d,
    };
  }

  /** The opening picture: A above O, B below it, P at 45 degrees on k. */
  function start(options) {
    const o = options || {};
    const A = { x: O.x, y: O.y - HEIGHT / 5 };
    const B = { x: O.x, y: HEIGHT / 4 };
    const s = {
      A, B,
      P: { x: 0, y: 0 },   // the applet creates P at (0,0) before upgrading
      show: { ...SHOW_DEFAULT },
      explored: false,
      moves: 0,
    };
    s.P = upgradeP(s);
    // A and B only have one free coordinate, so a bare y is enough here.
    if (o.A && Number.isFinite(o.A.y)) s.A = clampPoint({ x: O.x, y: o.A.y });
    if (o.B && Number.isFinite(o.B.y)) s.B = clampPoint({ x: O.x, y: o.B.y });
    if (o.show && typeof o.show === "object") {
      for (const name of TOGGLES) {
        if (typeof o.show[name] === "boolean") s.show[name] = o.show[name];
      }
    }
    const k = circleOf(s);
    if (finite(o.P) && k) {
      const projected = onCircle(o.P, k);
      if (projected) s.P = projected;
    }
    return s;
  }

  /**
   * The whole construction at one position, in board units. Q is the
   * intersection of AP with O + (200, 0), the page's x-axis. phantom is the
   * GetCircle(B,Q,O) circle; C is the midpoint(B,Q) used to centre labels.
   */
  function compute(s) {
    const k = circleOf(s);
    const Q = k && finite(s.P) ? intersect(s.P, s.A, O, REF) : { x: NaN, y: NaN };
    const qOk = finite(Q);
    const circum = qOk ? circumcenter(s.B, Q, O) : { x: NaN, y: NaN };
    const rB = qOk && finite(circum) ? dist(circum, s.B) : NaN;
    const rQ = qOk && finite(circum) ? dist(circum, Q) : NaN;
    const rO = qOk && finite(circum) ? dist(circum, O) : NaN;
    return {
      O,
      REF,
      circle: k,
      Q,
      qOk,
      phantom: {
        center: circum,
        r: (rB + rQ + rO) / 3,   // GetCircle's mean, not exactly half of BQ
      },
      C: qOk ? midpoint(s.B, Q) : { x: NaN, y: NaN },
      lines: {
        AP: { a: s.P, b: s.A },
        BQ: { a: s.B, b: Q },
        PO: { a: s.P, b: O },
      },
      degenerate: !k || !k.r || !qOk || !finite(circum),
    };
  }

  /** The same points in the page's coordinates: O at the origin, y upward. */
  function mathPoints(s) {
    const g = compute(s);
    const toMath = (p) => ({ x: p.x - O.x, y: O.y - p.y });
    return {
      A: toMath(s.A),
      B: toMath(s.B),
      P: toMath(s.P),
      Q: toMath(g.Q),
      O: { x: 0, y: 0 },
    };
  }

  /** The unoriented angle at v between the rays to p and q, in radians. */
  function angleAt(v, p, q) {
    if (!finite(v) || !finite(p) || !finite(q)) return NaN;
    const u = { x: p.x - v.x, y: p.y - v.y };
    const w = { x: q.x - v.x, y: q.y - v.y };
    const lu = Math.hypot(u.x, u.y), lw = Math.hypot(w.x, w.y);
    if (!lu || !lw) return NaN;
    const cos = (u.x * w.x + u.y * w.y) / (lu * lw);
    return Math.acos(clamp(cos, -1, 1));
  }

  /** Measurements on the page's picture, used by the status line and tests. */
  function claims(s) {
    const m = mathPoints(s);
    const g = compute(s);
    const BQ = dist(m.B, m.Q);
    const radius = g.qOk ? dist(g.phantom.center, g.O) : NaN;
    const circum = { x: g.phantom.center.x - O.x, y: O.y - g.phantom.center.y };
    return {
      BQP: angleAt(m.Q, m.B, m.P),
      BOP: angleAt(m.O, m.B, m.P),
      BOQ: angleAt(m.O, m.B, m.Q),
      BPQ: angleAt(m.P, m.B, m.Q),
      BQ,
      phantomR: radius,
      midpointGap: g.qOk ? dist(circum, {
        x: (m.B.x + m.Q.x) / 2, y: (m.B.y + m.Q.y) / 2,
      }) : NaN,
      equalGap: Math.abs(angleAt(m.Q, m.B, m.P) - angleAt(m.O, m.B, m.P)),
      // Q and O must be on the same side of BP for the inscribed angles to
      // be equal rather than supplementary.
      sameArc: g.qOk && ((m.P.x - m.B.x) * (m.Q.y - m.B.y) -
        (m.P.y - m.B.y) * (m.Q.x - m.B.x)) *
        ((m.P.x - m.B.x) * (m.O.y - m.B.y) -
          (m.P.y - m.B.y) * (m.O.x - m.B.x)) > 0,
    };
  }

  /** The moves a player can make: three handles, three checkboxes, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: { ...state[name] } })),
      ...TOGGLES.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m || !finite(state.A) || !finite(state.B) || !finite(state.P)) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      if (m.name === "A" || m.name === "B") {
        // RestrictToLine(XAxis): the point keeps its x = O.x.
        next = { ...state, [m.name]: { x: O.x, y: p.y }, show: { ...state.show } };
        next.P = upgradeP(next);
      } else {
        // RestrictToCircle(circle): project the pointer onto k. No
        // UpgradeCircleP here, exactly as mouseDragged does it.
        const k = circleOf(state);
        const projected = onCircle(p, k);
        if (!projected) return null;
        next = { ...state, P: projected, show: { ...state.show } };
      }
    } else if (m.type === "toggle") {
      if (!TOGGLES.includes(m.name)) return null;
      next = { ...state, show: { ...state.show, [m.name]: !state.show[m.name] } };
    } else if (m.type === "reset") {
      // The applet has no reset; this restores the opening picture and keeps
      // the checkbox choices, as its panel keeps them when it is repainted.
      next = start({ show: state.show });
      return { ...next, moves: state.moves + 1, explored: true };
    }
    if (!next || !finite(next.P) || !circleOf(next) || !circleOf(next).r) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has nothing to win: one change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, O, REF, START_ANGLE, PARALLEL_EPS, EDGE,
    AXIS, SHOW_DEFAULT, HANDLES, TOGGLES,
    start, compute, mathPoints, circleOf, upgradeP, onCircle, intersect,
    circumcenter, signedAngle, angleAt, claims, clampPoint, dist, finite,
    legalMoves, move, result,
  };
})();
