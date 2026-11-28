"use strict";

/*
 * Poly Star, from Alexander Bogomolny's Java applet PolyStar.
 *
 * The applet puts n dots on a circle at angles d·2π·i/n and joins them in
 * index order, which is the star polygon {n/d}. Pressing Go adds the small
 * angle k·2π/(8n) to alternating dots and subtracts it from the others:
 * opposite parities slide in opposite directions, and after 8n steps every
 * dot has made a full turn and is back where it started. With "Drag
 * manually" ticked, dragging a dot measures an unsigned angle t from where
 * that dot began and adds t to dots of one parity and -t to the other. The
 * key idea is that the dots stay on the circle while their order around it
 * changes, so the polygon joined in index order changes its star density.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, PolyStarCore, so the page loads it with a
 * plain <script> and porting/check-poly-star.mjs loads it in Node. The
 * position is plain data, ready to be saved for the player's record.
 */
const PolyStarCore = (() => {
  const TAU = 2 * Math.PI;
  const WIDTH = 500;
  const HEIGHT = 400;
  const CX = WIDTH / 2;
  const CY = HEIGHT / 2;
  const RADIUS = Math.min(CX, CY) * 3 / 4;
  const MIN_N = 3;
  const MAX_N = 34;
  const MIN_D = 1;
  const DEFAULT_N = 5;
  const DEFAULT_D = 2;
  const K = 8;                 // the applet's m_K: eight steps per dot
  const HIT_RADIUS = 5;        // the applet's SetRadius(5)

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const integer = (v, fallback) => {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) ? n : fallback;
  };

  /** The applet's PolyStarPanel.CheckExcludeControl, as a pure function. */
  function clampOptions(n, d) {
    const nn = clamp(integer(n, DEFAULT_N), MIN_N, MAX_N);
    const maxD = nn - 1;
    return { n: nn, d: clamp(integer(d, DEFAULT_D), MIN_D, maxD), maxD };
  }

  /** A point of the circle at a given angle, in the applet's screen units. */
  function onCircle(angle) {
    return { x: CX + RADIUS * Math.cos(angle), y: CY + RADIUS * Math.sin(angle) };
  }

  /** PolyStarCanvas.CreateBasePolygon: the untouched {n/d} start. */
  function basePoints(n, d) {
    const base = TAU * d / n;
    const points = [];
    for (let i = 0; i < n; i++) points.push(onCircle(base * i));
    return points;
  }

  /** PolyStarCanvas.UpdatePoints(k): even and odd dots slide opposite ways. */
  function twistedPoints(n, d, k) {
    const base = TAU * d / n;
    const shift = (TAU / n) / K;
    const points = [];
    for (let i = 0; i < n; i++) {
      const angle = base * i + (i % 2 === 1 ? shift * k : -shift * k);
      points.push(onCircle(angle));
    }
    return points;
  }

  /** GeoSDoub.ComputeAngle(centre, reference, pointer): an unsigned angle. */
  function computeAngle(a, b, c) {
    const ab2 = (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
    const ac2 = (a.x - c.x) ** 2 + (a.y - c.y) ** 2;
    const bc2 = (b.x - c.x) ** 2 + (b.y - c.y) ** 2;
    const den = 2 * Math.sqrt(ab2 * ac2);
    if (!den) return null;                       // the pointer is at the centre
    const cos = (ab2 + ac2 - bc2) / den;
    return Math.acos(clamp(cos, -1, 1));         // clamp only guards rounding
  }

  /** PolyStarCanvas.ManualUpdate: parity is measured from the dragged dot. */
  function manualPoints(n, d, selected, t) {
    const base = TAU * d / n;
    const points = [];
    for (let i = 0; i < n; i++) {
      const parityIsEven = (i - selected) % 2 === 0;   // Java % keeps -1 odd
      const angle = base * i + (parityIsEven ? t : -t);
      points.push(onCircle(angle));
    }
    return points;
  }

  /** PointIsEligible(x, y): the strict borders of the applet's canvas. */
  function eligible(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x > 2 && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - 2;
  }

  /** IsHit: the applet's small five-unit hit circle around a dot. */
  function isHit(point, p) {
    return (point.x - p.x) ** 2 + (point.y - p.y) ** 2 < HIT_RADIUS ** 2;
  }

  /** The position a new applet starts from: n = 5, d = 2, Go not running. */
  function start(options = {}) {
    const { n, d } = clampOptions(options.n ?? DEFAULT_N, options.d ?? DEFAULT_D);
    return {
      n, d,
      manual: !!options.manual,
      running: false,
      step: 0,
      selected: null,
      points: basePoints(n, d),
      explored: false,
      changes: 0,
    };
  }

  /** Result of an option change: d is capped at n - 1 and the dots are reset. */
  function setOptions(state, options = {}) {
    const { n, d } = clampOptions(options.n ?? state.n, options.d ?? state.d);
    return {
      ...state, n, d,
      points: basePoints(n, d),
      selected: null,
      explored: true,
      changes: state.changes + 1,
    };
  }

  /** Reset() rebuilds the base polygon; a running animation keeps going. */
  function reset(state) {
    return {
      ...state,
      points: basePoints(state.n, state.d),
      step: 0,
      selected: null,
      explored: true,
      changes: state.changes + 1,
    };
  }

  /** The "Drag manually" checkbox only changes which input is accepted. */
  function setManual(state, manual) {
    return { ...state, manual: !!manual, selected: null };
  }

  /** go(): the applet's run loop starts again at k = 0 and ends at k = 8n. */
  function go(state) {
    if (state.manual) return null;
    return {
      ...state,
      running: true,
      step: 0,
      points: twistedPoints(state.n, state.d, 0),
      selected: null,
      explored: true,
    };
  }

  function stop(state) {
    return { ...state, running: false };
  }

  /** One tick of the applet's animation: UpdatePoints(k), k = 1 .. 8n. */
  function advance(state) {
    if (!state.running || state.step >= K * state.n) return { ...state, running: false };
    const step = state.step + 1;
    return {
      ...state,
      step,
      running: step < K * state.n,
      points: twistedPoints(state.n, state.d, step),
      explored: true,
    };
  }

  /** mouseDragged/mouseReleased in manual mode, with ManualUpdate's angle. */
  function drag(state, index, pointer) {
    if (!state.manual || !Number.isInteger(index) || index < 0 || index >= state.n) return null;
    if (!eligible(pointer)) return null;
    const reference = onCircle(TAU * state.d / state.n * index);
    const t = computeAngle({ x: CX, y: CY }, reference, pointer);
    if (t === null) return null;
    return {
      ...state,
      points: manualPoints(state.n, state.d, index, t),
      selected: index,
      explored: true,
      changes: state.changes + 1,
    };
  }

  /** How many dots start on each of the overlapping polygons of {n/d}. */
  function cycles(n, d) {
    const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
    const g = gcd(n, d);
    return { count: g, length: n / g };
  }

  /**
   * The steps from each dot to the next in the order they sit on the circle.
   * A regular star {n/q} gives the same q at every index; overlapping starts
   * give alternating steps. Rounded angles are kept out of this: positions
   * come straight from the trigonometric formulas above.
   */
  function starPattern(points) {
    const n = points.length;
    const order = points
      .map((p, i) => {
        let a = Math.atan2(p.y - CY, p.x - CX);
        if (Math.abs(a) < 1e-12) a = 0;    // a full turn is the same as angle zero
        if (a < 0) a += TAU;               // atan2's wrap at pi must not move a dot
        // Overlapping dots differ by a full turn only in rounding. Snap them
        // together before sorting, or a doubled vertex looks like a new one.
        return { i, key: Math.round(a / 1e-9) };
      })
      .sort((u, v) => u.key - v.key || u.i - v.i)
      .map((u) => u.i);
    const rank = [];
    order.forEach((index, r) => { rank[index] = r; });
    return Array.from({ length: n }, (_, i) => (rank[(i + 1) % n] - rank[i] + n) % n);
  }

  /** Number of distinct physical dot positions (overlaps count once). */
  function distinct(points) {
    const seen = new Set();
    for (const p of points) seen.add(`${Math.round(p.x * 1e6)},${Math.round(p.y * 1e6)}`);
    return seen.size;
  }

  /** A demonstration has no winner: it is finished once it has been explored. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    TAU, WIDTH, HEIGHT, CX, CY, RADIUS, MIN_N, MAX_N, MIN_D, K,
    DEFAULT_N, DEFAULT_D, HIT_RADIUS,
    clampOptions, onCircle, basePoints, twistedPoints, manualPoints,
    computeAngle, eligible, isHit, start, setOptions, reset, setManual,
    go, stop, advance, drag, cycles, starPattern, distinct, result,
  };
})();
