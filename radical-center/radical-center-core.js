"use strict";

/*
 * Radical Center, from Alexander Bogomolny's applet RadicalCenter.
 *
 * Two circles with centres O1 and O2 touch at T. P is dragged on their common
 * tangent (the vertical line through T), and two lines through P meet the
 * circles in A1, B1 and A2, B2. The page claims those four points are concyclic;
 * the third circle then has the two secants as its radical axes with the given
 * circles, and all three axes meet at P, the radical centre.
 *
 * The one idea the code relies on is the applet's own construction, transcribed
 * from RadicalCenterCanvas.init/AlignCenters/RedefineCircles/DrawCircle/GetCircle,
 * from CTKMoveableDoub's Fix/UpdateLocation (a point with Fix(1) keeps its x,
 * Fix(2) keeps its y) and from GeoSDoub's Intersect(DoubLine, DoubCircle)
 * (the X/Y branch with a one-pixel cutoff), Intersect(DoubPoint x4) and
 * FindCircumcenter. Dragging T realigns the two centres with T and P with the
 * tangent; the circle radii are always Dist(T, centre).
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, RadicalCenterCore, so the page loads it with
 * a plain <script> and porting/check-radical-center.mjs loads it in Node.
 * Positions are plain data and no function changes what it is given.
 */
