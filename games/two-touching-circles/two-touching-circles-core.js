"use strict";

/*
 * Two Touching Circles, from Alexander Bogomolny's applet TwoTouchingCircles
 * (cut-the-knot.org/Outline/Geometry/TwoTouchingCircles.shtml).
 *
 * Two circles have centres P and Q and touch at A, on the line of centres
 * between them. A line through A meets the first circle again at B and the
 * second again at C. The claim to see is BP || CQ: the triangles BAP and CAQ
 * are isosceles (PA = PB and QA = QC are radii), the angles BAP and CAQ at A
 * are vertical angles, so the other base angles ABP and ACQ are equal, and
 * equal alternate interior angles for the transversal BC make BP parallel
 * to CQ.
 *
 * The player drags the centres P and Q, the touching point A (which slides
 * along the line PQ, keeping its share coefA of the way from Q towards P),
 * and an aiming point that fixes the direction of the line through A. Three
 * switches show the names, the two full lines BP and CQ (the statement), and
 * angle marks plus equal-side ticks (the hint).
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TwoTouchingCirclesCore, so the page loads
 * it with a plain <script> and porting/check-two-touching-circles.mjs loads
 * it in Node. The position is plain data and every function returns a new
 * position.
 */
const TwoTouchingCirclesCore = (() => {
  const WIDTH = 450;
  const HEIGHT = 400;
  /** The touching point's share: A = COEF0*P + (1-COEF0)*Q at the start. */
  const COEF0 = 0.7;
  /** Compute() draws no B or C while a radius is under this many board units. */
  const NO_DRAW_R = 1.5;
  /** Other() treats an intersection closer than this to A as A itself. */
  const OTHER_EPS = 1;
  const HANDLES = ["P", "Q", "A", "aim"];
  const OPTION_KEYS = ["showNames", "showStatement", "showHint"];
  const EPS = 1e-12;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const dx = p.x - q.x, dy = p.y - q.y;
    return dx * dx + dy * dy;
  };
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => ({
    x: clamp(p.x, 8, WIDTH - 8),
    y: clamp(p.y, 8, HEIGHT - 8),
  });
  const copy = (p) => ({ x: p.x, y: p.y });

  /** Angle at v between the rays to p and q, in radians in [0, PI]. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (!la || !lb) return 0;
    return clamp(Math.acos(clamp(dot(a, b) / (la * lb), -1, 1)), 0, Math.PI);
  }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    const len = dist(a, b);
    return len < EPS ? dist(p, a) : Math.abs(cross(sub(b, a), sub(p, a))) / len;
  }

  /** Foot of the perpendicular from p onto the line through a and b. */
  function foot(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    if (len2 < EPS) return copy(a);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /**
   * GeoSDoub.NearestPoint(p, a, b), as written: the foot on line ab, except
   * that a point within sqrt(0.1) of a is returned unchanged.
   */
  function nearestPoint(p, a, b) {
    if (sqDist(p, a) < 0.1) return copy(p);
    return foot(p, a, b);
  }

  /** InsideTest.IsInside(p, a, b): (p-a).(p-b) <= 0, p inside circle on ab. */
  function isInside(p, a, b) {
    return dot(sub(p, a), sub(p, b)) <= 0;
  }

  /** The touching point for a given coefA: coefA*P + (1-coefA)*Q. */
  function touchFor(coef, P, Q) {
    return {
      x: coef * P.x + (1 - coef) * Q.x,
      y: coef * P.y + (1 - coef) * Q.y,
    };
  }

  /**
   * coefA from a touching point A: ((A-Q).(P-Q)) / |P-Q|^2, the formula
   * UpgradePoints writes when A is dragged. Null when P and Q coincide.
   */
  function coefFor(A, P, Q) {
    const len2 = sqDist(P, Q);
    if (len2 < EPS) return null;
    return dot(sub(A, Q), sub(P, Q)) / len2;
  }

  function clone(state) {
    return {
      P: copy(state.P), Q: copy(state.Q), A: copy(state.A), aim: copy(state.aim),
      coef: state.coef,
      showNames: state.showNames,
      showStatement: state.showStatement,
      showHint: state.showHint,
      moves: state.moves || 0,
      explored: !!state.explored,
    };
  }

  /* ------------------------------------------------------------- positions */

  /** The opening picture: P, Q and the aiming point where the applet puts them. */
  function start(options) {
    const o = options || {};
    const state = {
      P: { x: WIDTH / 5, y: HEIGHT / 2 },
      Q: { x: 3 * WIDTH / 5, y: HEIGHT / 2 },
      aim: { x: WIDTH - 20, y: 20 },
      coef: COEF0,
      showNames: true,      // the ShowNames parameter defaults to "1"
      showStatement: false, // the other two switches start unticked
      showHint: false,
      moves: 0,
      explored: false,
    };
    if (finite(o.P)) state.P = clampPoint(o.P);
    if (finite(o.Q)) state.Q = clampPoint(o.Q);
    if (finite(o.aim)) state.aim = clampPoint(o.aim);
    if (Number.isFinite(o.coef)) state.coef = o.coef;
    if (finite(o.A)) {
      // An explicit touching point: keep it, and take its coefA instead.
      state.A = copy(o.A);
      const c = coefFor(state.A, state.P, state.Q);
      if (c !== null) state.coef = c;
    } else {
      state.A = touchFor(state.coef, state.P, state.Q);
    }
    for (const key of OPTION_KEYS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /** The moves a player can make: drag a point, tick a switch, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: copy(state[name]) })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    const next = clone(state);
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      if (m.name === "P" || m.name === "Q") {
        next[m.name] = clampPoint(m.point);
        // UpgradePoints: dragging a centre carries A along at the same coefA.
        next.A = touchFor(next.coef, next.P, next.Q);
      } else if (m.name === "A") {
        // A is tied to the line of centres: the mover keeps it at the nearest
        // point of line PQ, and coefA is recomputed from the new position.
        next.A = nearestPoint(m.point, next.P, next.Q);
        const c = coefFor(next.A, next.P, next.Q);
        if (c !== null) next.coef = c;
      } else {
        next.aim = clampPoint(m.point);
      }
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next[m.key] = m.value;
    } else if (m.type === "reset") {
      const kept = {};
      for (const key of OPTION_KEYS) kept[key] = state[key];
      const fresh = start(kept);
      fresh.moves = (state.moves || 0) + 1;
      fresh.explored = true;
      return fresh;
    } else {
      return null;
    }
    next.moves = (state.moves || 0) + 1;
    next.explored = true;
    return next;
  }

  /** A picture has no win or loss: it counts as explored once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* --------------------------------------------------------------- geometry */

  /**
   * The second meeting of line A-aim with each circle, by the chord formula
   * along the unit direction u from A: on circle(P, PA) the points A + t*u
   * satisfy t = 0 (the point A) and t = -2*u.(A-P), so B = A - 2*(u.(A-P))*u.
   * GeoSDoub.Intersect plus Other() picks the same second point; the logic
   * test transcribes that intersection independently and compares the two.
   */
  function secondPoint(centre, A, u) {
    const t = -2 * dot(sub(A, centre), u);
    // On the common tangent the second point is A itself; snap the
    // floating-point residue away so the angles there read 0, not noise.
    if (Math.abs(t) < 1e-10) return copy(A);
    return add(A, mul(u, t));
  }

  /** Everything the picture needs at a position. */
  function compute(state) {
    const { P, Q, A, aim } = state;
    const r1 = dist(P, A), r2 = dist(Q, A);
    const base = {
      P: copy(P), Q: copy(Q), A: copy(A), aim: copy(aim),
      r1: r1, r2: r2,
      between: isInside(A, P, Q),
      onCentreLine: dist(P, Q) < EPS ? dist(A, P) < EPS : distanceToLine(A, P, Q) < 1e-9,
    };
    if (r1 < NO_DRAW_R || r2 < NO_DRAW_R) {
      return { ...base, valid: false, reason: "tiny", B: null, C: null, cross: null, parallel: null, angles: null };
    }
    const dirLen = dist(A, aim);
    if (dirLen < EPS) {
      return { ...base, valid: false, reason: "aim", B: null, C: null, cross: null, parallel: null, angles: null };
    }
    const u = mul(sub(aim, A), 1 / dirLen);
    const B = secondPoint(P, A, u);
    const C = secondPoint(Q, A, u);
    const bp = sub(P, B), cq = sub(Q, C);
    const crossVal = cross(bp, cq);
    const lb = Math.hypot(bp.x, bp.y), lc = Math.hypot(cq.x, cq.y);
    // Parallel means the cross product of BP and CQ is zero. When a length is
    // zero (B = P, only on the centre line) the lines are the same line, and
    // the cross product is still 0.
    const parallel = lb < EPS || lc < EPS
      ? Math.abs(crossVal) < 1e-9
      : Math.abs(crossVal) / (lb * lc) < 1e-9;
    return {
      ...base, valid: true, reason: null, B: B, C: C, u: u,
      cross: crossVal, parallel: parallel,
      angles: {
        BAP: angleAt(A, B, P),
        CAQ: angleAt(A, C, Q),
        ABP: angleAt(B, A, P),
        ACQ: angleAt(C, A, Q),
        BPA: angleAt(P, B, A),
        CQA: angleAt(Q, C, A),
      },
    };
  }

  /**
   * DrawExtraLine's choice for the line of centres: the segment joining the
   * two points of {A, P, Q} such that the third lies inside the circle on
   * that pair as diameter. Null when the three form an acute triangle, which
   * the original code draws nothing for.
   */
  function centreSegment(state) {
    const { P, Q, A } = state;
    if (isInside(P, A, Q)) return [copy(A), copy(Q)];
    if (isInside(Q, A, P)) return [copy(A), copy(P)];
    if (isInside(A, P, Q)) return [copy(P), copy(Q)];
    return null;
  }

  /** The plain position saved for the player's record. */
  function position(state) {
    const g = compute(state);
    return {
      P: copy(state.P), Q: copy(state.Q), A: copy(state.A), aim: copy(state.aim),
      coef: state.coef,
      r1: g.r1, r2: g.r2,
      B: g.B ? copy(g.B) : null,
      C: g.C ? copy(g.C) : null,
      between: g.between,
      parallel: g.parallel,
      showNames: state.showNames,
      showStatement: state.showStatement,
      showHint: state.showHint,
    };
  }

  return {
    WIDTH, HEIGHT, COEF0, NO_DRAW_R, OTHER_EPS, HANDLES, OPTION_KEYS,
    add, sub, mul, dot, cross, dist, sqDist, midpoint, finite, clamp, clampPoint,
    angleAt, distanceToLine, foot, nearestPoint, isInside,
    touchFor, coefFor, start, legalMoves, move, result, compute, centreSegment, position,
  };
})();
