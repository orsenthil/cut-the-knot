"use strict";

/*
 * Monge's three-circles theorem, from Alexander Bogomolny's applet
 * MongeTheorem ("Monge from Desargues" on cut-the-knot.org).
 *
 * For three circles the intersections X, Y, Z of the pairs of external common
 * tangents lie on one line. The old applet also draws the triangle A'B'C'
 * made by one tangent from each pair: A, B, C (the centres) are the centres of
 * circles tangent to the two sides through A', B', C', so AA', BB', CC' are
 * angle bisectors of that triangle. They meet at its incenter I', which makes
 * ABC and A'B'C' perspective from a point; Desargues then gives perspective
 * from a line, and that line is XYZ.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, MongeTheoremCore, so the page loads it with a plain
 * <script> and porting/check-monge-theorem.mjs loads it in Node. The position
 * is plain data (centres, radius dots, three checkboxes) and every function
 * returns a new position rather than changing the one it is given.
 *
 * The tangent construction below follows the applet's own bytecode:
 * Tangents.GetExternalTangents builds an auxiliary circle at the larger
 * centre with radius rBig-rSmall and calls Inversion.Tangent from the smaller
 * centre; Tangents.SelectTangent picks one of the two lines by the orientation
 * of the two centres and the line's midpoint. The equal-radius case, which the
 * old applet could not draw (its auxiliary circle degenerates to a point),
 * uses the limiting parallel tangents and a homothety centre at infinity, as
 * the page's parenthetical asks for.
 */
