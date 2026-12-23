"use strict";

/*
 * Sangaku Iterations: Alexander Bogomolny's applet SangakuIterations
 * (cut-the-knot.org/Curriculum/Geometry/SangakuIterations.shtml,
 * "Sangaku Iterations, Is it Wasan?").
 *
 * The puzzle: given a triangle ABC, find an equilateral triangle whose side
 * lines pass through A, B and C. The applet hunts for one by walking. From a
 * clicked point p0 it steps towards A, then B, then C, then A again:
 *
 *   p1, p2   (weighted)  p + (v - p) * Rn / (Rn + Rd)
 *   later    (formula 1) from p_n towards v_n, a distance equal to the mean of
 *                        the last two step lengths
 *
 * The key idea: because each new step is the mean of the two before it, the
 * lengths always settle on one value, (L1 + 2 L2) / 3. If the points settle
 * too and repeat every three steps, the walk is an equilateral triangle.
 *
 * This follows SangakuIterationsCanvas: Which is the corner aimed at; once a
 * step is taken with more than 30 points held, the walk is "stationary" and
 * each later frame first drops up to three of the oldest points while more
 * than six remain. Rn and Rd are CTKNumberLim values in [1, 1000].
 *
 * One difference: where the applet would divide 0 by 0 (a point lands exactly
 * on the corner it must head for next, leaving no direction) and fill the
 * walk with NaN, this marks the walk "broken" and stops it.
 *
 * Logic only: no document, no window, no storage, one global. A position is
 * plain data; no function changes what it is given.
 */
