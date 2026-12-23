"use strict";

/*
 * Three Similar Polygons, from Alexander Bogomolny's applet ThreeSimilarPolygons.
 *
 * Place three points A, B, C on a straight line and draw an N-gon A X0 ... X_{N-3} B
 * on base AB. Construct a directly similar N-gon B Y0 ... Y_{N-3} C on base BC, and
 * an oppositely similar N-gon X0 Z0 ... Z_{N-3} Y0 on base X0 Y0.
 *
 * Key idea: the direct similarity f mapping (A, B) -> (B, C) is a homothety centered
 * at O = AB ∩ X0 Y0 (or a translation parallel to AB when B is the midpoint of AC),
 * so both lines AB and X0 Y0 are invariant under f. The opposite similarity g mapping
 * (A, B) -> (X0, Y0) maps X0 to Z0 on AB and swaps the two lines AB <-> X0 Y0:
 *   - Z0 always lies on line AB.
 *   - If Xi (i > 0) lies on X0 Y0, then Yi lies on X0 Y0 and Zi lies on AB.
 *   - If Xi (i > 0) lies on AB, then Yi lies on AB and Zi lies on X0 Y0.
 *
 * DOM-free logic module defining global ThreeSimilarPolygonsCore.
 */
const ThreeSimilarPolygonsCore = (() => {
  const WIDTH = 560;
  const HEIGHT = 380;
  const MARGIN = 14;
  const MIN_N = 3;
  const MAX_N = 20;
  const DEFAULT_N = 3;
  const EPS = 1e-9;
  const DEGEN_DIST = 0.1;
  const LINE_HIT_TOL = 3.0;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function clampN(n) {
    const k = Math.round(Number(n));
    if (!Number.isFinite(k)) return DEFAULT_N;
    return clamp(k, MIN_N, MAX_N);
  }

  function clampPoint(p) {
    return {
      x: clamp(Number(p.x), MARGIN, WIDTH - MARGIN),
      y: clamp(Number(p.y), MARGIN, HEIGHT - MARGIN),
    };
  }

  function dist(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  /** Point-to-line perpendicular distance from p to line(a, b). */
  function pointLineDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < EPS) return dist(p, a);
    return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
  }

  /** Default collinear base points A, B, C, matching the applet's init() proportions. */
  function defaultBasePoints() {
    const yBase = Math.round((HEIGHT * 6) / 7);
    return {
      A: { x: Math.round(WIDTH / 6), y: yBase },
      B: { x: Math.round((WIDTH * 15) / 36), y: yBase },
      C: { x: Math.round((WIDTH * 3) / 4), y: yBase },
    };
  }

  /**
   * Default vertices X[0..N-3] arranged on an arc above AB, matching the applet's Reset().
   */
  function defaultX(n, A, B) {
    const count = n - 2;
    const yBase = (HEIGHT * 6) / 7;
    const r = yBase / 3;
    const dtheta = Math.PI / n;
    const cx = (A.x + B.x) / 2;
    const xs = [];
    for (let i = 0; i < count; i++) {
      const angle = dtheta * (i + 2);
      xs.push({
        x: cx - r * Math.cos(angle),
        y: A.y - r * Math.sin(angle),
      });
    }
    return xs;
  }

  /** Direct (orientation-preserving) similarity mapping p1->q1, p2->q2. */
  function mapDirect(p1, p2, q1, q2, pt) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const den = dx * dx + dy * dy;
    if (den < EPS) return null;
    const ux = q2.x - q1.x;
    const uy = q2.y - q1.y;
    const rx = (ux * dx + uy * dy) / den;
    const ry = (uy * dx - ux * dy) / den;
    const vx = pt.x - p1.x;
    const vy = pt.y - p1.y;
    return {
      x: q1.x + rx * vx - ry * vy,
      y: q1.y + rx * vy + ry * vx,
    };
  }

  /** Opposite (orientation-reversing) similarity mapping p1->q1, p2->q2. */
  function mapOpposite(p1, p2, q1, q2, pt) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const den = dx * dx + dy * dy;
    if (den < EPS) return null;
    const ux = q2.x - q1.x;
    const uy = q2.y - q1.y;
    const rx = (ux * dx - uy * dy) / den;
    const ry = (ux * dy + uy * dx) / den;
    const vx = pt.x - p1.x;
    const vy = pt.y - p1.y;
    return {
      x: q1.x + rx * vx + ry * vy,
      y: q1.y + ry * vx - rx * vy,
    };
  }

  /**
   * Construct vertices corresponding to X on base (P, Q) with orientation dir (+1 or -1).
   * Matches the applet's FindPoly(P, Q, dir) whenever FindApex is non-degenerate, and
   * stays continuous even when consecutive vertices of X are collinear.
   */
  function findPoly(A, B, X, P, Q, dir) {
    if (dist(A, B) < DEGEN_DIST) return null;
    if (dist(P, Q) < DEGEN_DIST) {
      return X.map(() => ({ x: P.x, y: P.y }));
    }
    const mapper = dir === -1 ? mapOpposite : mapDirect;
    return X.map((pt) => mapper(A, B, P, Q, pt));
  }

  /** Intersection of lines (a, b) and (c, d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < EPS) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** Create a fresh starting position. */
  function start(options) {
    const opts = options || {};
    const n = opts.n !== undefined ? clampN(opts.n) : DEFAULT_N;
    const base = defaultBasePoints();
    return {
      n,
      A: base.A,
      B: base.B,
      C: base.C,
      X: defaultX(n, base.A, base.B),
      showNames: Boolean(opts.showNames),
    };
  }

  /** Change polygon side count N (3..20), keeping A, B, C and resetting X like the applet. */
  function withN(state, nextN) {
    const n = clampN(nextN);
    return {
      n,
      A: { x: state.A.x, y: state.A.y },
      B: { x: state.B.x, y: state.B.y },
      C: { x: state.C.x, y: state.C.y },
      X: defaultX(n, state.A, state.B),
      showNames: state.showNames,
    };
  }

  /**
   * Move base point A, B, or C. Matches UpgradePointsV: all three share the same y.
   */
  function withBasePoint(state, key, pt) {
    if (key !== "A" && key !== "B" && key !== "C") return state;
    const p = clampPoint(pt);
    const y = p.y;
    return {
      n: state.n,
      A: { x: key === "A" ? p.x : state.A.x, y },
      B: { x: key === "B" ? p.x : state.B.x, y },
      C: { x: key === "C" ? p.x : state.C.x, y },
      X: state.X.map((q) => ({ x: q.x, y: q.y })),
      showNames: state.showNames,
    };
  }

  /** Move one vertex X[idx] freely within the board. */
  function withXPoint(state, idx, pt) {
    if (idx < 0 || idx >= state.X.length) return state;
    const p = clampPoint(pt);
    const X = state.X.map((q, i) => (i === idx ? p : { x: q.x, y: q.y }));
    return {
      n: state.n,
      A: { x: state.A.x, y: state.A.y },
      B: { x: state.B.x, y: state.B.y },
      C: { x: state.C.x, y: state.C.y },
      X,
      showNames: state.showNames,
    };
  }

  /** Toggle vertex labels. */
  function withShowNames(state, flag) {
    return {
      n: state.n,
      A: { x: state.A.x, y: state.A.y },
      B: { x: state.B.x, y: state.B.y },
      C: { x: state.C.x, y: state.C.y },
      X: state.X.map((q) => ({ x: q.x, y: q.y })),
      showNames: Boolean(flag),
    };
  }

  /** Compute all derived geometry (Y, Z, polygons, homothety center, line-hit notes). */
  function compute(state) {
    const { n, A, B, C, X } = state;
    const abLen = dist(A, B);
    const bcLen = dist(B, C);
    const degenerate = abLen < DEGEN_DIST;
    const Y = degenerate ? null : findPoly(A, B, X, B, C, 1);
    const hasX0Y0 = Boolean(Y && Y[0] && dist(X[0], Y[0]) >= DEGEN_DIST);
    const Z = Y && Y[0] ? findPoly(A, B, X, X[0], Y[0], -1) : null;

    const poly1 = [A, ...X, B];
    const poly2 = Y ? [B, ...Y, C] : null;
    const poly3 = Y && Z ? [X[0], ...Z, Y[0]] : null;

    const lambda = Math.abs(B.x - A.x) > EPS ? (C.x - B.x) / (B.x - A.x) : null;
    const homothetyCenter = hasX0Y0 ? lineIntersection(A, B, X[0], Y[0]) : null;
    const z0LineErr = Z && Z[0] ? Math.abs(Z[0].y - A.y) : null;

    const lineHits = [];
    if (!degenerate && hasX0Y0 && Y && Z) {
      for (let i = 1; i < X.length; i++) {
        const onAB = Math.abs(X[i].y - A.y) <= LINE_HIT_TOL;
        const onX0Y0 = pointLineDist(X[i], X[0], Y[0]) <= LINE_HIT_TOL;
        if (onAB) {
          lineHits.push({ index: i, line: "AB" });
        } else if (onX0Y0) {
          lineHits.push({ index: i, line: "X0Y0" });
        }
      }
    }

    return {
      n,
      A,
      B,
      C,
      X,
      Y,
      Z,
      poly1,
      poly2,
      poly3,
      abLen,
      bcLen,
      lambda,
      degenerate,
      hasX0Y0,
      homothetyCenter,
      z0LineErr,
      lineHits,
    };
  }

  return {
    WIDTH,
    HEIGHT,
    MARGIN,
    MIN_N,
    MAX_N,
    DEFAULT_N,
    start,
    withN,
    withBasePoint,
    withXPoint,
    withShowNames,
    compute,
    mapDirect,
    mapOpposite,
    pointLineDist,
  };
})();
