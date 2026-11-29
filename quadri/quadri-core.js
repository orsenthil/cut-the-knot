"use strict";

/*
 * Quadri — the complete quadrilateral of Alexander Bogomolny's Java applet
 * Quadri (cut-the-knot.org/Curriculum/Geometry/Quadri.shtml).
 *
 * Four lines are determined by four draggable points A, B, C, D: the line AB
 * meets CD at F, and AD meets BC at E. Those four lines have six crossings:
 * A, B, C, D, E and F. The three "diagonals" joining opposite crossings are
 * AC, BD and EF. Their midpoints M, K and L always lie on one line (the
 * Newton-Gauss line). The key idea used here is that every point of the
 * construction is an intersection of two lines, so moving one handle changes
 * the picture without ever needing a special case for the theorem.
 *
 * The code follows QuadriCanvas.Draw from the bytecode, including the order
 * of the parallel lines in Hint #1 and Hint #2 and GeoSDoub.Intersect's
 * |determinant| < 1 test. This file is the logic only: no document, no
 * window, no storage, one global. Positions are plain data, so the page and
 * the tutor can share them.
 */

const QuadriCore = (() => {
  // The archived page embedded the applet at 640 x 460. Reset() places the
  // four handles with integer division at these fractions of the canvas.
  const WIDTH = 640;
  const HEIGHT = 460;
  const EDGE = 2;             // keep a handle fully on the board
  const PARALLEL_EPS = 1;     // GeoSDoub.Intersect: |det| < 1 means parallel

  const HANDLES = ["A", "B", "C", "D"];
  const OPTIONS = ["hint1", "hint2", "names"];
  const START = {
    A: { x: Math.floor(WIDTH / 3), y: Math.floor((2 * HEIGHT) / 3) },
    B: { x: Math.floor(WIDTH / 2), y: Math.floor(HEIGHT / 5) },
    C: { x: Math.floor((2 * WIDTH) / 3), y: Math.floor((4 * HEIGHT) / 7) },
    D: { x: Math.floor((3 * WIDTH) / 7), y: Math.floor((6 * HEIGHT) / 11) },
  };

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(EDGE, p.x)),
      y: Math.min(HEIGHT - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the applet's bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The exact intersection, for measurements that must not inherit |det| < 1. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** GeoSDoub.GetParallelTo(p,q,r): the point completing the parallelogram. */
  function parallelPoint(p, q, r) {
    return add(p, sub(r, q));
  }

  /** One DrawParallel(g,c,p,q,r,rect): the line through p parallel to qr. */
  function parallel(p, q, r) {
    return { a: p, b: parallelPoint(p, q, r) };
  }

  /** One DrawParallel2(g,c,p,q,r,s,t): parallel through p, then its two joins. */
  function parallelWithJoins(p, q, r, s, t) {
    const direction = parallelPoint(p, q, r);
    const footPoint = intersect(p, direction, s, t);
    return {
      main: { a: p, b: footPoint },
      joins: [{ a: footPoint, b: s }, { a: footPoint, b: t }],
      foot: footPoint,
    };
  }

  /** Perpendicular distance from p to line ab; Infinity when a == b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const o = options || {};
    const s = {};
    for (const name of HANDLES) s[name] = { ...START[name] };
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    for (const name of OPTIONS) s[name] = o[name] === true;
    s.moves = 0;
    return s;
  }

  function legalMoves(state) {
    if (!state) return [];
    return [
      ...HANDLES.map((name) => ({ type: "point", name })),
      ...OPTIONS.map((name) => ({ type: "option", name })),
      { type: "reset" },
    ];
  }

  function move(state, m) {
    if (!state || !m || typeof m !== "object") return null;
    const next = { ...state };
    for (const name of HANDLES) next[name] = { ...state[name] };
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const at = clampPoint(m.point);
      if (!at) return null;
      next[m.name] = at;
    } else if (m.type === "option") {
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next[m.name] = m.value;
    } else if (m.type === "reset") {
      for (const name of HANDLES) next[name] = { ...START[name] };
    } else {
      return null;
    }
    next.moves = state.moves + 1;
    return next;
  }

  /** An illustration has no win or loss: it is done once it has been explored. */
  function result(state) {
    return state && state.moves > 0 ? "done" : null;
  }

  /* --------------------------------------------------------- the figure */

  /**
   * The whole construction in board units, in the order of Canvas.Draw.
   * Page labels: E = AD ∩ BC, F = AB ∩ CD; M = mid(CA), K = mid(BD),
   * L = mid(FE). Hint #1 builds V and H for the first proof; Hint #2 builds
   * the triangle PQR and the medial triangle for the second proof.
   */
  function compute(s) {
    const { A, B, C, D } = s;
    const F = intersect(A, B, C, D);
    const E = intersect(A, D, C, B);

    const sides = [
      { a: A, b: B }, { a: B, b: C }, { a: C, b: D }, { a: D, b: A },
    ];
    // The four lines of the complete quadrilateral, drawn out to E and F.
    const quadLines = [];
    for (const p of [A, B, C, D]) {
      quadLines.push({ a: p, b: F });
      quadLines.push({ a: p, b: E });
    }

    const diagonals = [{ a: F, b: E }, { a: A, b: C }, { a: B, b: D }];
    const M = mid(A, C), K = mid(B, D), L = mid(F, E);
    const midpoints = [
      { name: "M", p: M }, { name: "K", p: K }, { name: "L", p: L },
    ];
    // Canvas.Draw paints L-K and L-M in blue; K-M completes the triangle
    // only in the logic test, which checks the three are collinear.
    const midLines = [{ a: L, b: K }, { a: L, b: M }];

    // Hint #1: DrawParallel(A,CD), (A,BC), (F,CD), (F,BC), (E,CD),
    // (E,BC), (D,BC), (B,CD) — then V = (D||BC) ∩ (B||CD) and
    // H = (F||BC) ∩ (E||CD), with the four joins to A and C.
    const h1 = [
      parallel(A, C, D), parallel(A, B, C),
      parallel(F, C, D), parallel(F, B, C),
      parallel(E, C, D), parallel(E, B, C),
      parallel(D, B, C), parallel(B, C, D),
    ];
    const V = intersect(h1[6].a, h1[6].b, h1[7].a, h1[7].b);
    const H = intersect(h1[3].a, h1[3].b, h1[4].a, h1[4].b);
    const hint1 = {
      parallels: h1,
      V, H,
      connectors: [
        { a: V, b: C }, { a: V, b: A }, { a: H, b: C }, { a: H, b: A },
      ],
    };

    // Hint #2: six DrawParallel2 calls, the triangle PQR used in proof #2
    // and the blue medial triangle of D, E, C.
    const h2 = [
      parallelWithJoins(M, A, D, B, C),
      parallelWithJoins(M, A, D, C, D),
      parallelWithJoins(L, C, D, B, C),
      parallelWithJoins(L, C, D, B, D),
      parallelWithJoins(K, B, C, A, B),
      parallelWithJoins(K, B, C, C, D),
    ];
    const throughM = { a: M, b: parallelPoint(M, D, E) };  // MR || AE (= AD)
    const throughK = { a: K, b: parallelPoint(K, E, C) };  // KQ || BC
    const throughL = { a: L, b: parallelPoint(L, C, D) };  // LR || CD
    const R = intersect(throughM.a, throughM.b, throughL.a, throughL.b);
    const Q = intersect(throughM.a, throughM.b, throughK.a, throughK.b);
    const P = intersect(throughK.a, throughK.b, throughL.a, throughL.b);
    const mDE = mid(D, E), mEC = mid(E, C), mCD = mid(C, D);
    const hint2 = {
      parallels: h2,
      P, Q, R,
      triangle: [{ a: P, b: Q }, { a: Q, b: R }, { a: R, b: P }],
      medial: [{ a: mDE, b: mEC }, { a: mEC, b: mCD }, { a: mCD, b: mDE }],
    };

    const points = { A, B, C, D, E, F, M, K, L, V, H, P, Q, R };
    const nan = {};
    for (const name in points) nan[name] = !finite(points[name]);
    return { points, nan, sides, quadLines, diagonals, midpoints, midLines, hint1, hint2 };
  }

  return {
    WIDTH, HEIGHT, HANDLES, OPTIONS, START, PARALLEL_EPS,
    start, legalMoves, move, result, compute,
    intersect, intersectExact, parallelPoint, parallel, parallelWithJoins,
    mid, add, sub, mul, cross, dist, finite, clampPoint, distanceToLine,
  };
})();
