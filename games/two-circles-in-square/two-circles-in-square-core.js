"use strict";

/*
 * TwoCirclesInSquare — Alexander Bogomolny's "Two Circles In Square"
 * illustration (cut-the-knot.org/Curriculum/Geometry/TwoCirclesInSquare.shtml).
 *
 * ABCD is a square. The small circle (the applet's CircleS) has diameter AB,
 * and the big circle (CircleB, the page's kappa) is centred at B with radius
 * BA, so it passes through A. E is the only draggable point; the applet keeps
 * it on the small circle (MoveablePoint.RestrictToCircle). F is where the ray
 * from B through E meets the big circle, and T (the page's proof calls the same
 * point G) is the second meeting of line AF with the small circle.
 *
 * The picture always shows angle DAF equal to angle EAF, whichever side of AB
 * E sits on: below AB the applet swaps D for Dp, A's mirror below AB, and the
 * equality survives with Dp in place of D (see ShowStatement in the bytecode).
 * The page states the problem for E on the semicircle inside the square, where
 * D itself is the point to use.
 *
 * Screen coordinates (y down), following the applet's init() on its suggested
 * 400x300 canvas: side = min(W,H)/3 = 100, A = (W/5, 3H/5) = (80,180),
 * B = (180,180), C = (180,80), D = (80,80), Dp = (80,280). The applet opens
 * with F at B + side*(cos 3pi/4, -sin 3pi/4), which puts the opening E due
 * above the small circle's centre, at (130,130).
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TwoCirclesInSquareCore. The position is
 * plain data: { E, showNames, showStatement, showHint, explored }.
 */

const TwoCirclesInSquareCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const SIDE = Math.min(VIEW.width, VIEW.height) / 3; // 100, the applet's min/3
  const A = { x: VIEW.width / 5, y: VIEW.height * 3 / 5 }; // (80,180)
  const B = { x: A.x + SIDE, y: A.y }; // (180,180)
  const C = { x: B.x, y: A.y - SIDE }; // (180,80)
  const D = { x: A.x, y: A.y - SIDE }; // (80,80)
  const Dp = { x: A.x, y: A.y + SIDE }; // (80,280), A's mirror below AB
  const MID = { x: (A.x + B.x) / 2, y: A.y }; // (130,180), centre of the small circle
  const SMALL = { c: MID, r: SIDE / 2 }; // CircleS: diameter AB
  const BIG = { c: B, r: SIDE }; // CircleB: centre B, through A

  /* The applet's opening F angle, the literal double from its init(). */
  const START_F_ANGLE = 2.356194490192345; // 3*pi/4
  /* E is kept this many radians away from A and B, where the picture
     degenerates (at B the ray BE is undefined; at A, F lands on A). */
  const EPS_ANGLE = 0.02;
  const DEG = 180 / Math.PI;
  const OPTION_KEYS = ["showNames", "showStatement", "showHint"];

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function unit(v) {
    const n = Math.hypot(v.x, v.y);
    return n ? point(v.x / n, v.y / n) : point(0, 0);
  }

  /** Angle at v between the rays v->p and v->q, in radians in [0, PI]. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (!n) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / n)));
  }

  /** Point of a circle at screen angle t (y down, angle from the +x axis). */
  function pointOnCircle(circle, t) {
    return point(circle.c.x + circle.r * Math.cos(t),
                 circle.c.y + circle.r * Math.sin(t));
  }

  /** The applet's opening F: B + side*(cos(3pi/4), -sin(3pi/4)) in screen y. */
  const START_F = point(B.x + BIG.r * Math.cos(START_F_ANGLE),
                        B.y - BIG.r * Math.sin(START_F_ANGLE));

  /** Intersections of the line through p,q with a circle (0, 1 or 2 points). */
  function lineCircle(p, q, circle) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const fx = p.x - circle.c.x, fy = p.y - circle.c.y;
    const a = dx * dx + dy * dy;
    if (!a) return [];
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - circle.r * circle.r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return [];
    const root = Math.sqrt(disc);
    return [point(p.x + dx * (-b - root) / (2 * a), p.y + dy * (-b - root) / (2 * a)),
            point(p.x + dx * (-b + root) / (2 * a), p.y + dy * (-b + root) / (2 * a))];
  }

  /** The applet's AdjustE(): the start E is the BF intersection far from B. */
  function otherPoint(points, near) {
    let best = points[0];
    for (const p of points) {
      if (!best || dist(p, near) > dist(best, near)) best = p;
    }
    return best;
  }

  const START_E = otherPoint(lineCircle(B, START_F, SMALL), B);

  /**
   * MoveablePoint.RestrictToCircle, plus keeping E off A and B: project the
   * offered point radially onto the small circle, then hold its screen angle
   * at least EPS_ANGLE away from 0 (B) and from +/-pi (A), keeping the side
   * the point was offered on.
   */
  function clamp(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return point(START_E.x, START_E.y);
    const d = sub(p, MID);
    if (Math.hypot(d.x, d.y) < 1e-9) return point(START_E.x, START_E.y);
    let phi = Math.atan2(d.y, d.x);
    if (Math.abs(phi) < EPS_ANGLE) phi = phi < 0 ? -EPS_ANGLE : EPS_ANGLE;
    else if (Math.abs(phi) > Math.PI - EPS_ANGLE) phi = Math.sign(phi) * (Math.PI - EPS_ANGLE);
    return pointOnCircle(SMALL, phi);
  }

  /** F: where the ray from B through E meets the big circle (AdjustF). */
  function pointF(E) {
    return add(B, mul(unit(sub(E, B)), BIG.r));
  }

  /**
   * T: the second meeting of line AF with the small circle. A is on the small
   * circle, so with v = F-A the parameter along A+s*v has roots s=0 (at A) and
   * s = 2*((MID-A).v)/|v|^2.
   */
  function pointT(F) {
    const v = sub(F, A);
    const len2 = dot(v, v);
    if (!len2) return point(A.x, A.y);
    const s = 2 * dot(sub(MID, A), v) / len2;
    return add(A, mul(v, s));
  }

  /** The position a new drawing opens with. */
  function start(options) {
    const o = options || {};
    return {
      E: point(START_E.x, START_E.y),
      showNames: o.showNames === undefined ? true : !!o.showNames,
      showStatement: o.showStatement === undefined ? true : !!o.showStatement,
      showHint: o.showHint === undefined ? false : !!o.showHint,
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state);
    s.explored = state.explored;
    return s;
  }

  /** Drag E; it stays on the small circle, just as the applet restricts it. */
  function move(state, p) {
    return Object.assign({}, state, { E: clamp(p), explored: true });
  }

  function setOption(state, key, value) {
    if (OPTION_KEYS.indexOf(key) < 0) return state;
    const next = Object.assign({}, state, { explored: true });
    next[key] = !!value;
    return next;
  }

  /** True when E/F are on the square's side of AB (screen y above A.y). */
  function aboveAB(E) {
    return E.y <= A.y;
  }

  /** Every point and angle of the picture, from the draggable point E. */
  function geometry(state) {
    const E = clamp(state.E);
    const F = pointF(E);
    const T = pointT(F);
    const below = F.y > A.y; // the applet's ShowStatement test, in screen y
    const angles = {
      DAF: angle(A, D, F),
      DpAF: angle(A, Dp, F),
      DAG: angle(A, D, T),
      EAF: angle(A, E, F),
      ABF: angle(B, A, F),
      ABE: angle(B, A, E),
      ABT: angle(B, A, T),
      TBF: angle(B, T, F),
      TBE: angle(B, T, E),
      TAE: angle(A, T, E),
    };
    return {
      A: A, B: B, C: C, D: D, Dp: Dp, MID: MID, E: E, F: F, T: T,
      small: SMALL, big: BIG, side: SIDE, below: below,
      statementPoint: below ? Dp : D,
      angles: angles,
      // AD (and its mirror) is perpendicular to AB, the line of both centres.
      tangentDot: dot(sub(D, A), sub(B, A)),
    };
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  /** What the status line says; the numbers come from the current picture. */
  function describe(state) {
    const g = geometry(state);
    const a = g.angles;
    const fmt = (r) => (r * DEG).toFixed(1) + "°";
    const first = g.below ? "∠D′AF" : "∠DAF";
    if (state.showHint) {
      return `BT halves angle ABF: ∠ABT = ∠TBF = ${fmt(a.ABT)}. `
        + `And ${first} = ∠EAF = ${fmt(a.EAF)}.`;
    }
    if (state.showStatement) {
      return `${first} = ∠EAF = ${fmt(a.EAF)} — the two marked angles at A are equal.`;
    }
    return `Drag E round the small circle: ${first} always equals ∠EAF (${fmt(a.EAF)}).`;
  }

  return {
    VIEW: VIEW, SIDE: SIDE, A: A, B: B, C: C, D: D, Dp: Dp, MID: MID,
    SMALL: SMALL, BIG: BIG, START_F: START_F, START_E: START_E,
    START_F_ANGLE: START_F_ANGLE, EPS_ANGLE: EPS_ANGLE, DEG: DEG,
    OPTION_KEYS: OPTION_KEYS,
    point: point, add: add, sub: sub, mul: mul, dot: dot, dist: dist,
    unit: unit, angle: angle, pointOnCircle: pointOnCircle,
    lineCircle: lineCircle, otherPoint: otherPoint, clamp: clamp,
    pointF: pointF, pointT: pointT, aboveAB: aboveAB,
    start: start, reset: reset, move: move, setOption: setOption,
    geometry: geometry, result: result, describe: describe,
  };
})();
