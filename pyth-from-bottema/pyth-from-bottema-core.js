"use strict";

/*
 * PythFromBottema — the geometry behind Alexander Bogomolny's Java applet
 * PythFromBottema (cut-the-knot.org/pythagoras/PythFromBottema.shtml; the live
 * page still embeds the applet). Only C can be dragged: it glides around the
 * circle with diameter AB, so ABC is always right-angled at C.
 *
 * The applet's Compute() turns C about A by sign(C.y - O.y) * 90 degrees to
 * get A', turns C about B by the opposite angle to get B', and takes M as the
 * midpoint of A'B'. Bottema's theorem says M is one of two fixed points (one
 * for each semicircle), that AMB is a right isosceles triangle with apex M,
 * and that C lies on A'B'. With AA' = AC and BB' = BC, the area identity
 * Area(AA'C) + Area(BB'C) = 2 Area(AMB) becomes a²/2 + b²/2 = c²/2.
 *
 * Everything here is transcribed from PythFromBottemaCanvas.init/Compute and
 * GeoSDoub.Rotate, including the two quirks: the circle radius is half the
 * *horizontal* span (B.x - A.x)/2, and the M name is hidden whenever C is
 * within 10 units of M. The checkboxes "names" and "extra" are both off at
 * the start. There is no win or loss: the picture is done once explored.
 *
 * This file is the logic only: no document, no window, no storage, one
 * global. Positions are plain data so the page and the tutor can share them.
 */

