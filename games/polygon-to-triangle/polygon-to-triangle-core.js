"use strict";

/*
 * Polygon To Triangle — the geometry behind Alexander Bogomolny's applet
 * PolygonToTriangle (cut-the-knot.org/Curriculum/Geometry/PolygonToTriangle.shtml;
 * the live page still embeds the Java applet, twice).
 *
 * Pick a corner b of a convex polygon. Its neighbours a and c are joined by a
 * diagonal; sliding b along the line through b parallel to ac keeps the area
 * of the ear abc fixed. When the slide puts b on the extension of the side
 * next to a (or next to c), that neighbour lies on the new side and can be
 * dropped. The area of the whole polygon is unchanged and one corner is gone.
 * Repeat: a convex n-gon becomes a triangle of the same area.
 *
 * This file is the logic only: no document, no window, no storage. It defines
 * one global, PolygonToTriangleCore, and every position is plain data. The
 * detail follows the bytecode: Reset()'s angles, GeoSDoub.GetParallelTo's
 * factor 100, IsCollinear's |cross| < 50 tolerance, PointInSegment.Compute's
 * coefficient, and the swapped names of ZoomIn/ZoomOut (the buttons themselves
 * say what they do on screen).
 */

const PolygonToTriangleCore = (() => {
  // PolygonToTrianglePanel: SetSpin(NSpin, NEdit, 3, 40, 7).
  const MIN_N = 3;
  const MAX_N = 40;
  const DEFAULT_N = 7;
  // Canvas.init/Reset use getSize(): centre (w/2, 10h/19), radius min(w,h)/4.
  // The port's viewBox is 400 by 380, so these are (200, 200) and 95.
  const WIDTH = 400;
  const HEIGHT = 380;
  const CENTER = { x: WIDTH / 2, y: (HEIGHT * 10) / 19 };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 4;
  // Zoom methods use getSize()/2, and ZoomOut multiplies by 1.2 while the
  // misnamed ZoomIn divides by 1.2. The labelled buttons call those methods
  // crosswise, so "Zoom in" grows the figure on screen.
  const ZOOM_CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const ZOOM = 1.2;
  // PolygonToTriangleCanvas.IsCollinear.
  const COLLINEAR_TOLERANCE = 50;
  // GeoSDoub.GetParallelTo(p, a, b) = p + 100 * (a - b).
  const PARALLEL_FACTOR = 100;

  const copy = (p) => ({ x: p.x, y: p.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clampN = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return DEFAULT_N;
    return Math.min(MAX_N, Math.max(MIN_N, Math.round(v)));
  };

  /** A deterministic stand-in for Math.random(), so tests can be repeated. */
  function seeded(seed) {
    let s = (Number(seed) >>> 0) || 1;
    return () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  /** Reset(): equally spaced corners with a Math.random()*PI/N jitter each. */
  function initialPoints(n, rand) {
    const points = [];
    for (let i = 0; i < n; i++) {
      const angle = ((2 * Math.PI) / n) * i + (rand() * Math.PI) / n;
      points.push({
        x: CENTER.x + RADIUS * Math.cos(angle),
        y: CENTER.y + RADIUS * Math.sin(angle),
      });
    }
    return points;
  }

  /**
   * A fresh picture. `options.points` supplies a whole polygon (used by the
   * logic test); otherwise `options.seed` fixes the applet's random angles.
   */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? DEFAULT_N : o.n);
    const points = Array.isArray(o.points) && o.points.length === n && o.points.every(finite)
      ? o.points.map(copy)
      : initialPoints(n, seeded(o.seed === undefined ? 1 : o.seed));
    return { n, points, removed: [], drag: null, moves: 0, explored: false };
  }

  /** The applet's IsCollinear: |cross(Q-P, R-P)| < 50, in board units squared. */
  function isCollinear(P, Q, R) {
    return Math.abs(cross(sub(Q, P), sub(R, P))) < COLLINEAR_TOLERANCE;
  }

  /** GeoSDoub.GetParallelTo(p, a, b). */
  function parallelPoint(p, a, b) {
    return { x: p.x + PARALLEL_FACTOR * (a.x - b.x), y: p.y + PARALLEL_FACTOR * (a.y - b.y) };
  }

  /** Foot of a perpendicular onto the infinite line through a and b. */
  function project(p, a, b) {
    const d = sub(b, a);
    const len2 = dot(d, d);
    if (!(len2 > 0)) return null;
    return add(a, mul(d, dot(sub(p, a), d) / len2));
  }

  /** Exact intersection of the lines ab and cd; null if they are parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /**
   * The two PointInSegment objects made in mousePressed. PIS1 watches the
   * previous-but-one corner and can drop the previous corner; PIS2 watches the
   * next-but-one and can drop the next corner. They are checked in that order.
   */
  function candidates(points, j) {
    const n = points.length;
    const prev = (j + n - 1) % n;
    const next = (j + 1) % n;
    return [
      { P: points[(j + n - 2) % n], Q: points[j], R: points[prev], rIndex: prev, side: "previous" },
      { P: points[(j + 2) % n], Q: points[j], R: points[next], rIndex: next, side: "next" },
    ];
  }

  /** mousePressed on corner j: make the pink diagonal and orange shear line. */
  function grab(state, j) {
    if (!state || !Number.isInteger(j) || j < 0 || j >= state.points.length) return null;
    const n = state.points.length;
    if (n <= 2) return null; // the applet's `size <= 2` guard
    const prev = (j + n - 1) % n;
    const next = (j + 1) % n;
    const base = copy(state.points[j]);
    // Line2 joins the corner to GetParallelTo(corner, prev, next); its
    // direction is therefore prev - next.
    const dir = sub(state.points[prev], state.points[next]);
    return { ...state, drag: { index: j, base, dir } };
  }

  /** mouseDragged / Mover.UpdateLocation: slide the corner along its line. */
  function dragTo(state, target) {
    if (!state || !state.drag || !finite(target)) return null;
    const line2a = state.drag.base;
    const line2b = parallelPoint(line2a,
      state.points[(state.drag.index + state.points.length - 1) % state.points.length],
      state.points[(state.drag.index + 1) % state.points.length]);
    const at = project(target, line2a, line2b);
    if (!at || !finite(at)) return null;
    const points = state.points.map(copy);
    points[state.drag.index] = at;
    return { ...state, points, explored: true };
  }

  /** PointInSegment.Compute(P, Q, R): the parameter of R along segment PQ. */
  function coefficient(P, Q, R) {
    const den = (P.x - Q.x) ** 2 + (P.y - Q.y) ** 2;
    if (!den) return NaN;
    return ((P.x - R.x) * (P.x - Q.x) + (P.y - R.y) * (P.y - Q.y)) / den;
  }

  /**
   * mouseReleased / CheckDrag: if a watched neighbour has become collinear,
   * snap it onto the new side, drop it from the draggable points and remember
   * its position on that side. Otherwise only end the drag.
   */
  function finishDrag(state) {
    if (!state || !state.drag) return state;
    for (const c of candidates(state.points, state.drag.index)) {
      if (!isCollinear(c.P, c.Q, c.R)) continue;
      const coef = coefficient(c.P, c.Q, c.R);
      if (!Number.isFinite(coef)) break;
      const onSide = { x: c.P.x + coef * (c.Q.x - c.P.x), y: c.P.y + coef * (c.Q.y - c.P.y) };
      const points = state.points.filter((_, i) => i !== c.rIndex).map(copy);
      const removed = [...state.removed, {
        point: onSide, coef, side: "previous-and-" + c.side,
        a: copy(c.P), b: copy(c.Q),
      }];
      return {
        ...state, points, removed, drag: null,
        moves: state.moves + 1, explored: true,
        last: { type: "remove", index: c.rIndex, dragged: state.drag.index, side: c.side, coef },
      };
    }
    return { ...state, drag: null, last: { type: "shear", index: state.drag.index } };
  }

  /** One complete shear, for callers that do not run a pointer themselves. */
  function shear(state, j, target) {
    const grabbed = grab(state, j);
    if (!grabbed) return null;
    const moved = dragTo(grabbed, target);
    return moved ? finishDrag(moved) : null;
  }

  /** The two exact slide targets that would drop corner j's neighbours. */
  function earTargets(state, j) {
    if (!state || j < 0 || j >= state.points.length) return [];
    const n = state.points.length;
    const prev = (j + n - 1) % n;
    const next = (j + 1) % n;
    const base = state.points[j];
    const along = parallelPoint(base, state.points[prev], state.points[next]);
    return candidates(state.points, j).map((c) => ({
      side: c.side,
      point: lineIntersection(c.P, c.R, base, along),
    }));
  }

  /** The visible button names; the Java methods they call are cross-wired. */
  function zoom(state, direction) {
    if (!state || (direction !== "in" && direction !== "out")) return null;
    const factor = direction === "in" ? ZOOM : 1 / ZOOM; // ZoomOut/ZoomIn
    const scale = (p) => ({
      x: ZOOM_CENTER.x + (p.x - ZOOM_CENTER.x) * factor,
      y: ZOOM_CENTER.y + (p.y - ZOOM_CENTER.y) * factor,
    });
    const removed = state.removed.map((r) => ({ ...r, point: scale(r.point), a: scale(r.a), b: scale(r.b) }));
    return {
      ...state, points: state.points.map(scale), removed, drag: null,
      moves: state.moves + 1, explored: true,
      last: { type: "zoom", direction },
    };
  }

  /** Reset() keeps the current N unless the spinner changed it first. */
  function reset(state, options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? (state ? state.n : DEFAULT_N) : o.n);
    const fresh = start({ n, seed: o.seed === undefined ? Math.floor(Math.random() * 4294967296) : o.seed });
    return { ...fresh, last: { type: "reset" } };
  }

  function setN(state, n) {
    return reset(state, { n });
  }

  /** Signed shoelace sum (twice the area); positive for counter-clockwise. */
  function signedArea(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const p = points[i], q = points[(i + 1) % points.length];
      sum += p.x * q.y - p.y * q.x;
    }
    return sum / 2;
  }

  const area = (state) => Math.abs(signedArea(state.points));
  const earArea = (a, b, c) => Math.abs(cross(sub(b, a), sub(c, a))) / 2;

  /** A strict convexity test, allowing the tiny wobble of floating points. */
  function isConvex(points, tolerance) {
    const eps = tolerance === undefined ? 1e-7 : tolerance;
    if (points.length < 3) return false;
    let sign = 0;
    for (let i = 0; i < points.length; i++) {
      const z = cross(sub(points[(i + 1) % points.length], points[i]),
        sub(points[(i + 2) % points.length], points[(i + 1) % points.length]));
      if (Math.abs(z) <= eps) continue;
      const s = Math.sign(z);
      if (sign && s !== sign) return false;
      sign = s;
    }
    return sign !== 0;
  }

  const isTriangle = (state) => !!state && state.points.length === 3;
  const result = (state) => (state && state.explored ? "done" : null);

  /** A compact list for tests and the tutor; only real controls are listed. */
  function legalMoves(state) {
    if (!state) return [];
    return [
      ...state.points.map((_, i) => ({ type: "shear", index: i, target: state.points[i] })),
      { type: "zoom", direction: "in" },
      { type: "zoom", direction: "out" },
      { type: "n", n: MIN_N },
      { type: "n", n: MAX_N },
      { type: "reset" },
    ];
  }

  /** Dispatcher over the same pure functions the page calls directly. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "shear") return shear(state, m.index, m.target);
    if (m.type === "zoom") return zoom(state, m.direction);
    if (m.type === "n") return setN(state, m.n);
    if (m.type === "reset") return reset(state, m.options);
    return null;
  }

  return {
    MIN_N, MAX_N, DEFAULT_N, WIDTH, HEIGHT, CENTER, RADIUS, ZOOM_CENTER,
    ZOOM, COLLINEAR_TOLERANCE, PARALLEL_FACTOR,
    start, grab, dragTo, finishDrag, shear, earTargets, zoom, reset, setN,
    coefficient, isCollinear, parallelPoint, project, lineIntersection,
    signedArea, area, earArea, isConvex, isTriangle, result,
    legalMoves, move, copy, add, sub, mul, dot, cross, finite, clampN, seeded,
  };
})();
