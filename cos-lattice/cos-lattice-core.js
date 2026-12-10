"use strict";

/*
 * Cos Lattice, from Alexander Bogomolny's applet CosLattice.
 *
 * Drag the corners of triangle ABC. In "Triangle" mode that is all there is.
 * In "Demonstration" mode two lattices are drawn for the same triangle:
 *
 *   - a straight lattice: at every step along AB and along the perpendicular
 *     step (-b, a), where (a, b) is the rounded AB vector, the same three
 *     pieces are drawn -- the square on A'C', a parallelogram on B'C' whose
 *     other side is A'C' turned a quarter-turn, and the square on B'C';
 *   - a skewed lattice: a square grid whose lines run along AB and along its
 *     perpendicular, with the square on AB at A highlighted.
 *
 * Both lattices step by the same two vectors, so both have the same
 * fundamental cell: a square of side |AB|. The signed area of the middle
 * parallelogram is a*b*cos(C), and counting it twice is exactly the
 * correction in c^2 = a^2 + b^2 - 2ab*cos(C). The four squares erected
 * outwardly on the sides of the completed parallelogram A-B-D-C (where
 * D = B + C - A) have centres that form a square.
 *
 * All formulas, the rounded lattice step and the range counts follow the
 * applet's ATriangle (GetA/GetB/GetC), CosLatticeCanvas.Reset,
 * SkewedLattice (constructor, Draw, CreateStraightImage) and the
 * "Triangle"/"Demonstration" panel. Two presentation guards differ from the
 * raw arithmetic: a zero component of AB (which divided by zero there) falls
 * back to a count from the step length, counts are capped so a tiny AB
 * cannot ask for thousands of cells, and in Demonstration mode the lattices
 * are recomputed live from the current triangle instead of keeping the
 * first baked straight picture while only the skewed origin moves.
 *
 * Coordinates follow the applet's canvas (y grows downwards). This file is
 * the logic and nothing else: no document, no window, no storage. It
 * defines one global, CosLatticeCore. Functions take plain data and return
 * new plain data.
 */
