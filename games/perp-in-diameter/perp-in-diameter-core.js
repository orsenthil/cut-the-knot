"use strict";

/*
 * Perp Indiameter — the geometry behind Alexander Bogomolny's Java applet
 * PerpIndiameter (cut-the-knot.org/Curriculum/Geometry/PerpIndiameter.shtml;
 * the live page still embeds the applet twice, at 500x450).
 *
 * A circle is inscribed in triangle ABC. MN is the diameter perpendicular to
 * AC, so N is the incircle's point of tangency with AC and M is its antipode.
 * L = BM ∩ AC. The page asks us to prove AN = CL. Its solution uses the
 * B-excircle: the tangent at M parallel to AC cuts AB and BC at E and F,
 * making EBF homothetic to ABC from B; M goes to L, and L and N become the
 * excircle's and incircle's tangency points on AC. Equal tangents then give
 * AN = CL and, more exactly, AN = CL = p-a and AL = CN = p-c.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data. Compute() follows the applet's Compute(),
 * GetIncircle/GetExcircle and GeoSDoub's angle-bisector construction, its
 * Rotate, NearestPoint (including the 0.1 short circuit) and its Intersect
 * (including the pixel-scale |determinant| < 1 parallel test) line by line.
 * The barycentric construction in exact() is independent and is what the
 * logic test uses to check the page's claims without those cut-offs.
 */

