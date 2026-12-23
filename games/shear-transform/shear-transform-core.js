"use strict";

/*
 * Shear Transform — the quadrilateral butterfly of Alexander Bogomolny's
 * ShearTransform applet (page credits Jack D'Aurizio for the observation).
 *
 * A convex quadrilateral ABCD has diagonals AC and BD meeting at I. Through I
 * pass two lines: one cuts AB at E and CD at F, the other cuts DA at G and BC
 * at H. M = EG ∩ AC and N = FH ∩ AC, and the butterfly equality is
 *     1/IM - 1/IA = 1/IN - 1/IC.
 * A shear parallel to AC moves every point by a distance proportional to its
 * signed distance from AC. Since I, M, N, A and C lie on AC, they do not move,
 * so the equality is unchanged. That reduces the theorem to the case where
 * the diagonals are perpendicular.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, So the page loads it with a plain <script>
 * and porting/check-shear-transform.mjs loads it in Node. Positions are plain
 * data in the applet's 400 x 300 board units; functions return new states.
 */
const ShearTransformCore = (() => {
  // The applet's ShearTransformPanel: scrollbar -100 .. 110, value 0,
  // visible amount 10; PerformShear receives value / 100.
  const SHEAR_MIN = -100;
  const SHEAR_MAX = 110;
  const SHEAR_STEP = 1;
  const DEFAULT_WIDTH = 400;
  const DEFAULT_HEIGHT = 300;

  // StorePoints keeps these six points; the shear always measures from them.
  const SHEAR_POINTS = ["B", "D", "E", "F", "G", "H"];
  const SIDES = {
    E: ["A", "B"],
    F: ["C", "D"],
    G: ["D", "A"],
    H: ["B", "C"],
  };
  const HANDLES = ["A", "B", "C", "D", "E", "F", "G", "H"];

  const copy = (p) => ({ x: p.x, y: p.y });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /* GeoSDoub.Intersect: the four endpoint lines, with the applet's guard that
   * a near-parallel pair (|det| <= 1) produces NaN rather than a huge point. */
  function intersect(p, q, r, s) {
    const d1 = p.y - q.y;
    const d2 = q.x - p.x;
    const c1 = p.x * q.y - p.y * q.x;
    const d3 = r.y - s.y;
    const d4 = s.x - r.x;
    const c2 = r.x * s.y - r.y * s.x;
    const det = d1 * d4 - d3 * d2;
    if (Math.abs(det) <= 1) return { x: NaN, y: NaN };
    return { x: (d2 * c2 - d4 * c1) / det, y: (c1 * d3 - c2 * d1) / det };
  }

  /* DoubLine.CreateMidPoint(t) = first*t + second*(1-t). */
  function mix(first, second, t) {
    return {
      x: first.x * t + second.x * (1 - t),
      y: first.y * t + second.y * (1 - t),
    };
  }

  /* GeoSDoub.FindOrientation(p, a, c): +1 when c is to the left of p->a. */
  function orientation(p, a, c) {
    const cross = (a.x - p.x) * (c.y - p.y) - (a.y - p.y) * (c.x - p.x);
    return cross > 0 ? 1 : -1;
  }

  /* GeoSDoub.NearestPoint(p, a, c), including the 0.1 short-circuit. */
  function nearest(p, a, c) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /* DoubLine.UpdateMidPoint(p), whose m_T is 0 at the second endpoint and 1
   * at the first; m_PointInSegment is true, so the parameter is clamped. */
  function sideParam(first, second, p) {
    const ux = first.x - second.x;
    const uy = first.y - second.y;
    const len2 = ux * ux + uy * uy;
    if (!len2) return 0;
    const t = -((ux * (second.x - p.x) + uy * (second.y - p.y)) / len2);
    return clamp(t, 0, 1);
  }

  function diagonalCross(state) {
    return intersect(state.A, state.C, state.B, state.D);
  }

  /* RedefineE/F/G/H: the two butterfly lines must pass through I. */
  function redefine(state, name) {
    let p;
    if (name === "E") p = intersect(state.F, state.I, state.A, state.B);
    else if (name === "F") p = intersect(state.E, state.I, state.C, state.D);
    else if (name === "G") p = intersect(state.H, state.I, state.A, state.D);
    else p = intersect(state.G, state.I, state.B, state.C);
    state[name] = p;
    const [first, second] = SIDES[name];
    state["coef" + name] = 1 - sideParam(state[first], state[second], p);
    return state;
  }

  /* UpdateE/F/G/H put a point back on its side using the stored coefficient. */
  function updateOnSide(state, name) {
    const [first, second] = SIDES[name];
    const t = 1 - state["coef" + name];
    state[name] = mix(state[first], state[second], t);
  }

  function storePoints(state) {
    for (const name of SHEAR_POINTS) state.secret[name] = copy(state[name]);
  }

  /** The starting picture, with the applet's integer board divisions. */
  function start(options) {
    const o = options || {};
    const width = Math.max(120, Math.trunc(o.width === undefined ? DEFAULT_WIDTH : o.width));
    const height = Math.max(120, Math.trunc(o.height === undefined ? DEFAULT_HEIGHT : o.height));
    const A = { x: Math.trunc(width * 1 / 10), y: Math.trunc(height * 11 / 20) };
    const B = { x: Math.trunc(width * 2 / 4), y: Math.trunc(height * 1 / 10) };
    const C = { x: Math.trunc(width * 9 / 10), y: Math.trunc(height * 9 / 20) };
    const D = { x: Math.trunc(width * 3 / 5), y: Math.trunc(height * 9 / 10) };
    const state = {
      width, height, A, B, C, D,
      E: copy(A), F: copy(A), G: copy(A), H: copy(A),
      coefE: 0.6, coefF: 1, coefG: 1, coefH: 0.5,
      I: intersect(A, C, B, D),
      shear: 0,
      secret: {},
      names: o.showNames !== undefined ? !!o.showNames : o.show === undefined || o.show === "1",
      guides: !!o.showGuides,
      explored: false,
    };
    updateOnSide(state, "E");
    updateOnSide(state, "H");
    redefine(state, "F");
    redefine(state, "G");
    storePoints(state);
    return state;
  }

  function clone(state) {
    const next = { ...state, secret: {} };
    for (const name of HANDLES) next[name] = copy(state[name]);
    next.I = copy(state.I);
    for (const name of SHEAR_POINTS) next.secret[name] = copy(state.secret[name]);
    return next;
  }

  /* ShearOnePoint, exactly as the bytecode: the offset is measured from the
   * stored point but the side (the sign) from the point's current position. */
  function shearOne(p, stored, delta, state) {
    const { A, C } = state;
    const foot = nearest(stored, A, C);
    const d = dist(stored, foot);
    const parallel = { x: stored.x + 100 * (A.x - C.x), y: stored.y + 100 * (A.y - C.y) };
    const len = dist(parallel, stored);
    const side = orientation(p, A, C);
    p.x += delta * side * (parallel.x - stored.x) / len * d;
    p.y += delta * side * (parallel.y - stored.y) / len * d;
  }

  /** PerformShear: the slider's raw integer becomes a value in [-1, 1.1]. */
  function shear(state, rawValue) {
    const next = clone(state);
    const value = clamp(rawValue, SHEAR_MIN, SHEAR_MAX) / 100;
    const delta = value - next.shear;
    if (delta !== 0) {
      for (const name of SHEAR_POINTS) shearOne(next[name], next.secret[name], delta, next);
      next.shear = value;
      next.I = diagonalCross(next);
      next.explored = true;
    }
    return next;
  }

  /* UpgradePoints from the bytecode: dragging a vertex keeps the coefficient
   * of the two points on the adjacent sides and redefines the other two. */
  const AFTER_VERTEX = {
    A: { update: ["E", "G"], redefine: ["F", "H"] },
    B: { update: ["H", "E"], redefine: ["F", "G"] },
    C: { update: ["H", "F"], redefine: ["E", "G"] },
    D: { update: ["F", "G"], redefine: ["E", "H"] },
  };
  const AFTER_SIDE = { E: "F", F: "E", G: "H", H: "G" };

  /** Drag one of the eight points; side points stay on their side. */
  function drag(state, name, target) {
    if (HANDLES.indexOf(name) < 0 || !target) return state;
    const next = clone(state);
    const p = {
      x: clamp(target.x, 0, next.width),
      y: clamp(target.y, 0, next.height),
    };
    if (SIDES[name]) {
      const [firstKey, secondKey] = SIDES[name];
      const first = next[firstKey];
      const second = next[secondKey];
      const t = sideParam(first, second, p);
      next[name] = mix(first, second, t);
      next["coef" + name] = 1 - t;
      next.I = diagonalCross(next);
      redefine(next, AFTER_SIDE[name]);
    } else {
      next[name] = p;
      next.I = diagonalCross(next);
      for (const u of AFTER_VERTEX[name].update) updateOnSide(next, u);
      for (const r of AFTER_VERTEX[name].redefine) redefine(next, r);
    }
    storePoints(next);
    next.explored = true;
    return next;
  }

  function setOption(state, name, value) {
    if (name !== "names" && name !== "guides") return state;
    const next = clone(state);
    next[name] = !!value;
    next.explored = true;
    return next;
  }

  /* The butterfly measurement. Distances along AC are ordinary unsigned
   * distances, which is what the page's 1/IM - 1/IA notation means here. */
  function geometry(state) {
    const I = intersect(state.A, state.C, state.B, state.D);
    const M = intersect(state.E, state.G, state.A, state.C);
    const N = intersect(state.H, state.F, state.A, state.C);
    const dx = state.C.x - state.A.x;
    const dy = state.C.y - state.A.y;
    const len = Math.hypot(dx, dy);
    const param = (p) => ((p.x - state.A.x) * dx + (p.y - state.A.y) * dy) / (len * len);
    const along = (p, q) => Math.abs(param(p) - param(q)) * len;
    const IA = along(I, state.A);
    const IM = along(I, M);
    const IN = along(I, N);
    const IC = along(I, state.C);
    const lhs = 1 / IM - 1 / IA;
    const rhs = 1 / IN - 1 / IC;
    return {
      I, M, N, IA, IM, IN, IC, lhs, rhs, difference: lhs - rhs,
      direction: { x: dx, y: dy },
    };
  }

  /** "done" once the player has explored; an illustration has no win/loss. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    start, clone, shear, drag, setOption, geometry, result,
    intersect, mix, orientation, nearest, sideParam, copy,
    SHEAR_MIN, SHEAR_MAX, SHEAR_STEP, HANDLES, SIDES, SHEAR_POINTS,
  };
})();
