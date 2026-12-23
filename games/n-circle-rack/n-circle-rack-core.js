"use strict";

/*
 * More Bottles in a Wine Rack — the geometry behind Alexander Bogomolny's
 * applet NCircleRack.
 *
 * N equal bottles stand on the floor of a rack. Above them are 2N-1 rows:
 * N bottles, N-1 bottles, N, N-1, ... up to N again. Every bottle in a higher
 * row is tangent to the two bottles below it (or to a side wall and one
 * bottle below it). The interesting fact on the applet's page is that the
 * top row is usually level, but when the bottles are small enough to almost
 * fit an (N+1)st bottle on the floor it can settle on three level shelves.
 *
 * The one idea the code relies on is that a bottle tangent to two equal
 * circles of radius r has its centre at an intersection of the two circles
 * of radius 2r drawn around their centres; the upper intersection is the
 * one the applet chooses. A bottle tangent to a vertical wall x = k and to
 * a circle is found the same way, by intersecting that 2r circle with the
 * wall. Everything else is loop bookkeeping over the rows.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, NCircleRackCore, so the page loads it with
 * a plain <script> and porting/check-n-circle-rack.mjs loads it in Node. The
 * position is plain JSON (numbers, booleans, arrays and plain objects), so
 * it can be saved and handed to the tutor as it is.
 */
