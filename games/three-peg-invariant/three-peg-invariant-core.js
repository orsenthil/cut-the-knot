"use strict";

/*
 * Three Peg Invariant, from Alexander Bogomolny's applet ThreePegInvariant.
 *
 * Three pegs start at the vertices of an isosceles right triangle with legs of
 * length 3: (0, 0), (3, 0) and (3, 3) in grid units (area 3 * 3 / 2 = 4.5).
 * A target right triangle with legs 4 and 2 sits at (-1, 0), (3, 0) and (3, 2)
 * (area 4 * 2 / 2 = 4).
 *
 * A legal move slides any one peg along the line through it parallel to the
 * line through the other two pegs. Because the base (the segment between the
 * other two pegs) and the height (the distance between the two parallel lines)
 * are unchanged, both the area and the orientation (signed area) of the
 * triangle are strictly invariant under every sequence of moves. Therefore the
 * three pegs can never reach the target triangle of area 4.
 *
 * This file is the geometry and state logic and nothing else: no document,
 * no window, no storage. It defines one global, ThreePegInvariantCore, so the
 * page loads it with a plain <script> and porting/check-three-peg-invariant.mjs
 * loads it in Node.
 */
const ThreePegInvariantCore = (() => {
  const GRID_N = 20;
  const X_MIN = -9;
  const X_MAX = 11;
  const Y_MIN = -8;
  const Y_MAX = 12;

  const CELL = 22;
  const MARGIN = 20;
  const WIDTH = MARGIN * 2 + GRID_N * CELL;   // 480
  const HEIGHT = MARGIN * 2 + GRID_N * CELL;  // 480

  // Initial isosceles right triangle (legs 3 and 3, area 4.5)
  const INITIAL_PEGS = [
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 3, y: 3 },
  ];

  // Target right triangle (legs 4 and 2, area 4), matching Q in Reset()
  const TARGET = [
    { x: -1, y: 0 },
    { x: 3, y: 0 },
    { x: 3, y: 2 },
  ];

  const INITIAL_AREA = 4.5;
  const TARGET_AREA = 4;

  const PERMS_3 = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clonePt = (p) => ({ x: p.x, y: p.y });

  /** Convert a point in grid units to SVG viewBox coordinates. */
  function toSvg(p) {
    return {
      x: MARGIN + (p.x - X_MIN) * CELL,
      y: MARGIN + (p.y - Y_MIN) * CELL,
    };
  }

  /** Convert SVG viewBox coordinates to grid units. */
  function fromSvg(s) {
    return {
      x: X_MIN + (s.x - MARGIN) / CELL,
      y: Y_MIN + (s.y - MARGIN) / CELL,
    };
  }

  /** Signed area of triangle (p0, p1, p2) in grid units (y-down screen orientation). */
  function signedArea(pegs) {
    const [a, b, c] = pegs;
    return ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
  }

  /** Unsigned area of triangle (p0, p1, p2) in grid units. */
  function area(pegs) {
    return Math.abs(signedArea(pegs));
  }

  /** Side lengths [|P0P1|, |P1P2|, |P2P0|] in grid units. */
  function sideLengths(pegs) {
    return [
      dist(pegs[0], pegs[1]),
      dist(pegs[1], pegs[2]),
      dist(pegs[2], pegs[0]),
    ];
  }

  /**
   * The opposite base line and the parallel track line for peg `index`.
   * Matches FixOnLine() in ThreePegInvariantCanvas.
   */
  function parallelTrack(pegs, index) {
    const i = ((index % 3) + 3) % 3;
    const a = (i + 1) % 3;
    const b = (i + 2) % 3;
    const dx = pegs[b].x - pegs[a].x;
    const dy = pegs[b].y - pegs[a].y;
    const p = pegs[i];
    return {
      index: i,
      others: [a, b],
      base: [clonePt(pegs[a]), clonePt(pegs[b])],
      line: [clonePt(p), { x: p.x + dx, y: p.y + dy }],
      dir: { x: dx, y: dy },
    };
  }

  /**
   * Intersect the line p + t * dir with the box [X_MIN, X_MAX] x [Y_MIN, Y_MAX].
   * Returns [tLo, tHi], or null if the line misses the box.
   */
  function lineBoxInterval(p, dir) {
    let lo = -Infinity;
    let hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (Math.abs(delta) < 1e-12) {
        return start >= min - 1e-9 && start <= max + 1e-9;
      }
      let t0 = (min - start) / delta;
      let t1 = (max - start) / delta;
      if (t0 > t1) {
        const tmp = t0;
        t0 = t1;
        t1 = tmp;
      }
      if (t0 > lo) lo = t0;
      if (t1 < hi) hi = t1;
      return lo <= hi + 1e-12;
    };
    if (!slab(p.x, dir.x, X_MIN, X_MAX)) return null;
    if (!slab(p.y, dir.y, Y_MIN, Y_MAX)) return null;
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return null;
    return [lo, Math.max(lo, hi)];
  }

  /**
   * Project `targetPt` (in grid units) orthogonally onto peg `index`'s
   * parallel track. When `clampToBoard` is true, clamps the scalar parameter
   * along the track so the peg stays inside the visible grid without ever
   * leaving its parallel line (keeping the area strictly invariant).
   */
  function projectOnTrack(pegs, index, targetPt, clampToBoard) {
    const clamp = clampToBoard === undefined ? true : Boolean(clampToBoard);
    const track = parallelTrack(pegs, index);
    const p = pegs[track.index];
    const { x: dx, y: dy } = track.dir;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-12) return clonePt(p);

    let t = ((targetPt.x - p.x) * dx + (targetPt.y - p.y) * dy) / len2;
    if (clamp) {
      const iv = lineBoxInterval(p, track.dir);
      if (iv) {
        if (t < iv[0]) t = iv[0];
        if (t > iv[1]) t = iv[1];
      }
    }
    return { x: p.x + t * dx, y: p.y + t * dy };
  }

  /**
   * Minimum Hausdorff-style vertex distance from `pegs` to `TARGET` over all
   * 6 vertex permutations.
   */
  function distanceToTarget(pegs) {
    let best = Infinity;
    for (const perm of PERMS_3) {
      let worst = 0;
      for (let i = 0; i < 3; i++) {
        const d = dist(pegs[i], TARGET[perm[i]]);
        if (d > worst) worst = d;
      }
      if (worst < best) best = worst;
    }
    return best;
  }

  /** True if `pegs` coincide with `TARGET` (up to vertex permutation). */
  function matchesTarget(pegs, eps) {
    return distanceToTarget(pegs) <= (eps === undefined ? 1e-6 : eps);
  }

  /** Create the initial state. */
  function start(opts) {
    const o = opts || {};
    return {
      pegs: INITIAL_PEGS.map(clonePt),
      showGrid: o.showGrid === undefined ? true : Boolean(o.showGrid),
      moves: 0,
    };
  }

  /** Return a new state with peg `index` slid along its parallel track. */
  function movePeg(state, index, targetPt, clampToBoard) {
    const i = ((index % 3) + 3) % 3;
    const nextPt = projectOnTrack(state.pegs, i, targetPt, clampToBoard);
    const moved = dist(state.pegs[i], nextPt) > 1e-9;
    const pegs = state.pegs.map((p, k) => (k === i ? nextPt : clonePt(p)));
    return {
      pegs,
      showGrid: state.showGrid,
      moves: moved ? state.moves + 1 : state.moves,
    };
  }

  /** Return a new state with `showGrid` toggled. */
  function setShowGrid(state, showGrid) {
    return {
      pegs: state.pegs.map(clonePt),
      showGrid: Boolean(showGrid),
      moves: state.moves,
    };
  }

  /** Compute all geometric quantities for rendering and inspection. */
  function compute(state, activeIndex) {
    const hasActive = typeof activeIndex === "number" && activeIndex >= 0 && activeIndex < 3;
    return {
      pegs: state.pegs.map(clonePt),
      target: TARGET.map(clonePt),
      area: area(state.pegs),
      signedArea: signedArea(state.pegs),
      targetArea: TARGET_AREA,
      sides: sideLengths(state.pegs),
      track: hasActive ? parallelTrack(state.pegs, activeIndex) : null,
      distanceToTarget: distanceToTarget(state.pegs),
      matchesTarget: matchesTarget(state.pegs),
      showGrid: state.showGrid,
      moves: state.moves,
    };
  }

  return {
    GRID_N,
    X_MIN,
    X_MAX,
    Y_MIN,
    Y_MAX,
    CELL,
    MARGIN,
    WIDTH,
    HEIGHT,
    INITIAL_PEGS,
    TARGET,
    INITIAL_AREA,
    TARGET_AREA,
    toSvg,
    fromSvg,
    signedArea,
    area,
    sideLengths,
    parallelTrack,
    projectOnTrack,
    distanceToTarget,
    matchesTarget,
    start,
    movePeg,
    setShowGrid,
    compute,
  };
})();
