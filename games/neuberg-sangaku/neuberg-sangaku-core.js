"use strict";

/*
 * Neuberg Sangaku — DOM-free geometry for the NeubergSangaku applet.
 *
 * The applet starts with a triangle, draws its circumcircle, incircle and
 * three excircles, then picks, for each pair of excircles, the external
 * tangent on the far side of the triangle (its "fourth tangent"). The three
 * chosen tangents make a new triangle A'B'C'. The sangaku says that the
 * incenter of A'B'C' is the circumcenter of the three excentres, and that
 * the new inradius is r' = 2R + r = (r + r_a + r_b + r_c)/2.
 *
 * The code uses ordinary side-length formulas for the old centres and
 * radii, and a vector form of the two external tangents. The branch is
 * chosen with the same orientation test the applet's
 * Tangents.GetExternalTangent(..., -FindOrientation(A,B,C)) uses, so the
 * same three lines are drawn. No document, window or storage is touched.
 * Porting/check-neuberg-sangaku.mjs re-derives everything from the Java
 * bytecode a second time and compares the two on hundreds of triangles.
 */
const NeubergSangakuCore = (() => {
  const VIEW = { width: 400, height: 300 }; // applet's suggested size
  const EDGE = 5;                            // MoveablePoint stays this far in
  const START_ANGLE = Math.PI / 8;           // the applet picked Math.random() here;
                                             // its three rays are 120 degrees apart,
                                             // so the starting triangle is equilateral

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finitePoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.FindOrientation: +1 for counter-clockwise, -1 otherwise. */
  function orient(p, q, r) {
    return cross(sub(q, p), sub(r, p)) > 0 ? 1 : -1;
  }

  /** The applet's GetPoint: centre + radius on a ray at `angle`. */
  function start(options) {
    const cx = VIEW.width / 2, cy = VIEW.height / 2;
    const radius = Math.floor(Math.min(VIEW.width, VIEW.height) / 12);
    const at = (a) => ({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
    return {
      A: at(START_ANGLE),
      B: at(START_ANGLE + 2 * Math.PI / 3),
      C: at(START_ANGLE + 4 * Math.PI / 3),
      options: { names: !options || options.names === undefined ? true : !!options.names },
    };
  }

  function legalMoves(state) {
    return state ? ["A", "B", "C"] : [];
  }

  function moveVertex(state, name, p) {
    if (!state || !legalMoves(state).includes(name) || !finitePoint(p)) return state;
    const q = {
      x: clamp(p.x, EDGE, VIEW.width - EDGE),
      y: clamp(p.y, EDGE, VIEW.height - EDGE),
    };
    return Object.assign({}, state, { [name]: q });
  }

  function setOption(state, name, value) {
    if (!state || name !== "names") return state;
    return Object.assign({}, state, { options: Object.assign({}, state.options, { names: !!value }) });
  }

  /** A picture cannot be won or lost; there is only an invalid triangle. */
  function result(state) {
    return state ? null : null;
  }

  /* ------------------------------------------------ the original triangle */

  function sideLengths(A, B, C) {
    return { a: dist(B, C), b: dist(C, A), c: dist(A, B) };
  }

  function weighted(A, B, C, wa, wb, wc) {
    const sum = wa + wb + wc;
    if (!Number.isFinite(sum) || Math.abs(sum) < 1e-12) return { x: NaN, y: NaN };
    return {
      x: (wa * A.x + wb * B.x + wc * C.x) / sum,
      y: (wa * A.y + wb * B.y + wc * C.y) / sum,
    };
  }

  const incenter = (A, B, C) => {
    const { a, b, c } = sideLengths(A, B, C);
    return weighted(A, B, C, a, b, c);
  };

  /* index 0, 1, 2 = excentre opposite A, B, C. */
  function excenters(A, B, C) {
    const { a, b, c } = sideLengths(A, B, C);
    return [
      weighted(A, B, C, -a, b, c),
      weighted(A, B, C, a, -b, c),
      weighted(A, B, C, a, b, -c),
    ];
  }

  /** Distance from p to the line through u and v. */
  function lineDistance(p, u, v) {
    const d = dist(u, v);
    if (d === 0) return NaN;
    return Math.abs(cross(sub(v, u), sub(p, u))) / d;
  }

  function area(A, B, C) {
    return Math.abs(cross(sub(B, A), sub(C, A))) / 2;
  }

  function circumcenter(A, B, C) {
    const m1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const m2 = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
    const u1 = { x: m1.x + B.y - A.y, y: m1.y - (B.x - A.x) };
    const u2 = { x: m2.x + C.y - B.y, y: m2.y - (C.x - B.x) };
    return lineIntersectionPoints(m1, u1, m2, u2);
  }

  /* GeoSDoub.Intersect(DoubPoint, ...): a determinant under 1 pixel is NaN. */
  function lineIntersectionPoints(p, q, r, s) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
    const det = a * e - d * b;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b * f - e * c) / det, y: (c * d - f * a) / det };
  }

  const lineIntersection = (l, m) => lineIntersectionPoints(l.p, l.q, m.p, m.q);

  /* -------------------------------------------- two external tangents */

  /*
   * Tangents.GetExternalTangents, in the order Inversion.Tangent returns
   * its two lines (first the intersection point with the larger y when the
   * centres are mostly horizontal, larger x when they are vertical).
   */
  function externalTangents(c1, c2) {
    let big = c1, small = c2;
    if (c2.radius > c1.radius) { big = c2; small = c1; }
    const Rb = big.radius, Rs = small.radius;
    const d = dist(big.center, small.center);
    const delta = Rb - Rs;
    if (!Number.isFinite(d) || d <= 0 || Math.abs(delta) < 1e-12 || d <= Math.abs(delta)) return null;
    const u = { x: (small.center.x - big.center.x) / d, y: (small.center.y - big.center.y) / d };
    const n = { x: -u.y, y: u.x };
    const ratio = delta / d;
    const h = Math.sqrt(Math.max(0, 1 - ratio * ratio));
    const branch = (sgn) => {
      const e = { x: ratio * u.x + sgn * h * n.x, y: ratio * u.y + sgn * h * n.y };
      const aux = add(big.center, mul(e, delta)); // contact on the auxiliary circle
      return {
        aux,
        p: add(big.center, mul(e, Rb)),
        q: add(small.center, mul(e, Rs)),
      };
    };
    const plus = branch(1), minus = branch(-1);
    const vertical = Math.abs(small.center.x - big.center.x) <= 1;
    const first = vertical
      ? (plus.aux.x >= minus.aux.x ? plus : minus)
      : (plus.aux.y >= minus.aux.y ? plus : minus);
    const second = first === plus ? minus : plus;
    return [{ p: first.p, q: first.q }, { p: second.p, q: second.q }];
  }

  /* Tangents.GetExternalTangent(c1, c2, sign): choose by orientation. */
  function chosenTangent(c1, c2, sign) {
    const both = externalTangents(c1, c2);
    if (!both) return null;
    const mid = { x: (both[0].p.x + both[0].q.x) / 2, y: (both[0].p.y + both[0].q.y) / 2 };
    return orient(c1.center, c2.center, mid) * sign > 0 ? both[0] : both[1];
  }

  /* ------------------------------------------------------ the drawing */

  function geometry(state) {
    const A = state.A, B = state.B, C = state.C;
    const { a, b, c } = sideLengths(A, B, C);
    const area2 = area(A, B, C);
    const s = (a + b + c) / 2;
    const I = incenter(A, B, C);
    const O = circumcenter(A, B, C);
    const J = excenters(A, B, C);
    const incircle = { center: I, radius: area2 / s };
    const circumcircle = { center: O, radius: (a * b * c) / (4 * area2) };
    const excircles = J.map((centre, i) => ({
      center: centre,
      radius: area2 / (s - [a, b, c][i]),
    }));
    const sign = -orient(A, B, C);
    const tAB = chosenTangent(excircles[0], excircles[1], sign);
    const tBC = chosenTangent(excircles[1], excircles[2], sign);
    const tCA = chosenTangent(excircles[2], excircles[0], sign);
    const tangents = [tAB, tBC, tCA];
    const missing = tangents.some((t) => !t);
    const nan = { x: NaN, y: NaN };
    const Ap = missing ? nan : lineIntersection(tCA, tAB);
    const Bp = missing ? nan : lineIntersection(tAB, tBC);
    const Cp = missing ? nan : lineIntersection(tBC, tCA);
    const inner = incenter(Ap, Bp, Cp);
    const outer = circumcenter(J[0], J[1], J[2]);
    const innerRadius = (lineDistance(inner, Ap, Bp) +
      lineDistance(inner, Bp, Cp) + lineDistance(inner, Cp, Ap)) / 3;
    const outerRadius = (dist(outer, J[0]) + dist(outer, J[1]) + dist(outer, J[2])) / 3;
    const all = [I, O, ...J, Ap, Bp, Cp, inner, outer]
      .concat(tangents.filter(Boolean).reduce((acc, l) => acc.concat([l.p, l.q]), []));
    const radii = [incircle.radius, circumcircle.radius, innerRadius, outerRadius]
      .concat(excircles.map((e) => e.radius));
    const valid = area2 > 1e-9 && Number.isFinite(s) &&
      [a, b, c].every((v) => Number.isFinite(v) && v > 0) &&
      [s - a, s - b, s - c].every((v) => v > 1e-9) &&
      all.every(finitePoint) && radii.every((v) => Number.isFinite(v) && v > 0);
    return {
      valid, A, B, C, I, O, J, excenters: J, incircle, circumcircle, excircles,
      tangents,
      Ap, Bp, Cp,
      inner: { center: inner, radius: innerRadius },
      outer: { center: outer, radius: outerRadius },
      // the six intersections the applet draws as short connector segments
      feet: missing ? [] : [
        lineIntersectionPoints(Ap, Bp, B, C), lineIntersectionPoints(Ap, Bp, C, A),
        lineIntersectionPoints(Bp, Cp, A, B), lineIntersectionPoints(Bp, Cp, C, A),
        lineIntersectionPoints(Cp, Ap, B, C), lineIntersectionPoints(Cp, Ap, A, B),
      ],
    };
  }

  /** Is p inside the triangle uvw? (Signs must all agree.) */
  function insideTriangle(p, u, v, w) {
    const c1 = cross(sub(v, u), sub(p, u));
    const c2 = cross(sub(w, v), sub(p, v));
    const c3 = cross(sub(u, w), sub(p, w));
    return (c1 > 0 && c2 > 0 && c3 > 0) || (c1 < 0 && c2 < 0 && c3 < 0);
  }

  /** The page's two equalities, measured rather than assumed. */
  function claims(state) {
    const g = geometry(state);
    if (!g.valid) return { valid: false };
    const scale = Math.max(1, g.circumcircle.radius);
    const radii = [g.incircle.radius, ...g.excircles.map((e) => e.radius)];
    const twoRPlusR = 2 * g.circumcircle.radius + g.incircle.radius;
    const halfSum = radii.reduce((t, v) => t + v, 0) / 2;
    const tangentDistances = g.tangents.map((l) => l ? lineDistance(g.outer.center, l.p, l.q) : NaN);
    const sides = [g.A, g.B, g.C];
    const lens = [dist(g.B, g.C), dist(g.C, g.A), dist(g.A, g.B)].sort((p, q) => p - q);
    return {
      valid: true,
      acute: lens[2] ** 2 < lens[0] ** 2 + lens[1] ** 2 - 1e-9,
      inside: insideTriangle(g.outer.center, g.Ap, g.Bp, g.Cp),
      gap: dist(g.inner.center, g.outer.center),
      radius: g.inner.radius,
      twoRPlusR,
      halfSum,
      tangentDistances,
      tangentError: Math.max(...tangentDistances.map((v) => Math.abs(v - twoRPlusR))) / scale,
      centersCoincide: dist(g.inner.center, g.outer.center) / scale,
      firstEquality: Math.abs(g.inner.radius - twoRPlusR) / scale,
      secondEquality: Math.abs(g.inner.radius - halfSum) / scale,
      exradiusIdentity: Math.abs(radii.slice(1).reduce((t, v) => t + v, 0) -
        (4 * g.circumcircle.radius + g.incircle.radius)) / scale,
    };
  }

  return {
    VIEW, EDGE,
    start, legalMoves, moveVertex, setOption, result,
    geometry, claims,
    // exposed for the page's helper primitives and for the logic test
    dist, lineDistance, cross, orient, incenter, excenters, circumcenter,
    lineIntersectionPoints, externalTangents, chosenTangent, insideTriangle,
  };
})();
