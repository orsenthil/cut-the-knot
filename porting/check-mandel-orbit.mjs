#!/usr/bin/env node
"use strict";

/*
 * Logic test for mandel-orbit/mandel-orbit-core.js.
 *
 *   node porting/check-mandel-orbit.mjs
 *
 * There is no page for this applet, so the claims checked are the applet's own
 * constants (read from its bytecode) and the standard facts the maths section
 * states: every one of the 65,536 pixels is compared with a second, literal
 * transcription of Iterate()/Draw()/OneIterate(); the set lies in |c| <= 2; the
 * main cardioid never escapes; the symmetry about the real axis; orbit facts.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("mandel-orbit/mandel-orbit-core.js", "MandelOrbitCore");
const N = 256;

/* ------------------------------------------------------------ 1. the rules */

equal("constants", [C.SIZE, C.MAX_ITER, C.ESCAPE, C.NCOLORS, C.STEP_MS], [256, 960, 4.1, 20, 100]);
equal("window", C.VPORT, { x: -2.2, y: -1.5, width: 3, height: 3 });
{
  const s = C.start();
  check("a new game is not over", C.result(s) === null);
  check("no orbit before a click", C.step(s) === null && !C.setRunning(s, true).running);
  for (const [x, y] of [[-1, 5], [5, -1], [256, 0], [0, 256], [NaN, 3]])
    check(`click at (${x},${y}) is outside`, C.click(s, x, y) === null);
  const k = C.click(s, 255, 255);
  check("corner click accepted", k !== null && k.steps === 0);
  check("click maps x over 255 and y over 256",
    k.c.a === -2.2 + (255 * 3) / 255 && k.c.b === -1.5 + (255 * 3) / 256);
  const o = C.click(s, 0, 0);
  equal("click at origin", o.c, { a: -2.2, b: -1.5 });
}

/* ------------------------------------- 2. every pixel against the applet */

// Second transcription: the bytecode of Iterate(), Draw() and Escape-free
// colouring, written with separate variables and no helper from the core.
function javaIterate(x0, y0, a, b) {
  let S9 = x0, S11 = y0, i = 0;
  while (true) {
    if (!(i < 960)) return 960;
    const S15 = S9 * S9, S17 = S11 * S11;
    if (S15 + S17 > 4.1) return i;
    const S13 = S15 - S17 + a;
    S11 = 2.0 * S9 * S11 + b;
    S9 = S13;
    i++;
  }
}
function javaDraw() {
  const pix = new Array(N * N).fill(-1);
  const dx = 3.0 / N, dy = 3.0 / N;
  let y = -1.5;
  for (let row = 0; row <= N / 2 + 1; row++) {
    let x = -2.2;
    for (let col = 0; col < N; col++) {
      const it = javaIterate(x, y, x, y);
      const idx = it < 960 - 1 ? it % 20 : 0;
      pix[row * N + col] = idx;
      if (row < N - row && N - row < N) pix[(N - row) * N + col] = idx;
      x += dx;
    }
    y += dy;
  }
  return pix;
}
const grid = C.renderGrid(), ref = javaDraw();
check("grid has 65536 cells, all painted", grid.length === 65536 && grid.every((v) => v >= 0 && v < 20));
{
  let bad = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] !== ref[i]) bad++;
  check("all 65,536 pixels equal the second transcription", bad === 0, bad + " differ");
}
check("known escape times",
  C.escapeTime(1, 0, 1, 0) === 2 && C.escapeTime(0, 0, 0, 0) === 960 && C.escapeTime(3, 0, 3, 0) === 0 && C.escapeTime(2, 0, 2, 0) === 1 &&
  C.escapeTime(2, 2, 2, 2) === 0);

/* ----------------------------------- 3. standard facts the page states */

