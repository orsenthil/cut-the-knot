"use strict";

/*
 * Three Touching Circles — pure geometry core (DOM-free).
 *
 * Three circles S1 (center O), S2 (center P), and S3 (center Q) are pairwise
 * tangent at three distinct points:
 *   - A = tangency point of S2 and S3
 *   - B = tangency point of S1 and S3
 *   - C = tangency point of S1 and S2
 *
 * Two tangency modes match Bogomolny's ThreeTouchingCircles applet:
 *   - Externally: S1, S2, S3 are pairwise externally tangent. With
 *     d12 = |OP|, d23 = |PQ|, d31 = |QO| and semiperimeter s = (d12+d23+d31)/2,
 *     the radii are r1 = s - d23, r2 = s - d31, r3 = s - d12.
 *   - Internally: S1 and S2 touch externally while both touch S3 internally.
 *     The radii are r3 = s, r1 = r3 - d31 = s - d31, r2 = r3 - d23 = s - d23.
 *
 * Lines AC and BC meet S3 again at D and E (called A1 and B1 in the applet).
 * Because triangles OBC and QBE are isosceles with equal base angles at B,
 * ∠OCB = ∠QEB, so CO ∥ EQ. Likewise ∠PCA = ∠QDA, so CP ∥ DQ. Since O, C, P
 * are collinear, both DQ and EQ are parallel to OP through Q, so D, Q, E are
 * collinear and DE is a diameter of S3.
 */

