"use strict";

/*
 * NGon Iterations, from Alexander Bogomolny's applet NGonIterations.
 *
 * The applet draws a regular N-gon and lets its corners be dragged. Clicking
 * an empty spot starts a walking point: each step it moves a fraction
 * Rn/(Rn+Rd) of the way towards the next corner, cycling through the corners
 * in order. The walk does not stop, but the points it visits settle into an
 * N-cycle. With N = 3 and Rn = Rd the three resting spots are the vertices of
 * a triangle one seventh the area of the original.
 *
 * The key idea: after one whole lap the walk is a contraction with factor
 * (Rd/(Rn+Rd))^N, so every starting spot is drawn to the same cycle. Writing
 * alpha = Rn/Rd + 1, the spot before corner i is
 *     (V_i + alpha V_(i+1) + ... + alpha^(N-1) V_(i+N-1)) / (1 + ... + alpha^(N-1)).
 * The applet's "Show hint" lines join each corner to the same weighted mean
 * of all the OTHER corners, so they pass through those resting spots.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, NGonIterationsCore. The position is plain
 * data (numbers, strings, arrays and plain objects), so it can be saved and
 * handed to the tutor as it is. Every function returns a new position; none
 * changes the one it is given.
 *
 * Transcribed from NGonIterationsCanvas (init, Reset, GetPoint, run,
 * mousePressed, mouseReleased, CollectIterations, ShowIterations, DrawTwo)
 * and NGonIterationsPanel. Screen y grows downwards, as in Java.
 */
