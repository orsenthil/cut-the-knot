"use strict";

/*
 * Vecten–Nikolin hexagon, from Alexander Bogomolny's applet VectenNikolin
 * (cut-the-knot.org/Curriculum/Geometry/VectenNikolin.shtml).
 *
 * On each side of triangle ABC build a rectangle in the same cyclic sense:
 * on BC the corners Ab (next to B) and Ac (next to C), on CA the corners
 * Ba (next to A) and Bc (next to C), and on AB the corners Ca (next to A)
 * and Cb (next to B). The rectangle on a side has that side as one side and
 * height k times the side: k = 1 gives the three squares of Vecten's
 * configuration, and the slider takes k from 0 to 2 in steps of 0.01.
 *
 * Join each vertex to the two opposite rectangle corners: A to Ab and Ac,
 * B to Ba and Bc, C to Ca and Cb. Those six lines meet the lines containing
 * the sides in six points: A·Ac and A·Ab meet BC at Xc and Yb, B·Ba and B·Bc
 * meet CA at Xa and Yc, and C·Cb and C·Ca meet AB at Xb and Ya. They form
 * the hexagon XaYaXbYbXcYc.
 *
 * The offset of a rectangle corner is k times a quarter-turn of the side:
 * for a side from P to Q the offset vector is k·(-(Qy-Py), Qx-Px) in the
 * drawing's coordinates (x right, y down). The applet rotates its points
 * through a right angle about the side's endpoints and scales by k; this is
 * that same offset written directly.
 *
 * The facts the picture shows, for every non-flat triangle and every
 * k > 0 for which the six lines actually meet the side lines:
 *
 *   - XaYa is parallel to XbYc, XbYb to XcYa, and XcYc to XaYb (Fact 1);
 *   - triangles XaXbXc and YaYbYc have the same signed area;
 *   - with Ma the midpoint of BC (Mb of CA, Mc of AB), Na the midpoint of
 *     XaYa (Nb of XbYb, Nc of XcYc) and La the midpoint of XcYb (Lb of XaYc,
 *     Lc of XbYa), the lines NaMa, NbMb, NcMc are concurrent (Fact 2) and
 *     NaLa, NbLb, NcLc are concurrent (Fact 3).
 *
 * All of this is algebra in the vectors of the triangle and is unchanged
 * when the three squares are replaced by rectangles of the same ratio k.
 *
 * This is an illustration: there is nothing to win or lose, so result() is
 * always null. No DOM, no storage: the position is plain data.
 */