const ThreeTouchingCirclesCore = (() => {
  const BOARD = Object.freeze({ width: 400, height: 340, margin: 14 });
  const MIN_CENTER_DIST = 1.5;
  const EPS = 1e-6;

  // Scaled slightly from the 400x300 applet's (133,100), (240,120), (200,200)
  // so S3 stays inside the viewBox in both externally and internally tangent modes.
  const DEFAULT_CENTERS = Object.freeze([
    Object.freeze({ x: 140, y: 95 }),  // O (center of S1)
    Object.freeze({ x: 238, y: 113 }), // P (center of S2)
    Object.freeze({ x: 200, y: 182 }), // Q (center of S3)
  ]);

  const CENTER_INDEX = { O: 0, P: 1, Q: 2 };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  /** Matches Java's ComputeMidpoint(p1, p2, out, t): t * p1 + (1 - t) * p2. */
  function weightedPoint(p1, p2, t) {
    return {
      x: t * p1.x + (1 - t) * p2.x,
      y: t * p1.y + (1 - t) * p2.y,
    };
  }

  /** Unsigned angle at vertex v between rays v->a and v->b, in degrees. */
  function angleDeg(v, a, b) {
    const ux = a.x - v.x, uy = a.y - v.y;
    const vx = b.x - v.x, vy = b.y - v.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (nu < EPS || nv < EPS) return 0;
    const cos = clamp((ux * vx + uy * vy) / (nu * nv), -1, 1);
    return (Math.acos(cos) * 180) / Math.PI;
  }

  /** Intersections of the infinite line through p and q with circle (center, r). */
  function intersectLineCircle(center, r, p, q) {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < EPS) return [];
    const ux = dx / len;
    const uy = dy / len;
    const fx = p.x - center.x;
    const fy = p.y - center.y;
    const b = fx * ux + fy * uy;
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - c;
    if (disc < -1e-7) return [];
    const root = Math.sqrt(Math.max(0, disc));
    const t1 = -b - root;
    const t2 = -b + root;
    return [
      { x: p.x + t1 * ux, y: p.y + t1 * uy },
      { x: p.x + t2 * ux, y: p.y + t2 * uy },
    ];
  }

  /** Return the intersection point other than `known` (the farther one). */
  function otherIntersection(pts, known) {
    if (pts.length < 2) return null;
    return dist(pts[0], known) >= dist(pts[1], known) ? pts[0] : pts[1];
  }

  /** Perpendicular distance from point p to the infinite line through a and b. */
  function pointToLineDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < EPS) return dist(p, a);
    return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
  }

  /** Acute angle (0..90 deg) between the undirected lines ab and cd. */
  function lineAngleDeg(a, b, c, d) {
    const ux = b.x - a.x, uy = b.y - a.y;
    const vx = d.x - c.x, vy = d.y - c.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    if (nu < EPS || nv < EPS) return 0;
    const cos = clamp(Math.abs(ux * vx + uy * vy) / (nu * nv), 0, 1);
    return (Math.acos(cos) * 180) / Math.PI;
  }

  function start() {
    return {
      centers: DEFAULT_CENTERS.map((p) => ({ x: p.x, y: p.y })),
      externally: true,
      showNames: true,
      showStatement: false,
      showHint: false,
    };
  }

  function withCenter(state, which, pt) {
    const idx = typeof which === "number" ? which : CENTER_INDEX[which];
    if (idx === undefined || idx < 0 || idx > 2) return state;
    const next = state.centers.map((p) => ({ x: p.x, y: p.y }));
    next[idx] = {
      x: clamp(pt.x, BOARD.margin, BOARD.width - BOARD.margin),
      y: clamp(pt.y, BOARD.margin, BOARD.height - BOARD.margin),
    };
    return { ...state, centers: next };
  }

  function withMode(state, externally) {
    return { ...state, externally: Boolean(externally) };
  }

  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showStatement" && flag !== "showHint") {
      return state;
    }
    return { ...state, [flag]: Boolean(value) };
  }

  function compute(state) {
    const [O, P, Q] = state.centers;
    const externally = Boolean(state.externally);

    const d12 = dist(O, P);
    const d23 = dist(P, Q);
    const d31 = dist(Q, O);

    if (d31 < MIN_CENTER_DIST || d23 < MIN_CENTER_DIST || d12 < MIN_CENTER_DIST) {
      return { valid: false, reason: "too-close", externally, O, P, Q };
    }

    const s = (d12 + d23 + d31) / 2;
    let r1, r2, r3;
    if (externally) {
      r3 = s - d12;
      r1 = s - d23;
      r2 = s - d31;
    } else {
      r3 = s;
      r1 = r3 - d31;
      r2 = r3 - d23;
    }

    const circles = {
      S1: { center: O, radius: Math.max(0, r1) },
      S2: { center: P, radius: Math.max(0, r2) },
      S3: { center: Q, radius: Math.max(0, r3) },
    };

    if (r1 <= EPS || r2 <= EPS || r3 <= EPS) {
      return { valid: false, reason: "collinear", externally, O, P, Q, circles };
    }

    // Tangency points: C on S1∩S2, B on S1∩S3, A on S2∩S3.
    const C = weightedPoint(O, P, r2 / d12);
    const B = weightedPoint(O, Q, r3 / d31);
    const A = weightedPoint(P, Q, r3 / d23);

    if (dist(A, C) < EPS || dist(B, C) < EPS) {
      return { valid: false, reason: "degenerate-tangency", externally, O, P, Q, circles };
    }

    const hitsAC = intersectLineCircle(Q, r3, A, C);
    const hitsBC = intersectLineCircle(Q, r3, B, C);
    const D = otherIntersection(hitsAC, A);
    const E = otherIntersection(hitsBC, B);

    if (!D || !E || dist(D, E) < EPS) {
      return { valid: false, reason: "degenerate-chord", externally, O, P, Q, circles };
    }

    const ocb = angleDeg(C, O, B);
    const qeb = angleDeg(E, Q, B);
    const pca = angleDeg(C, P, A);
    const qda = angleDeg(D, Q, A);

    const distQtoDE = pointToLineDist(Q, D, E);
    const lengthDE = dist(D, E);
    const parallelErrorDeg = lineAngleDeg(O, P, D, E);

    return {
      valid: true,
      externally,
      O, P, Q,
      A, B, C,
      D, E,
      circles,
      angles: { ocb, qeb, pca, qda },
      metrics: {
        d12, d23, d31, s,
        distQtoDE,
        lengthDE,
        diameterS3: 2 * r3,
        parallelErrorDeg,
      },
    };
  }

  return Object.freeze({
    BOARD,
    MIN_CENTER_DIST,
    DEFAULT_CENTERS,
    start,
    withCenter,
    withMode,
    withFlag,
    compute,
  });
})();
