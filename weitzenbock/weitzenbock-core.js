"use strict";

/*
 * Weitzenbock — the illustration behind Weitzenbock's inequality.
 *
 * Drag the corners A, B, C of a triangle. On each side an equilateral
 * triangle is built outward (A' on BC, B' on CA, C' on AB), and the Fermat
 * point F is marked: the point minimising XA + XB + XC. When every angle is
 * less than 120° the three lines AA', BB', CC' meet at F and F sees each
 * side under 120°. When one angle is more than 120°, F is that wide corner.
 *
 * The one idea the code relies on is the area identity behind the proof.
 * Write a = BC, b = CA, c = AB, S for the area of ABC, x = FA, y = FB,
 * z = FC, and S_k for the area of an equilateral triangle of side k. For an
 * interior Fermat point,
 *
 *   S_a + S_b + S_c = 3S + S_|x-y| + S_|y-z| + S_|z-x|,
 *
 * and in every case |x-y| >= |a-b| and its cyclic partners (with the
 * matching inequality in place of the identity when F is a corner), which
 * gives the stronger Hadwiger–Finsler inequality and, dropping its extra
 * terms, a^2 + b^2 + c^2 >= 4√3 S.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, WeitzenbockCore, so the page loads it
 * with a plain <script> and porting/check-weitzenbock.mjs loads it in
 * Node. The position is plain data ({A, B, C}); functions return new
 * objects and change nothing they are given.
 */
