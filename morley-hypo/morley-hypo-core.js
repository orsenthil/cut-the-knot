"use strict";

/*
 * Morley Hypo: Frank Morley's "penosculants" of a hypocycloid, from Alexander
 * Bogomolny's applet MorleyHypo.
 *
 * A hypocycloid with n + 1 cusps is the curve (n - 1)x = n t - 1/t^n, where
 * x and t are complex numbers and |t| = 1; Morley calls such a t a "turn".
 * Choose a few turns t1..tk (the dots on the small circle). The applet then
 * draws, for every way of keeping some of them, the curve
 *
 *     (n - 1)x = (sum of the kept turns) + (n - j)t - 1/((product of the kept turns) t^(n-j))
 *
 * where j is how many are kept. Keeping none gives the original curve; each
 * kept turn lowers the number of cusps by one, and a curve with two cusps is
 * a straight line segment. The key idea the code relies on is that all these
 * curves are one formula with a different sum S, product P and exponent m:
 *     z(t) = S + m t - 1/(P t^m).
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, MorleyHypoCore, so the page loads it with a plain
 * <script> and porting/check-morley-hypo.mjs loads it in Node. The position is
 * plain data. The geometry follows the applet's own bytecode (Hypocycloid
 * Draw/DoDraw/Compute and MorleyHypoCanvas.DrawR). The one change is that the
 * applet starts each new glider at a random place; here every glider has a
 * fixed, evenly spread starting place, so a saved picture can be reproduced.
 */
