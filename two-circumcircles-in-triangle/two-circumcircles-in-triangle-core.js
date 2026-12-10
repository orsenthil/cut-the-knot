"use strict";

/*
 * TwoCircumcirclesInTriangleCore — Alexander Bogomolny's
 * "Two Circumcircles in Triangle".
 *
 * A triangle ABC has a point P on the side AB.  Circle A is the
 * circumcircle of APC (centre O) and circle B is the circumcircle of BPC
 * (centre O').  The line from A through O' meets circle A again at M, and
 * the line from C through M meets circle B again at D.  The picture asks
 * when O lies on AC and O' lies on BC at the same time — they do so
 * together, exactly when angle APC is a right angle, i.e. when CP is
 * perpendicular to AB — and what then happens to CM and DM.
 *
 * A, B and C are draggable; P slides along AB and keeps the same fraction
 * of the way from A to B when A or B moves.  This file is the geometry
 * only: no document, no window.  It defines one global,
 * TwoCircumcirclesInTriangleCore, so the page loads it with a plain
 * <script> and porting/check-two-circumcircles-in-triangle.mjs loads it
 * in Node.  Positions are plain data in the SVG viewBox units (400x300).
 */

const TwoCircumcirclesInTriangleCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 24;

  /* The starting triangle, and P's starting fraction of the way from A
   * to B (0 = at A, 1 = at B).  The applet starts with the matching
   * coefficient 0.7 measured from B, i.e. 0.3 from A. */
  const HOME = {
    A: { x: 60, y: 240 },
    B: { x: 340, y: 240 },
    C: { x: 180, y: 60 },
  };
  const HOME_T = 0.3;

  /* Drawing tolerances, in viewBox units, as in the applet: the circles
   * are not drawn when P is within END_TOL of A or B, and the special
   * position is recognised when the two centre-to-midpoint distances
   * together are below FINISH_TOL (the applet's threshold of 2). */
  const END_TOL = 2;
  const FINISH_TOL = 2;
  const BD_TOL = 1;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** Angle at v between the rays v->p and v->q, in radians, in [0, PI]. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (!n) return 0;
    return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / n)));
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const v = sub(b, a);
    const n = Math.hypot(v.x, v.y);
    return n ? Math.abs(cross(sub(p, a), v)) / n : dist(p, a);
  }

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Keep a dragged corner inside the board with room for its label. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /** The point a fraction t of the way from a to b (t = 0 at a, 1 at b). */
  function pointAt(a, b, t) {
    return point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  }

  /** The fraction along a->b of the projection of p onto that line,
   * clamped to [0, 1] so p lands on the segment, not its extension. */
  function fractionAlong(a, b, p) {
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (!len2) return 0;
    const t = dot(sub(p, a), v) / len2;
    return Math.max(0, Math.min(1, t));
  }

  /** The nearest point to p on the segment AB. */
  function pointOnSegmentAB(a, b, p) {
    return pointAt(a, b, fractionAlong(a, b, p));
  }

  /**
   * Circumcentre of a, b, c from the standard determinant formula, or
   * null when the three points are collinear.  (The logic test rebuilds
   * it from intersecting perpendicular bisectors instead.)
   */
  function circumcenter(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const a2 = a.x * a.x + a.y * a.y;
    const b2 = b.x * b.x + b.y * b.y;
    const c2 = c.x * c.x + c.y * c.y;
    const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
    const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
    const o = point(x, y);
    return Number.isFinite(x) && Number.isFinite(y) ? o : null;
  }

  /**
   * Circumcircle through a, b, c.  The radius is the mean of the three
   * centre-to-vertex distances, as the applet's GetCircle computes it
   * (for an exact centre the three distances are already equal).
   */
  function circumcircle(a, b, c) {
    const o = circumcenter(a, b, c);
    if (!o) return null;
    const r = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    if (!Number.isFinite(r) || r <= 1e-9) return null;
    return { c: o, r: r };
  }

  /**
   * The second meeting of the line from v towards `towards` with circle:
   * v is on the circle, the other intersection is v + t*d with
   * t = -2 (v - centre).d / (d.d).  Null when the direction is undefined.
   */
  function secondOnCircle(v, towards, circle) {
    const d = sub(towards, v);
    const den = dot(d, d);
    if (!Number.isFinite(den) || den < 1e-12) return null;
    const t = -2 * dot(sub(v, circle.c), d) / den;
    if (!Number.isFinite(t)) return null;
    return add(v, mul(d, t));
  }

  /**
   * Every point of the picture from A, B, C and P on AB, or null when
   * the picture is not drawn: P within END_TOL of A or B, a degenerate
   * triangle, or a construction line that defines no second point.
   */
  function compute(a, b, c, p) {
    const pts = [a, b, c, p];
    if (pts.some((q) => !q || !Number.isFinite(q.x) || !Number.isFinite(q.y))) return null;
    if (dist(p, a) < END_TOL || dist(p, b) < END_TOL) return null;

    const circleA = circumcircle(a, p, c); // circumcircle of APC
    const circleB = circumcircle(b, p, c); // circumcircle of BPC
    if (!circleA || !circleB) return null;
    const O = circleA.c, Op = circleB.c;

    const M = secondOnCircle(a, Op, circleA); // AO' meets circle A again
    if (!M) return null;
    const D = secondOnCircle(c, M, circleB); // CM meets circle B again
    if (!D) return null;

    // The applet's "finished" test: how far each centre is from the
    // midpoint of the side it would lie on (AC for O, BC for O').
    const dO = dist(O, midpoint(a, c));
    const dOp = dist(Op, midpoint(b, c));
    const finishErr = dO + dOp;

    // The hint's extra line through B and D.  When D is essentially B
    // itself the applet draws the tangent to circle B at D instead: the
    // line through D perpendicular to the radius O'D.
    let bd;
    if (dist(b, D) < BD_TOL) {
      const rad = sub(D, Op);
      const n = Math.hypot(rad.x, rad.y);
      if (!n) return null;
      const perp = point(-rad.y / n, rad.x / n);
      bd = { p: sub(D, mul(perp, 90)), q: add(D, mul(perp, 90)), tangent: true };
    } else {
      bd = { p: point(b.x, b.y), q: point(D.x, D.y), tangent: false };
    }

    return {
      A: point(a.x, a.y), B: point(b.x, b.y), C: point(c.x, c.y), P: point(p.x, p.y),
      O: O, Op: Op, M: M, D: D,
      circleA: circleA, circleB: circleB,
      finished: finishErr < FINISH_TOL,
      finishErr: finishErr,
      distOToMidAC: dO,
      distOpToMidBC: dOp,
      bd: bd,
      lengths: {
        CM: dist(c, M), DM: dist(D, M), BM: dist(b, M),
        CD: dist(c, D), AM: dist(a, M),
      },
      angles: {
        APC: angle(p, a, c),
        BPC: angle(p, b, c),
        AMC: angle(M, a, c),
        CMOp: angle(M, c, Op),
        CDB: angle(D, c, b),
      },
    };
  }

  /** The position a new exploration starts from. */
  function start(options) {
    const o = options || {};
    return {
      A: point(HOME.A.x, HOME.A.y),
      B: point(HOME.B.x, HOME.B.y),
      C: point(HOME.C.x, HOME.C.y),
      P: pointAt(HOME.A, HOME.B, HOME_T),
      t: HOME_T,
      options: {
        names: o.names === undefined ? true : !!o.names,
        hint: !!o.hint,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state ? state.options : {});
    s.explored = !!(state && state.explored);
    return s;
  }

  /**
   * Move one draggable point.  Dragging A or B carries P along, keeping
   * its fraction t of AB (the applet fixes P while A or B is dragged and
   * keeps that same fraction); dragging P re-projects it onto AB.
   * Unknown names leave the state untouched.
   */
  function move(state, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    if (name !== "A" && name !== "B" && name !== "C" && name !== "P") return state;
    const next = {
      A: point(state.A.x, state.A.y),
      B: point(state.B.x, state.B.y),
      C: point(state.C.x, state.C.y),
      P: point(state.P.x, state.P.y),
      t: state.t,
      options: Object.assign({}, state.options),
      explored: true,
    };
    if (name === "P") {
      next.t = fractionAlong(next.A, next.B, p);
      next.P = pointAt(next.A, next.B, next.t);
    } else if (name === "A" || name === "B") {
      next[name] = clamp(point(p.x, p.y));
      next.P = pointAt(next.A, next.B, next.t);
    } else {
      next.C = clamp(point(p.x, p.y));
    }
    return next;
  }

  function setOption(state, name, on) {
    if (!state.options || !(name in state.options)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /** All the points of the drawing for a state, P kept on AB by t. */
  function geometry(state) {
    const p = pointAt(state.A, state.B, state.t);
    return compute(state.A, state.B, state.C, p);
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** What the status line says.  The hint only bites in the special
   * position, exactly as the applet enables its hint checkbox only then. */
  function describe(state) {
    if (dist(state.P, state.A) < END_TOL || dist(state.P, state.B) < END_TOL) {
      return "P is too close to A or B, so the two circumcircles are not drawn. Slide P along AB, away from the ends.";
    }
    const g = geometry(state);
    if (!g) return "Move the points so A, B and C make a proper triangle.";
    if (g.finished) {
      const cm = g.lengths.CM.toFixed(1), dm = g.lengths.DM.toFixed(1);
      if (state.options.hint) {
        return `O is on AC and O′ is on BC. Angles AMC and CDB are right angles, MO′ is parallel to BD, and M is the midpoint of CD: CM = ${cm}, DM = ${dm}.`;
      }
      return `Now O lies on AC and O′ lies on BC, and CM = ${cm} matches DM = ${dm}. Tick Hint to see why.`;
    }
    return "O is off AC and O′ is off BC. Slide P along AB and watch the two centres move together.";
  }

  return {
    VIEW: VIEW, HOME: HOME, HOME_T: HOME_T, PAD: PAD,
    END_TOL: END_TOL, FINISH_TOL: FINISH_TOL, BD_TOL: BD_TOL,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, angle: angle,
    distanceToLine: distanceToLine, lineIntersection: lineIntersection,
    clamp: clamp, pointAt: pointAt, fractionAlong: fractionAlong,
    pointOnSegmentAB: pointOnSegmentAB,
    circumcenter: circumcenter, circumcircle: circumcircle,
    secondOnCircle: secondOnCircle, compute: compute, geometry: geometry,
    start: start, reset: reset, move: move, setOption: setOption,
    result: result, describe: describe,
  };
})();
