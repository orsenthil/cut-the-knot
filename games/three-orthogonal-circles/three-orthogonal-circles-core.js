"use strict";

/*
 * Three Orthogonal Circles — DOM-free geometry core.
 *
 * Ports Alexander Bogomolny's ThreeOrthogonalCircles Java applet (1937 III
 * Moscow State University Olympiad, Problem 1, plus its generalizations):
 *
 * Given a triangle ABC, three concurrent lines L_A, L_B, L_C (chosen from
 * perpendicular bisectors, angle bisectors, medians, symmedians, or altitudes)
 * and a rotation angle phi in [5 deg, 180 deg], start from a point A' on L_A:
 *   1. Rotate line B-A' by phi around B and intersect with L_C -> C'.
 *   2. Rotate line A-C' by phi around A and intersect with L_B -> B'.
 *   3. Rotate line C-B' by phi around C and intersect with L_A -> A''.
 * Repeating the three steps from A'' produces C'', B'', and A'''.
 *
 * When A' = A'', the triple (A', B', C') solves the angle problem; for
 * perpendicular bisectors at phi = 90 deg, A', B', C' are the centers of
 * three pairwise orthogonal circles through (B,C), (C,A), and (A,B).
 *
 * Exposes one global: ThreeOrthogonalCirclesCore.
 */

const ThreeOrthogonalCirclesCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 12;
  const MIN_ANGLE = 5;
  const MAX_ANGLE = 180;
  const DEFAULT_ANGLE = 90;
  const DEFAULT_COEF_A = 1.05;
  const SNAP_DIST = 3.0;
  const FINISH_DIST = 1.0;
  const LABEL_SEPARATION = 10.0;
  const EPS = 1e-9;

  const MODES = ["perp", "angle", "median", "symmedian", "altitude"];
  const MODE_LABELS = {
    perp: "perp bisectors",
    angle: "angle bisectors",
    median: "medians",
    symmedian: "symmedians",
    altitude: "altitudes",
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function distance(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  function foot(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS * EPS) return null;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  function lineIntersection(a, b, c, d) {
    const rx = b.x - a.x;
    const ry = b.y - a.y;
    const sx = d.x - c.x;
    const sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (Math.abs(cross) < 1e-12) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** Rotate point `pt` around `center` by `rad` (matches GeoSDoub.Rotate dir=+1). */
  function rotate(center, pt, rad) {
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const dx = pt.x - center.x;
    const dy = pt.y - center.y;
    return {
      x: center.x + c * dx - s * dy,
      y: center.y + s * dx + c * dy,
    };
  }

  /** Angle at vertex v between rays v->p and v->q, in degrees in [0, 180]. */
  function angleDeg(v, p, q) {
    const ax = p.x - v.x;
    const ay = p.y - v.y;
    const bx = q.x - v.x;
    const by = q.y - v.y;
    const na = Math.hypot(ax, ay);
    const nb = Math.hypot(bx, by);
    if (na < EPS || nb < EPS) return 0;
    return (Math.acos(clamp((ax * bx + ay * by) / (na * nb), -1, 1)) * 180) / Math.PI;
  }

  /** Internal angle bisector foot on side pq from vertex v (matches GeoSDoub.FindAngleBisector). */
  function angleBisectorFoot(v, p, q) {
    const dp = distance(v, p);
    const dq = distance(v, q);
    const sum = dp + dq;
    if (sum < EPS) return null;
    return {
      x: (dq * p.x + dp * q.x) / sum,
      y: (dq * p.y + dp * q.y) / sum,
    };
  }

  /** Reflection of point p across line ab (matches GeoSDoub.ReflectPointInLine). */
  function reflectPointInLine(p, a, b) {
    const f = foot(p, a, b);
    if (!f) return null;
    return { x: 2 * f.x - p.x, y: 2 * f.y - p.y };
  }

  function triangleArea2(V) {
    const [A, B, C] = V;
    return Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
  }

  /**
   * Build the three lines [La, Lb, Lc] as { p: m1, q: m2 }, matching the
   * parameterization of DoubLine (point(t) = t * p + (1 - t) * q).
   */
  function createLines(V, mode) {
    if (triangleArea2(V) < 1e-4) return null;
    const [A, B, C] = V;

    if (mode === "perp") {
      const mk = (u, v) => {
        const m = midpoint(u, v);
        // Exact match to CTKGeometryPlus.Perp(u, v, m)
        return {
          p: m,
          q: { x: m.x + 10 * (u.y - v.y), y: m.y - 10 * (u.x - v.x) },
        };
      };
      return [mk(B, C), mk(C, A), mk(A, B)];
    }

    if (mode === "angle") {
      const fa = angleBisectorFoot(A, B, C);
      const fb = angleBisectorFoot(B, C, A);
      const fc = angleBisectorFoot(C, A, B);
      if (!fa || !fb || !fc) return null;
      return [{ p: fa, q: A }, { p: fb, q: B }, { p: fc, q: C }];
    }

    if (mode === "median") {
      return [
        { p: midpoint(B, C), q: A },
        { p: midpoint(C, A), q: B },
        { p: midpoint(A, B), q: C },
      ];
    }

    if (mode === "symmedian") {
      const mk = (u, v, w) => {
        const m = midpoint(v, w);
        const d = angleBisectorFoot(u, v, w);
        const r = d ? reflectPointInLine(m, d, u) : null;
        return r ? { p: r, q: u } : null;
      };
      const la = mk(A, B, C);
      const lb = mk(B, C, A);
      const lc = mk(C, A, B);
      if (!la || !lb || !lc) return null;
      return [la, lb, lc];
    }

    if (mode === "altitude") {
      const fa = foot(A, B, C);
      const fb = foot(B, C, A);
      const fc = foot(C, A, B);
      if (!fa || !fb || !fc) return null;
      return [{ p: fa, q: A }, { p: fb, q: B }, { p: fc, q: C }];
    }

    return null;
  }

  /** Point on DoubLine L at parameter t: t * L.p + (1 - t) * L.q. */
  function pointOnLine(L, t) {
    return {
      x: t * L.p.x + (1 - t) * L.q.x,
      y: t * L.p.y + (1 - t) * L.q.y,
    };
  }

  /** Parameter t of the projection of pt onto DoubLine L. */
  function projectParam(L, pt) {
    const dx = L.p.x - L.q.x;
    const dy = L.p.y - L.q.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS * EPS) return 0;
    return ((pt.x - L.q.x) * dx + (pt.y - L.q.y) * dy) / len2;
  }

  /** Rotate center->pt by rad and intersect with line L (matches Produce). */
  function produce(center, pt, L, rad) {
    if (!pt || !L) return null;
    const rot = rotate(center, pt, rad);
    return lineIntersection(center, rot, L.p, L.q);
  }

  /** One full cycle A' -> C' -> B' -> A'' (without snapping). */
  function stepOnce(V, lines, rad, Ap) {
    const [A, B, C] = V;
    const [La, Lb, Lc] = lines;
    const Cp = produce(B, Ap, Lc, rad);
    const Bp = produce(A, Cp, Lb, rad);
    const Aq = produce(C, Bp, La, rad);
    return { Cp, Bp, Aq };
  }

  /**
   * Find the exact fixed points of f: L_A -> L_A by fitting its Mobius
   * transformation t -> (a*t + b) / (c*t + d) from three sample points.
   * Returns an array of 0, 1, or 2 parameter values t on L_A.
   */
  function solveFixedPoints(V, mode, deg) {
    const lines = createLines(V, mode);
    if (!lines) return [];
    const La = lines[0];
    const rad = (deg * Math.PI) / 180;
    const evalT = (t) => {
      const res = stepOnce(V, lines, rad, pointOnLine(La, t));
      return res.Aq ? projectParam(La, res.Aq) : null;
    };
    // Pick 3 finite sample points whose images are also finite.
    const candidates = [0, 1, 2, -1, 0.5, 1.5, -0.5, 3, -2];
    const samples = [];
    for (let i = 0; i < candidates.length && samples.length < 3; i++) {
      const t = candidates[i];
      const y = evalT(t);
      if (y !== null && Number.isFinite(y) && Math.abs(y) < 1e9) {
        samples.push([t, y]);
      }
    }
    if (samples.length < 3) return [];
    const [[t0, y0], [t1, y1], [t2, y2]] = samples;

    // Solve y_i * (c * t_i + d) = a * t_i + b for [a, b, c, d] up to scale.
    // Using cross-ratio: (y - y0)/(y - y1) * (y2 - y1)/(y2 - y0) = (t - t0)/(t - t1) * (t2 - t1)/(t2 - t0)
    // Equivalent linear system fixing d = 1 (or c = 1 if degenerate):
    const solveFor = (fixD) => {
      // If fixD: unknowns [a, b, c], eq: t*a + 1*b - (y*t)*c = y
      // If !fixD (fix c = 1): unknowns [a, b, d], eq: t*a + 1*b - y*d = y*t
      const M = samples.map(([t, y]) =>
        fixD ? [t, 1, -y * t, y] : [t, 1, -y, y * t]);
      // 3x3 Gaussian elimination with partial pivoting
      for (let col = 0; col < 3; col++) {
        let piv = col;
        for (let r = col + 1; r < 3; r++) {
          if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
        }
        if (Math.abs(M[piv][col]) < 1e-12) return null;
        if (piv !== col) { const tmp = M[col]; M[col] = M[piv]; M[piv] = tmp; }
        for (let r = col + 1; r < 3; r++) {
          const factor = M[r][col] / M[col][col];
          for (let k = col; k < 4; k++) M[r][k] -= factor * M[col][k];
        }
      }
      const x = [0, 0, 0];
      for (let r = 2; r >= 0; r--) {
        let s = M[r][3];
        for (let k = r + 1; k < 3; k++) s -= M[r][k] * x[k];
        x[r] = s / M[r][r];
      }
      return fixD ? { a: x[0], b: x[1], c: x[2], d: 1 } : { a: x[0], b: x[1], c: 1, d: x[2] };
    };

    const mob = solveFor(true) || solveFor(false);
    if (!mob) return [];
    // Fixed points: c*t^2 + (d - a)*t - b = 0
    const A2 = mob.c;
    const B1 = mob.d - mob.a;
    const C0 = -mob.b;
    if (Math.abs(A2) < 1e-12) {
      if (Math.abs(B1) < 1e-12) return [];
      return [-C0 / B1];
    }
    const disc = B1 * B1 - 4 * A2 * C0;
    if (disc < -1e-9) return [];
    if (Math.abs(disc) <= 1e-9) return [-B1 / (2 * A2)];
    const sq = Math.sqrt(disc);
    return [(-B1 - sq) / (2 * A2), (-B1 + sq) / (2 * A2)].sort((u, v) => u - v);
  }

  /** Initial state matching ThreeOrthogonalCirclesCanvas.init() at 400x300. */
  function start() {
    return {
      V: [
        { x: Math.floor(WIDTH / 3), y: Math.floor(HEIGHT / 4) },
        { x: Math.floor((WIDTH * 2) / 3), y: Math.floor(HEIGHT / 3) },
        { x: Math.floor((WIDTH * 9) / 20), y: Math.floor((HEIGHT * 11) / 15) },
      ],
      mode: "perp",
      angleDeg: DEFAULT_ANGLE,
      coefA: DEFAULT_COEF_A,
      showNames: false,
      showExtra: false,
      showOutline: false,
    };
  }

  function withVertex(state, name, pt) {
    const idx = "ABC".indexOf(name);
    if (idx < 0) return state;
    const V = state.V.map((p) => ({ x: p.x, y: p.y }));
    V[idx] = {
      x: clamp(pt.x, MARGIN, WIDTH - MARGIN),
      y: clamp(pt.y, MARGIN, HEIGHT - MARGIN),
    };
    return Object.assign({}, state, { V });
  }

  function withAp(state, pt) {
    const lines = createLines(state.V, state.mode);
    if (!lines) return state;
    const La = lines[0];
    const clamped = {
      x: clamp(pt.x, MARGIN, WIDTH - MARGIN),
      y: clamp(pt.y, MARGIN, HEIGHT - MARGIN),
    };
    let coefA = projectParam(La, clamped);
    // Keep the projected point inside the board margins when possible.
    const proj = pointOnLine(La, coefA);
    if (proj.x < MARGIN || proj.x > WIDTH - MARGIN || proj.y < MARGIN || proj.y > HEIGHT - MARGIN) {
      // Intersect La with the inner box [MARGIN, WIDTH-MARGIN] x [MARGIN, HEIGHT-MARGIN]
      const dx = La.p.x - La.q.x;
      const dy = La.p.y - La.q.y;
      let lo = -Infinity;
      let hi = Infinity;
      const slab = (startVal, delta, minV, maxV) => {
        if (Math.abs(delta) < EPS) return startVal >= minV && startVal <= maxV;
        let a = (minV - startVal) / delta;
        let b = (maxV - startVal) / delta;
        if (a > b) { const tmp = a; a = b; b = tmp; }
        lo = Math.max(lo, a);
        hi = Math.min(hi, b);
        return true;
      };
      if (slab(La.q.x, dx, MARGIN, WIDTH - MARGIN) && slab(La.q.y, dy, MARGIN, HEIGHT - MARGIN) && lo <= hi) {
        coefA = clamp(coefA, lo, hi);
      }
    }
    const next = Object.assign({}, state, { coefA });
    const g = compute(next);
    if (g.valid && g.snapped) {
      return Object.assign({}, next, { coefA: g.coefA });
    }
    return next;
  }

  function withMode(state, mode) {
    if (!MODES.includes(mode)) return state;
    let coefA = state.coefA;
    // Matches CreateLines() case PERP_BISECTORS: if (CoefA > 1.05) CoefA = 1.05;
    if (mode === "perp" && coefA > DEFAULT_COEF_A) {
      coefA = DEFAULT_COEF_A;
    }
    return Object.assign({}, state, { mode, coefA });
  }

  function withAngle(state, deg) {
    const angle = clamp(Math.round(Number(deg)), MIN_ANGLE, MAX_ANGLE);
    if (!Number.isFinite(angle)) return state;
    return Object.assign({}, state, { angleDeg: angle });
  }

  function withFlag(state, flag, value) {
    if (flag !== "showNames" && flag !== "showExtra" && flag !== "showOutline") return state;
    return Object.assign({}, state, { [flag]: Boolean(value) });
  }

  /**
   * Compute all derived points, lines, circles, and flags from `state`.
   * Mirrors ThreeOrthogonalCirclesCanvas.Compute() and CheckFinished().
   */
  function compute(state) {
    const lines = createLines(state.V, state.mode);
    if (!lines) {
      return { valid: false, lines: null, finished: false, extraEnabled: false };
    }

    const [A, B, C] = state.V;
    const [La] = lines;
    const rad = (state.angleDeg * Math.PI) / 180;

    let coefA = state.coefA;
    let Ap = pointOnLine(La, coefA);
    let pass1 = stepOnce(state.V, lines, rad, Ap);
    let snapped = false;

    // Exact snap rule from ThreeOrthogonalCirclesCanvas.Compute():
    // if Dist(Ap, Aq) < 3.0, replace Ap by Midpoint(Ap, Aq) and recompute.
    if (pass1.Aq && distance(Ap, pass1.Aq) < SNAP_DIST) {
      Ap = midpoint(Ap, pass1.Aq);
      coefA = projectParam(La, Ap);
      pass1 = stepOnce(state.V, lines, rad, Ap);
      snapped = true;
    }

    const { Cp, Bp, Aq } = pass1;
    const pass2 = Aq ? stepOnce(state.V, lines, rad, Aq) : { Cp: null, Bp: null, Aq: null };
    const Cq = pass2.Cp;
    const Bq = pass2.Bp;
    const AA = pass2.Aq;

    const gap = Aq ? distance(Ap, Aq) : null;
    const involutionErr = AA ? distance(Ap, AA) : null;
    const finished = Boolean(gap !== null && gap < FINISH_DIST);
    const extraEnabled = state.mode === "perp" && finished;

    let perspector = null;
    if (Bp && Cp) {
      perspector = lineIntersection(A, Ap, B, Bp);
    }

    let circles = null;
    if (state.mode === "perp" && finished && Bp && Cp) {
      circles = [
        { center: Ap, radius: distance(Ap, B) },
        { center: Bp, radius: distance(Bp, C) },
        { center: Cp, radius: distance(Cp, A) },
      ];
    }

    return {
      valid: true,
      lines,
      coefA,
      snapped,
      Ap,
      Bp,
      Cp,
      Aq,
      Bq,
      Cq,
      AA,
      gap,
      involutionErr,
      finished,
      extraEnabled,
      perspector,
      circles,
      showAqLabel: Boolean(Aq && distance(Ap, Aq) > LABEL_SEPARATION),
      showBqLabel: Boolean(Bp && Bq && distance(Bp, Bq) > LABEL_SEPARATION),
      showCqLabel: Boolean(Cp && Cq && distance(Cp, Cq) > LABEL_SEPARATION),
    };
  }

  return {
    WIDTH,
    HEIGHT,
    MARGIN,
    MIN_ANGLE,
    MAX_ANGLE,
    DEFAULT_ANGLE,
    DEFAULT_COEF_A,
    SNAP_DIST,
    FINISH_DIST,
    LABEL_SEPARATION,
    MODES,
    MODE_LABELS,
    distance,
    midpoint,
    foot,
    lineIntersection,
    rotate,
    angleDeg,
    angleBisectorFoot,
    reflectPointInLine,
    createLines,
    pointOnLine,
    projectParam,
    produce,
    stepOnce,
    solveFixedPoints,
    start,
    withVertex,
    withAp,
    withMode,
    withAngle,
    withFlag,
    compute,
  };
})();