const VectenNikolinCore = (() => {
  /** The SVG's user-unit rectangle; the page's viewBox must match. */
  const VIEW = { width: 480, height: 560 };
  const MARGIN = 18;

  /** The applet's slider: value 100 (of 0..200) is k = 1, the squares. */
  const K_MIN = 0;
  const K_MAX = 2;

  /** A well-spread starting triangle, in board units. */
  const START = {
    A: { x: 145, y: 265 },
    B: { x: 285, y: 265 },
    C: { x: 230, y: 170 },
  };

  const finitePoint = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function clampToBoard(p) {
    return {
      x: Math.max(MARGIN, Math.min(VIEW.width - MARGIN, p.x)),
      y: Math.max(MARGIN, Math.min(VIEW.height - MARGIN, p.y)),
    };
  }

  function clampRatio(k) {
    if (!Number.isFinite(k)) return 1;
    return Math.max(K_MIN, Math.min(K_MAX, k));
  }

  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** Twice the signed area of triangle PQR. */
  function signedArea2(p, q, r) {
    return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  }

  /** Intersection of line(a,b) with line(c,d); null when they are parallel. */
  function intersect(a, b, c, d) {
    if (![a, b, c, d].every(finitePoint)) return null;
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const cross = rx * sy - ry * sx;
    if (!Number.isFinite(cross) || cross === 0) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / cross;
    const p = { x: a.x + rx * t, y: a.y + ry * t };
    return finitePoint(p) ? p : null;
  }

  /** Distance from p to the infinite line through a and b; null if a = b. */
  function lineDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (!len) return null;
    return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
  }

  /**
   * One rectangle on the directed side P->Q: the corners next to P and Q,
   * each pushed from its endpoint by k times the quarter-turn (-dy, dx)
   * of the side vector (the applet's FormSquare).
   */
  function rectangleCorners(p, q, k) {
    const ox = -k * (q.y - p.y);
    const oy = k * (q.x - p.x);
    return {
      nearP: { x: p.x + ox, y: p.y + oy },
      nearQ: { x: q.x + ox, y: q.y + oy },
    };
  }

  /**
   * Every point of the drawing, computed from a position.
   *
   * `valid` is false for a flat or degenerate triangle. `hexValid` is
   * false when some construction line is parallel to the side it should
   * meet, so the corresponding hexagon point (and the midpoints built from
   * it) is null; the rectangles and the triangle are always drawn.
   */
  function geometry(state) {
    const A = state.A, B = state.B, C = state.C;
    const k = clampRatio(state.k === undefined ? 1 : state.k);
    const invalid = { valid: false, hexValid: false, k, A, B, C };
    if (![A, B, C].every(finitePoint)) return invalid;
    if (signedArea2(A, B, C) === 0) return invalid;
    if (dist(A, B) === 0 || dist(B, C) === 0 || dist(C, A) === 0) return invalid;

    const onBC = rectangleCorners(B, C, k); // Ab next to B, Ac next to C
    const onCA = rectangleCorners(C, A, k); // Bc next to C, Ba next to A
    const onAB = rectangleCorners(A, B, k); // Ca next to A, Cb next to B
    const Ab = onBC.nearP, Ac = onBC.nearQ;
    const Bc = onCA.nearP, Ba = onCA.nearQ;
    const Ca = onAB.nearP, Cb = onAB.nearQ;

    const Xc = intersect(A, Ac, B, C);
    const Yb = intersect(A, Ab, B, C);
    const Xa = intersect(B, Ba, C, A);
    const Yc = intersect(B, Bc, C, A);
    const Xb = intersect(C, Cb, A, B);
    const Ya = intersect(C, Ca, A, B);
    const hexPoints = [Xa, Ya, Xb, Yb, Xc, Yc];
    const hexValid = hexPoints.every(finitePoint);

    const Ma = midpoint(B, C), Mb = midpoint(C, A), Mc = midpoint(A, B);
    const Na = Xa && Ya ? midpoint(Xa, Ya) : null;
    const Nb = Xb && Yb ? midpoint(Xb, Yb) : null;
    const Nc = Xc && Yc ? midpoint(Xc, Yc) : null;
    const La = Xc && Yb ? midpoint(Xc, Yb) : null;
    const Lb = Xa && Yc ? midpoint(Xa, Yc) : null;
    const Lc = Xb && Ya ? midpoint(Xb, Ya) : null;

    return {
      valid: true, hexValid, k, A, B, C,
      Ab, Ac, Ba, Bc, Ca, Cb,
      squares: {
        onBC: [B, C, Ac, Ab],
        onCA: [C, A, Ba, Bc],
        onAB: [A, B, Cb, Ca],
      },
      Xa, Ya, Xb, Yb, Xc, Yc,
      hexagon: hexValid ? hexPoints : [],
      hexPoints,
      Ma, Mb, Mc, Na, Nb, Nc, La, Lb, Lc,
      constructionLines: [[A, Ac], [A, Ab], [B, Ba], [B, Bc], [C, Ca], [C, Cb]],
      fact1Lines: hexValid
        ? [[Xa, Ya], [Xb, Yb], [Xc, Yc], [Xa, Yb], [Xb, Yc], [Xc, Ya]]
        : [],
      centroidX: hexValid ? {
        x: (Xa.x + Xb.x + Xc.x) / 3, y: (Xa.y + Xb.y + Xc.y) / 3,
      } : null,
      centroidY: hexValid ? {
        x: (Ya.x + Yb.x + Yc.x) / 3, y: (Ya.y + Yb.y + Yc.y) / 3,
      } : null,
    };
  }

  /**
   * How parallel the three Fact 1 pairs are: the largest sine of the angle
   * between each pair (0 for exactly parallel; Infinity when a direction
   * is undefined). Pairs: XaYa with XbYc, XbYb with XcYa, XcYc with XaYb.
   */
  function parallelError(g) {
    if (!g || !g.hexValid) return Infinity;
    const pairs = [
      [g.Xa, g.Ya, g.Xb, g.Yc],
      [g.Xb, g.Yb, g.Xc, g.Ya],
      [g.Xc, g.Yc, g.Xa, g.Yb],
    ];
    let worstErr = 0;
    for (const [p, q, r, s] of pairs) {
      const ux = q.x - p.x, uy = q.y - p.y;
      const vx = s.x - r.x, vy = s.y - r.y;
      const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
      if (!lu || !lv) return Infinity;
      worstErr = Math.max(worstErr, Math.abs(ux * vy - uy * vx) / (lu * lv));
    }
    return worstErr;
  }

  /** |signed area of XaXbXc − signed area of YaYbYc|; Infinity if undefined. */
  function areaError(g) {
    if (!g || !g.hexValid) return Infinity;
    const a1 = signedArea2(g.Xa, g.Xb, g.Xc);
    const a2 = signedArea2(g.Ya, g.Yb, g.Yc);
    return Math.abs(a1 - a2) / 2;
  }

  /**
   * Concurrency error for three lines (p1,q1), (p2,q2), (p3,q3): the
   * distance from the intersection of the first two to the third line.
   * Null when any point is missing, the first two lines are parallel, or a
   * line is degenerate — those are the special positions where
   * "concurrent" needs the lines to meet in the first place.
   */
  function concurrencyError(l1, l2, l3) {
    const pts = [...l1, ...l2, ...l3];
    if (!pts.every(finitePoint)) return null;
    if (!l1[0] || dist(l1[0], l1[1]) === 0) return null;
    if (!l2[0] || dist(l2[0], l2[1]) === 0) return null;
    if (!l3[0] || dist(l3[0], l3[1]) === 0) return null;
    const meet = intersect(l1[0], l1[1], l2[0], l2[1]);
    if (!meet) return null;
    return lineDistance(meet, l3[0], l3[1]);
  }

  /** Fact 2: NaMa, NbMb, NcMc concurrent? Distance, or null (see above). */
  function concurrencyErrorFact2(g) {
    if (!g || !g.hexValid) return null;
    return concurrencyError([g.Na, g.Ma], [g.Nb, g.Mb], [g.Nc, g.Mc]);
  }

  /** Fact 3: NaLa, NbLb, NcLc concurrent? Distance, or null (see above). */
  function concurrencyErrorFact3(g) {
    if (!g || !g.hexValid) return null;
    return concurrencyError([g.Na, g.La], [g.Nb, g.Lb], [g.Nc, g.Lc]);
  }

  /** The applet's four display options, all off at the start. */
  function defaultOptions() {
    return { names: false, fact1: false, fact2: false, fact3: false };
  }

  /** A fresh position; `options` may give A, B, C, k and the four flags. */
  function start(options) {
    const opts = defaultOptions();
    const state = {
      A: { ...START.A }, B: { ...START.B }, C: { ...START.C },
      k: 1, options: opts, touches: 0,
    };
    if (options) {
      for (const name of ["A", "B", "C"]) {
        if (finitePoint(options[name])) state[name] = clampToBoard(options[name]);
      }
      if ("k" in options) state.k = clampRatio(options.k);
      for (const name in opts) if (name in options) opts[name] = Boolean(options[name]);
      if (options.options) {
        for (const name in opts) if (name in options.options) opts[name] = Boolean(options.options[name]);
      }
    }
    return state;
  }

  /** Move one vertex; the old position is not changed. */
  function moveVertex(state, name, point) {
    if (!["A", "B", "C"].includes(name) || !finitePoint(point)) return state;
    return { ...state, [name]: clampToBoard(point), touches: state.touches + 1 };
  }

  /** Set the rectangle ratio k (the applet's slider value divided by 100). */
  function setRatio(state, k) {
    if (!Number.isFinite(k)) return state;
    return { ...state, k: clampRatio(k) };
  }

  /** Switch one display option without touching the points. */
  function setOption(state, name, on) {
    if (!(name in state.options)) return state;
    return { ...state, options: { ...state.options, [name]: Boolean(on) } };
  }

  /** An illustration has no win or loss: it is explored, which Track handles. */
  function result(state) {
    return null;
  }

  return {
    VIEW, START, K_MIN, K_MAX,
    start, moveVertex, setRatio, setOption, result,
    geometry, rectangleCorners, intersect, midpoint, lineDistance,
    signedArea2, dist, clampToBoard, clampRatio,
    parallelError, areaError, concurrencyError,
    concurrencyErrorFact2, concurrencyErrorFact3,
  };
})();
