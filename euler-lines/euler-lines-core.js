"use strict";

/*
 * Euler Lines in Siamese Triangles, from Alexander Bogomolny's applet EulerLines.
 *
 * Three lines through a point A cross a base line at B, C and D, which makes
 * the "Siamese" triangles ABC and ACD (they share the side AC) and the big
 * triangle ABD. Each triangle has an orthocenter H, a circumcenter O, a
 * centroid G, and the Euler line through H and O. The fact to find: when the
 * Euler line of ACD is parallel to AB, the Euler line of ABC is parallel to
 * AD, and the two meet on the base line.
 *
 * The idea the code relies on: put the foot of the perpendicular from A at 0
 * on the base line, with B at b, D at d and A at height h. The one point C
 * that makes this happen is at c = -h^2 (b + d) / (h^2 + 3 b d).
 *
 * This file is the logic and nothing else. It defines one global,
 * EulerLinesCore. A position is plain data and functions return new ones.
 */
const EulerLinesCore = (() => {
  /* The board, laid out by the applet's own rules for a 400 by 360 canvas. */
  const WIDTH = 400;
  const HEIGHT = 360;
  const MARGIN = 6;
  /* An Euler line is drawn only when H and O are more than this far apart. */
  const MIN_EULER = 1;
  /* A side shorter than this is not drawn. */
  const MIN_SIDE = 0.5;
  /* "Parallel" on the screen: within this many degrees. */
  const PARALLEL_DEG = 0.5;

  const OPTIONS = ["orthocenters", "circumcenters", "centroids", "altitudes",
    "bisectors", "medians", "euler", "names", "two"];
  /* The six points that can be dragged: A, the two ends of the base line,
     and the free end of each of the lines through A. */
  const POINTS = ["A", "baseRight", "baseLeft", "endD", "endC", "endB"];
  /* The four lines, each given by two draggable points. */
  const LINES = {
    AD: ["A", "endD"],
    AC: ["A", "endC"],
    AB: ["A", "endB"],
    base: ["baseRight", "baseLeft"],
  };

  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const cross = (u, v) => u.x * v.y - u.y * v.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const inBoard = (p) => ({
    x: clamp(p.x, MARGIN, WIDTH - MARGIN),
    y: clamp(p.y, MARGIN, HEIGHT - MARGIN),
  });

  /** The applet's opening picture, with "Show names" on. */
  function start() {
    const fifth = Math.trunc(WIDTH / 5);
    const low = HEIGHT - 20;
    return {
      points: {
        A: { x: 2 * fifth, y: 40 },
        baseRight: { x: WIDTH - 20, y: HEIGHT / 2 },
        baseLeft: { x: 20, y: low },
        endD: { x: WIDTH - fifth, y: low },
        endC: { x: WIDTH - 2 * fifth, y: low },
        endB: { x: WIDTH - 3 * fifth, y: low },
      },
      options: {
        orthocenters: false, circumcenters: false, centroids: false,
        altitudes: false, bisectors: false, medians: false,
        euler: false, names: true, two: true,
      },
      moved: false,
    };
  }

  const copy = (state) => {
    const points = {};
    for (const k of POINTS) points[k] = { x: state.points[k].x, y: state.points[k].y };
    return { points, options: Object.assign({}, state.options), moved: state.moved };
  };

  /** Moves one draggable point, kept on the board. */
  function movePoint(state, name, p) {
    if (!POINTS.includes(name) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    const next = copy(state);
    next.points[name] = inBoard(p);
    next.moved = true;
    return next;
  }

  /** Slides a whole line: both of its points move by the same amount, as far
      as the board allows. */
  function moveLine(state, name, dx, dy) {
    if (!LINES[name] || !Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    const ends = LINES[name].map((k) => state.points[k]);
    const sx = clamp(dx, MARGIN - Math.min(...ends.map((p) => p.x)),
      WIDTH - MARGIN - Math.max(...ends.map((p) => p.x)));
    const sy = clamp(dy, MARGIN - Math.min(...ends.map((p) => p.y)),
      HEIGHT - MARGIN - Math.max(...ends.map((p) => p.y)));
    const next = copy(state);
    for (const k of LINES[name]) {
      next.points[k] = { x: next.points[k].x + sx, y: next.points[k].y + sy };
    }
    next.moved = true;
    return next;
  }

  /** Ticks or unticks one of the applet's boxes. */
  function setOption(state, name, on) {
    if (!OPTIONS.includes(name)) return null;
    const next = copy(state);
    next.options[name] = Boolean(on);
    return next;
  }

  /** Where line pq meets line rs, or null if they are parallel. */
  function meet(p, q, r, s) {
    const u = sub(q, p), v = sub(s, r);
    const den = cross(u, v);
    if (Math.abs(den) <= 1e-9 * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) return null;
    const t = cross(sub(r, p), v) / den;
    return { x: p.x + u.x * t, y: p.y + u.y * t };
  }

  /** The three crossing points B, C, D on the base line (null if parallel). */
  function crossings(state) {
    const P = state.points;
    const at = (end) => meet(P.A, P[end], P.baseRight, P.baseLeft);
    return { A: P.A, B: at("endB"), C: at("endC"), D: at("endD") };
  }

  /** Centres and Euler line of triangle UVW, or null if it is flat. */
  function centres(U, V, W) {
    if (!U || !V || !W) return null;
    const v = sub(V, U), w = sub(W, U);
    const area2 = cross(v, w);
    const longest = Math.max(dist(U, V), dist(V, W), dist(W, U));
    if (!(longest > MIN_SIDE) || Math.abs(area2) <= 1e-7 * longest * longest) return null;
    const v2 = v.x * v.x + v.y * v.y, w2 = w.x * w.x + w.y * w.y;
    const O = {
      x: U.x + (w.y * v2 - v.y * w2) / (2 * area2),
      y: U.y + (v.x * w2 - w.x * v2) / (2 * area2),
    };
    const G = { x: (U.x + V.x + W.x) / 3, y: (U.y + V.y + W.y) / 3 };
    const H = { x: 3 * G.x - 2 * O.x, y: 3 * G.y - 2 * O.y };
    const foot = (p, a, b) => {
      const e = sub(b, a);
      const t = ((p.x - a.x) * e.x + (p.y - a.y) * e.y) / (e.x * e.x + e.y * e.y);
      return { x: a.x + e.x * t, y: a.y + e.y * t };
    };
    return {
      H, O, G,
      feet: [foot(U, V, W), foot(V, W, U), foot(W, U, V)],
      /* The midpoints of the sides opposite U, V and W. */
      mids: [mid(V, W), mid(W, U), mid(U, V)],
      euler: dist(H, O) > MIN_EULER,
    };
  }

  /** The triangles on show, in the applet's drawing order. */
  function triangles(state) {
    const x = crossings(state);
    const names = state.options.two ? ["ABC", "ACD"] : ["ABC", "ABD", "ACD"];
    return names.map((name) => {
      const corners = [...name].map((k) => x[k]);
      return { name, corners, centres: centres(...corners) };
    });
  }

  /** The angle between two directions as lines, in degrees, 0 to 90. */
  function lineAngle(u, v) {
    return (Math.atan2(Math.abs(cross(u, v)), Math.abs(u.x * v.x + u.y * v.y)) * 180) / Math.PI;
  }

  /**
   * How far each Euler line is from being parallel to the side the theorem
   * pairs it with: ACD's with AB, and ABC's with AD. Null where there is no
   * Euler line. `parallel` is true when both are, and then `meet` is the
   * point where the two cross.
   */
  function measure(state) {
    const x = crossings(state);
    const one = (corners, other) => {
      const c = centres(...corners);
      if (!c || !c.euler || !other) return { centres: c, angle: null };
      return { centres: c, angle: lineAngle(sub(c.H, c.O), sub(other, x.A)) };
    };
    const acd = one([x.A, x.C, x.D], x.B);
    const abc = one([x.A, x.B, x.C], x.D);
    const parallel = acd.angle !== null && abc.angle !== null &&
      acd.angle <= PARALLEL_DEG && abc.angle <= PARALLEL_DEG;
    return {
      acd: acd.angle,
      abc: abc.angle,
      parallel,
      meet: parallel ? meet(abc.centres.O, abc.centres.H, acd.centres.O, acd.centres.H) : null,
    };
  }

  /**
   * The point C of the base line that makes the Euler line of ACD parallel to
   * AB. Returns { point }, or { any: true } when ABD is equilateral and every
   * C works, or { none: true }.
   */
  function parallelC(state) {
    const P = state.points;
    const x = crossings(state);
    if (!x.B || !x.D || dist(x.B, x.D) <= MIN_SIDE) return { none: true };
    const len = dist(P.baseRight, P.baseLeft);
    if (!(len > MIN_SIDE)) return { none: true };
    const u = { x: (P.baseRight.x - P.baseLeft.x) / len, y: (P.baseRight.y - P.baseLeft.y) / len };
    const along = (p) => (p.x - P.baseLeft.x) * u.x + (p.y - P.baseLeft.y) * u.y;
    const a = along(P.A);
    const foot = { x: P.baseLeft.x + u.x * a, y: P.baseLeft.y + u.y * a };
    const h = dist(P.A, foot);
    if (!(h > MIN_SIDE)) return { none: true };
    const b = along(x.B) - a, d = along(x.D) - a;
    const bottom = h * h + 3 * b * d;
    const top = -h * h * (b + d);
    const scale = h * h + b * b + d * d;
    if (Math.abs(bottom) <= 1e-3 * scale) {
      return Math.abs(b + d) <= 1e-2 * Math.sqrt(scale) ? { any: true } : { none: true };
    }
    const c = top / bottom;
    return { point: { x: foot.x + u.x * c, y: foot.y + u.y * c } };
  }

  /**
   * Turns line AC so that it goes through the special point C. The free end
   * of the line is put as far from A towards C as the board allows (or on the
   * other side of A, if there is no room that way). Returns null if there is
   * no usable C.
   */
  function makeParallel(state) {
    const found = parallelC(state);
    if (!found.point) return null;
    const A = state.points.A;
    const dx = found.point.x - A.x, dy = found.point.y - A.y;
    const len = Math.hypot(dx, dy);
    if (!(len > MIN_SIDE)) return null;
    const reach = (sx, sy) => {
      let t = Infinity;
      if (sx > 0) t = Math.min(t, (WIDTH - MARGIN - A.x) / sx);
      if (sx < 0) t = Math.min(t, (MARGIN - A.x) / sx);
      if (sy > 0) t = Math.min(t, (HEIGHT - MARGIN - A.y) / sy);
      if (sy < 0) t = Math.min(t, (MARGIN - A.y) / sy);
      return t;
    };
    let sx = dx / len, sy = dy / len;
    let t = reach(sx, sy);
    if (t < 40) {
      const back = reach(-sx, -sy);
      if (back > t) { sx = -sx; sy = -sy; t = back; }
    }
    /* Stop level with where the end was, when the line gets there. */
    if (Math.abs(sy) > 1e-9) {
      const level = (state.points.endC.y - A.y) / sy;
      if (level >= 40 && level <= t) t = level;
    }
    const next = copy(state);
    next.points.endC = { x: A.x + sx * t, y: A.y + sy * t };
    next.options.euler = true;
    next.moved = true;
    return next;
  }

  /** "done" once something has been moved with the Euler lines on show. */
  function result(state) {
    return state.moved && state.options.euler ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, MIN_EULER, MIN_SIDE, PARALLEL_DEG, OPTIONS, POINTS, LINES,
    start, movePoint, moveLine, setOption, meet, crossings, centres, triangles,
    lineAngle, measure, parallelC, makeParallel, result,
  };
})();
