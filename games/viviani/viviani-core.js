"use strict";

/*
 * Viviani — drag point P inside (or outside) a fixed equilateral triangle ABC
 * and watch its perpendicular distances to the three side lines. While P is
 * inside the triangle, or on a side, the distances add up to the altitude:
 *
 *   h = PPa + PPb + PPc
 *
 * Pa, Pb and Pc are the feet from P to BC, CA and AB. The triangle is labelled
 * C at the top, A at the bottom left and B at the bottom right, the same
 * labelling the drawing uses for its shifted copy A'B'C'.
 *
 * The "statement" picture shifts a copy of the triangle sideways until P lies
 * on B'C'. With PS parallel to AB meeting C'A' at S, Q the foot from C' onto
 * PS and L the foot from P to A'C', the proof reads
 *
 *   h = C'Q + PPc = PL + PPc = PbL + PPb + PPc = PPa + PPb + PPc,
 *
 * where PbL = PPa. The "hint" option makes that equal pair thick.
 *
 * This is the logic only: no document, no window, no storage. It defines one
 * global, VivianiCore. A position is plain data (P, three option flags and
 * counters), so the page and the tutor can share it.
 */

const VivianiCore = (() => {
  const WIDTH = 560;
  const HEIGHT = 340;
  const SIDE = 228;
  const ALTITUDE = (SIDE * Math.sqrt(3)) / 2;
  const CENTER = { x: 360, y: 185 };
  // Circumradius of the triangle: two thirds of an altitude.
  const RADIUS = (2 * ALTITUDE) / 3;
  const OPTION_KEYS = ["showNames", "showStatement", "showHint"];

  /* ---------------------------------------------------- small vector helpers */

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const clampPoint = (p) => ({
    x: Math.max(10, Math.min(WIDTH - 10, round(p.x))),
    y: Math.max(10, Math.min(HEIGHT - 10, round(p.y))),
  });

  /** Foot of the perpendicular from p to the infinite line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (!len2) return { x: a.x, y: a.y };
    return add(a, mul(d, dot(sub(p, a), d) / len2));
  }

  /**
   * The drawing's nearest point on a line: the same foot, except that a point
   * within sqrt(0.1) of the line's first end a is returned untouched. That
   * tiny shortcut is the applet helper's own; away from a vertex it never
   * changes a foot, and at a vertex the returned point is a true foot anyway.
   */
  function nearestPoint(p, a, b) {
    const d = sub(p, a);
    if (dot(d, d) < 0.1) return { x: p.x, y: p.y };
    return foot(p, a, b);
  }

  /** Intersection of line(a,b) with line(c,d), or null when they are parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a);
    const s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /**
   * Signed distance from p to the line through a and b, positive on the same
   * side as `opposite` (the third vertex of the triangle). Inside the
   * triangle all three signed distances are positive; outside, at least one
   * is negative, and the signed three still add up to the altitude.
   */
  function signedDistance(p, a, b, opposite) {
    const len = dist(a, b) || 1;
    let n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
    if (dot(sub(opposite, a), n) < 0) n = { x: -n.x, y: -n.y };
    return dot(sub(p, a), n);
  }

  /* ------------------------------------------------------- the fixed triangle */
  /*
   * Vertices in drawing order V[0], V[1], V[2]: angles -90 degrees, then two
   * steps of -120 degrees about the centre. The labels on the drawing are
   * V[0] = C (top), V[1] = A (bottom left), V[2] = B (bottom right).
   */
  const V = [0, 1, 2].map((i) => {
    const angle = -Math.PI / 2 - ((2 * Math.PI) / 3) * i;
    return {
      x: CENTER.x + RADIUS * Math.cos(angle),
      y: CENTER.y + RADIUS * Math.sin(angle),
    };
  });
  const C_TOP = V[0];
  const A_LEFT = V[1];
  const B_RIGHT = V[2];
  const START_P = {
    x: (7 * V[0].x + V[1].x) / 8,
    y: Math.floor((HEIGHT * 2) / 3),
  };

  /* ------------------------------------------------------------- positions */

  /** The opening picture: names and statement on, hint off. */
  function start(options) {
    const o = options || {};
    const state = {
      P: clampPoint(START_P),
      showNames: true,
      showStatement: true,
      showHint: false,
      moves: 0,
      explored: false,
    };
    if (o.P && finite(o.P)) state.P = clampPoint(o.P);
    for (const key of OPTION_KEYS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /**
   * Horizontal shift of the copied triangle. A point 200 units to the right
   * of P gives the horizontal line through P; where it meets BC, shifted by
   * that much in x, is P itself on the copy's B'C' side.
   */
  function computeShift(P) {
    const far = { x: P.x + 200, y: P.y };
    const hit = lineIntersection(P, far, V[0], V[2]);
    return hit ? hit.x - P.x : NaN;
  }

  /** The whole construction at a position. */
  function compute(state) {
    const P = state.P;
    if (!finite(P)) return { degenerate: true };
    // Feet in drawing order: to CA, to AB, to BC.
    const Hb = nearestPoint(P, V[0], V[1]);
    const Hc = nearestPoint(P, V[1], V[2]);
    const Ha = nearestPoint(P, V[2], V[0]);
    const feet = { a: Ha, b: Hb, c: Hc };
    const distances = {
      a: dist(P, Ha),
      b: dist(P, Hb),
      c: dist(P, Hc),
    };
    const signed = {
      a: signedDistance(P, B_RIGHT, C_TOP, A_LEFT),
      b: signedDistance(P, C_TOP, A_LEFT, B_RIGHT),
      c: signedDistance(P, A_LEFT, B_RIGHT, C_TOP),
    };
    const signedSum = signed.a + signed.b + signed.c;
    const inside = signed.a >= -1e-9 && signed.b >= -1e-9 && signed.c >= -1e-9;

    const shift = computeShift(P);
    if (!Number.isFinite(shift)) return { degenerate: true };
    const W = V.map((v) => ({ x: v.x - shift, y: v.y }));
    const far = { x: P.x + 200, y: P.y };
    const S = lineIntersection(P, far, W[0], W[1]);
    if (!S) return { degenerate: true };
    const Q = { x: W[0].x, y: P.y };
    const L = nearestPoint(Hb, W[0], W[1]);

    return {
      degenerate: false,
      feet,
      feetArray: [Hb, Hc, Ha],
      distances,
      sum: distances.a + distances.b + distances.c,
      signed,
      signedSum,
      inside,
      altitude: ALTITUDE,
      side: SIDE,
      shift,
      shifted: { A: W[1], B: W[2], C: W[0] },
      shiftedArray: W,
      S,
      Q,
      L,
      lengths: {
        CpQ: dist(W[0], Q),
        PL: dist(P, L),
        PbL: dist(Hb, L),
        Pc: distances.c,
        Pa: distances.a,
        Pb: distances.b,
      },
    };
  }

  /** Signed area twice over, with sign following the vertex order. */
  function twiceArea(a, b, c) {
    return cross(sub(b, a), sub(c, a));
  }

  /** Residuals behind the claims, for the logic test and the status line. */
  function residuals(state, g) {
    if (g.degenerate) return null;
    const P = state.P;
    const perFoot = (f, a, b) => Math.abs(dot(sub(P, f), sub(b, a))) / (dist(a, b) || 1);
    const areaOf = (a, b, c) => Math.abs(twiceArea(a, b, c)) / 2;
    const totalArea = areaOf(A_LEFT, B_RIGHT, C_TOP);
    const partsArea = areaOf(A_LEFT, B_RIGHT, P) + areaOf(B_RIGHT, C_TOP, P) + areaOf(C_TOP, A_LEFT, P);
    const W = g.shiftedArray;
    const footPL = foot(P, W[0], W[1]);
    const footPbL = foot(g.feet.b, W[0], W[1]);
    return {
      footPerp: Math.max(
        perFoot(g.feet.b, V[0], V[1]),
        perFoot(g.feet.c, V[1], V[2]),
        perFoot(g.feet.a, V[2], V[0]),
      ),
      signedSumError: Math.abs(g.signedSum - ALTITUDE),
      sumError: Math.abs(g.sum - ALTITUDE),
      areaError: Math.abs(partsArea - totalArea),
      areaExcess: partsArea - totalArea,
      sideSpread: Math.max(
        Math.abs(dist(V[0], V[1]) - SIDE),
        Math.abs(dist(V[1], V[2]) - SIDE),
        Math.abs(dist(V[2], V[0]) - SIDE),
      ),
      altitudeSpread: Math.max(
        Math.abs(dist(C_TOP, foot(C_TOP, A_LEFT, B_RIGHT)) - ALTITUDE),
        Math.abs(dist(A_LEFT, foot(A_LEFT, B_RIGHT, C_TOP)) - ALTITUDE),
        Math.abs(dist(B_RIGHT, foot(B_RIGHT, C_TOP, A_LEFT)) - ALTITUDE),
      ),
      pOnBpCp: dist(P, foot(P, W[2], W[0])),
      sOnCpAp: dist(g.S, foot(g.S, W[0], W[1])),
      psParallelAb: Math.abs(cross(sub(bRightMinusA(), { x: 0, y: 0 }), sub(g.S, P))) / (SIDE || 1),
      qFoot: Math.abs(g.Q.y - P.y) + Math.abs(dist(W[0], g.Q) - dist(W[0], foot(W[0], P, g.S))),
      lFootFromP: dist(g.L, footPL),
      lFootFromPb: dist(g.L, footPbL),
      collinearPPbL: Math.abs(cross(sub(g.feet.b, P), sub(g.L, P))) / ((dist(P, g.feet.b) + dist(P, g.L)) || 1),
      cpqMinusPl: Math.abs(g.lengths.CpQ - g.lengths.PL),
      pblMinusPa: Math.abs(g.lengths.PbL - g.lengths.Pa),
      chainInside: Math.max(
        Math.abs(g.lengths.CpQ + g.lengths.Pc - ALTITUDE),
        Math.abs(g.lengths.PL + g.lengths.Pc - ALTITUDE),
        Math.abs(g.lengths.PL - (g.distances.b + g.lengths.PbL)),
      ),
      chainTop: Math.abs(g.lengths.CpQ + g.lengths.Pc - ALTITUDE),
      chainSplit: Math.abs(g.lengths.PL - (g.distances.b + g.lengths.PbL)),
    };
  }

  function bRightMinusA() {
    return sub(B_RIGHT, A_LEFT);
  }

  /* ----------------------------------------------------------- moves / demo */

  /**
   * Moves a player can make: drag P (anywhere on the board, inside the
   * triangle or not), tick a box, or reset. The hint box is only available
   * while the statement box is on, as in the drawing's own panel.
   */
  function legalMoves(state) {
    const moves = [{ type: "point", name: "P", point: state.P }];
    for (const key of OPTION_KEYS) {
      if (key === "showHint" && !state.showStatement) continue;
      moves.push({ type: "option", key, value: !state[key] });
    }
    moves.push({ type: "reset" });
    return moves;
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (m.name !== "P" || !finite(m.point)) return null;
      next = { ...state, P: clampPoint(m.point) };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      if (m.key === "showHint" && !state.showStatement) return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = { ...start(), P: clampPoint(START_P) };
      for (const key of OPTION_KEYS) next[key] = state[key];
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as played once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, SIDE, ALTITUDE, CENTER, RADIUS, START_P, OPTION_KEYS,
    V, A: A_LEFT, B: B_RIGHT, C: C_TOP,
    add, sub, mul, dot, cross, dist, finite, foot, nearestPoint,
    lineIntersection, signedDistance, twiceArea,
    start, computeShift, compute, residuals, legalMoves, move, result,
  };
})();
