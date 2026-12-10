"use strict";

/*
 * Circumcircle In Equal Segments — Alexander Bogomolny's applet.
 *
 * A quadrilateral ABCD has diagonals meeting at P. A point E slides on the
 * side BC and a point F on the side AD, always at the same fraction of
 * their side: BE/BC = DF/DA = t (t starts at 0.6). The line EF meets the
 * diagonals again at Q (on BD) and R (on AC), and the circle through P, Q
 * and R is drawn. As the picture is dragged that circle moves, but it
 * always passes through one fixed point O: the second meeting of the
 * circles through P, B, C and through P, A, D (the "hint" circles). So the
 * moving circle is a pencil through P and O.
 *
 * The code is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, CircumcircleInEqualSegmentsCore, so the
 * page loads it with a plain <script> and
 * porting/check-circumcircle-in-equal-segments.mjs loads it in Node.
 *
 * Applet details kept: the four corners start at the applet's integer-
 * division positions for a 400x300 canvas; E and F are tied together by one
 * coefficient (dragging either one slides the other to the matching
 * fraction, and moving a corner keeps the fractions); E and F may sit on
 * the extension of their side line, not only on the segment; the drawn
 * circle is kept in a short trail (at most "#circles" circles, 1 to 100,
 * replacing the newest one every fifth redraw, oldest dropped first), and
 * grabbing a point clears the trail. The position is plain data: four
 * vertices, one fraction, the trail and the display options.
 */
