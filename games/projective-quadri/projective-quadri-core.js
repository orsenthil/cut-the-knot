"use strict";

/*
 * Projective Quadri — the construction in Alexander Bogomolny's Java applet
 * ProjectiveQuadri (cut-the-knot.org/Curriculum/Geometry/ProjectiveQuadri.shtml;
 * the live page still embeds it twice, once with ShowNames=0 and once with 1).
 *
 * A, B, C, D are the corners of a quadrilateral. K, L, M, N ride on AB, BC,
 * CD and DA: DoubLine.CreateMidPoint(t) in the applet uses t*A + (1-t)*B, so
 * its "0.3" is nearer the second endpoint. Diagonals AC and BD meet at P;
 * PK, PL, PM, PN meet the opposite sides at K', L', M', N'. The crossings
 * E = KM ∩ LN and E' = K'M' ∩ L'N' must lie on one line with P (the applet
 * calls these two crossings I and O). A projective send of XY (X = AB ∩ CD,
 * Y = BC ∩ AD) to infinity turns the quadrilateral into a parallelogram,
 * where the claim is central symmetry about P.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data so the page and the tutor can share them. The
 * formulas follow the bytecode of GeoSDoub.Intersect, DoubLine.CreateMidPoint,
 * DoubLine.UpdateMidPoint and ProjectiveQuadriCanvas.DrawConfiguration,
 * including the |determinant| < 1 parallel cut-off and the segment clamp on
 * a rider's parameter.
 */

