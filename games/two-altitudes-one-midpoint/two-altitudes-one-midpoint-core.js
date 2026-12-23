"use strict";

/*
 * Two Altitudes, One Midpoint — the geometry behind Alexander Bogomolny's
 * applet TwoAltitudesOneMidpoint (cut-the-knot.org/
 * Outline/Geometry/TwoAltitudesOneMidpoint.shtml).
 *
 * In triangle ABC, AE and BD are the altitudes to sides BC and AC (E and D
 * are the feet, called Ha and Hb in the applet), and M is the midpoint of
 * AB. The claim is MD = ME. Both AHB-style triangles ABD and ABE are right
 * angled (at D and at E), so D and E lie on the circle with diameter AB.
 * Its centre is the midpoint M and its radius is AB/2, so MD = ME = AB/2.
 *
 * The applet's Compute does exactly this: M = Midpoint(A, B),
 * Ha = GeoSDoub.FindAltitude(A, B, C) (the foot from A onto BC, shown as E),
 * Hb = GeoSDoub.FindAltitude(B, A, C) (the foot from B onto AC, shown as D),
 * and Circle = DoubCircle(M, Dist(A, B)/2). The four switches are the panel
 * checkboxes "statement" (three ticks on ME and MD), "premises" (two ticks
 * on MA and MB, plus the right-angle marks at E and D), "hint" (the circle)
 * and "names". On the cut-the-knot page no ShowNames parameter is passed,
 * so all four start unticked.
 *
 * This is the logic only: no document, no window, no storage. It defines one
 * global, TwoAltitudesOneMidpointCore. Positions are plain data (the three
 * corners, four option flags and counters), so the page and the tutor can
 * share them.
 */

