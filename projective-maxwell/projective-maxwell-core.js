"use strict";

/*
 * Projective generalization of Maxwell's theorem, from Bogomolny's applet
 * ProjectiveMaxwell (page credits Michel Cabart for the projective observation).
 *
 * Two triangles ABC and MNP and a line L. A0, B0, C0 are where L cuts the
 * sides BC, CA, AB; A1, B1, C1 are where L cuts the sides NP, PM, MN. The
 * projective theorem says the cevians AA1, BB1, CC1 meet in one point and the
 * cevians MA0, NB0, PC0 meet in one point. With L the line at infinity those
 * six points become directions and this is the ordinary Maxwell theorem.
 *
 * This file is DOM-free and defines one global, ProjectiveMaxwellCore. The
 * position is plain data: six vertices, the two ends of L, six points riding
 * on L, and the six intersections plus the two concurrency points that the
 * applet recomputes on every repaint. Every move returns a fresh state.
 *
 * The arithmetic follows the applet's bytecode literally: GeoSDoub.Intersect
 * uses line coefficients a=y0-y1, b=x1-x0, c=x0*y1-y0*x1 and declares two
 * lines parallel when |det| < 1 (in board units, not a relative tolerance);
 * a point on L is projected back onto the infinite line after a drag; and
 * dragging one L point moves a whole chain of vertices, in the applet's order.
 */

