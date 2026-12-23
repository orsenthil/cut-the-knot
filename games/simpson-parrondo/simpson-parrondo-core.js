"use strict";

/*
 * Simpson Parrondo, from Bogomolny's applet SimpsonParrondo.
 *
 * The applet draws ONE curve in the unit square and lets you drag two points A
 * and B on it, tick a diagonal or a tangent, and click to drop a perpendicular
 * from the click onto line AB. The curve is
 *
 *     x = (1 - y)^P / ( y^P + (1 - y)^P )
 *
 * with P = Pow (P starts at 2). This is exactly the fairness boundary of game B
 * of Parrondo's paradox with modulus M = P + 1: if the capital is a multiple of
 * M you toss coin 1 (win chance p1 = x), otherwise coin 2 (win chance p2 = y),
 * and the game is fair when
 *
 *     p1 * p2^(M-1) = (1 - p1) * (1 - p2)^(M-1).
 *
 * Solving for p1 gives the formula above. Above the curve the game wins, below
 * it loses. The counter labelled "Modulus" is a CTKNumberCanvas: it starts at
 * 3 while Pow starts at 2, and on every change it sends its new value as the
 * event id, which ProcessNumberChange copies straight into Pow. So the first
 * picture is the modulus-3 curve, but after one click the exponent equals the
 * counter (the curve for modulus counter + 1). That off-by-one is a quirk of
 * the applet and is kept here.
 *
 * The position is plain data (unit-square coordinates, y up), so it can be
 * saved and handed to a tutor. This file is the logic only: no document, no
 * window, no storage. It defines one global, SimpsonParrondoCore.
 *
 * Pixel geometry copies the bytecode literally: init() uses MarginX = 50,
 * MarginY = 19 and a 400x300 canvas, so m_Rect = (50, 19, 300, 262), and
 * FixX(t) = round(rect.x + t*width), FixY(t) = round(rect.y + rect.height -
 * t*height). DrawRatio works in those pixel coordinates, which is why the two
 * numbers it prints depend on the canvas shape; keeping the applet's rectangle
 * keeps the numbers the applet's.
 */
