"use strict";

/*
 * Newton's Theorem — Alexander Bogomolny's applet NewtonTheorem.
 *
 * Four points A, B, C, D slide on one circle.  The tangents there wrap a
 * quadrilateral around the circle; the centre of that circle always lies on
 * the line joining the midpoints of the quadrilateral's diagonals (Newton's
 * line).  The key idea: equal tangent lengths give AB + CD = BC + AD, and
 * multiplying by R/2 turns this into the area balance of Léon Anne's theorem.
 *
 * The bytecode's canvas is 500x300, so the centre is (250,150) and the radius
 * is min(500,300)/4 = 75.  A, B, C start at angles 0, 1.2, 2.9 radians and D
 * at 4.5 radians; the applet computes a random angle but never uses it, which
 * is kept as a harmless quirk.  All four points are restricted to the circle.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, NewtonTheoremCore, so the page loads it with
 * a plain <script> and porting/check-newton-theorem.mjs loads it in Node.
 * Positions are plain data in the SVG viewBox units.
 */
const NewtonTheoremCore = (() => {
  const VIEW = { x: 0, y: 0, width: 500, height: 300 };
  const CENTER = { x: VIEW.width / 2, y: VIEW.height / 2 };
  const RADIUS = Math.min(VIEW.width, VIEW.height) / 4;
  const START_ANGLES = [0, 1.2, 2.9, 4.5];
  const NAMES = ["A", "B", "C", "D"];

  const point = (x, y) => ({ x, y });
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const onCircle = (center, radius, angle) =>
    point(center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle));

  /** The applet's CTKMoveableDoub.STAY_ON_CIRCLE projection, with a guard. */
  function project(p, center, radius) {
    if (!finite(p) || !finite(center) || !(radius > 0)) return null;
    const dx = p.x - center.x, dy = p.y - center.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-9) return null;
    return point(center.x + dx * radius / d, center.y + dy * radius / d);
  }

  /** Analytic circumcenter of A,B,C (the applet finds it by intersecting
   *  perpendicular bisectors; the two agree, and the check transcribes the
   *  applet's own local-variable arithmetic separately). */
  function circumcenter(a, b, c) {
    const aa = a.x * a.x + a.y * a.y;
    const bb = b.x * b.x + b.y * b.y;
    const cc = c.x * c.x + c.y * c.y;
    const den = 2 * cross(sub(b, a), sub(c, a));
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return point(
      (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / den,
      (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / den,
    );
  }

  /** Intersection of the infinite lines p->q and r->s.  Like GeoSDoub.Intersect
   *  the applet uses, a near-zero denominator gives no point (NaN in Java). */
  function intersect(p, q, r, s) {
    const u = sub(q, p), v = sub(s, r);
    const den = cross(u, v);
    if (!Number.isFinite(den) || Math.abs(den) < 1) return null;
    const t = cross(sub(r, p), v) / den;
    return point(p.x + u.x * t, p.y + u.y * t);
  }

  function distanceToLine(p, a, b) {
    const v = sub(b, a);
    const n = Math.hypot(v.x, v.y);
    if (n < 1e-12) return dist(p, a);
    return Math.abs(cross(sub(p, a), v)) / n;
  }

  function triangleArea(a, b, c) {
    return Math.abs(cross(sub(b, a), sub(c, a))) / 2;
  }

  /** The whole construction: circle, four tangents, outer quadrilateral,
   *  its diagonals, their midpoints, and the measured page claims. */
  function compute(a, b, c, d) {
    const tangencyPoints = [a, b, c, d];
    if (!tangencyPoints.every(finite)) return null;
    const O = circumcenter(a, b, c);
    if (!O) return null;
    /* GetCircle() from the applet: the average of the three distances. */
    const R = (dist(O, a) + dist(O, b) + dist(O, c)) / 3;
    if (!Number.isFinite(R) || R <= 0) return null;
    const duplicate = tangencyPoints.some((p, i) => tangencyPoints.some((q, j) =>
      j > i && dist(p, q) <= 1e-9 * Math.max(1, R)));

    /* GetTangent(P): through P in direction (-(P.y-O.y), P.y+(P.x-O.x))
     * — a quarter turn of the radius OP. */
    const tangents = tangencyPoints.map((p) => {
      const dx = -(p.y - O.y), dy = p.x - O.x;
      return [p, point(p.x + dx, p.y + dy)];
    });
    const vertices = [
      intersect(tangents[0][0], tangents[0][1], tangents[1][0], tangents[1][1]),
      intersect(tangents[1][0], tangents[1][1], tangents[2][0], tangents[2][1]),
      intersect(tangents[2][0], tangents[2][1], tangents[3][0], tangents[3][1]),
      intersect(tangents[3][0], tangents[3][1], tangents[0][0], tangents[0][1]),
    ];
    const degenerate = duplicate || vertices.some((v) => !finite(v));
    /* The circle is inscribed only when each touch point lies on the side
     * segment between its two neighbouring vertices.  Dragging a point past
     * its neighbour makes a crossed figure, where the page's theorem need not
     * apply (the tangents still meet, so the applet keeps drawing). */
    const inscribed = !degenerate && [0, 1, 2, 3].every((i) =>
      dot(sub(vertices[(i + 3) % 4], tangencyPoints[i]),
        sub(vertices[i], tangencyPoints[i])) <= 0);
    const tol = 1e-7 * Math.max(1, R);
    const base = {
      A: a, B: b, C: c, D: d,
      center: O, radius: R, tangents: tangents, vertices: vertices,
      degenerate: degenerate, duplicate: duplicate,
      inscribed: inscribed, parallelogram: false,
      tol: tol, E: null, F: null, measures: null, claims: null,
    };
    if (degenerate) {
      /* Opposite touch points give parallel tangents; the applet's
       * GeoSDoub.Intersect returns NaN and draws nothing there. */
      return Object.assign(base, {
        measures: { lineError: NaN, pitotError: NaN, areaError: NaN, tangentError: NaN },
        claims: {
          centreOnNewton: false, pitot: false, areaBalance: false, tangentCircle: false,
        },
      });
    }

    const V = vertices;
    const E = midpoint(V[0], V[2]); // midpoint of diagonal AC of the outer quad
    const F = midpoint(V[1], V[3]); // midpoint of diagonal BD of the outer quad
    const lineError = distanceToLine(O, E, F);
    const side = (i, j) => dist(V[i], V[j]);
    const pitotError = Math.abs(side(0, 1) + side(2, 3) - side(1, 2) - side(3, 0));
    const areaError = Math.abs(
      triangleArea(O, V[0], V[1]) + triangleArea(O, V[2], V[3])
      - triangleArea(O, V[1], V[2]) - triangleArea(O, V[3], V[0]),
    );
    const tangentError = Math.max(...tangents.map((t) => distanceToLine(O, t[0], t[1]) - R));
    const parallelogram = dist(E, F) <= tol;
    return Object.assign(base, {
      E: E, F: F, parallelogram: parallelogram,
      measures: { lineError, pitotError, areaError, tangentError, tol },
      claims: {
        centreOnNewton: lineError <= tol,
        pitot: inscribed && pitotError <= tol,
        areaBalance: inscribed && areaError <= tol,
        tangentCircle: Math.abs(tangentError) <= tol,
      },
    });
  }

  /** The position a new game starts from, straight from the applet's init(). */
  function start() {
    const pts = START_ANGLES.map((angle) => onCircle(CENTER, RADIUS, angle));
    const s = {
      A: pts[0], B: pts[1], C: pts[2], D: pts[3],
      center: CENTER, radius: RADIUS, explored: false,
    };
    return s;
  }

  function reset(state) {
    const s = start();
    s.explored = !!(state && state.explored);
    return s;
  }

  /** Drag a touch point: enforce the applet's STAY_ON_CIRCLE restriction. */
  function move(state, name, p) {
    if (!state || NAMES.indexOf(name) < 0) return state;
    const q = project(p, state.center, state.radius);
    if (!q) return state;
    return Object.assign({}, state, { [name]: q, explored: true });
  }

  function geometry(state) {
    if (!state) return null;
    return compute(state.A, state.B, state.C, state.D);
  }

  /* An illustration has no win and no loss. */
  function result() {
    return null;
  }

  function describe(state) {
    const g = geometry(state);
    if (!g) return "Move a point so the four touch points make a circle and a quadrilateral.";
    if (g.degenerate) {
      return "Two touch points are opposite, so their tangents are parallel: the red line is not drawn.";
    }
    if (g.parallelogram) {
      return "The two midpoint dots are the same point: this is a parallelogram, so it has no single Newton line.";
    }
    if (!g.inscribed) {
      return "The touch points are out of order, so the circle is not inside the four-sided shape.";
    }
    const all = Object.keys(g.claims).every((key) => g.claims[key]);
    const text = all
      ? "The red centre lies on the red Newton line between the two green midpoint dots."
      : "The red centre and the red Newton line are shown; drag a blue point to explore.";
    return state && state.explored
      ? text + " Drag A, B, C or D and it stays on the line."
      : text + " Drag A, B, C or D to try it.";
  }

  return {
    VIEW: VIEW, CENTER: CENTER, RADIUS: RADIUS, START_ANGLES: START_ANGLES,
    NAMES: NAMES, point: point, sub: sub, dot: dot, cross: cross, dist: dist,
    midpoint: midpoint, finite: finite, onCircle: onCircle, project: project,
    circumcenter: circumcenter, intersect: intersect,
    distanceToLine: distanceToLine, triangleArea: triangleArea,
    start: start, reset: reset, move: move, compute: compute,
    geometry: geometry, result: result, describe: describe,
  };
})();
