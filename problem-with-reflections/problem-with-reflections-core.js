"use strict";

/*
 * Problem With Reflections — the geometry behind Alexander Bogomolny's Java
 * applet ProblemWithReflections (cut-the-knot.org/Curriculum/Geometry/
 * ProblemWithReflections.shtml; the live page still embeds that applet).
 *
 * A point A sits inside an acute angle. Pick B on one side and C on the other.
 * Reflect A in the first side to A0 and in the second to A1. Because a point on
 * a mirror line is fixed by the reflection, AB = A0B and AC = A1C, so the trip
 * A -> B -> C -> A has the same length as the broken line A0 -> B -> C -> A1.
 * A broken line cannot be shorter than the straight segment A0A1, and it is
 * exactly that long when B and C lie where A0A1 crosses the two sides. That is
 * the minimum, and it does not depend on where A sits inside the angle.
 *
 * The applet has two draggable blue lines, each with two draggable ends and a
 * third blue handle slid along it with DoubLine.CreateMidPoint(Math.random()):
 * despite the name it starts at a random place on the segment, not its middle.
 * Dragging an end or a line recomputes that handle's parameter with
 * UpdateMidPoint() and clamps it to [0,1]. A is also placed randomly. Draw()
 * reflects A in both lines and paints A-A0, A-A1, A0-A1 (pink), A0-B and A1-C
 * (red), and the triangle A-B-C (blue). All of that is reproduced here.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, ProblemWithReflectionsCore, so the page loads it with a plain
 * <script> and porting/check-problem-with-reflections.mjs loads it in Node.
 * Every position is plain data and every function returns a new position.
 */
