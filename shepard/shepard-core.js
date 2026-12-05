"use strict";

/*
 * Shepard's Parallelogram Illusion, from Alexander Bogomolny's applet Shepard.
 *
 * The applet draws two parallelograms from the same two side lengths. In ABCD
 * the long side starts straight up and is turned by beta, the short side
 * starts straight right and is turned by alpha; in EFGH the two turns are
 * reversed. The included angle comes out the same, so the shapes are
 * congruent, and a single rotation of 90 - alpha - beta degrees about the
 * intersection O of the perpendicular bisectors of AE and DH carries one onto
 * the other. The construction below follows ComputePoints() and the
 * GeoSDoub.Rotate/Intersect helpers in the class files, instruction by
 * instruction, including the applet's rule that an intersection with a
 * determinant smaller than one is returned as NaN.
 *
 * No DOM here: this file defines one global, ShepardCore, and the position is
 * plain data (points in board units and the five slider values), so the page
 * and the logic test use exactly the same geometry.
 */

const ShepardCore = (() => {
  // ShepardPanel's five scrollbars, with their visible values and limits.
  const LIMITS = {
    alpha: { min: 0, max: 40, step: 1 },   // AngleAlpha scrollbar, degrees
    beta: { min: 0, max: 40, step: 1 },    // AngleBetta scrollbar, degrees
    width: { min: 40, max: 100, step: 1 }, // Width scrollbar, divided by 100
    length: { min: 30, max: 100, step: 1 },// Length scrollbar, divided by 100
    legs: { min: 0, max: 70, step: 1 },    // LegLength scrollbar, raw units
  };

  // The panel's initial values are 3, 20, 50, 75, 0. The explanatory embed on
  // the cut-the-knot page passes show=1, so the hint starts switched on.
  const DEFAULTS = {
    alpha: 3, beta: 20, width: 50, length: 75, legs: 0,
    hint: true, paint: false,
  };

  const VIEW = { width: 600, height: 480 };

  const P = (x, y) => ({ x: x, y: y });
  const add = (a, b) => P(a.x + b.x, a.y + b.y);
  const sub = (a, b) => P(a.x - b.x, a.y - b.y);
  const mul = (a, k) => P(a.x * k, a.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** GeoSDoub.Rotate(p, q, angle, sign) from the class file. */
  function rotate(p, q, angle, sign) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const dx = q.x - p.x, dy = q.y - p.y;
    return P(p.x + c * dx - sign * s * dy, p.y + sign * s * dx + c * dy);
  }

  /** GeoSDoub.Intersect(a, b, c, d): lines through two pairs of points. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return P(NaN, NaN);
    return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
  }

  function scroll(value, limit) {
    const v = Number(value);
    if (!Number.isFinite(v)) return limit.min;
    return clamp(Math.round(v), limit.min, limit.max);
  }

  /** The opening picture: ComputePoints()'s own positions for A and E. */
  function start(options) {
    const o = Object.assign({}, DEFAULTS, options || {});
    const view = Object.assign({}, VIEW, o.view || {});
    const maxL = Math.floor((view.height * 3) / 5);
    const maxW = Math.floor(view.width / 3);
    return {
      alpha: scroll(o.alpha, LIMITS.alpha),
      beta: scroll(o.beta, LIMITS.beta),
      width: scroll(o.width, LIMITS.width),
      length: scroll(o.length, LIMITS.length),
      legs: scroll(o.legs, LIMITS.legs),
      hint: o.hint !== false,
      paint: Boolean(o.paint),
      view: view,
      A: o.A ? P(o.A.x, o.A.y) : P(30, view.height / 2),
      E: o.E ? P(o.E.x, o.E.y) : P(view.width / 2, view.height - maxW),
      explored: false,
    };
  }

  /** A changed option: the scrollbar clamps at its own ends. */
  function withOption(state, name, value) {
    const next = Object.assign({}, state);
    if (name === "hint" || name === "paint") next[name] = Boolean(value);
    else if (LIMITS[name]) next[name] = scroll(value, LIMITS[name]);
    else return state;
    next.explored = true;
    return next;
  }

  /** A dragged A or E, kept inside the board with a small finger-sized margin. */
  function withPoint(state, name, p) {
    if (name !== "A" && name !== "E") return state;
    const next = Object.assign({}, state);
    next[name] = P(clamp(p.x, 18, state.view.width - 18),
      clamp(p.y, 18, state.view.height - 18));
    next.explored = true;
    return next;
  }

  /** The whole picture, straight from ShepardCanvas.ComputePoints(). */
  function compute(state) {
    const view = state.view;
    const maxL = Math.floor((view.height * 3) / 5);
    const maxW = Math.floor(view.width / 3);
    const A = state.A, E = state.E;
    const longSide = maxL * (state.length / 100);
    const shortSide = maxW * (state.width / 100);
    const alpha = (state.alpha * Math.PI) / 180;
    const beta = (state.beta * Math.PI) / 180;

    const up = P(A.x, A.y - longSide);
    const B = rotate(A, up, beta, 1);
    const right = P(A.x + shortSide, A.y);
    const D = rotate(A, right, alpha, 1);
    const C = P(B.x + D.x - A.x, B.y + D.y - A.y);

    const along = P(E.x + longSide, E.y);
    const F = rotate(E, along, alpha, -1);
    const down = P(E.x, E.y + shortSide);
    const H = rotate(E, down, beta, -1);
    const G = P(F.x + H.x - E.x, F.y + H.y - E.y);

    const midAE = P((A.x + E.x) / 2, (A.y + E.y) / 2);
    const midDH = P((D.x + H.x) / 2, (D.y + H.y) / 2);
    const perpAE = P(midAE.x + (A.y - E.y), midAE.y - (A.x - E.x));
    const perpDH = P(midDH.x + (D.y - H.y), midDH.y - (D.x - H.x));
    const O = intersect(midAE, perpAE, midDH, perpDH);

    return {
      A: A, B: B, C: C, D: D, E: E, F: F, G: G, H: H,
      midAE: midAE, midDH: midDH, perpAE: perpAE, perpDH: perpDH, O: O,
      longSide: longSide, shortSide: shortSide,
      maxL: maxL, maxW: maxW,
    };
  }

  /** Angle between two rays, in degrees, as a screen-coordinate turn. */
  function turn(center, from, to) {
    const a = Math.atan2(from.y - center.y, from.x - center.x);
    const b = Math.atan2(to.y - center.y, to.x - center.x);
    return ((b - a) * 180) / Math.PI;
  }

  /** The smaller angle between two rays, for the page's angle equality. */
  function angle(vertex, p, q) {
    const u = sub(p, vertex), v = sub(q, vertex);
    const n = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
    if (!n) return 0;
    return (Math.acos(clamp(dot(u, v) / n, -1, 1)) * 180) / Math.PI;
  }

  /** Plain words for the status line; no maths jargon in the two rule lines. */
  function describe(state) {
    const g = compute(state);
    const theta = 90 - state.alpha - state.beta;
    const verb = state.explored ? "Explored: " : "";
    const shape = `Both shapes have sides ${g.longSide.toFixed(0)} and ${g.shortSide.toFixed(0)} ` +
      `and are exactly the same shape. A turn of ${theta.toFixed(0)}° about O carries ABCD onto EFGH.`;
    const hint = Number.isFinite(g.O.x) ? "O is marked." : "O is out of reach here.";
    const legs = state.legs > 0 ? "Table legs are on." : "Table legs are off.";
    return verb + shape + " " + hint + " " + legs +
      " Drag A or E, or change a control to explore.";
  }

  /** This illustration cannot be won or lost: exploring it finishes a play. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    LIMITS: LIMITS, DEFAULTS: DEFAULTS, VIEW: VIEW,
    start: start, withOption: withOption, withPoint: withPoint,
    compute: compute, rotate: rotate, intersect: intersect,
    turn: turn, angle: angle, describe: describe, result: result,
    P: P, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    dist: dist, clamp: clamp,
  };
})();
