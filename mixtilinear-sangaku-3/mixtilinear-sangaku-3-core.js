"use strict";

/*
 * Mixtilinear Sangaku 3 — the 1795 temple problem from Bogomolny's applet
 * MixtilinearSangaku3.  For a triangle inscribed in a circle, the three
 * mixtilinear circles sit in its angles and touch the circumcircle.  Given
 * their diameters x, y, z, the old rule
 *
 *   xyz [ xy / (x²y² − (x−y)²z²) + 0.5 / ((x+y)z − xy) ]
 *
 * gives the diameter of the circumcircle.  The key identity is that the
 * radius of the circle in angle A is r / cos²(A/2), where r is the inradius.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage.  It defines one global, MixtilinearSangaku3Core, so the page loads it
 * with a plain <script> and porting/check-mixtilinear-sangaku-3.mjs loads it
 * in Node.  Positions are plain objects in the SVG's viewBox units.  Every
 * construction follows the corresponding bytecode method of the applet:
 * FindCircumcenter, FindIncenter, NearestPoint, Compute(V, P, Q), PerpAt and
 * Compare.  There is no win or loss; the drawing is a demonstration.
 */
const MixtilinearSangaku3Core = (() => {
  /* The page embeds the applet at 500 × 400.  Its init() puts B at
   * (width/4, 2*height/3), C at (3*width/4, 5*height/9) and A at
   * (width/2, height/6).  The random angle it also computes is never used;
   * that harmless leftover is not reproduced here. */
  const VIEW = { width: 500, height: 400 };
  const UNIT = 0.2; // Compare() prints 0.2 × each circle's radius
  const MARGIN = 24;

  const point = (x, y) => ({ x: x, y: y });
  const circle = (c, r) => ({ x: c.x, y: c.y, r: r });
  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDistance = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  const START = {
    A: point(VIEW.width / 2, VIEW.height / 6),
    B: point(VIEW.width / 4, 2 * VIEW.height / 3),
    C: point(3 * VIEW.width / 4, 5 * VIEW.height / 9),
  };

  /** The position a new drawing starts from; Show names is off on the page. */
  function start(options) {
    const o = options || {};
    return {
      A: point(START.A.x, START.A.y),
      B: point(START.B.x, START.B.y),
      C: point(START.C.x, START.C.y),
      options: { names: o.names === true, compare: o.compare === true },
      explored: false,
    };
  }

  /** Reset keeps the player's two checkboxes but restores the triangle. */
  function reset(state) {
    const s = start(state.options);
    s.explored = state.explored;
    return s;
  }

  /** The three vertices are the only draggable objects in the applet. */
  function legalMoves(state) {
    return ["A", "B", "C"];
  }

  /** Keep a vertex inside the board, as the mover's bounds did in the applet. */
  function clampPoint(p) {
    if (!finite(p)) return null;
    return point(clamp(p.x, MARGIN, VIEW.width - MARGIN),
      clamp(p.y, MARGIN, VIEW.height - MARGIN));
  }

  /* ------------------------------------------------- GeoSDoub's primitives */

  /** GeoSDoub.Intersect(p1,p2,p3,p4): intersection of two full lines. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p2.y - p1.y;
    const b1 = p1.x - p2.x;
    const c1 = a1 * p1.x + b1 * p1.y;
    const a2 = p4.y - p3.y;
    const b2 = p3.x - p4.x;
    const c2 = a2 * p3.x + b2 * p3.y;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1e-12) return point(NaN, NaN);
    return point((c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det);
  }

  /** GeoSDoub.FindCircumcenter: two offset perpendicular bisectors. */
  function circumcenter(a, b, c) {
    const m1 = point((a.x + b.x) / 2, (a.y + b.y) / 2);
    const m2 = point((b.x + c.x) / 2, (b.y + c.y) / 2);
    const q1 = point(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
    const q2 = point(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
    return intersect(m1, q1, m2, q2);
  }

  /** GeoSDoub.ComputeAngle(p,q,r): the angle at p, as the applet computes it. */
  function angleAt(p, q, r) {
    const cos = (sqDistance(p, q) + sqDistance(p, r) - sqDistance(q, r)) /
      (2 * Math.sqrt(sqDistance(p, q)) * Math.sqrt(sqDistance(p, r)));
    return Math.acos(clamp(cos, -1, 1)); // Java returns NaN outside [-1,1]; we stay finite
  }

  /** GeoSDoub.FindOrientation(a,b,c): +1 for one winding, -1 for the other. */
  function orientation(a, b, c) {
    const cross = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return cross > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(p,q,theta,n) with screen coordinates (y downwards). */
  function rotate(p, q, theta, n) {
    const co = Math.cos(theta);
    const si = Math.sin(theta);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    return point(p.x + co * dx - n * si * dy, p.y + n * si * dx + co * dy);
  }

  /** GeoSDoub.FindIncenter: the two inward half-angle rays meet at I. */
  function incenter(a, b, c) {
    const halfA = angleAt(a, b, c) / 2;
    const halfB = angleAt(b, c, a) / 2;
    const n = orientation(a, b, c);
    const rayA = rotate(a, b, halfA, n);
    const rayB = rotate(b, c, halfB, n);
    return intersect(a, rayA, b, rayB);
  }

  /** GeoSDoub.NearestPoint(p,a,b): the foot of the perpendicular on line ab. */
  function nearest(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (sqDistance(b, a) < 0.1) return p;
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return point(a.x + t * dx, a.y + t * dy);
  }

  /* --------------------------------------------- the applet's own Compute() */

  /** MixtilinearSangaku3Canvas.PerpAt(p,q): a point 10|pq| from p, across pq. */
  function perpAt(p, q) {
    return point(p.x - (q.y - p.y) * 10, p.y + (q.x - p.x) * 10);
  }

  /*
   * Compute(V, P, Q) from the bytecode.  Through I draw the line perpendicular
   * to IV; it cuts the two sides VP and VQ at S5 and S6.  Perpendiculars to
   * those sides at S5 and S6 meet at the circle's centre; its radius is the
   * distance from that centre to S5.
   */
  function cornerCircle(v, p, q, incircle) {
    const across = perpAt(incircle, v);
    const s5 = intersect(incircle, across, v, p);
    const s6 = intersect(incircle, across, v, q);
    const normal5 = perpAt(s5, v);
    const normal6 = perpAt(s6, v);
    const centre = intersect(s5, normal5, s6, normal6);
    return { centre: centre, radius: distance(centre, s5), t1: s5, t2: s6 };
  }

  /** Reject collinear or otherwise unusable triangles, as NaN would break the SVG. */
  function valid(a, b, c) {
    if (!finite(a) || !finite(b) || !finite(c)) return false;
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    return Math.abs(cross) > 1e-3 && distance(a, b) > 1e-6 &&
      distance(b, c) > 1e-6 && distance(c, a) > 1e-6;
  }

  /** All the circles of the drawing, in plain board units. */
  function geometry(state) {
    const a = state.A;
    const b = state.B;
    const c = state.C;
    if (!valid(a, b, c)) return null;

    const o = circumcenter(a, b, c);
    const radius = (distance(o, a) + distance(o, b) + distance(o, c)) / 3;
    const i = incenter(a, b, c);
    const inradius = (distance(i, nearest(i, a, b)) + distance(i, nearest(i, b, c)) +
      distance(i, nearest(i, c, a))) / 3;
    if (!finite(o) || !finite(i) || !Number.isFinite(radius) || radius <= 0 ||
        !Number.isFinite(inradius) || inradius <= 0) return null;

    const ca = cornerCircle(a, b, c, i);
    const cb = cornerCircle(b, c, a, i);
    const cc = cornerCircle(c, a, b, i);
    if (![ca, cb, cc].every((k) => finite(k.centre) && k.radius > 0 &&
        Number.isFinite(k.radius) && finite(k.t1) && finite(k.t2))) return null;

    return {
      A: a, B: b, C: c,
      circumcenter: o, circumRadius: radius,
      incenter: i, inradius: inradius,
      circleA: circle(ca.centre, ca.radius),
      circleB: circle(cb.centre, cb.radius),
      circleC: circle(cc.centre, cc.radius),
      touchA: { p: ca.t1, q: ca.t2 },
      touchB: { p: cb.t1, q: cb.t2 },
      touchC: { p: cc.t1, q: cc.t2 },
      sides: { a: distance(b, c), b: distance(c, a), c: distance(a, b) },
      angles: { A: angleAt(a, b, c), B: angleAt(b, c, a), C: angleAt(c, a, b) },
    };
  }

  /*
   * Compare(g) from the bytecode, in the applet's own order.  Its local slots:
   * 4 = 0.2 R, 6/8/10 = 0.2 rA/rB/rC, 12 = xy, 14 = x², 16 = y²,
   * 18 = x²y² − (x−y)²z², 20 = (x+y)z − xy, 22 = the reconstructed diameter.
   */
  function compare(g) {
    if (!g) return null;
    const x = UNIT * g.circleA.r;
    const y = UNIT * g.circleB.r;
    const z = UNIT * g.circleC.r;
    const a = x * y;
    const x2 = x * x;
    const y2 = y * y;
    const den1 = x2 * y2 - (x - y) * (x - y) * z * z;
    const den2 = (x + y) * z - a;
    const sum = a / den1 + 0.5 / den2;
    const computed = sum * a * z;
    const actual = UNIT * g.circumRadius;
    return {
      x: x, y: y, z: z, a: a,
      den1: den1, den2: den2,
      actual: actual, computed: computed,
      difference: Math.abs(computed - actual),
      /* The page's printed formula ends in (x−y)²x², but its prose and the
       * applet both square (x−y)z.  Kept here so the check can expose it. */
      printed: (a / (x2 * y2 - (x - y) * (x - y) * x * x) + 0.5 / den2) * a * z,
    };
  }

  /** Largest error in the three tangencies, in board units. */
  function tangency(g) {
    if (!g) return null;
    const lineDistance = (p, u, v) =>
      Math.abs((v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x)) / distance(u, v);
    let worst = 0;
    const corners = [
      [g.circleA, g.A, g.B, g.A, g.C, g.touchA],
      [g.circleB, g.B, g.C, g.B, g.A, g.touchB],
      [g.circleC, g.C, g.A, g.C, g.B, g.touchC],
    ];
    for (const [c, v, p, w, q, touches] of corners) {
      worst = Math.max(worst,
        Math.abs(lineDistance(c, v, p) - c.r),
        Math.abs(lineDistance(c, w, q) - c.r),
        Math.abs(distance(c, g.circumcenter) + c.r - g.circumRadius),
        Math.abs(distance(c, touches.p) - c.r),
        Math.abs(distance(c, touches.q) - c.r));
    }
    return worst;
  }

  /** Move one vertex; a move that destroys the triangle is refused. */
  function move(state, name, p) {
    if (!legalMoves(state).includes(name)) return state;
    const q = clampPoint(p);
    if (!q) return state;
    const next = Object.assign({}, state, { [name]: q });
    if (!geometry(next)) return state;
    next.explored = true;
    return next;
  }

  function setOption(state, name, on) {
    if (!(name in state.options)) return state;
    const next = Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
    return next;
  }

  /** An illustration has no win and no loss. */
  function result(state) {
    return null;
  }

  /** The status line: the applet prints two bare numbers when Compare is on. */
  function describe(state) {
    const g = geometry(state);
    if (!g) return "Move A, B and C so they make a triangle.";
    const cmp = compare(g);
    if (state.options.compare) {
      return "Diameter " + cmp.actual.toFixed(2) + " · Computed " + cmp.computed.toFixed(2) +
        " · difference " + cmp.difference.toExponential(1) + ".";
    }
    return "Corner diameters: " + cmp.x.toFixed(1) + ", " + cmp.y.toFixed(1) + ", " +
      cmp.z.toFixed(1) + ". Tick Check computations to try the 1795 rule.";
  }

  return {
    VIEW: VIEW, UNIT: UNIT, START: START,
    start: start, reset: reset, legalMoves: legalMoves, clampPoint: clampPoint,
    move: move, setOption: setOption, result: result,
    geometry: geometry, compare: compare, tangency: tangency, describe: describe,
    distance: distance, intersect: intersect,
  };
})();
