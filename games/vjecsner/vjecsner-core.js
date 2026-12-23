"use strict";

/*
 * Paul Vjecsner's sliding angle trisection.
 *
 * B is the corner of the angle to be cut. A is a point on one side of the
 * angle and M is a point that slides in the plane (in use it is brought onto
 * the other side, the ray from B through M). Two points are built from A, B
 * and M:
 *
 *   D is where the ray from A through M meets the circle centred at A with
 *      radius AB, so AD = AB and A, D, M are collinear with D on the M side
 *      of A;
 *   C is the second meeting of the circle centred at D with radius DB with
 *      the line BM (the first meeting is B itself), so DC = DB and C, B, M
 *      are collinear.
 *
 * Slide M until it meets C. Then DM = DB as well, triangles ABD and BDM are
 * isosceles, and the exterior-angle theorem gives AB D = 2 * DBC at the
 * corner B, i.e. the ray BD cuts angle ABC in the ratio 2 : 1 -- provided D
 * lies between A and M and BD lies inside angle ABC. Those two side
 * conditions are part of the construction, not decoration: meetings that
 * break them do not trisect, and for angles of 135 degrees or more no
 * meeting on the ray BM exists at all except the collapsed M = B.
 *
 * The opening picture uses the fractions of the original 400 x 300 board,
 * scaled to this board: A at (width/8, height/3), B at (width/5, 4*height/5)
 * and M at (4*width/5, 4*height/5). Angles are labelled 2 and 1 at B when
 * the marks meet and the split really is 2 : 1.
 *
 * This file is the logic only: no document, no window, no storage. It
 * defines one global, VjecsnerCore.
 */