const ProjectiveQuadriCore = (() => {
  // The two applets on the page are 500 by 450; the four corners are placed
  // at (9w/10, 2h/3), (5w/7, h/6), (w/7, h/3) and (3w/7, 5h/6) with Java's
  // integer division. The initial rider parameters are 0.3, 0.3, 0.5, 0.7.
  const WIDTH = 500;
  const HEIGHT = 450;
  const PARALLEL_EPS = 1;         // GeoSDoub.Intersect: |det| < 1 gives NaN
  const EDGE = 1e-6;              // keep the strict PointIsEligible edges strict
  const CORNERS = ["A", "B", "C", "D"];
  const RIDERS = ["K", "L", "M", "N"];
  const HANDLES = [...CORNERS, ...RIDERS];
  const T = { K: 0.3, L: 0.3, M: 0.5, N: 0.7 };
  // DoubLine m_1, m_2 for each rider: K on AB, L on BC, M on CD, N on DA.
  const SIDES = {
    K: { first: "A", second: "B", opposite: ["C", "D"] },
    L: { first: "B", second: "C", opposite: ["D", "A"] },
    M: { first: "C", second: "D", opposite: ["A", "B"] },
    N: { first: "D", second: "A", opposite: ["B", "C"] },
  };
  const NAMES = ["A", "B", "C", "D", "K", "L", "M", "N", "K'", "L'", "M'", "N'", "P", "E'", "E"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const reflect = (p, centre) => ({ x: 2 * centre.x - p.x, y: 2 * centre.y - p.y });

  /** Keep a dragged point inside the eligible rectangle (PointIsEligible). */
  function clampPoint(p, w = WIDTH, h = HEIGHT) {
    if (!finite(p)) return null;
    return {
      x: Math.min(w - EDGE, Math.max(2 + EDGE, p.x)),
      y: Math.min(h - 2 - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return { x: NaN, y: NaN };
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same crossing without the pixel-scale cut-off, for the logic test. */
  function intersectExact(a, b, c, d) {
    if (![a, b, c, d].every(finite)) return null;
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** DoubLine.CreateMidPoint(t): t*p + (1-t)*q. */
  function along(p, q, t) {
    return { x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y };
  }

  /** DoubLine.UpdateMidPoint(p): the parameter on the line, unclamped. */
  function projectParameter(p, first, second) {
    const d = sub(first, second);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    return dot(sub(p, second), d) / len2;
  }

  /** m_PointInSegment is true in the applet, so a dragged rider clamps to [0,1]. */
  function riderParameter(p, name, state) {
    const side = SIDES[name];
    if (!side || !finite(p) || !state) return null;
    const t = projectParameter(p, state[side.first], state[side.second]);
    return t === null ? null : Math.max(0, Math.min(1, t));
  }

  /** The snapped board position of a rider, for a pointer or an arrow key. */
  function riderPoint(p, name, state) {
    const t = riderParameter(p, name, state);
    if (t === null) return null;
    return along(state[SIDES[name].first], state[SIDES[name].second], t);
  }

  /** Keep the four side points in step with the stored parameters. */
  function riders(s) {
    return {
      K: along(s.A, s.B, s.tK),
      L: along(s.B, s.C, s.tL),
      M: along(s.C, s.D, s.tM),
      N: along(s.D, s.A, s.tN),
    };
  }

  const withRiders = (s) => ({ ...s, ...riders(s) });

  /** The four corners as Java integer arithmetic placed them in init(). */
  function startCorners(w = WIDTH, h = HEIGHT) {
    return {
      A: { x: Math.floor((w * 9) / 10), y: Math.floor((h * 2) / 3) },
      B: { x: Math.floor((w * 5) / 7), y: Math.floor(h / 6) },
      C: { x: Math.floor(w / 7), y: Math.floor(h / 3) },
      D: { x: Math.floor((w * 3) / 7), y: Math.floor((h * 5) / 6) },
    };
  }

  /**
   * A fresh picture: the applet's four corners and its four t values.
   * Options to place the corners or change a t are only used by the logic
   * test and by a saved tutor position; the page's Reset calls this with
   * just a size and a checkbox setting.
   */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const s = {
      width, height,
      ...startCorners(width, height),
      tK: T.K, tL: T.L, tM: T.M, tN: T.N,
      // The explanation's applet passes ShowNames=1; the teaser passes 0.
      names: o.names === undefined ? true : !!o.names,
      moves: 0,
      explored: false,
    };
    for (const name of CORNERS) {
      if (finite(o[name])) s[name] = { x: o[name].x, y: o[name].y };
    }
    for (const name of RIDERS) {
      const key = "t" + name;
      if (Number.isFinite(o[key])) s[key] = Math.max(0, Math.min(1, o[key]));
    }
    return withRiders(s);
  }

  /**
   * The whole figure at one position, in board units. `E` is the applet's I
   * and `Ep` its O; Kp, Lp, Mp, Np are the four prime points on the opposite
   * sides. The last line is the blue line through E, P and E'.
   */
  function compute(s) {
    const r = riders(s);
    const A = s.A, B = s.B, C = s.C, D = s.D;
    const K = r.K, L = r.L, M = r.M, N = r.N;
    const P = intersect(A, C, B, D);
    const E = intersect(K, M, L, N);
    const Kp = intersect(P, K, C, D);
    const Lp = intersect(P, L, D, A);
    const Mp = intersect(P, M, A, B);
    const Np = intersect(P, N, B, C);
    const Ep = intersect(Kp, Mp, Lp, Np);
    const sides = [
      { name: "AB", a: A, b: B }, { name: "BC", a: B, b: C },
      { name: "CD", a: C, b: D }, { name: "DA", a: D, b: A },
    ];
    const diagonals = [{ name: "AC", a: A, b: C }, { name: "BD", a: B, b: D }];
    const cevians = [
      { name: "KK'", a: K, b: Kp }, { name: "LL'", a: L, b: Lp },
      { name: "MM'", a: M, b: Mp }, { name: "NN'", a: N, b: Np },
    ];
    const crossChords = [{ a: K, b: M }, { a: L, b: N }];
    const primedChords = [{ a: Kp, b: Mp }, { a: Lp, b: Np }];
    const nan = {
      P: !finite(P), E: !finite(E), Kp: !finite(Kp), Lp: !finite(Lp),
      Mp: !finite(Mp), Np: !finite(Np), Ep: !finite(Ep),
    };
    return {
      A, B, C, D, K, L, M, N,
      P, E, Ep, Kp, Lp, Mp, Np,
      sides, diagonals, cevians, crossChords, primedChords,
      lineEEp: { a: E, b: Ep, nan: nan.E || nan.Ep },
      nan, NAMES,
    };
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /** Two lines are well conditioned when their crossing is not near infinity. */
  function wellConditioned(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const rl = Math.hypot(r.x, r.y), sl = Math.hypot(s.x, s.y);
    if (rl < 1e-6 || sl < 1e-6) return false;
    return Math.abs(cross(r, s)) > 1e-6 * rl * sl;
  }

  /**
   * Independent (non-applet) measurements of the page's claim: the exact
   * crossings and how far E sits from the line through P and E'. `valid`
   * reports whether all six intersections are finite and well conditioned.
   */
  function residuals(s) {
    const r = riders(s);
    const P = intersectExact(s.A, s.C, s.B, s.D);
    const E = intersectExact(r.K, r.M, r.L, r.N);
    const Kp = intersectExact(P || s.A, r.K, s.C, s.D);
    const Lp = intersectExact(P || s.A, r.L, s.D, s.A);
    const Mp = intersectExact(P || s.A, r.M, s.A, s.B);
    const Np = intersectExact(P || s.A, r.N, s.B, s.C);
    const Ep = Kp && Mp && Lp && Np ? intersectExact(Kp, Mp, Lp, Np) : null;
    const scale = Math.max(1, ...CORNERS.map((n) => Math.max(Math.abs(s[n].x), Math.abs(s[n].y))));
    const good = !!P && !!E && !!Ep && [Kp, Lp, Mp, Np].every(finite) &&
      wellConditioned(s.A, s.C, s.B, s.D) &&
      wellConditioned(r.K, r.M, r.L, r.N) &&
      wellConditioned(Kp || s.A, Mp || s.B, Lp || s.C, Np || s.D) &&
      dist(P, Ep) > 1e-6 * scale;   // P and E' must define a line to measure
    return {
      P, E, Ep, Kp, Lp, Mp, Np,
      collinearity: good ? distanceToLine(E, P, Ep) / scale : Infinity,
      symmetry: good ? dist(Ep, reflect(E, P)) / scale : Infinity,
      scale, valid: good,
    };
  }

  /** The moves a player can make: eight handles, one option and a reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "option", name: "names", value: !state.names },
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
      next = { ...state };
      if (CORNERS.includes(m.name)) {
        // UpdateMidPointsFromEndPoints: riders keep their t as a corner moves.
        next[m.name] = p;
      } else {
        // UpdateMidPoints: a rider finds its t again and snaps to its side.
        const t = riderParameter(p, m.name, next);
        if (t === null) return null;
        next["t" + m.name] = t;
      }
      next = withRiders(next);
    } else if (m.type === "option") {
      if (m.name !== "names" || typeof m.value !== "boolean") return null;
      next = { ...state, names: m.value };
    } else if (m.type === "reset") {
      // There is no reset in the applet; this one restores the starting
      // corners and parameters but keeps the Show names checkbox.
      next = { ...start({ width: state.width, height: state.height }), names: state.names };
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration has nothing to win: it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, PARALLEL_EPS, EDGE, CORNERS, RIDERS, HANDLES, T, SIDES, NAMES,
    add, sub, mul, dot, cross, dist, finite, reflect,
    clampPoint, intersect, intersectExact, along, projectParameter,
    riderParameter, riderPoint, riders, withRiders, startCorners, start,
    compute, distanceToLine, wellConditioned, residuals,
    legalMoves, move, result,
  };
})();