const PerpInDiameterCore = (() => {
  // The applet's getParameterInfo suggests 400x300; the live page embeds it
  // twice as WIDTH=500 HEIGHT=450, and init() uses the canvas it is given:
  // A = (w/2, 7h/8), B = (w/8, 7h/8), C = (w/7, h/2), integer division.
  const WIDTH = 500;
  const HEIGHT = 450;
  const START = {
    A: { x: WIDTH / 2, y: (7 * HEIGHT) / 8 },
    B: { x: WIDTH / 8, y: (7 * HEIGHT) / 8 },
    C: { x: Math.floor(WIDTH / 7), y: Math.floor(HEIGHT / 2) },
  };
  const PARALLEL_EPS = 1;   // GeoSDoub.Intersect
  const NEAR_EPS = 0.1;     // GeoSDoub.NearestPoint: SqDist < 0.1 returns p
  const EDGE = 1e-6;
  const HANDLES = ["A", "B", "C"];
  // The panel adds "Show", then checkboxes names, premises, statement, hint.
  const OPTIONS = ["names", "premises", "statement", "hint"];
  const POINTS = ["A", "B", "C", "L", "M", "N", "E", "F", "X", "Y", "Z", "W"];

  const PI = Math.PI;
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => {
    const d = sub(p, q);
    return dot(d, d);
  };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const nanPoint = () => ({ x: NaN, y: NaN });

  /** Keep a handle in view; the Java canvas itself allowed off-canvas drags. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - 5 - EDGE, Math.max(5 + EDGE, p.x)),
      y: Math.min(HEIGHT - 5 - EDGE, Math.max(5 + EDGE, p.y)),
    };
  }

  /** GeoSDoub.FindOrientation: sign of the cross product (A,B,C). */
  function orientation(a, b, c) {
    return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle: the angle at p, from the law of cosines. */
  function angleAt(p, q, r) {
    const c = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / 2;
    const d = c / (dist(p, q) * dist(p, r));
    return Math.acos(Math.max(-1, Math.min(1, d)));
  }

  /** GeoSDoub.Rotate(pivot, point, angle, orientation). */
  function rotate(pivot, point, angle, orient) {
    const co = Math.cos(angle), si = Math.sin(angle);
    const v = sub(point, pivot);
    return {
      x: pivot.x + co * v.x - orient * si * v.y,
      y: pivot.y + orient * si * v.x + co * v.y,
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), with its |det| < 1 parallel test. */
  function intersect(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return nanPoint();
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return nanPoint();
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** The same intersection with an exact parallel test, for the claims. */
  function intersectExact(a, b, c, d) {
    if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return null;
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.NearestPoint(p, a, b): orthogonal projection onto line AB. */
  function nearestPoint(p, a, b) {
    if (!finite(p) || !finite(a) || !finite(b)) return nanPoint();
    if (sqDist(a, p) < NEAR_EPS) return { x: p.x, y: p.y };
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (!len2) return nanPoint();
    const t = dot(v, sub(p, a)) / len2;
    return add(a, mul(v, t));
  }

  /** GeoSDoub.FindIncenter(a,b,c): intersection of two internal bisectors. */
  function findIncenter(a, b, c) {
    const alpha = angleAt(a, b, c);
    const beta = angleAt(b, c, a);
    const orient = orientation(a, b, c);
    return intersect(a, rotate(a, b, alpha / 2, orient),
      b, rotate(b, c, beta / 2, orient));
  }

  /** GeoSDoub.FindExcenter(a,b,c): the excenter opposite a. */
  function findExcenter(a, b, c) {
    // The bytecode asks for the angles at b and at c, not at a.
    const alpha = angleAt(b, a, c);
    const beta = angleAt(c, a, b);
    const orient = orientation(b, a, c);
    return intersect(b, rotate(b, c, (PI - alpha) / 2, orient),
      c, rotate(c, b, (PI - beta) / 2, -orient));
  }

  /** PerpIndiameterCanvas.GetIncircle(c,a,b): centre + radius to AB. */
  function getIncircle(a, b, c) {
    // The canvas passes (C,A,B); adapt here so the arguments read A,B,C.
    const center = findIncenter(c, a, b);
    const radius = finite(center) ? dist(center, nearestPoint(center, a, b)) : NaN;
    return { center, radius };
  }

  /** PerpIndiameterCanvas.GetExcircle(b,c,a): the B-excircle, radius to AC. */
  function getExcircle(a, b, c) {
    // The canvas passes (B,C,A); adapt here so the arguments read A,B,C.
    const center = findExcenter(b, c, a);
    const radius = finite(center) ? dist(center, nearestPoint(center, c, a)) : NaN;
    return { center, radius };
  }

  /** GeoSDoub.GetParallelTo(m,a,c) = m + 100*(a-c). */
  function getParallelTo(p, a, b) {
    return { x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) };
  }

  /* ------------------------------------------------------------- positions */

  /** The opening picture and the applet's four checkbox defaults. */
  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of HANDLES) s[name] = { ...START[name] };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]) || s[name];
    }
    // ShowNames defaults to "1"; the other three checkboxes start unchecked.
    for (const key of OPTIONS) {
      s[key] = typeof o[key] === "boolean" ? o[key] : key === "names";
    }
    s.moves = 0;
    s.explored = false;
    return s;
  }

  /** The moves a player can make: three corners, four switches, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "shape", dx: 0, dy: 0 },
      ...OPTIONS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /**
   * The position after a move, or null when it is not allowed. A corner drag
   * follows CTKMoveableDoub.UpdateLocation; a drag of the whole triangle
   * follows MoveablePoly.UpdateLocation (all three vertices by the delta).
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "shape") {
      if (!Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
      next = { ...state };
      let ok = true;
      for (const name of HANDLES) {
        const p = clampPoint(add(state[name], { x: m.dx, y: m.dy }));
        if (!p) { ok = false; break; }
        next[name] = p;
      }
      if (!ok) return null;
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      // The Java panel has no reset; this page adds one as a convenience and
      // keeps the four switches the player chose, as the sibling ports do.
      next = start({
        names: state.names, premises: state.premises,
        statement: state.statement, hint: state.hint,
      });
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /* -------------------------------------------------------------- geometry */

  /** PerpIndiameterCanvas.Compute(), in the bytecode's order. */
  function compute(s) {
    const ex = getExcircle(s.A, s.B, s.C);
    const inc = getIncircle(s.A, s.B, s.C);
    const N = nearestPoint(inc.center, s.A, s.C);
    const M = finite(inc.center) && finite(N)
      ? { x: 2 * inc.center.x - N.x, y: 2 * inc.center.y - N.y }
      : nanPoint();
    const L = intersect(s.B, M, s.A, s.C);
    const parallelEnd = getParallelTo(M, s.A, s.C);
    const E = intersect(s.A, s.B, M, parallelEnd);
    const F = intersect(s.C, s.B, M, parallelEnd);
    const X = nearestPoint(inc.center, s.A, s.B);
    const Y = nearestPoint(ex.center, s.A, s.B);
    const Z = nearestPoint(inc.center, s.B, s.C);
    const W = nearestPoint(ex.center, s.B, s.C);
    return {
      inc, ex, N, M, L, parallelEnd, E, F, X, Y, Z, W,
      points: { A: s.A, B: s.B, C: s.C, L, M, N, E, F, X, Y, Z, W },
      nan: !finite(inc.center) || !finite(ex.center) || !finite(N) ||
        !finite(M) || !finite(L) || !finite(E) || !finite(F),
    };
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const v = sub(b, a), len2 = dot(v, v);
    if (!len2) return null;
    return add(a, mul(v, dot(v, sub(p, a)) / len2));
  }

  /**
   * Independent construction of the same points from side lengths:
   * I = (aA+bB+cC)/(a+b+c) and I_b = (aA-bB+cC)/(a-b+c).
   * Used only to measure the page's claims, never by the port's drawing.
   */
  function exact(s) {
    const a = dist(s.B, s.C), b = dist(s.C, s.A), c = dist(s.A, s.B);
    const sum = a + b + c, diff = a - b + c;
    if (!sum || Math.abs(diff) < 1e-10) return null;
    const I = mul(add(add(mul(s.A, a), mul(s.B, b)), mul(s.C, c)), 1 / sum);
    const Ib = mul(add(sub(mul(s.A, a), mul(s.B, b)), mul(s.C, c)), 1 / diff);
    const N = foot(I, s.A, s.C);
    if (!N) return null;
    const M = { x: 2 * I.x - N.x, y: 2 * I.y - N.y };
    const L = intersectExact(s.B, M, s.A, s.C);
    const X = foot(I, s.A, s.B), Y = foot(Ib, s.A, s.B);
    const Z = foot(I, s.B, s.C), W = foot(Ib, s.B, s.C);
    const parallelEnd = add(M, mul(sub(s.A, s.C), 100));
    const E = intersectExact(s.A, s.B, M, parallelEnd);
    const F = intersectExact(s.C, s.B, M, parallelEnd);
    if (!L || !X || !Y || !Z || !W || !E || !F) return null;
    return { a, b, c, p: sum / 2, I, Ib, N, M, L, X, Y, Z, W, E, F,
      radius: dist(I, X) };
  }

  /** |sin of the angle| between two directions: zero exactly when parallel. */
  function parallelResidual(p, q, r, s) {
    const u = sub(q, p), v = sub(s, r);
    const den = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
    return den ? Math.abs(cross(u, v)) / den : Infinity;
  }

  /** Every claim the page makes, measured in board units. */
  function residuals(s) {
    const e = exact(s);
    if (!e) return null;
    const scale = Math.max(e.a, e.b, e.c);
    const AN = dist(s.A, e.N), CN = dist(s.C, e.N);
    const AL = dist(s.A, e.L), CL = dist(s.C, e.L);
    return {
      sides: e, scale, AN, CN, AL, CL, LN: dist(e.L, e.N),
      main: AN - CL,                       // AN = CL, the page's question
      anFormula: AN - (e.p - e.a),         // AN = p - a
      cnFormula: CN - (e.p - e.c),         // CN = p - c
      alFormula: AL - (e.p - e.c),         // AL = p - c
      clFormula: CL - (e.p - e.a),         // CL = p - a
      lnFormula: dist(e.L, e.N) - Math.abs(e.a - e.c),
      tangentAY: dist(s.A, e.Y) - AL,
      tangentAX: dist(s.A, e.X) - AN,
      tangentCW: dist(s.C, e.W) - CL,
      tangentCN: dist(s.C, e.N) - dist(s.C, e.Z),
      tangentXY: dist(e.X, e.Y) - dist(e.Z, e.W),
      tangentSum: CL + CN - (AL + AN),
      efParallel: parallelResidual(e.E, e.F, s.A, s.C),
      mnPerp: Math.abs(dot(sub(e.M, e.N), sub(s.C, s.A))) /
        (dist(e.M, e.N) * dist(s.C, s.A) || 1),
      tangentAtM: Math.abs(foot(e.I, e.E, e.F)
        ? dist(e.I, foot(e.I, e.E, e.F)) - e.radius : Infinity),
    };
  }

  /** Is p inside triangle ABC (used by the page's whole-triangle drag)? */
  function insideTriangle(p, s) {
    const d1 = cross(sub(s.B, s.A), sub(p, s.A));
    const d2 = cross(sub(s.C, s.B), sub(p, s.B));
    const d3 = cross(sub(s.A, s.C), sub(p, s.C));
    return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
  }

  return {
    WIDTH, HEIGHT, START, PARALLEL_EPS, NEAR_EPS, EDGE,
    HANDLES, OPTIONS, POINTS,
    start, legalMoves, move, result, compute, exact, residuals,
    findIncenter, findExcenter, getIncircle, getExcircle, getParallelTo,
    nearestPoint, intersect, intersectExact, angleAt, orientation, rotate,
    foot, parallelResidual, insideTriangle, clampPoint,
    add, sub, mul, dot, cross, dist, sqDist, finite,
  };
})();