const WeitzenbockCore = (() => {
  const EPS = 1e-9;
  const SQRT3 = Math.sqrt(3);
  const LIMIT = (2 * Math.PI) / 3; // 120 degrees, in radians

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const copy = (p) => ({ x: p.x, y: p.y });

  /** The area of an equilateral triangle of side k. */
  const equilateralArea = (k) => (SQRT3 / 4) * k * k;

  /** Unsigned area of triangle pqr. */
  function triangleArea(p, q, r) {
    return Math.abs(cross(p, q, r)) / 2;
  }

  /** Angle at v between the rays to p and q, in radians. */
  function angleAt(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const wx = q.x - v.x, wy = q.y - v.y;
    const nu = Math.hypot(ux, uy), nw = Math.hypot(wx, wy);
    if (nu < EPS || nw < EPS) return 0;
    const c = Math.max(-1, Math.min(1, (ux * wx + uy * wy) / (nu * nw)));
    return Math.acos(c);
  }

  /**
   * The starting triangle: centre (width/2, height/2), the base vertices a
   * width/8 either side of the centre and 20 below it, and the top vertex
   * 60 degrees around from the right-hand base vertex.
   */
  function start(options) {
    const o = options || {};
    if (o.points && o.points.A && o.points.B && o.points.C) {
      return { A: copy(o.points.A), B: copy(o.points.B), C: copy(o.points.C) };
    }
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 300 : o.height;
    const cx = width / 2, cy = height / 2, r = width / 8;
    return {
      A: { x: cx - r, y: cy + 20 },
      B: { x: cx + r, y: cy + 20 },
      C: {
        x: cx + r * Math.cos(Math.PI / 3),
        y: cy - r * Math.sin(Math.PI / 3) - 10,
      },
    };
  }

  /** a = |BC|, b = |CA|, c = |AB|. */
  function sides(s) {
    return { a: distance(s.B, s.C), b: distance(s.C, s.A), c: distance(s.A, s.B) };
  }

  /** The interior angles, in radians, keyed by corner. */
  function angles(s) {
    return {
      A: angleAt(s.A, s.B, s.C),
      B: angleAt(s.B, s.C, s.A),
      C: angleAt(s.C, s.A, s.B),
    };
  }

  function isDegenerate(s) {
    const lens = sides(s);
    return (
      Math.abs(cross(s.A, s.B, s.C)) <= EPS ||
      Math.min(lens.a, lens.b, lens.c) <= EPS
    );
  }

  /**
   * The third vertex of the equilateral triangle on pq, built on the side
   * away from opp: the midpoint plus a perpendicular offset of
   * (√3/2)|pq|, pointing away from opp.
   */
  function outwardEquilateral(p, q, opp) {
    const m = midpoint(p, q);
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len <= EPS) return copy(m);
    let px = -dy / len, py = dx / len;
    if ((opp.x - m.x) * px + (opp.y - m.y) * py > 0) { px = -px; py = -py; }
    const h = (SQRT3 / 2) * len;
    return { x: m.x + px * h, y: m.y + py * h };
  }

  /** A' on BC, B' on CA, C' on AB, each outward. */
  function napoleon(s) {
    return {
      Ap: outwardEquilateral(s.B, s.C, s.A),
      Bp: outwardEquilateral(s.C, s.A, s.B),
      Cp: outwardEquilateral(s.A, s.B, s.C),
    };
  }

  /** Intersection of the infinite lines pq and rs, or null if parallel. */
  function lineIntersection(p, q, r, t) {
    const rx = q.x - p.x, ry = q.y - p.y;
    const sx = t.x - r.x, sy = t.y - r.y;
    const det = rx * sy - ry * sx;
    if (Math.abs(det) <= EPS) return null;
    const u = ((r.x - p.x) * sy - (r.y - p.y) * sx) / det;
    return { x: p.x + rx * u, y: p.y + ry * u };
  }

  /**
   * The corner whose angle is strictly more than 120°, or null. (At
   * exactly 120° the three Napoleon lines already meet at that corner, so
   * the Fermat point is the same either way.)
   */
  function obtuseVertex(s) {
    const an = angles(s);
    if (an.A > LIMIT) return "A";
    if (an.B > LIMIT) return "B";
    if (an.C > LIMIT) return "C";
    return null;
  }

  /**
   * The three pairwise meetings of AA', BB', CC'. They coincide at the
   * Fermat point when no angle exceeds 120°.
   */
  function napoleonIntersections(s) {
    if (isDegenerate(s)) return [null, null, null];
    const n = napoleon(s);
    return [
      lineIntersection(s.A, n.Ap, s.B, n.Bp),
      lineIntersection(s.B, n.Bp, s.C, n.Cp),
      lineIntersection(s.C, n.Cp, s.A, n.Ap),
    ];
  }

  /**
   * The Fermat point: the wide corner when an angle exceeds 120°,
   * otherwise the average of the three meetings of the Napoleon lines
   * (which are one point, so the average is that point).
   */
  function fermatPoint(s) {
    if (isDegenerate(s)) return null;
    const wide = obtuseVertex(s);
    if (wide) return copy(s[wide]);
    const pts = napoleonIntersections(s);
    if (!pts[0] || !pts[1] || !pts[2]) return null;
    return {
      x: (pts[0].x + pts[1].x + pts[2].x) / 3,
      y: (pts[0].y + pts[1].y + pts[2].y) / 3,
    };
  }

  /** p + q - r: the point completing the parallelogram on p, q with corner r. */
  function reflectInMidpoint(p, q, r) {
    return { x: p.x + q.x - r.x, y: p.y + q.y - r.y };
  }

  /** Everything the page needs to draw and describe the current diagram. */
  function measurements(s) {
    const lens = sides(s);
    const S = triangleArea(s.A, s.B, s.C);
    const an = angles(s);
    const n = napoleon(s);
    const wide = obtuseVertex(s);
    const F = fermatPoint(s);
    const pts = napoleonIntersections(s);
    const dists = F
      ? { x: distance(F, s.A), y: distance(F, s.B), z: distance(F, s.C) }
      : { x: null, y: null, z: null };
    const reflected = F
      ? {
          Fa: reflectInMidpoint(s.B, s.C, F),
          Fb: reflectInMidpoint(s.C, s.A, F),
          Fc: reflectInMidpoint(s.A, s.B, F),
        }
      : { Fa: null, Fb: null, Fc: null };
    let spread = null;
    if (pts[0] && pts[1] && pts[2]) {
      spread = Math.max(distance(pts[0], pts[1]), distance(pts[1], pts[2]), distance(pts[2], pts[0]));
    }
    const E = {
      a: equilateralArea(lens.a),
      b: equilateralArea(lens.b),
      c: equilateralArea(lens.c),
    };
    return {
      A: s.A, B: s.B, C: s.C,
      sides: lens,
      angles: an,
      area: S,
      napoleon: n,
      intersections: pts,
      concurrencySpread: spread,
      obtuseVertex: wide,
      moreThan120: wide !== null,
      fermat: F,
      distances: dists,
      reflected: reflected,
      equilateralAreas: E,
      equilateralSum: E.a + E.b + E.c,
      sumSquares: lens.a * lens.a + lens.b * lens.b + lens.c * lens.c,
      weitzenbockRight: 4 * SQRT3 * S,
      sideDiffAreas: {
        ab: equilateralArea(Math.abs(lens.a - lens.b)),
        bc: equilateralArea(Math.abs(lens.b - lens.c)),
        ca: equilateralArea(Math.abs(lens.c - lens.a)),
      },
      fermatDiffAreas: dists.x === null ? null : {
        xy: equilateralArea(Math.abs(dists.x - dists.y)),
        yz: equilateralArea(Math.abs(dists.y - dists.z)),
        zx: equilateralArea(Math.abs(dists.z - dists.x)),
      },
      degenerate: isDegenerate(s),
    };
  }

  /**
   * Each claim about this triangle, checked numerically. The identity
   * with the Fermat distances is an equality only for an interior Fermat
   * point; at a wide corner the same quantities satisfy the inequality.
   */
  function claims(s) {
    const m = measurements(s);
    const fail = {
      weitzenbock: false, scaledAreas: false, hadwigerFinsler: false,
      hadwigerAreas: false, fermatIdentityOrInequality: false,
      fermatPoint: false, sideDifferences: false,
    };
    if (m.degenerate || !m.fermat) return fail;
    const tol = 1e-7 * Math.max(1, m.sides.a, m.sides.b, m.sides.c) ** 2;
    const E = m.equilateralSum;
    const fE = m.fermatDiffAreas;
    const identityRight = 3 * m.area + fE.xy + fE.yz + fE.zx;
    let fermatOk;
    const maxAngle = Math.max(m.angles.A, m.angles.B, m.angles.C);
    if (maxAngle > LIMIT + 1e-12) {
      const wide = m.obtuseVertex;
      fermatOk =
        distance(m.fermat, s[wide]) <= 1e-7 * Math.max(1, m.sides.a, m.sides.b, m.sides.c) &&
        E + tol >= identityRight;
    } else if (maxAngle >= LIMIT - 1e-9) {
      // The boundary case: the lines meet at the 120° corner, and the
      // identity holds there as the limiting case of the interior one.
      const wide = m.angles.A >= maxAngle ? "A" : m.angles.B >= maxAngle ? "B" : "C";
      fermatOk =
        distance(m.fermat, s[wide]) <= 1e-6 * Math.max(1, m.sides.a, m.sides.b, m.sides.c) &&
        Math.abs(E - identityRight) <= 100 * tol;
    } else {
      fermatOk =
        Math.abs(E - identityRight) <= tol &&
        Math.abs(m.concurrencySpread) <= 1e-7 * Math.max(1, m.sides.a, m.sides.b, m.sides.c) &&
        Math.abs(angleAt(m.fermat, m.A, m.B) - LIMIT) < 1e-7 &&
        Math.abs(angleAt(m.fermat, m.B, m.C) - LIMIT) < 1e-7 &&
        Math.abs(angleAt(m.fermat, m.C, m.A) - LIMIT) < 1e-7;
    }
    const x = m.distances.x, y = m.distances.y, z = m.distances.z;
    const a = m.sides.a, b = m.sides.b, c = m.sides.c;
    const sideOk = m.moreThan120
      ? true
      : Math.abs(x - y) + 1e-7 >= Math.abs(a - b) &&
        Math.abs(y - z) + 1e-7 >= Math.abs(b - c) &&
        Math.abs(z - x) + 1e-7 >= Math.abs(c - a);
    return {
      weitzenbock: m.sumSquares + tol >= m.weitzenbockRight,
      scaledAreas: E + tol >= 3 * m.area,
      hadwigerFinsler:
        m.sumSquares + tol >=
        m.weitzenbockRight +
          (a - b) * (a - b) + (b - c) * (b - c) + (c - a) * (c - a),
      hadwigerAreas:
        E + tol >= 3 * m.area + m.sideDiffAreas.ab + m.sideDiffAreas.bc + m.sideDiffAreas.ca,
      fermatIdentityOrInequality: fermatOk,
      fermatPoint: fermatOk,
      sideDifferences: sideOk,
    };
  }

  /** A new position with one named corner moved. */
  function withPoint(s, name, p) {
    const next = { A: copy(s.A), B: copy(s.B), C: copy(s.C) };
    if (!next[name] || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return next;
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  /**
   * Compatibility with the generic page skeleton: a "move" is moving one
   * named corner to a new point.
   */
  function move(s, m) {
    if (!m || typeof m !== "object") return null;
    if (typeof m.point === "string" && m.to) return withPoint(s, m.point, m.to);
    if (typeof m.name === "string" && m.to) return withPoint(s, m.name, m.to);
    return null;
  }

  function legalMoves(/* state */) {
    return [];
  }

  return {
    start, sides, angles, angleAt, isDegenerate, outwardEquilateral, napoleon,
    lineIntersection, obtuseVertex, napoleonIntersections, fermatPoint,
    reflectInMidpoint, equilateralArea, triangleArea, measurements, claims,
    withPoint, move, legalMoves, result,
    SQRT3, LIMIT,
  };
})();