const SimpsonParrondoCore = (() => {
  const VIEW = { width: 400, height: 300 };
  const RECT = { x: 50, y: 19, width: 300, height: 262 };
  const RANGE = { min: 3, max: 20 }; // CTKNumberCanvas.SetRange(3, 20)
  const MOD0 = 3;                   // new CTKNumberCanvas(3)
  const POW0 = 2;                   // SimpsonParrondoCanvas.Pow = 2
  const SAMPLES = 50;               // DrawGraph draws 50 segments
  const START = { A: { x: 0.5, y: 0.5 }, B: { x: 0.74, y: 0.1 } };
  const EPS = 1e-12;

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const copy = (p) => ({ x: p.x, y: p.y });
  const clampPoint = (p) => ({ x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1) });
  const sign = (v, eps = EPS) => (v > eps ? 1 : v < -eps ? -1 : 0);

  /* ------------------------------- the applet's pixel frame, literally ---- */

  const fixX = (t) => Math.round(RECT.x + t * RECT.width);
  const fixY = (t) => Math.round(RECT.y + RECT.height - t * RECT.height);
  const reverseFixX = (x) => (x - RECT.x) / RECT.width;
  const reverseFixY = (y) => (RECT.y + RECT.height - y) / RECT.height;

  /** Data (unit square, y up) to the applet's pixel coordinates (y down). */
  const toPixel = (p) => ({ x: fixX(p.x), y: fixY(p.y) });
  /** The reverse, used when a pointer moves a handle. */
  const toData = (q) => ({ x: reverseFixX(q.x), y: reverseFixY(q.y) });

  /* -------------------------------------------------------- the curve ---- */

  /** DrawGraph's x as a function of y, in data coordinates. */
  function curveX(y, p) {
    const upper = Math.pow(1 - y, p);
    const lower = Math.pow(y, p);
    return upper / (upper + lower);
  }

  /**
   * The curve polyline in data coordinates: the applet's first vertex is the
   * corner (0, 1) (= FixX(0), FixY(0) in pixels), then y runs 0.98, 0.96, ... 0.
   */
  function graphPoints(p) {
    const pts = [{ x: curveX(1, p), y: 1 }];
    for (let i = 1; i <= SAMPLES; i++) {
      const y = 1 - i / SAMPLES;
      pts.push({ x: curveX(y, p), y });
    }
    return pts;
  }

  /** DrawDiagonal: (0, 1) to (1, 0), the line x + y = 1. */
  const diagonal = () => [{ x: 0, y: 1 }, { x: 1, y: 0 }];

  /** DrawTangent: the tangent at (1/2, 1/2), from (0, c) to (1, 1 - c). */
  function tangent(p) {
    const c = (1 + p) / (2 * p);
    return [{ x: 0, y: c }, { x: 1, y: 1 - c }];
  }

  /* ------------------------------------------------------------- state ---- */

  function start(options = {}) {
    return {
      modulus: options.modulus === undefined ? MOD0 : options.modulus,
      pow: options.pow === undefined ? POW0 : options.pow,
      diagonal: !!options.diagonal,
      tangent: !!options.tangent,
      A: options.A ? clampPoint(options.A) : copy(START.A),
      B: options.B ? clampPoint(options.B) : copy(START.B),
      probe: options.probe ? clampPoint(options.probe) : null,
      measured: false,
    };
  }

  /** The wrap in CTKNumberCanvas.UpdateFast (Range(3, 20), increment 1). */
  function wrapCounter(value) {
    if (value > RANGE.max) return RANGE.min + value - RANGE.max - 1;
    if (value < RANGE.min) return RANGE.max + value - RANGE.min + 1;
    return value;
  }

  /**
   * One press of the counter's up (direction >= 0) or down half. The counter
   * notifies its listener with the new value as Event.id, and
   * ProcessNumberChange copies that id into the canvas' Pow.
   */
  function stepCounter(state, direction) {
    const next = wrapCounter(state.modulus + (direction >= 0 ? 1 : -1));
    return Object.assign({}, state, { modulus: next, pow: next });
  }

  /** Setting the counter directly: the accessible stand-in for the dial. */
  function setModulus(state, value) {
    const next = wrapCounter(Math.round(value));
    return Object.assign({}, state, { modulus: next, pow: next });
  }

  /** Move A, B or the probe, kept inside the unit square (a port choice). */
  function withPoint(state, name, point) {
    if (!["A", "B", "probe"].includes(name)) return state;
    return Object.assign({}, state, { [name]: clampPoint(point) });
  }

  /** The two checkboxes, as in itemStateChanged. */
  function withOption(state, name, on) {
    if (name !== "diagonal" && name !== "tangent") return state;
    return Object.assign({}, state, { [name]: !!on });
  }

  /** A click on the plot: DrawRatio runs once for this MovingPoint. */
  function measure(state, point) {
    const probe = point ? clampPoint(point) : state.probe;
    if (!probe) return state;
    return Object.assign({}, state, { probe, measured: true });
  }

  /* ------------------------------------------- DrawRatio, transcribed ---- */

  /**
   * GeoSDoub.Intersect(p1, p2, p3, p4), literally: the two lines through the
   * pairs, with the applet's own guard |denominator| < 1 returning "no point".
   */
  function intersect(p1, p2, p3, p4) {
    const l4 = p1.y - p2.y;
    const l6 = p2.x - p1.x;
    const l8 = p1.x * p2.y - p1.y * p2.x;
    const l10 = p3.y - p4.y;
    const l12 = p4.x - p3.x;
    const l14 = p3.x * p4.y - p3.y * p4.x;
    const l16 = l6 * l14 - l12 * l8;
    const l18 = l8 * l10 - l14 * l4;
    const l20 = l4 * l12 - l10 * l6;
    if (Math.abs(l20) < 1) return null;
    return { x: l16 / l20, y: l18 / l20 };
  }

  /** GeoSDoub.FindAltitude(m, a, b): the foot of the perpendicular from m. */
  function findAltitude(m, a, b) {
    const perp = { x: m.x + (b.y - a.y), y: m.y - (b.x - a.x) };
    return intersect(m, perp, a, b);
  }

  /**
   * DrawRatio: the foot of the perpendicular from the probe to line AB, and
   * the two numbers it prints, alpha and beta with foot = alpha*A + beta*B.
   * Everything is computed in pixel coordinates, exactly as the applet does.
   */
  function ratio(state) {
    if (!state.measured || !state.probe) return null;
    const a = toPixel(state.A);
    const b = toPixel(state.B);
    const m = toPixel(state.probe);
    const foot = findAltitude(m, a, b);
    if (!foot) return null;
    const cross = a.x * b.y - a.y * b.x;
    if (Math.abs(cross) < 0.01) return null; // the applet's 0.01 guard
    return {
      foot,
      footData: toData(foot),
      alpha: (foot.x * b.y - foot.y * b.x) / cross,
      beta: (a.x * foot.y - a.y * foot.x) / cross,
      cross,
    };
  }

  /** NumberFormat with two minimum and two maximum fraction digits. */
  const format2 = (v) => Number(v).toFixed(2);

  /* ------------------------------------------------------------- meaning ---- */

  /** Sign of game B's drift for (p1, p2) and modulus M: +1 wins, -1 loses. */
  function driftSign(p1, p2, modulus) {
    const k = modulus - 1;
    return sign(p1 * Math.pow(p2, k) - (1 - p1) * Math.pow(1 - p2, k));
  }

  /** Which side of the P curve a point is on: +1 above, 0 on it, -1 below. */
  function sideOfCurve(point, p) {
    return sign(point.x * Math.pow(point.y, p) -
      (1 - point.x) * Math.pow(1 - point.y, p));
  }

  /** Nothing to win: the first measurement counts as having explored it. */
  const result = (state) => (state.measured ? "done" : null);

  return {
    VIEW, RECT, RANGE, MOD0, POW0, SAMPLES, START,
    clamp, fixX, fixY, reverseFixX, reverseFixY, toPixel, toData,
    curveX, graphPoints, diagonal, tangent,
    start, wrapCounter, stepCounter, setModulus, withPoint, withOption, measure,
    intersect, findAltitude, ratio, format2, driftSign, sideOfCurve, result,
  };
})();
