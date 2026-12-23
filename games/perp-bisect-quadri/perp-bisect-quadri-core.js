"use strict";

/*
 * Quadrilaterals Formed by Perpendicular Bisectors — Bogomolny's Java applet
 * PerpBisectQuadri. Drag the four corners A, B, C, D of a quadrilateral. The
 * perpendicular bisectors of its four sides meet in A1, B1, C1, D1; doing it
 * again gives A2, B2, C2, D2. The second quadrilateral always has the same
 * shape as the first one (its sides are parallel and in one fixed ratio for
 * that position), but the ratio is not a universal constant.
 *
 * The construction is transcribed from the bytecode: FormBisector(p,q) uses
 * the midpoint of pq and the direction (p.y-q.y, q.x-p.x); GetIterate intersects
 * consecutive bisectors and rejects a point at (0,0), NaN or infinity. The
 * applet numbers its new corners one step around the ring from the page, so
 * its A1 is the page's D1; this core keeps the page's names and exposes the
 * applet's order separately. One quirk stays: two versions of ShowCircles use
 * the average of the three centre-to-corner distances as the radius.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data, so the page and the tutor can share it.
 */
const PerpBisectQuadriCore = (() => {
  // The page's applet passes WIDTH/HEIGHT 400 by 300 by default.
  const WIDTH = 400;
  const HEIGHT = 300;
  const PARALLEL_EPS = 1;    // GeoSDoub.Intersect: |determinant| < 1 gives NaN
  const EDGE = 1e-6;
  const HANDLES = ["A", "B", "C", "D"];
  const OPTIONS = ["names", "bisectors", "circles", "diagonals"];

  const point = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const len = (p) => Math.hypot(p.x, p.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const usable = (p) => finite(p) && !(p.x === 0 && p.y === 0);

  function clampPoint(p, w = WIDTH, h = HEIGHT) {
    if (!finite(p)) return null;
    return {
      x: Math.min(w - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(h - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** FormBisector: midpoint of pq, plus the direction (p.y-q.y, q.x-p.x). */
  function bisector(p, q) {
    const m = mid(p, q);
    return { a: m, b: { x: m.x + p.y - q.y, y: m.y + q.x - p.x } };
  }

  /** GeoSDoub.Intersect of the lines through p,q and r,s. */
  function intersect(p, q, r, s) {
    if (![p, q, r, s].every(finite)) return { x: NaN, y: NaN };
    const a1 = p.y - q.y;
    const b1 = q.x - p.x;
    const c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y;
    const b2 = s.x - r.x;
    const c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  function lineIntersection(line1, line2) {
    return intersect(line1.a, line1.b, line2.a, line2.b);
  }

  /** Circumcentre from two side bisectors, as the applet's FindCircumcenter does. */
  function circumcenter(p, q, r) {
    return lineIntersection(bisector(p, q), bisector(q, r));
  }

  /** The applet's GetCircle: circumcentre, with an averaged radius. */
  function circumcircle(p, q, r) {
    const c = circumcenter(p, q, r);
    return { c, r: (dist(c, p) + dist(c, q) + dist(c, r)) / 3 };
  }

  /** The four side bisectors of a polygon, closing from its last point. */
  function formBisectors(poly) {
    if (!poly || poly.length !== 4) return null;
    const lines = [];
    let prev = poly[3];
    for (const p of poly) {
      lines.push(bisector(prev, p));
      prev = p;
    }
    return lines;
  }

  /**
   * GetIterate for a polygon in page order [A,B,C,D]. The applet's
   * FormBisectors stores them as [DA,AB,BC,CD], and GetIterate walks from the
   * last one to the first, yielding [D1,A1,B1,C1]; rotate that to the page's
   * [A1,B1,C1,D1]. Null means the applet found (0,0), NaN or infinity and
   * stopped drawing.
   */
  function iterate(poly) {
    const b = formBisectors(poly);
    if (!b || !b.every((line) => finite(line.a) && finite(line.b))) return null;
    const out = [
      lineIntersection(b[3], b[0]),
      lineIntersection(b[0], b[1]),
      lineIntersection(b[1], b[2]),
      lineIntersection(b[2], b[3]),
    ];
    if (!out.every(usable)) return null;
    return [out[1], out[2], out[3], out[0]];
  }

  /** The applet's array order is [D1,A1,B1,C1], one step behind the page. */
  function appletOrder(pts) {
    if (!pts || pts.length !== 4) return null;
    return [pts[3], pts[0], pts[1], pts[2]];
  }

  /** The initial corners from PerpBisectQuadriCanvas.reset(), in board units. */
  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : WIDTH;
    const h = Number.isFinite(o.height) ? o.height : HEIGHT;
    const dx = -77;
    const dy = 18;
    return {
      width: w,
      height: h,
      A: { x: w / 2 + dx, y: h / 2 + 20 + dy },
      B: { x: (5 * w) / 8 + dx, y: h / 2 + dy },
      C: { x: (3 * w) / 4 + 20 + dx, y: h / 3 + dy },
      D: { x: (3 * w) / 4 + 25 + dx, y: (3 * h) / 5 + dy },
      // The panel makes "bisectors" and "one iterate" checked by default.
      names: o.names === true,
      bisectors: o.bisectors !== false,
      circles: o.circles === true,
      diagonals: o.diagonals === true,
      K: o.K === 2 ? 2 : 1,
      moves: 0,
      explored: false,
    };
  }

  /** The whole construction at one position, in board units. */
  function compute(s) {
    const poly = [s.A, s.B, s.C, s.D];
    const bis0 = formBisectors(poly);
    const P1 = iterate(poly);
    const P2 = P1 ? iterate(P1) : null;
    const bis1 = P1 ? formBisectors(P1) : null;
    const circles = [
      circumcircle(s.A, s.B, s.D),   // centre A1
      circumcircle(s.C, s.B, s.D),   // centre C1
    ];
    const diagonals = {
      main: [s.B, s.D],
      one: P1 ? [P1[0], P1[2]] : null,   // A1C1
      two: P2 ? [P2[1], P2[3]] : null,   // B2D2
    };
    let ratios = null;
    let signedRatios = null;
    let similar = false;
    if (P2) {
      ratios = [0, 1, 2, 3].map((i) => {
        const a = sub(poly[(i + 1) % 4], poly[i]);
        const b = sub(P2[(i + 1) % 4], P2[i]);
        return len(a) > 0 && finite(b) ? len(b) / len(a) : NaN;
      });
      signedRatios = ratios.map((r, i) => {
        const a = sub(poly[(i + 1) % 4], poly[i]);
        const b = sub(P2[(i + 1) % 4], P2[i]);
        return dot(a, b) < 0 ? -r : r;
      });
      similar = ratios.every(Number.isFinite) &&
        ratios.every((r) => Math.abs(r - ratios[0]) <= 1e-6 * Math.max(1, Math.abs(r))) &&
        [0, 1, 2, 3].every((i) => {
          const a = sub(poly[(i + 1) % 4], poly[i]);
          const b = sub(P2[(i + 1) % 4], P2[i]);
          return Math.abs(cross(a, b)) <= 1e-6 * len(a) * len(b);
        });
    }
    return { poly, bis0, bis1, P1, P2, circles, diagonals, ratios, signedRatios, similar };
  }

  /** A normalised 0/1 measure: 0 exactly when the four points are concyclic. */
  function cyclicMeasure(pts) {
    if (!pts || pts.length !== 4 || !pts.every(finite)) return NaN;
    const centre = mul(pts.reduce((a, p) => add(a, p), { x: 0, y: 0 }), 0.25);
    const q = pts.map((p) => sub(p, centre));
    const scale = Math.max(1e-9, ...q.map((p) => len(p)));
    const m = q.map((p) => [p.x / scale, p.y / scale, dot(p, p) / (scale * scale), 1]);
    const det3 = (a, b, c) =>
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
    return Math.abs(det3(m[0], m[1], m[2]) - det3(m[1], m[2], m[3]) +
      det3(m[0], m[2], m[3]) - det3(m[0], m[1], m[3]));
  }

  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "option", name, value: !state[name] })),
      { type: "iterate", value: state.K === 1 ? 2 : 1 },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = clampPoint(m.point, state.width, state.height);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name]: m.value };
    } else if (m.type === "iterate") {
      if (m.value !== 1 && m.value !== 2) return null;
      next = { ...state, K: m.value };
    } else if (m.type === "reset") {
      // Reset restores the four corners; the switches keep their settings.
      next = { ...start({ width: state.width, height: state.height }) };
      for (const name of OPTIONS) next[name] = state[name];
      next.K = state.K;
    }
    if (!next) return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration cannot be won or lost: it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, PARALLEL_EPS, HANDLES, OPTIONS,
    point, add, sub, mul, dot, cross, dist, mid, len, finite, clampPoint,
    bisector, intersect, lineIntersection, circumcenter, circumcircle,
    formBisectors, iterate, appletOrder, cyclicMeasure,
    start, compute, legalMoves, move, result,
  };
})();