const MorleyHypoCore = (() => {
  const TAU = 2 * Math.PI;
  const VIEW = { width: 400, height: 250 };       // the applet's "400 x 250 seems optimal"
  const SCALE = 50;                                // round(min(width, height) / 5), in init()
  const CENTRE = { x: VIEW.width / 2, y: VIEW.height / 2 };
  // R = 40, A = 10 in init(): the circle sits A + R from the left and bottom edges.
  const CONTROL = { x: 50, y: VIEW.height - 50, r: 40 };
  const SAMPLES = 64;                              // Hypocycloid.m_NPoints
  const CUSP_CHOICES = [4, 5, 6, 7, 8, 9];         // the panel's Cusps radio buttons
  const TURN_CHOICES = [1, 2, 3, 4, 5];            // the panel's Turns radio buttons
  // MorleyHypoCanvas.m_Colors, indexed by how many turns the curve keeps.
  const COLOUR_NAMES = ["gray", "magenta", "red", "blue", "dark gray", "olive", "pink"];

  /* ------------------------------------------------------- complex numbers */

  const C = (x, y) => ({ x, y });
  const sum = (a, b) => C(a.x + b.x, a.y + b.y);
  const diff = (a, b) => C(a.x - b.x, a.y - b.y);
  const prod = (a, b) => C(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  const times = (a, k) => C(a.x * k, a.y * k);
  const unit = (angle) => C(Math.cos(angle), Math.sin(angle));
  const abs = (a) => Math.hypot(a.x, a.y);
  /** DoubComplex.Div, including its Infinity answer for a tiny denominator. */
  const div = (a, b) => {
    const d = b.x * b.x + b.y * b.y;
    if (d < 0.001) return C(Infinity, Infinity);
    return C((a.x * b.x + a.y * b.y) / d, (a.y * b.x - a.x * b.y) / d);
  };
  /** DoubComplex.Pow: Pow(0) = 1, otherwise repeated multiplication. */
  const pow = (a, n) => {
    if (n === 0) return C(1, 0);
    let z = a;
    for (let i = 0; i < n - 1; i++) z = prod(z, a);
    return z;
  };
  const sumAll = (list) => list.reduce(sum, C(0, 0));
  const prodAll = (list) => list.reduce(prod, C(1, 0));

  /* --------------------------------------------------------------- options */

  /** The most turns the panel allows for a number of cusps (Able + SetMin). */
  function maxTurns(cusps) {
    return Math.min(TURN_CHOICES.length, cusps - 2);
  }

  /** Where glider i starts: evenly spread round the small circle. */
  function defaultAngle(i) {
    return -Math.PI / 7 + (TAU * i) / TURN_CHOICES.length;
  }

  /* ------------------------------------------------------------- the curves */

  /**
   * One point of a curve of the family, before scaling. `order` is n, `turns`
   * are the kept turns, `u` is the free turn: Hypocycloid.Compute.
   * (n - 1)x = S + (n - j)u - 1/(P u^(n - j)).
   */
  function curvePoint(order, turns, u) {
    const m = order - turns.length;
    const withTurns = sum(sumAll(turns), times(u, m));
    const back = div(C(1, 0), prod(pow(u, m), prodAll(turns)));
    return times(diff(withTurns, back), 1 / (order - 1));
  }

  /** The turn u_k = exp(2 pi i k / SAMPLES): DoubComplex.Primary. */
  const primary = (count, k) => unit((TAU * k) / count);

  /** A curve of the family sampled at 65 points, in board units. */
  function curvePath(order, turns) {
    const out = [];
    for (let k = 0; k <= SAMPLES; k++) {
      const z = times(curvePoint(order, turns, primary(SAMPLES, k)), SCALE);
      out.push(C(CENTRE.x + z.x, CENTRE.y + z.y));
    }
    return out;
  }

  /**
   * MorleyHypoCanvas.DrawR: the curve for these turns, then the curve for every
   * way of dropping one turn, and so on down to none. A set already drawn is
   * not drawn again. Returns lists of turn indices, in the applet's order.
   */
  function subsets(count) {
    const drawn = [];
    const seen = new Set();
    const walk = (list) => {
      const key = list.join(",");
      if (seen.has(key)) return;
      seen.add(key);
      drawn.push(list);
      for (let drop = 0; drop < list.length; drop++) {
        walk(list.filter((_, i) => i !== drop));
      }
    };
    walk(Array.from({ length: count }, (_, i) => i));
    return drawn;
  }

  /* ------------------------------------------------------------- positions */

  function start(options) {
    const s = {
      cusps: 4,
      count: 1,
      angles: TURN_CHOICES.map(defaultAngle),
      explored: false,
    };
    return options && options.explored ? { ...s, explored: true } : s;
  }

  /** Every button and every glider the page offers. */
  function legalMoves(state) {
    const moves = [{ type: "reset" }];
    for (const value of CUSP_CHOICES) moves.push({ type: "cusps", value });
    for (let value = 1; value <= maxTurns(state.cusps); value++) moves.push({ type: "turns", value });
    for (let index = 0; index < state.count; index++) {
      moves.push({ type: "turn", index, angle: state.angles[index] });
    }
    return moves;
  }

  /** Apply a move; return null for anything the applet would not accept. */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    if (m.type === "reset") return start({});
    if (m.type === "cusps") {
      if (!CUSP_CHOICES.includes(m.value)) return null;
      // SetMin: fewer cusps leave room for fewer turns; too many turns are cut back.
      const count = Math.min(state.count, maxTurns(m.value));
      return { ...state, cusps: m.value, count, explored: true };
    }
    if (m.type === "turns") {
      if (!Number.isInteger(m.value) || m.value < 1 || m.value > maxTurns(state.cusps)) return null;
      // SetNumTurns adds or removes gliders at the end; a new glider is a new dot.
      const angles = state.angles.map((a, i) => (i >= state.count && i < m.value ? defaultAngle(i) : a));
      return { ...state, count: m.value, angles, explored: true };
    }
    if (m.type === "turn") {
      if (!Number.isInteger(m.index) || m.index < 0 || m.index >= state.count || !Number.isFinite(m.angle)) return null;
      const angles = state.angles.map((a, i) => (i === m.index ? m.angle : a));
      return { ...state, angles, explored: true };
    }
    return null;
  }

  /** A demonstration: exploring it finishes it, with neither a win nor a loss. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  const turnsOf = (state) => state.angles.slice(0, state.count).map(unit);

  /** What the picture shows, in a sentence. */
  function describe(state) {
    const k = state.count;
    const total = 2 ** k;
    const last = state.cusps - k;
    const smallest = last === 2 ? "a straight line segment" : `a curve with ${last} cusps`;
    return `${state.cusps}-cusped hypocycloid, ${k} turn${k === 1 ? "" : "s"}: ${total} curve${total === 1 ? "" : "s"} drawn, ` +
      `from the original down to ${smallest}.`;
  }

  /** Everything the page needs to draw, in board (viewBox) units. */
  function geometry(state) {
    const turns = turnsOf(state);
    const order = state.cusps - 1;
    return {
      curves: subsets(state.count).map((subset) => ({
        size: subset.length,
        subset,
        cusps: state.cusps - subset.length,
        colour: COLOUR_NAMES[subset.length],
        path: curvePath(order, subset.map((i) => turns[i])),
      })),
      control: CONTROL,
      handles: turns.map(handlePoint),
    };
  }

  function handlePoint(t) {
    return C(CONTROL.x + CONTROL.r * t.x, CONTROL.y + CONTROL.r * t.y);
  }

  function angleFrom(p) {
    return Math.atan2(p.y - CONTROL.y, p.x - CONTROL.x);
  }

  /** CTKMoveableDoub.RestrictToCircle: a dot stays on the small circle. */
  function clampHandle(p) {
    const dx = p.x - CONTROL.x, dy = p.y - CONTROL.y;
    const d = Math.hypot(dx, dy) || 1;
    return C(CONTROL.x + (CONTROL.r * dx) / d, CONTROL.y + (CONTROL.r * dy) / d);
  }

  /* --------------------------------- Morley's claims, as plain functions */

  /**
   * The turns u where a curve (order n, kept turns) has a cusp: its speed
   * m(1 + 1/(P u^(m+1))) is zero when P u^(m+1) = -1. That is m + 1 turns.
   */
  function cuspTurns(order, turns) {
    const m = order - turns.length;
    const P = prodAll(turns);
    // u^(m+1) = -1/P, so arg u = (pi - arg P + 2 pi j)/(m + 1) and |u| = 1.
    const base = Math.PI - Math.atan2(P.y, P.x);
    return Array.from({ length: m + 1 }, (_, j) => unit((base + TAU * j) / (m + 1)));
  }

  return {
    TAU, VIEW, SCALE, CENTRE, CONTROL, SAMPLES, CUSP_CHOICES, TURN_CHOICES, COLOUR_NAMES,
    C, sum, diff, prod, div, times, pow, unit, abs, primary, sumAll, prodAll,
    maxTurns, defaultAngle, curvePoint, curvePath, subsets, cuspTurns,
    start, legalMoves, move, result, describe, geometry, handlePoint, angleFrom, clampHandle,
  };
})();
