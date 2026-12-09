"use strict";

/*
 * Two Circles By Reflection, from Alexander Bogomolny's applet
 * TwoCirclesByReflection (a problem by Quang Tuan Bui).
 *
 * A, B, C and X are movable points and I is the incenter of triangle ABC.
 * Bi and Bx are the reflections of B in the lines AI and AX; Ci and Cx are
 * the reflections of C in the same two lines. The claim is that the two
 * circumcircles, (B, Ci, Cx) and (C, Bi, Bx), are congruent. The key ideas
 * are that two reflections in lines through A compose to a rotation about A,
 * and that Bj, the reflection of Bi in AX, falls on the first circle, so the
 * second circle reflects onto the first in the line AX.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, TwoCirclesByReflectionCore, so the page
 * loads it with a plain <script> and
 * porting/check-two-circles-by-reflection.mjs loads it in Node. Positions
 * are plain data and every function returns a fresh position.
 */
const TwoCirclesByReflectionCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const PAD = 16;
  /** Bytecode Compute() returns early when A is within 3 units of B, C or X. */
  const MIN_DIST = 3;
  const EPS = 1e-9;

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const distance = dist;
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const v = sub(b, a);
    const len2 = dot(v, v);
    if (len2 < EPS) return point(a.x, a.y);
    return add(a, mul(v, dot(sub(p, a), v) / len2));
  }

  /** GeoSDoub.NearestPoint followed by 2*foot - p, as in ReflectPointInLine. */
  function reflect(p, a, b) {
    const f = foot(p, a, b);
    return point(2 * f.x - p.x, 2 * f.y - p.y);
  }

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Unsigned angle at v between the rays to p and q, in radians. */
  function angle(v, p, q) {
    const a = sub(p, v), b = sub(q, v);
    const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
    if (!n) return 0;
    return Math.acos(clamp(dot(a, b) / n, -1, 1));
  }

  /** Signed angle from vector u to vector v, in radians, in (-PI, PI]. */
  function signedAngle(u, v) {
    return Math.atan2(cross(u, v), dot(u, v));
  }

  /** Rotate p about `centre` by `theta` radians (screen y-down arithmetic). */
  function rotate(p, centre, theta) {
    const v = sub(p, centre);
    const c = Math.cos(theta), s = Math.sin(theta);
    return point(centre.x + v.x * c - v.y * s, centre.y + v.x * s + v.y * c);
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const v = sub(b, a);
    const n = Math.hypot(v.x, v.y);
    return n ? Math.abs(cross(sub(p, a), v)) / n : dist(p, a);
  }

  function clampPoint(p) {
    return point(clamp(p.x, PAD, WIDTH - PAD), clamp(p.y, PAD, HEIGHT - PAD));
  }

  /**
   * Incenter: the side-length-weighted average of the vertices. The applet
   * reaches the same point by intersecting its three angle-bisector lines
   * pairwise and averaging the three intersections (which are all I);
   * porting/check-two-circles-by-reflection.mjs transcribes that literally
   * and compares.
   */
  function incenter(a, b, c) {
    const la = dist(b, c), lb = dist(c, a), lc = dist(a, b);
    const sum = la + lb + lc;
    if (sum < EPS) return point(a.x, a.y);
    return point(
      (la * a.x + lb * b.x + lc * c.x) / sum,
      (la * a.y + lb * b.y + lc * c.y) / sum,
    );
  }

  /** Where the internal bisector at v meets the opposite side pq. */
  function bisectorFoot(v, p, q) {
    const vp = dist(v, p), vq = dist(v, q);
    const sum = vp + vq;
    if (sum < EPS) return midpoint(p, q);
    return point((vq * p.x + vp * q.x) / sum, (vq * p.y + vp * q.y) / sum);
  }

  /**
   * Circumcircle through a, b, c: centre from two perpendicular bisectors
   * (GeoSDoub.FindCircumcenter), radius the mean of the three centre-to-
   * vertex distances, exactly as the applet's GetCircle averages them.
   * Null when the three points are collinear or two coincide.
   */
  function circumcircle(a, b, c) {
    if (dist(a, b) < EPS || dist(b, c) < EPS || dist(c, a) < EPS) return null;
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const o = lineIntersection(
      m1, point(m1.x + (b.y - a.y), m1.y - (b.x - a.x)),
      m2, point(m2.x + (c.y - b.y), m2.y - (c.x - b.x)),
    );
    if (!o) return null;
    const radius = (dist(o, a) + dist(o, b) + dist(o, c)) / 3;
    if (!Number.isFinite(radius) || radius < EPS) return null;
    return { center: o, radius: radius };
  }

  const OPTION_KEYS = ["names", "bisectors", "reflections", "extra", "bigCircles"];

  function defaultOptions(options) {
    const o = options || {};
    return {
      // The applet's second embedding on the page sets ShowNames=1; the
      // other four checkboxes start unticked in the panel constructor.
      names: o.names === undefined ? true : !!o.names,
      bisectors: !!o.bisectors,
      reflections: !!o.reflections,
      extra: !!o.extra,
      bigCircles: !!o.bigCircles,
    };
  }

  /**
   * The applet's starting points, as fractions of its canvas:
   * A (2W/5, H/3), B (W/3, 2H/3), C (3W/4, 2H/3), X (2W/3, 3H/4).
   */
  function start(options) {
    const o = options || {};
    const pick = (name, fallback) => (o[name] ? point(o[name].x, o[name].y) : point(fallback.x, fallback.y));
    return {
      A: pick("A", point(2 * WIDTH / 5, HEIGHT / 3)),
      B: pick("B", point(WIDTH / 3, 2 * HEIGHT / 3)),
      C: pick("C", point(3 * WIDTH / 4, 2 * HEIGHT / 3)),
      X: pick("X", point(2 * WIDTH / 3, 3 * HEIGHT / 4)),
      options: defaultOptions(o.options || o),
      explored: !!o.explored,
    };
  }

  /** The same settings with the applet's starting points restored. */
  function reset(state) {
    const s = start({ options: state.options });
    s.explored = !!state.explored;
    return s;
  }

  /** Move one draggable point; marks the picture explored. */
  function move(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "C" && name !== "X") return state;
    const next = {
      A: point(state.A.x, state.A.y), B: point(state.B.x, state.B.y),
      C: point(state.C.x, state.C.y), X: point(state.X.x, state.X.y),
      options: { names: state.options.names, bisectors: state.options.bisectors,
        reflections: state.options.reflections, extra: state.options.extra,
        bigCircles: state.options.bigCircles },
      explored: true,
    };
    next[name] = clampPoint(point(p.x, p.y));
    return next;
  }

  /** Tick or untick one of the applet panel's five checkboxes. */
  function setOption(state, name, on) {
    if (OPTION_KEYS.indexOf(name) < 0) return state;
    const options = { names: state.options.names, bisectors: state.options.bisectors,
      reflections: state.options.reflections, extra: state.options.extra,
      bigCircles: state.options.bigCircles };
    options[name] = !!on;
    return {
      A: point(state.A.x, state.A.y), B: point(state.B.x, state.B.y),
      C: point(state.C.x, state.C.y), X: point(state.X.x, state.X.y),
      options: options, explored: true,
    };
  }

  /**
   * Every computed point and circle for A, B, C, X (plain points, not
   * clamped to the board). Returns null when the construction has no
   * meaning: A within MIN_DIST of B, C or X (the applet's own guard), a
   * degenerate triangle ABC, or I on A. The two named circumcircles are
   * null individually when their three points are collinear or repeated
   * (for example when X lies on the line AI, so Bi = Bx and Ci = Cx).
   */
  function computePoints(A, B, C, X) {
    if (dist(A, B) < MIN_DIST || dist(A, C) < MIN_DIST || dist(A, X) < MIN_DIST) return null;
    if (Math.abs(cross(sub(B, A), sub(C, A))) < EPS) return null;
    const I = incenter(A, B, C);
    if (dist(A, I) < EPS) return null;
    const Bi = reflect(B, A, I);
    const Bx = reflect(B, A, X);
    const Ci = reflect(C, A, I);
    const Cx = reflect(C, A, X);
    const Bj = reflect(Bi, A, X);
    return {
      A: A, B: B, C: C, X: X, I: I,
      Bi: Bi, Bx: Bx, Ci: Ci, Cx: Cx, Bj: Bj,
      La: bisectorFoot(A, B, C),
      Lb: bisectorFoot(B, C, A),
      Lc: bisectorFoot(C, A, B),
      // The applet's CircleB and CircleC.
      circleB: circumcircle(B, Ci, Cx),
      circleC: circumcircle(C, Bi, Bx),
      // The applet's "big circles" CircleBj and CircleCj: the circles
      // through (B, Bx, Bi) and (C, Cx, Ci). A is equidistant from each
      // triple (it lies on both mirror lines), so these are the circles
      // centred at A with radii AB and AC; the logic test checks that
      // reading against a literal circumcircle computation.
      bigCircleB: { center: point(A.x, A.y), radius: dist(A, B) },
      bigCircleC: { center: point(A.x, A.y), radius: dist(A, C) },
    };
  }

  /** The computed construction for a whole position. */
  function compute(state) {
    return computePoints(state.A, state.B, state.C, state.X);
  }

  /** The same construction from four bare points. */
  function geometry(A, B, C, X) {
    return computePoints(A, B, C, X);
  }

  /* A picture, not a game: there is no win and no loss. */
  function result() {
    return null;
  }

  function describe(state) {
    const g = compute(state);
    if (!g) return "Move the points apart so A, B and C make a triangle and X is not on A.";
    if (!g.circleB || !g.circleC) {
      return "One of the two circles is not defined here — move X off the line through A and I.";
    }
    return "Circumcircles CBiBx and BCiCx have the same radius ("
      + g.circleB.radius.toFixed(1) + ") — they are congruent. Drag a point to try another position.";
  }

  /** The plain position saved for the player's record and the tutor. */
  function position(state) {
    const g = compute(state);
    const copy = (p) => (p ? { x: p.x, y: p.y } : null);
    const circle = (c) => (c ? { center: copy(c.center), radius: c.radius } : null);
    return {
      A: copy(state.A), B: copy(state.B), C: copy(state.C), X: copy(state.X),
      I: g ? copy(g.I) : null,
      Bi: g ? copy(g.Bi) : null, Bx: g ? copy(g.Bx) : null,
      Ci: g ? copy(g.Ci) : null, Cx: g ? copy(g.Cx) : null,
      Bj: g ? copy(g.Bj) : null,
      circleB: g ? circle(g.circleB) : null,
      circleC: g ? circle(g.circleC) : null,
      radiusB: g && g.circleB ? g.circleB.radius : null,
      radiusC: g && g.circleC ? g.circleC.radius : null,
      congruent: !!(g && g.circleB && g.circleC
        && Math.abs(g.circleB.radius - g.circleC.radius)
          <= 1e-7 * Math.max(1, g.circleB.radius, g.circleC.radius)),
      options: { names: state.options.names, bisectors: state.options.bisectors,
        reflections: state.options.reflections, extra: state.options.extra,
        bigCircles: state.options.bigCircles },
      explored: !!state.explored,
    };
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, PAD: PAD, MIN_DIST: MIN_DIST,
    OPTION_KEYS: OPTION_KEYS,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, distance: distance, midpoint: midpoint, clamp: clamp, clampPoint: clampPoint,
    foot: foot, reflect: reflect, lineIntersection: lineIntersection,
    angle: angle, signedAngle: signedAngle, rotate: rotate,
    distanceToLine: distanceToLine,
    incenter: incenter, bisectorFoot: bisectorFoot,
    circumcircle: circumcircle,
    start: start, reset: reset, move: move, setOption: setOption,
    compute: compute, geometry: geometry, result: result,
    describe: describe, position: position,
  };
})();
