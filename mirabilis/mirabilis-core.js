"use strict";

/*
 * Mirabilis (Spira Mirabilis), from Alexander Bogomolny's applet Mirabilis.
 *
 * The applet draws a logarithmic spiral r = C*a^phi with a = 1.1. Two handles
 * can be dragged: the shared centre O and a point P on the visible spiral.
 * LogSpiral.UpdateConstants reads P by setting phi0 = atan2-style direction
 * of O->P (in [0, 2*pi)) and then C = |OP| / a^(8*pi + phi0): four turns along
 * the same spiral. So moving P can only slide the curve along itself, i.e.
 * rotate it. A second spiral has its own point Q but the *same* centre, so
 * the two curves are rotations of one another and keep overlapping.
 *
 * DrawOneTurn walks half a turn at a time (pi radians), with the number of
 * steps multiplied by T = 1.16 each time; it skips segments whose far end is
 * within 2 px of O and stops once the radius reaches the canvas diagonal.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, MirabilisCore, so the page loads it with a
 * plain <script> and porting/check-mirabilis.mjs loads it in Node. State and
 * the returned drawings are plain data (numbers, arrays, plain objects).
 */
const MirabilisCore = (() => {
  const A = 1.1;                       // LogSpiral.a
  const T = 1.16;                      // LogSpiral.T: step-count growth
  const C0 = 2.0;                      // LogSpiral.C in the constructor
  const BASE_PHI = 2 * Math.PI;        // LogSpiral.phi0 in the constructor
  const POINT_PHI = 8 * Math.PI;       // 25.132741228718345d in the bytecode
  const WIDTH = 400;                   // the applet's WIDTH parameter
  const HEIGHT = 400;                  // the applet's HEIGHT parameter
  const INWARD_CUTOFF2 = 4.0;          // drawLine only when r^2 > 4
  const MAX_TURNS = 2048;              // guard for the r = 1 applet hang
  const MAX_SEGMENTS = 100000;         // guard for a dragged-in point

  const HANDLES = ["center", "point", "second"];

  function initialPoint(center) {
    return { x: center.x + C0 * Math.pow(A, POINT_PHI), y: center.y };
  }

  /** A fresh position, using the constructor's constants. */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) ? o.width : WIDTH;
    const height = Number.isFinite(o.height) ? o.height : HEIGHT;
    const center = o.center ? { x: o.center.x, y: o.center.y } : { x: width / 2, y: height / 2 };
    return {
      width, height, center,
      point: o.point ? { x: o.point.x, y: o.point.y } : initialPoint(center),
      second: o.second ? { x: o.second.x, y: o.second.y } : initialPoint(center),
      showSecond: Boolean(o.showSecond),
    };
  }

  function reset(state) { return start({ width: state.width, height: state.height }); }

  const radius = (p, center) => Math.hypot(p.x - center.x, p.y - center.y);

  /** MirabilisCanvas.PointIsEligible: strict, so the border itself is refused. */
  function inside(p, width, height) {
    return p.x > 0 && p.y > 0 && p.x < width && p.y < height;
  }

  /** LogSpiral.UpdateConstants, for whichever of the two control points. */
  function constantsFor(center, p, width, height) {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const r = Math.sqrt(dx * dx + dy * dy);
    if (r === 0) return null;          // the bytecode returns without changing anything
    let phi0 = Math.acos(dx / r);
    if (dy < 0) phi0 = BASE_PHI - phi0;
    const C = r / Math.pow(A, POINT_PHI + phi0);
    const N = Math.abs(4.0 * Math.log(r));
    return {
      a: A, phi0, C, N, radius: r,
      maxR: Math.sqrt(width * width + height * height),
      stuck: N === 0 || !Number.isFinite(N) || !Number.isFinite(C),
    };
  }

  function constants(state, which) {
    const p = which === "second" ? state.second : state.point;
    return constantsFor(state.center, p, state.width, state.height);
  }

  /** LogSpiral.DrawOneTurn: half a turn, n+1 samples, no segment near O. */
  function drawOneTurn(center, k, n, turn) {
    const step = Math.PI / n;
    const offset = Math.PI * turn;
    const startPhi = k.phi0 + offset;
    let x0 = center.x + k.C * Math.pow(k.a, startPhi) * Math.cos(startPhi);
    let y0 = center.y + k.C * Math.pow(k.a, startPhi) * Math.sin(startPhi);
    const segments = [];
    for (let i = 0; i <= n; i++) {
      const phi = k.phi0 + i * step + offset;
      const x = center.x + k.C * Math.pow(k.a, phi) * Math.cos(phi);
      const y = center.y + k.C * Math.pow(k.a, phi) * Math.sin(phi);
      const d2 = (x - center.x) * (x - center.x) + (y - center.y) * (y - center.y);
      if (d2 > INWARD_CUTOFF2) {
        segments.push([Math.round(x0), Math.round(y0), Math.round(x), Math.round(y)]);
      }
      x0 = x;
      y0 = y;
    }
    return { segments, endR: Math.hypot(x0 - center.x, y0 - center.y) };
  }

  /** LogSpiral.Draw: repeat half-turns until the radius reaches the diagonal. */
  function trace(k, center) {
    if (!k || k.stuck || k.C === 0) {
      return { segments: [], turns: 0, counts: [], endR: 0, degenerate: true };
    }
    let n = Math.trunc(k.N);
    let grow = k.N;
    let turn = 0;
    const segments = [], counts = [];
    for (;;) {
      if (!Number.isFinite(n) || n > MAX_SEGMENTS) {
        return { segments, turns: turn, counts, endR: NaN, degenerate: true };
      }
      const one = drawOneTurn(center, k, n, turn);
      for (let i = 0; i < one.segments.length; i++) segments.push(one.segments[i]);
      counts.push(n);
      if (one.endR >= k.maxR) {
        return { segments, turns: turn + 1, counts, endR: one.endR, degenerate: false };
      }
      turn++;
      grow *= T;
      n = Math.round(grow);
      if (turn >= MAX_TURNS || segments.length >= MAX_SEGMENTS) {
        return { segments, turns: turn, counts, endR: one.endR, degenerate: true };
      }
    }
  }

  /** The drawn polyline of one spiral: plain [x1,y1,x2,y2] segments. */
  function segments(state, which) {
    return trace(constants(state, which), state.center).segments;
  }

  /** Same curve, different phase: r2(phi + gap) = r1(phi). */
  function rotationGap(state) {
    const one = constants(state, "point"), two = constants(state, "second");
    if (!one || !two || one.stuck || two.stuck) return null;
    return Math.log(one.C / two.C) / Math.log(one.a);
  }

  /** Point of the ideal spiral at angle phi (not just the drawn samples). */
  function pointAt(state, which, phi) {
    const k = constants(state, which);
    if (!k) return null;
    const r = k.C * Math.pow(k.a, phi);
    return { x: state.center.x + r * Math.cos(phi), y: state.center.y + r * Math.sin(phi), r };
  }

  /** The mouse drag in MirabilisCanvas: off-canvas releases are ignored. */
  function withPoint(state, name, p) {
    if (HANDLES.indexOf(name) < 0 || !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    if (!inside(p, state.width, state.height)) return state;
    const next = { x: p.x, y: p.y };
    if (name === "center") return { ...state, center: next };
    if (name === "second") return { ...state, second: next };
    return { ...state, point: next };
  }

  /** The two controls described on the live page: radius and phase of Q. */
  function withPolar(state, which, r, angle) {
    if (which !== "second" && which !== "point") return state;
    if (!Number.isFinite(r) || !Number.isFinite(angle)) return state;
    const p = { x: state.center.x + r * Math.cos(angle), y: state.center.y + r * Math.sin(angle) };
    return withPoint(state, which, p);
  }

  function withShowSecond(state, show) {
    const flag = Boolean(show);
    return flag === state.showSecond ? state : { ...state, showSecond: flag };
  }

  /** A demonstration: there is nothing to win and nothing to lose. */
  function result(state) { return null; }

  return {
    A, T, C0, BASE_PHI, POINT_PHI, WIDTH, HEIGHT, INWARD_CUTOFF2, HANDLES,
    start, reset, inside, radius, constantsFor, constants, trace, segments,
    drawOneTurn, rotationGap, pointAt, withPoint, withPolar, withShowSecond, result,
  };
})();
