"use strict";

/*
 * In Ex Paralellogram — the geometry behind Bogomolny's applet
 * InExParalellogram.
 *
 * Drag the three corners of a triangle. Four of its centres are marked: the
 * incenter I, the orthocenter H, the Nagel point N and the Bevan point V. The
 * applet claims that H, I, V and N form a parallelogram (in that order).
 *
 * The code relies on one idea: N and H are both fixed by the centroid G.
 * The Nagel line puts G one third of the way from I to N, and the Euler line
 * puts G one third of the way from O to H. So N = 3G - 2I and H = 3G - 2O,
 * giving N - H = 2(O - I), which is exactly the parallelogram HI = VN and
 * IV = HN. The applet's own proof (Bankoff's, via Johnson) goes the other
 * way: O is the midpoint of IV, S the midpoint of IN, and IO is half of HN.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, InExParalellogramCore, so the page loads it with a
 * plain <script> and porting/check-in-ex-paralellogram.mjs loads it in Node.
 * All functions take plain data and return new objects; nothing passed in is
 * changed.
 */
const InExParalellogramCore = (() => {
  const EPS = 1e-9;

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });

  /** The starting triangle, placed exactly as InExParalellogramCanvas.init places it
   *  on the applet's 400x300 canvas. */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return { A: { ...o.points.A }, B: { ...o.points.B }, C: { ...o.points.C } };
    }
    const w = o.width === undefined ? 400 : o.width;
    const h = o.height === undefined ? 300 : o.height;
    return {
      A: { x: (w * 2) / 5, y: (h * 2) / 3 },
      B: { x: (w * 7) / 10, y: (h * 2) / 3 },
      C: { x: w / 2 - 20, y: h / 2 },
    };
  }

  /** a = |BC|, b = |CA|, c = |AB|, in the applet's notation. */
  function sides(s) {
    return { a: distance(s.B, s.C), b: distance(s.C, s.A), c: distance(s.A, s.B) };
  }

  function doubleArea(s) {
    return Math.abs(cross(s.A, s.B, s.C));
  }

  /**
   * The canvas stops computing when any side is shorter than two units
   * (InExParalellogramCanvas.Compute). Exactly collinear points are also
   * treated as degenerate here: the applet would divide by zero and draw
   * NaN, which is not worth reproducing.
   */
  function isDegenerate(s) {
    const { a, b, c } = sides(s);
    return Math.min(a, b, c) < 2 || doubleArea(s) < 1e-6;
  }

  /** Circumcentre from the perpendicular bisectors of two sides. */
  function circumcenter(p, q, r) {
    const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
    if (Math.abs(d) < EPS) return { x: NaN, y: NaN };
    const pp = p.x * p.x + p.y * p.y;
    const qq = q.x * q.x + q.y * q.y;
    const rr = r.x * r.x + r.y * r.y;
    return {
      x: (pp * (q.y - r.y) + qq * (r.y - p.y) + rr * (p.y - q.y)) / d,
      y: (pp * (r.x - q.x) + qq * (p.x - r.x) + rr * (q.x - p.x)) / d,
    };
  }

  /** Side lengths as barycentric weights: I is inside, each excentre outside. */
  function incenter(s) {
    const { a, b, c } = sides(s);
    const t = a + b + c;
    if (t < EPS) return null;
    return scale(add(add(scale(s.A, a), scale(s.B, b)), scale(s.C, c)), 1 / t);
  }

  function excenters(s) {
    const { a, b, c } = sides(s);
    const da = -a + b + c;
    const db = a - b + c;
    const dc = a + b - c;
    if (Math.min(Math.abs(da), Math.abs(db), Math.abs(dc)) < EPS) return null;
    return {
      Ia: scale(add(add(scale(s.A, -a), scale(s.B, b)), scale(s.C, c)), 1 / da),
      Ib: scale(add(add(scale(s.A, a), scale(s.B, -b)), scale(s.C, c)), 1 / db),
      Ic: scale(add(add(scale(s.A, a), scale(s.B, b)), scale(s.C, -c)), 1 / dc),
    };
  }

  /** Foot of the perpendicular from p to the infinite line through x and y. */
  function nearestPoint(p, x, y) {
    // GeoSDoub.NearestPoint returns p itself within sqrt(0.1) of the first
    // endpoint; keep that harmless quirk from the bytecode.
    if (distance(p, x) * distance(p, x) < 0.1) return { x: p.x, y: p.y };
    const d = sub(y, x);
    const len2 = dot(d, d);
    if (len2 < EPS) return { x: p.x, y: p.y };
    return add(x, scale(d, dot(sub(p, x), d) / len2));
  }

  /** The applet's Midpoint(DoubPoint, DoubPoint). */
  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /** CTKGeometryPlus.Barycenter: the plain average of three points. */
  function barycenter(p, q, r) {
    return { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
  }

  /**
   * GeoSDoub.Intersect of two lines. Like the applet it returns (NaN, NaN)
   * when the lines are nearly parallel: |determinant| < 1, in board units.
   */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** InExParalellogramCanvas.GetInTouchFrom: radius is the mean distance to the sides. */
  function touchCircle(center, s) {
    const radius =
      (distance(center, nearestPoint(center, s.B, s.C)) +
        distance(center, nearestPoint(center, s.C, s.A)) +
        distance(center, nearestPoint(center, s.A, s.B))) /
      3;
    return { center: { x: center.x, y: center.y }, radius };
  }

  const finitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Everything needed to draw and describe the current diagram. */
  function measurements(s) {
    const lens = sides(s);
    const m = { A: s.A, B: s.B, C: s.C, sides: lens, doubleArea: doubleArea(s), degenerate: isDegenerate(s) };
    if (m.degenerate) return m;
    m.I = incenter(s);
    m.ex = excenters(s);
    if (!m.I || !m.ex || ![m.I, m.ex.Ia, m.ex.Ib, m.ex.Ic].every(finitePoint)) {
      m.degenerate = true;
      return m;
    }
    // Feet of the incircle (Ap, Bp, Cp) and excircle (Aq, Bq, Cq) touchpoints.
    m.feet = {
      Ap: nearestPoint(m.I, s.B, s.C),
      Bp: nearestPoint(m.I, s.C, s.A),
      Cp: nearestPoint(m.I, s.A, s.B),
    };
    m.touch = {
      Aq: nearestPoint(m.ex.Ia, s.B, s.C),
      Bq: nearestPoint(m.ex.Ib, s.C, s.A),
      Cq: nearestPoint(m.ex.Ic, s.A, s.B),
    };
    m.circles = {
      in: touchCircle(m.I, s),
      a: touchCircle(m.ex.Ia, s),
      b: touchCircle(m.ex.Ib, s),
      c: touchCircle(m.ex.Ic, s),
    };
    m.Ha = nearestPoint(s.A, s.B, s.C);
    m.Hb = nearestPoint(s.B, s.C, s.A);
    m.Hc = nearestPoint(s.C, s.A, s.B);

    // H: the altitudes' pairwise crossings, averaged (they are concurrent).
    m.H = barycenter(
      intersect(s.A, m.Ha, s.B, m.Hb),
      intersect(s.B, m.Hb, s.C, m.Hc),
      intersect(s.C, m.Hc, s.A, m.Ha),
    );
    m.G = barycenter(s.A, s.B, s.C);
    // N: the Nagel point, where A-Aq, B-Bq, C-Cq meet.
    m.N = barycenter(
      intersect(s.A, m.touch.Aq, s.B, m.touch.Bq),
      intersect(s.B, m.touch.Bq, s.C, m.touch.Cq),
      intersect(s.C, m.touch.Cq, s.A, m.touch.Aq),
    );
    // V: the Bevan point, where the excenter perpendiculars meet.
    m.V = barycenter(
      intersect(m.ex.Ia, m.touch.Aq, m.ex.Ib, m.touch.Bq),
      intersect(m.ex.Ib, m.touch.Bq, m.ex.Ic, m.touch.Cq),
      intersect(m.ex.Ic, m.touch.Cq, m.ex.Ia, m.touch.Aq),
    );
    m.O = circumcenter(s.A, s.B, s.C);
    m.U = midpoint(m.N, m.H);
    m.F = midpoint(m.O, m.H);
    m.S = midpoint(m.N, m.I);
    if (![m.H, m.N, m.V, m.O, m.G, m.U, m.F, m.S].every(finitePoint)) m.degenerate = true;
    return m;
  }

  /** A generous but relative tolerance: excentres fly far away on thin triangles. */
  function tolerance(s, m) {
    let scaleLen = Math.max(sides(s).a, sides(s).b, sides(s).c, 1);
    if (m) {
      const pts = [m.I, m.H, m.N, m.V, m.O, m.G, m.F, m.S, m.U];
      if (m.ex) pts.push(m.ex.Ia, m.ex.Ib, m.ex.Ic);
      for (const p of pts) {
        if (p && Number.isFinite(p.x)) scaleLen = Math.max(scaleLen, Math.abs(p.x), Math.abs(p.y));
      }
    }
    return 4e-6 * scaleLen;
  }

  /** Each claim on the cut-the-knot page, checked at this triangle. */
  function claims(s) {
    const m = measurements(s);
    const all = {
      parallelogram: false,
      bevanMidpoint: false,
      ioHalf: false,
      spieker: false,
      eulerTrisect: false,
      centroidIOU: false,
      fuhrmann: false,
      ninePoint: false,
    };
    if (m.degenerate || ![m.I, m.H, m.N, m.V, m.O, m.G, m.F, m.S, m.U].every(finitePoint)) return all;
    const tol = tolerance(s, m);
    const near = (x, y) => Math.abs(x - y) <= tol;
    const closePoint = (p, q) => Boolean(p && q && near(p.x, q.x) && near(p.y, q.y));

    // The main claim: H-I-V-N is a parallelogram, i.e. its diagonals bisect.
    all.parallelogram = closePoint(add(m.H, m.V), add(m.I, m.N));
    // O is the midpoint of IV (the Bevan point is I reflected in O).
    all.bevanMidpoint = closePoint(m.O, midpoint(m.I, m.V));
    // IO is parallel to HN and half as long: HN = 2 IO, as vectors.
    all.ioHalf = closePoint(sub(m.N, m.H), scale(sub(m.O, m.I), 2));
    // S is the midpoint of IN, HV and OU at once.
    all.spieker =
      closePoint(m.S, midpoint(m.I, m.N)) &&
      closePoint(m.S, midpoint(m.H, m.V)) &&
      closePoint(m.S, midpoint(m.O, m.U));
    // G trisects OH and IN.
    all.eulerTrisect =
      closePoint(m.G, scale(add(scale(m.O, 2), m.H), 1 / 3)) &&
      closePoint(m.G, scale(add(scale(m.I, 2), m.N), 1 / 3));
    // G is the centroid of triangle IOU.
    all.centroidIOU = closePoint(m.G, scale(add(add(m.I, m.O), m.U), 1 / 3));
    // U is the midpoint of HN.
    all.fuhrmann = closePoint(m.U, midpoint(m.H, m.N));
    // F is the midpoint of OH, the nine-point centre.
    all.ninePoint = closePoint(m.F, midpoint(m.O, m.H));
    return all;
  }

  /** A new position with one named corner moved; the input is never changed. */
  function withPoint(s, name, p) {
    const next = { A: { ...s.A }, B: { ...s.B }, C: { ...s.C } };
    if (!next[name]) return next;
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  function legalMoves(/* state */) {
    return ["A", "B", "C"];
  }

  function move(state, m) {
    if (!m || !state) return null;
    if (!Object.prototype.hasOwnProperty.call(state, m.name)) return null;
    return withPoint(state, m.name, m.point);
  }

  /** An illustration cannot be won or lost. */
  function result(/* state */) {
    return null;
  }

  return {
    EPS, distance, dot, cross, add, sub, scale,
    start, sides, doubleArea, isDegenerate, circumcenter,
    incenter, excenters, nearestPoint, midpoint, barycenter, intersect,
    touchCircle, finitePoint, measurements, tolerance, claims,
    withPoint, legalMoves, move, result,
  };
})();
