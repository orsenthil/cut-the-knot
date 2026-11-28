"use strict";

/*
 * PythBySwivel — the geometry behind Alexander Bogomolny's Java applet
 * PythBySwivel (cut-the-knot.org/Curriculum/Geometry/PythBySwivel.shtml).
 *
 * The applet keeps a right triangle ABC: C can be dragged on the circle with
 * diameter AB, while dragging A or B leaves the angle at A fixed. Four quarter
 * turns of the legs build the two squares ACED and BFCG. Pressing Step walks
 * through four pictures: 0, the halves of the two leg squares slide towards
 * their new places; 1, eight small pieces are recoloured; 2, two quadrilaterals
 * are turned through 90 degrees about A and D'; 3, the six remaining pieces
 * tile the square AB D' G' on the hypotenuse. A fifth press returns to 0.
 *
 * This file is only the logic: no document, no window, no storage, one global.
 * Positions are plain board data, shared by the page, the check script and the
 * tutor. The formulas follow the bytecode, including GeoSDoub.Rotate's unusual
 * convention (it turns its SECOND point around its first), the |det| < 1
 * parallel test in GeoSDoub.Intersect, and Java's truncating int cast for the
 * number of animation frames.
 */

const PythBySwivelCore = (() => {
  const WIDTH = 450;             // the live page's <APPLET WIDTH=450 HEIGHT=400>
  const HEIGHT = 400;
  const START_ANGLE = Math.PI / 3; // init(): 1.0471975511965976d
  const RIGHT = Math.PI / 2;
  const STAGES = 4;
  const PARALLEL_EPS = 1;        // GeoSDoub.Intersect: |det| < 1 means NaN
  const MIN_SEPARATION = 1e-6;   // refuse a collapsed hypotenuse in the port

  const pt = (x, y) => ({ x, y });
  const add = (p, q) => pt(p.x + q.x, p.y + q.y);
  const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
  const mul = (p, k) => pt(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const lerp = (p, q, t) => pt(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y));
  const midpoint = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** GeoSDoub.Rotate(p, c, angle, sign): turn c around p, in screen coordinates. */
  function rotate(p, c, angle, sign = 1) {
    const co = Math.cos(angle), si = Math.sin(angle) * sign;
    const dx = c.x - p.x, dy = c.y - p.y;
    return pt(p.x + co * dx - si * dy, p.y + si * dx + co * dy);
  }

  /** Graphics2D.rotate(angle) about a centre: turn p around c. */
  function turn(p, c, angle) {
    const d = sub(p, c), co = Math.cos(angle), si = Math.sin(angle);
    return pt(c.x + co * d.x - si * d.y, c.y + si * d.x + co * d.y);
  }

  /** GeoSDoub.Intersect(a,b,c,d), line by line from the bytecode. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return pt(NaN, NaN);
    return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  /** The same intersection without the pixel-scale parallel cut-off. */
  function intersectExact(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c), den = cross(r, s);
    if (Math.abs(den) < 1e-12) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** GeoSDoub.FindOrientation: +1 when the cross product is positive. */
  function orientation(p, q, r) {
    const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.ComputeAngle(p,q,r): the angle at p, from the cosine rule. */
  function computeAngle(p, q, r) {
    const n = dist(p, q) ** 2 + dist(p, r) ** 2 - dist(q, r) ** 2;
    const d = 2 * dist(p, q) * dist(p, r);
    return Math.acos(Math.max(-1, Math.min(1, n / d)));
  }

  /** UpdateC(): keep the angle at A while C moves on the Thales circle. */
  function placeC(A, B, angle, previous) {
    const s = -orientation(A, B, previous);
    const u = rotate(B, A, RIGHT - angle, s);
    const v = rotate(A, B, angle, -s);
    return intersect(B, u, A, v);
  }

  function circle(A, B) {
    return { centre: midpoint(A, B), radius: dist(A, B) / 2 };
  }

  /** Snap a point to the circle used by mousePressed's RestrictToCircle. */
  function onCircle(p, A, B) {
    const c = circle(A, B);
    const v = sub(p, c.centre);
    const len = Math.hypot(v.x, v.y);
    if (!Number.isFinite(len) || len < MIN_SEPARATION) return null;
    return add(c.centre, mul(v, c.radius / len));
  }

  /** Project p onto the hypotenuse's circle and recover the angle at A. */
  function dragC(state, p) {
    if (!finite(p)) return null;
    const q = onCircle(p, state.A, state.B);
    if (!q || !finite(q)) return null;
    const angle = computeAngle(state.A, state.B, q);
    if (!Number.isFinite(angle) || angle < MIN_SEPARATION ||
        angle > Math.PI - MIN_SEPARATION) return null;
    return { ...state, C: q, angle, moves: state.moves + 1, explored: true };
  }

  /** Applet init(): A at w/3.8, B symmetrically opposite, angle 60 degrees. */
  function start(options) {
    const o = options || {};
    const w = Number.isFinite(o.width) ? o.width : WIDTH;
    const h = Number.isFinite(o.height) ? o.height : HEIGHT;
    const A = pt(w / 3.8, (4 * h) / 5);
    const B = pt(w - A.x, A.y);
    const angle = Number.isFinite(o.angle) ? o.angle : START_ANGLE;
    const s = {
      width: w, height: h, A, B, C: pt(0, 0), angle,
      stage: 0, running: false, istep: 0, mstep: -1,
      showNames: o.showNames === true, moves: 0, explored: false,
    };
    if (finite(o.A)) s.A = { ...o.A };
    if (finite(o.B)) s.B = { ...o.B };
    s.C = placeC(s.A, s.B, s.angle, pt(0, 0));
    if (finite(o.C)) {
      const snapped = onCircle(o.C, s.A, s.B);
      if (snapped && finite(snapped)) s.C = snapped;
      if (Number.isFinite(o.angle)) s.angle = computeAngle(s.A, s.B, s.C);
    }
    return s;
  }

  /** The complete construction, in board units, in Compute()'s own order. */
  function geometry(state) {
    const { A, B, C } = state;
    const D = rotate(C, A, RIGHT, 1);
    const E = rotate(A, C, RIGHT, -1);
    const F = rotate(B, C, RIGHT, 1);
    const G = rotate(C, B, RIGHT, -1);
    const Cp = pt(F.x + E.x - C.x, F.y + E.y - C.y);
    const Dp = pt(D.x + F.x - C.x, D.y + F.y - C.y);
    const Gp = pt(G.x + E.x - C.x, G.y + E.y - C.y);
    const L = intersect(E, F, A, Gp);
    const M = intersect(E, F, B, Dp);

    // PerpMoved(a,e,f,p,q): line through a perpendicular to EF, meet p--q.
    const perpEF = pt(E.y - F.y, -(E.x - F.x));
    const perpMoved = (a, p, q) => intersect(a, add(a, perpEF), p, q);
    const Mp = perpMoved(Cp, Gp, Dp);
    const Lp = perpMoved(C, A, B);

    // Axis: through the midpoint of EF, perpendicular to EF. In three
    // dimensions a half turn about it flips one half of the picture over.
    const mid = midpoint(E, F);
    const Axis = { a: mid, b: add(mid, perpEF) };
    return { A, B, C, D, E, F, G, Cp, Dp, Gp, L, M, Mp, Lp, Axis, circle: circle(A, B) };
  }

  /** MakeSlidingPolies(): two triangles moving towards their new places. */
  function slidingTargets(g) {
    return [
      { from: [g.C, g.D, g.E], to: [g.Cp, g.Dp, g.F] },
      { from: [g.C, g.G, g.F], to: [g.Cp, g.Gp, g.E] },
    ];
  }

  /** SlidingPoly.Move(): each vertex is interpolated separately by t. */
  function slidingPolys(state, t) {
    const g = geometry(state);
    return slidingTargets(g).map((poly) => poly.from.map((p, i) => lerp(p, poly.to[i], t)));
  }

  /** MakeFillPolies(): the eight pieces of the recolouring step, in order. */
  function fillPolys(g) {
    return [
      [g.E, g.Gp, g.L], [g.E, g.A, g.L], [g.A, g.L, g.C], [g.Cp, g.Gp, g.L],
      [g.C, g.B, g.M], [g.B, g.F, g.M], [g.F, g.Dp, g.M], [g.Cp, g.Dp, g.M],
    ];
  }

  /** The two pieces turned in step 2, about Dp and A, by Graphics2D.rotate. */
  function turnedPolys(state, angle) {
    const g = geometry(state);
    return [
      {
        centre: g.Dp,
        polys: [
          [g.Dp, turn(g.F, g.Dp, angle), turn(g.M, g.Dp, angle)],
          [g.Dp, turn(g.B, g.Dp, angle), turn(g.F, g.Dp, angle), turn(g.M, g.Dp, angle)],
        ],
      },
      {
        centre: g.A,
        polys: [
          [g.A, turn(g.Gp, g.A, angle), turn(g.L, g.A, angle)],
          [g.A, turn(g.E, g.A, angle), turn(g.L, g.A, angle)],
        ],
      },
    ];
  }

  /** Step(): Java's (int)(|AB| / 2) truncates; the button is locked meanwhile. */
  function step(state) {
    if (!state || state.running) return null;
    const mstep = Math.trunc(dist(state.A, state.B) / 2);
    return {
      ...state,
      running: true,
      istep: state.stage === 3 ? mstep : 0,
      mstep,
      moves: state.moves + 1,
      explored: true,
    };
  }

  /** t = IStep / MStep, computed as float division in ComputeMove(). */
  function frame(state) {
    if (!state.running) return state.stage === 0 ? 0 : 1;
    if (state.stage === 3) return 1;
    const d = Math.fround(state.mstep);
    if (!d) return 0; // the applet divides by zero; the port keeps the picture still
    return Math.fround(Math.fround(state.istep) / d);
  }

  /** One ComputeMove() tick; after the last one the stage advances and Reset runs. */
  function tick(state) {
    if (!state || !state.running) return null;
    const istep = state.istep + 1;
    if (istep > state.mstep || state.stage === 3) {
      return {
        ...state,
        stage: (state.stage + 1) % STAGES,
        running: false, istep: 0, mstep: -1,
      };
    }
    return { ...state, istep };
  }

  /** Advance an animation to its end (used by reduced-motion players and tests). */
  function finish(state) {
    let s = state;
    let guard = 0;
    while (s && s.running && guard++ < 10000) s = tick(s);
    return s;
  }

  /** ShowNames0/1/2: the labels visible in each stage, with D and G hidden while animating. */
  function names(state) {
    if (state.stage === 3) return [];
    if (state.stage === 0) {
      return state.running
        ? ["A", "B", "C", "E", "F"]
        : ["A", "B", "C", "D", "E", "F", "G"];
    }
    if (state.stage === 1) return ["A", "B", "C", "C'", "D'", "E", "F", "G'"];
    return state.running
      ? ["A", "B", "C", "C'", "D'", "G'"]
      : ["A", "B", "C", "C'", "D'", "E", "F", "G'"];
  }

  function namedPoints(state) {
    const g = geometry(state);
    const all = {
      A: g.A, B: g.B, C: g.C, D: g.D, E: g.E, F: g.F, G: g.G,
      "C'": g.Cp, "D'": g.Dp, "G'": g.Gp,
    };
    const out = {};
    for (const n of names(state)) out[n] = all[n];
    return out;
  }

  /** The moves the page offers: three handles, the triangle, Step, names, Reset. */
  function legalMoves(state) {
    return [
      ...["A", "B", "C"].map((name) => ({ type: "point", name, point: state[name] })),
      { type: "shape", delta: pt(0, 0) },
      { type: "step" }, { type: "names" }, { type: "reset" },
    ];
  }

  /** Apply one move. A refused move leaves the picture untouched. */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") {
      if (!["A", "B", "C"].includes(m.name) || !finite(m.point)) return null;
      if (m.name === "C") return dragC(state, m.point);
      const end = { ...state, [m.name]: { ...m.point } };
      if (dist(end.A, end.B) < MIN_SEPARATION) return null;
      const C = placeC(end.A, end.B, end.angle, end.C);
      if (!finite(C)) return null;
      return { ...end, C, moves: end.moves + 1, explored: true };
    }
    if (m.type === "shape") {
      const d = m.delta;
      if (!finite(d)) return null;
      const A = add(state.A, d), B = add(state.B, d);
      if (dist(A, B) < MIN_SEPARATION) return null;
      // mouseDragged on MoShape moves the whole triangle, then UpdateCircle()
      // and UpdateC() rebuild C at the stored angle at A.
      const C = placeC(A, B, state.angle, add(state.C, d));
      if (!finite(C)) return null;
      return { ...state, A, B, C, moves: state.moves + 1, explored: true };
    }
    if (m.type === "step") return step(state);
    if (m.type === "names") {
      return { ...state, showNames: !state.showNames, moves: state.moves + 1, explored: true };
    }
    if (m.type === "reset") {
      // Canvas Reset() does not touch the panel's Show names checkbox.
      return { ...start({ width: state.width, height: state.height }),
        showNames: state.showNames, moves: state.moves + 1, explored: true };
    }
    return null;
  }

  /** Independent measurements used by the check script for the page's claims. */
  function measurements(state) {
    const g = geometry(state);
    const a = dist(g.A, g.C), b = dist(g.B, g.C), c = dist(g.A, g.B);
    const area = (poly) => Math.abs(poly.reduce((sum, p, i) => {
      const q = poly[(i + 1) % poly.length];
      return sum + p.x * q.y - q.x * p.y;
    }, 0)) / 2;
    const red = [
      [g.A, g.L, g.C], [g.Cp, g.Gp, g.L],
      [g.C, g.B, g.M], [g.Cp, g.Dp, g.M],
    ];
    return {
      a, b, c, a2b2: a * a + b * b, c2: c * c,
      rightAngle: dot(sub(g.A, g.C), sub(g.B, g.C)) / (a * b),
      angleAtA: computeAngle(g.A, g.B, g.C),
      squareArea: area([g.A, g.B, g.Dp, g.Gp]),
      piecesArea: area([g.A, g.B, g.C]) + area([g.Gp, g.Cp, g.Dp]) +
        red.reduce((sum, p) => sum + area(p), 0),
      redArea: red.reduce((sum, p) => sum + area(p), 0),
      blueArea: area([g.A, g.B, g.C]) + area([g.Gp, g.Cp, g.Dp]),
    };
  }

  /** A picture has nothing to win: it counts as explored after one change. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, START_ANGLE, RIGHT, STAGES, PARALLEL_EPS, MIN_SEPARATION,
    pt, add, sub, mul, dot, cross, dist, finite, lerp, midpoint,
    rotate, turn, intersect, intersectExact, orientation, computeAngle,
    placeC, circle, onCircle, dragC, start, geometry, slidingTargets, slidingPolys,
    fillPolys, turnedPolys, step, frame, tick, finish, names, namedPoints,
    legalMoves, move, measurements, result,
  };
})();
