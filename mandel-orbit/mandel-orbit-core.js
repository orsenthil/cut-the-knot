"use strict";

/*
 * The Mandelbrot Set Explorer, from Alexander Bogomolny's applet MandelClass.
 *
 * The picture shows, for every complex number c in the window, whether the
 * sequence z0 = c, z(n+1) = z(n)^2 + c stays small. The applet counts the
 * steps until |z|^2 passes 4.1 (at most 960); points that never get there are
 * painted in the first palette colour, the rest by that count modulo 20.
 * Clicking a point fixes c; "Iterate" then follows the orbit z0 = c, z1, z2,
 * ... one step every 100 ms, joining each new point to the last by a segment.
 *
 * The one idea the code relies on: every pixel is the same function of c, so
 * the picture can be made by one loop, and since the set is symmetric about
 * the real axis the applet computes only the upper half of the rows (0 to
 * N/2+1) and copies row r to row N-r.
 *
 * This file is the logic and nothing else (no document, no window). It
 * defines one global, MandelOrbitCore. The position is plain data and every
 * function returns a new one.
 */
const MandelOrbitCore = (() => {
  const SIZE = 256;                  // WIDTH and HEIGHT default
  const VPORT = { x: -2.2, y: -1.5, width: 3.0, height: 3.0 };
  const MAX_ITER = 960;
  const ESCAPE = 4.1;                // compared with |z|^2
  const NCOLORS = 20;
  const BCOLOR = 0x2b3a67;           // palette[0]: the colour of the set itself
  const FCOLOR = 0xffd166;           // palette[19] is nearly this
  const STEP_MS = 100;               // the applet's sleep between orbit steps

  /** Java's (int) cast of a double: truncate, NaN is 0, saturate. */
  function d2i(v) {
    if (v !== v) return 0;
    if (v >= 2147483647) return 2147483647;
    if (v <= -2147483648) return -2147483648;
    return Math.trunc(v) | 0;
  }

  /** The escape time of z0 = (x, y) for c = (a, b): Iterate(x,y,a,b). */
  function escapeTime(x, y, a, b) {
    let i = 0;
    while (i < MAX_ITER) {
      const x2 = x * x, y2 = y * y;
      if (x2 + y2 > ESCAPE) return i;
      const nx = x2 - y2 + a;
      y = 2 * x * y + b;
      x = nx;
      i++;
    }
    return MAX_ITER;
  }

  /** Palette index of an escape time: the last step counts as inside. */
  function colourIndex(it) {
    return it >= MAX_ITER - 1 ? 0 : it % NCOLORS;
  }

  /** The 20 colours, blended from BCOLOR to FCOLOR in integer steps. */
  function palette() {
    const out = [];
    for (let i = 0; i < NCOLORS; i++) {
      const ch = (shift) => {
        const b = (BCOLOR >> shift) & 255, f = (FCOLOR >> shift) & 255;
        return Math.trunc(((NCOLORS - i) * b + i * f) / NCOLORS);
      };
      out.push([ch(16), ch(8), ch(0)]);
    }
    return out;
  }

  /** The grid of palette indices, row by row, built as Draw() builds it. */
  function renderGrid() {
    const n = SIZE;
    const dx = VPORT.width / n, dy = VPORT.height / n;
    const grid = new Array(n * n).fill(-1);
    let y = VPORT.y;
    for (let row = 0; row <= (n >> 1) + 1; row++) {
      let x = VPORT.x;
      for (let col = 0; col < n; col++) {
        const k = colourIndex(escapeTime(x, y, x, y));
        grid[row * n + col] = k;
        if (row < n - row && n - row < n) grid[(n - row) * n + col] = k;
        x += dx;
      }
      y += dy;
    }
    return grid;
  }

  /** The complex number under pixel (px, py) when clicked (mouseClicked). */
  function clickPoint(px, py) {
    return {
      a: VPORT.x + (px * VPORT.width) / (SIZE - 1),
      b: VPORT.y + (py * VPORT.height) / SIZE,
    };
  }

  /** The point under the mouse (mouseMoved): same formula as a click. */
  const hoverPoint = clickPoint;

  function toPixel(a, b) {
    return {
      x: d2i(((a - VPORT.x) * (SIZE - 1)) / VPORT.width),
      y: d2i(((b - VPORT.y) * (SIZE - 1)) / VPORT.height),
    };
  }

  /** Java's Double.toString for the numbers the label can show. */
  function javaDouble(v) {
    if (v === 0) return "0.0";
    const m = Math.abs(v);
    if (m >= 1e-3 && m < 1e7) {
      const s = String(v);
      return s.indexOf(".") < 0 ? s + ".0" : s;
    }
    const [mant, exp] = v.toExponential().split("e");
    return (mant.indexOf(".") < 0 ? mant + ".0" : mant) + "E" + parseInt(exp, 10);
  }

  /** The label's text for one coordinate: four decimals, then cut as the applet cuts. */
  function trimCoord(v) {
    const t = d2i(v * 10000) / 10000;
    const s = javaDouble(t);
    const dot = s.indexOf(".");
    let k = 4;
    while (dot + k > s.length) k--;
    return s.substring(0, dot + k);
  }

  /** "(x,y)" under the mouse. */
  function label(px, py) {
    const p = hoverPoint(px, py);
    return "(" + trimCoord(p.a) + "," + trimCoord(p.b) + ")";
  }

  /** A fresh position: nothing chosen. */
  function start() {
    return { c: null, z: null, prev: null, p1: null, p2: null, steps: 0, running: false };
  }

  /** A click on the picture: choose c; ignored outside the canvas. */
  function click(state, px, py) {
    if (!(px >= 0 && px < SIZE && py >= 0 && py < SIZE)) return null;
    const c = clickPoint(px, py);
    return {
      c, z: { a: c.a, b: c.b }, prev: { a: c.a, b: c.b },
      p1: { x: px, y: py }, p2: { x: px, y: py },
      steps: 0, running: state ? state.running : false,
    };
  }

  /** One orbit step: OneIterate(a1, b1, a, b). */
  function step(state) {
    if (!state.c) return null;
    const x = state.z.a, y = state.z.b;
    const a1 = x * x - y * y + state.c.a;
    const b1 = 2 * x * y + state.c.b;
    const p1 = toPixel(a1, b1);
    return {
      c: state.c, z: { a: a1, b: b1 }, prev: { a: x, b: y },
      p1, p2: { x: state.p1.x, y: state.p1.y },
      steps: state.steps + 1, running: state.running,
    };
  }

  function setRunning(state, on) {
    if (on && !state.c) return state;
    return Object.assign({}, state, { running: !!on });
  }

  /** Clear: the applet redraws the picture, which removes the orbit lines. */
  function clear(state) {
    return Object.assign({}, state, { p2: state.p1 ? { x: state.p1.x, y: state.p1.y } : null });
  }

  /** A demo has no end: it is finished once the player has followed an orbit. */
  function result(state) {
    return state.steps >= 1 ? "done" : null;
  }

  return {
    SIZE, VPORT, MAX_ITER, ESCAPE, NCOLORS, STEP_MS,
    escapeTime, colourIndex, palette, renderGrid, clickPoint, hoverPoint,
    toPixel, trimCoord, label, start, click, step, setRunning, clear, result,
  };
})();
if (typeof window !== "undefined") window.MandelOrbitCore = MandelOrbitCore;