const RadicalCenterCore = (() => {
  /** The page embeds the applet at 500 by 450; these are its own dimensions. */
  const DEFAULT_WIDTH = 500;
  const DEFAULT_HEIGHT = 450;
  /** CTKMoveableDoub's m_Fixed codes, from its bytecode. */
  const FIX = { NONE: 0, X: 1, Y: 2 };
  const NAMES = ["T", "O1", "O2", "P", "S1", "S2"];
  /** GeoSDoub.Intersect switches branch only when the spread is over one pixel. */
  const BRANCH_EPS = 1;
  /** The label offsets the applet uses for A, B and O, S, P. */
  const HANDLE_OFFSET = 5;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const copy = (p) => ({ x: p.x, y: p.y });

  /** Which coordinate a drag may change: P keeps x, O1/O2/S1/S2 keep y. */
  function fixed(name) {
    if (name === "P") return FIX.X;
    if (name === "T") return FIX.NONE;
    return FIX.Y;
  }

  /**
   * RadicalCenterCanvas.init. All the divisions are Java integer divisions.
   * ShowNames is 1 on the page's second embedding, which is the one ported.
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? DEFAULT_WIDTH : o.width;
    const height = o.height === undefined ? DEFAULT_HEIGHT : o.height;
    const xT = Math.trunc(width / 2);
    const yT = Math.trunc(height * 3 / 5);
    const left = Math.trunc(width / 7);
    const right = Math.trunc(width / 8);
    const T = { x: xT, y: yT };
    const O1 = { x: T.x - left, y: T.y };
    const O2 = { x: T.x + right, y: T.y };
    return {
      width, height, showNames: true,
      points: {
        T, O1, O2,
        P: { x: T.x, y: Math.trunc(height / 8) },
        S1: { x: O1.x - left, y: height - 30 },
        S2: { x: O2.x + right, y: height - 30 },
      },
    };
  }

  /** Reset restores the starting positions but keeps the board and names. */
  function reset(state) {
    const s = start({ width: state.width, height: state.height });
    s.showNames = state.showNames;
    return s;
  }

  function setShowNames(state, on) {
    return { ...state, showNames: !!on };
  }

  /**
   * A drag, as CTKMoveableDoub.IsHit/UpdateLocation do it. `grab` is where the
   * pointer went down; the stored defect is point - grab, so the point follows
   * the pointer while keeping that offset. It defaults to the point itself,
   * which is how a keyboard step (or Geom's handle) moves a point to `target`.
   * AlignCenters runs after a T drag: O1, O2 share T's y and P shares T's x.
   */
  function movePoint(state, name, target, grab) {
    if (NAMES.indexOf(name) < 0) return state;
    const p = state.points[name];
    const from = grab || p;
    const defect = { x: p.x - from.x, y: p.y - from.y };
    const moved = copy(p);
    if (fixed(name) !== FIX.X) moved.x = defect.x + target.x;
    if (fixed(name) !== FIX.Y) moved.y = defect.y + target.y;
    if (moved.x === p.x && moved.y === p.y) return state;
    const points = { ...state.points, [name]: moved };
    if (name === "T") {
      points.O1 = { ...points.O1, y: moved.y };
      points.O2 = { ...points.O2, y: moved.y };
      points.P = { ...points.P, x: moved.x };
    }
    return { ...state, points };
  }

  /** GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint). */
  function intersectLines(p, q, u, v) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = u.y - v.y, e = v.x - u.x, f = u.x * v.y - u.y * v.x;
    const den = a * e - d * b;
    if (Math.abs(den) < BRANCH_EPS) return { x: NaN, y: NaN };
    return { x: (b * f - e * c) / den, y: (c * d - f * a) / den };
  }

  /** GeoSDoub.FindCircumcenter, then GetCircle's mean of the three distances. */
  function circumcircle(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const p2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    const center = intersectLines(m1, p1, m2, p2);
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { center, radius };
  }

  /* GeoSDoub.IntersectX(DoubLine, DoubCircle): x as a function of y. */

  function intersectLineCircleX(p, q, circle) {
    const slope = (p.x - q.x) / (p.y - q.y);
    const B = q.x - slope * q.y;
    const qa = slope * slope + 1;
    const qb = slope * (B - circle.center.x) - circle.center.y;
    const qc = (B - circle.center.x) ** 2 + circle.center.y ** 2 - circle.radius ** 2;
    let disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const y1 = (-qb + disc) / qa, y2 = (-qb - disc) / qa;
    return [{ x: slope * y1 + B, y: y1 }, { x: slope * y2 + B, y: y2 }];
  }

  /* GeoSDoub.IntersectY(DoubLine, DoubCircle): y as a function of x. */

  function intersectLineCircleY(p, q, circle) {
    const slope = (p.y - q.y) / (p.x - q.x);
    const B = q.y - slope * q.x;
    const qa = slope * slope + 1;
    const qb = slope * (B - circle.center.y) - circle.center.x;
    const qc = (B - circle.center.y) ** 2 + circle.center.x ** 2 - circle.radius ** 2;
    let disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const x1 = (-qb + disc) / qa, x2 = (-qb - disc) / qa;
    return [{ x: x1, y: slope * x1 + B }, { x: x2, y: slope * x2 + B }];
  }

  /** GeoSDoub.Intersect(DoubLine, DoubCircle), with its one-pixel cutoff. */
  function intersectLineCircle(p, q, circle) {
    if (Math.abs(p.y - q.y) > BRANCH_EPS) return intersectLineCircleX(p, q, circle);
    if (Math.abs(p.x - q.x) > BRANCH_EPS) return intersectLineCircleY(p, q, circle);
    return null;
  }

  /**
   * RadicalCenterCanvas.DrawCircle: intersect the two secants with their
   * circles, then draw GetCircle(hits1[0], hits1[1], hits2[0]). If either line
   * misses its circle, the applet returns without drawing the third circle.
   */
  function compute(state) {
    const p = state.points;
    const circle1 = { center: copy(p.O1), radius: dist(p.T, p.O1) };
    const circle2 = { center: copy(p.O2), radius: dist(p.T, p.O2) };
    const hits1 = intersectLineCircle(p.P, p.S1, circle1);
    const hits2 = intersectLineCircle(p.P, p.S2, circle2);
    const drawn = !!hits1 && !!hits2;
    const circle3 = drawn ? circumcircle(hits1[0], hits1[1], hits2[0]) : null;
    // DrawCircle returns before naming any crossing when a line misses.
    return {
      circle1, circle2, circle3,
      hits1: drawn ? hits1 : null, hits2: drawn ? hits2 : null,
      drawn,
      points: drawn ? {
        A1: hits1[0], B1: hits1[1], A2: hits2[0], B2: hits2[1],
      } : null,
      tangent: { x: Math.round(p.T.x), y1: 0, y2: state.height },
    };
  }

  /** The power of p in a circle; equal powers mean p is on a radical axis. */
  function power(circle, p) {
    return sqDist(circle.center, p) - circle.radius ** 2;
  }

  /** Relative distance from B2 to the circle through A1, B1, A2. */
  function cyclicError(result) {
    if (!result || !result.drawn) return NaN;
    const c = result.circle3;
    if (!(c.radius > 0)) return NaN;
    return Math.abs(dist(c.center, result.points.B2) - c.radius) / c.radius;
  }

  /** Largest difference between P's powers in the three circles. */
  function radicalSpread(state, result) {
    const info = result || compute(state);
    if (!info || !info.drawn) return NaN;
    const ps = [info.circle1, info.circle2, info.circle3]
      .map((circle) => power(circle, state.points.P));
    return Math.max(...ps) - Math.min(...ps);
  }

  /** Does the line through a, b pass through p? A sine-style residual. */
  function collinearError(a, b, p) {
    const u = { x: b.x - a.x, y: b.y - a.y };
    const v = { x: p.x - a.x, y: p.y - a.y };
    const un = Math.hypot(u.x, u.y), vn = Math.hypot(v.x, v.y);
    if (!(un > 0) || !(vn > 0)) return NaN;
    return Math.abs((u.x * v.y - u.y * v.x) / (un * vn));
  }

  /** Plain, JSON-safe data for the player's record and the tutor. */
  function position(state, result) {
    const info = result || compute(state);
    return {
      width: state.width, height: state.height,
      showNames: state.showNames,
      points: NAMES.reduce((acc, name) => {
        acc[name] = copy(state.points[name]);
        return acc;
      }, {}),
      drawn: info.drawn,
      circle1: info.drawn ? { center: copy(info.circle1.center), radius: info.circle1.radius } : null,
      circle2: info.drawn ? { center: copy(info.circle2.center), radius: info.circle2.radius } : null,
      circle3: info.circle3 ? { center: copy(info.circle3.center), radius: info.circle3.radius } : null,
      crossing: info.points ? Object.keys(info.points).reduce((acc, name) => {
        acc[name] = copy(info.points[name]);
        return acc;
      }, {}) : null,
    };
  }

  return {
    DEFAULT_WIDTH, DEFAULT_HEIGHT, FIX, NAMES, BRANCH_EPS, HANDLE_OFFSET,
    dist, sqDist, copy, fixed, start, reset, setShowNames, movePoint,
    intersectLines, circumcircle, intersectLineCircleX, intersectLineCircleY,
    intersectLineCircle, compute, power, cyclicError, radicalSpread,
    collinearError, position,
  };
})();