const TwoAltitudesOneMidpointCore = (() => {
  const WIDTH = 360;
  const HEIGHT = 240;
  const CENTER = { x: 180, y: 120 };
  // The applet puts its three corners on a circle of radius min(w,h)/4 at
  // angles -1.6, -4.0 and -0.2 radians (TwoAltitudesOneMidpointCanvas.init).
  // Our viewBox is larger than the applet's, so the same angles use 72 units.
  const SCALE = 72;
  const START_ANGLES = { A: -1.6, B: -4.0, C: -0.2 };
  const NAMES = ["A", "B", "C"];
  const OPTION_KEYS = ["showStatement", "showPremises", "showHint", "showNames"];

  /* ---------------------------------------------------- small vector helpers */

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const clampPoint = (p) => ({
    x: Math.max(6, Math.min(WIDTH - 6, round(p.x))),
    y: Math.max(6, Math.min(HEIGHT - 6, round(p.y))),
  });

  /** Foot of the perpendicular from p to line(a,b) — Geom.foot, in board units. */
  function foot(p, a, b) {
    const d = sub(b, a), len2 = dot(d, d);
    if (len2 === 0) return { x: a.x, y: a.y };
    return add(a, mul(d, dot(sub(p, a), d) / len2));
  }

  /** Signed area, twice the triangle's area; 0 means the corners are in a line. */
  function twiceArea(a, b, c) {
    return cross(sub(b, a), sub(c, a));
  }

  /* ------------------------------------------------------------- positions */

  /** The opening picture, with the applet's option defaults (all unticked). */
  function start(options) {
    const o = options || {};
    const state = {
      A: clampPoint({ x: CENTER.x + SCALE * Math.cos(START_ANGLES.A), y: CENTER.y + SCALE * Math.sin(START_ANGLES.A) }),
      B: clampPoint({ x: CENTER.x + SCALE * Math.cos(START_ANGLES.B), y: CENTER.y + SCALE * Math.sin(START_ANGLES.B) }),
      C: clampPoint({ x: CENTER.x + SCALE * Math.cos(START_ANGLES.C), y: CENTER.y + SCALE * Math.sin(START_ANGLES.C) }),
      showStatement: false, // three ticks on MD and ME
      showPremises: false,  // two ticks on MA and MB, right angles at D and E
      showHint: false,      // the circle with diameter AB
      showNames: false,     // the page passes no ShowNames=1 parameter
      moves: 0,
      explored: false,
    };
    for (const name of NAMES) {
      if (o[name] && finite(o[name])) state[name] = clampPoint(o[name]);
    }
    for (const key of OPTION_KEYS) {
      if (typeof o[key] === "boolean") state[key] = o[key];
    }
    return state;
  }

  /**
   * The whole construction at a position, or { degenerate: true } when two
   * corners coincide (the applet's FindAltitude and Dist are then undefined
   * in spirit: a side has no direction). Collinear corners are not treated
   * as degenerate: the feet are still the projections on the side lines and
   * the equality still holds, which the logic test checks separately.
   */
  function compute(state) {
    const A = state.A, B = state.B, C = state.C;
    if (![A, B, C].every(finite)
      || dist(A, B) < 1e-9 || dist(B, C) < 1e-9 || dist(A, C) < 1e-9) {
      return { degenerate: true };
    }
    // The applet's Compute, in its own order and names: Ha is shown as E,
    // Hb as D, and the circle is DoubCircle(M, Dist(A,B)/2).
    const M = midpoint(A, B);
    const E = foot(A, B, C); // Ha: altitude from A to BC
    const D = foot(B, A, C); // Hb: altitude from B to AC
    const radius = dist(A, B) / 2;
    return {
      degenerate: false,
      M, E, D,
      Ha: E, Hb: D,
      radius,
      circle: { center: M, radius },
    };
  }

  /** Residuals behind the claims on the page, for the logic test and status. */
  function residuals(state, g) {
    if (g.degenerate) return null;
    const { A, B, C } = state;
    const { M, E, D, radius } = g;
    const perpOf = (p, f, x, y) => Math.abs(dot(sub(p, f), sub(y, x))) / (dist(x, y) || 1);
    const distToLine = (p, x, y) => Math.abs(cross(sub(y, x), sub(p, x))) / (dist(x, y) || 1);
    // Angle ADB and angle AEB, through their (unnormalised) dot products:
    // both are 0 exactly when the angle is a right angle (or degenerate,
    // when D or E lands on A or B, as in a right-angled ABC).
    const rightAt = (f) => Math.abs(dot(sub(A, f), sub(B, f))) / ((dist(A, f) * dist(B, f)) || 1);
    return {
      altitude: Math.max(perpOf(A, E, B, C), perpOf(B, D, A, C)),
      feetOnSideLines: Math.max(distToLine(E, B, C), distToLine(D, A, C)),
      rightAngles: Math.max(rightAt(E), rightAt(D)),
      midpoint: dist(M, midpoint(A, B)),
      radiusHalfAB: Math.abs(radius - dist(A, B) / 2),
      radiusToA: Math.abs(dist(M, A) - radius),
      radiusToB: Math.abs(dist(M, B) - radius),
      onCircle: Math.max(Math.abs(dist(M, E) - radius), Math.abs(dist(M, D) - radius)),
      equalMDME: Math.abs(dist(M, D) - dist(M, E)),
    };
  }

  /* ----------------------------------------------------------- moves / demo */

  /** The moves a player can make: drag a corner, tick a box, or reset. */
  function legalMoves(state) {
    return [
      ...NAMES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTION_KEYS.map((key) => ({ type: "option", key, value: !state[key] })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!NAMES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (NAMES.some((n) => n !== m.name && dist(p, state[n]) < 12)) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "option") {
      if (!OPTION_KEYS.includes(m.key) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.key]: m.value };
    } else if (m.type === "reset") {
      next = { ...start(), ...Object.fromEntries(OPTION_KEYS.map((k) => [k, state[k]])) };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A picture has nothing to win: it counts as played once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, CENTER, SCALE, START_ANGLES, NAMES, OPTION_KEYS,
    add, sub, mul, dot, cross, dist, midpoint, finite, foot, twiceArea,
    start, compute, residuals, legalMoves, move, result,
  };
})();