const MongeTheoremCore = (() => {
  const VIEW = { width: 640, height: 460 };
  const STEP = 20;                 // the applet's `step` local in Reset()
  const EPS = 1e-9;
  const PAD = 6;

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, t) => point(p.x * t, p.y * t);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const unit = (p) => {
    const d = Math.hypot(p.x, p.y);
    return d > EPS ? point(p.x / d, p.y / d) : point(1, 0);
  };
  const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
  const finitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const samePoint = (p, q, tol) => finitePoint(p) && finitePoint(q) && dist(p, q) <= tol;

  /** GeoSDoub.FindOrientation: +1 for a left turn, -1 otherwise (zero -> -1). */
  function findOrientation(a, b, c) {
    return (c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Intersect(DoubCircle, DoubCircle), including the X/Y ordering. */
  function circleIntersections(A, B) {
    const dx = Math.abs(A.center.x - B.center.x);
    const dy = Math.abs(A.center.y - B.center.y);
    if (dx > 1) {
      const s2 = -(A.center.y - B.center.y) / (A.center.x - B.center.x);
      const s4 = (A.center.x ** 2 - B.center.x ** 2 + A.center.y ** 2 - B.center.y ** 2 -
        A.radius ** 2 + B.radius ** 2) / (2 * (A.center.x - B.center.x));
      const s6 = s4 - A.center.x, s8 = s2 * s2 + 1;
      const s10 = s2 * s6 - A.center.y;
      const s12 = s6 * s6 + A.center.y * A.center.y - A.radius * A.radius;
      const s14 = s10 * s10 - s8 * s12;
      if (s14 < 0) return [];
      const s16 = Math.sqrt(s14);
      const y1 = (-s10 + s16) / s8, y2 = (-s10 - s16) / s8;
      return [point(s2 * y1 + s4, y1), point(s2 * y2 + s4, y2)];
    }
    if (dy > 1) {
      const s2 = -(A.center.x - B.center.x) / (A.center.y - B.center.y);
      const s4 = (A.center.y ** 2 - B.center.y ** 2 + A.center.x ** 2 - B.center.x ** 2 -
        A.radius ** 2 + B.radius ** 2) / (2 * (A.center.y - B.center.y));
      const s6 = s4 - A.center.y, s8 = s2 * s2 + 1;
      const s10 = s2 * s6 - A.center.x;
      const s12 = s6 * s6 + A.center.x * A.center.x - A.radius * A.radius;
      const s14 = s10 * s10 - s8 * s12;
      if (s14 < 0) return [];
      const s16 = Math.sqrt(s14);
      const x1 = (-s10 + s16) / s8, x2 = (-s10 - s16) / s8;
      return [point(x1, s2 * x1 + s4), point(x2, s2 * x2 + s4)];
    }
    // Geometrically coincident centres: the applet returns the centre twice.
    return [point(A.center.x, A.center.y), point(A.center.x, A.center.y)];
  }

  /** Inversion.Tangent(circle, P): two DoubLines (P, contact). */
  function tangentsFrom(circle, P) {
    const d2 = (P.x - circle.center.x) ** 2 + (P.y - circle.center.y) ** 2 - circle.radius ** 2;
    if (d2 < 0) return null;
    const r = Math.sqrt(d2);
    const pts = circleIntersections(circle, { center: P, radius: r });
    if (pts.length < 2) return null;
    return [line(P, pts[0]), line(P, pts[1])];
  }

  /** A DoubLine is just two doubles; m_1 is on the first circle for these. */
  function line(p, q) { return { m_1: p, m_2: q }; }

  /** Tangents.GetExternalTangents, step for step. */
  function externalTangents(c1, c2) {
    const big = c1.radius > c2.radius ? c1 : c2;
    const small = c1.radius > c2.radius ? c2 : c1;
    const diff = big.radius - small.radius;
    if (diff <= EPS) {
      // The page's limiting interpretation: equal radii, external tangents
      // parallel to the line of centres.
      const n = point(-(small.center.y - big.center.y), small.center.x - big.center.x);
      const u = unit(n);
      return [
        line(add(big.center, mul(u, big.radius)), add(small.center, mul(u, small.radius))),
        line(sub(big.center, mul(u, big.radius)), sub(small.center, mul(u, small.radius))),
      ];
    }
    const aux = { center: big.center, radius: diff };
    const from = tangentsFrom(aux, small.center);
    if (!from) return null;
    const scale = (p) => add(big.center,
      mul(sub(p, big.center), big.radius / diff));
    const scaleSmall = (p) => add(small.center,
      mul(sub(p, big.center), small.radius / diff));
    return [
      line(scale(from[0].m_2), scaleSmall(from[0].m_2)),
      line(scale(from[1].m_2), scaleSmall(from[1].m_2)),
    ];
  }

  /** Tangents.SelectTangent(c1.center, c2.center, lines, 1). */
  function selectTangent(c1, c2, lines, one) {
    if (!lines) return null;
    const mid = midpoint(lines[0].m_1, lines[0].m_2);
    const sign = findOrientation(c1.center, c2.center, mid) * (one ? 1 : -1);
    return sign > 0 ? lines[0] : lines[1];
  }

  /** GeoSDoub.Intersect(DoubLine, DoubLine); the applet calls NaN "parallel". */
  function intersectLines(l1, l2) {
    if (!l1 || !l2) return null;
    const s4 = l1.m_1.y - l1.m_2.y, s6 = l1.m_2.x - l1.m_1.x;
    const s8 = l1.m_1.x * l1.m_2.y - l1.m_1.y * l1.m_2.x;
    const s10 = l2.m_1.y - l2.m_2.y, s12 = l2.m_2.x - l2.m_1.x;
    const s14 = l2.m_1.x * l2.m_2.y - l2.m_1.y * l2.m_2.x;
    const det = s4 * s12 - s10 * s6;
    if (Math.abs(det) < 1) return null;
    return point((s6 * s14 - s12 * s8) / det, (s8 * s10 - s14 * s4) / det);
  }

  function lineCircleDistance(c, l) {
    const d = sub(l.m_2, l.m_1), len = Math.hypot(d.x, d.y);
    if (!(len > EPS)) return Infinity;
    return Math.abs(cross(d, sub(c, l.m_1))) / len;
  }

  /** centre + signed unit normal of a tangent line, pointing towards `c`. */
  function normalTowards(l, c) {
    const u = unit(sub(l.m_2, l.m_1));
    const n = point(-u.y, u.x);
    return dot(n, sub(c, l.m_1)) >= 0 ? n : mul(n, -1);
  }

  /** The position a new picture starts from, at the applet's 640x460 size. */
  function start() {
    const w = VIEW.width, h = VIEW.height;
    const A = point(w / 2 - 4 * STEP, h / 2);
    const RA = point(A.x + 1.8 * STEP, A.y);
    const B = point(w / 2 + 2 * STEP, h / 2 + 2 * STEP);
    const RB = point(B.x + 1.2 * STEP, B.y);
    const C = point(w / 2, h / 2 - 2 * STEP);
    const RC = point(C.x + 2.6 * STEP, C.y);
    return {
      A: A, RA: RA, B: B, RB: RB, C: C, RC: RC,
      options: { names: false, line: false, hint: false },
      explored: false,
    };
  }

  /** Reset keeps the player's checkbox choices and the fact they explored. */
  function reset(s) {
    const fresh = start();
    return Object.assign(fresh, {
      options: Object.assign({}, s.options),
      explored: s.explored,
    });
  }

  function circles(s) {
    return [
      { center: s.A, radius: dist(s.A, s.RA) },
      { center: s.B, radius: dist(s.B, s.RB) },
      { center: s.C, radius: dist(s.C, s.RC) },
    ];
  }

  function legalMoves() { return ["A", "RA", "B", "RB", "C", "RC"]; }

  function clampPoint(p) {
    return point(Math.min(VIEW.width - PAD, Math.max(PAD, p.x)),
      Math.min(VIEW.height - PAD, Math.max(PAD, p.y)));
  }

  /** The six draggable dots: centre, then radius dot, for each circle. */
  function withPoint(s, name, p) {
    if (legalMoves().indexOf(name) < 0) return s;
    const q = clampPoint(p);
    if (samePoint(q, s[name], 1e-12)) return s;
    return Object.assign({}, s, { [name]: q, explored: true });
  }

  function setOption(s, name, value) {
    if (!(name in s.options)) return s;
    return Object.assign({}, s, {
      options: Object.assign({}, s.options, { [name]: !!value }), explored: true,
    });
  }

  /**
   * Everything the picture draws, recomputed from the six dots. `A1`, `B1`,
   * `C1` are the applet's A', B', C': the corners of the triangle made by the
   * three selected tangents. `X`, `Y`, `Z` are the pairwise external centers
   * of similitude (the intersections of both tangents of each pair).
   */
  function geometry(s) {
    const cs = circles(s);
    const [A, B, C] = cs;
    const pairs = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => {
      const lines = externalTangents(cs[i], cs[j]);
      return { i: i, j: j, lines: lines, one: selectTangent(cs[i], cs[j], lines, 1) };
    });
    const [p01, p12, p20] = pairs;
    const out = {
      possible: pairs.every((p) => p.lines && p.one && finitePoint(p.lines[0].m_1)),
      circles: cs, pairs: pairs,
      A1: null, B1: null, C1: null, X: null, Y: null, Z: null,
      I: null, infinite: [false, false, false],
    };
    if (!out.possible) return out;

    // Each corner is where the two tangents touching that circle meet.
    out.A1 = intersectLines(p01.one, p20.one);
    out.B1 = intersectLines(p01.one, p12.one);
    out.C1 = intersectLines(p12.one, p20.one);
    out.X = intersectLines(p12.lines[0], p12.lines[1]);  // external centre of B,C
    out.Y = intersectLines(p20.lines[0], p20.lines[1]);  // external centre of C,A
    out.Z = intersectLines(p01.lines[0], p01.lines[1]);  // external centre of A,B
    out.infinite = [!finitePoint(out.X), !finitePoint(out.Y), !finitePoint(out.Z)];

    // The old applet draws I' as the intersection of AA' and BB'.
    if (finitePoint(out.A1) && finitePoint(out.B1)) {
      out.I = intersectLines(line(A.center, out.A1), line(B.center, out.B1));
    }
    return out;
  }

  /** The external centre of similitude in closed form, used for the claims. */
  function externalCenter(c1, c2) {
    if (Math.abs(c1.radius - c2.radius) <= EPS) {
      return { infinite: true, direction: unit(sub(c2.center, c1.center)) };
    }
    return {
      infinite: false,
      point: add(c1.center, mul(sub(c2.center, c1.center),
        c1.radius / (c1.radius - c2.radius))),
    };
  }

  /** How far X is from line YZ, divided by the size of the triangle. */
  function collinearityError(X, Y, Z) {
    if (X.infinite || Y.infinite || Z.infinite) return null;
    const scale = Math.max(dist(Y.point, Z.point), 1);
    return Math.abs(cross(sub(Z.point, Y.point), sub(X.point, Y.point))) / scale;
  }

  /**
   * The page's claims at this position, with the numbers that test them:
   * tangency, the three angle bisectors, concurrence at I', the incenter's
   * equal distances, and Monge collinearity (including the equal-radius
   * interpretation where a centre is at infinity).
   */
  function claims(s) {
    const g = geometry(s);
    if (!g.possible || !finitePoint(g.A1) || !finitePoint(g.B1) || !finitePoint(g.C1)) {
      return { possible: false, reason: "no-tangent-triangle" };
    }
    const [A, B, C] = g.circles;
    const [p01, p12, p20] = g.pairs;
    const tol = 1e-6;
    const bisects = (c, corner, t1, t2) => {
      if (!finitePoint(corner)) return false;
      const n1 = normalTowards(t1, c.center), n2 = normalTowards(t2, c.center);
      const bisector = add(n1, n2);
      const ray = sub(c.center, corner);
      return Math.hypot(bisector.x, bisector.y) > EPS &&
        Math.abs(cross(bisector, ray)) / (Math.hypot(bisector.x, bisector.y) *
          Math.hypot(ray.x, ray.y)) < tol;
    };
    const centers = [
      { c: A, corner: g.A1, t1: p01.one, t2: p20.one },
      { c: B, corner: g.B1, t1: p01.one, t2: p12.one },
      { c: C, corner: g.C1, t1: p12.one, t2: p20.one },
    ];
    const tangent = centers.map(({ c, t1, t2 }) =>
      close(lineCircleDistance(c.center, t1), c.radius, tol) &&
      close(lineCircleDistance(c.center, t2), c.radius, tol));
    const bisect = centers.map((o) => bisects(o.c, o.corner, o.t1, o.t2));

    const ex = [externalCenter(B, C), externalCenter(C, A), externalCenter(A, B)];
    const got = [g.X, g.Y, g.Z].map((p, i) =>
      ex[i].infinite ? !finitePoint(p)
        : finitePoint(p) && dist(p, ex[i].point) < Math.max(1e-6, dist(A.center, B.center) * 1e-9));
    const ratios = [1, 2, 0].map((k) => {
      const pair = [g.pairs[1], g.pairs[2], g.pairs[0]][k];
      const c1 = g.circles[pair.i], c2 = g.circles[pair.j];
      if (Math.abs(c1.radius - c2.radius) <= EPS) return null;
      if (!finitePoint(pair.lines[0].m_1)) return null;
      const P = intersectLines(pair.lines[0], pair.lines[1]);
      if (!finitePoint(P)) return null;
      return dist(P, c1.center) / dist(P, c2.center) / (c1.radius / c2.radius);
    });

    let collinear = false, error = null;
    const finite = ex.filter((p) => !p.infinite).map((p) => p.point);
    if (finite.length === 3) {
      error = collinearityError(ex[0], ex[1], ex[2]);
      collinear = error !== null && error < 1e-6;
    } else if (finite.length === 2) {
      // One centre at infinity: the line through the other two must be
      // parallel to the line of centres of the equal-radius pair.
      const i = ex.findIndex((p) => p.infinite);
      const pair = [g.pairs[1], g.pairs[2], g.pairs[0]][i];
      const d = sub(pair.lines[0].m_2, pair.lines[0].m_1);
      const ab = sub(finite[1], finite[0]);
      error = Math.abs(cross(unit(d), unit(ab)));
      collinear = error < 1e-6;
    } else {
      // Three equal radii: all three centres are points at infinity, which
      // lie on the line at infinity. The tangent triangle still has an I'.
      collinear = true;
      error = 0;
    }

    let concurrence = false, incenter = false;
    if (finitePoint(g.I) && finitePoint(g.C1)) {
      const cc = line(C.center, g.C1);
      const scale = Math.max(dist(A.center, B.center), 1);
      const d = Math.abs(cross(sub(cc.m_2, cc.m_1), sub(g.I, cc.m_1))) /
        (dist(cc.m_1, cc.m_2) || 1);
      concurrence = d / scale < 1e-6;
      const ds = g.pairs.map((p) => lineCircleDistance(g.I, p.one));
      incenter = ds.every((d1) => close(d1, ds[0], 1e-6)) && Number.isFinite(ds[0]);
    }
    return {
      possible: true, tangent: tangent, bisect: bisect,
      externalCenters: ex.map((p) => p.infinite ? { infinite: true } : { infinite: false, point: p.point }),
      centerMatches: got, radiusRatios: ratios,
      collinear: collinear, collinearityError: error,
      concurrence: concurrence, incenter: incenter,
      incenterPoint: g.I,
    };
  }

  /** Spoken status for the illustration (never a win or a loss). */
  function describe(s) {
    const g = geometry(s);
    if (!g.possible) {
      return "Move the circles apart so each pair has two common tangents.";
    }
    const m = claims(s);
    if (!m.possible) return "Drag a dot to make the three tangent lines form a triangle.";
    const atInfinity = m.externalCenters.filter((p) => p.infinite).length;
    if (atInfinity === 3) {
      return "All three radii are equal: X, Y, Z are points at infinity, so the Monge line is the line at infinity; the tangent triangle still has its incenter.";
    }
    if (atInfinity) {
      return `Two radii are equal: that centre is at infinity, and X, Y, Z lie on a line parallel to its pair of centres (off by ${m.collinearityError.toExponential(1)}).`;
    }
    return `X, Y, Z are off one line by ${m.collinearityError.toExponential(1)} board units; AA', BB', CC' meet at I' ${m.concurrence ? "as the page says" : "away from the incenter"}.`;
  }

  /** An illustration has no win, loss or finishing move. */
  function result() { return null; }

  return {
    VIEW: VIEW, STEP: STEP, EPS: EPS,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, unit: unit, close: close,
    finitePoint: finitePoint, line: line, findOrientation: findOrientation,
    circleIntersections: circleIntersections, tangentsFrom: tangentsFrom,
    externalTangents: externalTangents, selectTangent: selectTangent,
    intersectLines: intersectLines, lineCircleDistance: lineCircleDistance,
    start: start, reset: reset, circles: circles, legalMoves: legalMoves,
    clampPoint: clampPoint, withPoint: withPoint, setOption: setOption,
    geometry: geometry, externalCenter: externalCenter, claims: claims,
    describe: describe, result: result,
  };
})();
