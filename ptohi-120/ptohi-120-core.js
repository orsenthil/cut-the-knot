"use strict";

/*
 * PTOHI120 — "120 Breeds 90", from Alexander Bogomolny's Java applet.
 *
 * The applet fixes Q and R on a horizontal line, builds the equilateral apex
 * Pp above them, and restricts the only draggable point P to the circumcircle
 * of triangle PpQR. So the angle at P is either 120° (P on the short arc
 * toward Pp) or 60° (P on the other arc). It keeps track of the incenter I,
 * circumcenter O, orthocenter H and the foot T of the perpendicular from P
 * to OH. In this two-angle family T is also the nine-point centre N, the
 * midpoint of OH; the page claims PT ⟂ OH always, PI ∥ OH at 120° and
 * I on PT at 60°.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, Ptohi120Core, so the page loads it with a plain <script> and
 * porting/check-ptohi-120.mjs loads it in Node. Positions are plain data.
 * The centre formulas follow the applet's bytecode literally, including
 * GeoSDoub.Intersect's pixel-sized parallel test and the applet's odd habit
 * of averaging three altitude intersections to get the orthocenter.
 */

const Ptohi120Core = (() => {
  // The archived 2009 page embedded the applet at 500 by 450 pixels; the
  // panel below it (200 by 22) is not part of the drawing.
  const WIDTH = 500;
  const HEIGHT = 450;
  // GeoSDoub.Intersect returns NaN when |det| < 1 (board units are pixels).
  const PARALLEL_EPS = 1;
  const NEAREST_CUTOFF = 0.1; // GeoSDoub.NearestPoint's squared-distance shortcut
  const OPTIONS = ["names", "statement", "premises"];

  // PTOHI120Canvas.init(): Q = (W*2/7, H/2), R = (W*5/7, H/2) with integer
  // division, then the apex of the equilateral triangle above QR.
  const Q = { x: Math.trunc((WIDTH * 2) / 7), y: Math.trunc(HEIGHT / 2) };
  const R = { x: Math.trunc((WIDTH * 5) / 7), y: Math.trunc(HEIGHT / 2) };
  const PP = {
    x: (Q.x + R.x) / 2,
    y: Q.y + ((R.x - Q.x) / 2) * Math.sqrt(3),
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.SqDist(p,q). */
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

  /** GeoSDoub.Intersect(a,b,c,d), with its |determinant| < 1 parallel test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel-scale cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.FindCircumcenter: intersect two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const perp1 = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
    const perp2 = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
    return intersect(m1, perp1, m2, perp2);
  }

  /** GetCircle(): centre is the circumcenter; radius is the mean of the three
   * distances to the corners. For an exact circumcenter that mean is R. */
  function circleFrom(a, b, c) {
    const centre = circumcenter(a, b, c);
    const radius = (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3;
    return { x: centre.x, y: centre.y, radius };
  }

  // The circle is built once from Pp, Q, R and never rebuilt as P moves.
  const CIRCLE = circleFrom(PP, Q, R);

  /** CTKMoveableDoub.UpdateLocation for STAY_ON_CIRCLE: radial projection. */
  function projectToCircle(p) {
    if (!finite(p)) return null;
    const d = { x: p.x - CIRCLE.x, y: p.y - CIRCLE.y };
    const length = Math.hypot(d.x, d.y);
    if (!(length > 1e-12)) return null;
    return {
      x: CIRCLE.x + (d.x * CIRCLE.radius) / length,
      y: CIRCLE.y + (d.y * CIRCLE.radius) / length,
    };
  }

  /** The board angle used in init(): x = cx + r cos(t), y = cy - r sin(t). */
  function pointOnCircle(theta) {
    return {
      x: CIRCLE.x + CIRCLE.radius * Math.cos(theta),
      y: CIRCLE.y - CIRCLE.radius * Math.sin(theta),
    };
  }

  // P starts at circle centre + r*(cos 60°, -sin 60°), i.e. theta = pi/3.
  const START_P = pointOnCircle(Math.PI / 3);

  /** GeoSDoub.ComputeAngle: the angle at vertex a between rays to b and c. */
  function angleAt(a, b, c) {
    const numerator = (sqDist(a, b) + sqDist(a, c) - sqDist(b, c)) / 2;
    const cosine = numerator / dist(a, b) / dist(a, c);
    return Math.acos(Math.max(-1, Math.min(1, cosine)));
  }

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise. */
  function orientation(a, b, c) {
    return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: turn q about p by sign*angle (screen y grows downward). */
  function rotate(p, q, angle, sign) {
    const co = Math.cos(angle), si = Math.sin(angle);
    return {
      x: p.x + co * (q.x - p.x) - sign * si * (q.y - p.y),
      y: p.y + sign * si * (q.x - p.x) + co * (q.y - p.y),
    };
  }

  /** GeoSDoub.FindIncenter: intersect the two internal angle-bisector rays. */
  function incenter(a, b, c) {
    const halfA = angleAt(a, b, c) / 2;
    const halfB = angleAt(b, c, a) / 2;
    const sign = orientation(a, b, c);
    return intersect(a, rotate(a, b, halfA, sign), b, rotate(b, c, halfB, sign));
  }

  /** GeoSDoub.NearestPoint: foot of the perpendicular from p onto line ab. */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < NEAREST_CUTOFF) return { x: p.x, y: p.y };
    const d = sub(b, a);
    const t = dot(sub(p, a), d) / dot(d, d);
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }

  /** PTOHI120Canvas.Orthocenter: three altitude crossings, then their mean. */
  function orthocenter(p, q, r) {
    const fp = nearestPoint(p, q, r);
    const fq = nearestPoint(q, r, p);
    const fr = nearestPoint(r, p, q);
    const h1 = intersect(p, fp, q, fq);
    const h2 = intersect(q, fq, r, fr);
    const h3 = intersect(r, fr, p, fp);
    return {
      x: (h1.x + h2.x + h3.x) / 3,
      y: (h1.y + h2.y + h3.y) / 3,
    };
  }

  /** The opening position, or a position requested by the page/test/tutor. */
  function start(options) {
    const o = options || {};
    const s = {
      P: { x: START_P.x, y: START_P.y },
      names: false,
      statement: false,
      premises: false,
      moves: 0,
      explored: false,
    };
    for (const name of OPTIONS) {
      if (typeof o[name] === "boolean") s[name] = o[name];
    }
    if (Number.isFinite(o.theta)) {
      s.P = pointOnCircle(o.theta);
    } else if (finite(o.P)) {
      s.P = { x: o.P.x, y: o.P.y };
    }
    return s;
  }

  /** All the derived centres at a position, in board units. */
  function compute(state) {
    const P = state.P;
    const rawI = incenter(P, Q, R);
    const I = finite(rawI) ? rawI : null;
    const O = circumcenter(P, Q, R);
    const rawH = orthocenter(P, Q, R);
    const H = finite(rawH) ? rawH : null;
    let T = null;
    if (H && finite(O)) {
      const rawT = nearestPoint(P, O, H);
      if (finite(rawT)) T = rawT;
    }
    const N = H && finite(O) ? midpoint(O, H) : null;
    const radius = finite(O) ? dist(O, Q) : NaN;
    const PO = finite(O) ? dist(P, O) : NaN;
    const PH = H ? dist(P, H) : NaN;
    const angle = (finite(P) && dist(P, Q) > 0 && dist(P, R) > 0)
      ? (angleAt(P, Q, R) * 180) / Math.PI
      : NaN;
    return {
      P: { x: P.x, y: P.y }, Q: { x: Q.x, y: Q.y }, R: { x: R.x, y: R.y }, Pp: { x: PP.x, y: PP.y },
      circle: { x: CIRCLE.x, y: CIRCLE.y, radius: CIRCLE.radius },
      I, O: finite(O) ? O : null, H, T, N, radius, PO, PH, angle,
      // The near-degeneracy thresholds are in board pixels: within 2 of a
      // coincidence the triangle has collapsed, the Euler line has no useful
      // direction (or PT no useful length), and the Java foot divides by a
      // near-zero vector.
      degenerate: {
        atQ: dist(P, Q) < 2,
        atR: dist(P, R) < 2,
        euler: !!(H && finite(O) && dist(O, H) < 2),
        tAtP: !!(T && dist(T, P) < 2),
        noIncenter: !I,
      },
      triangle: [
        { a: P, b: Q }, { a: Q, b: R }, { a: R, b: P },
      ],
      rays: [
        { name: "PH", a: P, b: H }, { name: "PO", a: P, b: O },
        { name: "PI", a: P, b: I }, { name: "PT", a: P, b: T },
        { name: "OH", a: O, b: H },
      ],
    };
  }

  /*
   * Independent measurements of the page's claims. These do not use the
   * applet's rotation/intersection/averaging code: the incenter comes from
   * side-length weights, the circumcenter from a linear solve, the
   * orthocenter from H = P + Q + R - 2O, and the foot from a cross product.
   * The logic test uses them to check the statements on the page.
   */
  function measure(stateOrP) {
    const P = stateOrP && stateOrP.P ? stateOrP.P : stateOrP;
    if (!finite(P)) return null;
    const sides = { p: dist(Q, R), q: dist(R, P), r: dist(P, Q) };
    const perimeter = sides.p + sides.q + sides.r;
    const I = perimeter > 0
      ? {
        x: (sides.p * P.x + sides.q * Q.x + sides.r * R.x) / perimeter,
        y: (sides.p * P.y + sides.q * Q.y + sides.r * R.y) / perimeter,
      }
      : null;
    const d = 2 * (P.x * (Q.y - R.y) + Q.x * (R.y - P.y) + R.x * (P.y - Q.y));
    const pp = P.x * P.x + P.y * P.y;
    const qq = Q.x * Q.x + Q.y * Q.y;
    const rr = R.x * R.x + R.y * R.y;
    const O = Math.abs(d) < 1e-12 ? null : {
      x: (pp * (Q.y - R.y) + qq * (R.y - P.y) + rr * (P.y - Q.y)) / d,
      y: (pp * (R.x - Q.x) + qq * (P.x - R.x) + rr * (Q.x - P.x)) / d,
    };
    const H = O ? {
      x: P.x + Q.x + R.x - 2 * O.x,
      y: P.y + Q.y + R.y - 2 * O.y,
    } : null;
    const N = H ? midpoint(O, H) : null;
    let T = null;
    if (O && H) {
      const ab = sub(H, O);
      const len2 = dot(ab, ab);
      if (len2 > 0) {
        const t = dot(sub(P, O), ab) / len2;
        T = { x: O.x + ab.x * t, y: O.y + ab.y * t };
      }
    }
    const angle = dist(P, Q) > 0 && dist(P, R) > 0
      ? (angleAt(P, Q, R) * 180) / Math.PI : NaN;
    return {
      P: { x: P.x, y: P.y }, I, O, H, T, N, angle,
      radius: O ? dist(O, Q) : NaN,
      PO: O ? dist(P, O) : NaN,
      PH: H ? dist(P, H) : NaN,
      TN: T && N ? dist(T, N) : NaN,
    };
  }

  /** Sine of the angle between lines ab and cd (0 parallel, 1 perpendicular). */
  function sineBetween(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return NaN;
    const u = sub(b, a), v = sub(d, c);
    const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
    if (!(lu * lv > 1e-9)) return NaN;
    return Math.abs(cross(u, v)) / (lu * lv);
  }

  /** Perpendicular distance from p to line ab. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** The moves a player can make: drag P, three switches, or a reset. */
  function legalMoves(state) {
    return [
      { type: "point", name: "P", point: state.P },
      ...OPTIONS.map((option) => ({ type: "toggle", option })),
      { type: "reset" },
    ];
  }

  /** The next position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next;
    if (m.type === "point") {
      if (m.name !== "P") return null;
      const onCircle = projectToCircle(m.point);
      // CTKMoveableDoub.UpdateLocation divides by |p - centre|; at the exact
      // centre there is no direction to project, so keep the last good P.
      if (!onCircle) return null;
      next = { ...state, P: onCircle };
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.option)) return null;
      next = { ...state, [m.option]: !state[m.option] };
    } else if (m.type === "reset") {
      // There is no reset in the Java panel; this one restores P while
      // leaving the three show switches as the player set them.
      const chosen = {};
      for (const option of OPTIONS) chosen[option] = state[option];
      next = start(chosen);
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, PARALLEL_EPS, NEAREST_CUTOFF, OPTIONS, Q, R, PP, CIRCLE, START_P,
    start, compute, measure, legalMoves, move, result,
    intersect, intersectExact, circumcenter, circleFrom, incenter, nearestPoint,
    orthocenter, angleAt, orientation, rotate, projectToCircle, pointOnCircle,
    sineBetween, distanceToLine,
    add, sub, mul, dot, cross, dist, midpoint, sqDist, finite,
  };
})();
