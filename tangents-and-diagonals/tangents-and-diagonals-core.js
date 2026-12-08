"use strict";

/*
 * Tangents and Diagonals, from Alexander Bogomolny's applet TangentsAndDiagonals.
 *
 * Four points A, B, C, D sit on one circle. The tangents at A and C meet at S;
 * the tangents at B and D meet at T. The diagonals AC and BD meet at P. The
 * theorem on the page says T is on AC exactly when S is on BD, because AC is
 * the polar of S and BD the polar of T (La Hire). The applet's "eyes" open
 * when both near-collinearity tests in IsFinished pass; there is no win, loss
 * or scoring, so this is a demonstration.
 *
 * This file follows the applet's construction order literally: the circle
 * comes from FindCircumcenter(A,B,C) with the mean of the three distances as
 * its radius; a tangent point's second defining point is
 * (x + (O.y - p.y), y + (p.x - O.x)); every intersection is GeoSDoub.Intersect
 * (NaN for a determinant of absolute size below 1); and the point-to-line
 * distance uses the projection in GeoSDoub.Dist, with its 0.1 short circuit.
 * Dragging a point projects it radially back onto the circle, as the applet's
 * STAY_ON_CIRCLE restriction does.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TangentsAndDiagonalsCore, so the page loads
 * it with a plain <script> and porting/check-tangents-and-diagonals.mjs loads
 * it in Node. Positions are plain data and functions never mutate them.
 */
