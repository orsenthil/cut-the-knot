"use strict";

/*
 * Pascal's mystic hexagon, from Alexander Bogomolny's Java applet Pascal.
 *
 * Six points A, B, C, D, E, F start on a circle (the angles 0, 1.2, 2.5, 3.1,
 * 4.9 and 5.5 radians from PascalCanvas.init). The applet keeps the points on
 * the circle found through A, C and E; dragging one radially projects the
 * cursor back onto that same circle. The hexagon is the order P[0..5] of those
 * points: A B C D E F at the start, a random permutation after Permute, and
 * A B C D E F again after Reset (Reset restores the order, not the positions).
 *
 * Its three Pascal crossings are AB∩DE, EF∩BC and CD∩FA. They are always
 * collinear; "The line of colinearity" draws the line through the first two
 * and "Extend lines" draws the six sides as whole lines instead of segments.
 * There is no win or loss: an illustration counts as explored after a change.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Its positions are plain data, so the page and the tutor can share them.
 * GeoSDoub.Intersect is transcribed literally, including its |det| < 1
 * pixel-scale parallel test; the exact variant is exported for claims.
 */

const PascalHexagonCore = (() => {
  // The applet advertises 400x250 as optimal, but the page embedded it at
  // 500x450; that is the board these board units follow. The circle's radius
  // is min(width, height)/8 in PascalCanvas.init().
  const WIDTH = 500;
  const HEIGHT = 450;
  const RADIUS = Math.min(WIDTH, HEIGHT) / 8;
  const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const ANGLES = { A: 0, D: 1.2, B: 2.5, F: 3.1, C: 4.9, E: 5.5 };
  const NAMES = ["A", "B", "C", "D", "E", "F"];
  const ORDER0 = ["A", "B", "C", "D", "E", "F"];
  const SIDES = ["AB", "BC", "CD", "DE", "EF", "FA"];
  const PARALLEL_EPS = 1; // GeoSDoub.Intersect
  const EDGE = 1e-12;     // guard against the applet's division by zero

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

  /** GeoSDoub.Intersect(a,b,c,d), statement by statement. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same crossing without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.FindCircumcenter(a,c,e): two perpendicular bisectors. */
  function circumcenter(a, c, e) {
    const m1 = midpoint(a, c), m2 = midpoint(c, e);
    const u1 = { x: m1.x + c.y - a.y, y: m1.y - (c.x - a.x) };
    const u2 = { x: m2.x + e.y - c.y, y: m2.y - (e.x - c.x) };
    return intersect(m1, u1, m2, u2);
  }

  /** PascalCanvas.GetCircle: centre through A,C,E, mean of the three radii. */
  function circleFrom(a, c, e) {
    const center = circumcenter(a, c, e);
    if (!finite(center)) return { center: { ...CENTER }, radius: RADIUS };
    const radius = (dist(center, a) + dist(center, c) + dist(center, e)) / 3;
    return { center, radius };
  }

  /** CTKMoveableDoub.UpdateLocation with m_Fixed == STAY_ON_CIRCLE. */
  function projectToCircle(q, circle, defect) {
    const p = defect ? add(q, defect) : q;
    if (!finite(p) || !finite(circle.center) || !(circle.radius > 0)) return null;
    const dx = p.x - circle.center.x, dy = p.y - circle.center.y;
    const d = Math.hypot(dx, dy);
    // The applet divides by d with no test: d == 0 would put NaN in the
    // point. This port keeps the last good position instead.
    if (!Number.isFinite(d) || d < EDGE) return null;
    return {
      x: circle.center.x + (dx * circle.radius) / d,
      y: circle.center.y + (dy * circle.radius) / d,
    };
  }

  /** The initial six points, in the order in which init() creates them. */
  function initialPoints() {
    const points = {};
    for (const name of NAMES) {
      const angle = ANGLES[name];
      points[name] = {
        x: CENTER.x + RADIUS * Math.cos(angle),
        y: CENTER.y + RADIUS * Math.sin(angle),
      };
    }
    return points;
  }

  /** The position a fresh applet starts from. */
  function start(options) {
    const o = options || {};
    const points = initialPoints();
    if (o.points) {
      for (const name of NAMES) {
        if (finite(o.points[name])) points[name] = { ...o.points[name] };
      }
    }
    const circle = circleFrom(points.A, points.C, points.E);
    const order = Array.isArray(o.order) && o.order.length === 6 &&
      new Set(o.order).size === 6 && o.order.every((n) => NAMES.includes(n))
      ? [...o.order] : [...ORDER0];
    return {
      points,
      circle,
      order,
      addons: !!(o.addons || o.options && o.options.addons),
      extend: !!(o.extend || o.options && o.options.extend),
      moves: 0,
      explored: false,
    };
  }

  /**
   * The construction the canvas paints. `p` is P[0..5], the hexagon order;
   * J = AB∩DE, K = EF∩BC and L = CD∩FA are the three Pascal crossings.
   */
  function compute(state) {
    const p = state.order.map((name) => state.points[name]);
    const sides = SIDES.map((name, i) => ({
      name,
      a: p[i],
      b: p[(i + 1) % 6],
    }));
    const crossings = {
      J: intersect(p[0], p[1], p[3], p[4]),
      K: intersect(p[4], p[5], p[1], p[2]),
      L: intersect(p[2], p[3], p[5], p[0]),
    };
    const line = { a: crossings.J, b: crossings.K, nan: !finite(crossings.J) || !finite(crossings.K) };
    return { p, sides, crossings, line, order: [...state.order] };
  }

  /** Distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    if (!finite(p)) return Infinity;
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * An independent measurement of the page's claim using exact crossings,
   * not the applet's |det| < 1 test: how far K is from line JL.
   */
  function residuals(state) {
    const p = state.points;
    const o = state.order;
    const at = (i) => p[o[i]];
    const J = intersectExact(at(0), at(1), at(3), at(4));
    const K = intersectExact(at(4), at(5), at(1), at(2));
    const L = intersectExact(at(2), at(3), at(5), at(0));
    const scale = Math.max(1, state.circle.radius);
    // Normalised triangle area: unlike a perpendicular distance it stays
    // meaningful when a crossing runs far off the board (nearly parallel
    // sides), where the raw coordinates lose precision.
    const collinearity = J && K && L
      ? Math.abs(cross(sub(K, J), sub(L, J))) /
        (Math.hypot(K.x - J.x, K.y - J.y) * Math.hypot(L.x - J.x, L.y - J.y) || Infinity)
      : Infinity;
    return { crossings: { J, K, L }, collinearity, scale };
  }

  /** Permutation.CreateRandom(): Fisher-Yates over 1..6, values[i]-1 indexes Q. */
  function permuteOrder(random) {
    const values = [1, 2, 3, 4, 5, 6];
    let i = 0;
    const next = typeof random === "function" ? random :
      Array.isArray(random) ? () => random[i++] : Math.random;
    for (let n = 6; n > 0; n--) {
      const r = Math.floor(next() * n);
      const held = values[n - 1];
      values[n - 1] = values[r];
      values[r] = held;
    }
    return values.map((v) => NAMES[v - 1]);
  }

  /** Every move the applet's controls and handles can make. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state.points[name] })),
      { type: "permute" },
      { type: "reset" },
      { type: "option", name: "addons", value: !state.addons },
      { type: "option", name: "extend", value: !state.extend },
    ];
  }

  /** The next position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    const next = { ...state, points: { ...state.points }, circle: { ...state.circle } };
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      const p = projectToCircle(m.point, state.circle, m.defect);
      if (!p) return null;
      next.points[m.name] = p;
    } else if (m.type === "permute") {
      next.order = permuteOrder(m.random);
    } else if (m.type === "reset") {
      // Reset() only reassigns P[i] = Q[i]. The points themselves keep
      // wherever the player dragged them.
      next.order = [...ORDER0];
    } else if (m.type === "option") {
      if (m.name !== "addons" && m.name !== "extend") return null;
      next[m.name] = typeof m.value === "boolean" ? m.value : !state[m.name];
    } else {
      return null;
    }
    next.moves = (state.moves || 0) + 1;
    next.explored = true;
    return next;
  }

  /** Nothing can be won or lost here: any change counts as exploring. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, RADIUS, CENTER, ANGLES, NAMES, ORDER0, SIDES, PARALLEL_EPS,
    start, compute, residuals, legalMoves, move, result,
    intersect, intersectExact, circumcenter, circleFrom, projectToCircle,
    permuteOrder, initialPoints, distanceToLine, add, sub, mul, dot, cross,
    dist, finite, midpoint,
  };
})();
