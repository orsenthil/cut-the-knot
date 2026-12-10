"use strict";

/*
 * Union of two squares.
 *
 * ABCD is a fixed square of side 10, centred at O. MNOP is a second square
 * with a corner at O and the opposite corner at the draggable point M, so
 * OM is a diagonal of MNOP: N and P are the other two corners, on either
 * side of the midpoint of OM, at half the length of OM.
 *
 * The one idea the code relies on: the sides ON and OP are two perpendicular
 * lines through the centre O. They cut ABCD into four congruent pieces, each
 * a quarter of ABCD, whatever direction M has. If MNOP is big enough to
 * cover the piece in its own quadrant (which a side longer than half the
 * diagonal of ABCD always is), the overlap of the squares is exactly that
 * piece, so overlap = 25 and union = 100 + a^2 - 25, where a is the side of
 * MNOP. If MNOP is smaller, the overlap is measured here by clipping one
 * square against the other.
 *
 * Coordinates are the board's own units: O is (0, 0), x grows right and y
 * grows down (as on the drawing), ABCD has corners (±5, ±5). M can be dragged
 * anywhere in BOUNDS. This file is the logic and nothing else: no document,
 * no window, no storage. It defines one global, UnionOfTwoSquaresCore.
 */
const UnionOfTwoSquaresCore = (() => {
  const EPS = 1e-9;
  const SIDE = 10;
  const HALF = SIDE / 2;
  const HALF_DIAGONAL = HALF * Math.SQRT2;
  const AREA_ABCD = SIDE * SIDE;
  const QUARTER_AREA = AREA_ABCD / 4;
  const BOUNDS = { xMin: -18, xMax: 18, yMin: -15, yMax: 15 };
  const O = { x: 0, y: 0 };
  const START_M = { x: 12.5, y: 10 };

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = (p) => ({ x: p.x, y: p.y });

  function clampPoint(p) {
    return {
      x: clamp(p.x, BOUNDS.xMin, BOUNDS.xMax),
      y: clamp(p.y, BOUNDS.yMin, BOUNDS.yMax),
    };
  }

  /** GeoSDoub.Rotate(centre, point, angle, dir), from its bytecode. */
  function rotate(centre, point, angle, dir) {
    const cs = Math.cos(angle), sn = Math.sin(angle);
    return {
      x: centre.x + cs * (point.x - centre.x) - dir * sn * (point.y - centre.y),
      y: centre.y + dir * sn * (point.x - centre.x) + cs * (point.y - centre.y),
    };
  }

  /** GeoSDoub.Intersect: the lines through P1,P2 and P3,P4; NaN when (nearly) parallel. */
  function intersect(P1, P2, P3, P4) {
    const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
    const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * The eight labelled points for a given M. N and P are built from the
   * midpoint of OM and half the perpendicular vector: with v = M - O,
   * N = mid + (v.y, -v.x)/2 and P = mid + (-v.y, v.x)/2. This is the same
   * point the rotate-and-intersect construction in Compute() produces (the
   * logic test checks the two over a grid), written without the near-parallel
   * guard, so a very small MNOP still comes out as a small square.
   */
  function cornersFor(M) {
    const m = copy(M);
    const A = { x: -HALF, y: HALF }, B = { x: HALF, y: HALF };
    const C = { x: HALF, y: -HALF }, D = { x: -HALF, y: -HALF };
    if (dist(m, O) <= EPS) return { A, B, C, D, M: m, N: copy(O), O: copy(O), P: copy(O) };
    const mid = { x: (m.x + O.x) / 2, y: (m.y + O.y) / 2 };
    const vx = m.x - O.x, vy = m.y - O.y;
    const N = { x: mid.x + vy / 2, y: mid.y - vx / 2 };
    const P = { x: mid.x - vy / 2, y: mid.y + vx / 2 };
    return { A, B, C, D, M: m, N, O: copy(O), P };
  }

  /** Shoelace area of a polygon (0 for fewer than 3 points). */
  function polygonArea(points) {
    if (!points || points.length < 3) return 0;
    let s = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      s += a.x * b.y - b.x * a.y;
    }
    return Math.abs(s) / 2;
  }

  function signedArea2(points) {
    let s = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      s += a.x * b.y - b.x * a.y;
    }
    return s;
  }

  /** Clip a convex subject polygon by a convex clip polygon (Sutherland–Hodgman). */
  function clipConvex(subject, clip) {
    if (!subject.length || !clip.length) return [];
    const orient = Math.sign(signedArea2(clip)) || 1;
    const inside = (p, a, b) =>
      orient * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) >= -1e-12;
    const meet = (p, q, a, b) => {
      const d1 = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      const d2 = (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
      const t = d1 / (d1 - d2);
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    };
    let out = subject.map(copy);
    for (let i = 0; i < clip.length; i++) {
      const a = clip[i], b = clip[(i + 1) % clip.length];
      const inp = out;
      out = [];
      if (!inp.length) break;
      let prev = inp[inp.length - 1], pin = inside(prev, a, b);
      for (const cur of inp) {
        const cin = inside(cur, a, b);
        if (cin) {
          if (!pin) out.push(meet(prev, cur, a, b));
          out.push(copy(cur));
        } else if (pin) {
          out.push(meet(prev, cur, a, b));
        }
        prev = cur; pin = cin;
      }
    }
    return out;
  }

  /** True when p is in the convex polygon, boundary included (with tolerance). */
  function pointInConvex(p, poly, tol) {
    const t = tol === undefined ? 1e-7 : tol;
    const orient = Math.sign(signedArea2(poly)) || 1;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if (orient * ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) < -t) return false;
    }
    return true;
  }

  /** Same vertices, in any order, within tol (for comparing two clipped pieces). */
  function samePolygon(p, q, tol) {
    const t = tol === undefined ? 1e-7 : tol;
    if (p.length !== q.length) return false;
    const used = new Array(q.length).fill(false);
    for (const v of p) {
      let found = -1;
      for (let i = 0; i < q.length; i++) {
        if (!used[i] && Math.hypot(v.x - q[i].x, v.y - q[i].y) <= t) { found = i; break; }
      }
      if (found < 0) return false;
      used[found] = true;
    }
    return true;
  }

  /** Everything the page shows for a position. */
  function measurements(state) {
    const cs = cornersFor(state.M);
    const abcd = [cs.A, cs.B, cs.C, cs.D];
    const mnop = [cs.M, cs.N, cs.O, cs.P];
    const a = dist(cs.O, cs.N);
    const degenerate = dist(state.M, O) <= EPS;
    const intersection = degenerate ? [] : clipConvex(abcd, mnop);
    const intersectionArea = polygonArea(intersection);

    let quarter = [];
    if (!degenerate && a > EPS) {
      const e1 = { x: (cs.N.x - O.x) / a, y: (cs.N.y - O.y) / a };
      const e2 = { x: (cs.P.x - O.x) / a, y: (cs.P.y - O.y) / a };
      const far = 1000;
      const wedge = [
        copy(O),
        { x: O.x + far * e1.x, y: O.y + far * e1.y },
        { x: O.x + far * (e1.x + e2.x), y: O.y + far * (e1.y + e2.y) },
        { x: O.x + far * e2.x, y: O.y + far * e2.y },
      ];
      quarter = clipConvex(abcd, wedge);
    }
    const includesCorner = !degenerate && abcd.some((c) => pointInConvex(c, mnop));
    return {
      corners: cs,
      abcd,
      mnop,
      side: a,
      degenerate,
      halfDiagonal: HALF_DIAGONAL,
      areaABCD: AREA_ABCD,
      areaMNOP: a * a,
      quarterArea: QUARTER_AREA,
      quarterPolygon: quarter,
      quarterPolygonArea: polygonArea(quarter),
      intersectionPolygon: intersection,
      intersectionArea,
      unionArea: AREA_ABCD + a * a - intersectionArea,
      includesCorner,
      // A side longer than half the diagonal of ABCD is enough, in every
      // direction, to cover the quarter piece.
      longEnough: a > HALF_DIAGONAL,
      coversQuarter: !degenerate && samePolygon(intersection, quarter),
    };
  }

  /** The opening position: M down and to the right, names shown, hint lines off. */
  function start(options) {
    const o = options || {};
    const m = o.M && Number.isFinite(o.M.x) && Number.isFinite(o.M.y) ? clampPoint(o.M) : copy(START_M);
    return {
      M: m,
      showNames: o.showNames === false ? false : true,
      showHint: o.showHint === true,
      moves: 0,
      explored: false,
    };
  }

  /**
   * moves: {type:"M", x, y}, {type:"showNames"|"showHint", value},
   * {type:"sameSize"} (M out along its direction so MNOP has side 10),
   * {type:"reset"}.
   */
  function move(state, m) {
    if (!m || typeof m.type !== "string") return null;
    const next = {
      M: copy(state.M),
      showNames: state.showNames,
      showHint: state.showHint,
      moves: state.moves + 1,
      explored: true,
    };
    if (m.type === "M") {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
      next.M = clampPoint({ x: m.x, y: m.y });
    } else if (m.type === "showNames" || m.type === "showHint") {
      next[m.type] = !!m.value;
    } else if (m.type === "sameSize") {
      const d = dist(state.M, O);
      const dir = d > EPS ? { x: (state.M.x - O.x) / d, y: (state.M.y - O.y) / d } : null;
      const sd = START_M;
      const sdist = dist(sd, O);
      const use = dir || { x: (sd.x - O.x) / sdist, y: (sd.y - O.y) / sdist };
      const r = SIDE * Math.SQRT2;
      next.M = clampPoint({ x: O.x + use.x * r, y: O.y + use.y * r });
    } else if (m.type === "reset") {
      return start({ showNames: state.showNames, showHint: state.showHint });
    } else {
      return null;
    }
    return next;
  }

  const legalMoves = () => [
    { type: "M" }, { type: "showNames" }, { type: "showHint" },
    { type: "sameSize" }, { type: "reset" },
  ];

  /** A demonstration: "done" once the player has moved something. */
  const result = (state) => (state.explored ? "done" : null);

  const fmt = (v) => {
    const r = Math.round(v * 100) / 100;
    return String(r);
  };

  /** The status line for a position. */
  function describe(state) {
    const m = measurements(state);
    if (m.degenerate) return "M is on O, so MNOP has shrunk to a point. Drag M away from O.";
    if (!state.explored) {
      return "Drag M to resize and turn the blue square MNOP. ABCD stays put, with O at its centre.";
    }
    const head = `The side of MNOP is ${fmt(m.side)}.`;
    if (m.coversQuarter) {
      return `${head} It reaches a corner of ABCD, so the overlap is exactly a quarter of ABCD: ${fmt(QUARTER_AREA)}. The union is 100 + ${fmt(m.areaMNOP)} − ${fmt(m.intersectionArea)} = ${fmt(m.unionArea)}.`;
    }
    return `${head} MNOP does not reach a corner of ABCD yet, so the overlap is ${fmt(m.intersectionArea)}, not ${fmt(QUARTER_AREA)}. Drag M further out.`;
  }

  return {
    EPS, SIDE, HALF, HALF_DIAGONAL, AREA_ABCD, QUARTER_AREA, BOUNDS, O, START_M,
    start, move, legalMoves, result, rotate, intersect, cornersFor, clampPoint,
    polygonArea, clipConvex, pointInConvex, samePolygon, measurements, describe, fmt,
  };
})();
