"use strict";

/*
 * Non Parallelogram — Bogomolny's applet NonParallelogram, from a construction
 * suggested by Nathan Bowler.
 *
 * ABC is isosceles with AB = AC. D lies on the base BC. The point C' is the
 * mirror image of C in the perpendicular bisector of AD, so that reflection
 * swaps A and D and carries AC onto DC'. Therefore AB = DC', and the two
 * opposite angles of ABDC' (at B and at C') are equal. The shape is a
 * parallelogram only when D is the midpoint of BC — the page's "midpoint of
 * AB" is a slip, since D is not on AB at all.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, NonParallelogramCore, so the page loads it
 * with a plain <script> and porting/check-non-parallelogram.mjs can load it in
 * Node. Positions are plain objects in SVG viewBox units; every function
 * returns new objects and never mutates what it is given.
 *
 * The viewBox 480 x 300 keeps the applet's 400 x 250 proportions. Its
 * starting points are the applet's, scaled: A is the midpoint of the canvas,
 * B and C are one sixth in from each side on the base five sixths down, and D
 * is one twelfth to the right of A. B, C and D are restricted to the base
 * segment; A is restricted to the vertical altitude through the base's
 * midpoint, just as the applet's RestrictToLine calls do.
 */

const NonParallelogramCore = (() => {
  const VIEW = { x: 0, y: 0, width: 480, height: 300 };
  const AXIS_X = 240;         // the altitude from A, and the midpoint of BC
  const BASE_Y = 250;         // five sixths of 300
  const LEFT_X = 80;          // one sixth of 480
  const RIGHT_X = 400;        // five sixths of 480
  const D_START_X = 280;      // A.x + 480/12
  const PAD = 18;
  const DEG = 180 / Math.PI;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Angle at v between the rays v->p and v->q, in radians, in [0, PI]. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const n = dist(v, p) * dist(v, q);
    if (!n) return 0;
    return Math.acos(clamp(dot(a, b) / n, -1, 1));
  }

  /** The foot of p on the infinite line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a), n2 = dot(d, d);
    return n2 ? add(a, mul(d, dot(sub(p, a), d) / n2)) : point(a.x, a.y);
  }

  /** GeoSDoub.ReflectPointInLine: mirror p in the line through a and b. */
  function reflect(p, a, b) {
    return sub(mul(foot(p, a, b), 2), p);
  }

  /** Intersection of the two infinite lines, or null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Where p projects onto the parameter t of segment a->b. */
  function parameter(p, a, b) {
    const d = sub(b, a), n2 = dot(d, d);
    return n2 ? dot(sub(p, a), d) / n2 : 0;
  }

  /**
   * Applet's Compute(), in its own order. H is the foot of the altitude from
   * A to BC. N = M + (A.y - D.y, -(A.x - D.x)) makes MN the perpendicular
   * bisector of AD. C' mirrors C in MN; P is where CC' crosses MN.
   */
  function compute(a, b, c, d) {
    const h = point(a.x, b.y);
    if (dist(c, d) < 1 || dist(b, c) < 1 || dist(a, h) < 1) return null;
    const m = midpoint(a, d);
    const n = point(m.x + (a.y - d.y), m.y - (a.x - d.x));
    const cp = reflect(c, m, n);
    const p = intersect(c, cp, m, n);
    if (!p) return null;

    const ab = sub(b, a), dc = sub(cp, d);
    const bd = sub(d, b), ca = sub(a, cp);
    const parallelPair = Math.abs(cross(ab, dc)) < 1e-7 &&
      Math.abs(cross(bd, ca)) < 1e-7 && dist(b, d) > 1 && dist(d, cp) > 1;

    return {
      A: a, B: b, C: c, D: d, Cp: cp, H: h, M: m, N: n, P: p,
      ab: dist(a, b), dc: dist(d, cp),
      angleAtB: angle(b, a, c), angleAtCp: angle(cp, a, d),
      tD: parameter(d, b, c),
      // The page's claim: equal opposite sides/angles, but no parallelogram
      // unless D sits at the midpoint of BC (x = AXIS_X in these units).
      parallelogram: parallelPair,
    };
  }

  /** The position a new game starts from, with the applet's Show=1 checks. */
  function start(options) {
    const o = options || {};
    return {
      A: point(AXIS_X, 150),
      B: point(LEFT_X, BASE_Y),
      C: point(RIGHT_X, BASE_Y),
      D: point(D_START_X, BASE_Y),
      options: {
        names: o.names === undefined ? true : !!o.names,
        statement: !!o.statement,
        hint: o.hint === undefined ? true : !!o.hint,
      },
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  /** Keep a dragged handle on the line the applet restricted it to. */
  function clampToLine(p, name) {
    if (name === "A") {
      return point(AXIS_X, clamp(p.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD));
    }
    if (name === "B" || name === "C" || name === "D") {
      return point(clamp(p.x, LEFT_X, RIGHT_X), BASE_Y);
    }
    return point(clamp(p.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD),
      clamp(p.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD));
  }

  /**
   * Applet's UpgradePoints: dragging B mirrors C in the altitude, and dragging
   * C mirrors B. A only slides up and down the altitude and D only slides
   * along the base.
   */
  function move(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "C" && name !== "D") return state;
    const q = clampToLine(p, name);
    const next = { A: state.A, B: state.B, C: state.C, D: state.D };
    next[name] = q;
    if (name === "B") next.C = point(2 * AXIS_X - q.x, BASE_Y);
    if (name === "C") next.B = point(2 * AXIS_X - q.x, BASE_Y);
    return {
      A: next.A, B: next.B, C: next.C, D: next.D,
      options: state.options, explored: true,
    };
  }

  function setOption(state, name, on) {
    if (!(name in state.options)) return state;
    return {
      A: state.A, B: state.B, C: state.C, D: state.D,
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    };
  }

  function geometry(state) {
    return compute(state.A, state.B, state.C, state.D);
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  /** What the status line says, using the construction's own measurements. */
  function describe(state) {
    const g = geometry(state);
    if (!g) {
      return "Move A off the base, keep B and C apart, and keep D away from C.";
    }
    if (g.parallelogram) {
      return "D is the midpoint of BC: now ABDC' is a parallelogram — both pairs of opposite sides are parallel.";
    }
    const deg = (g.angleAtB * DEG).toFixed(1);
    return `AB and DC' are both ${g.ab.toFixed(1)} long and the opposite angles are ${deg}° — yet this is not a parallelogram. Slide D to the midpoint of BC to make one.`;
  }

  return {
    VIEW: VIEW, AXIS_X: AXIS_X, BASE_Y: BASE_Y, LEFT_X: LEFT_X,
    RIGHT_X: RIGHT_X, D_START_X: D_START_X, PAD: PAD, DEG: DEG,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, clamp: clamp, angle: angle, foot: foot,
    reflect: reflect, intersect: intersect, parameter: parameter,
    compute: compute, start: start, reset: reset, clampToLine: clampToLine,
    move: move, setOption: setOption, geometry: geometry, result: result,
    describe: describe,
  };
})();
