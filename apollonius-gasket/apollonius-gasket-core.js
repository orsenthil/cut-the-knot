"use strict";

/*
 * Apollonius Gasket: three movable points A, B and C are the centres of
 * three touching circles. In the gap between those three circles sits a
 * smaller circle touching all three (an inner Soddy circle); putting one
 * in each new gap, and so on, fills the picture with a gasket.
 *
 * The one idea the code relies on is the algebra of a circle tangent to
 * three given circles. A sought circle with signed radius t and centre
 * (x, y) touches given circle i when
 *     (x - xi)^2 + (y - yi)^2 = (t - si * ri)^2,   si = +1 or -1.
 * Subtracting one equation from the other two makes x and y linear in t:
 * x = v*t + G, y = w*t + I. Substituting back gives a quadratic in t whose
 * two roots are the two circles tangent to all three with those signs.
 * For three mutually touching circles with signs (+1, +1, +1) the first
 * root is the small circle inscribed in the gap; the second root is the
 * other Soddy circle, which may enclose all three or may sit outside them
 * in another pocket, depending on their sizes.
 *
 * The starting radii come straight from the points: with a = |BC|,
 * b = |CA| and c = |AB|, the circles centred at A, B, C get radii
 * (-a+b+c)/2, (a-b+c)/2 and (a+b-c)/2, so each pair of radii adds up to
 * the distance between its centres and the circles just touch.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, ApolloniusGasketCore, so the page loads
 * it with a plain <script> and the logic test loads it in Node. The
 * position is plain data and every function returns a new position.
 */
