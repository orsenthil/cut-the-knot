"use strict";

/*
 * NBottle Coloring - the geometry behind Alexander Bogomolny's applet
 * NBottleColoring, the one on Nathan Bowler's "Bottles in a Wine Rack:
 * Proofs and Generalizations" page.
 *
 * N equal bottles stand on the floor of a rack between two vertical walls.
 * Above them are 2N-1 rows: N bottles, N-1, N, N-1, ... up to N again. A
 * bottle in a higher row rests in the hollow between the two bottles below
 * it (or between a wall and one bottle), so it is tangent to both. The
 * surprising fact is that the top row comes out level, whatever the spacing
 * of the bottom row, as long as the bottles are not too far apart.
 *
 * Clicking a bottle in the second row highlights the chain of rhombi and
 * isosceles triangles Nathan Bowler's proof walks: bold sides are "Joins",
 * faint sides and triangle bases are "OtherSides", and the chain runs from
 * the bottom row to the pair of top bottles.
 *
 * The one idea the code relies on: a bottle of radius r tangent to two
 * bottles of the same radius has its centre at an intersection of the two
 * circles of radius 2r drawn around their centres, and the applet takes the
 * upper one. A bottle tangent to a wall x = k is found the same way, by
 * intersecting that 2r circle with the wall. Everything else is the applet's
 * loop bookkeeping, kept in the same order, including its silent give-up
 * when a tangent cannot be found.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, NBottleColoringCore, so the page loads it
 * with a plain <script> and porting/check-n-bottle-coloring.mjs loads it in
 * Node. The position is plain JSON (numbers, booleans, arrays, plain
 * objects), so it can be saved and handed to the tutor as it is.
 */