const NCircleRackCore = (() => {
  // The applet's own constants: a 400x300 canvas, N from 3 to 10 (default 4),
  // and a horizontal percent slider from 0 to 105 (default 50).
  const WIDTH = 400;
  const HEIGHT = 300;
  const N_MIN = 3;
  const N_MAX = 10;
  const N_DEFAULT = 4;
  const P_MIN = 0;
  const P_MAX = 105;
  const P_DEFAULT = 50;

  const EPS = 1e-10;

  function clampInt(value, lo, hi, fallback) {
    const v = Number(value);
    if (!Number.isFinite(v)) return fallback;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  /* ------------------------------------------- the applet's intersection math */

  /*
   * GeoSDoub.Intersect(c1,r1,c2,r2). The applet switches on whether the
   * centres differ more in x or in y; both branches solve the same radical
   * line, just with the axes exchanged. It returns null when the quadratic
   * has a negative discriminant.
   */
  function circleCrossings(c1, r1, c2, r2) {
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    if (Math.abs(dx) > 1) {
      const slope = -dy / dx;
      const x0 = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y -
        r1 * r1 + r2 * r2) / (2 * dx);
      const a = x0 - c1.x;
      const q = slope * slope + 1;
      const b = slope * a - c1.y;
      const c = a * a + c1.y * c1.y - r1 * r1;
      const disc = b * b - q * c;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const y1 = (-b + root) / q;
      const y2 = (-b - root) / q;
      return [{ x: slope * y1 + x0, y: y1 }, { x: slope * y2 + x0, y: y2 }];
    }
    if (Math.abs(dy) > 1) {
      const slope = -dx / dy;
      const y0 = (c1.y * c1.y - c2.y * c2.y + c1.x * c1.x - c2.x * c2.x -
        r1 * r1 + r2 * r2) / (2 * dy);
      const a = y0 - c1.y;
      const q = slope * slope + 1;
      const b = slope * a - c1.x;
      const c = a * a + c1.x * c1.x - r1 * r1;
      const disc = b * b - q * c;
      if (disc < 0) return null;
      const root = Math.sqrt(disc);
      const x1 = (-b + root) / q;
      const x2 = (-b - root) / q;
      return [{ x: x1, y: slope * x1 + y0 }, { x: x2, y: slope * x2 + y0 }];
    }
    // Two centres less than a pixel apart: GeoSDoub returns two copies of
    // the origin. This branch never arises for the rack sizes we allow.
    return [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  }

  /* GeoSDoub.IntersectX of the vertical line x = wall with a circle. */
  function wallCrossings(wall, centre, radius) {
    const dx = wall - centre.x;
    const disc = radius * radius - dx * dx;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [{ x: wall, y: centre.y + root }, { x: wall, y: centre.y - root }];
  }

  /* Both applet helpers pick the intersection above the first circle. */
  function upper(points, referenceY) {
    if (!points) return null;
    return points[0].y < referenceY ? points[0] : points[1];
  }

  /** A bottle sitting in the valley above two equal bottles (radius r). */
  function tangentToTwo(a, b, r) {
    const points = circleCrossings(a, 2 * r, b, 2 * r);
    return upper(points, a.y);
  }

  /** A bottle tangent to a wall and to one bottle, above that bottle. */
  function tangentToWall(wall, c, r) {
    return upper(wallCrossings(wall, c, 2 * r), c.y);
  }

  /*
   * CheckCrossing(candidate, lower, neighbour): the applet tests whether the
   * wall-tangent candidate still meets `lower` and, if so, uses the circle
   * tangent to `lower` and `neighbour` instead. Kept literally from the
   * bytecode, including which pair each method receives.
   */
  function checkCrossing(candidate, lower, neighbour, r) {
    const points = circleCrossings(candidate, r, lower, r);
    return points ? tangentToTwo(lower, neighbour, r) : candidate;
  }

  /* ----------------------------------------------------------- construction */

  /** Percent 0 lets N bottles exactly fill the floor; 105 makes them smallest. */
  function radiusFor(span, n, percent) {
    const near = span / (2 * n);
    const far = span / (2 * (n + 1));
    return near + ((far - near) * percent) / 100;
  }

  /** The applet's Reset: side points, radius and the draggable bottom row. */
  function reset(n, percent) {
    const third = Math.floor(HEIGHT / 3);
    const gap = Math.floor((WIDTH - 2 * third) / (n + 1));
    const margin = Math.floor((WIDTH - gap * (n + 1)) / 2) + 1;
    const p1 = { x: margin, y: HEIGHT * 0.9 };
    const p2 = { x: WIDTH - margin, y: p1.y };
    const span = p2.x - p1.x;
    const radius = radiusFor(span, n, percent);
    const bottom = [];
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? p1.x + radius
        : i === n - 1 ? p2.x - radius
          : p1.x + radius + ((p2.x - p1.x) / n) * i;
      bottom.push({ x, y: p1.y - radius });
    }
    return { n, percent, p1, p2, radius, bottom };
  }

  /**
   * Rebuild all 2N-1 rows from the N bottom centres. The applet wraps this
   * whole loop in `catch (Exception) {}`; when a tangent cannot be found it
   * simply stops and draws the rows computed so far. The same thing happens
   * here: a missing circle stops the loop and the remaining rows stay empty.
   */
  function rowsOf(setup) {
    const { n, p1, p2, radius, bottom } = setup;
    const m = 2 * n - 1;
    const rows = [bottom.map((c) => ({ x: c.x, y: c.y, r: radius }))];
    try {
      for (let i = 1; i < m; i += 2) {
        rows[i] = [];
        for (let j = 0; j < n - 1; j++) {
          rows[i][j] = tangentToTwo(rows[i - 1][j], rows[i - 1][j + 1], radius);
        }
        rows[i + 1] = new Array(n);
        const left = tangentToWall(p1.x + radius, rows[i][0], radius);
        rows[i + 1][0] = checkCrossing(left, rows[i - 1][0], rows[i][0], radius);
        for (let j = 1; j < n - 1; j++) {
          rows[i + 1][j] = tangentToTwo(rows[i][j - 1], rows[i][j], radius);
        }
        const right = tangentToWall(p2.x - radius, rows[i][n - 2], radius);
        rows[i + 1][n - 1] = checkCrossing(right, rows[i - 1][n - 1], rows[i][n - 2], radius);
      }
    } catch (error) {
      // Faithful to the applet: leave the finished rows in place.
    }
    for (let i = 0; i < m; i++) {
      if (!rows[i]) rows[i] = [];
      for (const c of rows[i]) if (c) c.r = radius;
    }
    return rows;
  }

  function withRows(setup, explored) {
    return {
      n: setup.n,
      percent: setup.percent,
      p1: setup.p1,
      p2: setup.p2,
      radius: setup.radius,
      bottom: setup.bottom.map((c) => ({ x: c.x, y: c.y })),
      rows: rowsOf(setup),
      explored: explored === true,
    };
  }

  /** The position a new rack starts from. */
  function start(options) {
    const opt = options || {};
    const n = clampInt(opt.n, N_MIN, N_MAX, N_DEFAULT);
    const percent = clampInt(opt.percent, P_MIN, P_MAX, P_DEFAULT);
    const state = withRows(reset(n, percent), false);
    state.showStatement = opt.showStatement === true;
    return state;
  }

  /** Change N: the applet rebuilds the whole rack from scratch. */
  function setN(state, value) {
    const n = clampInt(value, N_MIN, N_MAX, state.n);
    if (n === state.n) return state;
    const setup = reset(n, state.percent);
    const next = withRows(setup, state.explored);
    next.showStatement = state.showStatement;
    return next;
  }

  /** The applet pushes the bottom row apart before changing the radius. */
  function upgradeForRadius(setup) {
    const { n, radius, p1, p2, bottom } = setup;
    for (let i = 0; i < n; i++) bottom[i].y = p1.y - radius;
    bottom[0].x = p1.x + radius;
    bottom[n - 1].x = p2.x - radius;
    const pushRight = (i, limit) => {
      if (i >= limit) return;
      if (bottom[i + 1].x - bottom[i].x < 2 * radius) {
        bottom[i + 1].x = bottom[i].x + 2 * radius;
        pushRight(i + 1, limit);
      }
    };
    const pushLeft = (i, limit) => {
      if (i <= limit) return;
      if (bottom[i].x - bottom[i - 1].x < 2 * radius) {
        bottom[i - 1].x = bottom[i].x - 2 * radius;
        pushLeft(i - 1, limit);
      }
    };
    for (let i = 0; i < n - 1; i++) pushRight(i, n - 2);
    for (let i = n - 1; i >= 0; i--) pushLeft(i, 0);
    return setup;
  }

  /** Move the percent slider, exactly as the applet's adjustment listener does. */
  function setPercent(state, value) {
    const percent = clampInt(value, P_MIN, P_MAX, state.percent);
    if (percent === state.percent) return state;
    const setup = {
      n: state.n,
      percent,
      p1: state.p1,
      p2: state.p2,
      radius: state.radius,
      bottom: state.bottom.map((c) => ({ x: c.x, y: c.y })),
    };
    upgradeForRadius(setup);
    setup.radius = radiusFor(setup.p2.x - setup.p1.x, setup.n, percent);
    const next = withRows(setup, true);
    next.showStatement = state.showStatement;
    return next;
  }

  /** The "Show statement" checkbox, which draws helper lines in the applet. */
  function setStatement(state, on) {
    if (state.showStatement === (on === true)) return state;
    const next = Object.assign({}, state, { showStatement: on === true, explored: true });
    return next;
  }

  /**
   * Drag bottom bottle `index` to x. The applet refuses positions that leave
   * no room for the bottles between the dragged one and a side wall, then
   * pushes its neighbours away before recomputing the rows.
   */
  function drag(state, index, x) {
    const n = state.n;
    if (!Number.isInteger(index) || index < 1 || index > n - 2) return state;
    const r = state.radius;
    if (!Number.isFinite(x)) return state;
    let target = x;
    if (target - state.p1.x - 2 * r * index - r < 0) target = state.bottom[index].x + 3;
    else if (state.p2.x - target - 2 * r * (n - 1 - index) - r < 0) target = state.bottom[index].x - 3;
    const bottom = state.bottom.map((c) => ({ x: c.x, y: c.y }));
    bottom[index].x = target;
    const pushRight = (i, limit) => {
      if (i >= limit) return;
      if (bottom[i + 1].x - bottom[i].x < 2 * r) {
        bottom[i + 1].x = bottom[i].x + 2 * r;
        pushRight(i + 1, limit);
      }
    };
    const pushLeft = (i, limit) => {
      if (i <= limit) return;
      if (bottom[i].x - bottom[i - 1].x < 2 * r) {
        bottom[i - 1].x = bottom[i].x - 2 * r;
        pushLeft(i - 1, limit);
      }
    };
    pushLeft(index, 1);
    pushRight(index, n - 2);
    const setup = {
      n,
      percent: state.percent,
      p1: state.p1,
      p2: state.p2,
      radius: r,
      bottom,
    };
    const next = withRows(setup, true);
    next.showStatement = state.showStatement;
    return next;
  }

  /* ------------------------------------------------------ reading the result */

  /** The top row of a rack: row 2N-2, containing N bottles. */
  function topRow(state) {
    return state.rows[state.rows.length - 1] || [];
  }

  /**
   * Group a row into horizontal shelves. Two bottles share a shelf when
   * their centres differ by less than `tol` in y.
   */
  function levels(row, tol) {
    const epsilon = tol === undefined ? 1e-6 : tol;
    const groups = [];
    for (const c of row) {
      if (!c) continue;
      const group = groups.find((g) => Math.abs(g.y - c.y) <= epsilon);
      if (group) {
        group.count++;
        group.minX = Math.min(group.minX, c.x);
        group.maxX = Math.max(group.maxX, c.x);
      } else {
        groups.push({ y: c.y, count: 1, minX: c.x, maxX: c.x });
      }
    }
    return groups;
  }

  /** The height of the very top pair, used by the applet's statement lines. */
  function topHeight(state) {
    let y = state.p1.y;
    for (const c of topRow(state)) {
      if (c && c.y - state.radius < y) y = c.y - state.radius;
    }
    return y;
  }

  return {
    WIDTH, HEIGHT, N_MIN, N_MAX, N_DEFAULT, P_MIN, P_MAX, P_DEFAULT,
    start, setN, setPercent, setStatement, drag,
    reset, rowsOf, radiusFor, tangentToTwo, tangentToWall, circleCrossings,
    topRow, levels, topHeight,
  };
})();
