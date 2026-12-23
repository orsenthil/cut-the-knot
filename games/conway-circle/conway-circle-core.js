"use strict";

/*
 * Conway Circle — Bogomolny's illustration of Conway's circle theorem.
 *
 * Take a triangle ABC. At each corner, extend both neighbouring sides
 * outward past the corner by the length of the opposite side, plus one
 * common extra amount x (the red dot at the bottom sets x; it starts at
 * -16). That makes six points, two at each corner. However x is chosen,
 * the six points lie on a single circle whose centre is the incenter I
 * of the triangle, and whose radius satisfies R^2 = (s + x)^2 + r^2,
 * where s is the semiperimeter and r the inradius. At x = 0 each side is
 * extended by exactly the opposite side (the classical statement). At
 * x = -s the radius is r itself: the six points lie on the incircle.
 *
 * The one idea the code relies on: at a corner the two extended points
 * are the same distance from the corner, and the incenter lies on the
 * bisector of the (vertical) angle between them, so the triangles from
 * the corner to I and to each point are congruent and I is equally far
 * from both points. Computing the distance (see the "Look for the math"
 * section) shows it is the same at all three corners, with
 * R^2 = (s + x)^2 + r^2.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, ConwayCircleCore, so the page loads it
 * with a plain <script> and porting/check-conway-circle.mjs loads it in
 * Node. The position is plain data; functions return new objects and do
 * not change what they are given.
 */