{
  // The set lies in |c| <= 2: every pixel outside that disc escapes.
  let outside = 0, bad = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = -2.2 + c * 3 / N, b = -1.5 + r * 3 / N;
    if (a * a + b * b > 4) { outside++; if (C.escapeTime(a, b, a, b) >= 960) bad++; }
  }
  check("no pixel outside |c|=2 is in the set", outside > 1000 && bad === 0, bad + " of " + outside);
}
{
  // The main cardioid (and the period-2 disc) never escape.
  let inside = 0, bad = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const a = -2.2 + c * 3 / N, b = -1.5 + r * 3 / N;
    const q = (a - 0.25) * (a - 0.25) + b * b;
    const card = q * (q + (a - 0.25)) < 0.25 * b * b - 1e-9;
    const bulb = (a + 1) * (a + 1) + b * b < 0.0625 - 1e-9;
    if (card || bulb) { inside++; if (C.escapeTime(a, b, a, b) < 960) bad++; }
  }
  check("cardioid and period-2 disc never escape", inside > 3000 && bad === 0, bad + " of " + inside);
}
{
  // Symmetry about the real axis: row r and row N-r agree in the grid, and
  // the true picture is symmetric to within one pixel of drift in y.
  let bad = 0;
  for (let r = 1; r < 127; r++) for (let c = 0; c < N; c++)
    if (grid[r * N + c] !== grid[(N - r) * N + c]) bad++;
  check("rows r and N-r are identical (copied)", bad === 0);
  let diff = 0;
  for (let r = 1; r < 127; r++) for (let c = 0; c < N; c++) {
    const a = -2.2 + c * 3 / N, b = -1.5 + (N - r) * 3 / N;
    if (C.colourIndex(C.escapeTime(a, b, a, b)) !== grid[(N - r) * N + c]) diff++;
  }
  // the drift of repeated addition is far below one pixel, so a few edge pixels at most
  check("copying agrees with computing the lower half directly (almost all)", diff < 400, diff + " differ");
  console.log("  (mirrored rows differing from direct computation: " + diff + " of " + 126 * N + ")");
}
check("complex conjugate gives same escape time",
  [0.3, -0.7, 1.1, -1.9].every((a) => [0.2, 0.5, 1.3].every((b) => C.escapeTime(a, b, a, b) === C.escapeTime(a, -b, a, -b))));

/* ------------------------------------------------- 4. the orbit stepper */