const CircumcircleInEqualSegmentsCore = (() => {
  const VIEW = { x: 0, y: 0, width: 400, height: 300 };
  const PAD = 12;               // room for the handles and their labels
  const START_T = 0.6;          // the applet's initial coef
  const SPREAD = 5;             // one retained circle per five redraws
  const MIN_CIRCLES = 1, MAX_CIRCLES = 100;

  const point = (x, y) => ({ x: x, y: y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const lerp = (p, q, t) => point(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* Java's integer division, as in the applet's init for a 400x300 canvas. */
  const jdiv = (a, b) => Math.trunc(a / b);
  const HOME = [
    point(jdiv(VIEW.width, 5), jdiv(4 * VIEW.height, 5)),       // A
    point(jdiv(VIEW.width, 3), jdiv(4 * VIEW.height, 5)),       // B
    point(jdiv(4 * VIEW.width, 5), jdiv(3 * VIEW.height, 5)),   // C
    point(jdiv(VIEW.width, 3), jdiv(VIEW.height, 6)),           // D
  ];

  function clampPoint(p) {
    return point(
      clamp(p.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD),
      clamp(p.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD),
    );
  }

  /* DoubLine.CreateMidPoint: the parameter is weighted toward a. */
  function pointAt(a, b, t) {
    return point(a.x * t + b.x * (1 - t), a.y * t + b.y * (1 - t));
  }

  /* Fraction s with a + s(b-a) closest to p (orthogonal projection). */
  function fractionOnLine(p, a, b) {
    const u = sub(b, a);
    const len2 = dot(u, u);
    if (!Number.isFinite(len2) || len2 < 1e-18) return null;
    return dot(sub(p, a), u) / len2;
  }

  /* Project p onto the line ab, then keep the result inside the board. */
  function clampOnLine(p, a, b) {
    const t = fractionOnLine(p, a, b);
    if (t === null) return clampPoint(p);
    let lo = -Infinity, hi = Infinity;
    const axes = [[a.x, b.x - a.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD],
                  [a.y, b.y - a.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD]];
    for (const [start, dir, mn, mx] of axes) {
      if (Math.abs(dir) < 1e-15) continue;
      const t1 = (mn - start) / dir, t2 = (mx - start) / dir;
      lo = Math.max(lo, Math.min(t1, t2));
      hi = Math.min(hi, Math.max(t1, t2));
    }
    const tc = hi >= lo && Number.isFinite(lo) ? clamp(t, lo, hi) : t;
    return clampPoint(lerp(a, b, tc));
  }

  /** The two marked points: E on BC, F on AD, at fraction t of each side. */
  function sidePoints(state) {
    const v = state.vertices;
    return [lerp(v[1], v[2], state.t), lerp(v[3], v[0], state.t)];
  }

  /** Intersection of two lines, or null when they are parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** Circumcircle from the two perpendicular bisectors. */
  function circumcircle(a, b, c) {
    const m1 = midpoint(a, b), m2 = midpoint(b, c);
    const o = lineIntersection(m1, point(m1.x + (b.y - a.y), m1.y - (b.x - a.x)),
                               m2, point(m2.x + (c.y - b.y), m2.y - (c.x - b.x)));
    if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.y)) return null;
    const r = dist(o, a);
    if (!Number.isFinite(r) || r < 1e-9) return null;
    return { c: o, r: r };
  }

  /** The two meetings of two circles (standard radical-axis computation). */
  function circleIntersection(a, b) {
    const dx = b.c.x - a.c.x, dy = b.c.y - a.c.y;
    const d = Math.hypot(dx, dy);
    if (!d || d > a.r + b.r || d < Math.abs(a.r - b.r)) return [];
    const t = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
    const h2 = a.r * a.r - t * t;
    if (h2 < 0) return [];
    const h = Math.sqrt(h2);
    const base = point(a.c.x + (dx * t) / d, a.c.y + (dy * t) / d);
    if (h < 1e-10) return [base];
    return [point(base.x - (dy * h) / d, base.y + (dx * h) / d),
            point(base.x + (dy * h) / d, base.y - (dx * h) / d)];
  }

  /** Other(points, reference): the meeting farthest from the reference. */
  function other(points, reference) {
    if (points.length === 0) return null;
    if (points.length === 1) return points[0];
    return dist(points[0], reference) >= dist(points[1], reference) ? points[0] : points[1];
  }

  function distanceToLine(p, a, b) {
    return dist(p, lerp(a, b, fractionOnLine(p, a, b) || 0));
  }

  /* ------------------------------------------------------------ the trail */

  /* Compute's bookkeeping: count redraws, every fifth replaces the newest
   * retained circle, and the oldest is dropped past the maximum. */
  function pushCircle(trail, count, circle, maxCircles) {
    let next = trail.slice();
    let n = (count + 1) % SPREAD;
    if (n === 0 && next.length) next.pop();
    if (circle) next.push({ c: point(circle.c.x, circle.c.y), r: circle.r });
    while (next.length > maxCircles) next.shift();
    return { trail: next, count: n };
  }

  function clampCircles(value) {
    const n = Math.trunc(Number(value));
    if (!Number.isFinite(n)) return MIN_CIRCLES;
    return clamp(n, MIN_CIRCLES, MAX_CIRCLES);
  }

  /* ------------------------------------------------------------ geometry */

  /** All the objects on the board, in board units, or null if degenerate. */
  function geometry(state) {
    const v = state.vertices;
    const ef = sidePoints(state);
    const E = ef[0], F = ef[1];
    const P = lineIntersection(v[0], v[2], v[1], v[3]);        // AC x BD
    if (!P) return null;
    const Q = lineIntersection(E, F, v[1], v[3]);               // EF x BD
    const R = lineIntersection(E, F, v[0], v[2]);               // EF x AC
    if (!Q || !R) return null;
    const circle = circumcircle(P, Q, R);
    const hintPBC = circumcircle(P, v[1], v[2]);
    const hintPAD = circumcircle(P, v[0], v[3]);
    let O = null;
    if (hintPBC && hintPAD) O = other(circleIntersection(hintPBC, hintPAD), P);
    return {
      vertices: v, E: E, F: F, P: P, Q: Q, R: R,
      circle: circle, hintPBC: hintPBC, hintPAD: hintPAD, O: O,
      gap: circle && O ? Math.abs(dist(circle.c, O) - circle.r) : null,
    };
  }

  /** The state a new drawing starts from. */
  function start(options) {
    const o = options || {};
    const state = {
      vertices: (o.vertices || HOME).map((p) => point(p.x, p.y)),
      t: o.t === undefined ? START_T : o.t,
      explored: false,
      maxCircles: clampCircles(o.maxCircles === undefined ? MIN_CIRCLES : o.maxCircles),
      showNames: o.showNames === undefined ? true : !!o.showNames,
      showHint: o.showHint === undefined ? true : !!o.showHint,
      trail: [], trailCount: 0,
    };
    const g = geometry(state);
    const pushed = pushCircle([], 0, g && g.circle, state.maxCircles);
    state.trail = pushed.trail;
    state.trailCount = pushed.count;
    return state;
  }

  /** Reset restores the applet's four corners and fraction, keeping the
   * display options the player set. */
  function reset(state) {
    const s = start({
      maxCircles: state ? state.maxCircles : MIN_CIRCLES,
      showNames: state ? state.showNames : true,
      showHint: state ? state.showHint : true,
    });
    s.explored = !!(state && state.explored);
    return s;
  }

  function withTrail(state, next) {
    const s = Object.assign({}, state, {
      vertices: state.vertices.map((p) => point(p.x, p.y)),
      trail: next.trail, trailCount: next.count, explored: true,
    });
    return s;
  }

  /** Dragging a corner: E and F keep their fractions (UpdateE/UpdateF). */
  function moveVertex(state, i, p) {
    if (!Number.isInteger(i) || i < 0 || i > 3 || !p) return state;
    const v = state.vertices.map((q) => point(q.x, q.y));
    v[i] = clampPoint(point(p.x, p.y));
    const base = Object.assign({}, state, { vertices: v });
    const g = geometry(base);
    return withTrail(base, pushCircle(state.trail, state.trailCount, g && g.circle, state.maxCircles));
  }

  /** Dragging E or F: the other one follows to the same fraction. */
  function moveSidePoint(state, which, p) {
    if ((which !== 0 && which !== 1) || !p) return state;
    const v = state.vertices;
    const ends = which === 0 ? [v[1], v[2]] : [v[3], v[0]];
    const t = fractionOnLine(point(p.x, p.y), ends[0], ends[1]);
    if (t === null || !Number.isFinite(t)) return state;
    const base = Object.assign({}, state, {
      vertices: v.map((q) => point(q.x, q.y)), t: t,
    });
    const g = geometry(base);
    return withTrail(base, pushCircle(state.trail, state.trailCount, g && g.circle, state.maxCircles));
  }

  /** Grabbing a point clears the retained circles, as mousePressed does. */
  function resetTrail(state) {
    return Object.assign({}, state, { trail: [], trailCount: 0 });
  }

  function setMaxCircles(state, value) {
    const n = clampCircles(value);
    return Object.assign({}, state, {
      maxCircles: n,
      trail: state.trail.slice(Math.max(0, state.trail.length - n)),
    });
  }

  function setShowNames(state, on) {
    return Object.assign({}, state, { showNames: !!on });
  }

  function setShowHint(state, on) {
    return Object.assign({}, state, { showHint: !!on });
  }

  function describe(state) {
    const g = geometry(state);
    if (!g || !g.circle) {
      return "Move a corner until the diagonals and the line EF meet properly.";
    }
    return "E and F are at the same fraction of their sides, and the circle through P, Q and R passes through O.";
  }

  /* An illustration, not a game: there is no win and no loss. */
  function result(state) {
    return null;
  }

  return {
    VIEW: VIEW, HOME: HOME, PAD: PAD, START_T: START_T, SPREAD: SPREAD,
    MIN_CIRCLES: MIN_CIRCLES, MAX_CIRCLES: MAX_CIRCLES,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, midpoint: midpoint, lerp: lerp, clamp: clamp,
    clampPoint: clampPoint, pointAt: pointAt,
    fractionOnLine: fractionOnLine, clampOnLine: clampOnLine,
    distanceToLine: distanceToLine,
    lineIntersection: lineIntersection, circumcircle: circumcircle,
    circleIntersection: circleIntersection, other: other,
    sidePoints: sidePoints, geometry: geometry,
    pushCircle: pushCircle, clampCircles: clampCircles,
    start: start, reset: reset, resetTrail: resetTrail,
    moveVertex: moveVertex, moveSidePoint: moveSidePoint,
    setMaxCircles: setMaxCircles, setShowNames: setShowNames, setShowHint: setShowHint,
    result: result, describe: describe,
  };
})();
