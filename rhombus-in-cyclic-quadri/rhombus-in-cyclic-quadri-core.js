"use strict";

/*
 * Rhombus in a Cyclic Quadrilateral — the geometry behind Bogomolny's Java
 * applet RhombusInCyclicQuadri (cut-the-knot.org, "RhombusInCyclicQuadri.shtml";
 * the live page still embeds the applet).
 *
 * A, B, C and D are gliders on one circle. P is the crossing of lines AB and
 * CD, Q of lines AD and BC. The applet takes the bisector of the angle at Q
 * between QA and QB to meet AB at E, and the bisector of the angle at P
 * between PB and PC to meet BC at F. It extends QE to CD at G and PF to AD
 * at H. When both chosen bisectors are the inner ones, EFGH is a rhombus.
 *
 * Every constant here comes from the bytecode: the circle radius is
 * min(width,height)/6, the four opening angles are π/6, 5π/6, 7π/6 + 0.1 and
 * 3π/2, the two option flags are "Show rhombus" and "Show names", both off
 * initially, and a glider is restricted to the circle by radial projection.
 * GeoSDoub.Intersect returns NaN when |determinant| < 1; FindAngleBisector
 * rotates the *second* argument about the first by half ComputeAngle's angle
 * and intersects that line with the third-of-the-arguments pair. The exact
 * orientation rule is kept, including its occasional choice of the outer
 * bisector (see the maths section on the page).
 *
 * This file is the logic only: no document, no window, no storage, one global.
 * A position is plain data so the page and the tutor can share it.
 */
const RhombusInCyclicQuadriCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 280;
  const BASE_CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
  const BASE_RADIUS = Math.min(WIDTH, HEIGHT) / 6;
  const ANGLES = {
    A: Math.PI / 6,
    B: 2.6179938779914944,
    C: 3.765191430678208,
    D: 4.71238898038469,
  };
  const HANDLES = ["A", "B", "C", "D"];
  const NAMES = ["A", "B", "C", "D", "P", "Q", "E", "F", "G", "H", "S"];
  const PARALLEL_EPS = 1; // GeoSDoub.Intersect()
  const RHOMBUS_EPS = 1e-7; // relative spread of the four side lengths

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const pointOnCircle = (c, r, a) => ({ x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) });
  const angleOf = (p, c) => Math.atan2(p.y - c.y, p.x - c.x);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

  /** GeoSDoub.Intersect(a,b,c,d): lines, not segments; NaN if nearly parallel. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < PARALLEL_EPS) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.ComputeAngle(a,b,c): the angle at a, via the cosine rule. */
  function computeAngle(a, b, c) {
    const ab = dist(a, b), ac = dist(a, c), bc = dist(b, c);
    return Math.acos((ab * ab + ac * ac - bc * bc) / (2 * ab * ac));
  }

  /** GeoSDoub.FindOrientation(a,b,c): +1 or -1. */
  function findOrientation(a, b, c) {
    const v = c.x * (b.y - a.y) + c.y * (a.x - b.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate(a,b,t,i): rotate b around a by i*t. */
  function rotate(a, b, t, i) {
    const co = Math.cos(t), si = Math.sin(t);
    return {
      x: a.x + co * (b.x - a.x) - i * si * (b.y - a.y),
      y: a.y + co * (b.y - a.y) + i * si * (b.x - a.x),
    };
  }

  /** GeoSDoub.FindAngleBisector(a,b,c): bisector at a, meets line bc. */
  function findAngleBisector(a, b, c) {
    const t = computeAngle(a, b, c) / 2;
    const oriented = rotate(a, b, t, findOrientation(a, b, c));
    return intersect(a, oriented, b, c);
  }

  /** True when the ray v->point really halves the angle between v->p and
   *  v->q. GeoSDoub rotates by half the angle in one of two directions; when
   *  it picks the wrong direction the unsigned angle to each ray can still
   *  look like a half angle, so both sub-angles must be checked. */
  function insideAngle(v, p, q, point) {
    const total = computeAngle(v, p, q);
    return Number.isFinite(total) &&
      Math.abs(computeAngle(v, p, point) - total / 2) < 1e-7 &&
      Math.abs(computeAngle(v, point, q) - total / 2) < 1e-7;
  }

  /** The whole Compute() construction, with non-finite points reported as null. */
  function geometry(state) {
    const raw = {
      P: intersect(state.A, state.B, state.C, state.D),
      Q: intersect(state.A, state.D, state.C, state.B),
    };
    const ok = finite(raw.P) && finite(raw.Q);
    const g = {
      P: ok ? raw.P : null,
      Q: ok ? raw.Q : null,
      E: null, F: null, G: null, H: null, S: null,
      insideQ: false, insideP: false, rhombus: false,
      sides: [NaN, NaN, NaN, NaN], sideSpread: NaN,
      EP: NaN, GP: NaN, FQ: NaN, HQ: NaN,
      perpFP: NaN, perpEQ: NaN, midEG: NaN, midFH: NaN,
      bad: !ok,
    };
    if (!ok) return g;

    g.E = findAngleBisector(g.Q, state.A, state.B);
    g.F = findAngleBisector(g.P, state.B, state.C);
    if (!finite(g.E) || !finite(g.F)) {
      g.bad = true;
      return g;
    }
    g.G = intersect(state.C, state.D, g.E, g.Q);
    g.H = intersect(state.A, state.D, g.P, g.F);
    g.S = intersect(g.P, g.F, g.Q, g.E);
    if (!finite(g.G) || !finite(g.H) || !finite(g.S)) {
      g.bad = true;
      return g;
    }

    g.insideQ = insideAngle(g.Q, state.A, state.B, g.E);
    g.insideP = insideAngle(g.P, state.B, state.C, g.F);
    g.sides = [dist(g.E, g.F), dist(g.F, g.G), dist(g.G, g.H), dist(g.H, g.E)];
    const lo = Math.min(...g.sides), hi = Math.max(...g.sides);
    g.sideSpread = lo > 0 ? hi / lo - 1 : NaN;
    g.rhombus = Number.isFinite(g.sideSpread) && g.sideSpread < RHOMBUS_EPS;
    g.EP = dist(g.E, g.P);
    g.GP = dist(g.G, g.P);
    g.FQ = dist(g.F, g.Q);
    g.HQ = dist(g.H, g.Q);
    const dot = (a, b, c, d) => (b.x - a.x) * (d.x - c.x) + (b.y - a.y) * (d.y - c.y);
    g.perpFP = dot(g.P, g.F, g.E, g.G);
    g.perpEQ = dot(g.Q, g.E, g.F, g.H);
    g.midEG = Math.max(Math.abs((g.E.x + g.G.x) / 2 - g.S.x),
      Math.abs((g.E.y + g.G.y) / 2 - g.S.y));
    g.midFH = Math.max(Math.abs((g.F.x + g.H.x) / 2 - g.S.x),
      Math.abs((g.F.y + g.H.y) / 2 - g.S.y));
    return g;
  }

  /** CTKMoveableDoub.RestrictToCircle: slide a point radially onto the circle. */
  function projectOnCircle(p, center, radius) {
    if (!finite(p) || !finite(center) || !Number.isFinite(radius) || radius <= 0) return null;
    const d = dist(p, center);
    if (!(d > 0) || !Number.isFinite(d)) return null;
    const k = radius / d;
    return { x: center.x + (p.x - center.x) * k, y: center.y + (p.y - center.y) * k };
  }

  /** The applets Reset(): the circle, its centre and the four opening angles. */
  function initialPoints(center, angles) {
    const a = angles || ANGLES;
    const points = {};
    for (const name of HANDLES) {
      points[name] = pointOnCircle(center, BASE_RADIUS, a[name]);
    }
    return points;
  }

  /** A fresh picture; options are the two checkboxes of RhombusInCyclicQuadriPanel. */
  function start(options) {
    const o = options || {};
    const center = finite(o.center) ? { x: o.center.x, y: o.center.y } : { ...BASE_CENTER };
    return {
      center,
      ...initialPoints(center, o.angles),
      showNames: o.showNames === true,
      showRhombus: o.showRhombus === true,
      moves: 0,
      explored: false,
    };
  }

  /** Moves a player can make: drag a corner, rotate all four, two boxes, Reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      { type: "rotate", delta: 0.1 },
      ...["names", "rhombus"].map((key) => ({ type: "toggle", key })),
      { type: "reset" },
    ];
  }

  /** The next position, or null for a refused move. Never mutates `state`. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name)) return null;
      const p = projectOnCircle(m.point, state.center, BASE_RADIUS);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "rotate") {
      if (!Number.isFinite(m.delta)) return null;
      next = { ...state };
      for (const name of HANDLES) {
        next[name] = pointOnCircle(state.center, BASE_RADIUS,
          angleOf(state[name], state.center) + m.delta);
      }
    } else if (m.type === "toggle") {
      if (m.key === "names") next = { ...state, showNames: m.value === undefined ? !state.showNames : !!m.value };
      else if (m.key === "rhombus") next = { ...state, showRhombus: m.value === undefined ? !state.showRhombus : !!m.value };
      else return null;
    } else if (m.type === "reset") {
      // The applet has no reset button; this restores its opening picture and
      // keeps the two checkbox choices, like the other illustrated ports.
      next = { ...start({ showNames: state.showNames, showRhombus: state.showRhombus }), center: { ...state.center } };
    } else return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Nothing can be won or lost: a picture counts as explored after one move. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, BASE_CENTER, BASE_RADIUS, ANGLES, HANDLES, NAMES,
    PARALLEL_EPS, RHOMBUS_EPS,
    finite, dist, pointOnCircle, angleOf, cross, sub,
    intersect, computeAngle, findOrientation, rotate, findAngleBisector,
    insideAngle, geometry, projectOnCircle, initialPoints,
    start, legalMoves, move, result,
  };
})();