const SangakuIterationsCore = (() => {
  const WIDTH = 460;                // the page's applet WIDTH
  const HEIGHT = 300;               // the page's applet HEIGHT
  const N = 3;                      // SangakuIterationsCanvas.N
  const NAMES = ["A", "B", "C"];
  const MIN_RATE = 1;               // CTKNumberLim.SetLimits(1, 1000)
  const MAX_RATE = 1000;
  const STATIONARY_AFTER = 10 * N;  // CollectIterations: size > N * 10
  const KEEP = 2 * N;               // stationary: drop old points beyond 2N
  const FRAME_MS = Math.floor(500 / N); // run(): Thread.sleep(500 / N)
  const GRAB = 5;                   // CTKMoveableDoub radius: a press this near takes the corner
  const CLOSE = 0.002;              // "closed": repeats to within 0.2% of a step
  const LOOK_AHEAD = 60;            // ...and is still there this many frames on

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));

  /** PointIsEligible(x, y) on the applet's whole-pixel mouse position. */
  function eligible(p) {
    return finite(p) && p.x > 2 && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - 2;
  }

  /** Mouse positions are whole pixels. */
  const pixel = (p) => (finite(p) ? { x: Math.round(p.x), y: Math.round(p.y) } : null);

  /** GetPoint(i): centre plus (int)(radius * cos or sin of 2 pi (i - 1) / 3). */
  function initialVertices() {
    const radius = Math.trunc(Math.min(WIDTH, HEIGHT) / 3);
    const cx = Math.trunc(WIDTH / 2), cy = Math.trunc(HEIGHT / 2);
    return NAMES.map((_, i) => {
      const angle = 6.283185307179586 * (i - 1) / N;
      return {
        x: cx + Math.trunc(radius * Math.cos(angle)),
        y: cy + Math.trunc(radius * Math.sin(angle)),
      };
    });
  }

  const clampRate = (v) => Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round(v)));

  /** Everything that erases the walk (a corner pressed, a number clicked). */
  function cleared(state) {
    return { ...state, iterates: [], which: 0, stationary: false, broken: false,
      running: false, steps: 0 };
  }

  /** The applet as it first opens: no walk until the picture is clicked. */
  function start() {
    return {
      vertices: initialVertices(),
      rateN: 1,
      rateD: 1,
      iterates: [],
      which: 0,
      stationary: false,
      broken: false,
      running: false,
      steps: 0,
    };
  }

  /** Prorate(a, b, k): the point at distance k from a in the direction of b. */
  function prorate(a, b, k) {
    let dx = b.x - a.x, dy = b.y - a.y;
    const scale = Math.sqrt(dx * dx + dy * dy) / k;
    dx /= scale;
    dy /= scale;
    return { x: a.x + dx, y: a.y + dy };
  }

  /** One frame: ShowIterations' CollectIterations plus the advance of Which. */
  function step(state) {
    if (!state || state.broken || !state.iterates.length) return null;
    const points = state.iterates.slice();
    if (state.stationary) {
      for (let i = 0; i < N && points.length > KEEP; i++) points.shift();
    }
    const size = points.length;
    const v = state.vertices[state.which];
    const last = points[size - 1];
    let p;
    if (size < N) {
      const sum = state.rateN + state.rateD;
      p = {
        x: (last.x * state.rateD + v.x * state.rateN) / sum,
        y: (last.y * state.rateD + v.y * state.rateN) / sum,
      };
    } else {
      const a = points[size - 3], b = points[size - 2];
      p = prorate(last, v, (dist(a, b) + dist(b, last)) / 2);
    }
    if (!finite(p)) return { ...state, broken: true, running: false };
    points.push({ x: p.x, y: p.y, index: state.which });
    return {
      ...state,
      iterates: points,
      which: (state.which + 1) % N,
      stationary: state.stationary || size > STATIONARY_AFTER,
      steps: state.steps + 1,
    };
  }

  /**
   * The next position after a move, or null for a move the applet ignores.
   *   {type: "seed", point}           release on empty picture: new walk
   *   {type: "grab"}                  press on a corner: the walk is erased
   *   {type: "vertex", index, point}  drag a corner (ignored off the picture)
   *   {type: "rate", name, delta}     press a half of Rn or Rd (delta -1 or 1)
   *   {type: "rate", name, value}     type a number for Rn or Rd
   *   {type: "step"}                  one frame
   *   {type: "running", value}        pause or resume (added to the applet)
   *   {type: "reset"}                 back to the opening picture (added)
   */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "step") return step(state);
    if (m.type === "reset") return start();
    if (m.type === "grab") return cleared(state);
    if (m.type === "seed") {
      const p = pixel(m.point);
      if (!p || !eligible(p)) return null;
      if (state.vertices.some((v) => dist(v, p) < GRAB)) return null;
      return { ...cleared(state), iterates: [{ x: p.x, y: p.y, index: 0 }], running: true };
    }
    if (m.type === "vertex") {
      const p = pixel(m.point);
      if (![0, 1, 2].includes(m.index) || !p || !eligible(p)) return null;
      const vertices = state.vertices.map((v, i) => (i === m.index ? p : v));
      return { ...cleared(state), vertices };
    }
    if (m.type === "rate") {
      if (m.name !== "rateN" && m.name !== "rateD") return null;
      let value;
      if (m.delta === 1 || m.delta === -1) value = clampRate(state[m.name] + m.delta);
      else if (Number.isFinite(m.value)) value = clampRate(m.value);
      else return null;
      return { ...cleared(state), [m.name]: value };
    }
    if (m.type === "running") {
      if (!state.iterates.length || state.broken) return null;
      return { ...state, running: !!m.value };
    }
    return null;
  }

  /** The lengths of the steps between the points still held. */
  function stepLengths(state) {
    const p = state.iterates;
    return p.slice(1).map((q, i) => dist(p[i], q));
  }

  /**
   * The length every later step is heading for, (L + 2 M) / 3 from the last
   * two steps; null until formula 1 has two steps to average. It never changes
   * during a walk.
   */
  function targetLength(state) {
    const l = stepLengths(state);
    return l.length < 2 ? null : (l[l.length - 2] + 2 * l[l.length - 1]) / 3;
  }

  /**
   * The side of the longest equilateral triangle whose side lines pass through
   * the three corners: (2 / sqrt 3) sqrt((a^2 + b^2 + c^2) / 2 + 2 sqrt 3 K),
   * K the area of ABC.
   */
  function longestSide(vertices) {
    const [A, B, C] = vertices;
    const squares = dist(A, B) ** 2 + dist(B, C) ** 2 + dist(C, A) ** 2;
    const area = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y)) / 2;
    return (2 / Math.sqrt(3)) * Math.sqrt(squares / 2 + 2 * Math.sqrt(3) * area);
  }

  /** The angles of ABC in degrees. */
  function angles(vertices) {
    return vertices.map((v, i) => {
      const p = vertices[(i + 1) % 3], q = vertices[(i + 2) % 3];
      const lp = dist(v, p), lq = dist(v, q);
      if (!lp || !lq) return 0;
      const c = ((p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)) / (lp * lq);
      return Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
    });
  }

  /** The seven latest points, read as a closed path (or not). */
  function pattern(points) {
    const p = points.slice(-7);
    const side = dist(p[5], p[6]);
    if (!(side > 0)) return null;
    const near = CLOSE * side;
    if (p.slice(1).some((q, i) => Math.abs(dist(p[i], q) - side) >= near)) return null;
    if ([0, 1, 2, 3].every((i) => dist(p[i], p[i + 3]) < near)) return "triangle";
    return dist(p[0], p[6]) < near ? "hexagon" : null;
  }

  /**
   * What the walk has closed into: "triangle" (the points repeat every three
   * steps), "hexagon" (every six, not three), or null. A walk can look closed
   * for a moment while still drifting, so the pattern must also be in the same
   * place LOOK_AHEAD frames later.
   */
  function shape(state) {
    if (!state || state.broken || state.iterates.length < 7) return null;
    const now = pattern(state.iterates);
    if (!now) return null;
    let later = state;
    for (let i = 0; i < LOOK_AHEAD; i++) {
      later = step(later);
      if (later.broken) return null;
    }
    if (pattern(later.iterates) !== now) return null;
    const p = state.iterates.slice(-7), q = later.iterates.slice(-7);
    const near = CLOSE * dist(p[5], p[6]);
    return p.every((point, i) => dist(point, q[i]) < near) ? now : null;
  }

  /** There is nothing to win: a walk that closes up counts as done. */
  const result = (state) => (shape(state) ? "done" : null);

  return {
    WIDTH, HEIGHT, N, NAMES, MIN_RATE, MAX_RATE, STATIONARY_AFTER, KEEP,
    FRAME_MS, GRAB, eligible, dist, initialVertices, start, prorate, step, move,
    stepLengths, targetLength, longestSide, angles, shape, result,
  };
})();