const NGonIterationsCore = (() => {
  /** The applet's canvas, WIDTH=460 by HEIGHT=300 on its cut-the-knot page. */
  const W = 460, H = 300;
  const N = { min: 3, max: 25, def: 3 };
  const RATE = { min: 1, max: 1000, def: 1 };
  /** CollectIterations trims the trail once it is longer than 10 * N points. */
  const TRAIL = 10;
  /** run() repaints once every 500/N milliseconds. */
  const DELAY = 500;
  /** The three on-canvas readouts and the panel's checkbox (applet strings). */
  const LABELS = { n: "N =", rate: "    Rn:Rd =", sep: ":", hint: "Show hint" };

  /** CTKNumberLim.SetLimits + Update: whole numbers, clamped, invalid kept. */
  function limit(value, range, fallback) {
    const v = Number(value);
    if (!Number.isFinite(v)) return fallback;
    return Math.max(range.min, Math.min(range.max, Math.trunc(v)));
  }

  /**
   * GetPoint(i): Java int division and (int) truncation on the trig values.
   * The bytecode multiplies 2*PI by ((i-1)/N) - the division first - which
   * rounds differently from (2*PI*(i-1))/N at a few sizes (N = 12, 18, 24).
   */
  function vertex(w, h, n, i) {
    const r = Math.trunc(Math.min(w, h) / 3);
    const angle = 6.283185307179586 * ((i - 1) / n);
    return {
      x: Math.trunc(w / 2) + Math.trunc(r * Math.cos(angle)),
      y: Math.trunc(h / 2) + Math.trunc(r * Math.sin(angle)),
    };
  }

  /** Reset(): N corners of a regular N-gon, all drawable and draggable. */
  function initialVertices(w, h, n) {
    const V = [];
    for (let i = 0; i < n; i++) V.push(vertex(w, h, n, i));
    return V;
  }

  /** init() followed by Reset(), with the applet's defaults. */
  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : W;
    const h = Number.isFinite(o.height) ? o.height : H;
    const n = limit(o.n === undefined ? N.def : o.n, N, N.def);
    return {
      width: w,
      height: h,
      n: n,
      rn: limit(o.rn === undefined ? RATE.def : o.rn, RATE, RATE.def),
      rd: limit(o.rd === undefined ? RATE.def : o.rd, RATE, RATE.def),
      hint: false,
      vertices: initialVertices(w, h, n),
      iterates: null, // the applet's Vector: null until the player clicks
      which: 0,       // the corner the next step heads for
      count: 0,       // number of steps taken so far
      running: false, // the animation thread
      skipUp: false,  // a press on a number or corner swallows the release
    };
  }

  /** mousePressed on one of the three number controls. */
  function setOption(s, key, value) {
    if (key !== "n" && key !== "rn" && key !== "rd") return s;
    const range = key === "n" ? N : RATE;
    const next = {
      ...s,
      [key]: limit(value, range, s[key]),
      iterates: null,
      which: 0,
      count: 0,
      running: false,
      skipUp: true,
    };
    if (key === "n") next.vertices = initialVertices(s.width, s.height, next.n);
    return next;
  }

  /** The panel's "Show hint" checkbox: ShowHint(boolean). */
  function setHint(s, on) {
    return { ...s, hint: Boolean(on) };
  }

  /** mousePressed on a corner: it becomes selected for dragging. */
  function selectVertex(s, i) {
    if (!Number.isInteger(i) || i < 0 || i >= s.n) return s;
    return { ...s, iterates: null, which: 0, count: 0, running: false, skipUp: true };
  }

  /**
   * CTKMoveableDoub.UpdateLocation, from mouseDragged / mouseReleased. The
   * applet only moves a corner while the pointer is in the eligible strip.
   */
  function moveVertex(s, i, p) {
    if (!Number.isInteger(i) || i < 0 || i >= s.n || !eligible(s, p)) return s;
    const vertices = s.vertices.slice();
    vertices[i] = { x: p.x, y: p.y };
    return { ...s, vertices, iterates: null, which: 0, count: 0, running: false, skipUp: false };
  }

  /**
   * mouseReleased on an eligible empty spot: Iterates=[p], Which=0, start the
   * thread. The applet ignores the release when a number control or a corner
   * was pressed (SkipUp) or the spot is not eligible.
   */
  function begin(s, p) {
    if (s.skipUp || !eligible(s, p)) return s;
    return {
      ...s,
      iterates: [{ x: p.x, y: p.y }],
      which: 0,
      count: 0,
      running: true,
      skipUp: false,
    };
  }

  /** Reset(): the corner array is rebuilt, the walk and the thread stop. */
  function reset(s) {
    return {
      ...s,
      vertices: initialVertices(s.width, s.height, s.n),
      iterates: null,
      which: 0,
      count: 0,
      running: false,
    };
  }

  function pause(s) {
    return { ...s, running: false };
  }

  /** The applet clears SkipUp at the end of every mouseReleased. */
  function release(s) {
    return s.skipUp ? { ...s, skipUp: false } : s;
  }

  function resume(s) {
    return s.iterates && !s.running ? { ...s, running: true } : s;
  }

  /** PointIsEligible: the strip along the top and bottom of the canvas is excluded. */
  function eligible(s, p) {
    return Boolean(p) && p.x > 2 && p.y > 0 && p.x < s.width && p.y < s.height - 2;
  }

  /** CollectIterations() followed by the Which increment in ShowIterations(). */
  function step(s) {
    if (!s.iterates || s.iterates.length === 0) return s;
    let points = s.iterates;
    if (points.length > s.n * TRAIL) {
      // The applet keeps the last Which+1 points: indices size-Which-1 .. size-1.
      points = points.slice(points.length - s.which - 1);
    }
    const last = points[points.length - 1];
    const v = s.vertices[s.which];
    const next = {
      x: (last.x * s.rd + v.x * s.rn) / (s.rn + s.rd),
      y: (last.y * s.rd + v.y * s.rn) / (s.rn + s.rd),
    };
    return {
      ...s,
      iterates: points.concat([next]),
      which: (s.which + 1) % s.n,
      count: s.count + 1,
    };
  }

  function advance(s, k) {
    let next = s;
    for (let i = 0; i < k; i++) next = step(next);
    return next;
  }

  /** The applet's alpha = Rn/Rd + 1, and the matching geometric sum. */
  function alpha(s) {
    return s.rn / s.rd + 1;
  }

  function sigma(s) {
    const a = alpha(s);
    let sum = 0, term = 1;
    for (let k = 0; k < s.n; k++) { sum += term; term *= a; }
    return sum;
  }

  /** DrawTwo(g, i): the red hint dot for the corner i. */
  function hintPoint(s, i) {
    const offset = ((Math.trunc(i) % s.n) + s.n) % s.n;
    const a = alpha(s);
    const weights = [a];
    let sum = a;
    for (let j = 1; j < s.n - 1; j++) {
      weights[j] = weights[j - 1] * a;
      sum += weights[j];
    }
    let x = 0, y = 0;
    for (let k = 1; k < s.n; k++) {
      const v = s.vertices[(k + offset) % s.n];
      x += weights[k - 1] * v.x;
      y += weights[k - 1] * v.y;
    }
    return { x: x / sum, y: y / sum };
  }

  /** The limiting spot just before the walk heads for corner i. */
  function limitPoint(s, i) {
    const offset = ((Math.trunc(i) % s.n) + s.n) % s.n;
    const a = alpha(s);
    let weight = 1, x = 0, y = 0, sum = 0;
    for (let k = 0; k < s.n; k++) {
      const v = s.vertices[(offset + k) % s.n];
      x += weight * v.x;
      y += weight * v.y;
      sum += weight;
      weight *= a;
    }
    return { x: x / sum, y: y / sum };
  }

  /** run(): Thread.sleep(500 / N), with Java's integer division. */
  function delay(s) {
    return Math.trunc(DELAY / s.n);
  }

  /** The position handed to Track.state: plain data, no growing trail. */
  function position(s) {
    return {
      n: s.n,
      rn: s.rn,
      rd: s.rd,
      hint: s.hint,
      vertices: s.vertices.map((p) => ({ x: p.x, y: p.y })),
      which: s.which,
      count: s.count,
      running: s.running,
      point: s.iterates && s.iterates.length ? { ...s.iterates[s.iterates.length - 1] } : null,
    };
  }

  /** One line for the screen-reader status, using the applet's own readouts. */
  function describe(s) {
    const head = `${LABELS.n} ${s.n}   ${LABELS.rate.trim()} ${s.rn}${LABELS.sep}${s.rd}.`;
    if (!s.iterates) return `${head} Click or tap a spot to start the walk; drag a corner to move it.`;
    const p = s.iterates[s.iterates.length - 1];
    return `${head} After ${s.count} step${s.count === 1 ? "" : "s"} the point is at (${Math.round(p.x)}, ${Math.round(p.y)}), heading for corner ${s.which + 1}.`;
  }

  /** An illustration has no win, loss or end: there is always another step. */
  function result(s) {
    void s;
    return null;
  }

  return {
    W, H, N, RATE, TRAIL, DELAY, LABELS,
    limit, vertex, initialVertices, start, setOption, setHint, selectVertex,
    moveVertex, begin, reset, pause, resume, release, eligible, step, advance,
    alpha, sigma, hintPoint, limitPoint, delay, position, describe, result,
  };
})();