const ConwayCircleCore = (() => {
  const EPS = 1e-9;

  /** Board coordinates the page draws in (its viewBox is 400 by 340). */
  const BOARD = { width: 400, height: 340 };

  /** The extra length x the applet starts with (its slider sits left of 0). */
  const DEFAULT_X = -16;

  /** Where x = 0 sits on the slider rail, and how far the rail reaches. */
  const SLIDER_ZERO = { x: 200, y: 310 };
  const X_MIN = -190;
  const X_MAX = 190;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The starting position: the applet's corners, plus the slider value. */
  function start(options) {
    const o = options || {};
    let A, B, C;
    if (o.points) {
      A = { x: o.points.A.x, y: o.points.A.y };
      B = { x: o.points.B.x, y: o.points.B.y };
      C = { x: o.points.C.x, y: o.points.C.y };
    } else if (o.random) {
      // As the applet's Reset places them: round a circle of radius
      // min(width, height)/3 with a random jitter of up to 30 units.
      const radius = Math.min(BOARD.width, BOARD.height) / 3;
      const margin = 15;
      const jittered = (i) => {
        const a = (2 * Math.PI * (i - 1)) / 3;
        const jx = (Math.random() * 2 * margin - margin);
        const jy = (Math.random() * 2 * margin - margin);
        return {
          x: Math.round(BOARD.width / 2 + radius * Math.cos(a)) + Math.round(jx),
          y: Math.round(BOARD.height / 2 + radius * Math.sin(a)) + Math.round(jy),
        };
      };
      A = jittered(0); B = jittered(1); C = jittered(2);
    } else {
      A = { x: 158, y: 118 };
      B = { x: 244, y: 108 };
      C = { x: 202, y: 196 };
    }
    return {
      A: A, B: B, C: C,
      x: o.x === undefined ? DEFAULT_X : o.x,
      showHint: Boolean(o.showHint),
    };
  }

  /** a = |BC|, b = |CA|, c = |AB|, in the usual notation. */
  function sides(s) {
    return { a: dist(s.B, s.C), b: dist(s.C, s.A), c: dist(s.A, s.B) };
  }

  /** Twice the (unsigned) area. */
  function doubleArea(s) {
    return Math.abs(cross(s.A, s.B, s.C));
  }

  /** A triangle needs three corners not on one line. */
  function isDegenerate(s) {
    const lens = sides(s);
    return doubleArea(s) < 1e-7 || Math.min(lens.a, lens.b, lens.c) < EPS;
  }

  /** Semiperimeter and inradius; null when there is no triangle. */
  function semiperimeter(s) {
    const lens = sides(s);
    return (lens.a + lens.b + lens.c) / 2;
  }

  function inradius(s) {
    if (isDegenerate(s)) return null;
    return doubleArea(s) / (sides(s).a + sides(s).b + sides(s).c);
  }

  /** The incenter: the side lengths are the barycentric weights. */
  function incenter(s) {
    if (isDegenerate(s)) return null;
    const lens = sides(s);
    const sum = lens.a + lens.b + lens.c;
    return {
      x: (lens.a * s.A.x + lens.b * s.B.x + lens.c * s.C.x) / sum,
      y: (lens.a * s.A.y + lens.b * s.B.y + lens.c * s.C.y) / sum,
    };
  }

  /**
   * Where the internal bisector from a vertex meets the opposite side,
   * by the angle-bisector theorem (it divides the side in the ratio of
   * the neighbouring side lengths).
   */
  function bisectorFoot(s, vertex) {
    if (isDegenerate(s)) return null;
    const lens = sides(s);
    if (vertex === "A") {
      return {
        x: (lens.b * s.B.x + lens.c * s.C.x) / (lens.b + lens.c),
        y: (lens.b * s.B.y + lens.c * s.C.y) / (lens.b + lens.c),
      };
    }
    if (vertex === "B") {
      return {
        x: (lens.a * s.A.x + lens.c * s.C.x) / (lens.a + lens.c),
        y: (lens.a * s.A.y + lens.c * s.C.y) / (lens.a + lens.c),
      };
    }
    if (vertex === "C") {
      return {
        x: (lens.a * s.A.x + lens.b * s.B.x) / (lens.a + lens.b),
        y: (lens.a * s.A.y + lens.b * s.B.y) / (lens.a + lens.b),
      };
    }
    return null;
  }

  /**
   * The point past `to`, on the ray from `from` through `to`, at signed
   * distance d from `to` (negative goes back toward `from`). This is how
   * a side is extended outward from a corner.
   */
  function extend(from, to, d) {
    const len = dist(from, to);
    if (len < EPS) return { x: to.x, y: to.y };
    return {
      x: to.x + ((to.x - from.x) * d) / len,
      y: to.y + ((to.y - from.y) * d) / len,
    };
  }

  /**
   * The six extended points. At each corner both extensions measure the
   * opposite side plus x: at A, AB and AC are a + x past A; at B, BA and
   * BC are b + x past B; at C, CA and CB are c + x past C. (A point is
   * named for the side it sits on: AB is past A along the B-A line.)
   */
  function extendedPoints(s) {
    const lens = sides(s);
    const x = s.x || 0;
    return {
      AB: extend(s.B, s.A, lens.a + x),
      AC: extend(s.C, s.A, lens.a + x),
      BA: extend(s.A, s.B, lens.b + x),
      BC: extend(s.C, s.B, lens.b + x),
      CA: extend(s.A, s.C, lens.c + x),
      CB: extend(s.B, s.C, lens.c + x),
    };
  }

  /** Intersection of the lines pq and rs, or null when parallel. */
  function lineIntersection(p, q, r, t) {
    const d = cross(p, q, r) - cross(p, q, t);
    // Solve p + u(q-p) = r + v(t-r) directly.
    const ux = q.x - p.x, uy = q.y - p.y;
    const vx = t.x - r.x, vy = t.y - r.y;
    const denom = ux * vy - uy * vx;
    if (Math.abs(denom) < EPS) return null;
    const u = ((r.x - p.x) * vy - (r.y - p.y) * vx) / denom;
    return { x: p.x + u * ux, y: p.y + u * uy };
  }

  /** Centre of the circle through three non-collinear points. */
  function circumcenter(p, q, r) {
    const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
    if (Math.abs(d) < EPS) return null;
    const p2 = p.x * p.x + p.y * p.y;
    const q2 = q.x * q.x + q.y * q.y;
    const r2 = r.x * r.x + r.y * r.y;
    return {
      x: (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
      y: (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d,
    };
  }

  /**
   * The drawn circle, as the applet draws it: the circumcircle of three
   * of the six points (AC, CB, BA, one at each corner), so its centre
   * and radius come from those three alone.
   */
  function conwayCircle(s) {
    const pts = extendedPoints(s);
    const center = circumcenter(pts.AC, pts.CB, pts.BA);
    if (!center) return null;
    return { center: center, radius: dist(center, pts.AC), points: pts };
  }

  /** Everything the page needs to draw and describe the diagram. */
  function measurements(s) {
    const lens = sides(s);
    const semi = semiperimeter(s);
    const r = inradius(s);
    const I = incenter(s);
    const pts = extendedPoints(s);
    const circle = conwayCircle(s);
    const names = ["AB", "AC", "BA", "BC", "CA", "CB"];
    const distancesFromI = I
      ? names.map((n) => dist(I, pts[n]))
      : names.map(() => null);
    const expectedRadius = I ? Math.hypot(semi + (s.x || 0), r) : null;
    const maxDeviation = I && expectedRadius !== null
      ? Math.max.apply(null, distancesFromI.map((d) => Math.abs(d - expectedRadius)))
      : null;
    return {
      A: s.A, B: s.B, C: s.C, x: s.x || 0,
      sides: lens,
      semiperimeter: semi,
      inradius: r,
      incenter: I,
      points: pts,
      names: names,
      distancesFromI: distancesFromI,
      expectedRadius: expectedRadius,
      maxDeviation: maxDeviation,
      circle: circle,
      radius: circle ? circle.radius : null,
      center: circle ? circle.center : null,
      degenerate: isDegenerate(s),
      feet: {
        A: bisectorFoot(s, "A"),
        B: bisectorFoot(s, "B"),
        C: bisectorFoot(s, "C"),
      },
    };
  }

  /**
   * Each claim about the picture, checked numerically at this position.
   * All of them are statements about a genuine (non-degenerate) triangle;
   * a collapsed triangle has no incenter and the claims fail honestly.
   */
  function claims(s) {
    const m = measurements(s);
    const fail = {
      sixEquidistantFromIncenter: false,
      centreIsIncenter: false,
      radiusFormula: false,
      pairsAtACorner: false,
      extensionsPastCorners: false,
      incircleWhenXIsMinusS: false,
    };
    if (m.degenerate || !m.incenter || !m.circle) return fail;
    const lens = m.sides;
    const tol = 1e-7 * Math.max(lens.a, lens.b, lens.c, 1);
    const d = {};
    m.names.forEach((n, i) => { d[n] = m.distancesFromI[i]; });
    const x = s.x || 0;
    return {
      sixEquidistantFromIncenter:
        m.names.every((n) => Math.abs(d[n] - m.expectedRadius) <= tol),
      centreIsIncenter: dist(m.center, m.incenter) <= tol,
      radiusFormula:
        Math.abs(m.radius * m.radius - ((m.semiperimeter + x) ** 2 + m.inradius ** 2)) <=
        tol * 4 * Math.max(1, m.radius),
      pairsAtACorner:
        Math.abs(d.AB - d.AC) <= tol &&
        Math.abs(d.BA - d.BC) <= tol &&
        Math.abs(d.CA - d.CB) <= tol,
      extensionsPastCorners:
        Math.abs(dist(s.A, m.points.AB) - Math.abs(lens.a + x)) <= tol &&
        Math.abs(dist(s.A, m.points.AC) - Math.abs(lens.a + x)) <= tol &&
        Math.abs(dist(s.B, m.points.BA) - Math.abs(lens.b + x)) <= tol &&
        Math.abs(dist(s.B, m.points.BC) - Math.abs(lens.b + x)) <= tol &&
        Math.abs(dist(s.C, m.points.CA) - Math.abs(lens.c + x)) <= tol &&
        Math.abs(dist(s.C, m.points.CB) - Math.abs(lens.c + x)) <= tol,
      // The incircle claim is conditional: *when* x = -s, the radius is r.
      incircleWhenXIsMinusS:
        Math.abs(x + m.semiperimeter) > tol ||
        Math.abs(m.radius - m.inradius) <= tol,
    };
  }

  /** A new position with one corner moved (the slider is untouched). */
  function withPoint(s, name, p) {
    const next = {
      A: { x: s.A.x, y: s.A.y }, B: { x: s.B.x, y: s.B.y }, C: { x: s.C.x, y: s.C.y },
      x: s.x || 0, showHint: Boolean(s.showHint),
    };
    if (!next[name] || typeof p.x !== "number" || typeof p.y !== "number") return next;
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /**
   * A new position with the slider moved. The applet stores x as an
   * integer (it rounds the red dot's position), and the dot can only be
   * dragged so far along its rail.
   */
  function withOffset(s, x) {
    return {
      A: { x: s.A.x, y: s.A.y }, B: { x: s.B.x, y: s.B.y }, C: { x: s.C.x, y: s.C.y },
      x: clamp(Math.round(x), X_MIN, X_MAX),
      showHint: Boolean(s.showHint),
    };
  }

  /** A new position with the hint shown or hidden. */
  function withHint(s, showHint) {
    return {
      A: { x: s.A.x, y: s.A.y }, B: { x: s.B.x, y: s.B.y }, C: { x: s.C.x, y: s.C.y },
      x: s.x || 0, showHint: Boolean(showHint),
    };
  }

  /** Where the red slider dot sits for this position. */
  function sliderPoint(s) {
    return { x: SLIDER_ZERO.x + (s.x || 0), y: SLIDER_ZERO.y };
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    BOARD, DEFAULT_X, SLIDER_ZERO, X_MIN, X_MAX,
    start, sides, doubleArea, isDegenerate, semiperimeter, inradius,
    incenter, bisectorFoot, extend, extendedPoints, circumcenter,
    lineIntersection, conwayCircle, measurements, claims,
    withPoint, withOffset, withHint, sliderPoint, result, dist,
  };
})();
