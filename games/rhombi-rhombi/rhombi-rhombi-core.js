"use strict";

/*
 * Rhombi Rhombi — the geometry behind Alexander Bogomolny's Java applet
 * RhombiRhombi (cut-the-knot.org/Curriculum/Geometry/RhombiRhombi.shtml; the
 * live page still embeds the applet).
 *
 * Put a few points on a line. On every segment between neighbours erect an
 * isosceles triangle whose two equal sides have the same length everywhere.
 * Fill the gaps with rhombi and repeat: the row of apexes is a smaller copy of
 * the problem. After N-1 rounds only one apex is left. Reflecting the whole
 * picture in the base line gives a rhombus whose top half is an isosceles
 * triangle, so that last apex is equidistant from the first and last base
 * points. This file reproduces the applet's construction exactly: the same
 * width/(N+6) spacing, radius step/2, circle radius 2*radius, upper/lower
 * intersection choice, radius-plus-one retry, drag gaps (3 and 3.8*radius),
 * percent scaling and option ranges (N 3..10, percent 5..105).
 *
 * This is the logic only: no document, no window, no storage, one global.
 * A position is plain data. `geometry()` returns a fresh derived picture and
 * never changes the position it is given.
 */

const RhombiRhombiCore = (() => {
  // RhombiRhombi.getParameterInfo() suggests 400 by 300; Reset() uses the
  // canvas size: step = width/(N+6), base y = height/2, radius = step/2.
  const WIDTH = 400;
  const HEIGHT = 300;
  const BASE_Y = HEIGHT / 2;
  const N_DEFAULT = 4;              // RhombiRhombiCanvas constructor
  const N_MIN = 3;                  // PVNumeric.setMinValue(3.0)
  const N_MAX = 10;                 // PVNumeric.setMaxValue(10.0)
  const PERCENT_DEFAULT = 50;       // Scrollbar(value 50, min 5, max 105)
  const PERCENT_MIN = 5;
  const PERCENT_MAX = 105;
  const HANDLE_RADIUS = 5;          // SetPoint(): Mover.AddMoveable(point, 5)
  const GAP_MIN = 3;                // mouseDragged(): the two 3.0 constants
  const GAP_MAX_FACTOR = 3.8;       // mouseDragged(): 3.8 * Radius
  const NEAR_CENTER = 1;            // GeoSDoub.Intersect(): |dx|<=1 && |dy|<=1
  const MAX_RETRIES = 600;          // Compute() retries; this only stops a hang

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clampN = (v) => Math.max(N_MIN, Math.min(N_MAX, Math.round(Number(v) || N_DEFAULT)));
  const clampPercent = (v) => Math.max(PERCENT_MIN, Math.min(PERCENT_MAX, Math.round(Number(v) || PERCENT_DEFAULT)));

  /*
   * GeoSDoub.Intersect(circle,circle) picks X or Y form by the separation of
   * the centres. Here both circles always have radius r. The X and Y forms
   * are the same perpendicular-bisector construction; using the vector form
   * keeps it simple, while the test's separate bytecode transcription checks
   * that the two agree everywhere. The last branch is the applet's own
   * degenerate case: two centres within one unit in both coordinates are
   * returned as two copies of the first centre.
   */
  function circleIntersections(a, b, r) {
    if (Math.abs(a.x - b.x) <= NEAR_CENTER && Math.abs(a.y - b.y) <= NEAR_CENTER) {
      return [{ x: a.x, y: a.y }, { x: a.x, y: a.y }];
    }
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (!(d > 0) || !(r > 0) || d > 2 * r) return null;
    const h = Math.sqrt(Math.max(0, r * r - d * d / 4));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    return [
      { x: mx - (dy * h) / d, y: my + (dx * h) / d },
      { x: mx + (dy * h) / d, y: my - (dx * h) / d },
    ];
  }

  /** TopVertex: the intersection with smaller y (screen y grows downwards). */
  function topVertex(a, b, r) {
    const p = circleIntersections(a, b, r);
    if (!p) return null;
    return p[0].y - a.y < 0 ? p[0] : p[1];
  }

  /** BottomVertex: the intersection with larger y. */
  function bottomVertex(a, b, r) {
    const p = circleIntersections(a, b, r);
    if (!p) return null;
    return p[0].y > a.y ? p[0] : p[1];
  }

  /** One pass of Compute(): a triangular upper array and its reflected lower array. */
  function buildRows(points, radius) {
    const n = points.length;
    const c = Array.from({ length: n }, () => Array(n).fill(null));
    const l = Array.from({ length: n }, () => Array(n).fill(null));
    for (let i = 0; i < n; i++) {
      c[0][i] = { x: points[i].x, y: points[i].y };
      l[0][i] = { x: points[i].x, y: points[i].y };
    }
    for (let i = 1; i < n; i++) {
      for (let j = 0; j < n - i; j++) {
        const up = topVertex(c[i - 1][j], c[i - 1][j + 1], 2 * radius);
        const down = bottomVertex(l[i - 1][j], l[i - 1][j + 1], 2 * radius);
        // A null would be dereferenced by the applet's next TopVertex call;
        // the enclosing exception handler is what grows Radius below.
        if (!up || !down) throw new Error("circles do not meet");
        c[i][j] = up;
        l[i][j] = down;
      }
    }
    return { c, l };
  }

  /** Compute() with its `Radius = Radius + 1; Compute();` exception handler. */
  function compute(points, radius) {
    let r = radius;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const rows = buildRows(points, r);
        return { ...rows, radius: r, retries: attempt };
      } catch (err) {
        r += 1;
      }
    }
    throw new Error("the ridge could not be built");
  }

  /** Answer the applet's ShowStatement and geometry questions from one picture. */
  function geometry(state) {
    if (!state) throw new Error("geometry needs a position");
    const built = compute(state.points, state.radius);
    const n = state.n;
    const top = built.c[n - 1][0];
    const bottom = built.l[n - 1][0];
    const left = built.c[0][0];
    const right = built.c[0][n - 1];
    const sides = [dist(top, left), dist(bottom, left), dist(bottom, right), dist(top, right)];
    return {
      ...built,
      n,
      baseY: BASE_Y,
      top, bottom, left, right,
      sides,
      equalSides: Math.max(...sides) - Math.min(...sides),
      peakError: Math.abs(top.x - (left.x + right.x) / 2),
      centered: Math.abs(top.y + bottom.y - 2 * BASE_Y),
      // Number of equal-length edges on each of the four broken sides.
      edgesPerSide: n - 1,
    };
  }

  /** The applet's Reset(): random points, fresh radius, percent back to 50. */
  function resetPoints(n, random) {
    const rnd = typeof random === "function" ? random : Math.random;
    const step = WIDTH / (n + 6);
    const points = [];
    for (let i = 0; i < n; i++) {
      // step*(i+3) + random()*step/2 - step/2, with y fixed by Fix(2).
      points.push({
        x: step * (i + 3) + (rnd() * step) / 2 - step / 2,
        y: BASE_Y,
      });
    }
    return points;
  }

  /** A new picture. `random` can be supplied for repeatable tests. */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? N_DEFAULT : o.n);
    const percent = clampPercent(o.percent === undefined ? PERCENT_DEFAULT : o.percent);
    const points = Array.isArray(o.points) && o.points.length >= n
      ? o.points.slice(0, n).map((p) => ({ x: Number(p.x), y: BASE_Y }))
      : resetPoints(n, o.random);
    const s = {
      n,
      percent,
      radius: WIDTH / (n + 6) / 2,
      points,
      showStatement: o.showStatement === true,
      showHint: o.showHint === true,
      moves: 0,
      explored: false,
    };
    s.radius = compute(points, s.radius).radius;
    return s;
  }

  /** The controls and the draggable handles, in the applet's own option order. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...state.points.map((p, i) => ({ type: "point", index: i, x: p.x, y: p.y })),
      { type: "percent", value: state.percent },
      { type: "n", value: state.n },
      { type: "toggle", key: "statement" },
      { type: "toggle", key: "hint" },
      { type: "reset" },
    ];
  }

  /** mouseDragged(): nudge a point back inside the 3 .. 3.8*Radius gaps. */
  function dragX(points, index, x, radius) {
    if (!Number.isFinite(x)) return null;
    const next = points.map((p) => ({ x: p.x, y: p.y }));
    next[index].x = x;
    const gapLeft = () => next[index].x - next[index - 1].x;
    const gapRight = () => next[index + 1].x - next[index].x;
    const maxGap = GAP_MAX_FACTOR * radius;
    const hasLeft = index > 0;
    const hasRight = index < next.length - 1;
    if (hasLeft && gapLeft() > maxGap) next[index].x -= GAP_MIN;
    else if (hasRight && gapRight() > maxGap) next[index].x += GAP_MIN;
    else if (hasLeft && gapLeft() < GAP_MIN) next[index].x += GAP_MIN;
    else if (hasRight && gapRight() < GAP_MIN) next[index].x -= GAP_MIN;
    return next;
  }

  /** Apply one control change, or null if it is not a move this applet has. */
  function move(state, m) {
    if (!state || !m) return null;
    let next;
    if (m.type === "point") {
      const i = m.index;
      if (!Number.isInteger(i) || i < 0 || i >= state.n) return null;
      const points = dragX(state.points, i, Number(m.x), state.radius);
      if (!points) return null;
      next = { ...state, points, radius: compute(points, state.radius).radius };
    } else if (m.type === "percent") {
      // SetPercent(): Radius = Radius * newValue / oldValue.
      const value = clampPercent(m.value);
      next = { ...state, percent: value, radius: (state.radius * value) / state.percent };
    } else if (m.type === "n") {
      // actionPerformed(): the scrollbar goes to 50, then Reset() re-randomises.
      const n = clampN(m.value);
      next = start({ n, percent: PERCENT_DEFAULT, random: m.random,
        showStatement: state.showStatement, showHint: state.showHint });
    } else if (m.type === "toggle") {
      if (m.key === "statement") next = { ...state, showStatement: !state.showStatement };
      else if (m.key === "hint") next = { ...state, showHint: !state.showHint };
      else return null;
    } else if (m.type === "reset") {
      next = start({ n: state.n, percent: PERCENT_DEFAULT, random: m.random,
        showStatement: state.showStatement, showHint: state.showHint });
    } else return null;
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** An illustration: nothing can be won or lost; one change counts as explored. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, BASE_Y, N_DEFAULT, N_MIN, N_MAX,
    PERCENT_DEFAULT, PERCENT_MIN, PERCENT_MAX, HANDLE_RADIUS,
    GAP_MIN, GAP_MAX_FACTOR, NEAR_CENTER, MAX_RETRIES,
    finite, dist, clampN, clampPercent,
    circleIntersections, topVertex, bottomVertex, buildRows, compute,
    geometry, resetPoints, start, legalMoves, dragX, move, result,
  };
})();