// Second transcription of OneIterate with Java Point fields.
function javaOne(st, a, b) {
  const L9 = st.a1, L10 = st.b1;
  const L16 = L9 * L9, L18 = L10 * L10;
  const a2 = st.a1, b2 = st.b1;
  const p2 = { x: st.p1.x, y: st.p1.y };
  const a1 = L16 - L18 + a;
  const b1 = 2.0 * L9 * L10 + b;
  const sat = (v) => (v !== v ? 0 : v >= 2147483647 ? 2147483647 : v <= -2147483648 ? -2147483648 : Math.trunc(v));
  const p1 = { x: sat((a1 - -2.2) * (N - 1) / 3.0), y: sat((b1 - -1.5) * (N - 1) / 3.0) };
  return { a1, b1, a2, b2, p1, p2 };
}
{
  let bad = 0, total = 0;
  for (let px = 0; px < N; px += 5) for (let py = 0; py < N; py += 5) {
    let s = C.click(C.start(), px, py);
    let j = { a1: s.c.a, b1: s.c.b, p1: { x: px, y: py }, p2: { x: px, y: py } };
    for (let i = 0; i < 12; i++) {
      s = C.step(s); j = javaOne(j, s.c.a, s.c.b); total++;
      if (!Object.is(s.z.a, j.a1) || !Object.is(s.z.b, j.b1) || !Object.is(s.prev.a, j.a2) || !Object.is(s.prev.b, j.b2) ||
          s.p1.x !== j.p1.x || s.p1.y !== j.p1.y || s.p2.x !== j.p2.x || s.p2.y !== j.p2.y) bad++;
      if (!(Math.abs(j.a1) < 1e100)) break;
    }
  }
  check("orbit steps equal the second transcription", bad === 0 && total > 5000, bad + " of " + total);
}
{
  const s1 = C.step(C.click(C.start(), 100, 100));
  const c = s1.c;
  check("first step is c^2 + c", s1.z.a === c.a * c.a - c.b * c.b + c.a && s1.z.b === 2 * c.a * c.b + c.b);
  check("p2 is the previous p1", s1.p2.x === 100 && s1.p2.y === 100 && s1.steps === 1);
  check("a step counts as done", C.result(s1) === "done");
  const cl = C.clear(s1);
  check("clear leaves c and the orbit point", cl.c === s1.c && cl.p2.x === cl.p1.x && cl.p2.y === cl.p1.y);
}
{
  // c = -1 has the period-2 orbit -1, 0, -1, 0 ... ; click near it, exact value via the core.
  let s = { c: { a: -1, b: 0 }, z: { a: -1, b: 0 }, prev: null, p1: { x: 0, y: 0 }, p2: { x: 0, y: 0 }, steps: 0, running: false };
  const seq = [];
  for (let i = 0; i < 6; i++) { s = C.step(s); seq.push(s.z.a); }
  equal("c=-1 cycles 0,-1,0,-1,...", seq, [0, -1, 0, -1, 0, -1]);
  // an outside point escapes: c = 1 gives 1, 2, 5, 26 ...
  s = { c: { a: 1, b: 0 }, z: { a: 1, b: 0 }, prev: null, p1: { x: 0, y: 0 }, p2: { x: 0, y: 0 }, steps: 0, running: false };
  const t = [];
  for (let i = 0; i < 4; i++) { s = C.step(s); t.push(s.z.a); }
  equal("c=1 runs away 2,5,26,677", t, [2, 5, 26, 677]);
  // far-off orbits leave the canvas without errors (Java's int cast saturates)
  for (let i = 0; i < 40; i++) s = C.step(s);
  check("a runaway orbit stays a finite pixel pair", Number.isInteger(s.p1.x) && Number.isInteger(s.p1.y));
}
{
  // every pixel of a bounded orbit stays inside |z| <= 2 after the first step
  let bad = 0;
  for (let px = 0; px < N; px += 3) for (let py = 0; py < N; py += 3) {
    const g = C.click(C.start(), px, py);
    if (C.colourIndex(C.escapeTime(g.c.a, g.c.b, g.c.a, g.c.b)) !== 0) continue;
    let s = g;
    for (let i = 0; i < 50; i++) s = C.step(s);
    if (s.z.a * s.z.a + s.z.b * s.z.b > 4.1) bad++;
  }
  check("orbits of points shown in the set stay within |z|^2 <= 4.1", bad === 0, bad + "");
}

/* ----------------------------------------- 5. palette and coordinate label */

{
  const p = C.palette();
  check("20 colours, the first is BCOLOR", p.length === 20 &&
    p[0][0] === 0x2b && p[0][1] === 0x3a && p[0][2] === 0x67);
  check("palette moves steadily towards FCOLOR", p.every((c, i) => i === 0 || c[0] >= p[i - 1][0]) &&
    p[19][0] < 0xff && p[19][0] > 0xf0);
  check("colour index range", C.colourIndex(0) === 0 && C.colourIndex(19) === 19 && C.colourIndex(20) === 0 &&
    C.colourIndex(958) === 18 && C.colourIndex(959) === 0 && C.colourIndex(960) === 0);
}
{
  equal("label at top-left", C.label(0, 0), "(-2.2,-1.5)");
  equal("label cuts after three decimals", C.trimCoord(-1.2345), "-1.234");
  equal("label of zero", C.trimCoord(0), "0.0");
  equal("tiny values print as Java does", C.trimCoord(0.0005), "5.0E-");
  equal("label inside", C.label(128, 128), "(-0.694,0.0)");
}

done("mandel-orbit");