const ApolloniusGasketCore = (() => {
  /** Board size in board units, and the starting depth and margin. */
  const DEFAULT_WIDTH = 600;
  const DEFAULT_HEIGHT = 520;
  const DEFAULT_DEPTH = 3;
  const MIN_DEPTH = 1;
  const MAX_DEPTH = 10;
  /** A dragged point stays this far inside the board. */
  const DRAG_MARGIN = 5;
  /** A generated circle is drawn (and expanded) only when radius > 1. */
  const RADIUS_GATE = 1;
  /** Level colours cycle through seven colours. */
  const COLOR_COUNT = 7;

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const info = (c) => c.x * c.x + c.y * c.y - c.radius * c.radius;

  function normalizeDepth(depth, fallback) {
    const d = Math.round(Number(depth));
    if (!Number.isFinite(d)) return fallback;
    return clamp(d, MIN_DEPTH, MAX_DEPTH);
  }

  /**
   * The applet's starting points, in board units: A at the right in the
   * middle, B at the top left and C near the bottom, 20 units in from the
   * edges used for their coordinates.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? DEFAULT_WIDTH : o.width;
    const height = o.height === undefined ? DEFAULT_HEIGHT : o.height;
    return {
      width: width,
      height: height,
      depth: normalizeDepth(o.depth, DEFAULT_DEPTH),
      fill: !!o.fill,
      points: {
        A: { x: width - 20, y: Math.floor(height / 2) },
        B: { x: 20, y: 20 },
        C: { x: Math.floor(width / 3), y: height - 20 },
      },
    };
  }

  /** Reset restores the starting points and the default depth and fill. */
  function reset(state) {
    return start({ width: state.width, height: state.height });
  }

  /** Drag one point ("A", "B" or "C"), kept 5 units inside the board. */
  function movePoint(state, name, point) {
    if (!state.points[name]) return state;
    const points = {
      A: { ...state.points.A }, B: { ...state.points.B }, C: { ...state.points.C },
    };
    points[name] = {
      x: clamp(point.x, DRAG_MARGIN, state.width - DRAG_MARGIN),
      y: clamp(point.y, DRAG_MARGIN, state.height - DRAG_MARGIN),
    };
    return {
      width: state.width, height: state.height,
      depth: state.depth, fill: state.fill, points: points,
    };
  }

  function setDepth(state, depth) {
    return {
      width: state.width, height: state.height,
      depth: normalizeDepth(depth, state.depth), fill: state.fill,
      points: {
        A: { ...state.points.A }, B: { ...state.points.B }, C: { ...state.points.C },
      },
    };
  }

  function setFill(state, fill) {
    return {
      width: state.width, height: state.height, depth: state.depth, fill: !!fill,
      points: {
        A: { ...state.points.A }, B: { ...state.points.B }, C: { ...state.points.C },
      },
    };
  }

  /**
   * The three touching circles on centres A, B, C. With a = |BC|,
   * b = |CA| and c = |AB| the radii are (-a+b+c)/2, (a-b+c)/2 and
   * (a+b-c)/2, so rA + rB = c, rB + rC = a and rC + rA = b.
   */
  function touchingCircles(A, B, C) {
    const a = distance(B, C);
    const b = distance(A, C);
    const c = distance(A, B);
    return [
      { name: "A", x: A.x, y: A.y, radius: (-a + b + c) / 2 },
      { name: "B", x: B.x, y: B.y, radius: (a - b + c) / 2 },
      { name: "C", x: C.x, y: C.y, radius: (a + b - c) / 2 },
    ];
  }

  /**
   * The two circles tangent to three given circles with one sign triple,
   * or null when the algebra gives up: the centres are (nearly) collinear
   * (|K| < 0.01), the quadratic coefficient is (nearly) zero
   * (|v^2 + w^2 - 1| < 0.001), or the discriminant is negative.
   * `signedR` is the quadratic root t; the drawn radius is |t|.
   * Each given circle is {x, y, radius}.
   */
  function compute(gs, signs) {
    const s0 = signs[0], s1 = signs[1], s2 = signs[2];
    const c0 = gs[0], c1 = gs[1], c2 = gs[2];
    const A1 = 2 * (c1.x - c0.x);
    const A2 = 2 * (c2.x - c0.x);
    const B1 = 2 * (c1.y - c0.y);
    const B2 = 2 * (c2.y - c0.y);
    const o = info(c0);
    const D1 = o - info(c1);
    const D2 = o - info(c2);
    const K = A1 * B2 - A2 * B1;
    if (Math.abs(K) < 0.01) return null;
    const G = (B1 * D2 - B2 * D1) / K;
    const I = -(A1 * D2 - A2 * D1) / K;
    const d1 = 2 * (s0 * c0.radius - s1 * c1.radius);
    const d2 = 2 * (s0 * c0.radius - s2 * c2.radius);
    const v = (B1 * d2 - B2 * d1) / K;
    const w = -(A1 * d2 - A2 * d1) / K;
    const L = v * v + w * w - 1;
    if (Math.abs(L) < 0.001) return null;
    const C = 2 * (v * G + w * I - v * c0.x - w * c0.y + s0 * c0.radius);
    const Q = G * G + I * I - 2 * G * c0.x - 2 * I * c0.y + o;
    let disc = C * C - 4 * L * Q;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const make = (t, root) => ({
      x: v * t + G, y: w * t + I, radius: Math.abs(t),
      signedR: t, signs: signs.slice(), root: root,
    });
    return [make((-C + disc) / (2 * L), 0), make((-C - disc) / (2 * L), 1)];
  }

  /**
   * The whole picture for a state: the three starting circles, every
   * generated inner Soddy circle, and the other Soddy circle of the
   * first three (the second root at the top level, kept in the saved
   * position; it lies outside the curvilinear triangle being filled, and
   * for nested triples the second root is a circle already drawn, so no
   * extra ring is drawn for it).
   *
   * A generated circle is kept only when its radius is over 1, and only
   * then is it used in the three smaller gaps it creates: with the first
   * (oldest) circle of the triple, with the second, and with the third.
   * `level` counts from 1 at the first generated circle, and the colour
   * index is level modulo 7, so level 1 is colour 1, level 7 is colour 0.
   */
  function gasket(state) {
    const initial = touchingCircles(state.points.A, state.points.B, state.points.C);
    const inner = [];
    let second = null;

    function visit(c1, c2, c3, remaining) {
      if (remaining <= 0) return null;
      const left = remaining - 1;
      const pair = compute([c1, c2, c3], [1, 1, 1]);
      if (!pair) return null;
      if (pair[0].radius > RADIUS_GATE) {
        const level = state.depth - left;
        const circle = {
          x: pair[0].x, y: pair[0].y, radius: pair[0].radius,
          signedR: pair[0].signedR, level: level,
          colorIndex: level % COLOR_COUNT, root: 0,
        };
        inner.push(circle);
        const next = { x: circle.x, y: circle.y, radius: circle.radius };
        visit(c1, next, c2, left);
        visit(c2, next, c3, left);
        visit(c1, next, c3, left);
      }
      return pair;
    }

    const top = visit(initial[0], initial[1], initial[2], state.depth);
    if (top && top[1].radius > RADIUS_GATE) {
      second = {
        x: top[1].x, y: top[1].y, radius: top[1].radius,
        signedR: top[1].signedR, level: 1, colorIndex: 1 % COLOR_COUNT, root: 1,
      };
    }
    return { initial: initial, inner: inner, second: second };
  }

  /** This is a picture with nothing to win or lose, so it never ends. */
  function result() {
    return null;
  }

  /** The plain position saved for the player's record and the tutor. */
  function position(state) {
    const g = gasket(state);
    return {
      width: state.width, height: state.height,
      depth: state.depth, fill: state.fill,
      points: {
        A: { x: state.points.A.x, y: state.points.A.y },
        B: { x: state.points.B.x, y: state.points.B.y },
        C: { x: state.points.C.x, y: state.points.C.y },
      },
      initial: g.initial.map((c) => ({ name: c.name, x: c.x, y: c.y, radius: c.radius })),
      inner: g.inner.map((c) => ({
        x: c.x, y: c.y, radius: c.radius, level: c.level, colorIndex: c.colorIndex,
      })),
      second: g.second ? { x: g.second.x, y: g.second.y, radius: g.second.radius, signedR: g.second.signedR } : null,
      count: g.inner.length,
    };
  }

  return {
    DEFAULT_WIDTH: DEFAULT_WIDTH, DEFAULT_HEIGHT: DEFAULT_HEIGHT,
    DEFAULT_DEPTH: DEFAULT_DEPTH, MIN_DEPTH: MIN_DEPTH, MAX_DEPTH: MAX_DEPTH,
    DRAG_MARGIN: DRAG_MARGIN, RADIUS_GATE: RADIUS_GATE, COLOR_COUNT: COLOR_COUNT,
    distance: distance, clamp: clamp, info: info, normalizeDepth: normalizeDepth,
    start: start, reset: reset, movePoint: movePoint,
    setDepth: setDepth, setFill: setFill,
    touchingCircles: touchingCircles, compute: compute,
    gasket: gasket, result: result, position: position,
  };
})();
