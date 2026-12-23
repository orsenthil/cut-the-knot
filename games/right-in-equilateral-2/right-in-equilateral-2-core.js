"use strict";

/*
 * Right Angle in an Equilateral Triangle II: the geometry of Alexander
 * Bogomolny's applet RightInEquilateral2
 * (cut-the-knot.org/Curriculum/Geometry/RightInEquilateral2.shtml).
 *
 * ABC is equilateral. A parallel to AC meets AB at P and BC at M, so BMP is
 * equilateral too. D is the centre of BMP and E the midpoint of CP. The
 * triangle ADE always has angles 30, 60 and 90 degrees. The hint draws a copy
 * CQN of BMP (BMP given a half turn about E) with centre F: E is the midpoint
 * of DF, and a 60 degree turn about A takes AD to AF.
 *
 * The applet fixes A, B and C (circle of radius min(width, height) / 4 about
 * the middle of the canvas, at 30, 150 and 270 degrees, y pointing down), starts
 * P at DoubLine.CreateMidPoint(0.3) = 0.3 A + 0.7 B, and lets the player drag P
 * along the whole line AB, with the pointer kept 3 px inside the canvas. The
 * page embeds it at 500 by 500; the checkbox row and imprint took a little of
 * that height in a browser, which only changes the scale.
 *
 * Here u = BP / BA, positive towards A: u = 0 is P = B, u = 1 is P = A.
 *
 * Logic only: no document, no window, no storage. Defines one global,
 * RightInEquilateral2Core. Positions are plain data.
 */
const RightInEquilateral2Core = (() => {
  const WIDTH = 500;
  const HEIGHT = 500;
  const EDGE = 3;                 // VerifyPoint's drag margin
  const START_U = 0.3;
  const OPTION_KEYS = ["showNames", "showHint"];

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const centroid = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v, k) => Math.round(v * k) / k;

  /** The angle at v between the rays to p and q, in degrees, or null if a ray has no length. */
  function angleAt(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
    if (la < 1e-9 || lb < 1e-9) return null;
    return Math.atan2(Math.abs(a.x * b.y - a.y * b.x), dot(a, b)) * 180 / Math.PI;
  }

  /** The applet's init(): A lower right, B lower left, C on top. */
  function vertices() {
    const r = Math.floor(Math.min(WIDTH, HEIGHT) / 4);
    return [0, 1, 2].map((i) => {
      const a = Math.PI / 6 + i * 2 * Math.PI / 3;
      return { x: WIDTH / 2 + r * Math.cos(a), y: HEIGHT / 2 + r * Math.sin(a) };
    });
  }

  const [A, B, C] = vertices();

  const pointAt = (u) => ({ x: B.x + (A.x - B.x) * u, y: B.y + (A.y - B.y) * u });
  const fraction = (p) => dot(sub(p, B), sub(A, B)) / dot(sub(A, B), sub(A, B));

  /* AB is horizontal, so the pointer margin bounds how far P can slide. */
  const MIN_U = fraction({ x: EDGE, y: B.y });
  const MAX_U = fraction({ x: WIDTH - EDGE, y: B.y });

  /** VerifyPoint: keep the pointer inside the canvas. */
  const clampPointer = (p) => ({
    x: clamp(p.x, EDGE, WIDTH - EDGE),
    y: clamp(p.y, EDGE, HEIGHT - EDGE),
  });

  /** Where P goes for a pointer: clamped, then dropped square onto the line AB. */
  function drag(pointer) {
    if (!finite(pointer)) return null;
    return pointAt(clamp(fraction(clampPointer(pointer)), MIN_U, MAX_U));
  }

  /** The opening picture; options.u, showNames and showHint may be given. */
  function start(options) {
    const o = options || {};
    return {
      u: Number.isFinite(o.u) ? clamp(o.u, MIN_U, MAX_U) : START_U,
      showNames: typeof o.showNames === "boolean" ? o.showNames : true,
      showHint: typeof o.showHint === "boolean" ? o.showHint : false,
      moves: 0,
      explored: false,
    };
  }

  /** GeoSDoub.GetParallelTo(p, a, b): the point p + 100 (a - b). */
  const parallel = (p, a, b) => ({ x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) });

  /** GeoSDoub.Intersect: the lines pq and rs, NaN when the determinant is under 1. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * The whole picture for P = pointAt(u), following ComputeConfiguration.
   * Accepts any finite u, including ones beyond what a drag can reach.
   */
  function construct(u) {
    if (!Number.isFinite(u)) return null;
    const P = pointAt(u);
    const M = intersect(B, C, P, parallel(P, C, A));
    const E = midpoint(C, P);
    const D = centroid(B, P, M);
    const Q = { x: C.x + P.x - M.x, y: C.y + P.y - M.y };
    const N = intersect(C, parallel(C, A, B), Q, parallel(Q, B, C));
    const F = centroid(Q, N, C);
    return { u, A, B, C, P, M, D, E, N, Q, F };
  }

  /** The construction plus the angles and lengths the page talks about. */
  function compute(state) {
    const g = state ? construct(state.u) : null;
    if (!g) return null;
    const { P, M, D, E, N, Q, F } = g;
    return {
      ...g,
      angles: {
        DAE: angleAt(A, D, E), ADE: angleAt(D, A, E), AED: angleAt(E, A, D),
        ABD: angleAt(B, A, D), ACF: angleAt(C, A, F), DAF: angleAt(A, D, F),
      },
      lengths: {
        AB: dist(A, B), AC: dist(A, C),
        BM: dist(B, M), MP: dist(M, P), PB: dist(P, B),
        CQ: dist(C, Q), QN: dist(Q, N), NC: dist(N, C),
        CF: dist(C, F), DP: dist(D, P), BD: dist(B, D),
        AD: dist(A, D), AF: dist(A, F), DF: dist(D, F), AE: dist(A, E), DE: dist(D, E),
      },
    };
  }

  /**
   * The next position, or null if nothing would change or the move is not one
   * the picture knows. Moves: {type:"point", point} (a pointer position),
   * {type:"option", key, value} and {type:"reset"}.
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    let explores = true;
    if (m.type === "point") {
      const p = drag(m.point);
      if (!p) return null;
      const u = clamp(fraction(p), MIN_U, MAX_U);
      if (Math.abs(u - state.u) < 1e-9) return null;
      next = { ...state, u };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean" || state[m.key] === m.value) return null;
      next = { ...state, [m.key]: m.value };
      explores = m.key === "showHint"; // hiding the letters is not exploring
    } else if (m.type === "reset") {
      next = { ...start(), explored: state.explored };
      explores = false;
    } else {
      return null;
    }
    next.moves = state.moves + 1;
    next.explored = state.explored || explores;
    return next;
  }

  /** A picture has nothing to win: it counts as played once P or the hint has been used. */
  const result = (state) => (state && state.explored ? "done" : null);

  /** The position for the player's record and the tutor. */
  function position(state) {
    const g = compute(state);
    return {
      u: round(state.u, 10000),
      showNames: state.showNames,
      showHint: state.showHint,
      moves: state.moves,
      explored: state.explored,
      angles: { A: round(g.angles.DAE, 100), D: round(g.angles.ADE, 100), E: round(g.angles.AED, 100) },
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, START_U, MIN_U, MAX_U, OPTION_KEYS,
    dist, midpoint, angleAt, vertices, pointAt, fraction, clampPointer, drag,
    parallel, intersect, construct, compute, start, move, result, position,
  };
})();
