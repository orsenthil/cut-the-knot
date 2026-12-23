"use strict";

/*
 * CliffordCore — Clifford's chain for up to seven lines.
 *
 * Each of the seven lines is held by its two endpoints, points[2i] and
 * points[2i+1].  Show any subset of the lines and the chain appears:
 *
 *   3 lines   the three crossings lie on one circle;
 *   4 lines   the four circumcircles of the four triples meet at a point;
 *   5 lines   the five such meeting points lie on one circle;
 *   6 lines   the six such circles meet at a point;
 *   7 lines   the seven such points lie on one circle.
 *
 * The recursion below is the applet's own, step for step.  For a shown set
 * S with |S| > 3 it first builds the object for every (|S|-1)-subset, then:
 * if that list has an odd number of entries it takes the circle through the
 * first three centres, and if it has an even number it takes the point shared
 * by the first three circles (retrying with the fourth circle in place of
 * the first).  For |S| = 3 the object is the circumcircle of the three
 * pairwise crossings.  The colours follow the list length:
 * index (length-2)/2 in [gray, magenta, red, blue, darkGray, orange, green].
 *
 * Two display switches gate the whole computation, exactly as in the applet:
 * with both Circles and Intersections off nothing is found at all; with only
 * Circles on, the three-line circles are drawn but a four-line meeting point
 * is never returned, so the five- and seven-line circles (which are drawn
 * through those meeting points) never appear; with only Intersections on, the
 * meeting points are found and drawn but no circle is drawn.  The underlying
 * GeoSDoub helpers are also transcribed literally: line intersections and
 * circumcentres are NaN when |det| < 1, circle intersections use the X branch
 * when |dx| > 1, else the Y branch when |dy| > 1, else a doubled centre,
 * and two points count as equal when their squared distance is below 0.1.
 *
 * No document, no window, no storage: one global, plain data in and out.
 * An illustration has no win or loss, so result() is always null.
 */
