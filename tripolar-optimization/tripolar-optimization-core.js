"use strict";

/*
 * Maximum Perimeter Property of the Incircle, from Alexander Bogomolny's
 * applet TripolarOptimization (see the 2010 cut-the-knot page archived at
 * http://web.archive.org/web/20100825235145/http://www.cut-the-knot.org/Curriculum/Geometry/TripolarOptimization.shtml).
 *
 * P is free; A, B and C have fixed distances from P. With "Move points"
 * selected (the applet's default) a dragged vertex stays on its circle about
 * P; with "Adjust circles" the radius changes instead. On each computation
 * the applet compares the two angles at the dragged vertex made by AP with
 * the two sides: when they agree to within half a degree, AP bisects that
 * angle, the circle is tangent to the ellipse with the other two vertices as
 * foci, and the perimeter is at its largest.
 *
 * The geometry here follows the bytecode: the starting points, the
 * half-degree tolerance, the law-of-cosines angles, the perpendicular through
 * the dragged vertex (the applet's Perp uses ten times the perpendicular
 * offset from the midpoint of PA), and the family of confocal ellipses drawn
 * by the hint. This file has no DOM: it defines one global,
 * TripolarOptimizationCore, and its position is plain data.
 */
const TripolarOptimizationCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const VERTICES = ["A", "B", "C"];
  const POINTS = ["A", "B", "C", "P"];
  // Compute(): 0.008726646259971648 radians = half a degree.
  const TOLERANCE = 0.008726646259971648;
  // CTKGeometryPlus.Perp uses a ten-fold offset from the midpoint.
  const PERP_SCALE = 10;
  // DrawExtra() steps the confocal ellipses' minor semi-axis by ten.
  const ELLIPSE_STEP = 10;

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.ComputeAngle: the angle at p, by the law of cosines. */
  function angle(p, q, r) {
    const pq = dist(p, q), pr = dist(p, r), qr = dist(q, r);
    if (!pq || !pr) return NaN;
    const cos = (pq * pq + pr * pr - qr * qr) / (2 * pq * pr);
    return Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  /** GeoSDoub.FindCircumcenter, as a centre and radius: the circle ABC. */
  function circumcircle(A, B, C) {
    const ax = A.x, ay = A.y, bx = B.x - ax, by = B.y - ay;
    const cx = C.x - ax, cy = C.y - ay;
    const d = 2 * (bx * cy - by * cx);
    if (!d) return { center: { x: NaN, y: NaN }, radius: NaN };
    const b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    const center = {
      x: ax + (cy * b2 - by * c2) / d,
      y: ay + (bx * c2 - cx * b2) / d,
    };
    return { center: center, radius: dist(center, A) };
  }

  /** CTKMoveableDoub.RestrictToCircle: keep the point's direction from P. */
  function projectToCircle(center, radius, p) {
    let dx = p.x - center.x, dy = p.y - center.y;
    const len = Math.hypot(dx, dy);
    if (!len) return { x: center.x + radius, y: center.y };
    dx /= len;
    dy /= len;
    return { x: center.x + radius * dx, y: center.y + radius * dy };
  }

  /** Distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (!len) return 0;
    return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
  }

  /** CTKGeometryPlus.Perp(P, vertex, midpoint(P, vertex)): the tangent's second point. */
  function perpThrough(vertex, center) {
    const m = midpoint(center, vertex);
    return {
      x: m.x + PERP_SCALE * (center.y - vertex.y),
      y: m.y + PERP_SCALE * (vertex.x - center.x),
    };
  }

  /** The two vertices other than the one being dragged. */
  function others(name) {
    if (name === "A") return ["B", "C"];
    if (name === "B") return ["C", "A"];
    return ["A", "B"];
  }

  /** The opening figure of TripolarOptimizationCanvas.init() on a 400x300 canvas. */
  function start(options) {
    const o = options || {};
    const A = { x: WIDTH / 2, y: (2 * HEIGHT) / 5 };
    const B = { x: (7 * WIDTH) / 11, y: (3 * HEIGHT) / 5 + HEIGHT / 5 };
    const C = { x: (3 * WIDTH) / 10, y: B.y };
    const P = {
      x: (A.x + B.x + C.x) / 3,
      y: (A.y + B.y + C.y) / 3,
    };
    return {
      A: A, B: B, C: C, P: P,
      radii: { A: dist(P, A), B: dist(P, B), C: dist(P, C) },
      // The panel's CheckboxGroup starts with "Move points" checked.
      mode: o.mode === "adjust" ? "adjust" : "move",
      showNames: !!o.showNames,
      showHint: !!o.showHint,
      active: null,
      circle: null,
      pr1: dist(A, B) + dist(B, C) + dist(C, A),
    };
  }

  /** The panel's four checkboxes: a radio pair and two independent ticks. */
  function option(state, name, value) {
    if (name === "mode") {
      if (value !== "adjust" && value !== "move") return state;
      // A change of checkbox has the same effect as a fresh press: no circle
      // is being tracked until the next drag.
      return Object.assign({}, state, { mode: value, active: null, circle: null });
    }
    if (name === "showNames") return Object.assign({}, state, { showNames: !!value });
    if (name === "showHint") return Object.assign({}, state, { showHint: !!value });
    return state;
  }

  /** mousePressed: fix the point, forget the old circle, and record the perimeter. */
  function press(state, name, p) {
    if (!POINTS.includes(name)) return state;
    let next = Object.assign({}, state, {
      active: name,
      circle: null,
      pr1: dist(state.A, state.B) + dist(state.B, state.C) + dist(state.C, state.A),
    });
    if (name === "P") {
      if (p) next = move(next, "P", p);
      return next;
    }
    if (state.mode === "move") next.circle = name;
    if (p) next = move(next, name, p);
    return next;
  }

  /** mouseDragged / UpdateLocation: move a point, respecting its circle. */
  function move(state, name, p) {
    if (!POINTS.includes(name) || !finite(p)) return state;
    const next = Object.assign({}, state, {
      radii: Object.assign({}, state.radii),
      [name]: copy(p),
    });
    if (name === "P") {
      // Dragging P recomputes all three circles; the triangle itself stays.
      next.radii = {
        A: dist(p, state.A), B: dist(p, state.B), C: dist(p, state.C),
      };
      next.circle = null;
    } else if (state.mode === "move") {
      next[name] = projectToCircle(state.P, state.radii[name], p);
    } else {
      next.radii[name] = dist(state.P, p);
    }
    return next;
  }

  /** mouseReleased: dragging stops, but the applet keeps the tracked circle. */
  function release(state) {
    return Object.assign({}, state, { active: null });
  }

  /**
   * Compute(): the perimeter, circle ABC and, while a circle is tracked, the
   * two angles at that circle's point, the tangent and the confocal ellipses.
   */
  function compute(state) {
    const perimeter = dist(state.A, state.B) + dist(state.B, state.C) + dist(state.C, state.A);
    const circum = circumcircle(state.A, state.B, state.C);
    const result = {
      perimeter: perimeter,
      circum: circum,
      angle1: null, angle2: null,
      finished: false,
      tangent: null,
      ellipse: null,
      vertex: state.circle,
    };
    const name = state.circle;
    if (!VERTICES.includes(name)) return result;
    const [u, v] = others(name);
    const point = state[name];
    const a1 = angle(point, state[u], state.P);
    const a2 = angle(point, state.P, state[v]);
    result.angle1 = a1;
    result.angle2 = a2;
    result.finished = Math.abs(a1 - a2) < TOLERANCE;
    result.tangent = { p: point, q: perpThrough(point, state.P) };

    // DrawExtra(): the foci are the other two points; the ellipses are
    // confocal, their common half-focal distance is |f1 f2| / 2.
    const f1 = state[u], f2 = state[v];
    const major = (dist(point, f1) + dist(point, f2)) / 2;
    const focal = dist(f1, f2) / 2;
    const through = distanceToLine(point, f1, f2);
    const center = midpoint(f1, f2);
    const rotation = Math.atan2(f2.y - f1.y, f2.x - f1.x);
    const k0 = Math.round(through / ELLIPSE_STEP) * ELLIPSE_STEP - (result.finished ? through : 0);
    const family = [];
    for (let k = k0, i = 0; i < 7 && k < 400; k += ELLIPSE_STEP, i++) {
      if (k < 0) continue;
      family.push({
        k: k,
        center: center,
        rotation: rotation,
        a: Math.sqrt(focal * focal + k * k),
        b: Math.max(1, k),
        through: Math.abs(k - through) < ELLIPSE_STEP / 2,
      });
    }
    result.ellipse = {
      foci: [f1, f2],
      center: center,
      rotation: rotation,
      focal: focal,
      major: major,
      minor: Math.sqrt(Math.max(0, major * major - focal * focal)),
      distance: through,
      family: family,
    };
    return result;
  }

  /** The drawing never ends in a win or a loss; a tangency is a "done". */
  function result(state) {
    return compute(state).finished ? "done" : null;
  }

  /** The status line: the perimeter and, when a circle is tracked, the angles. */
  function describe(state) {
    const f = compute(state);
    if (!f.vertex) {
      return "Perimeter " + f.perimeter.toFixed(1) + ". Drag A, B or C to change it, or drag P to move the circles.";
    }
    const degrees = (f.angle1 === null ? 0 : (Math.abs(f.angle1 - f.angle2) * 180) / Math.PI);
    if (f.finished) {
      return "Perimeter " + f.perimeter.toFixed(1) + ". At the tangency: " + f.vertex +
        "P bisects the angle to within " + degrees.toFixed(2) + "° — this is the maximum perimeter.";
    }
    return "Perimeter " + f.perimeter.toFixed(1) + ". Circle " + f.vertex +
      " and its ellipse are " + degrees.toFixed(2) + "° apart; keep dragging " + f.vertex + ".";
  }

  return {
    WIDTH, HEIGHT, VERTICES, POINTS, TOLERANCE, PERP_SCALE, ELLIPSE_STEP,
    dist, midpoint, angle, circumcircle, projectToCircle, distanceToLine, perpThrough,
    start, option, press, move, release, compute, result, describe, others, finite,
  };
})();
