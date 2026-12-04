"use strict";

/*
 * Right Angle II — the geometry behind Alexander Bogomolny's applet RightAngle2
 * (cut-the-knot.org/Curriculum/Geometry/RightAngle2.shtml, "Problem of Equal
 * Steps II", a problem of Dan Shapiro). The live page still embeds the Java
 * applet and credits Bogomolny with the applet itself; McWorter is credited
 * only with an argument about the twice-traversed phantom polygon.
 *
 * The applet steps with a fixed length between two lines through O. Its
 * MakeOneStep intersects a circle at the last point with the next line, taking
 * the intersection that is not the previous point (a one-pixel tolerance).
 * MakePhantomMove mirrors that step across the current line through O, so the
 * phantom points are rotations of the first one by multiples of twice the
 * angle between the lines. The walk stops when it comes back within a pixel of
 * its first point ("Happily back where started!") or cannot go on without
 * retracing ("Attempt to retrace!").
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data so the page and the tutor can share it. Every move
 * returns a new position and never mutates the one it was given.
 */
const RightAngle2Core = (() => {
  const WIDTH = 650;             // the applet's canvas, 650x550 minus its control row
  const HEIGHT = 470;
  const EDGE = 5;                // the drag margin inside the canvas
  const MIN_M = 1, MAX_M = 20;   // PVSpin/PVNumeric ranges in RightAngle2Panel
  const MIN_N = 2, MAX_N = 60;
  const DEFAULT_M = 1, DEFAULT_N = 3;
  const EPSILON = 1;             // RightAngle2Canvas.Epsilon: one pixel
  const FOLD_REACH = 100;        // ComputeFolds' fixed 100-unit radius
  const FLAG_NAMES = ["folds", "phantomLines", "steps", "phantomSteps",
    "distances", "phantomDistances"];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampInt = (v, lo, hi) => clamp(Math.round(Number(v) || 0), lo, hi);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  /** GeoSDoub.FindOrientation: sign of the cross product (b-a) x (c-a). */
  function orientation(a, b, c) {
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return cross > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: dir = +1 or -1, angles in radians. */
  function rotate(centre, point, angle, dir) {
    const co = Math.cos(angle), si = Math.sin(angle);
    const x = point.x - centre.x, y = point.y - centre.y;
    return {
      x: centre.x + co * x - dir * si * y,
      y: centre.y + dir * si * x + co * y,
    };
  }

  /** GeoSDoub.ComputeAngle at v between rays v->p and v->q. */
  function angleAt(v, p, q) {
    const a = dist(v, p), b = dist(v, q);
    if (!a || !b) return 0;
    const cos = (a * a + b * b - dist(p, q) * dist(p, q)) / (2 * a * b);
    return Math.acos(clamp(cos, -1, 1));
  }

  /** GeoSDoub.ReflectPointInLine(p, a, b): reflect p in the line through a,b. */
  function reflect(p, a, b) {
    const angle = angleAt(b, p, a);
    const dir = orientation(b, p, a);
    return rotate(b, p, 2 * angle, dir);
  }

  /** GeoSDoub.NearestPoint: keep a dragged C or D on its line. */
  function project(p, a, b) {
    const u = sub(b, a), len2 = dot(u, u);
    if (!len2) return { x: a.x, y: a.y };
    return add(a, mul(u, dot(sub(p, a), u) / len2));
  }

  /** CTKMoveableDoub.Extend: a + k*(b-a). */
  const extend = (a, b, k) => add(a, mul(sub(b, a), k));

  /** CheckPointsToAdjust.Proportion, with the applet's 0.1 denominator guard. */
  function proportion(p, origin, end) {
    const d = sub(end, origin);
    const den = dot(d, d);
    if (Math.abs(den) < 0.1) return 0;
    return dot(sub(p, origin), d) / den;
  }

  /** CheckPointsToAdjust.Settle: put p back at origin + t*(end-origin). */
  function settle(p, origin, end, t) {
    return add(origin, mul(sub(end, origin), t));
  }

  /**
   * GeoSDoub.Intersect(DoubLine, DoubCircle), including its slope-based split
   * and the order of the two roots. Line ends are (m_1, m_2) = (A or B, O).
   */
  function lineCircle(a, b, centre, radius) {
    const dx = a.x - b.x, dy = a.y - b.y;
    if (Math.abs(dy) > 1) {
      const k = dx / dy, c = b.x - k * b.y;
      const qa = k * k + 1;
      const qb = k * (c - centre.x) - centre.y;
      const qc = centre.y * centre.y + (c - centre.x) * (c - centre.x) - radius * radius;
      // qb is half the linear coefficient, so the discriminant is qb^2 - qa*qc.
      const disc = qb * qb - qa * qc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const y1 = (-qb + root) / qa, y2 = (-qb - root) / qa;
      return [{ x: k * y1 + c, y: y1 }, { x: k * y2 + c, y: y2 }];
    }
    if (Math.abs(dx) > 1) {
      const k = dy / dx, c = b.y - k * b.x;
      const qa = k * k + 1;
      const qb = k * (c - centre.y) - centre.x;
      const qc = centre.x * centre.x + (c - centre.y) * (c - centre.y) - radius * radius;
      const disc = qb * qb - qa * qc;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const x1 = (-qb + root) / qa, x2 = (-qb - root) / qa;
      return [{ x: x1, y: k * x1 + c }, { x: x2, y: k * x2 + c }];
    }
    return null;
  }

  /** The applet's Other(): the intersection that is not the previous point. */
  function other(hits, previous) {
    if (!hits || hits.length < 2) return null;
    if (dist(hits[0], previous) < EPSILON) {
      return dist(hits[1], previous) > EPSILON ? hits[1] : null;
    }
    return dist(hits[0], previous) > EPSILON ? hits[0] : null;
  }

  function clampPoint(p, width, height) {
    if (!finite(p)) return null;
    return { x: clamp(p.x, EDGE, width - EDGE), y: clamp(p.y, EDGE, height - EDGE) };
  }

  /** The applet's init(): A above O, B left of O, C and D on their lines. */
  function seed(width, height, tC, tD) {
    // Applet init: O at centre, A at (20, height/2), B at (width/2, 20).
    const O = { x: width / 2, y: height / 2 };
    const A = { x: EDGE * 4, y: height / 2 };
    const B = { x: width / 2, y: EDGE * 4 };
    return {
      O, A, B,
      C: add(O, mul(sub(A, O), tC)),
      D: add(O, mul(sub(B, O), tD)),
    };
  }

  /** The applet's ComputeFolds: n/gcd(n,m) radial fold lines through O. */
  function computeFolds(O, m, n) {
    const count = n / gcd(n, m);
    if (count === 1) return [];
    const folds = [];
    for (let i = 0; i < count; i++) {
      const theta = Math.PI * i / count;
      folds.push([O, {
        x: O.x + FOLD_REACH * Math.cos(theta),
        y: O.y + FOLD_REACH * Math.sin(theta),
      }]);
    }
    return folds;
  }

  /** The walk part of a fresh state, cleared by Reset/SetAngle, not by a drag. */
  function clearedWalk() {
    return { V: [], phantom: [], stepLength: 0, steps: 0, announce: null };
  }

  /** A fresh illustration; the slider values follow the applet's defaults. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const m = clampInt(o.m === undefined ? DEFAULT_M : o.m, MIN_M, MAX_M);
    const n = clampInt(o.n === undefined ? DEFAULT_N : o.n, MIN_N, MAX_N);
    const tC = Number.isFinite(o.tC) ? o.tC : 0.4;
    const tD = Number.isFinite(o.tD) ? o.tD : 0.3;
    const seedPoints = seed(width, height, tC, tD);
    const flags = {};
    for (const name of FLAG_NAMES) flags[name] = !!o[name];
    const state = {
      width, height, m, n,
      angle: 180 * m / n,
      O: seedPoints.O,
      A: finite(o.A) ? clampPoint(o.A, width, height) : seedPoints.A,
      B: finite(o.B) ? clampPoint(o.B, width, height) : seedPoints.B,
      tC, tD,
      C: seedPoints.C,
      D: seedPoints.D,
      flags,
      folds: [],
      moves: 0,
      explored: false,
      ...clearedWalk(),
    };
    // init() calls SetAngle(1,3) once the points and lines exist.
    return setAngle(state, m, n, true);
  }

  /** SetAngle(m,n): rotate A about O, overwrite B, re-settle D, reset the walk. */
  function setAngle(state, m, n, initial) {
    if (!state) return null;
    const nextM = clampInt(m, MIN_M, MAX_M), nextN = clampInt(n, MIN_N, MAX_N);
    const degrees = 180 * nextM / nextN;
    const dir = orientation(state.O, state.A, state.B);
    const rotated = rotate(state.O, state.A, degrees * Math.PI / 180, dir);
    return {
      ...state, ...clearedWalk(),
      m: nextM, n: nextN, angle: degrees,
      B: rotated,
      D: settle(state.D, state.O, rotated, state.tD),
      folds: computeFolds(state.O, nextM, nextN),
      moves: state.moves + (initial ? 0 : 1),
      explored: state.explored || !initial,
    };
  }

  /** Mirror the last phantom point across the line O -> previous point. */
  function phantomMove(next) {
    const size = next.phantom.length;
    if (size < 3) return;
    const previous = next.phantom[size - 2];
    const centre = next.phantom[size - 1];
    const end = dist(next.O, previous) < 1 ? extend(next.O, previous, 1000) : previous;
    const hits = lineCircle(next.O, end, centre, next.stepLength);
    if (!hits) { next.announce = "Precision error"; return; }
    const pick = other(hits, previous);
    if (!pick) return;
    const mirrored = reflect(pick, next.O, centre);
    next.phantom.push(mirrored && finite(mirrored) ? mirrored : pick);
  }

  /**
   * MakeOneStep: advance the real walk by one equal step and mirror it in the
   * phantom construction. Returns { state, moved } — moved false when the
   * applet's announcement blocks another step.
   */
  function step(state) {
    if (!state || state.announce) return { state, moved: false };
    const next = { ...state, V: state.V.slice(), phantom: state.phantom.slice(),
      moves: state.moves + 1, explored: true };
    if (next.V.length === 0) {
      next.V.push(next.C, next.D);
      next.phantom.push(next.C, next.D);
      next.steps = 1;
      next.stepLength = dist(next.C, next.D);
      return { state: next, moved: true };
    }
    const line = next.V.length % 2 === 0 ? [next.A, next.O] : [next.B, next.O];
    const centre = next.V[next.V.length - 1];
    const previous = next.V[next.V.length - 2];
    const hits = lineCircle(line[0], line[1], centre, next.stepLength);
    const pick = other(hits, previous);
    if (!pick) {
      next.announce = "Attempt to retrace!";
      return { state: next, moved: false };
    }
    next.V.push(pick);
    next.steps++;
    if (next.V.length === 3) {
      next.phantom.push(reflect(pick, next.O, centre));
    } else {
      phantomMove(next);
    }
    if (dist(pick, next.C) <= EPSILON) next.announce = "Happily back where started!";
    return { state: next, moved: true };
  }

  /** Drag one of the five moveable points; C and D glide onto their lines. */
  function movePoint(state, name, point) {
    if (!state || ["O", "A", "B", "C", "D"].indexOf(name) < 0) return null;
    const p = clampPoint(point, state.width, state.height);
    if (!p) return null;
    const next = { ...state, [name]: p, moves: state.moves + 1, explored: true };
    if (name === "C") {
      next.C = project(p, state.O, state.A);
      next.tC = proportion(next.C, next.O, state.A);
    } else if (name === "D") {
      next.D = project(p, state.O, state.B);
      next.tD = proportion(next.D, next.O, state.B);
    } else if (name === "O") {
      next.C = settle(state.C, p, state.A, state.tC);
      next.D = settle(state.D, p, state.B, state.tD);
    } else if (name === "A") {
      next.C = settle(state.C, state.O, p, state.tC);
    } else if (name === "B") {
      next.D = settle(state.D, state.O, p, state.tD);
    }
    return next;
  }

  /** The six "Show" checkboxes, all off in the applet's opening state. */
  function toggle(state, name, value) {
    if (!state || FLAG_NAMES.indexOf(name) < 0) return null;
    return { ...state, flags: { ...state.flags, [name]: !!value },
      moves: state.moves + 1, explored: true };
  }

  /** Clicking the canvas clears the walk; it does not move the lines. */
  function reset(state) {
    if (!state) return null;
    return { ...state, ...clearedWalk(), moves: state.moves + 1, explored: true };
  }

  /** A demo has no winner: it counts as finished once the player explores it. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** A short plain-data snapshot of what the tutor should see. */
  function position(state) {
    if (!state) return null;
    return {
      O: state.O, A: state.A, B: state.B, C: state.C, D: state.D,
      m: state.m, n: state.n, angle: state.angle,
      tC: state.tC, tD: state.tD, steps: state.steps,
      announce: state.announce, V: state.V.slice(), phantom: state.phantom.slice(),
      flags: { ...state.flags },
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_M, MAX_M, MIN_N, MAX_N, DEFAULT_M, DEFAULT_N,
    EPSILON, FOLD_REACH, FLAG_NAMES,
    finite, add, sub, mul, dot, dist, clamp, clampInt, gcd,
    orientation, rotate, angleAt, reflect, project, extend, proportion, settle,
    lineCircle, other, clampPoint, seed, computeFolds, clearedWalk,
    start, setAngle, step, movePoint, toggle, reset, result, position,
  };
})();
