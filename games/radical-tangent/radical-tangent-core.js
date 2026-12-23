"use strict";

/*
 * Radical Tangent — the geometry behind Alexander Bogomolny's Java applet
 * RadicalTangent (cut-the-knot.org/Curriculum/Geometry/RadicalTangent.shtml;
 * the live page still offers the applet).
 *
 * The applet draws a circle through P, Q, R and S. Points P, Q, R and S are
 * pinned to that circle; T is free unless the "hint" box is checked, when a
 * drag slides T along a circle centred at J. J is the crossing of the lines
 * PQ and RS, the radical centre of the base circle and the two circles PQT
 * and RST. That hint circle has radius sqrt(JP·JQ): for a point T on it both
 * new circles are orthogonal to it, so their tangents at T coincide and the
 * common tangent passes through J.
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * Positions are plain data, so the page and the tutor can share them. The
 * numbers, the two checkboxes, the restrictions on drags, the 10000-radius
 * guard, the NaN test and the 0.5-pixel tangency tolerance all come from the
 * bytecode; the exact intersection used in the test is the same as
 * GeoSDoub.Intersect, including its |det| < 1 parallel cut-off.
 */

const RadicalTangentCore = (() => {
  // RadicalTangentCanvas.init(): the radius is Math.min(width,height)/4 and
  // the centre (width/2,height/2), here scaled to a 400 by 280 board.
  // PointOnCircle is called with 7π/8, π/8, -π/8 and -π/2.
  const WIDTH = 400;
  const HEIGHT = 280;
  const BASE_RADIUS = Math.min(WIDTH, HEIGHT) / 4;
  // The page embeds a 600 by 460 applet whose 46-pixel control panel leaves a
  // canvas about 414 pixels high: radius 414/4 = 103.5. T begins 20 canvas
  // pixels right of centre, scaled here to the 70-unit SVG radius.
  const APPLET_RADIUS = (460 - 46) / 4;
  const SCALE = BASE_RADIUS / APPLET_RADIUS;
  const T_OFFSET = 20 * SCALE;
  const BASE_CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const ANGLES = {
    P: (7 * Math.PI) / 8,
    Q: Math.PI / 8,
    R: -Math.PI / 8,
    S: -Math.PI / 2,
  };
  const HANDLES = ["P", "Q", "R", "S", "T"];
  // ShowNames() uses a 0.5-pixel tolerance in applet pixels; scaled to board units.
  const TANGENCY_EPS = 0.5 * SCALE;
  const MAX_RADIUS = 10000;        // Compute(): keep the last good circle
  const PARALLEL_EPS = 1;          // GeoSDoub.Intersect()

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;

  /** GeoSDoub.Intersect(a,b,c,d): NaN when the lines are nearly parallel. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.FindCircumcenter(a,b,c), from the two perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p1 = { x: m1.x + (b.y - a.y), y: m1.y + (a.x - b.x) };
    const p2 = { x: m2.x + (c.y - b.y), y: m2.y + (b.x - c.x) };
    return intersect(m1, p1, m2, p2);
  }

  /** GetCircle(a,b,c): the applet averages all three centre distances. */
  function circleThrough(a, b, c) {
    const center = circumcenter(a, b, c);
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { center, radius, valid: finite(center) && Number.isFinite(radius) && radius < MAX_RADIUS };
  }

  /** CTKMoveableDoub.RestrictToCircle: slide p radially onto the circle. */
  function projectOnCircle(p, center, radius) {
    if (!finite(p) || !finite(center) || !Number.isFinite(radius) || radius <= 0) return null;
    const d = dist(p, center);
    if (!(d > 0) || !Number.isFinite(d)) return null;
    const k = radius / d;
    return { x: center.x + (p.x - center.x) * k, y: center.y + (p.y - center.y) * k };
  }

  /** The opening picture, straight from init() and PointOnCircle(). */
  function initialPoints(center) {
    const points = {};
    for (const name of ["P", "Q", "R", "S"]) {
      points[name] = {
        x: center.x + BASE_RADIUS * Math.cos(ANGLES[name]),
        y: center.y + BASE_RADIUS * Math.sin(ANGLES[name]),
      };
    }
    points.T = { x: center.x + T_OFFSET, y: center.y };
    return points;
  }

  function cachedCircle(candidate, previous) {
    return candidate && candidate.valid ? candidate : previous ? { ...previous } : null;
  }

  /** Refresh the two circles Compute() keeps when a new one is unusable. */
  function withCaches(s) {
    const pq = cachedCircle(circleThrough(s.P, s.Q, s.T), s.pqCache);
    const rs = cachedCircle(circleThrough(s.R, s.S, s.T), s.rsCache);
    return { ...s, pqCache: pq, rsCache: rs };
  }

  /**
   * The whole construction in board units. `touch` is the applet's own
   * ShowNames() test; `kind` says which way the circles touch, using the
   * side of line JT that P and R occupy (the correct criterion — see the
   * maths section on the page).
   */
  function geometry(s) {
    const j = intersect(s.P, s.Q, s.R, s.S);
    const jOK = finite(j);
    const pq = s.pqCache;
    const rs = s.rsCache;
    const power = jOK ? dist(j, s.P) * dist(j, s.Q) : NaN;
    const locusRadius = Math.sqrt(power);
    const locus = jOK && Number.isFinite(locusRadius) && locusRadius > 0
      ? { center: j, radius: locusRadius } : null;
    const centersDist = pq && rs ? dist(pq.center, rs.center) : NaN;
    const sum = pq && rs ? pq.radius + rs.radius : NaN;
    const difference = pq && rs ? Math.abs(pq.radius - rs.radius) : NaN;
    const external = Number.isFinite(centersDist) && Math.abs(centersDist - sum) < TANGENCY_EPS;
    const internal = Number.isFinite(centersDist) && Math.abs(centersDist - difference) < TANGENCY_EPS;
    let kind = null;
    if (jOK && (external || internal) && pq && rs) {
      const v = sub(s.T, j);
      const a = cross(v, sub(s.P, j));
      const b = cross(v, sub(s.R, j));
      if (Math.abs(a) > 1e-9 && Math.abs(b) > 1e-9) {
        // Equal signs put the two circle centres on the same side of T.
        kind = a * b < 0 ? "external" : "internal";
      }
    }
    return {
      base: { center: s.center, radius: BASE_RADIUS },
      j: jOK ? j : null,
      jOK,
      pq, rs,
      locus,
      power,
      radius: locusRadius,
      centersDist, sum, difference,
      touch: external || internal,
      external, internal,
      kind,
      name: external || internal ? "I" : "T",
      tInside: dist(s.T, s.center) < BASE_RADIUS,
      JT2: jOK ? dist(j, s.T) ** 2 : NaN,
      JRJS: jOK ? dist(j, s.R) * dist(j, s.S) : NaN,
    };
  }

  /** The position a new picture starts from. */
  function start(options) {
    const o = options || {};
    const center = finite(o.center) ? { x: o.center.x, y: o.center.y } : { ...BASE_CENTER };
    let s = {
      ...initialPoints(center),
      center,
      showNames: o.showNames === true,
      showHint: o.showHint === true,
      moves: 0,
      explored: false,
      pqCache: null,
      rsCache: null,
    };
    for (const name of HANDLES) {
      if (finite(o[name])) {
        s[name] = name === "T" ? { x: o[name].x, y: o[name].y }
          : projectOnCircle(o[name], center, BASE_RADIUS) || s[name];
      }
    }
    return withCaches(s);
  }

  /** The moves a player can make: five handles, the circle, two boxes, reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "circle", center: state.center },
      { type: "toggle", key: "names" },
      { type: "toggle", key: "hint" },
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      next = { ...state };
      if (m.name === "T") {
        const hint = state.showHint ? geometry(state).locus : null;
        next.T = hint ? projectOnCircle(m.point, hint.center, hint.radius) : { x: m.point.x, y: m.point.y };
        if (!next.T) return null;
      } else {
        next[m.name] = projectOnCircle(m.point, state.center, BASE_RADIUS);
        if (!next[m.name]) return null;
      }
    } else if (m.type === "circle") {
      if (!finite(m.center)) return null;
      const dx = m.center.x - state.center.x, dy = m.center.y - state.center.y;
      const translate = (p) => ({ x: p.x + dx, y: p.y + dy });
      next = {
        ...state,
        center: translate(state.center),
        P: translate(state.P), Q: translate(state.Q), R: translate(state.R),
        S: translate(state.S), T: translate(state.T),
      };
      // The applet snaps the T glider on the next repaint as well.
      if (next.showHint) {
        const locus = geometry(next).locus;
        if (locus) next.T = projectOnCircle(next.T, locus.center, locus.radius) || next.T;
      }
    } else if (m.type === "toggle") {
      if (m.key === "names") next = { ...state, showNames: m.value === undefined ? !state.showNames : !!m.value };
      else if (m.key === "hint") next = { ...state, showHint: m.value === undefined ? !state.showHint : !!m.value };
      else return null;
    } else if (m.type === "reset") {
      // There is no reset in the applet: this button restores its opening
      // picture and, like the other illustrated ports, keeps the choices.
      next = { ...start({ showNames: state.showNames, showHint: state.showHint }), moves: 0 };
    } else return null;
    if (!next) return null;
    next = withCaches(next);
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing can be won here: a picture counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, BASE_RADIUS, APPLET_RADIUS, SCALE, T_OFFSET, BASE_CENTER, ANGLES, HANDLES,
    TANGENCY_EPS, MAX_RADIUS, PARALLEL_EPS,
    dist, finite, sub, cross, intersect, circumcenter, circleThrough,
    projectOnCircle, initialPoints, geometry, start, legalMoves, move, result,
  };
})();
