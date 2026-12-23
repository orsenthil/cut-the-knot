"use strict";

/*
 * Slanted Rack, from Alexander Bogomolny's applet SlantedRack.
 *
 * Equal bottles (circles of radius R) are stacked in a rack whose two walls
 * are parallel and make the same angle with the floor. N bottles stand on the
 * floor, the outer two against the walls; the layers above hold N-1 and N
 * bottles by turns, 4N-3 layers in all. Nathan Bowler's observation: while
 * the layers keep that pattern, the centres in layer 2N-1 lie on a straight
 * line and layer 4N-3 is level again.
 *
 * The key idea in the code: a bottle resting on two others has its centre
 * where two circles of radius 2R meet (the upper meeting point), and a bottle
 * against a wall has it where such a circle meets the line of centres
 * parallel to that wall. build() follows the applet's Compute() bottle by
 * bottle, including its attempts to move a bottle that would overlap another
 * and its giving up when a bottle has nowhere to go. inspect() then says,
 * from the finished picture alone, whether the pattern really held.
 *
 * Coordinates are the applet's own canvas, 600 by 498, y pointing down.
 * No document and no window: porting/check-slanted-rack.mjs loads this in Node.
 */
const SlantedRackCore = (() => {
  const WIDTH = 600;
  const HEIGHT = 498;
  const N_MIN = 3, N_MAX = 10;
  const ANGLE_MIN = 60, ANGLE_MAX = 120, ANGLE_STEP = 0.5;
  const SIZE_MIN = 0, SIZE_MAX = 100;
  const DEFAULTS = { n: 3, angle: 90, size: 50 };
  /* Bottles that merely touch do not overlap; this forgives rounding. */
  const EPS = 1e-7;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function snap(value, lo, hi, step, fallback) {
    const v = Number(value);
    if (value === null || value === "" || !Number.isFinite(v)) return fallback;
    return clamp(Math.round(v / step) * step, lo, hi);
  }

  /** The rack for a choice of options: floor, walls, bottle radius, corners. */
  function frame(s) {
    const third = Math.floor(HEIGHT / 3);
    const slot = Math.floor(Math.floor((WIDTH - 2 * third) / 2) / (s.n + 1));
    const left = Math.floor((WIDTH - slot * (s.n + 1)) / 2) + 1;
    const floor = HEIGHT * 0.9;
    const p1 = { x: left, y: floor };
    const p2 = { x: WIDTH - left, y: floor };
    const a = (s.angle * Math.PI) / 180;
    /* Unit vector up a wall. */
    const up = { x: s.angle === 90 ? 0 : Math.cos(a), y: -Math.sin(a) };
    const width = p2.x - p1.x;
    const apart = width * Math.sin(a); // distance between the two walls
    const max = apart / 2 / s.n;
    const min = apart / 2 / (s.n + 1) + 0.5;
    let radius = min + ((max - min) * s.size) / 100;
    /* A bottle in each corner, touching the floor and its wall. */
    const cornerL = (r) => ({ x: p1.x + r / Math.tan(a / 2), y: floor - r });
    const cornerR = (r) => ({ x: p2.x - r * Math.tan(a / 2), y: floor - r });
    /* The applet shrinks the bottles a unit at a time if N cannot fit. */
    while (cornerR(radius).x - cornerL(radius).x < 2 * radius * (s.n - 1) - EPS) radius -= 1;
    const wallLength = floor * 0.9;
    return {
      p1, p2, floor, up, width, radius, wallLength,
      cornerL: cornerL(radius),
      cornerR: cornerR(radius),
    };
  }

  /** The applet's starting places for the N-2 bottles it lets you drag. */
  function defaultBalls(s) {
    const f = frame(s);
    const xs = [];
    for (let i = 1; i < s.n - 1; i++) xs.push(f.cornerL.x + (f.width / s.n) * i);
    return xs;
  }

  /** A new position. Changing N, the angle or the size sets the floor anew. */
  function start(options) {
    const o = options || {};
    const s = {
      n: snap(o.n, N_MIN, N_MAX, 1, DEFAULTS.n),
      angle: snap(o.angle, ANGLE_MIN, ANGLE_MAX, ANGLE_STEP, DEFAULTS.angle),
      size: snap(o.size, SIZE_MIN, SIZE_MAX, 1, DEFAULTS.size),
      balls: [],
      statement: !!o.statement,
      radii: !!o.radii,
    };
    s.balls = defaultBalls(s);
    return s;
  }

  function withOptions(s, changes) {
    const o = Object.assign({}, s, changes);
    const next = start(o);
    const same = next.n === s.n && next.angle === s.angle && next.size === s.size;
    if (same) next.balls = s.balls.slice();
    return next;
  }

  /** The N bottles on the floor, left to right. */
  function bottom(s) {
    const f = frame(s);
    const row = [{ x: f.cornerL.x, y: f.cornerL.y }];
    for (const x of s.balls) row.push({ x, y: f.floor - f.radius });
    row.push({ x: f.cornerR.x, y: f.cornerR.y });
    return row;
  }

  /** How far floor bottle i (1..N-2) can go, pushing its neighbours along. */
  function limits(s, i) {
    const f = frame(s);
    return [
      f.cornerL.x + 2 * f.radius * i,
      f.cornerR.x - 2 * f.radius * (s.n - 1 - i),
    ];
  }

  /** Drag floor bottle i to x; the two corner bottles never move. */
  function moveBall(s, i, x) {
    if (!Number.isInteger(i) || i < 1 || i > s.n - 2 || !Number.isFinite(x)) return null;
    const f = frame(s);
    const [lo, hi] = limits(s, i);
    const row = bottom(s).map((p) => p.x);
    row[i] = clamp(x, lo, Math.max(lo, hi));
    const two = 2 * f.radius;
    for (let j = i; j > 1; j--) {
      if (row[j] - row[j - 1] < two) row[j - 1] = row[j] - two;
      else break;
    }
    for (let j = i; j < s.n - 2; j++) {
      if (row[j + 1] - row[j] < two) row[j + 1] = row[j] + two;
      else break;
    }
    return Object.assign({}, s, { balls: row.slice(1, s.n - 1) });
  }

  /* ------------------------------------------------------------ the pile */

  const upper = (a, b) => (a.y < b.y ? a : b);

  /** Centre of a bottle touching two others from above, or null. */
  function onTwo(a, b, r) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return { x: a.x, y: a.y };
    const d = Math.hypot(dx, dy);
    const half = d / 2;
    const h2 = 4 * r * r - half * half;
    if (h2 < -EPS) return null;
    const h = Math.sqrt(Math.max(0, h2));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    return upper(
      { x: mx - (dy / d) * h, y: my + (dx / d) * h },
      { x: mx + (dy / d) * h, y: my - (dx / d) * h },
    );
  }

  /** Signed distance of p from the line through o going up a wall. */
  const across = (p, o, up) => (p.x - o.x) * -up.y + (p.y - o.y) * up.x;

  /**
   * Centre of a bottle that touches a wall and bottle c from above, or null.
   * `at` is any point of the line the centres against that wall run along.
   */
  function onWall(at, up, c, r) {
    const off = across(c, at, up);
    const along = (c.x - at.x) * up.x + (c.y - at.y) * up.y;
    const h2 = 4 * r * r - off * off;
    if (h2 < -EPS) return null;
    const h = Math.sqrt(Math.max(0, h2));
    const point = (t) => ({ x: at.x + up.x * t, y: at.y + up.y * t });
    return upper(point(along + h), point(along - h));
  }

  /**
   * The applet's Compute(). rows[0] is the floor layer; rows[j] has N bottles
   * for even j and N-1 for odd j. If some bottle cannot be placed the pile is
   * cut off just before it, as the applet stops drawing there.
   */
  function build(s) {
    const n = s.n;
    const f = frame(s);
    const r = f.radius, up = f.up;
    const layers = 4 * n - 3;
    const rows = [bottom(s)];
    for (let j = 1; j < layers; j++) rows.push([]);
    const overlap = (a, b) => dist(a, b) < 2 * r - EPS;

    let stopped = null;
    const put = (j, k, p) => {
      if (!p) { stopped = { row: j, k }; throw stopped; }
      rows[j][k] = p;
    };
    /* If bottle (j,k) overlaps `hit`, rest it on a and b instead. */
    const unless = (j, k, hit, a, b) => {
      if (overlap(rows[j][k], hit)) put(j, k, onTwo(a, b, r));
    };
    /* The same against the bottle two layers down: keep it, and add whichever
       of a and b is farther from it sideways. */
    const down = (j, k, low, a, b) => {
      if (!overlap(rows[j][k], low)) return;
      const other = Math.abs(low.x - a.x) > Math.abs(low.x - b.x) ? a : b;
      put(j, k, onTwo(low, other, r));
    };

    try {
      for (let j = 1; j < layers; j += 2) {
        const below = rows[j - 1];
        for (let k = 0; k < n - 1; k++) {
          put(j, k, onTwo(below[k], below[k + 1], r));
          if (k > 0) {
            unless(j, k, rows[j][k - 1], rows[j][k - 1], below[k + 1]);
            if (k < n - 2) unless(j, k, below[k + 2], below[k + 2], below[k]);
            if (j > 1) down(j, k, rows[j - 2][k], below[k], below[k + 1]);
          } else if (Math.abs(across(rows[j][0], f.p1, up)) < r - EPS) {
            put(j, 0, onWall(f.cornerL, up, below[1], r));
          }
          if (j > 1) down(j, k, rows[j - 2][k], below[k], below[k + 1]);
        }
        const mid = rows[j];
        const t = j + 1;
        put(t, 0, onWall(f.cornerL, up, mid[0], r));
        const first = rows[t][0];
        unless(t, 0, below[0], below[0], mid[0]);
        if (dist(first, rows[t][0]) > 0.001 && s.angle > 90) put(t, 0, onWall(f.cornerL, up, below[0], r));
        for (let k = 1; k < n - 1; k++) {
          put(t, k, onTwo(mid[k - 1], mid[k], r));
          unless(t, k, rows[t][k - 1], rows[t][k - 1], mid[k]);
          /* As in the applet, this one adjusts the layer below again. */
          if (j > 1) down(j, k, rows[j - 2][k], below[k - 1], below[k]);
        }
        put(t, n - 1, onWall(f.cornerR, up, mid[n - 2], r));
        if (overlap(rows[t][n - 1], rows[t][n - 2])) put(t, n - 1, onWall(f.cornerR, up, rows[t][n - 2], r));
        if (overlap(rows[t][n - 1], below[n - 1])) put(t, n - 1, onWall(f.cornerR, up, below[n - 1], r));
      }
    } catch (e) {
      if (e !== stopped) throw e;
      rows.length = stopped.row + 1;
      rows[stopped.row].length = stopped.k;
      for (let j = stopped.row + 1; j < rows.length; j++) rows[j] = [];
      if (!rows[stopped.row].length) rows.pop();
    }
    return { rows, layers, complete: !stopped, stopped };
  }

  /* ------------------------------------------------- what the picture shows */

  const TOUCH = 1e-5;

  /**
   * Reads a built pile. brokenAt is the first layer (counting the floor as 1)
   * with a bottle that is not where the pattern puts it: not touching both of
   * its supports, overlapping another bottle, through a wall, or not drawn.
   * topSpread: the difference in height across layer 4N-3.
   * midTilt: the slope of layer 2N-1 from level, in degrees (positive when it
   * rises to the right); midBend: how far its centres stray from that line.
   */
  function inspect(s, pile) {
    const p = pile || build(s);
    const f = frame(s);
    const n = s.n, r = f.radius;
    const all = [];
    let brokenAt = null, overlaps = 0, through = 0;
    const mark = (j) => { if (brokenAt === null || j + 1 < brokenAt) brokenAt = j + 1; };
    const touches = (a, b) => Math.abs(dist(a, b) - 2 * r) < TOUCH;
    /* Distance of a centre inside the walls from the left and right wall. */
    const fromLeft = (c) => across(c, f.p1, f.up);
    const fromRight = (c) => -across(c, f.p2, f.up);

    p.rows.forEach((row, j) => {
      row.forEach((c, k) => {
        for (const o of all) {
          if (dist(c, o.c) < 2 * r - TOUCH) { overlaps++; mark(Math.max(j, o.j)); }
        }
        all.push({ c, j });
        if (fromLeft(c) < r - TOUCH || fromRight(c) < r - TOUCH) { through++; mark(j); }
        if (j === 0) return;
        const under = p.rows[j - 1];
        let ok;
        if (j % 2 === 1) ok = touches(c, under[k]) && touches(c, under[k + 1]) && c.y < Math.max(under[k].y, under[k + 1].y);
        else if (k === 0) ok = Math.abs(fromLeft(c) - r) < TOUCH && touches(c, under[0]);
        else if (k === n - 1) ok = Math.abs(fromRight(c) - r) < TOUCH && touches(c, under[n - 2]);
        else ok = touches(c, under[k - 1]) && touches(c, under[k]);
        if (!ok) mark(j);
      });
    });
    if (!p.complete) mark(p.stopped.row);

    const full = (j) => (p.rows[j] && p.rows[j].length === (j % 2 ? n - 1 : n) ? p.rows[j] : null);
    const top = full(p.layers - 1);
    const mid = full(2 * n - 2);
    let topSpread = null, midTilt = null, midBend = null;
    if (top) {
      const ys = top.map((c) => c.y);
      topSpread = Math.max(...ys) - Math.min(...ys);
    }
    if (mid) {
      const a = mid[0], b = mid[n - 1];
      midTilt = (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI;
      const len = dist(a, b) || 1;
      midBend = Math.max(...mid.map((c) => Math.abs((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / len));
    }
    return { holds: p.complete && brokenAt === null, brokenAt, overlaps, through, topSpread, midTilt, midBend };
  }

  /** "done" once the statement has been shown holding in a tilted rack. */
  function result(s) {
    return s.statement && s.angle !== 90 && inspect(s).holds ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, N_MIN, N_MAX, ANGLE_MIN, ANGLE_MAX, ANGLE_STEP, SIZE_MIN, SIZE_MAX, DEFAULTS,
    frame, start, withOptions, defaultBalls, bottom, limits, moveBall, build, inspect, result,
  };
})();
