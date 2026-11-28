"use strict";

/*
 * ProjectedPoly — the geometry behind Alexander Bogomolny's Java applet on
 * cut-the-knot.org/Curriculum/Geometry/ProjectedPoly.shtml (the live page still
 * embeds CODE="ProjectedPoly" in ProjectedPoly.zip, checked November 2026).
 *
 * N points A_i sit on a circle with centre O and radius R; P is another point
 * on that circle. For each radius OA_i the applet draws, through P, a line
 * making the chosen angle with OA_i, and calls the crossing of that line with
 * OA_i the foot M_i. The surprise is that the polygon M_1...M_N keeps its
 * shape and size while P travels round the circle: every side is
 * R |sin(angle between OA_i and OA_j)| / sin(inclination).
 *
 * Every detail here follows the bytecode of ProjectedPolyCanvas and
 * ProjectedPolyPanel: the 500x500 APPLET rectangle, the circle of radius
 * min(width, height)/5, the angle slider's 10..170 range with value 90, the
 * N spinner's 2..20 range with value 3, the jittered reset positions of A_i,
 * P's opening angle 0.8*pi (with the applet's mirrored y sign), the rotation
 * through +angle used by FindFoot, GetParallelTo's factor 100 and
 * GeoSDoub.Intersect's |det| < 1 parallel cut-off. The checkbox only switches
 * the way the construction is drawn; it never changes the geometry.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * The position is plain data (numbers and plain objects), so the page and the
 * tutor can share it. Functions take a position and return a new one.
 */
