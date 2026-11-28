"use strict";

/*
 * Product In Ellipse — the geometry of Alexander Bogomolny's Java applet
 * ProductInEllipse (cut-the-knot.org/Curriculum/Geometry/ProductInEllipse.shtml;
 * the live page still embeds the applet, twice, with and without Show=1).
 *
 * The ellipse sits in a rectangle whose four corners can be dragged. A point T
 * on the ellipse can be dragged too; the tangents at T and at the point opposite
 * T are parallel. Dropping perpendiculars from the two foci F1, F2 to the first
 * tangent gives P1, P2, and dropping one from F2 to the second gives P'. The
 * surprising fact is that |F1P1| * |F2P2| = |F2P2| * |F2P'| = b², the square of
 * the minor semiaxis, whatever T and whatever the ellipse.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. The
 * construction follows the bytecode, including its quirks: the rectangle's
 * centre never moves when a corner is dragged, a corner drag is refused within
 * 10 px of the centre, T is projected back onto the ellipse after every drag,
 * the tangents come from CTKEllipse.TangentAt's radius-1000 circle trick, and
 * the applet's own U intersections lie on the diameter P2P' (the page's hint
 * describes the perpendicular chord instead; both are computed here).
 */

const ProductInEllipseCore = (() => {
  // The two applets on the page use WIDTH=500 HEIGHT=450. init() uses Java int
  // division: 500/4 = 125 and 450/8 = 56, so the opening half-height is 56.
  const WIDTH = 500;
  const HEIGHT = 450;
  const CIRCLE_R = 1000;          // CTKEllipse.TangentAt's auxiliary circle
  const CENTRE_GUARD = 10;        // PointIsGood
  const NEAR_EPS = 0.1;           // GeoSDoub.NearestPoint's SqDist guard
  const LINE_EPS = 1;             // GeoSDoub.Intersect's axis-choice cutoff
  const START_ANGLE = -2.356194490192345; // -PI/4, from init()

  const CORNERS = ["V0", "V1", "V2", "V3"];
  const TOGGLES = ["names", "hint", "circle"];
  const HANDLES = [...CORNERS, "T"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampPoint = (p) => finite(p)
    ? { x: clamp(p.x, 0, WIDTH), y: clamp(p.y, 0, HEIGHT) }
    : null;

  /** CENTRE, A and B, exactly as CTKEllipse.EllipseUpdated computes them. */
  function ellipseFromCorners(V) {
    return {
      center: { x: (V[0].x + V[1].x) / 2, y: (V[1].y + V[2].y) / 2 },
      a: (V[1].x - V[0].x) / 2,
      b: (V[1].y - V[2].y) / 2,
    };
  }

  function ellipseAt(e, angle) {
    return {
      x: e.center.x + e.a * Math.cos(angle),
      y: e.center.y + e.b * Math.sin(angle),
    };
  }

  /**
   * GeoSDoub.ComputeSignedAngle(centre, centre+(200,0), p). The applet uses
   * the law of cosines and FindOrientation; for finite points this is the
   * angle of p about the centre, positive below it (screen y grows downwards).
   */
  function signedAngle(e, p) {
    const a = e.center;
    const b = { x: a.x + 200, y: a.y };
    const den = 2 * dist(a, p) * dist(a, b);
    if (!den || !Number.isFinite(den)) return NaN;
    const cos = (sqDist(a, p) + sqDist(a, b) - sqDist(p, b)) / den;
    let angle = Math.acos(clamp(cos, -1, 1));
    // The literal bytecode's second test is (b-a)·(b-a) < 0, never true.
    const o = cross(sub(b, a), sub(p, a));
    return o > 0 ? angle : -angle;
  }

  /** KeepOnEllipse: project a dragged point onto the ellipse by its angle. */
  function keepOnEllipse(e, p) {
    const angle = signedAngle(e, p);
    return Number.isFinite(angle) ? ellipseAt(e, angle) : null;
  }

  /** MaintainRect: one corner dragged, the other three mirror about O. */
  function maintainRect(V, which, point, center) {
    const out = V.map(copy);
    const dx = center.x - point.x;
    const dy = center.y - point.y;
    out[which] = copy(point);
    if (which === 0) {
      out[1] = { x: center.x + dx, y: center.y - dy };
      out[2] = { x: center.x + dx, y: center.y + dy };
      out[3] = { x: center.x - dx, y: center.y + dy };
    } else if (which === 1) {
      out[0] = { x: center.x + dx, y: center.y - dy };
      out[2] = { x: center.x - dx, y: center.y + dy };
      out[3] = { x: center.x + dx, y: center.y + dy };
    } else if (which === 2) {
      out[0] = { x: center.x + dx, y: center.y + dy };
      out[1] = { x: center.x - dx, y: center.y + dy };
      out[3] = { x: center.x + dx, y: center.y - dy };
    } else {
      out[0] = { x: center.x - dx, y: center.y + dy };
      out[1] = { x: center.x + dx, y: center.y + dy };
      out[2] = { x: center.x + dx, y: center.y - dy };
    }
    return out;
  }

  /**
   * CTKEllipse.TangentAt: map T to the radius-1000 circle at the origin,
   * ask DoubCircle.Tangent for a second point on the circle's tangent there,
   * and map that point back. For T on the ellipse the result is the line
   * through T with direction (-A*v, B*u), u=(T.x-O.x)/A, v=(T.y-O.y)/B.
   * A circle point off the circle by more than 1 px makes Tangent return null.
   */
  function tangentAt(e, p) {
    if (!e.a || !e.b) return null;
    const u = (p.x - e.center.x) / e.a;
    const v = (p.y - e.center.y) / e.b;
    const circlePoint = { x: CIRCLE_R * u, y: CIRCLE_R * v };
    if (!Number.isFinite(circlePoint.x) || !Number.isFinite(circlePoint.y) ||
        Math.abs(Math.hypot(circlePoint.x, circlePoint.y) - CIRCLE_R) > 1) return null;
    // DoubCircle.Tangent(C,P) = P + (C.y-P.y, C.x-P.x); here C = (0,0).
    const second = { x: circlePoint.x - circlePoint.y, y: circlePoint.y + circlePoint.x };
    const q = {
      x: e.center.x + (second.x * e.a) / CIRCLE_R,
      y: e.center.y + (second.y * e.b) / CIRCLE_R,
    };
    return { a: copy(p), b: q };
  }

  /** GeoSDoub.NearestPoint(P,A,B): the foot of the perpendicular. */
  function foot(p, a, b) {
    if (sqDist(p, a) < NEAR_EPS) return copy(p);
    const d = sub(b, a);
    const len2 = d.x * d.x + d.y * d.y;
    if (!len2) return { x: NaN, y: NaN };
    const t = ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / len2;
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }

  /** GeoSDoub.Dist(P,line), including its "point is on the line end" guard. */
  function distanceToLine(p, a, b) {
    if (sqDist(p, a) < NEAR_EPS) return 0;
    const d = sub(b, a);
    const len = Math.hypot(d.x, d.y);
    if (!len) return NaN;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** GeoSDoub.Intersect(DoubLine,DoubCircle), with the applet's axis choice. */
  function lineCircleIntersections(p, q, center, radius) {
    const hits = [];
    if (Math.abs(p.y - q.y) > LINE_EPS) {
      const m = (p.x - q.x) / (p.y - q.y);
      const b = q.x - m * q.y;
      const aa = m * m + 1;
      const bb = m * (b - center.x) - center.y;
      const cc = center.y * center.y + (b - center.x) ** 2 - radius * radius;
      const disc = bb * bb - aa * cc;
      if (!Number.isFinite(disc) || disc < 0) return null;
      const root = Math.sqrt(disc);
      const y1 = (-bb + root) / aa, y2 = (-bb - root) / aa;
      hits.push({ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 });
    } else if (Math.abs(p.x - q.x) > LINE_EPS) {
      const m = (p.y - q.y) / (p.x - q.x);
      const b = q.y - m * q.x;
      const aa = m * m + 1;
      const bb = m * (b - center.y) - center.x;
      const cc = center.x * center.x + (b - center.y) ** 2 - radius * radius;
      const disc = bb * bb - aa * cc;
      if (!Number.isFinite(disc) || disc < 0) return null;
      const root = Math.sqrt(disc);
      const x1 = (-bb + root) / aa, x2 = (-bb - root) / aa;
      hits.push({ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b });
    } else {
      return null;
    }
    return hits.every(finite) ? hits : null;
  }

  /**
   * The whole picture. `foci` lie along the longer axis; P = [P1,P2,P'];
   * `circle` has P2P' as diameter. The applet's own U is where its chord line
   * through F2 meets that circle: the line is parallel to the diameter, so U
   * is just P2 and P'. `hint` is the perpendicular chord the page describes,
   * through F2, with half-length b by the intersecting-chords theorem.
   */
  function compute(state) {
    const e = ellipseFromCorners(state.V);
    const a = Math.abs(e.a), b = Math.abs(e.b);
    const major = Math.max(a, b), minor = Math.min(a, b);
    const horizontal = a > b;
    const focal = Math.sqrt(major * major - minor * minor);
    if (Number.isNaN(focal)) return { nan: true, ellipse: e };
    const c = e.center;
    const F = horizontal
      ? [{ x: c.x - focal, y: c.y }, { x: c.x + focal, y: c.y }]
      : [{ x: c.x, y: c.y - focal }, { x: c.x, y: c.y + focal }];
    const T = copy(state.T);
    const S = { x: 2 * c.x - T.x, y: 2 * c.y - T.y };
    const tangent = tangentAt(e, T);
    const secondTangent = tangentAt(e, S);
    if (!tangent || !secondTangent) {
      return { nan: true, ellipse: e, center: c, a, b, major, minor, focal, horizontal, F, T, S };
    }
    const P = [foot(F[0], tangent.a, tangent.b),
      foot(F[1], tangent.a, tangent.b),
      foot(F[1], secondTangent.a, secondTangent.b)];
    const M = midpoint(P[1], P[2]);
    const radius = dist(M, P[1]);
    const circle = { center: M, radius };
    // Compute(): new DoubPoint(F2.x + P1.y - P2.y, F2.y - P1.x + P2.x).
    const L = {
      x: F[1].x + P[0].y - P[1].y,
      y: F[1].y - P[0].x + P[1].x,
    };
    const Uapplet = lineCircleIntersections(F[1], L, M, radius);
    // The page's hint chord is perpendicular to P2P', hence parallel to the
    // tangent; F2 is its foot on the diameter, so its half-length is b.
    const d = sub(tangent.b, tangent.a);
    const len = Math.hypot(d.x, d.y);
    const dir = len ? { x: d.x / len, y: d.y / len } : { x: 1, y: 0 };
    const hint = [add(F[1], mul(dir, minor)), add(F[1], mul(dir, -minor))];
    const d1 = distanceToLine(F[0], tangent.a, tangent.b);
    const d2 = distanceToLine(F[1], tangent.a, tangent.b);
    const dp = distanceToLine(F[1], secondTangent.a, secondTangent.b);
    return {
      nan: false, ellipse: e, center: c, a, b, major, minor, focal, horizontal,
      F, T, S, P, M, circle, tangent, secondTangent, Uapplet, hint,
      d1, d2, dp, product: d1 * d2, product2: d2 * dp,
      footRadius: [dist(F[0], c), dist(F[1], c), dist(P[0], c), dist(P[1], c), dist(P[2], c)],
    };
  }

  /** The position a new illustration starts from (Show=1 in the second applet). */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const cx = finite(o.center) ? o.center.x : width / 2;
    const cy = finite(o.center) ? o.center.y : height / 2;
    const halfW = Number.isFinite(o.a) ? o.a : Math.trunc(width / 4);   // Java int / 4
    const halfH = Number.isFinite(o.b) ? o.b : Math.trunc(height / 8);  // Java int / 8
    const V = o.V ? o.V.map(copy) : [
      { x: cx - halfW, y: cy + halfH }, { x: cx + halfW, y: cy + halfH },
      { x: cx + halfW, y: cy - halfH }, { x: cx - halfW, y: cy - halfH },
    ];
    const e = ellipseFromCorners(V);
    const T = finite(o.T) ? copy(o.T) : ellipseAt(e, START_ANGLE);
    const show = o.show === undefined ? true : !!o.show;
    return {
      center: { x: cx, y: cy }, V, T,
      showNames: o.showNames === undefined ? show : !!o.showNames,
      showHint: o.showHint === undefined ? show : !!o.showHint,
      showCircle: o.showCircle === undefined ? show : !!o.showCircle,
      moves: 0,
    };
  }

  /** The moves the illustration accepts: five handles, three checkboxes, reset. */
  function legalMoves(state) {
    return [
      ...CORNERS.map((name, i) => ({ type: "corner", name, point: copy(state.V[i]) })),
      { type: "point", name: "T", point: copy(state.T) },
      ...TOGGLES.map((name) => ({
        type: "toggle", name,
        value: !(name === "names" ? state.showNames : name === "hint" ? state.showHint : state.showCircle),
      })),
      { type: "reset" },
    ];
  }

  /** Apply one move, returning a new position or null when it is not allowed. */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "reset") {
      const fresh = start({
        showNames: state.showNames, showHint: state.showHint, showCircle: state.showCircle,
      });
      fresh.moves = state.moves + 1;
      return fresh;
    }
    if (m.type === "toggle") {
      if (!TOGGLES.includes(m.name)) return null;
      const key = m.name === "names" ? "showNames" : m.name === "hint" ? "showHint" : "showCircle";
      return { ...state, [key]: typeof m.value === "boolean" ? m.value : !state[key], moves: state.moves + 1 };
    }
    if (m.type === "show") {
      const v = typeof m.value === "boolean" ? m.value : true;
      return { ...state, showNames: v, showHint: v, showCircle: v, moves: state.moves + 1 };
    }
    if (!finite(m.point)) return null;
    const next = { ...state, V: state.V.map(copy), T: copy(state.T), moves: state.moves + 1 };
    if (m.type === "corner") {
      const i = CORNERS.indexOf(m.name);
      if (i < 0) return null;
      // PointIsGood: Java compares with width/2, height/2, not the centre.
      if (Math.abs(m.point.x - WIDTH / 2) <= CENTRE_GUARD &&
          Math.abs(m.point.y - HEIGHT / 2) <= CENTRE_GUARD) return null;
      const p = copy(m.point);
      next.V = maintainRect(state.V, i, p, ellipseFromCorners(state.V).center);
      next.T = keepOnEllipse(ellipseFromCorners(next.V), state.T);
    } else if (m.type === "point") {
      if (m.name !== "T") return null;
      next.T = keepOnEllipse(ellipseFromCorners(state.V), m.point);
    } else {
      return null;
    }
    return next.T ? next : null;
  }

  /** Handle spot for a draggable point, in board units. */
  function handlePoint(state, name) {
    const i = CORNERS.indexOf(name);
    if (i >= 0) return state.V[i];
    if (name === "T") return state.T;
    return null;
  }

  /** Nothing to win: the picture counts as explored after the first change. */
  function result(state) {
    return state.moves > 0 ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CIRCLE_R, CENTRE_GUARD, START_ANGLE, CORNERS, TOGGLES, HANDLES,
    start, legalMoves, move, result, compute, handlePoint,
    ellipseFromCorners, ellipseAt, signedAngle, keepOnEllipse, maintainRect,
    tangentAt, foot, distanceToLine, lineCircleIntersections,
    dist, sqDist, cross, midpoint, finite, copy, clampPoint,
  };
})();
