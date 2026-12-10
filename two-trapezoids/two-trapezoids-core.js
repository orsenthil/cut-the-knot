"use strict";

/*
 * Two Trapezoids (three isosceles trapezoids in a hexagon).
 *
 * Six points O1..O6 are the vertices of a hexagon. Pairing opposite sides
 * gives three quadrilaterals:
 *
 *   O1 O2 O4 O5,   O2 O3 O5 O6,   O3 O4 O6 O1
 *
 * (the vertices are taken in the order written; the first two sides of each
 * quadrilateral are sides of the hexagon, the other two are the segments
 * joining alternate vertices). Dragging any point keeps the first two
 * quadrilaterals isosceles trapezoids, with O1O2 parallel to O4O5, legs
 * O2O4 = O5O1, and likewise for the second. The third quadrilateral is
 * generally neither a trapezoid nor isosceles. It becomes an isosceles
 * trapezoid exactly when the three circumcircles of the quadrilaterals
 * coincide.
 *
 * The one construction the code relies on is the completion of an isosceles
 * trapezoid from three points. Given A, B, C, the fourth point D of the
 * isosceles trapezoid A-B-C-D (bases AB and CD, legs BC and DA) is
 *
 *   D = C + 2*(F - C) + (A - B),
 *
 * where F is the foot of the perpendicular from B to the line through C
 * parallel to AB. Then CD is parallel to AB, and BC and DA have equal
 * length because B-F is perpendicular to C-F. Dragging a point recomputes
 * the points that depend on it with this formula, so the first two
 * trapezoids stay isosceles however the points are dragged.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, TwoTrapezoidsCore, so the page loads it
 * with a plain <script> and porting/check-two-trapezoids.mjs loads it in Node.
 * Positions are plain data; functions never change what they are given.
 */
