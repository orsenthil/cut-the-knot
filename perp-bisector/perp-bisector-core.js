"use strict";

/*
 * PerpBisector — Alexander Bogomolny's Apollonius construction of the
 * perpendicular bisector (cut-the-knot.org/Outline/Geometry/PerpBisector.shtml;
 * the live page still embeds the Java applet PerpBisector).
 *
 * The applet has three draggable points: A and B are the ends of a segment,
 * and R sets a radius r = |AR|. Two circles, centred at A and B with that
 * common radius, meet (when r > |AB|/2) at C and D. E is the midpoint of AB
 * and the line through E perpendicular to AB is the same line as CD. Two
 * checkboxes show point names and a proof hint; neither changes the picture.
 * There is no win or loss, so a play counts as done once it has been explored.
 *
 * This file transcribes the construction from PerpBisectorCanvas.Compute,
 * Midpoint, GetPerp and GeoSDoub.Intersect/IntersectCirclesX/Y, including the
 * applet's quirks: a segment shorter than 1 pixel returns before E or the
 * perpendicular line are built, and two centres differing by at most 1 pixel
 * in both coordinates produce a pair of copies of A rather than intersections.
 * Positions are plain data; no document, no window, one global.
 *
 * The live page passes WIDTH=450 HEIGHT=400 and no "show" parameter, so the
 * applet's names checkbox starts unchecked (ShowNames = "1".equals(null)).
 */