const CliffordCore = (() => {
  const WIDTH = 480, HEIGHT = 360; // the drawing board, in board units
  const N_LINES = 7;               // applet: m_NLines = 7
  const N_POINTS = 2 * N_LINES;
  const MARGIN = 20;               // applet: m_A = 20 (random points sit this far from an edge)
  const EQ2 = 0.1;                 // DoubPoint.Equals: squared distance < 0.1
  const COLORS = ["gray", "magenta", "red", "blue", "darkGray", "orange", "green"];
  const DOT_RADIUS = 3;            // FindCommonPoint's little circle

  const clonePoint = (p) => ({ x: p.x, y: p.y });
  const cloneCircle = (c) => (c ? { x: c.x, y: c.y, r: c.r } : null);
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
  const finiteCircle = (c) => Boolean(c) && finite(c) && Number.isFinite(c.r);
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* A fixed, well-spread opening layout: every line joins opposite edges,
     as a random line does, but the same every time the page loads. */
  const DEFAULT_POINTS = [
    { x: 87.9, y: 10.8 }, { x: 152.6, y: 342.6 },
    { x: 385.9, y: 2.2 }, { x: 118.2, y: 353.8 },
    { x: 13.7, y: 314 }, { x: 472.3, y: 50.8 },
    { x: 253.1, y: 4.8 }, { x: 80.6, y: 341.1 },
    { x: 4.5, y: 336.2 }, { x: 477.7, y: 91.5 },
    { x: 4.3, y: 50.6 }, { x: 474.7, y: 246.4 },
    { x: 9.9, y: 19.4 }, { x: 153.7, y: 345.5 },
  ].map(clonePoint);

  /** GeoSDoub.Intersect(p1,p2,p3,p4): lines through the four points, NaN when |det| < 1. */
  function intersectPoints(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.Intersect(line, line), where a line is its two endpoints. */
  function intersectLines(a, b) {
    return intersectPoints(a[0], a[1], b[0], b[1]);
  }

  /** GeoSDoub.FindCircumcenter: the two perpendicular bisectors meet here. */
  function findCircumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const o1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const o2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    return intersectPoints(m1, o1, m2, o2);
  }

  /** CircleThroughThreePoints: centre from FindCircumcenter, radius = distance to a. */
  function circleThrough(a, b, c) {
    const centre = findCircumcenter(a, b, c);
    return { x: centre.x, y: centre.y, r: distance(centre, a) };
  }

  /** GeoSDoub.IntersectCirclesX(c1,c2): solve x = slope*y + intercept for y. */
  function intersectCirclesX(c1, c2) {
    const slope = -(c1.y - c2.y) / (c1.x - c2.x);
    const intercept = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y
      - c1.r * c1.r + c2.r * c2.r) / (2 * (c1.x - c2.x));
    const u = intercept - c1.x;
    const quadA = slope * slope + 1;
    const halfB = slope * u - c1.y;
    const quadC = u * u + c1.y * c1.y - c1.r * c1.r;
    const disc = halfB * halfB - quadA * quadC;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-halfB + root) / quadA, y2 = (-halfB - root) / quadA;
    return [{ x: slope * y1 + intercept, y: y1 }, { x: slope * y2 + intercept, y: y2 }];
  }

  /** GeoSDoub.IntersectCirclesY(c1,c2): the same with x and y swapped. */
  function intersectCirclesY(c1, c2) {
    const slope = -(c1.x - c2.x) / (c1.y - c2.y);
    const intercept = (c1.x * c1.x - c2.x * c2.x + c1.y * c1.y - c2.y * c2.y
      - c1.r * c1.r + c2.r * c2.r) / (2 * (c1.y - c2.y));
    const u = intercept - c1.y;
    const quadA = slope * slope + 1;
    const halfB = slope * u - c1.x;
    const quadC = u * u + c1.x * c1.x - c1.r * c1.r;
    const disc = halfB * halfB - quadA * quadC;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x1 = (-halfB + root) / quadA, x2 = (-halfB - root) / quadA;
    return [{ x: x1, y: slope * x1 + intercept }, { x: x2, y: slope * x2 + intercept }];
  }

  /** GeoSDoub.Intersect(circle, circle), with near-coincident centres doubled. */
  function intersectCircles(c1, c2) {
    if (Math.abs(c1.x - c2.x) > 1) return intersectCirclesX(c1, c2);
    if (Math.abs(c1.y - c2.y) > 1) return intersectCirclesY(c1, c2);
    return [clonePoint(c1), clonePoint(c1)];
  }

  /** DoubPoint.Equals: squared distance below 0.1 (NaN is never equal). */
  function pointsEqual(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    return dx * dx + dy * dy < EQ2;
  }

  /* ------------------------------------------------------------ the position */

  function cloneState(s) {
    return {
      points: s.points.map(clonePoint),
      shown: s.shown.slice(),
      showCircles: Boolean(s.showCircles),
      showCommon: Boolean(s.showCommon),
    };
  }

  /** The position a new game starts from: seven fixed lines, the first four shown. */
  function start(options) {
    const o = options || {};
    const pts = (Array.isArray(o.points) && o.points.length === N_POINTS && o.points.every(finite))
      ? o.points.map(clonePoint) : DEFAULT_POINTS.map(clonePoint);
    const shown = Array.from({ length: N_LINES }, (_, i) =>
      o.shown ? Boolean(o.shown[i]) : i < 4);
    return {
      points: pts,
      shown,
      showCircles: Boolean(o.showCircles),
      showCommon: Boolean(o.showCommon),
    };
  }

  /** The applet's RandomPoint(side, second): a point on one edge band. */
  function randomPoint(side, second, rand, width, height) {
    const r = typeof rand === "function" ? rand : Math.random;
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    const inset = r() * MARGIN;
    if (side === 0) {
      return second === 0 ? { x: r() * w, y: inset } : { x: r() * w, y: h - inset };
    }
    return second === 0 ? { x: inset, y: r() * h } : { x: w - inset, y: r() * h };
  }

  /** Fourteen fresh endpoints: for each line a random side, then its two points. */
  function newPoints(rand, width, height) {
    const r = typeof rand === "function" ? rand : Math.random;
    const pts = [];
    for (let i = 0; i < N_LINES; i++) {
      const side = Math.floor(r() * 2);
      pts.push(randomPoint(side, 0, r, width, height), randomPoint(side, 1, r, width, height));
    }
    return pts;
  }

  /** PointIsEligible: strictly inside the board, with the applet's margins. */
  function eligible(p, width, height) {
    const w = width === undefined ? WIDTH : width;
    const h = height === undefined ? HEIGHT : height;
    return finite(p) && p.x > 2 && p.y > 0 && p.x < w && p.y < h - 2;
  }

  /** The same position with one endpoint moved (kept inside the board). */
  function withPoint(state, index, p) {
    if (!state || !Number.isInteger(index) || index < 0 || index >= N_POINTS || !finite(p)) return state;
    const next = cloneState(state);
    next.points[index] = {
      x: clampNum(p.x, 3, WIDTH - 1),
      y: clampNum(p.y, 1, HEIGHT - 3),
    };
    return next;
  }

  /** The same position with one endpoint of one line moved ("a" or "b"). */
  function withLinePoint(state, lineIndex, end, p) {
    if (end !== "a" && end !== "b") return state;
    return withPoint(state, 2 * lineIndex + (end === "b" ? 1 : 0), p);
  }

  /** The same position with one line shown or hidden. */
  function withShown(state, i, on) {
    if (!state || !Number.isInteger(i) || i < 0 || i >= N_LINES) return state;
    const next = cloneState(state);
    next.shown[i] = Boolean(on);
    return next;
  }

  /** The same position with the Circles or Intersections switch set. */
  function withFlag(state, key, on) {
    if (!state || (key !== "showCircles" && key !== "showCommon")) return state;
    const next = cloneState(state);
    next[key] = Boolean(on);
    return next;
  }

  /* ------------------------------------------------------------- the chain */

  /**
   * The applet's DrawCircles / DoDrawCircles / DrawCircle / FindCommonPoint /
   * CircleThroughThreePoints, with the drawing collected as data.
   *
   * Returns { shown, events, result }:
   *  - shown is the list of shown line indices, in order;
   *  - events are the drawn objects, each once, in first-drawn order:
   *      { type:"circle", subset, level, colorIndex, color, circle:{x,y,r} }
   *      { type:"point",  subset, level, colorIndex, color, point, radius:3 }
   *    A circle event is present only when Circles is on; a point event only
   *    when Intersections is on.  The returned *result* circle objects are
   *    computed either way the switches allow (see the header).
   *  - result is the top shown set's object (a real circle, or an r=3 circle
   *    at a common point), or null.
   */
  function analyse(state) {
    const shown = [];
    for (let i = 0; i < N_LINES; i++) if (state.shown[i]) shown.push(i);
    const events = [];
    if (shown.length <= 2) return { shown, events, result: null };

    const showCircles = Boolean(state.showCircles);
    const showCommon = Boolean(state.showCommon);
    const cache = new Map();

    const lineOf = (i) => [state.points[2 * i], state.points[2 * i + 1]];

    function circleThroughEvent(a, b, c, subset, colorIndex) {
      const circle = circleThrough(a, b, c);
      if (showCircles) {
        events.push({
          type: "circle", subset: subset.slice(), level: subset.length,
          colorIndex, color: COLORS[colorIndex] || "ink", circle: cloneCircle(circle),
        });
      }
      return circle;
    }

    function findCommon(A, B, C, subset, colorIndex) {
      if (!showCommon) return null;
      const p = intersectCircles(A, B);
      const q = intersectCircles(A, C);
      if (!p || !q) return null;
      let common = null;
      if (pointsEqual(p[0], q[0]) || pointsEqual(p[0], q[1])) common = p[0];
      else if (pointsEqual(p[1], q[0]) || pointsEqual(p[1], q[1])) common = p[1];
      else return null;
      events.push({
        type: "point", subset: subset.slice(), level: subset.length,
        colorIndex, color: COLORS[colorIndex] || "ink",
        point: clonePoint(common), radius: DOT_RADIUS,
      });
      return { x: common.x, y: common.y, r: DOT_RADIUS };
    }

    function drawFromResults(results, subset) {
      const colorIndex = Math.floor((results.length - 2) / 2);
      if (results.length % 2 === 0) {
        let found = findCommon(results[0], results[1], results[2], subset, colorIndex);
        if (!found) found = findCommon(results[3], results[1], results[2], subset, colorIndex);
        return found;
      }
      return circleThroughEvent(results[0], results[1], results[2], subset, colorIndex);
    }

    function doDraw(indices) {
      const key = indices.join(",");
      if (cache.has(key)) return cloneCircle(cache.get(key));
      let result = null;
      if (showCircles || showCommon) {
        if (indices.length > 3) {
          const results = [];
          for (let omit = 0; omit < indices.length; omit++) {
            const sub = indices.filter((_, j) => j !== omit);
            const c = doDraw(sub);
            if (c) results.push(c);
          }
          if (results.length > 2) result = drawFromResults(results, indices);
        } else if (indices.length === 3) {
          const p01 = intersectLines(lineOf(indices[0]), lineOf(indices[1]));
          const p12 = intersectLines(lineOf(indices[1]), lineOf(indices[2]));
          const p20 = intersectLines(lineOf(indices[2]), lineOf(indices[0]));
          result = circleThroughEvent(p01, p12, p20, indices, 0);
        }
      }
      cache.set(key, cloneCircle(result));
      return cloneCircle(result);
    }

    const result = doDraw(shown);
    return { shown, events, result };
  }

  /** An illustration has neither a win nor a loss. */
  function result(/* state */) {
    return null;
  }

  return {
    WIDTH, HEIGHT, N_LINES, N_POINTS, MARGIN, EQ2, COLORS, DOT_RADIUS,
    DEFAULT_POINTS,
    start, randomPoint, newPoints, eligible,
    withPoint, withLinePoint, withShown, withFlag,
    intersectPoints, intersectLines, findCircumcenter, circleThrough,
    intersectCirclesX, intersectCirclesY, intersectCircles, pointsEqual,
    analyse, result,
    distance, finite, finiteCircle, clonePoint, cloneCircle, cloneState,
  };
})();