const CosLatticeCore = (() => {
  // The page embeds the applet at 450x350; the port's board is 560x420 so
  // the lattices stay readable at phone width. Callers may pass their own
  // board size, and start() then applies the same Reset proportions.
  const APPLET = { width: 450, height: 350 };
  const STRAIGHT_CAP = 5;
  const SKEWED_CAP = 8;

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const scale = (p, k) => pt(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The applet's quarter-turn used for the pieces: (x, y) -> (y, -x). */
  const turn = (p) => pt(p.y, -p.x);
  /** The other quarter-turn, the second lattice step: (x, y) -> (-y, x). */
  const perp = (p) => pt(-p.y, p.x);

  /** Java integer division (truncation towards zero). */
  const truncDiv = (a, b) => Math.trunc(a / b);

  /** Twice-signed then absolute shoelace area helpers. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += cross(p, q);
    }
    return sum / 2;
  }
  const area = (points) => Math.abs(signedArea(points));

  /** Angle at vertex between the rays to p and q, in [0, PI]. */
  function angleAt(vertex, p, q) {
    const u = sub(p, vertex), v = sub(q, vertex);
    const den = distance(vertex, p) * distance(vertex, q);
    if (!den) return NaN;
    return Math.acos(clamp(dot(u, v) / den, -1, 1));
  }

  /** The position a new illustration starts from, straight from Reset(). */
  function start(options = {}) {
    const width = options.width ?? APPLET.width;
    const height = options.height ?? APPLET.height;
    const cy = Math.trunc(height / 2);
    const dy = Math.trunc(height / 10);
    const dx = Math.trunc(width / 10);
    const left = Math.trunc(width / 2) - dx;
    const right = Math.trunc(width / 2) + dx;
    return {
      A: pt(right, cy - dy),
      B: pt(left, cy + dy),
      C: pt(right, cy + dy),
      width,
      height,
      mode: "triangle",
    };
  }

  /** Move one of the three draggable corners; the other fields stay put. */
  function withPoint(state, name, point) {
    if (name !== "A" && name !== "B" && name !== "C") return state;
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return state;
    return { ...state, [name]: pt(point.x, point.y) };
  }

  /** The applet's two radio modes: "Triangle" or "Demonstration". */
  function withMode(state, mode) {
    if (mode !== "triangle" && mode !== "demo") return state;
    return { ...state, mode };
  }

  /** A demonstration has nothing to win or lose, so this is always null. */
  function result() {
    return null;
  }

  /** ATriangle's GetA/GetB/GetC: side a opposite A, b opposite B, c opposite C. */
  function sides(state) {
    return {
      a: distance(state.B, state.C),
      b: distance(state.C, state.A),
      c: distance(state.A, state.B),
    };
  }

  /** The rounded AB step (the applet's m_a, m_b) and its perpendicular. */
  function latticeVectors(state) {
    const a = Math.round(state.B.x - state.A.x);
    const b = Math.round(state.B.y - state.A.y);
    return { a, b, u: pt(a, b), perp: pt(-b, a) };
  }

  /*
   * How many lattice steps to draw in each direction, following Draw() and
   * CreateStraightImage(): with denom1 = a + trunc(b^2 / a) and
   * denom2 = b + trunc(a^2 / b), the skewed count is
   * min(|round(W/denom1) + 1|, |round(W/denom2) + 1|) and the straight
   * count is twice that before the final addition. Zero components of AB
   * divided by zero in that arithmetic, so they fall back to a count from
   * the step length; the results are capped (see the header comment).
   */
  function latticeRange(state, width = state.width ?? APPLET.width) {
    const { a, b, u } = latticeVectors(state);
    const stepLen = Math.hypot(a, b);
    const fallback = (factor) => {
      if (!stepLen) return 1;
      return clamp(Math.ceil(width / stepLen) + 1, 1, STRAIGHT_CAP) * factor;
    };
    const denom1 = a !== 0 ? a + truncDiv(b * b, a) : 0;
    const denom2 = b !== 0 ? b + truncDiv(a * a, b) : 0;
    const count1 = denom1 ? Math.abs(Math.round(width / denom1) + 1) : null;
    const count2 = denom2 ? Math.abs(Math.round(width / denom2) + 1) : null;
    let skewed;
    if (count1 !== null && count2 !== null) skewed = Math.min(count1, count2);
    else if (count1 !== null) skewed = count1;
    else if (count2 !== null) skewed = count2;
    else skewed = fallback(1);
    skewed = clamp(skewed || 1, 1, SKEWED_CAP);
    // The straight image uses 2*(round(W/denom) + 1) in the same formula.
    let straight;
    if (count1 !== null && count2 !== null) straight = Math.min(2 * count1, 2 * count2);
    else if (count1 !== null) straight = 2 * count1;
    else if (count2 !== null) straight = 2 * count2;
    else straight = fallback(2);
    straight = clamp(straight || 1, 1, STRAIGHT_CAP);
    return { a, b, u, perp: pt(-b, a), denom1, denom2, straight, skewed };
  }

  /** One translated copy of A, B, C, with the applet's rounding. */
  function translated(state, i, j, lv = latticeVectors(state)) {
    const place = (p) => pt(
      Math.round(p.x + i * lv.a - j * lv.b),
      Math.round(p.y + j * lv.a + i * lv.b));
    return { pa: place(state.A), pb: place(state.B), pc: place(state.C) };
  }

  /*
   * The three pieces drawn for one lattice cell, in the applet's order:
   * the square on A'C', the parallelogram on B'C' with the turned A'C'
   * side, and the square on B'C'.
   */
  function piecesAt(state, i, j, lv = latticeVectors(state)) {
    const { pa, pb, pc } = translated(state, i, j, lv);
    const rv = turn(sub(pc, pa));       // turned A'C'
    const rcb = turn(sub(pc, pb));      // turned B'C' direction (C-B)
    const squareAC = [pa, pc, add(pc, rv), add(pa, rv)];
    const parallelogram = [pc, pb, add(pb, rv), add(pc, rv)];
    const squareBC = [pc, pb, add(pb, rcb), add(pc, rcb)];
    return {
      i, j, pa, pb, pc,
      squareAC, parallelogram, squareBC,
      // Drawn as segments for every cell in the straight image.
      segBC: [pb, pc],
      segCA: [pc, pa],
    };
  }

  /** Every straight-lattice cell, i and j from -N to N-1 as drawn. */
  function straightPieces(state, range = latticeRange(state)) {
    const lv = latticeVectors(state);
    const cells = [];
    for (let i = -range.straight; i < range.straight; i++) {
      for (let j = -range.straight; j < range.straight; j++) {
        cells.push(piecesAt(state, i, j, lv));
      }
    }
    return cells;
  }

  /*
   * The skewed lattice: the highlighted square on AB (from the rounded A
   * and the rounded step) and the grid lines running along the step and
   * along its perpendicular through multiples of those steps.
   */
  function skewedFigure(state, range = latticeRange(state)) {
    const lv = latticeVectors(state);
    const origin = pt(Math.round(state.A.x), Math.round(state.A.y));
    const squareAB = [
      origin,
      add(origin, lv.u),
      add(add(origin, lv.u), lv.perp),
      add(origin, lv.perp),
    ];
    const m = 3 * range.skewed;
    const lines = [];
    for (let k = -m; k <= m; k++) {
      const alongBase = add(origin, scale(lv.u, k));
      lines.push({
        along: "perp",
        p: sub(alongBase, scale(lv.perp, m)),
        q: add(alongBase, scale(lv.perp, m)),
      });
      const perpBase = add(origin, scale(lv.perp, k));
      lines.push({
        along: "u",
        p: sub(perpBase, scale(lv.u, m)),
        q: add(perpBase, scale(lv.u, m)),
      });
    }
    return { origin, squareAB, lines };
  }

  /** The fourth corner of the parallelogram A-B-D-C on the same triangle. */
  function fourthPoint(state) {
    return add(state.B, sub(state.C, state.A));
  }

  /*
   * Centres of the squares erected outwardly on the four sides of
   * A-B-D-C, in perimeter order. "Outward" is away from the centre of the
   * parallelogram, so each centre sits on the far side of its side.
   */
  function squareCentres(state) {
    const { A, B, C } = state;
    const D = fourthPoint(state);
    const G = pt((A.x + D.x) / 2, (A.y + D.y) / 2);
    const corners = [A, B, D, C];
    const centres = corners.map((p, idx) => {
      const q = corners[(idx + 1) % 4];
      const mid = pt((p.x + q.x) / 2, (p.y + q.y) / 2);
      let off = scale(turn(sub(q, p)), 1 / 2);
      if (dot(off, sub(G, mid)) > 0) off = scale(off, -1);
      return add(mid, off);
    });
    return { D, G, centres };
  }

  /** Lengths, angle, areas and the two sides of the cosine identity. */
  function measure(state) {
    const { a, b, c } = sides(state);
    const angleC = angleAt(state.C, state.A, state.B);
    const cosC = a && b ? dot(sub(state.A, state.C), sub(state.B, state.C)) / (a * b) : NaN;
    // Signed area (shoelace, applet coordinates) of the middle piece:
    // cross(B-C, turn(C-A)), which is a*b*cos(C).
    const signedParallelogram = cross(sub(state.B, state.C), turn(sub(state.C, state.A)));
    const lv = latticeVectors(state);
    return {
      a, b, c, angleC, cosC,
      signedParallelogram,
      parallelogramArea: Math.abs(signedParallelogram),
      squareACArea: b * b,
      squareBCArea: a * a,
      squareABArea: c * c,
      latticeCellArea: lv.a * lv.a + lv.b * lv.b,
      left: c * c,
      right: a * a + b * b - 2 * a * b * cosC,
    };
  }

  return {
    APPLET, STRAIGHT_CAP, SKEWED_CAP,
    pt, add, sub, scale, dot, cross, distance, clamp, turn, perp, truncDiv,
    signedArea, area, angleAt,
    start, withPoint, withMode, result, sides,
    latticeVectors, latticeRange, translated, piecesAt, straightPieces,
    skewedFigure, fourthPoint, squareCentres, measure,
  };
})();