const TwoTrapezoidsCore = (() => {
  const WIDTH = 400, HEIGHT = 300;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const RADIUS = Math.min(WIDTH, HEIGHT) / 5; // 60 at 400x300
  const NAMES = ["O1", "O2", "O3", "O4", "O5", "O6"];
  // The three quadrilaterals, vertices in order (0-based point indices).
  const QUADS = [[0, 1, 3, 4], [1, 2, 4, 5], [2, 3, 5, 0]];
  // The three circumcircles: three vertices of each quadrilateral.
  const CIRCLE_POINTS = [[0, 1, 4], [1, 2, 5], [2, 3, 0]];
  // Opposite-side pairs of the hexagon and the three long diagonals.
  const PARALLEL_PAIRS = [[0, 1, 3, 4], [1, 2, 4, 5], [2, 3, 5, 0]];
  const DIAGONALS = [[0, 3], [1, 4], [2, 5]];
  // Display tolerance, in board units, for "the circles coincide".
  const COINCIDE_TOL = 1.5;
  // The near-coincidence test for radii alone (0.5 board units).
  const RADII_TOL = 0.5;

  const pt = (x, y) => ({ x: x, y: y });
  const copy = (p) => pt(p.x, p.y);
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => { const d = sub(p, q); return dot(d, d); };
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.NearestPoint(p, a, b): foot of the perpendicular from p to the
      line through a and b, keeping the applet's 0.1 guard (when p is
      essentially at a, p itself is returned). */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return copy(p);
    const u = sub(b, a);
    const len2 = dot(u, u);
    if (!len2) return copy(a);
    const t = dot(sub(p, a), u) / len2;
    return add(a, mul(u, t));
  }

  /** GeoSDoub.GetParallelTo(p, a, b) = p + 100*(a - b): a far point on the
      line through p parallel to ab. */
  function getParallelTo(p, a, b) {
    return pt(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));
  }

  /** The fourth point D of the isosceles trapezoid A-B-C-D. */
  function getTrapezoid(a, b, c) {
    const far = getParallelTo(c, b, a);
    const foot = nearestPoint(b, c, far);
    return pt(
      c.x + 2 * (foot.x - c.x) + (a.x - b.x),
      c.y + 2 * (foot.y - c.y) + (a.y - b.y));
  }

  /** GeoSDoub.Intersect: two lines in ax+by+c=0 form; NaN when |det| < 1. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (!Number.isFinite(det) || Math.abs(det) < 1) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** GeoSDoub.FindCircumcenter: the perpendicular bisectors of pq and qr meet. */
  function circumcenter(p, q, r) {
    const m1 = pt((p.x + q.x) / 2, (p.y + q.y) / 2);
    const m2 = pt((q.x + r.x) / 2, (q.y + r.y) / 2);
    const u1 = pt(m1.x + (q.y - p.y), m1.y - (q.x - p.x));
    const u2 = pt(m2.x + (r.y - q.y), m2.y - (r.x - q.x));
    return intersect(m1, u1, m2, u2);
  }

  /** GetCircle(p, q, r): circumcentre, then the mean of the three distances. */
  function circumcircle(p, q, r) {
    const center = circumcenter(p, q, r);
    const radius = (dist(center, p) + dist(center, q) + dist(center, r)) / 3;
    return { center: center, radius: radius };
  }

  function onCircle(angle) {
    return pt(CENTER.x + RADIUS * Math.cos(angle), CENTER.y + RADIUS * Math.sin(angle));
  }

  /** The opening picture: O1, O2 and O4 on a circle of radius 60 about the
      centre, O5 completing their trapezoid, O3 a step beyond the foot of
      O2 on O4O5, and O6 completing the second trapezoid. */
  function start(options) {
    const o = options || {};
    const points = new Array(6);
    points[0] = onCircle(-1.6);
    points[1] = onCircle(-4.0);
    points[3] = onCircle(1.0);
    points[4] = getTrapezoid(points[0], points[1], points[3]);
    const foot = nearestPoint(points[1], points[4], points[3]);
    points[2] = pt(foot.x + 0.5 * (foot.x - points[1].x),
                   foot.y + 0.5 * (foot.y - points[1].y));
    points[5] = getTrapezoid(points[1], points[2], points[4]);
    return { points: points, showNames: o.showNames === true };
  }

  function indexOf(name) {
    if (typeof name === "number" && Number.isInteger(name) && name >= 0 && name < 6) return name;
    const i = NAMES.indexOf(String(name));
    return i;
  }

  /** Dragging a point, with the dependent points recomputed so that the
      first two trapezoids stay isosceles. Which points follow which is the
      applet's own table:
        O1 -> O4;  O2 -> O5, O6;  O3 -> O6;  O4 -> O1, O6;  O5 -> O2, O6;  O6 -> O3. */
  function movePoint(state, name, p) {
    const i = indexOf(name);
    if (i < 0 || !finite(p)) return state;
    const pts = state.points.map(copy);
    pts[i] = copy(p);
    if (i === 0) {
      pts[3] = getTrapezoid(pts[1], pts[0], pts[4]);
    } else if (i === 1) {
      pts[4] = getTrapezoid(pts[0], pts[1], pts[3]);
      pts[5] = getTrapezoid(pts[1], pts[2], pts[4]);
    } else if (i === 2) {
      pts[5] = getTrapezoid(pts[1], pts[2], pts[4]);
    } else if (i === 3) {
      pts[0] = getTrapezoid(pts[4], pts[3], pts[1]);
    } else if (i === 4) {
      pts[1] = getTrapezoid(pts[3], pts[4], pts[0]);
      pts[5] = getTrapezoid(pts[1], pts[2], pts[4]);
    } else { // i === 5
      pts[2] = getTrapezoid(pts[4], pts[5], pts[1]);
    }
    return { points: pts, showNames: state.showNames };
  }

  /** The one panel option: showing the point names. */
  function toggle(state, which) {
    if (which !== "showNames") return state;
    return { points: state.points, showNames: !state.showNames };
  }

  /** Reset rebuilds the opening picture but keeps the names setting. */
  function reset(state) {
    return start({ showNames: state.showNames });
  }

  /** |sin| of the angle between u and v: 0 when they are parallel. */
  function parallelSin(u, v) {
    const nu = Math.hypot(u.x, u.y), nv = Math.hypot(v.x, v.y);
    if (!nu || !nv) return 0;
    return Math.abs(cross(u, v)) / (nu * nv);
  }

  function orientSign(a, b, c) {
    const v = cross(sub(b, a), sub(c, a));
    return v > 0 ? 1 : (v < 0 ? -1 : 0);
  }

  /** True when segments ab and cd cross in their interiors. */
  function properlyCross(a, b, c, d) {
    return orientSign(a, b, c) * orientSign(a, b, d) < 0 &&
           orientSign(c, d, a) * orientSign(c, d, b) < 0;
  }

  /** A genuine quadrilateral: no zero side, no three corners in a line, and
      opposite sides do not cross (a crossed quadrilateral is not a
      trapezoid, however equal its legs are). */
  function isSimpleQuad(q) {
    const sides = [[q[0], q[1]], [q[1], q[2]], [q[2], q[3]], [q[3], q[0]]];
    for (let i = 0; i < 4; i++) {
      if (dist(sides[i][0], sides[i][1]) < 1e-9) return false;
      const a = sides[i][0], b = sides[i][1], c = sides[(i + 1) % 4][1];
      if (Math.abs(cross(sub(b, a), sub(c, b))) < 1e-9) return false;
    }
    return !properlyCross(q[0], q[1], q[2], q[3]) &&
           !properlyCross(q[1], q[2], q[3], q[0]);
  }

  /** The whole diagram from six positions: the three circles, the three
      quadrilaterals, the three parallel pairs and the three long diagonals. */
  function compute(state) {
    const P = state.points;
    const circles = CIRCLE_POINTS.map((idx) => circumcircle(P[idx[0]], P[idx[1]], P[idx[2]]));
    const radii = circles.map((c) => c.radius);
    const centreDist = (a, b) => {
      if (!finite(a.center) || !finite(b.center)) return NaN;
      return dist(a.center, b.center);
    };
    const centreDists = [centreDist(circles[0], circles[1]),
                         centreDist(circles[1], circles[2]),
                         centreDist(circles[0], circles[2])];
    const maxCentreDist = Math.max.apply(null, centreDists);
    const radiusDiffs = [Math.abs(radii[0] - radii[1]), Math.abs(radii[1] - radii[2])];
    const maxRadiusDiff = Math.max.apply(null, radiusDiffs);
    const allFinite = circles.every((c) => finite(c.center) && Number.isFinite(c.radius));

    // Radii alone are not enough: the centres must coincide as well.
    const radiiClose = allFinite && radiusDiffs[0] < RADII_TOL && radiusDiffs[1] < RADII_TOL;
    const coincident = allFinite && maxCentreDist < COINCIDE_TOL && maxRadiusDiff < COINCIDE_TOL;

    const quads = QUADS.map((idx) => {
      const q = idx.map((i) => P[i]);
      const baseSin = parallelSin(sub(q[1], q[0]), sub(q[2], q[3]));
      const leg1 = dist(q[1], q[2]), leg2 = dist(q[3], q[0]);
      const simple = isSimpleQuad(q);
      const scale = Math.max(leg1, leg2, 1e-12);
      return {
        indices: idx.slice(), points: q,
        baseSin: baseSin, leg1: leg1, leg2: leg2,
        legDiff: Math.abs(leg1 - leg2), legDiffRel: Math.abs(leg1 - leg2) / scale,
        simple: simple,
        isosceles: simple && baseSin < 0.01 && Math.abs(leg1 - leg2) / scale < 0.01,
      };
    });

    const parallelSins = PARALLEL_PAIRS.map((pr) =>
      parallelSin(sub(P[pr[1]], P[pr[0]]), sub(P[pr[3]], P[pr[2]])));
    const diagonals = DIAGONALS.map((d) => dist(P[d[0]], P[d[1]]));

    return {
      points: P, circles: circles, radii: radii,
      centreDists: centreDists, maxCentreDist: maxCentreDist,
      radiusDiffs: radiusDiffs, maxRadiusDiff: maxRadiusDiff,
      allFinite: allFinite, radiiClose: radiiClose, coincident: coincident,
      quads: quads, parallelSins: parallelSins, diagonals: diagonals,
      greenIsosceles: quads[2].isosceles,
    };
  }

  /** The status line. This is an illustration with no win or loss. */
  function describe(state) {
    const g = compute(state);
    if (!g.allFinite) {
      return "Some three points are in a line, so one circle cannot be drawn.";
    }
    if (g.coincident) {
      return "All three circles coincide — and the green trapezoid is isosceles too. Drag a point to break the symmetry.";
    }
    if (g.radiiClose) {
      return "The three radii match, but the centres are in different places, so the circles do not coincide.";
    }
    return "The red and blue trapezoids stay isosceles. Can you drag the points so all three circles coincide?";
  }

  /** An illustration has no win, loss or end. */
  function result(state) {
    return null;
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, CENTER: CENTER, RADIUS: RADIUS,
    NAMES: NAMES, QUADS: QUADS, CIRCLE_POINTS: CIRCLE_POINTS,
    PARALLEL_PAIRS: PARALLEL_PAIRS, DIAGONALS: DIAGONALS,
    COINCIDE_TOL: COINCIDE_TOL, RADII_TOL: RADII_TOL,
    start: start, movePoint: movePoint, toggle: toggle, reset: reset,
    getTrapezoid: getTrapezoid, nearestPoint: nearestPoint,
    getParallelTo: getParallelTo, circumcenter: circumcenter,
    circumcircle: circumcircle, compute: compute, describe: describe,
    result: result, dist: dist, parallelSin: parallelSin, isSimpleQuad: isSimpleQuad,
  };
})();