const ProjectiveMaxwellCore = (() => {
  const WIDTH = 600;              // the applet tag says WIDTH=600
  const HEIGHT = 500;             // ... and HEIGHT=500
  const SIDES = ["A", "B", "C"];
  const M_SIDES = ["M", "N", "P"];
  const ON = ["A0", "B0", "C0", "A1", "B1", "C1"];
  const DERIVED = ["Ap", "Bp", "Cp", "Mp", "Np", "Pp", "ABC", "MNP"];

  const clone = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const truncDiv = (a, b) => Math.trunc(a / b); // Java int division

  /** GeoSDoub.Intersect(a,b,c,d), including the absolute one-unit test. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(p,L1,L2): orthogonal projection on the infinite line. */
  function nearestOnLine(p, l1, l2) {
    const u = sub(l2, l1), v = sub(p, l1);
    if (dot(u, u) < 0.1) return clone(p);
    const t = dot(u, v) / dot(u, u);
    return { x: l1.x + u.x * t, y: l1.y + u.y * t };
  }

  /** ProjectiveMaxwellCanvas.ComputeIntersection(p,q,r,t,target). */
  function computeIntersection(p, q, r, t) {
    return intersect(r, t, p, q);
  }

  /** The canvas's two-out-of-three concurrency test, with its 1-pixel window. */
  function triple(p1, p2, p3, p4, p5, p6) {
    const u = intersect(p3, p4, p1, p2);
    const v = intersect(p5, p6, p1, p2);
    if (!finite(u) || !finite(v) || dist(u, v) >= 1) return null;
    return { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
  }

  /** Canvas.Compute(): the six feet on the sides and the two centres. */
  function compute(s) {
    const v = s.vertices, o = s.onLine;
    const old = s.derived || {};
    const keep = (q, previous) => (finite(q) ? q : clone(previous || { x: 0, y: 0 }));
    const d = {};
    d.Cp = keep(computeIntersection(v.A, v.B, v.C, o.C1), old.Cp);
    d.Ap = keep(computeIntersection(v.B, v.C, v.A, o.A1), old.Ap);
    d.Bp = keep(computeIntersection(v.C, v.A, v.B, o.B1), old.Bp);
    d.Pp = keep(computeIntersection(v.M, v.N, v.P, o.C0), old.Pp);
    d.Mp = keep(computeIntersection(v.N, v.P, v.M, o.A0), old.Mp);
    d.Np = keep(computeIntersection(v.P, v.M, v.N, o.B0), old.Np);
    d.ABC = triple(v.A, d.Ap, v.B, d.Bp, v.C, d.Cp);
    d.MNP = triple(v.M, d.Mp, v.N, d.Np, v.P, d.Pp);
    return d;
  }

  function withDerived(s) {
    const next = { ...s, derived: compute(s) };
    return next;
  }

  /** Canvas.CreateIntersection(p,q): where a side meets line L. */
  function onLinePoint(p, q, line) {
    return intersect(p, q, line.a, line.b);
  }

  /** UpgradeT: after a whole triangle or line drag, all six crossings move. */
  function upgradeT(s) {
    const v = s.vertices, o = {}, line = s.line;
    o.A0 = onLinePoint(v.B, v.C, line);
    o.B0 = onLinePoint(v.C, v.A, line);
    o.C0 = onLinePoint(v.A, v.B, line);
    o.A1 = onLinePoint(v.N, v.P, line);
    o.B1 = onLinePoint(v.P, v.M, line);
    o.C1 = onLinePoint(v.M, v.N, line);
    return { ...s, onLine: o };
  }

  /** UpgradePointsS: dragging L recomputes the six crossings in this order. */
  function upgradeLine(s) {
    return upgradeT(s); // identical assignment order in the bytecode
  }

  /**
   * Canvas.RecomputeVertex(a,b,target,c,d): the bytecode intersects line(a,c)
   * with line(b,d) and writes the result into its third argument.
   */
  function recomputeVertex(target, a, b, c, d) {
    const q = intersect(a, c, b, d);
    return finite(q) ? q : clone(target);
  }

  /**
   * UpgradePointsV: moving one crossing on L drags a chain of vertices.
   * The order is the applet's: A0 moves B, then B0 moves C, then C0 moves A;
   * A1 moves N, then B1 moves P, then C1 moves M.
   */
  function upgradeOnLine(s, moved) {
    const v = { ...s.vertices };
    if (moved === "A0" || moved === "all") {
      v.B = recomputeVertex(v.B, s.onLine.A0, v.A, v.C, s.onLine.C0);
    }
    if (moved === "B0" || moved === "all") {
      v.C = recomputeVertex(v.C, s.onLine.B0, v.B, v.A, s.onLine.A0);
    }
    if (moved === "C0" || moved === "all") {
      v.A = recomputeVertex(v.A, s.onLine.C0, v.C, v.B, s.onLine.B0);
    }
    if (moved === "A1" || moved === "all") {
      v.N = recomputeVertex(v.N, s.onLine.A1, v.M, v.P, s.onLine.C1);
    }
    if (moved === "B1" || moved === "all") {
      v.P = recomputeVertex(v.P, s.onLine.B1, v.N, v.M, s.onLine.A1);
    }
    if (moved === "C1" || moved === "all") {
      v.M = recomputeVertex(v.M, s.onLine.C1, v.P, v.N, s.onLine.B1);
    }
    return { ...s, vertices: v };
  }

  /** Canvas.init(): the opening positions, with Java's integer divisions. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const W = Math.trunc(width), H = Math.trunc(height);
    const v = {
      A: { x: truncDiv(W, 4), y: truncDiv(3 * H, 4) },
      B: { x: truncDiv(W, 3), y: truncDiv(2 * H, 3) },
      C: { x: truncDiv(2 * W, 7), y: truncDiv(H, 2) },
      N: { x: truncDiv(W, 4) + truncDiv(W, 2), y: truncDiv(3 * H, 4) },
      P: { x: truncDiv(W, 3) + truncDiv(W, 2), y: truncDiv(2 * H, 3) },
      M: { x: truncDiv(2 * W, 7) + truncDiv(W, 2), y: truncDiv(H, 2) },
    };
    const line = { a: { x: 0, y: truncDiv(5 * H, 6) }, b: { x: W, y: truncDiv(5 * H, 6) } };
    const s = {
      width: W, height: H, showNames: o.showNames !== false,
      vertices: v, line,
      onLine: {
        A0: onLinePoint(v.B, v.C, line), B0: onLinePoint(v.C, v.A, line),
        C0: onLinePoint(v.A, v.B, line), A1: onLinePoint(v.N, v.P, line),
        B1: onLinePoint(v.P, v.M, line), C1: onLinePoint(v.M, v.N, line),
      },
      derived: { Ap: { x: 0, y: 0 }, Bp: { x: 0, y: 0 }, Cp: { x: 0, y: 0 },
        Mp: { x: 0, y: 0 }, Np: { x: 0, y: 0 }, Pp: { x: 0, y: 0 } },
    };
    return withDerived(s);
  }

  const isVertex = (name) => SIDES.includes(name) || M_SIDES.includes(name);

  /** UpgradePoints: dragging a vertex moves the crossing on its opposite side. */
  function moveVertex(state, name, q) {
    if (!isVertex(name) || !finite(q)) return state;
    const s = { ...state, vertices: { ...state.vertices, [name]: clone(q) } };
    const o = { ...s.onLine };
    if (name === "B" || name === "C") o.A0 = onLinePoint(s.vertices.B, s.vertices.C, s.line);
    if (name === "C" || name === "A") o.B0 = onLinePoint(s.vertices.C, s.vertices.A, s.line);
    if (name === "A" || name === "B") o.C0 = onLinePoint(s.vertices.A, s.vertices.B, s.line);
    if (name === "N" || name === "P") o.A1 = onLinePoint(s.vertices.N, s.vertices.P, s.line);
    if (name === "P" || name === "M") o.B1 = onLinePoint(s.vertices.P, s.vertices.M, s.line);
    if (name === "M" || name === "N") o.C1 = onLinePoint(s.vertices.M, s.vertices.N, s.line);
    return withDerived({ ...s, onLine: o });
  }

  /** Dragging a crossing on L: project it onto L, then move the vertex chain. */
  function moveOnLine(state, name, q) {
    if (!ON.includes(name) || !finite(q)) return state;
    const s = {
      ...state,
      onLine: { ...state.onLine, [name]: nearestOnLine(q, state.line.a, state.line.b) },
    };
    return withDerived(upgradeOnLine(s, name));
  }

  /** Dragging one end of L (or the whole line) moves all six crossings. */
  function moveLineEnd(state, which, q) {
    if ((which !== "a" && which !== "b") || !finite(q)) return state;
    const s = { ...state, line: { ...state.line, [which]: clone(q) } };
    return withDerived(upgradeLine(s));
  }

  function moveLine(state, delta) {
    if (!finite(delta)) return state;
    const s = {
      ...state,
      line: {
        a: { x: state.line.a.x + delta.x, y: state.line.a.y + delta.y },
        b: { x: state.line.b.x + delta.x, y: state.line.b.y + delta.y },
      },
    };
    return withDerived(upgradeLine(s));
  }

  /** Dragging a whole MoveablePoly: translate its three vertices. */
  function moveTriangle(state, which, delta) {
    if ((which !== "ABC" && which !== "MNP") || !finite(delta)) return state;
    const names = which === "ABC" ? SIDES : M_SIDES;
    const v = { ...state.vertices };
    for (const name of names) {
      v[name] = { x: v[name].x + delta.x, y: v[name].y + delta.y };
    }
    return withDerived(upgradeT({ ...state, vertices: v }));
  }

  function setShowNames(state, on) {
    return { ...state, showNames: !!on };
  }

  /**
   * A study aid (the Java applet had no such button): choose a meeting point Q,
   * put A1,B1,C1 where AQ,BQ,CQ cross L, then complete a triangle MNP whose
   * sides pass through those three points. By the theorem the other three
   * cevians then meet too, so both dots appear on the board.
   */
  function arrange(state, options) {
    const o = options || {};
    const Q = o.q || { x: state.width * 0.45, y: state.height * 0.32 };
    const M = o.m || { x: state.width * 0.58, y: state.height * 0.24 };
    const t = o.t === undefined ? 0.8 : o.t;
    const A1 = intersect(state.vertices.A, Q, state.line.a, state.line.b);
    const B1 = intersect(state.vertices.B, Q, state.line.a, state.line.b);
    const C1 = intersect(state.vertices.C, Q, state.line.a, state.line.b);
    if (![A1, B1, C1].every(finite)) return state;
    const N = { x: M.x + t * (C1.x - M.x), y: M.y + t * (C1.y - M.y) };
    const P = intersect(N, A1, M, B1);
    if (!finite(N) || !finite(P)) return state;
    let next = moveVertex(state, "M", M);
    next = moveVertex(next, "N", N);
    next = moveVertex(next, "P", P);
    next = { ...next, onLine: { ...next.onLine, A1, B1, C1 } };
    return withDerived(next);
  }

  const clampPoint = (q) => ({
    x: GeomClamp(q.x, 4, WIDTH - 4),
    y: GeomClamp(q.y, 4, HEIGHT - 4),
  });
  function GeomClamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function lineDistance(p, a, b) {
    const u = sub(b, a);
    const n = Math.hypot(u.x, u.y);
    if (!n) return Infinity;
    return Math.abs(cross(u, sub(p, a))) / n;
  }

  /** Exact concurrency residual: how far the third cevian misses the first two. */
  function concurrency(state, which) {
    const v = state.vertices, o = state.onLine;
    const pt = which === "ABC"
      ? intersect(v.A, o.A1, v.B, o.B1)
      : intersect(v.M, o.A0, v.N, o.B0);
    if (!finite(pt)) return NaN;
    const third = which === "ABC" ? [v.C, o.C1] : [v.P, o.C0];
    const scale = Math.max(1, state.width, state.height);
    return lineDistance(pt, third[0], third[1]) / scale;
  }

  /** How well each crossing sits on its side and on L, normalised. */
  function incidence(state) {
    const v = state.vertices, o = state.onLine;
    const scale = Math.max(1, state.width, state.height);
    const pairs = [
      [o.A0, v.B, v.C], [o.B0, v.C, v.A], [o.C0, v.A, v.B],
      [o.A1, v.N, v.P], [o.B1, v.P, v.M], [o.C1, v.M, v.N],
    ];
    return pairs.map(([p, a, b]) =>
      lineDistance(p, a, b) / scale + lineDistance(p, state.line.a, state.line.b) / scale);
  }

  function describe(state) {
    const inc = incidence(state);
    if (inc.some((e) => !Number.isFinite(e) || e > 1e-6)) {
      return "A crossing has run off the board. Drag a point or line to bring it back.";
    }
    const gaps = [concurrency(state, "ABC"), concurrency(state, "MNP")];
    if (gaps.some((g) => !Number.isFinite(g))) {
      return "Two cevians are parallel here. Move a point to see the meeting places again.";
    }
    if (!state.derived.ABC || !state.derived.MNP) {
      return "Projective Maxwell: drag a point on L until one set of three cevians meets - " +
        "the other set will then meet too (gaps " + gaps.map((g) => g.toFixed(3)).join(" and ") + ").";
    }
    return "Projective Maxwell: both sets of three cevians meet at one point each (largest gap " +
      Math.max(...gaps).toExponential(1) + ").";
  }

  return {
    WIDTH, HEIGHT, SIDES, M_SIDES, ON, DERIVED,
    start, compute, intersect, nearestOnLine, onLinePoint, triple,
    moveVertex, moveOnLine, moveLineEnd, moveLine, moveTriangle, arrange,
    setShowNames, clampPoint, concurrency, incidence, lineDistance,
    describe, finite, clone, sub, dot, cross, dist,
  };
})();