const NBottleColoringCore = (() => {
  // The applet's own constants: a 400x300 canvas, N from 3 to 10 (default 4),
  // and the percent scrollbar from 0 to 100 (default 50). The Java scrollbar
  // is built with maximum 105 and visible extent 5, so its thumb only ever
  // reaches 100.
  const WIDTH = 400;
  const HEIGHT = 300;
  const N_MIN = 3;
  const N_MAX = 10;
  const N_DEFAULT = 4;
  const P_MIN = 0;
  const P_MAX = 100;
  const P_DEFAULT = 50;

  function clampInt(value, lo, hi, fallback) {
    const v = Number(value);
    if (!Number.isFinite(v)) return fallback;
    return Math.max(lo, Math.min(hi, Math.round(v)));
  }

  /* ------------------------------------------- the applet's intersection math */

  /*
   * GeoSDoub.Intersect(c1, r1, c2, r2), the applet's circle-circle crossing,
   * transcribed from its bytecode. It switches on whether the centres differ
   * more in x or in y; both branches solve the same radical-line quadratic,
   * just with the axes exchanged. It returns null for a negative discriminant
   * and, when the centres are less than a pixel apart in both directions,
   * two copies of the first centre.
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
    return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
  }

  /* GeoSDoub.Intersect(DoubLine, DoubCircle) for the vertical wall x = wall. */
  function wallCrossings(wall, centre, radius) {
    const dx = wall - centre.x;
    const disc = radius * radius - dx * dx;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    return [{ x: wall, y: centre.y + root }, { x: wall, y: centre.y - root }];
  }

  /* TangentToTwo and TangentToLineAndCircle both take the upper crossing. */
  function upper(points, referenceY) {
    if (!points) return null;
    return points[0].y < referenceY ? points[0] : points[1];
  }

  /** A bottle of radius r resting in the hollow above two equal bottles. */
  function tangentToTwo(a, b, r) {
    return upper(circleCrossings(a, 2 * r, b, 2 * r), a.y);
  }

  /** A bottle of radius r tangent to the wall and to one bottle below it. */
  function tangentToWall(wall, c, r) {
    return upper(wallCrossings(wall, c, 2 * r), c.y);
  }

  /*
   * CheckCrossing(candidate, lower, neighbour): the applet tests whether the
   * wall-tangent candidate still meets `lower` and, if so, uses the circle
   * tangent to `lower` and `neighbour` instead. Kept literally from the
   * bytecode, including which pair each call receives.
   */
  function checkCrossing(candidate, lower, neighbour, r) {
    const points = circleCrossings(candidate, r, lower, r);
    return points ? tangentToTwo(lower, neighbour, r) : candidate;
  }

  /* ----------------------------------------------------------- construction */

  /**
   * The applet's Reset layout: the two wall points, the radius for this N and
   * percent, and the bottom row. Percent 0 leaves room for an (N+1)st bottle,
   * percent 100 makes N bottles exactly fill the floor.
   */
  function reset(n, percent) {
    const third = Math.floor(HEIGHT / 3);
    const gap = Math.floor((WIDTH - 2 * third) / (n + 1));
    const margin = Math.floor((WIDTH - gap * (n + 1)) / 2) + 1;
    const p1 = { x: margin, y: HEIGHT * 0.9 };
    const p2 = { x: WIDTH - margin, y: p1.y };
    const radius = radiusFor(p2.x - p1.x, n, percent);
    const bottom = [];
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? p1.x + radius
        : i === n - 1 ? p2.x - radius
          : p1.x + radius + ((p2.x - p1.x) / n) * i;
      bottom.push({ x, y: p1.y - radius });
    }
    return { n, percent, p1, p2, radius, bottom };
  }

  /** The radius at a given percent: linear between the two exact fits. */
  function radiusFor(span, n, percent) {
    const near = span / (2 * n);       // percent 100: exactly N bottles fit
    const far = span / (2 * (n + 1));  // percent 0: an (N+1)st would almost fit
    return far + ((near - far) * percent) / 100;
  }

  /**
   * Rebuild all 2N-1 rows from the N bottom centres. The applet wraps this
   * whole loop in a silent `catch (Exception)`: when a tangent cannot be
   * found it stops and keeps the rows computed so far. A JavaScript null
   * throws just as a Java null does, so the same catch is the faithful port.
   */
  function rowsOf(setup) {
    const { n, p1, p2, radius, bottom } = setup;
    const m = 2 * n - 1;
    const rows = [bottom.map((c) => ({ x: c.x, y: c.y }))];
    try {
      for (let i = 1; i < m; i += 2) {
        rows[i] = [];
        for (let j = 0; j < n - 1; j++) {
          rows[i][j] = tangentToTwo(rows[i - 1][j], rows[i - 1][j + 1], radius);
        }
        rows[i + 1] = new Array(n).fill(null);
        const left = tangentToWall(p1.x + radius, rows[i][0], radius);
        rows[i + 1][0] = checkCrossing(left, rows[i - 1][0], rows[i][0], radius);
        for (let j = 1; j < n - 1; j++) {
          rows[i + 1][j] = tangentToTwo(rows[i][j - 1], rows[i][j], radius);
        }
        const right = tangentToWall(p2.x - radius, rows[i][n - 2], radius);
        rows[i + 1][n - 1] = checkCrossing(right, rows[i - 1][n - 1], rows[i][n - 2], radius);
      }
    } catch (error) {
      // Faithful to the applet: keep the rows that were finished.
    }
    for (let i = 0; i < m; i++) if (!rows[i]) rows[i] = [];
    return rows;
  }

  /* ------------------------------------------------------------ the state */

  function setupOf(state) {
    const { p1, p2 } = reset(state.n, state.percent);
    return {
      n: state.n,
      percent: state.percent,
      p1,
      p2,
      radius: radiusFor(p2.x - p1.x, state.n, state.percent),
      bottom: state.bottom.map((c) => ({ x: c.x, y: c.y })),
    };
  }

  /** The position a new rack starts from. */
  function start(options) {
    const opt = options || {};
    const n = clampInt(opt.n, N_MIN, N_MAX, N_DEFAULT);
    const percent = clampInt(opt.percent, P_MIN, P_MAX, P_DEFAULT);
    const setup = reset(n, percent);
    return {
      n,
      percent,
      bottom: setup.bottom,
      showStatement: opt.showStatement === true,
      picked: null,
      explored: false,
    };
  }

  /** Change N: the applet rebuilds the whole rack from scratch. */
  function setN(state, value) {
    const n = clampInt(value, N_MIN, N_MAX, state.n);
    if (n === state.n) return state;
    const setup = reset(n, state.percent);
    return {
      n,
      percent: state.percent,
      bottom: setup.bottom,
      showStatement: state.showStatement,
      picked: null, // Reset makes the chain vectors new and empty
      explored: state.explored,
    };
  }

  /** Push the bottom bottles apart; kept exactly as the applet's method. */
  function upgradeForRadius(bottom, n, radius, p1, p2) {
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
    return bottom;
  }

  /**
   * Move the percent slider, exactly as the applet's adjustment listener does:
   * first push the bottom row apart for the OLD radius, then change it.
   */
  function setPercent(state, value) {
    const percent = clampInt(value, P_MIN, P_MAX, state.percent);
    if (percent === state.percent) return state;
    const setup = setupOf(state);
    const bottom = upgradeForRadius(
      state.bottom.map((c) => ({ x: c.x, y: c.y })), state.n, setup.radius, setup.p1, setup.p2);
    return {
      n: state.n,
      percent,
      bottom,
      showStatement: state.showStatement,
      picked: state.picked,
      explored: true,
    };
  }

  /** The "Show statement" checkbox. */
  function setStatement(state, on) {
    const showStatement = on === true;
    if (state.showStatement === showStatement) return state;
    return {
      n: state.n, percent: state.percent, bottom: state.bottom.map((c) => ({ x: c.x, y: c.y })),
      showStatement, picked: state.picked, explored: true,
    };
  }

  /** Click a second-row bottle: pick it, or clear the chain with null. */
  function pick(state, index) {
    const picked = Number.isInteger(index) && index >= 0 && index <= state.n - 2 ? index : null;
    if (picked === state.picked) return state;
    return {
      n: state.n, percent: state.percent, bottom: state.bottom.map((c) => ({ x: c.x, y: c.y })),
      showStatement: state.showStatement, picked, explored: true,
    };
  }

  /**
   * Drag bottom bottle `index` to x, as the applet's mouseDragged does: if the
   * target leaves no room for the bottles between it and a wall, nudge it 3
   * units back and stop; otherwise push the neighbours out of the way.
   */
  function drag(state, index, x) {
    const n = state.n;
    if (!Number.isInteger(index) || index < 1 || index > n - 2) return state;
    if (!Number.isFinite(x)) return state;
    const { radius, p1, p2 } = setupOf(state);
    const bottom = state.bottom.map((c) => ({ x: c.x, y: c.y }));
    bottom[index].x = x;
    if (bottom[index].x - p1.x - 2 * radius * index - radius < 0) {
      bottom[index].x += 3;
    } else if (p2.x - bottom[index].x - 2 * radius * (n - 1 - index) - radius < 0) {
      bottom[index].x -= 3;
    } else {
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
      pushLeft(index, 1);
      pushRight(index, n - 2);
    }
    return {
      n, percent: state.percent, bottom,
      showStatement: state.showStatement, picked: state.picked, explored: true,
    };
  }

  /* -------------------------------------------------- the Bowler chain */

  /*
   * GrowJoins from the bytecode. Joins[k] lists pairs (x, y): a bold segment
   * from Circle[k+1][x] to Circle[k][y]. OtherSides lists rectangles read as
   * pairs of bottle indices (x, y) and (width, height) for faint segments.
   * A point p in row k means the rhombus / triangle has p.x on its lower
   * side and p.y on its upper side; the parity of k decides which corners
   * the next row continues from. Kept branch for branch.
   */
  function growJoins(n, joins, otherSides, k) {
    const m = 2 * n - 1;
    if (k === m - 1) return;
    for (const p of joins[k - 1]) {
      if (k % 2 === 1) {
        if (p.x < p.y) {
          if (p.y === n - 1) {
            joins[k].push({ x: p.y, y: p.x });
            otherSides.push([k + 1, p.y, k - 1, p.y]);
          } else {
            joins[k].push({ x: p.y, y: p.y });
            otherSides.push([k, p.x, k + 1, p.y]);
            otherSides.push([k, p.y, k - 1, p.y]);
          }
        } else if (p.y > 0) {
          joins[k].push({ x: p.y, y: p.y - 1 });
          otherSides.push([k, p.y - 1, k - 1, p.y]);
          otherSides.push([k + 1, p.y, k, p.y]);
        } else {
          joins[k].push({ x: p.y, y: p.x });
          otherSides.push([k + 1, p.y, k - 1, p.y]);
        }
      } else if (p.x > p.y) {
        joins[k].push({ x: p.y, y: p.y });
        otherSides.push([k, p.y, k - 1, p.y]);
        otherSides.push([k + 1, p.y, k, p.y + 1]);
      } else {
        joins[k].push({ x: p.y, y: p.y + 1 });
        otherSides.push([k, p.y + 1, k - 1, p.y]);
        otherSides.push([k + 1, p.y, k, p.y]);
      }
    }
    growJoins(n, joins, otherSides, k + 1);
  }

  /*
   * CollectJoins(i): start at the second-row bottle i, with the rhombus it
   * makes with bottom bottles i and i+1, and the matching rhombus in the top
   * row. Returns the applet's two vectors, plus the segments in the order the
   * applet draws them.
   */
  function chainFor(n, index) {
    const m = 2 * n - 1;
    const joins = Array.from({ length: m - 1 }, () => []);
    const otherSides = [];
    joins[0].push({ x: index, y: index });
    joins[0].push({ x: index, y: index + 1 });
    otherSides.push([0, index, 0, index + 1]);
    otherSides.push([m - 1, n - 1 - (index + 1), m - 1, n - 1 - index]);
    growJoins(n, joins, otherSides, 1);
    const bold = [];
    for (let k = 0; k < m - 1; k++) {
      for (const p of joins[k]) bold.push([[k + 1, p.x], [k, p.y]]);
    }
    const thin = otherSides.map((r) => [[r[0], r[1]], [r[2], r[3]]]);
    return { joins, otherSides, bold, thin };
  }

  /* ------------------------------------------------------ reading the state */

  /** Everything the page needs to draw the rack. */
  function picture(state) {
    const setup = setupOf(state);
    return {
      width: WIDTH,
      height: HEIGHT,
      n: state.n,
      m: 2 * state.n - 1,
      percent: state.percent,
      radius: setup.radius,
      p1: setup.p1,
      p2: setup.p2,
      rows: rowsOf(setup),
    };
  }

  /** The chain of the picked second-row bottle, or null. */
  function chain(state) {
    return state.picked === null ? null : chainFor(state.n, state.picked);
  }

  /**
   * The applet's ShowDots: the wall bottles of every row and the whole bottom
   * row get a centre dot, red in row 1. The applet's own loop paints only
   * [1][0] red although every second-row bottle is clickable; following the
   * page ("the ones in the next row - those with the red center - can be
   * clicked"), this marks them all.
   */
  function dots(state) {
    const out = [];
    const m = 2 * state.n - 1;
    for (let row = 0; row < m; row++) {
      const count = row % 2 === 0 ? state.n : state.n - 1;
      for (let col = 0; col < count; col++) {
        if (row === 1) out.push({ row, col, color: "red" });
        else if (row === 0 || col === 0 || col === state.n - 1) out.push({ row, col, color: "yellow" });
      }
    }
    return out;
  }

  /**
   * The two short horizontal lines the applet draws above each top-row bottle
   * when "Show statement" is checked, as segments.
   */
  function statementLines(state) {
    const pic = picture(state);
    const top = pic.rows[pic.m - 1] || [];
    const lines = [];
    for (let i = 0; i < top.length; i++) {
      const c = top[i];
      if (!c) continue;
      for (let d = 1; d <= 2; d++) {
        lines.push([{ x: c.x - pic.radius, y: c.y - pic.radius - d },
          { x: c.x + pic.radius, y: c.y - pic.radius - d }]);
      }
    }
    return lines;
  }

  /** Group a row into horizontal shelves: centres within tol in y. */
  function levels(row, tol) {
    const epsilon = tol === undefined ? 1e-6 : tol;
    const groups = [];
    for (const c of row) {
      if (!c) continue;
      const group = groups.find((g) => Math.abs(g.y - c.y) <= epsilon);
      if (group) group.count++;
      else groups.push({ y: c.y, count: 1 });
    }
    return groups;
  }

  /** A demo is finished once it has been explored. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, N_MIN, N_MAX, N_DEFAULT, P_MIN, P_MAX, P_DEFAULT,
    start, setN, setPercent, setStatement, pick, drag, result,
    picture, chain, chainFor, dots, statementLines, levels,
    reset, radiusFor, rowsOf, tangentToTwo, tangentToWall, circleCrossings,
  };
})();