const PerpBisectorCore = (() => {
  const WIDTH = 450;
  const HEIGHT = 400;
  // The applet itself allows a handle to be dragged outside its canvas. We
  // keep the handles inside the board so they stay visible and reachable.
  const LIMIT = 2;
  const HANDLES = ["A", "B", "R"];
  const OPTIONS = ["names", "hint"];

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** PerpBisectorCanvas.init(): integer divisions are deliberate. */
  function initial(width, height) {
    const w = Number.isFinite(width) ? Math.floor(width) : WIDTH;
    const h = Number.isFinite(height) ? Math.floor(height) : HEIGHT;
    const x0 = Math.floor(w / 3);
    const y0 = Math.floor(h / 2);
    const A = { x: x0, y: y0 };
    return {
      A,
      B: { x: w - x0, y: A.y },
      R: { x: A.x + 30, y: A.y - Math.floor(h / 6) - Math.floor(x0 / 2) },
    };
  }

  function clampPoint(p) {
    if (!finite(p)) return null;
    return {
      x: clamp(p.x, LIMIT, WIDTH - LIMIT),
      y: clamp(p.y, LIMIT, HEIGHT - LIMIT),
    };
  }

  /** The start of a fresh illustration; options only override the three dots. */
  function start(options) {
    const o = options || {};
    const s = initial(o.width, o.height);
    for (const name of HANDLES) {
      if (finite(o[name])) s[name] = clampPoint(o[name]);
    }
    s.showNames = !!o.showNames;   // live page: no show=1 parameter
    s.showHint = !!o.showHint;
    s.explored = false;
    s.moves = 0;
    return s;
  }

  /** The moves the page offers: three handles, two checkboxes, a reset. */
  function legalMoves(state) {
    return [
      ...HANDLES.map((name) => ({ type: "point", name, point: state[name] })),
      ...OPTIONS.map((name) => ({ type: "toggle", name })),
      { type: "reset" },
    ];
  }

  /** The position after a move, or null for an unknown/invalid move. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "point") {
      if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
      const p = clampPoint(m.point);
      if (!p) return null;
      next = { ...state, [m.name]: p };
    } else if (m.type === "toggle") {
      if (!OPTIONS.includes(m.name)) return null;
      next = { ...state, [m.name === "names" ? "showNames" : "showHint"]: !state[m.name === "names" ? "showNames" : "showHint"] };
    } else if (m.type === "option") {
      // Used by the check script when it needs a definite checkbox state.
      if (!OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
      next = { ...state, [m.name === "names" ? "showNames" : "showHint"]: m.value };
    } else if (m.type === "reset") {
      // Reset restores the opening dots but, like Pappus' Reset, keeps the
      // player's checkbox choices. The applet has no reset at all; this is a
      // deliberate addition so an explored picture can be restarted.
      next = { ...start(), showNames: state.showNames, showHint: state.showHint };
    }
    if (!next) return null;
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** A demonstration has no winner: exploring once finishes the play. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** GeoSDoub.IntersectCirclesX: x = m*y + b, with the bytecode's terms. */
  function intersectCirclesX(c0, r0, c1, r1) {
    const m = -(c0.y - c1.y) / (c0.x - c1.x);
    const b = (c0.x * c0.x - c1.x * c1.x + c0.y * c0.y - c1.y * c1.y
      - r0 * r0 + r1 * r1) / 2 / (c0.x - c1.x);
    const u = b - c0.x;
    const a = m * m + 1;
    const q = m * u - c0.y;
    const c = u * u + c0.y * c0.y - r0 * r0;
    const disc = q * q - a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const t1 = (-q + root) / a;
    const t2 = (-q - root) / a;
    return [{ x: m * t1 + b, y: t1 }, { x: m * t2 + b, y: t2 }];
  }

  /** GeoSDoub.IntersectCirclesY: y = m*x + b, the mirror of X. */
  function intersectCirclesY(c0, r0, c1, r1) {
    const m = -(c0.x - c1.x) / (c0.y - c1.y);
    const b = (c0.y * c0.y - c1.y * c1.y + c0.x * c0.x - c1.x * c1.x
      - r0 * r0 + r1 * r1) / 2 / (c0.y - c1.y);
    const u = b - c0.y;
    const a = m * m + 1;
    const q = m * u - c0.x;
    const c = u * u + c0.x * c0.x - r0 * r0;
    const disc = q * q - a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const t1 = (-q + root) / a;
    const t2 = (-q - root) / a;
    return [{ x: t1, y: m * t1 + b }, { x: t2, y: m * t2 + b }];
  }

  /** GeoSDoub.Intersect(DoubCircle,DoubCircle), with its 1-pixel branches. */
  function intersectCircles(c0, r0, c1, r1) {
    if (Math.abs(c0.x - c1.x) > 1) return intersectCirclesX(c0, r0, c1, r1);
    if (Math.abs(c0.y - c1.y) > 1) return intersectCirclesY(c0, r0, c1, r1);
    const p = { x: c0.x, y: c0.y };
    return [p, { x: p.x, y: p.y }];
  }

  /** GetPerp(A,E,B): through E with direction (A.y-B.y, B.x-A.x). */
  function perpPoint(a, e, b) {
    return { x: e.x + (a.y - b.y), y: e.y + (b.x - a.x) };
  }

  /**
   * The whole construction at a position, in board units.
   * reason is "crossings", "no-crossings" (r too small), or "too-close"
   * (AB < 1, where the applet returns before building E or the line).
   */
  function compute(state) {
    const A = state.A, B = state.B, R = state.R;
    const r = dist(A, R);
    const d = dist(A, B);
    const g = {
      A, B, R, radius: r, distance: d,
      circleA: { c: A, r }, circleB: { c: B, r },
      E: null, C: null, D: null, perpLine: null, reason: null,
    };
    // Java's dcmpg makes a NaN distance count as >= 1; our handles are finite.
    if (!(d >= 1)) {
      g.reason = "too-close";
      return g;
    }
    g.E = midpoint(A, B);
    g.perpLine = { a: g.E, b: perpPoint(A, g.E, B) };
    const pair = intersectCircles(A, r, B, r);
    if (!pair || !pair[0]) {
      g.reason = "no-crossings";
      return g;
    }
    // The applet orders the pair by y: C is the upper point, D the lower one.
    if (pair[0].y < pair[1].y) {
      g.C = pair[0];
      g.D = pair[1];
    } else {
      g.C = pair[1];
      g.D = pair[0];
    }
    g.reason = "crossings";
    return g;
  }

  /** Perpendicular distance from p to the (infinite) line through a and b. */
  function distanceToLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (!len) return Infinity;
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  }

  return {
    WIDTH, HEIGHT, LIMIT, HANDLES, OPTIONS,
    initial, start, legalMoves, move, result, compute,
    dist, midpoint, perpPoint, intersectCircles,
    intersectCirclesX, intersectCirclesY, distanceToLine, clampPoint, finite,
  };
})();
