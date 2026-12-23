"use strict";

/*
 * TwoToThree — the illustration behind "Segment Trisection Induced by
 * Parallels to Medians".
 *
 * In triangle ABC, K is the midpoint of BC and L is the midpoint of AB, so
 * AK and CL are two medians. P is a point on AC. The line through P parallel
 * to AK meets BC at E, and the line through P parallel to CL meets AB at F.
 * The claim is that the medians cut EF into three equal parts: if M = EF
 * intersect AK and N = EF intersect CL, then F-M-N-E are equally spaced.
 *
 * The one idea the code relies on: everything here is affine. Midpoints,
 * parallels, intersections and ratios on a line are preserved by affine maps,
 * so the construction can be checked in the basis AB, AC, where the points
 * have simple coordinates (the logic test does exactly that, independently
 * of the line-intersection code below). The proof on the page uses the
 * centroid O = AK intersect CL, with AO:KO = CO:LO = 2:1, and similar
 * triangles.
 *
 * Behaviour copied from the applet: A, B and C are draggable corners; P is
 * restricted to the line AC and keeps the same fraction along AC while A or
 * C moves (its stored fraction is Coef, the weight on A in
 * P = Coef*A + (1-Coef)*C, initially 0.4); E, F, M, N and the centroid O are
 * recomputed on every move; the viewpoint options are "names", "statement"
 * (the three equal pieces of EF) and "hint" (the full medians with O, Q, R,
 * where Q = AK intersect PF and R = CL intersect PE, plus the usual
 * midpoint halves A-L-B and C-K-B).
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, TwoToThreeCore, so the page loads it with
 * a plain <script> and porting/check-two-to-three.mjs loads it in Node.
 * All functions take plain data and return new objects; inputs are not
 * changed. The position is plain data, ready for Track.state.
 */