const ProblemWithReflectionsCore = (() => {
  // The applet's page embeds it at WIDTH=600, HEIGHT=450; init() puts one side
  // across the middle and one near-vertical through the middle, and A near
  // W/4 with a random upward jitter of floor((H/2)*(1+random())/4).
  const WIDTH = 600;
  const HEIGHT = 450;
  const EDGE = 2;                  // steps stay a little inside the canvas
  const EPS = 1e-9;
  const END_NAMES = ["P1a", "P2a", "P1b", "P2b"];
  const RIDER_NAMES = ["B", "C"];
  const HANDLES = ["A", "B", "C", ...END_NAMES];
  const SIDES = [
    { first: "P1a", second: "P2a", rider: "B", param: "tB" },
    { first: "P1b", second: "P2b", rider: "C", param: "tC" },
  ];
  const TOL = 1e-6;                // board units, for "B and C are lined up"

  /* ------------------------------------------------------- small utilities */

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, EDGE, WIDTH - EDGE),
      y: clamp(p.y, EDGE, HEIGHT - EDGE),
    };
  }

  /** Foot of the perpendicular from p onto the line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a), len2 = dot(d, d);
    if (!len2) return { x: a.x, y: a.y };
    return add(a, mul(d, dot(sub(p, a), d) / len2));
  }

  /** GeoSDoub.ReflectPointInLine: the mirror image of p in the line a-b. */
  function reflect(p, a, b) {
    return sub(mul(foot(p, a, b), 2), p);
  }

  /** DoubLine.CreateMidPoint(t): t*first + (1-t)*second. */
  function along(first, second, t) {
    return add(mul(first, t), mul(second, 1 - t));
  }

  /** The line's parameter for p; the applet clamps it to the segment [0,1]. */
  function parameter(p, first, second) {
    const d = sub(first, second), len2 = dot(d, d);
    if (!len2) return null;
    return clamp(-dot(d, sub(second, p)) / len2, 0, 1);
  }

  /** Intersection of two infinite lines, or null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  function side(s, i) {
    const def = SIDES[i];
    return { a: s[def.first], b: s[def.second], rider: s[def.rider], t: s[def.param] };
  }

  /** Restore each rider from its stored segment parameter. */
  function riders(s) {
    const next = { ...s };
    for (const def of SIDES) next[def.rider] = along(next[def.first], next[def.second], next[def.param]);
    return next;
  }

  /** UpdateMidPoint(): project the current rider onto a moved side. */
  function reproject(s, i) {
    const def = SIDES[i];
    const t = parameter(s[def.rider], s[def.first], s[def.second]);
    if (t === null) return null;
    const next = { ...s, [def.param]: t };
    next[def.rider] = along(next[def.first], next[def.second], t);
    return next;
  }

  /* ------------------------------------------------------------- positions */

  /**
   * A fresh picture. `jitter`, `tB` and `tC` are the applet's three
   * Math.random() calls, exposed so a test or a saved position can fix them.
   */
  function start(options) {
    const o = options || {};
    const jitter = Number.isFinite(o.jitter) ? clamp(o.jitter, 0, 0.999999999) : Math.random();
    const tB = Number.isFinite(o.tB) ? clamp(o.tB, 0, 1) : Math.random();
    const tC = Number.isFinite(o.tC) ? clamp(o.tC, 0, 1) : Math.random();
    const s = {
      P1a: { x: 10, y: HEIGHT / 2 },
      P2a: { x: WIDTH - 10, y: HEIGHT / 2 },
      P1b: { x: WIDTH / 2 - 20, y: 10 },
      P2b: { x: WIDTH / 2 + 20, y: HEIGHT - 10 },
      A: { x: WIDTH / 4, y: HEIGHT / 2 - Math.floor((HEIGHT / 2) * (1 + jitter) / 4) },
      tB, tC,
      showMirrors: o.showMirrors !== false,
      explored: false,
      moves: 0,
    };
    for (const name of END_NAMES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (finite(o.A)) s.A = clampPoint(o.A);
    return riders(s);
  }

  /** The whole construction at one position, in board units. */
  function compute(s) {
    const l0 = side(s, 0), l1 = side(s, 1);
    const A0 = reflect(s.A, l0.a, l0.b);
    const A1 = reflect(s.A, l1.a, l1.b);
    const vertex = intersect(l0.a, l0.b, l1.a, l1.b);
    const target = dist(A0, A1);                       // length of A0-A1
    const perimeter = dist(s.A, s.B) + dist(s.B, s.C) + dist(s.C, s.A);
    const broken = dist(A0, s.B) + dist(s.B, s.C) + dist(s.C, A1);
    const pBest = intersect(A0, A1, l0.a, l0.b);
    const qBest = intersect(A0, A1, l1.a, l1.b);
    const tBest = pBest ? parameter(pBest, l0.a, l0.b) : null;
    const uBest = qBest ? parameter(qBest, l1.a, l1.b) : null;
    const inSegments = tBest !== null && uBest !== null;
    const scale = Math.max(1, ...[s.A, s.B, s.C, A0, A1].map((p) =>
      Math.max(Math.abs(p.x), Math.abs(p.y))));

    // The rays bounding the angle that contains A. Each side's direction is
    // turned towards A if A lies on the negative side of that direction.
    let angle = NaN, radius = NaN, formula = NaN;
    if (vertex) {
      const away = sub(s.A, vertex);
      const pick = (a, b) => {
        const v = sub(b, a);
        const len = Math.hypot(v.x, v.y) || 1;
        const unit = { x: v.x / len, y: v.y / len };
        return dot(unit, away) < 0 ? mul(unit, -1) : unit;
      };
      const r0 = pick(l0.a, l0.b), r1 = pick(l1.a, l1.b);
      angle = Math.acos(clamp(dot(r0, r1), -1, 1));
      radius = dist(vertex, s.A);
      formula = 2 * radius * Math.sin(angle);
    }

    return {
      sides: [l0, l1], A0, A1, vertex, target, perimeter, broken,
      optimal: { B: pBest, C: qBest, tB: tBest, tC: uBest, inSegments },
      scale,
      gap: perimeter - target,
      onShortestPath: inSegments && Math.abs(perimeter - target) <= TOL * scale,
      angle, radius, formula,
      triangle: { A: s.A, B: s.B, C: s.C },
      mirrorLines: [
        { a: s.A, b: A0 }, { a: s.A, b: A1 }, { a: A0, b: A1 },
        { a: A0, b: s.B }, { a: A1, b: s.C },
      ],
    };
  }

  /** The moves a player can make: seven handles, three buttons/controls. */
  function legalMoves(s) {
    return [
      ...HANDLES.map((name) => ({ type: "handle", name, point: s[name] })),
      { type: "line", index: 0 }, { type: "line", index: 1 },
      { type: "shortest" }, { type: "reset" }, { type: "mirrors" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "handle") {
      const p = clampPoint(m.point);
      if (!p) return null;
      if (m.name === "A") {
        next = { ...state, A: p };
      } else if (RIDER_NAMES.includes(m.name)) {
        const i = RIDER_NAMES.indexOf(m.name);
        const def = SIDES[i];
        const t = parameter(p, state[def.first], state[def.second]);
        if (t === null) return null;
        next = { ...state, [def.param]: t };
        next[def.rider] = along(next[def.first], next[def.second], t);
      } else if (END_NAMES.includes(m.name)) {
        const i = END_NAMES.indexOf(m.name) >> 1;
        next = { ...state, [m.name]: p };
        next = reproject(next, i);
        if (!next) return null;
      } else {
        return null;
      }
    } else if (m.type === "line") {
      const i = m.index;
      if (i !== 0 && i !== 1) return null;
      const d = m.point;
      if (!finite(d)) return null;
      const def = SIDES[i];
      next = {
        ...state,
        [def.first]: clampPoint(add(state[def.first], d)),
        [def.second]: clampPoint(add(state[def.second], d)),
      };
      next = reproject(next, i);
      if (!next) return null;
    } else if (m.type === "shortest") {
      const g = compute(state);
      if (!g.optimal.inSegments) return null;
      next = {
        ...state,
        B: g.optimal.B, C: g.optimal.C,
        tB: g.optimal.tB, tC: g.optimal.tC,
      };
    } else if (m.type === "reset") {
      next = start({ showMirrors: state.showMirrors });
    } else if (m.type === "mirrors") {
      next = { ...state, showMirrors: m.show !== undefined ? !!m.show : !state.showMirrors };
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, EDGE, EPS, TOL, END_NAMES, RIDER_NAMES, HANDLES, SIDES,
    start, compute, legalMoves, move, result,
    side, riders, reproject, reflect, foot, along, parameter, intersect,
    add, sub, mul, dot, cross, dist, finite, clamp, clampPoint,
  };
})();