const ProjectedPolyCore = (() => {
  const WIDTH = 500;                 // APPLET WIDTH=500 HEIGHT=500 on the page
  const HEIGHT = 500;
  const ANGLE = { min: 10, max: 170, value: 90 }; // Scrollbar(0,90,5,10,170)
  const N = { min: 2, max: 20, value: 3 };        // SetSpin(panel, spin, edit, 2, 20, 3)
  const P_START = 2.5132741228718345; // 0.8*pi, Reset()'s initial P angle
  const JITTER = 0.4;                 // theta_i = step * (i + u*0.4 - 0.2)
  const PARALLEL_EPS = 1;             // GeoSDoub.Intersect

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (p, q) => p.x * q.y - p.y * q.x;

  function clampOption(name, value) {
    const r = name === "angle" ? ANGLE : name === "n" ? N : null;
    if (!r || !Number.isFinite(Number(value))) return null;
    return Math.min(r.max, Math.max(r.min, Math.trunc(Number(value))));
  }

  function circle(s) {
    return { x: s.width / 2, y: s.height / 2, r: Math.min(s.width, s.height) / 5 };
  }

  /** CTKMoveableDoub.RestrictToCircle: every handle sits on the circumference. */
  function projectToCircle(p, c) {
    if (!finite(p) || !c || !(c.r > 0)) return null;
    const dx = p.x - c.x, dy = p.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return { x: c.x + c.r, y: c.y };
    return { x: c.x + (c.r * dx) / d, y: c.y + (c.r * dy) / d };
  }

  /** ProjectedPolyCanvas.Reset: jittered A_i and P at 0.8*pi, mirrored in y. */
  function reseed(s, count, random) {
    const rnd = typeof random === "function" ? random : Math.random;
    const c = circle(s);
    const step = (2 * Math.PI) / count;
    const a = [];
    for (let i = 0; i < count; i++) {
      const theta = step * i + rnd() * step * JITTER - step * JITTER / 2;
      a.push({ x: c.x + c.r * Math.cos(theta), y: c.y + c.r * Math.sin(theta) });
    }
    const p = { x: c.x + c.r * Math.cos(P_START), y: c.y - c.r * Math.sin(P_START) };
    return { a, p };
  }

  function validPoints(a, count, c) {
    return Array.isArray(a) && a.length === count && a.every((p) =>
      finite(p) && Math.abs(dist(p, c) - c.r) < Math.max(1e-6, c.r * 1e-6));
  }

  /** The opening picture; options may supply a deterministic position for tests. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) && o.width > 0 ? o.width : WIDTH;
    const height = Number.isFinite(o.height) && o.height > 0 ? o.height : HEIGHT;
    const base = { width, height };
    const c = circle(base);
    const angle = clampOption("angle", o.angle === undefined ? ANGLE.value : o.angle);
    const n = clampOption("n", o.n === undefined ? N.value : o.n);
    let seed = reseed(base, n, o.random);
    if (validPoints(o.a, n, c)) seed = { ...seed, a: o.a.map((p) => ({ x: p.x, y: p.y })) };
    if (finite(o.p)) seed = { ...seed, p: projectToCircle(o.p, c) };
    return {
      width, height,
      angle, n,
      showAngles: o.showAngles === true,
      a: seed.a,
      p: seed.p,
      moves: 0,
      explored: false,
    };
  }

  /** GeoSDoub.Rotate(a, o, radians, 1), transcribed from the class file. */
  function rotate(a, o, radians, dir) {
    const c = Math.cos(radians), s = Math.sin(radians);
    return {
      x: o.x + c * (a.x - o.x) - dir * s * (a.y - o.y),
      y: o.y + dir * s * (a.x - o.x) + c * (a.y - o.y),
    };
  }

  /** GeoSDoub.GetParallelTo(a, b, c): a + 100 * (b - c). */
  function parallel(a, b, c) {
    return { x: a.x + 100 * (b.x - c.x), y: a.y + 100 * (b.y - c.y) };
  }

  /** GeoSDoub.Intersect(a,b,c,d), including its |det| < 1 NaN cut-off. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * ProjectedPolyCanvas.FindFoot(g, P, O, A_i, angle):
   * rotate A_i about O, run a line through P parallel to O-rotated, and meet
   * the radius OA_i. The Graphics argument has no part in the arithmetic.
   */
  function foot(p, o, a, angleDegrees) {
    const turned = rotate(a, o, (angleDegrees * Math.PI) / 180, 1);
    const q = parallel(p, o, turned);
    return intersect(a, o, p, q);
  }

  /** The circle through three points, as DrawCircle builds it for N = 2. */
  function circumcircle(a, b, c) {
    const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    if (!Number.isFinite(d) || d === 0) return null;
    const aa = a.x * a.x + a.y * a.y;
    const bb = b.x * b.x + b.y * b.y;
    const cc = c.x * c.x + c.y * c.y;
    const o = {
      x: (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d,
      y: (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d,
    };
    return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
  }

  /** Unsigned angle at v between v->p and v->q, in degrees. */
  function angleAt(v, p, q) {
    const u = sub(p, v), w = sub(q, v);
    const dot = u.x * w.x + u.y * w.y;
    return (Math.abs(Math.atan2(cross(u, w), dot)) * 180) / Math.PI;
  }

  /** The whole construction in board units, in the applet's drawing order. */
  function compute(s) {
    const c = circle(s);
    const feet = s.a.map((a) => foot(s.p, c, a, s.angle));
    const radii = s.a.map((a) => ({ from: c, to: a }));
    const slants = feet.map((m) => ({ from: s.p, to: m }));
    const segmentLengths = [];
    for (let i = 0; i < feet.length; i++) {
      for (let j = i + 1; j < feet.length; j++) segmentLengths.push(dist(feet[i], feet[j]));
    }
    const sideLengths = feet.slice(1).map((m, i) => dist(feet[i], m));
    return {
      circle: c,
      angleRad: (s.angle * Math.PI) / 180,
      a: s.a,
      p: s.p,
      feet,
      radii,
      slants,
      polygon: feet,
      sideLengths,
      segmentLengths,
      anglesAtFeet: feet.map((m) => angleAt(m, s.p, c)),
      aux: s.n === 2 && finite(feet[0]) ? circumcircle(s.p, c, feet[0]) : null,
      circumradius: c.r / (2 * Math.sin((s.angle * Math.PI) / 180)),
    };
  }

  /** Everything the player can press or drag in this illustration. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      { type: "option", name: "angle", value: state.angle },
      { type: "option", name: "n", value: state.n },
      { type: "option", name: "showAngles", value: state.showAngles },
      ...["p", ...state.a.map((_, i) => "a" + i)].map((name) => ({ type: "handle", name })),
      { type: "reset" },
    ];
  }

  /**
   * A move returns a fresh position, or null if the applet would refuse it.
   * Changing N calls Reset in the applet, so it also replaces A_i and P.
   */
  function move(state, m) {
    if (!state || !m) return null;
    const c = circle(state);
    let next = null;
    if (m.type === "option") {
      if (m.name === "showAngles") {
        next = { ...state, showAngles: m.value === true };
      } else {
        const value = clampOption(m.name, m.value);
        if (value === null) return null;
        if (m.name === "angle") next = { ...state, angle: value };
        else if (m.name === "n") {
          const seed = reseed(state, value, m.random);
          next = { ...state, n: value, a: seed.a, p: seed.p };
        } else return null;
      }
    } else if (m.type === "handle") {
      const target = projectToCircle(m.point, c);
      if (!target) return null;
      if (m.name === "p") next = { ...state, p: target };
      else if (/^a\d+$/.test(m.name)) {
        const i = Number(m.name.slice(1));
        if (i >= state.a.length) return null;
        next = { ...state, a: state.a.map((a, k) => (k === i ? target : a)) };
      } else return null;
    } else if (m.type === "reset") {
      const seed = reseed(state, state.n, m.random);
      next = { ...state, a: seed.a, p: seed.p };
    } else return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** There is no win or loss: exploring the picture finishes the play. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, ANGLE, N, P_START, JITTER, PARALLEL_EPS,
    start, move, legalMoves, result, compute, circle, reseed,
    projectToCircle, rotate, parallel, intersect, foot, circumcircle, angleAt,
    clampOption, finite, sub, add, mul, dist, cross,
  };
})();