const TwoToThreeCore = (() => {
  const EPS = 1e-12;
  const DEFAULT_COEF = 0.4; // P = Coef*A + (1-Coef)*C

  const copy = (p) => ({ x: p.x, y: p.y });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const dotVec = (u, v) => u.x * v.x + u.y * v.y;
  const ratio = (u, v) => (Number.isFinite(u) && Number.isFinite(v) && Math.abs(v) > EPS ? u / v : null);

  /** Intersection of lines ab and cd, or null when they are (near-)parallel. */
  function intersect(a, b, c, d) {
    const ux = b.x - a.x, uy = b.y - a.y;
    const vx = d.x - c.x, vy = d.y - c.y;
    const denom = ux * vy - uy * vx;
    const scale = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (!Number.isFinite(denom) || scale <= EPS || Math.abs(denom) <= 1e-9 * scale) return null;
    const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / denom;
    const p = { x: a.x + ux * t, y: a.y + uy * t };
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
  }

  /** The point through p parallel to the direction from a to b, far along. */
  function parallelPoint(p, a, b) {
    return { x: p.x + (b.x - a.x), y: p.y + (b.y - a.y) };
  }

  /** The point on the segment xy nearest to p. */
  function projectOnSegment(p, x, y) {
    const dx = y.x - x.x, dy = y.y - x.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return copy(x);
    const t = Math.max(0, Math.min(1, ((p.x - x.x) * dx + (p.y - x.y) * dy) / len2));
    return { x: x.x + dx * t, y: x.y + dy * t };
  }

  /** P on the line AC with the applet's weighting: coef*A + (1-coef)*C. */
  function pointOnAC(A, C, coef) {
    return { x: coef * A.x + (1 - coef) * C.x, y: coef * A.y + (1 - coef) * C.y };
  }

  /**
   * The applet's UpdateCoef: the projection of P onto AC, expressed as the
   * weight on A, ((P-C).(A-C)) / |A-C|^2. Unclamped: a coef outside [0, 1]
   * puts P on the extension of AC beyond the segment.
   */
  function coefOfP(A, C, P, fallback) {
    const dx = A.x - C.x, dy = A.y - C.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return fallback === undefined ? DEFAULT_COEF : fallback;
    return ((P.x - C.x) * dx + (P.y - C.y) * dy) / len2;
  }

  function cloneState(s) {
    return {
      A: copy(s.A), B: copy(s.B), C: copy(s.C), P: copy(s.P),
      coef: s.coef,
      showNames: Boolean(s.showNames),
      showStatement: Boolean(s.showStatement),
      showHint: Boolean(s.showHint),
    };
  }

  /** The starting triangle and P at Coef = 0.4 along A-C. */
  function start(options) {
    const o = options || {};
    const pts = o.points || o;
    const A = pts.A ? copy(pts.A) : { x: 70, y: 240 };
    const B = pts.B ? copy(pts.B) : { x: 185, y: 55 };
    const C = pts.C ? copy(pts.C) : { x: 335, y: 240 };
    const coef = o.coef !== undefined ? o.coef : DEFAULT_COEF;
    return {
      A, B, C,
      P: pointOnAC(A, C, coef),
      coef,
      showNames: o.showNames !== undefined ? Boolean(o.showNames) : true,
      showStatement: Boolean(o.showStatement),
      showHint: Boolean(o.showHint),
    };
  }

  /** True when A, B, C do not make a genuine triangle. */
  function isDegenerate(s) {
    const ab = distance(s.A, s.B), bc = distance(s.B, s.C), ca = distance(s.C, s.A);
    if (Math.min(ab, bc, ca) <= EPS) return true;
    return Math.abs(cross(s.A, s.B, s.C)) <= 1e-9 * ab * ca;
  }

  /**
   * Every derived point, in the applet's Compute order:
   * L = midpoint(A,B), K = midpoint(B,C);
   * E = (line through P parallel to AK) intersect BC;
   * F = (line through P parallel to CL) intersect BA;
   * O = AK intersect CL (the centroid);
   * M = EF intersect AK, N = EF intersect CL;
   * Q = AK intersect PF, R = CL intersect PE.
   * Points come back null when the defining lines are parallel/coincident
   * or the coordinates are not finite (the applet kept the old point in
   * that case; nothing sensible can be drawn from a missing intersection).
   */
  function compute(s) {
    const { A, B, C, P } = s;
    const L = midpoint(A, B);
    const K = midpoint(B, C);
    const E = intersect(B, C, P, parallelPoint(P, A, K));
    const F = intersect(B, A, P, parallelPoint(P, C, L));
    const O = intersect(A, K, C, L);
    const M = (F && E) ? intersect(F, E, A, K) : null;
    const N = (F && E) ? intersect(F, E, C, L) : null;
    const Q = F ? intersect(A, K, F, P) : null;
    const R = E ? intersect(C, L, E, P) : null;
    return { L, K, E, F, O, M, N, Q, R, degenerate: isDegenerate(s) };
  }

  /** Parameter of p along the line from x to y: 0 at x, 1 at y. */
  function paramAlong(p, x, y) {
    if (!p) return null;
    const dx = y.x - x.x, dy = y.y - x.y;
    const len2 = dx * dx + dy * dy;
    if (len2 <= EPS) return null;
    return ((p.x - x.x) * dx + (p.y - x.y) * dy) / len2;
  }

  function between(p, x, y) {
    const t = paramAlong(p, x, y);
    return t !== null && t >= -1e-7 && t <= 1 + 1e-7;
  }

  function onLine(p, x, y) {
    if (!p) return false;
    const len = distance(x, y);
    if (len <= EPS) return false;
    return Math.abs(cross(x, y, p)) / len <= 1e-7 * Math.max(1, len);
  }

  /** Everything the page needs to draw and describe the current diagram. */
  function measurements(s) {
    const c = compute(s);
    const dist = (p, q) => (p && q ? distance(p, q) : null);
    const ef = dist(c.F, c.E);
    const seg = (p, q) => {
      const d = dist(p, q);
      return d === null || !ef || ef <= EPS ? null : d / ef;
    };
    return {
      A: s.A, B: s.B, C: s.C, P: s.P,
      coef: s.coef,
      t: 1 - s.coef, // fraction from A to C along AC
      L: c.L, K: c.K, E: c.E, F: c.F, O: c.O, M: c.M, N: c.N, Q: c.Q, R: c.R,
      degenerate: c.degenerate,
      lengths: {
        EF: ef,
        FM: dist(c.F, c.M), MN: dist(c.M, c.N), NE: dist(c.N, c.E),
        AO: dist(s.A, c.O), KO: dist(c.K, c.O),
        CO: dist(s.C, c.O), LO: dist(c.L, c.O),
        ER: dist(c.E, c.R), CR: dist(s.C, c.R), PR: dist(s.P, c.R),
        FN: dist(c.F, c.N),
      },
      ratios: {
        AO_KO: ratio(dist(s.A, c.O), dist(c.K, c.O)),
        CO_LO: ratio(dist(s.C, c.O), dist(c.L, c.O)),
        ER_KO: ratio(dist(c.E, c.R), dist(c.K, c.O)),
        CR_CO: ratio(dist(s.C, c.R), dist(s.C, c.O)),
        PR_AO: ratio(dist(s.P, c.R), dist(s.A, c.O)),
        PR_ER: ratio(dist(s.P, c.R), dist(c.E, c.R)),
        FN_NE: ratio(dist(c.F, c.N), dist(c.N, c.E)),
        FM_EF: seg(c.F, c.M),
        MN_EF: seg(c.M, c.N),
        NE_EF: seg(c.N, c.E),
      },
      params: {
        R_on_CL: paramAlong(c.R, s.C, c.L),
        M_on_EF: paramAlong(c.M, c.F, c.E),
        N_on_EF: paramAlong(c.N, c.F, c.E),
        E_on_BC: paramAlong(c.E, s.B, s.C),
        F_on_BA: paramAlong(c.F, s.B, s.A),
        P_on_AC: paramAlong(s.P, s.A, s.C),
      },
      onSegments: {
        P: onLine(s.P, s.A, s.C) && between(s.P, s.A, s.C),
        E: onLine(c.E, s.B, s.C) && between(c.E, s.B, s.C),
        F: onLine(c.F, s.B, s.A) && between(c.F, s.B, s.A),
        M: Boolean(c.M) && between(c.M, c.F, c.E),
        N: Boolean(c.N) && between(c.N, c.F, c.E),
      },
    };
  }

  const close = (a, b, tol) => a !== null && b !== null && Math.abs(a - b) <= tol;

  /** Each claim of the statement, checked numerically at this position. */
  function claims(s) {
    const m = measurements(s);
    if (m.degenerate) {
      return {
        mediansDefined: false, centroid2to1: false, similarRatios: false,
        prEr2to1: false, fnNe2to1: false, trisection: false,
        pointsOnSides: false, dividersBetween: false,
      };
    }
    const tol = 1e-7;
    const r = m.ratios;
    const ef = m.lengths.EF || 0;
    const lenTol = 1e-7 * Math.max(1, ef, distance(s.A, s.B), distance(s.B, s.C), distance(s.C, s.A));
    const third = ef / 3;
    const parts = [m.lengths.FM, m.lengths.MN, m.lengths.NE];
    return {
      mediansDefined: Boolean(m.O && m.E && m.F),
      centroid2to1: close(r.AO_KO, 2, tol) && close(r.CO_LO, 2, 1e-6),
      similarRatios:
        r.ER_KO !== null && close(r.ER_KO, r.CR_CO, 1e-6) && close(r.CR_CO, r.PR_AO, 1e-6),
      prEr2to1: close(r.PR_ER, 2, 1e-6),
      fnNe2to1: close(r.FN_NE, 2, 1e-6),
      trisection:
        ef > EPS && parts.every((v) => v !== null && Math.abs(v - third) <= lenTol),
      pointsOnSides: m.onSegments.P && m.onSegments.E && m.onSegments.F,
      dividersBetween: m.onSegments.M && m.onSegments.N,
    };
  }

  /**
   * A new position with one named point moved, following the applet:
   * moving A or C keeps P at the same fraction of AC (UpdatePointP);
   * moving B leaves P where it is; moving P puts it on the segment AC
   * (restricted to that line, then the fraction is recomputed, UpdateCoef).
   */
  function withPoint(s, name, p) {
    const next = cloneState(s);
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return next;
    if (name === "A" || name === "B" || name === "C") {
      next[name] = copy(p);
      if (name === "A" || name === "C") {
        next.P = pointOnAC(next.A, next.C, next.coef);
      }
      return next;
    }
    if (name === "P") {
      next.P = projectOnSegment(p, next.A, next.C);
      next.coef = coefOfP(next.A, next.C, next.P, next.coef);
      return next;
    }
    return next;
  }

  /** A new position with P slid to a given fraction of AC (coef = weight on A). */
  function withCoef(s, coef) {
    const next = cloneState(s);
    next.coef = coef;
    next.P = pointOnAC(next.A, next.C, coef);
    return next;
  }

  /** A new position with any of the three viewpoint options changed. */
  function withOptions(s, options) {
    const next = cloneState(s);
    const o = options || {};
    if (o.showNames !== undefined) next.showNames = Boolean(o.showNames);
    if (o.showStatement !== undefined) next.showStatement = Boolean(o.showStatement);
    if (o.showHint !== undefined) next.showHint = Boolean(o.showHint);
    return next;
  }

  /** The point on segment xy nearest to p (for the P handle's clamp). */
  function clampToSegment(p, x, y) {
    return projectOnSegment(p, x, y);
  }

  /** Nothing can be won or lost in an illustration. */
  function result(/* state */) {
    return null;
  }

  return {
    DEFAULT_COEF,
    start, compute, measurements, claims, isDegenerate,
    withPoint, withCoef, withOptions, clampToSegment,
    projectOnSegment, pointOnAC, coefOfP, midpoint, intersect, result,
  };
})();