const PythFromBottemaCore = (() => {
  // The page embeds the applet at 450x400. Its BorderLayout gives 10px to
  // CTKImprint1 and 22px to the checkbox panel, leaving a 450x368 canvas.
  // init(): x = width/3, y = height/2 (Java integer division),
  // A = (x, height-y), B = (width-x, height-y), O = midpoint, r = (B.x-A.x)/2,
  // C = (O.x, O.y - r).
  const WIDTH = 450;
  const HEIGHT = 368;
  const X = Math.floor(WIDTH / 3);
  const Y = Math.floor(HEIGHT / 2);
  const A0 = { x: X, y: HEIGHT - Y };
  const B0 = { x: WIDTH - X, y: HEIGHT - Y };
  const O0 = { x: (A0.x + B0.x) / 2, y: (A0.y + B0.y) / 2 };
  const R0 = (B0.x - A0.x) / 2;
  const C0 = { x: O0.x, y: O0.y - R0 };
  const HANDLE = "C";
  const OPTIONS = ["names", "extra"];
  const LABEL_GAP = 10;            // ShowNames hides M when Dist(C,M) <= 10
  const HALF_PI = Math.PI / 2;
  const EPS = 1e-12;

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.Rotate(p,q,angle,flag): turn q about p by flag*angle. */
  function rotate(p, q, angle, flag) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle) * flag;
    return {
      x: p.x + cs * (q.x - p.x) - sn * (q.y - p.y),
      y: p.y + sn * (q.x - p.x) + cs * (q.y - p.y),
    };
  }

  /** CTKMoveableDoub.UpdateLocation with RestrictToCircle: radial snapping. */
  function project(p, state) {
    if (!finite(p) || !state || !finite(state.O) || !(state.radius > 0)) return null;
    const dx = p.x - state.O.x, dy = p.y - state.O.y;
    const len = Math.hypot(dx, dy);
    if (!(len > EPS)) return null;
    return { x: state.O.x + (state.radius * dx) / len, y: state.O.y + (state.radius * dy) / len };
  }

  /** The position a fresh picture starts from; explicit points are for tests. */
  function start(options) {
    const o = options || {};
    const A = finite(o.A) ? copy(o.A) : copy(A0);
    const B = finite(o.B) ? copy(o.B) : copy(B0);
    const O = midpoint(A, B);
    const radius = (B.x - A.x) / 2;
    const base = { A, B, O, radius };
    const C = finite(o.C) ? (project(o.C, base) || copy(C0)) : copy(C0);
    return {
      A, B, O, radius, C,
      names: o.names === true,
      extra: o.extra === true,
      moves: 0,
      explored: false,
      last: "start",
    };
  }

  /** The moves a player can make: one handle, two checkbox toggles, reset. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      { type: "point", name: HANDLE, point: copy(state.C) },
      { type: "toggle", option: "names" },
      { type: "toggle", option: "extra" },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    const next = { ...state, A: copy(state.A), B: copy(state.B), C: copy(state.C) };
    if (m.type === "point") {
      if (m.name !== HANDLE) return null;
      const p = project(m.point, state);
      if (!p) return null;
      next.C = p;
      next.last = "point";
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.option)) return null;
      next[m.option] = !state[m.option];
      next.last = m.option;
    } else if (m.type === "reset") {
      // Only C is reset here; the original applet has no reset at all, and
      // the new button keeps whichever checkboxes the player has ticked.
      next.C = copy(C0);
      next.last = "reset";
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** An illustration has no win or loss; it is done once explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The whole construction at one position, in board units. */
  function compute(state) {
    if (!state || !finite(state.A) || !finite(state.B) || !finite(state.C)) return null;
    const { A, B, C, O, radius } = state;
    // Compute(): sign = C.y > O.y ? +1 : -1; the equality counts as -1.
    const sign = C.y > O.y ? 1 : -1;
    const Ap = rotate(A, C, HALF_PI, sign);
    const Bp = rotate(B, C, HALF_PI, -sign);
    const M = midpoint(Ap, Bp);
    const segments = [
      { name: "AB", a: A, b: B, cls: "base", extra: false },
      { name: "AC", a: A, b: C, cls: "leg", extra: false },
      { name: "BC", a: B, b: C, cls: "leg", extra: false },
      { name: "AA'", a: A, b: Ap, cls: "flank", extra: false },
      { name: "BB'", a: B, b: Bp, cls: "flank", extra: false },
      { name: "A'B'", a: Ap, b: Bp, cls: "bottema", extra: false },
      { name: "MA", a: M, b: A, cls: "extra", extra: true },
      { name: "MB", a: M, b: B, cls: "extra", extra: true },
    ];
    return {
      A, B, C, O, radius, sign, Ap, Bp, M, segments,
      showNameM: dist(C, M) > LABEL_GAP,
      circle: { center: O, radius },
    };
  }

  function angleAt(vertex, p, q) {
    const u = sub(p, vertex), v = sub(q, vertex);
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (!(nu > EPS) || !(nv > EPS)) return NaN;
    const c = dot(u, v) / (nu * nv);
    return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
  }

  function triangleArea(a, b, c) {
    return Math.abs(cross(sub(b, a), sub(c, a))) / 2;
  }

  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    return len > EPS ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
  }

  /** Independent measurements, used by the status line and the logic test. */
  function facts(state) {
    const g = compute(state);
    if (!g) return null;
    const { A, B, C, O, Ap, Bp, M } = g;
    const AC = dist(A, C), BC = dist(B, C), AB = dist(A, B);
    const areaSum = triangleArea(A, Ap, C) + triangleArea(B, Bp, C);
    const twiceAMB = 2 * triangleArea(A, M, B);
    const scale = Math.max(1, AB);
    return {
      AC, BC, AB, OM: dist(O, M), MA: dist(M, A), MB: dist(M, B),
      AAp: dist(A, Ap), BBp: dist(B, Bp), ApC: dist(Ap, C), BpC: dist(Bp, C),
      angleC: angleAt(C, A, B), angleACA: angleAt(C, A, Ap),
      angleBCB: angleAt(C, B, Bp), angleA: angleAt(A, C, Ap),
      angleB: angleAt(B, C, Bp), angleAMB: angleAt(M, A, B),
      collinear: distanceToLine(C, Ap, Bp) / scale,
      parallelAAp: Math.abs(cross(sub(Ap, A), sub(C, B))) / (scale * scale),
      parallelBBp: Math.abs(cross(sub(Bp, B), sub(C, A))) / (scale * scale),
      rightC: Math.abs(cross(sub(A, C), sub(B, C))) / (AC * BC || 1),
      rightA: Math.abs(cross(sub(Ap, A), sub(C, A))) / (AC * AC || 1),
      rightB: Math.abs(cross(sub(Bp, B), sub(C, B))) / (BC * BC || 1),
      rightM: Math.abs(cross(sub(A, M), sub(B, M))) /
        (dist(M, A) * dist(M, B) || 1),
      areaSum, twiceAMB,
      areaResidual: Math.abs(areaSum - twiceAMB) / (scale * scale),
      pythResidual: Math.abs(AC * AC + BC * BC - AB * AB) / (scale * scale),
      OMResidual: Math.abs(dist(O, M) - AB / 2) / scale,
      MExpected: { x: O.x, y: O.y + (g.sign < 0 ? -g.radius : g.radius) },
      collinearCM: distanceToLine(Ap, C, M) / scale + distanceToLine(Bp, C, M) / scale,
      showNameM: g.showNameM,
      sign: g.sign,
    };
  }

  return {
    WIDTH, HEIGHT, C0, A0, B0, O0, R0, HANDLE, OPTIONS, LABEL_GAP,
    start, legalMoves, move, result, compute, facts, project, rotate,
    copy, finite, dist, midpoint, sub, dot, cross, angleAt, triangleArea,
  };
})();