const VjecsnerCore = (() => {
  const WIDTH = 360;
  const HEIGHT = 240;
  const GAP_TOL = 1;            // M and C count as meeting below this gap
  const EPS = 1e-9;
  const HANDLES = ["A", "B", "M"];
  const OPTION_KEYS = ["showNames"];
  const START = {
    A: { x: WIDTH / 8, y: HEIGHT / 3 },          // (45, 80)
    B: { x: WIDTH / 5, y: (4 * HEIGHT) / 5 },    // (72, 192)
    M: { x: (4 * WIDTH) / 5, y: (4 * HEIGHT) / 5 }, // (288, 192)
  };

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const clampPoint = (p) => ({
    x: round(clamp(p.x, 8, WIDTH - 8)),
    y: round(clamp(p.y, 8, HEIGHT - 8)),
  });

  /** Angle at v between the rays to p and q, in radians in [0, PI]. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (!la || !lb) return 0;
    return Math.acos(clamp(dot(a, b) / (la * lb), -1, 1));
  }

  const deg = (radians) => (radians * 180) / Math.PI;

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    const len = dist(a, b);
    return len < 1e-12 ? dist(p, a) : Math.abs(cross(sub(b, a), sub(p, a))) / len;
  }

  /* ------------------------------------------------------------- positions */

  /** The opening picture, with the points and switches placed by options. */
  function start(options) {
    const o = options || {};
    const state = {
      A: copy(START.A),
      B: copy(START.B),
      M: copy(START.M),
      showNames: true,
      moves: 0,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) state[name] = clampPoint(o[name]);
    }
    for (const key of OPTION_KEYS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /** The moves a player can make: drag A, B or M, tick the switch, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: copy(state[name]) })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = { ...state, [m.name]: clampPoint(m.point) };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = { ...start(), showNames: state.showNames };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1 };
  }

  /* ------------------------------------------------------------ the figure */

  /**
   * D and C for a position, by the construction at the top of this file.
   * The ray from A through M meets its circle at A + (AB/AM)(M-A). The line
   * BM meets the circle centred at D first at B; writing a point on BM as
   * B + s*(unit vector towards M), the other meeting has
   * s = 2 * (D-B) . (unit vector towards M) -- the chord formula.
   */
  function compute(state) {
    const A = state && state.A, B = state && state.B, M = state && state.M;
    if (!finite(A) || !finite(B) || !finite(M)) {
      return { valid: false, reason: "invalid", A, B, M };
    }
    const rAB = dist(A, B);
    if (rAB < EPS) return { valid: false, reason: "AB", A: copy(A), B: copy(B), M: copy(M) };
    const am = dist(A, M);
    if (am < EPS) return { valid: false, reason: "AM", A: copy(A), B: copy(B), M: copy(M), rAB };
    const bm = dist(B, M);
    if (bm < EPS) return { valid: false, reason: "BM", A: copy(A), B: copy(B), M: copy(M), rAB, bm };
    const D = add(A, mul(sub(M, A), rAB / am));
    const rDB = dist(D, B);
    if (rDB < EPS) {
      return { valid: false, reason: "DB", A: copy(A), B: copy(B), M: copy(M), D, rAB, bm };
    }
    const vh = mul(sub(M, B), 1 / bm);
    const s = 2 * dot(sub(D, B), vh);
    const C = add(B, mul(vh, s));
    const gap = dist(M, C);
    const finished = gap < GAP_TOL;

    const angles = {
      ABC: angleAt(B, A, C),  // the whole angle at B
      ABD: angleAt(B, A, D),  // between BA and BD, labelled 2 when it trisects
      DBC: angleAt(B, D, C),  // between BD and BC, labelled 1 when it trisects
      ADB: angleAt(D, A, B),  // base angle of the isosceles triangle ABD
      BDM: angleAt(D, B, M),  // exterior (or interior) angle at D
      BAD: angleAt(A, B, D),
      DMB: angleAt(M, D, B),  // base angle of the isosceles triangle BDM at a meeting
    };
    // D between A and M, with A-D-M in that order on the ray.
    const between = am > rAB + EPS && dot(sub(D, A), sub(M, A)) > 0;
    // BD inside the angle ABC: the two pieces add up to the whole.
    const inside = Math.abs(angles.ABC - angles.ABD - angles.DBC) < 1e-9;
    const trisects = finished && between && inside &&
      Math.abs(angles.ABD - 2 * angles.DBC) < 0.02 &&
      Math.abs(angles.ABC - 3 * angles.DBC) < 0.02;

    return {
      valid: true, reason: null,
      A: copy(A), B: copy(B), M: copy(M), C, D,
      rAB, rDB, am, bm, s, gap, finished, between, inside, trisects,
      angles,
    };
  }

  /** "done" when M and C have met, otherwise the game goes on. */
  function result(state) {
    const g = compute(state);
    return g.valid && g.finished ? "done" : null;
  }

  /** How far each defining property is from holding exactly (0 is perfect). */
  function residuals(g) {
    if (!g || !g.valid) return null;
    return {
      ADvsAB: Math.abs(dist(g.A, g.D) - g.rAB),
      DCvsDB: Math.abs(dist(g.D, g.C) - g.rDB),
      DBvsRadiusD: Math.abs(dist(g.D, g.B) - g.rDB),
      ConBM: distanceToLine(g.C, g.B, g.M),
      DonAM: distanceToLine(g.D, g.A, g.M),
      gap: g.gap,
      angleSum: Math.abs(g.angles.ABC - g.angles.ABD - g.angles.DBC),
      abdVs2dbc: Math.abs(g.angles.ABD - 2 * g.angles.DBC),
      abcVs3dbc: Math.abs(g.angles.ABC - 3 * g.angles.DBC),
    };
  }

  return {
    WIDTH, HEIGHT, GAP_TOL, HANDLES, OPTION_KEYS, START,
    copy, add, sub, mul, dot, cross, dist, clamp, finite, clampPoint,
    angleAt, deg, distanceToLine,
    start, legalMoves, move, compute, result, residuals,
  };
})();
