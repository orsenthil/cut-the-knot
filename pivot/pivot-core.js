"use strict";

/*
 * Pivot — the construction in Alexander Bogomolny's Java applet Pivot
 * (cut-the-knot.org/proofs/Pivot.shtml; the live page now embeds a GeoGebra
 * model, but an archived 2014 page embeds Pivot.class).
 *
 * The applet opens with three vertices at (W/3, H/4), (2W/3, H/4) and
 * (W/2, 3H/4), and one point D, E, F on each side at a random parameter.
 * Dragging a vertex keeps those parameters, so its two side points ride with
 * it; dragging a side point projects the pointer onto its side and keeps the
 * point between the two endpoints. Three circles go through (A,E,F),
 * (B,D,F) and (C,D,E). The Pivot theorem says they share one more point.
 *
 * The circle routine follows GeoSDoub.FindCircumcenter / Intersect from the
 * bytecode, including its |determinant| < 1 pixel cut-off; the exact
 * determinant formula is kept alongside it for checking the page's claims.
 * This file is the logic only: no document, no window, one global, plain-data
 * positions, and functions that never change the position they are given.
 */

const PivotCore = (() => {
  const WIDTH = 400;              // the applet's suggested WIDTH
  const HEIGHT = 250;             // the applet's suggested HEIGHT
  const MIN_X = 2;                // PointIsEligible: x > rect.x + 2
  const MIN_BOTTOM = 2;           // ... and y < rect.height - 2
  const EDGE = 1e-6;              // keep strict inequalities strict after clamping
  const PARALLEL_EPS = 1;         // GeoSDoub.Intersect's pixel-scale cut-off

  // RandomPoint's three cases, in the order Reset() calls them.
  const START = [
    { x: WIDTH / 3, y: HEIGHT / 4 },
    { x: (2 * WIDTH) / 3, y: HEIGHT / 4 },
    { x: WIDTH / 2, y: (3 * HEIGHT) / 4 },
  ];
  const VERTEX_NAMES = ["A", "B", "C"];
  const SIDE_NAMES = ["D", "E", "F"];
  const HANDLES = ["A", "B", "C", "D", "E", "F"];
  // DoubLine objects in Reset(): side 0 joins B-C, side 1 joins A-C, side 2
  // joins A-B. DrawCircles() puts the C circle's two side points in the order
  // E, D; a circle does not depend on that order.
  const SIDES = [
    { name: "D", first: "B", second: "C" },
    { name: "E", first: "A", second: "C" },
    { name: "F", first: "A", second: "B" },
  ];
  const CIRCLES = [
    { name: "A", points: ["A", "E", "F"] },
    { name: "B", points: ["B", "D", "F"] },
    { name: "C", points: ["C", "E", "D"] },
  ];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** PivotCanvas.PointIsEligible: a strict band just inside the canvas. */
  function eligible(p) {
    return finite(p) && p.x > MIN_X && p.y > 0 && p.x < WIDTH && p.y < HEIGHT - MIN_BOTTOM;
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: Math.min(WIDTH - EDGE, Math.max(MIN_X + EDGE, p.x)),
      y: Math.min(HEIGHT - MIN_BOTTOM - EDGE, Math.max(EDGE, p.y)),
    };
  }

  /** DoubLine.CreateMidPoint(t) / UpdateEndPoints: t*p + (1-t)*q. */
  function along(p, q, t) {
    return { x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y };
  }

  /** DoubLine.UpdateMidPoint(p): project p onto the side, then recover t. */
  function projectParameter(p, first, second) {
    const d = sub(first, second);
    const len2 = dot(d, d);
    if (!Number.isFinite(len2) || len2 === 0) return null;
    // RestrictToSegment(true) clamps t into [0, 1].
    const raw = -dot(d, sub(second, p)) / len2;
    return Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : null;
  }

  /** The three side points at the parameters stored in the state. */
  function riders(s) {
    const points = {};
    for (const side of SIDES) {
      points[side.name] = along(s[side.first], s[side.second], s.t[side.name]);
    }
    return points;
  }

  /** GeoSDoub.Intersect(a,b,c,d), instruction by instruction from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** The same intersection without the applet's pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return { x: a.x + t * r.x, y: a.y + t * r.y };
  }

  /**
   * GeoSDoub.FindCircumcenter(p,q,r), as the applet draws it: the crossing of
   * two perpendicular bisectors, using Intersect and its cut-off.
   */
  function circumcenterApplet(p, q, r) {
    const m1 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const m2 = { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 };
    // GeoSDoub translates each midpoint by the perpendicular direction and
    // passes the two resulting points to Intersect.
    const d1 = { x: m1.x + q.y - p.y, y: m1.y - (q.x - p.x) };
    const d2 = { x: m2.x + r.y - q.y, y: m2.y - (r.x - q.x) };
    return intersect(m1, d1, m2, d2);
  }

  /** The circumcenter by the determinant formula, without pixel thresholds. */
  function circumcenterExact(p, q, r) {
    const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) return null;
    const pp = p.x * p.x + p.y * p.y;
    const qq = q.x * q.x + q.y * q.y;
    const rr = r.x * r.x + r.y * r.y;
    return {
      x: (pp * (q.y - r.y) + qq * (r.y - p.y) + rr * (p.y - q.y)) / d,
      y: (pp * (r.x - q.x) + qq * (p.x - r.x) + rr * (q.x - p.x)) / d,
    };
  }

  /**
   * The two crossings of two circles, or one when they touch. Used only to
   * find the Pivot point and to check that each pair shares its side point.
   */
  function circleIntersections(c1, r1, c2, r2) {
    if (!finite(c1) || !finite(c2) || !Number.isFinite(r1) || !Number.isFinite(r2)) return [];
    const dx = c2.x - c1.x, dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    const tol = 1e-9 * Math.max(1, r1, r2, d);
    if (d === 0 || !Number.isFinite(d) || d > r1 + r2 + tol || d < Math.abs(r1 - r2) - tol) return [];
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    let h2 = r1 * r1 - a * a;
    // Rounding can make an actual tangency look just outside: clamp it.
    if (h2 < 0 && h2 > -1e-7 * Math.max(1, r1 * r1)) h2 = 0;
    if (h2 < 0 || !Number.isFinite(h2)) return [];
    const h = Math.sqrt(h2);
    const xm = c1.x + (a * dx) / d, ym = c1.y + (a * dy) / d;
    const p = { x: xm + (h * dy) / d, y: ym - (h * dx) / d };
    if (h === 0) return [p];
    return [p, { x: xm - (h * dy) / d, y: ym + (h * dx) / d }];
  }

  /** Fresh side parameters: the applet calls Math.random() once per side. */
  function randomParameters(random) {
    const rnd = typeof random === "function" ? random : Math.random;
    return [rnd(), rnd(), rnd()].map((t) => Math.max(0, Math.min(1, t)));
  }

  /**
   * A new picture. The reproducible opening picture uses midpoints; Reset()
   * uses fresh random parameters, exactly like PivotCanvas.Reset().
   */
  function start(options) {
    const o = options || {};
    const s = {
      A: { ...START[0] }, B: { ...START[1] }, C: { ...START[2] },
      t: { D: 0.5, E: 0.5, F: 0.5 },
      moves: 0,
      explored: false,
      marks: false,
    };
    for (const name of VERTEX_NAMES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    if (Array.isArray(o.t)) {
      for (const side of SIDES) {
        const value = o.t[SIDES.indexOf(side)];
        if (Number.isFinite(value)) s.t[side.name] = Math.max(0, Math.min(1, value));
      }
    } else if (o.t && typeof o.t === "object") {
      for (const side of SIDES) {
        if (Number.isFinite(o.t[side.name])) s.t[side.name] = Math.max(0, Math.min(1, o.t[side.name]));
      }
    }
    Object.assign(s, riders(s));
    if (typeof o.marks === "boolean") s.marks = o.marks;
    return s;
  }

  /** The moves the illustration accepts: six drags, a fresh picture, a mark. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "reset" },
      { type: "marks" },
    ];
  }

  /**
   * Apply one move. A vertex drag keeps its two side points at their stored
   * parameters (UpdateEndPoints); a side drag projects onto its own side and
   * changes only that side's parameter (UpdateMidPoint).
   */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !eligible(m.point)) return null;
      const p = clampPoint(m.point);
      next = { ...state, t: { ...state.t } };
      if (VERTEX_NAMES.includes(m.name)) {
        next[m.name] = p;
      } else {
        const side = SIDES.find((q) => q.name === m.name);
        const t = projectParameter(p, next[side.first], next[side.second]);
        if (t === null) return null;
        next.t[m.name] = t;
      }
      Object.assign(next, riders(next));
    } else if (m.type === "reset") {
      const fresh = start({ t: randomParameters(m.random) });
      next = { ...fresh, moves: state.moves, marks: state.marks };
    } else if (m.type === "marks") {
      next = { ...state, marks: m.value === undefined ? !state.marks : !!m.value };
    } else {
      return null;
    }
    return { ...next, moves: state.moves + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /**
   * Everything the page draws, in board units. `circles` follows the applet's
   * DrawCircles order and its FindCircumcenter; `pivot` uses the exact
   * circumcentres so the theorem can be tested without the pixel cut-off.
   */
  function compute(state) {
    const sidePoints = riders(state);
    const points = {};
    for (const name of HANDLES) points[name] = state[name] || sidePoints[name];
    const circles = CIRCLES.map((spec) => {
      const through = spec.points.map((name) => points[name]);
      const c = circumcenterApplet(...through);
      const r = finite(c) ? dist(c, through[0]) : NaN;
      const exact = circumcenterExact(...through);
      const exactR = exact ? dist(exact, through[0]) : NaN;
      const distinct = through.every((p, i) =>
        through.every((q, j) => i === j || dist(p, q) > 1e-9));
      return {
        name: spec.name, through: spec.points, center: c, radius: r,
        exactCenter: exact, exactRadius: exactR,
        finite: finite(c) && Number.isFinite(r) && r > 1e-9 && distinct && !!exact,
        distinct,
      };
    });
    const sides = SIDES.map((side) => ({
      name: side.name, a: points[side.first], b: points[side.second], point: points[side.name],
    }));
    // DrawTriangle adds six short segments from each side point to the two
    // vertices of its side; the three long sides come from Reset()'s lines.
    const spokes = [];
    for (const side of SIDES) {
      spokes.push({ a: points[side.name], b: points[side.first] });
      spokes.push({ a: points[side.name], b: points[side.second] });
    }
    const pairs = [
      { names: ["A", "C"], shared: "E" },
      { names: ["A", "B"], shared: "F" },
      { names: ["B", "C"], shared: "D" },
    ].map((pair) => {
      const [c1, c2] = pair.names.map((n) => circles.find((c) => c.name === n));
      const crossings = (c1.finite && c2.finite)
        ? circleIntersections(c1.exactCenter, c1.exactRadius, c2.exactCenter, c2.exactRadius)
        : [];
      return { ...pair, crossings };
    });
    const ac = pairs[0];
    let pivot = null;
    let pivotError = Infinity;
    if (circles.every((c) => c.finite) && ac.crossings.length === 2) {
      const shared = points.E;
      const candidate = dist(ac.crossings[0], shared) > dist(ac.crossings[1], shared)
        ? ac.crossings[0] : ac.crossings[1];
      const scale = Math.max(1, ...HANDLES.map((n) =>
        Math.max(Math.abs(points[n].x), Math.abs(points[n].y))));
      const error = Math.max(...circles.map((c) =>
        Math.abs(dist(candidate, c.exactCenter) - c.exactRadius) / scale));
      if (Number.isFinite(error) && error < 1e-6) {
        pivot = candidate;
        pivotError = error;
      }
    }
    return { points, sides, spokes, circles, pairs, pivot, pivotError };
  }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distanceToLine(p, a, b) {
    const d = sub(b, a), len = Math.hypot(d.x, d.y);
    if (!len) return Infinity;
    return Math.abs(cross(d, sub(p, a))) / len;
  }

  /**
   * Independent exact measurements of the page's claim: how far the Pivot
   * point is from each circle, and whether each circle pair has a second
   * crossing besides its shared side point.
   */
  function residuals(state) {
    const g = compute(state);
    const scale = Math.max(1, ...HANDLES.map((n) =>
      Math.max(Math.abs(state[n].x), Math.abs(state[n].y))));
    return {
      pivot: g.pivot,
      scale,
      error: g.pivot ? g.pivotError : Infinity,
      pairErrors: g.pairs.map((pair) => {
        const shared = state[pair.shared];
        const other = pair.crossings.find((p) => dist(p, shared) > 1e-7 * scale) || null;
        const circleB = g.circles.find((c) => c.name === pair.names[1]);
        if (!other || !circleB) return Infinity;
        return Math.abs(dist(other, circleB.exactCenter) - circleB.exactRadius) / scale;
      }),
    };
  }

  return {
    WIDTH, HEIGHT, MIN_X, MIN_BOTTOM, EDGE, PARALLEL_EPS,
    START, VERTEX_NAMES, SIDE_NAMES, HANDLES, SIDES, CIRCLES,
    start, legalMoves, move, result, compute, residuals,
    riders, along, projectParameter, clampPoint, eligible,
    intersect, intersectExact, circumcenterApplet, circumcenterExact,
    circleIntersections, distanceToLine, randomParameters,
    finite, sub, dot, cross, dist,
  };
})();