const TangentsAndDiagonalsCore = (() => {
  // The applet's getParameterInfo suggests WIDTH 400 and HEIGHT 250.
  const WIDTH = 400;
  const HEIGHT = 250;
  const MARGIN = 14;
  const TOL = 0.01; // the applet's IsFinished threshold

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const onCircle = (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });

  /** GeoSDoub.Intersect: line(a,b) with line(c,d); NaN when |denominator| < 1. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const den = a1 * b2 - a2 * b1;
    if (Math.abs(den) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
  }

  /** GeoSDoub.FindCircumcenter: the two perpendicular bisectors, intersected. */
  function circumcenter(a, b, c) {
    const m1 = mid(a, b), m2 = mid(b, c);
    const p1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const p2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersect(m1, p1, m2, p2);
  }

  /** GetCircle: center from the circumcenter, radius the mean of three distances. */
  function circleFrom(a, b, c) {
    const o = circumcenter(a, b, c);
    if (!finite(o)) return null;
    return { O: o, R: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** GetTangent: p and a second point on the tangent there. */
  function tangentEnd(p, o) {
    return { x: p.x + (o.y - p.y), y: p.y + (p.x - o.x) };
  }

  /** GeoSDoub.Dist(point, line): perpendicular distance, with its 0.1 short circuit. */
  function distToLine(p, line) {
    if (sqDist(line.a, p) < 0.1) return 0;
    const dx = line.b.x - line.a.x, dy = line.b.y - line.a.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return dist(p, line.a);
    const t = ((p.x - line.a.x) * dx + (p.y - line.a.y) * dy) / len2;
    return Math.hypot(line.a.x - p.x + dx * t, line.a.y - p.y + dy * t);
  }

  /**
   * The opening configuration. The circle center is (w/3, h/2 + 20), the
   * radius floor(min(w,h)/8); A, B, C are at angles 0.4, 1.2, 2.9 and D at a
   * random angle in [0, PI), exactly as init() builds them. Pass angleD to
   * make the position reproducible.
   */
  function start(options) {
    const o = options || {};
    const cx = WIDTH / 3, cy = HEIGHT / 2 + 20;
    const r = Math.floor(Math.min(WIDTH, HEIGHT) / 8);
    const base = { x: cx, y: cy };
    const angleD = o.angleD === undefined ? Math.random() * Math.PI : o.angleD;
    const A = onCircle(base, r, 0.4), B = onCircle(base, r, 1.2);
    const C = onCircle(base, r, 2.9), D = onCircle(base, r, angleD);
    const circ = circleFrom(A, B, C);
    return {
      A, B, C, D,
      O: circ ? circ.O : { x: cx, y: cy },
      R: circ ? circ.R : r,
      angleD,
      showNames: o.showNames !== false,
    };
  }

  /**
   * Everything DrawConfiguration works out: the four tangents, the two
   * diagonals, and their three intersections S, T and P (NaN when parallel).
   */
  function compute(s) {
    const { A, B, C, D, O, R } = s;
    const la = { a: A, b: tangentEnd(A, O) }, lb = { a: B, b: tangentEnd(B, O) };
    const lc = { a: C, b: tangentEnd(C, O) }, ld = { a: D, b: tangentEnd(D, O) };
    const ac = { a: A, b: C }, bd = { a: B, b: D };
    const S = intersect(la.a, la.b, lc.a, lc.b);
    const T = intersect(lb.a, lb.b, ld.a, ld.b);
    const P = intersect(ac.a, ac.b, bd.a, bd.b);
    return {
      A, B, C, D, O, R, la, lb, lc, ld, ac, bd, S, T, P,
      hasCircle: finite(O) && Number.isFinite(R) && R > 0,
      hasS: finite(S), hasT: finite(T), hasP: finite(P),
    };
  }

  /**
   * The applet's IsFinished. In the bytecode the fallback branch can never
   * succeed: GeoSDoub.Intersect always returns a DoubPoint (NaN coordinates
   * when parallel), so `ifnonnull` always jumps away. Only the two ratio
   * tests can open the three eyes.
   */
  function isFinished(f) {
    if (!f.hasS || !f.hasT || !f.hasP) return false;
    const ratioT = distToLine(f.T, f.ac) / dist(f.P, f.S);
    const ratioS = distToLine(f.S, f.bd) / dist(f.P, f.T);
    return ratioT < TOL && ratioS < TOL;
  }

  function result(s) {
    return isFinished(compute(s)) ? "done" : null;
  }

  /** STAY_ON_CIRCLE: a dragged corner lands on the ray from O through q. */
  function movePoint(s, name, q) {
    if (!["A", "B", "C", "D"].includes(name)) return s;
    if (!finite(s.O) || !finite(q)) return s;
    const v = sub(q, s.O), len = Math.hypot(v.x, v.y);
    if (len < 1e-9) return s;
    const p = { x: s.O.x + (v.x / len) * s.R, y: s.O.y + (v.y / len) * s.R };
    return Object.assign({}, s, { [name]: p });
  }

  /** Dragging the circle translates all four boundary points with its center. */
  function dragCircle(s, q) {
    if (!finite(s.O) || !finite(q)) return s;
    const c = {
      x: clamp(q.x, s.R + MARGIN, WIDTH - s.R - MARGIN),
      y: clamp(q.y, s.R + MARGIN, HEIGHT - s.R - MARGIN),
    };
    const shift = sub(c, s.O);
    const next = Object.assign({}, s, { O: c });
    for (const name of ["A", "B", "C", "D"]) next[name] = add(s[name], shift);
    return next;
  }

  function option(s, name, value) {
    if (name !== "showNames") return s;
    return Object.assign({}, s, { showNames: !!value });
  }

  /**
   * The one position (apart from B itself) where the theorem's condition
   * holds: the second meeting of line BS with the circle. The applet has no
   * such move; it is a helper for the "special case" in the test and the demo.
   */
  function specialD(s) {
    const B = s.B, v = sub(compute(s).S, B);
    const len2 = dot(v, v);
    if (!Number.isFinite(len2) || len2 < 1e-12) return null;
    const t = (-2 * dot(sub(B, s.O), v)) / len2;
    return { x: B.x + v.x * t, y: B.y + v.y * t };
  }

  function describe(f, s) {
    if (!f.hasCircle) return "The three corners lie on one line, so there is no circle.";
    if (!f.hasS || !f.hasT) {
      return "Two tangents are parallel, so their meeting point is far away. Drag a corner to bring it back.";
    }
    if (isFinished(f)) {
      return "T lies on AC and S lies on BD: both pairs of symmedians are the same line.";
    }
    return s.showNames
      ? "S is where the tangents at A and C meet; T is where those at B and D meet. Drag D until T lands on AC."
      : "Drag D until the meeting point of the tangents at B and D lands on AC.";
  }

  return {
    WIDTH, HEIGHT, MARGIN, TOL,
    start, compute, isFinished, result, movePoint, dragCircle, option, specialD,
    describe, intersect, circumcenter, circleFrom, tangentEnd, distToLine, dist, sqDist, cross, dot, finite,
  };
})();
