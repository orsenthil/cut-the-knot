"use strict";

/*
 * Quadri Three Eq Sides — Alexander Bogomolny's applet QuadriThreeEqSides.
 *
 * A quadrilateral ABCD is dragged while three of its sides stay equal,
 * BC = CD = AD: moving A or C repositions D, moving B or D repositions C,
 * using the two circle intersections of radius BC about A and C. E is the
 * intersection of the diagonals. The surprise on the page is that when also
 * AE = BE, and CE is not DE (so the shape is not an isosceles trapezoid),
 * the angle AED is invariably 60 degrees, and the quadrilateral is equilic.
 *
 * This file is geometry and state only: no document, no window, no storage.
 * It defines one global, QuadriThreeEqSidesCore, so a page loads it with a
 * plain <script> and porting/check-quadri-three-eq-sides.mjs loads it in Node.
 * Every point is plain data in the applet's 400 by 250 viewBox, and functions
 * return a new state rather than changing the one they were given.
 *
 * The circle-circle and line-line intersections and FindOrientation below are
 * literal transcriptions of GeoSDoub from the applet's bytecode, including its
 * one-unit guards and the exception path in FixCD that keeps the last D or C.
 */

const QuadriThreeEqSidesCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 250 };
  const SIXTY = Math.PI / 3;
  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.FindOrientation: 1 for positive cross product, else -1. */
  function orientation(a, b, c) {
    const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.IntersectCirclesX, from the bytecode, c0 and c1 as {x,y,r}. */
  function intersectCirclesX(c0, c1) {
    const a = -(c0.y - c1.y) / (c0.x - c1.x);
    const c = c0.x * c0.x - c1.x * c1.x + c0.y * c0.y - c1.y * c1.y
      - c0.r * c0.r + c1.r * c1.r;
    const b = c / 2 / (c0.x - c1.x);
    const d = b - c0.x;
    const A = a * a + 1;
    const B = a * d - c0.y;
    const C = d * d + c0.y * c0.y - c0.r * c0.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y0 = (-B + root) / A;
    const y1 = (-B - root) / A;
    return [point(a * y0 + b, y0), point(a * y1 + b, y1)];
  }

  /** GeoSDoub.IntersectCirclesY, the vertical-centre branch. */
  function intersectCirclesY(c0, c1) {
    const a = -(c0.x - c1.x) / (c0.y - c1.y);
    const c = c0.y * c0.y - c1.y * c1.y + c0.x * c0.x - c1.x * c1.x
      - c0.r * c0.r + c1.r * c1.r;
    const b = c / 2 / (c0.y - c1.y);
    const d = b - c0.y;
    const A = a * a + 1;
    const B = a * d - c0.x;
    const C = d * d + c0.x * c0.x - c0.r * c0.r;
    const disc = B * B - A * C;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x0 = (-B + root) / A;
    const x1 = (-B - root) / A;
    return [point(x0, a * x0 + b), point(x1, a * x1 + b)];
  }

  /** GeoSDoub.Intersect(DoubCircle, DoubCircle): same-centre quirk included. */
  function circleIntersections(c0, c1) {
    if (Math.abs(c0.x - c1.x) > 1) return intersectCirclesX(c0, c1);
    if (Math.abs(c0.y - c1.y) > 1) return intersectCirclesY(c0, c1);
    return [point(c0.x, c0.y), point(c0.x, c0.y)];
  }

  /**
   * The applet's FixCD(p1,p2,p3,p4): draw two circles of radius p2p3 about
   * p1 and p3; p4 becomes the intersection on the opposite side of p1p3 from
   * p2. An exception (no intersection) sets StopDraw and leaves p4 alone.
   */
  function fix(p1, p2, p3, p4) {
    const r = dist(p2, p3);
    const c1 = { x: p1.x, y: p1.y, r };
    const c2 = { x: p3.x, y: p3.y, r };
    try {
      const hits = circleIntersections(c1, c2);
      if (!hits || hits.length < 2 || !finite(hits[0]) || !finite(hits[1])
        || !Number.isFinite(r)) throw new Error("no intersection");
      const same = orientation(p1, p2, p3) === orientation(p1, hits[0], p3);
      return { point: same ? hits[1] : hits[0], ok: true };
    } catch (e) {
      return { point: p4, ok: false };
    }
  }

  /** GeoSDoub.Intersect of two lines; |den| < 1 gives the applet's NaN point. */
  function lineIntersection(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
    const c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
    const c2 = p3.x * p4.y - p3.y * p4.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return point(NaN, NaN);
    return point((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
  }

  /** GeoSDoub.ComputeAngle(a, v, b): the angle at a, in radians. */
  function angle(a, v, b) {
    const av = dist(a, v), ab = dist(a, b);
    if (!(av > 0) || !(ab > 0)) return NaN;
    const cos = (dist(a, v) ** 2 + dist(a, b) ** 2 - dist(v, b) ** 2)
      / (2 * av * ab);
    return Math.acos(clamp(cos, -1, 1));
  }

  /** The acute angle between the lines carrying two direction vectors. */
  function lineAngle(u, v) {
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (!(nu > 0) || !(nv > 0)) return NaN;
    return Math.acos(clamp(Math.abs(dot(u, v)) / (nu * nv), 0, 1)) * DEG;
  }

  /** The position a new picture starts from — the applet's init() on 400x250. */
  function start(options) {
    const o = options || {};
    const cx = VIEW.width / 2, cy = VIEW.height / 2;
    const sx = VIEW.width / 8, sy = VIEW.height / 3;
    const A = point(cx - sx, cy + sy);
    const B = point(cx + sx, cy + sy);
    const C = point(cx + sx * Math.cos(SIXTY),
      cy - sx * Math.sin(SIXTY) + sy / 2);
    const D0 = point(cx + sx * Math.cos(2 * SIXTY),
      cy - sx * Math.sin(2 * SIXTY) + sy / 2);
    const f = fix(A, B, C, D0);
    return {
      A, B, C, D: f.point,
      stopDraw: !f.ok,
      options: {
        names: o.names === undefined ? false : !!o.names,
        premise: o.premise === undefined ? false : !!o.premise,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = !!state.explored;
    return s;
  }

  /**
   * Move A, B, C or D. A/C drags fix D; B/D drags fix C, exactly as the
   * applet's mouseDragged/mouseReleased call FixCD. A failed intersection
   * keeps the old fourth corner, as the applet's exception handler does.
   */
  function move(state, name, p) {
    if (!p || !finite(p) || ["A", "B", "C", "D"].indexOf(name) < 0) return state;
    const q = point(p.x, p.y);
    let A = state.A, B = state.B, C = state.C, D = state.D, ok = true;
    if (name === "A" || name === "C") {
      if (name === "A") A = q; else C = q;
      const f = fix(A, B, C, D);
      D = f.point; ok = f.ok;
    } else {
      if (name === "B") B = q; else D = q;
      const f = fix(B, A, D, C);
      C = f.point; ok = f.ok;
    }
    return Object.assign({}, state, { A, B, C, D, stopDraw: !ok, explored: true });
  }

  function setOption(state, name, on) {
    if (name !== "names" && name !== "premise") return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  function legalMoves() {
    return ["A", "B", "C", "D"];
  }

  /** E and the page's claims, measured from a plain-data position. */
  function geometry(state) {
    const { A, B, C, D } = state;
    if (![A, B, C, D].every(finite)) return null;
    const E = lineIntersection(A, C, B, D);
    if (!finite(E)) return null;
    const lengths = {
      AB: dist(A, B), BC: dist(B, C), CD: dist(C, D), AD: dist(A, D),
      AE: dist(A, E), BE: dist(B, E), CE: dist(C, E), DE: dist(D, E),
    };
    const scale = Math.max(1, lengths.AB, lengths.BC, lengths.CD, lengths.AD);
    const tol = 1e-9 * scale;
    const gapAE = Math.abs(lengths.AE - lengths.BE);
    const gapCE = Math.abs(lengths.CE - lengths.DE);
    /* The applet uses a one-pixel tolerance for both comparisons: Compute()
     * decides Finished with |AE-BE| < 1, DrawFinished highlights with |CE-DE| > 1. */
    const finished = gapAE < 1;
    const ceNeDe = gapCE > 1;
    const angleAED = angle(E, A, D);
    const meet = lineAngle(sub(D, A), sub(C, B));
    const sumAngles = (angle(B, A, C) + angle(A, B, D)) * DEG;
    const parallel = Math.abs(cross(sub(B, A), sub(C, D)))
      <= tol * Math.max(1, lengths.AB, lengths.CD);
    const equalSides = Math.abs(lengths.BC - lengths.CD) <= tol
      && Math.abs(lengths.CD - lengths.AD) <= tol;
    const claims = {
      equalSides,
      aeEqualsBe: finished,
      ceEqualsDe: !ceNeDe,
      ceNeDe,
      angleAED60: Math.abs(angleAED / RAD - 60) <= 1e-6 * Math.max(1, scale),
      meet60: Math.abs(meet - 60) <= 1e-6 * Math.max(1, scale),
      anglesSum120: Math.abs(sumAngles - 120) <= 1e-6 * Math.max(1, scale),
      parallelSides: parallel,
      /* "Equilic" is the page's word for BC and AD meeting at 60 degrees. */
      equilic: Math.abs(meet - 60) <= 1e-6 * Math.max(1, scale),
    };
    return {
      A, B, C, D, E, lengths, gapAE, gapCE, finished, ceNeDe,
      angleAED, angleDeg: angleAED / RAD, meet, sumAngles, claims,
      stopDraw: !!state.stopDraw,
    };
  }

  const compute = geometry;

  /* This is a picture, not a game: there is nothing to win or lose. */
  function result() {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (state.stopDraw) {
      return "That drag cannot keep the three sides equal, so the last good drawing is kept. Move a corner back.";
    }
    if (!g) return "Move A, B, C or D to keep the four corners apart.";
    if (g.finished && g.ceNeDe) {
      return "AE and BE now match and the diagonals are not symmetric: "
        + `angle AED is ${g.angleDeg.toFixed(1)} degrees, and BC and AD meet at 60 degrees.`;
    }
    if (g.finished) {
      return "AE and BE match, but CE and DE match too: this is an isosceles "
        + `trapezoid, where angle AED is ${g.angleDeg.toFixed(1)} degrees.`;
    }
    return `AE and BE differ by ${g.gapAE.toFixed(1)}; move A, B, C or D `
      + "until the two diagonal pieces match.";
  }

  return {
    VIEW, SIXTY, RAD, DEG,
    point, add, sub, mul, dot, cross, dist, finite, clamp,
    orientation, intersectCirclesX, intersectCirclesY, circleIntersections,
    fix, lineIntersection, angle, lineAngle,
    start, reset, move, setOption, legalMoves, geometry, compute,
    result, describe,
  };
})();
