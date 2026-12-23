"use strict";

/*
 * Right Angle II — the logic of Alexander Bogomolny's applet RightAngle2
 * (cut-the-knot.org/Curriculum/Geometry/RightAngle2.shtml, "Problem of Equal
 * Steps II", a problem of Dan Shapiro).
 *
 * Two lines OA and OB meet at O at 180·m/n degrees. C sits on OA and D on OB.
 * The walk starts with the step C to D and then hops from line to line, each
 * step as long as CD, never going straight back. Next to the real walk the
 * applet builds a "phantom" walk by unfolding: each new step is mirrored in the
 * line through O that the walk has just touched. The phantom walk goes round a
 * regular or star polygon, and its points are exactly as far from O as the real
 * ones. The walk ends when it comes within one pixel of C ("Happily back where
 * started!") or has nowhere new to go ("Attempt to retrace!").
 *
 * The names follow the applet: MakeOneStep, MakePhantomMove, Other, SetAngle,
 * Reset, ComputeFolds, CheckPointsToAdjust. O never moves, and A and B move
 * only when m or n changes. C, D and the four "focus" points (where the fans of
 * steps and distances are drawn) can be dragged.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data. Every move returns a new position.
 */
const RightAngle2Core = (() => {
  const WIDTH = 650;             // the applet is 650x550; this is its canvas
  const HEIGHT = 470;            // without the control rows
  const EDGE = 5;                // how close to the edge a point may be dragged
  const MIN_M = 1, MAX_M = 20;   // the spin controls of RightAngle2Panel
  const MIN_N = 2, MAX_N = 60;
  const DEFAULT_M = 1, DEFAULT_N = 3;
  const EPSILON = 1;             // RightAngle2Canvas.Epsilon: one pixel
  const FOLD_REACH = 100;        // ComputeFolds' second point on each fold line
  const SNAP = 6;                // web addition: C moved this near O lands on O
  const TRACK_POINTS = 8;        // how much of a long walk position() carries
  const FOCUS_NAMES = ["steps", "phantomSteps", "distances", "phantomDistances"];
  const FLAG_NAMES = ["folds", "phantomLines"].concat(FOCUS_NAMES);
  const POINT_NAMES = ["C", "D"].concat(FOCUS_NAMES);

  const HAPPY = "Happily back where started!";
  const RETRACE = "Attempt to retrace!";
  const PRECISION = "Precision error";

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  // sqrt of the squares, as GeoSDoub.Dist: Math.hypot rounds differently, and the
  // unfolding is sensitive enough for that to show on long walks.
  const dist = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);

  /** A spin control's value: a whole number in range, or the fallback. */
  function spin(value, lo, hi, fallback) {
    const v = value === "" || value === null ? NaN : Number(value);
    return Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : fallback;
  }

  /**
   * GeoSDoub.FindOrientation: sign of the cross product (b-a) x (c-a), summed
   * in the applet's order, which decides the sign when the three are in line.
   */
  function orientation(a, b, c) {
    return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: point about centre by angle (radians), dir = +1 or -1. */
  function rotate(centre, point, angle, dir) {
    const co = Math.cos(angle), si = Math.sin(angle);
    const x = point.x - centre.x, y = point.y - centre.y;
    return {
      x: centre.x + co * x - dir * si * y,
      y: centre.y + dir * si * x + co * y,
    };
  }

  /** GeoSDoub.ComputeAngle at v between v->p and v->q (clamped against rounding). */
  function angleAt(v, p, q) {
    const sq = (s, t) => (s.x - t.x) * (s.x - t.x) + (s.y - t.y) * (s.y - t.y);
    const a = dist(v, p), b = dist(v, q);
    if (!a || !b) return 0;
    const cos = (sq(v, p) + sq(v, q) - sq(p, q)) / 2 / a / b;
    return Math.acos(clamp(cos, -1, 1));
  }

  /** GeoSDoub.ReflectPointInLine(p, a, b): p mirrored in the line through a, b. */
  function reflect(p, a, b) {
    return rotate(b, p, 2 * angleAt(b, p, a), orientation(b, p, a));
  }

  /**
   * GeoSDoub.Intersect(DoubLine, DoubCircle), with its split by slope and the
   * order of its two roots. null when the line misses or is shorter than 1.
   */
  function lineCircle(a, b, centre, radius) {
    const dx = a.x - b.x, dy = a.y - b.y;
    const steep = Math.abs(dy) > 1;
    if (!steep && !(Math.abs(dx) > 1)) return null;
    // u runs along the steeper axis, v = k*u + c.
    const k = steep ? dx / dy : dy / dx;
    const c = steep ? b.x - k * b.y : b.y - k * b.x;
    const cu = steep ? centre.y : centre.x, cv = steep ? centre.x : centre.y;
    const qa = k * k + 1;
    const qb = k * (c - cv) - cu;
    const qc = cu * cu + (c - cv) * (c - cv) - radius * radius;
    const disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [(-qb + root) / qa, (-qb - root) / qa].map((u) =>
      (steep ? { x: k * u + c, y: u } : { x: u, y: k * u + c }));
  }

  /** The applet's Other(): the intersection that is not the previous point. */
  function other(hits, previous) {
    if (!hits || hits.length < 2) return null;
    if (dist(hits[0], previous) < EPSILON) {
      return dist(hits[1], previous) > EPSILON ? hits[1] : null;
    }
    return dist(hits[0], previous) > EPSILON ? hits[0] : null;
  }

  /** GeoSDoub.NearestPoint: the foot of p on the (endless) line through a and b. */
  function nearest(p, a, b) {
    const u = sub(b, a), len2 = dot(u, u);
    if (!len2) return { x: a.x, y: a.y };
    return add(a, mul(u, dot(sub(p, a), u) / len2));
  }

  /** CheckPointsToAdjust.Proportion, with the applet's 0.1 guard. */
  function proportion(origin, p, end) {
    const d = sub(end, origin), den = dot(d, d);
    return Math.abs(den) < 0.1 ? 0 : dot(sub(p, origin), d) / den;
  }

  /** CheckPointsToAdjust.Settle: origin + t*(end - origin). */
  const settle = (origin, end, t) => add(origin, mul(sub(end, origin), t));

  /** ComputeFolds: n/gcd(n,m) lines through O, counted from the horizontal. */
  function computeFolds(O, m, n) {
    const count = n / gcd(n, m);
    const folds = [];
    if (count === 1) return folds;
    for (let i = 0; i < count; i++) {
      const theta = Math.PI / count * i;
      folds.push([O, { x: O.x + FOLD_REACH * Math.cos(theta), y: O.y + FOLD_REACH * Math.sin(theta) }]);
    }
    return folds;
  }

  function clearedWalk() {
    return { V: [], phantom: [], stepLength: 0, steps: 0, announce: null };
  }

  /** SetAngle(m, n): turn A about O to place B, put D back on OB, Reset. */
  function turnLines(state, m, n) {
    const angle = 180 * m / n;
    const dir = orientation(state.O, state.A, state.B);
    const B = rotate(state.O, state.A, angle * Math.PI / 180, dir);
    return { ...state, ...clearedWalk(), m, n, angle, B, D: settle(state.O, B, state.tD) };
  }

  /** The applet as it opens: init() places the points, then SetAngle(1, 3). */
  function start(options) {
    const o = options || {};
    const O = { x: WIDTH / 2, y: HEIGHT / 2 };
    const A = { x: 20, y: HEIGHT / 2 };
    const B = { x: WIDTH / 2, y: 20 };
    const tC = Number.isFinite(o.tC) ? o.tC : 0.4;
    const tD = Number.isFinite(o.tD) ? o.tD : 0.3;
    const focus = {};
    FOCUS_NAMES.forEach((name, i) => { focus[name] = { x: Math.floor(WIDTH * (i + 1) / 5), y: 120 }; });
    const flags = {};
    for (const name of FLAG_NAMES) flags[name] = false;
    let state = turnLines({
      width: WIDTH, height: HEIGHT, O, A, B, tC, tD,
      C: settle(O, A, tC), D: settle(O, B, tD),
      focus, flags, explored: false,
    }, DEFAULT_M, DEFAULT_N);
    if (o.m !== undefined || o.n !== undefined) {
      state = turnLines(state, spin(o.m, MIN_M, MAX_M, DEFAULT_M), spin(o.n, MIN_N, MAX_N, DEFAULT_N));
    }
    return state;
  }

  /** A spin control changed. */
  function setAngle(state, m, n) {
    if (!state) return null;
    return { ...turnLines(state, spin(m, MIN_M, MAX_M, state.m), spin(n, MIN_N, MAX_N, state.n)), explored: true };
  }

  /** MakePhantomMove: extend the unfolded walk by one step. Changes `next`. */
  function phantomMove(next) {
    const size = next.phantom.length;
    if (size < 3) return;
    const previous = next.phantom[size - 2];
    const centre = next.phantom[size - 1];
    const end = dist(next.O, previous) < 1 ? add(next.O, mul(sub(previous, next.O), 1000)) : previous;
    const hits = lineCircle(next.O, end, centre, next.stepLength);
    const pick = other(hits, previous);
    // (With hits but no pick the applet throws; the same message is given here.)
    if (!pick) { next.announce = PRECISION; return; }
    const mirrored = reflect(pick, next.O, centre);
    next.phantom.push(finite(mirrored) ? mirrored : pick);
  }

  /**
   * MakeOneStep. Returns { state, moved, more }: `moved` when a point was added,
   * `more` is the applet's return value (false once there is an announcement).
   */
  function step(state) {
    if (!state || state.announce) return { state, moved: false, more: false };
    const next = { ...state, V: state.V.slice(), phantom: state.phantom.slice(), explored: true };
    if (next.V.length === 0) {
      next.V.push(next.C, next.D);
      next.phantom.push(next.C, next.D);
      next.steps = 1;
      next.stepLength = dist(next.C, next.D);
      return { state: next, moved: true, more: true };
    }
    const end = next.V.length % 2 === 0 ? next.A : next.B;
    const centre = next.V[next.V.length - 1];
    const previous = next.V[next.V.length - 2];
    const pick = other(lineCircle(end, next.O, centre, next.stepLength), previous);
    if (!pick) {
      next.announce = RETRACE;
      return { state: next, moved: false, more: false };
    }
    next.V.push(pick);
    if (next.V.length === 3) next.phantom.push(reflect(pick, next.O, centre));
    else phantomMove(next);
    next.steps++;
    if (!(dist(pick, next.C) > EPSILON)) next.announce = HAPPY;
    return { state: next, moved: true, more: !next.announce };
  }

  /** The "Three steps" and "Ten steps" buttons: stop as soon as the walk ends. */
  function run(state, count) {
    let current = state, made = 0;
    for (let i = 0; i < count; i++) {
      const r = step(current);
      current = r.state;
      if (r.moved) made++;
      if (!r.more) break;
    }
    return { state: current, made };
  }

  /** Reset(): the button, or a click on the picture, or a press on C or D. */
  function reset(state) {
    return state ? { ...state, ...clearedWalk(), explored: true } : null;
  }

  /** Keep t such that origin + t*u stays on the board (as far as the line can). */
  function onBoard(O, p) {
    const u = sub(p, O);
    let k = 1;
    for (const [axis, size] of [["x", WIDTH], ["y", HEIGHT]]) {
      if (O[axis] + u[axis] > size - EDGE) k = Math.min(k, (size - EDGE - O[axis]) / u[axis]);
      if (O[axis] + u[axis] < EDGE) k = Math.min(k, (EDGE - O[axis]) / u[axis]);
    }
    return add(O, mul(u, k));
  }

  /**
   * Drag a point. C and D slide along their lines and clear the walk (pressing
   * on them calls Reset in the applet). A focus point moves freely and keeps it.
   * `byKey` marks an arrow-key move, which must be able to step off O again.
   */
  function movePoint(state, name, point, byKey) {
    if (!state || POINT_NAMES.indexOf(name) < 0 || !finite(point)) return null;
    if (name !== "C" && name !== "D") {
      const moved = { x: clamp(point.x, EDGE, WIDTH - EDGE), y: clamp(point.y, EDGE, HEIGHT - EDGE) };
      return { ...state, focus: { ...state.focus, [name]: moved }, explored: true };
    }
    const end = name === "C" ? state.A : state.B;
    let p = onBoard(state.O, nearest(point, end, state.O));
    const away = dist(p, state.O);
    if (name === "C" && away < SNAP && (!byKey || away < dist(state.C, state.O))) {
      p = { x: state.O.x, y: state.O.y };
    }
    const next = { ...reset(state), [name]: p };
    next["t" + name] = proportion(state.O, p, end);
    return next;
  }

  /** One of the six checkboxes, all off when the applet opens. */
  function toggle(state, name, value) {
    if (!state || FLAG_NAMES.indexOf(name) < 0) return null;
    return { ...state, flags: { ...state.flags, [name]: !!value }, explored: true };
  }

  /**
   * DrawAtFocus: the segments of one fan. "steps" draws every step of the walk
   * from the focus point. "distances" draws, in the direction of each step, a
   * segment as long as the distance from O to the point the step reaches. The
   * two phantom fans do the same for the unfolded walk.
   */
  function fan(state, name) {
    const from = state && state.focus[name];
    if (!from) return [];
    const walk = name.indexOf("phantom") === 0 ? state.phantom : state.V;
    const radial = name === "distances" || name === "phantomDistances";
    const out = [];
    for (let i = 1; i < state.V.length && i < walk.length; i++) {
      let v = sub(walk[i], walk[i - 1]);
      if (radial) {
        const length = dist(walk[i], walk[i - 1]);
        if (!length) continue;
        v = mul(v, dist(walk[i], state.O) / length);
      }
      out.push([from, add(from, v)]);
    }
    return out;
  }

  /** The lowest terms p/q of m/n: the lines meet at 180·p/q degrees. */
  function ratio(m, n) {
    const g = gcd(m, n);
    return { p: m / g, q: n / g };
  }

  /** A demo has no winner; a walk that has ended is something finished. */
  function result(state) {
    return state && state.announce ? "done" : null;
  }

  /**
   * What the tutor sees. O, A, B, C, D and `steps` determine the walk (replay
   * MakeOneStep), so a long walk is cut to its last few points here.
   */
  function position(state) {
    if (!state) return null;
    const point = (p) => ({ x: p.x, y: p.y });
    const short = (p) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
    const focus = {};
    for (const name of FOCUS_NAMES) focus[name] = short(state.focus[name]);
    return {
      m: state.m, n: state.n, angle: state.angle,
      O: point(state.O), A: point(state.A), B: point(state.B),
      C: point(state.C), D: point(state.D),
      stepLength: state.stepLength, steps: state.steps, announce: state.announce,
      recent: state.V.slice(-TRACK_POINTS).map(short),
      recentPhantom: state.phantom.slice(-TRACK_POINTS).map(short),
      flags: { ...state.flags },
      focus,
    };
  }

  return {
    WIDTH, HEIGHT, EDGE, MIN_M, MAX_M, MIN_N, MAX_N, DEFAULT_M, DEFAULT_N,
    EPSILON, FOLD_REACH, SNAP, TRACK_POINTS, FOCUS_NAMES, FLAG_NAMES, POINT_NAMES,
    HAPPY, RETRACE, PRECISION,
    dist, gcd, spin, ratio, orientation, rotate, angleAt, reflect, lineCircle,
    other, nearest, proportion, settle, computeFolds,
    start, setAngle, step, run, reset, movePoint, toggle, fan, result, position,
  };
})();
