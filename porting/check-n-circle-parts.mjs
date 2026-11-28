#!/usr/bin/env node
"use strict";

/*
 * Logic test for n-circle-parts/n-circle-parts-core.js.
 *
 *   node porting/check-n-circle-parts.mjs
 *
 * 1. The applet's own numbers: a second, literal transcription of init(),
 *    Draw()'s two loops and GetShade() from NCirclePartsCanvas's bytecode,
 *    compared with the core for every N the spinner allows (2..100).
 * 2. The page's claims, checked for all N: each interior curve is two
 *    semicircles with centres on the diameter and the same length as the big
 *    semicircle (pi*R); the bands have equal area pi*R^2/N and perimeter
 *    2*pi*R. The areas are also integrated independently, column by column,
 *    for several N -- not just read back from the core's formula.
 * 3. The rules' edge cases: option ranges, clamps, invalid moves, reset, and
 *    the "done" result a demo reports once it has been explored.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("n-circle-parts/n-circle-parts-core.js", "NCirclePartsCore");
const near = (a, b, eps = 1e-6) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;

/* ------------------------ 1. a second transcription of the applet's bytecode */

// NCirclePartsCanvas.init(): margin = 20; D = min(w,h) - 2*margin;
// A = ((w-D)/2, h/2); B = (A.x+D, A.y).
function appletInit(w, h) {
  const margin = 20;
  const diameter = Math.min(w, h) - 2 * margin;
  return {
    A: { x: (w - diameter) / 2, y: h / 2 },
    B: { x: (w - diameter) / 2 + diameter, y: h / 2 },
    D: diameter,
  };
}

// Draw(): first loop and the recomputation inside the second loop. Both use
// Math.round(D*(N-i)/N/2); Java's Math.round is floor(x + 0.5).
function appletRadius(Bx, Ax, N, i) {
  return Math.floor(((Bx - Ax) * (N - i)) / N / 2 + 0.5);
}

// GetShade(i): new Color(31 + 192*i/N, 31 + 192*i/N, 31 + 192*i/N), int division.
function appletShade(i, N) {
  const v = 31 + Math.trunc((192 * i) / N);
  return [v, v, v];
}

// Draw(): the bounding boxes and fill colours of the four draw calls at step i.
// fillArc(A.x, A.y-r[i], 2r[i], 2r[i], 0, 180)     -> lower semicircle shade(i)
// drawArc(A.x, A.y-r[i], 2r[i], 2r[i], 0, 180)
// fillArc(A.x+2r[N-i], A.y-r[i], 2r[i], 2r[i], 180, 180) -> upper shade(N-i-1)
// drawArc(A.x+2r[N-i], A.y-r[i], 2r[i], 2r[i], 180, 180)
function appletStep(Ax, Ay, Bx, N, i, r) {
  const ri = appletRadius(Bx, Ax, N, i);
  const ux = Ax + 2 * appletRadius(Bx, Ax, N, N - i);
  return {
    lowerBox: [Ax, Ay - ri, 2 * ri, 2 * ri],
    lowerShade: appletShade(i, N),
    upperBox: [ux, Ay - ri, 2 * ri, 2 * ri],
    upperShade: appletShade(N - i - 1, N),
  };
}

/* ------------------------------------------- option ranges and opening state */

{
  equal("spinner minimum, maximum, default, step", [C.MIN_N, C.MAX_N, C.DEFAULT_N, C.DELTA_N], [2, 100, 4, 1]);
  equal("applet drawing constants WIDTH/HEIGHT/margin", [C.WIDTH, C.HEIGHT, C.MARGIN], [400, 300, 20]);
  const init = appletInit(C.WIDTH, C.HEIGHT);
  equal("init() diameter", C.D, init.D);
  equal("init() A", C.A, init.A);
  equal("init() B", C.B, init.B);
  equal("init() radius", C.R, init.D / 2);
  check("D = min(w,h) - 40, not the width", C.D === Math.min(C.WIDTH, C.HEIGHT) - 40);

  const s = C.start();
  equal("opening N", s.n, 4);
  equal("opening band", s.probeBand, 0);
  equal("opening centres hidden", s.showCentres, false);
  equal("opening has not been explored", C.result(s), null);
  equal("no moves yet", s.moves, 0);
}

/* ----------------------------------------------------- clamping and moves */

{
  for (const [input, expected] of [[-5, 2], [0, 2], [1, 2], [2, 2], [4, 4], [7, 7],
    [99, 99], [100, 100], [101, 100], [1000, 100], [3.9, 3], [NaN, 4],
    [Infinity, 4], [undefined, 4], [null, 2], ["12", 12]]) {
    equal(`clampN(${String(input)})`, C.clampN(input), expected);
  }

  const s = C.start();
  check("invalid move types are refused", C.move(s, { type: "nope" }) === null);
  check("a missing move is refused", C.move(s, null) === null);
  check("a missing state is refused", C.move(null, { type: "reset" }) === null);
  check("an N move without a value is refused", C.move(s, { type: "n" }) === null);
  check("a centres move without a boolean is refused", C.move(s, { type: "centres", value: 1 }) === null);
  check("a non-finite band is refused", C.move(s, { type: "probe", band: NaN }) === null);

  const down = C.move(s, { type: "n", value: 3 });
  equal("N can be decreased", down.n, 3);
  equal("a move explores the demo", C.result(down), "done");
  equal("the move is counted", down.moves, 1);
  equal("N can hit the minimum", C.move(s, { type: "n", value: -3 }).n, 2);
  equal("N can hit the maximum", C.move(s, { type: "n", value: 1000 }).n, 100);
  check("the core does not mutate its input", s.n === 4 && s.moves === 0 && s.explored === false);

  const atMin = C.move(s, { type: "n", value: 2 });
  equal("the band survives a shrink of N", C.move(atMin, { type: "n", value: 2 }).probeBand, 0);
  const high = C.move(s, { type: "n", value: 100 });
  const band99 = C.move(high, { type: "probe", x: C.B.x, y: C.A.y });
  equal("the probe on the right end lands on band 0 (rightmost)", band99.probeBand, 0);
  equal("shrinking N keeps the probe in range", C.move(band99, { type: "n", value: 2 }).probeBand, 0);

  const reset = C.move(band99, { type: "reset" });
  equal("reset restores N", reset.n, 4);
  equal("reset restores the band", reset.probeBand, 0);
  equal("reset restores the centres", reset.showCentres, false);
  equal("reset still marks the demo explored", C.result(reset), "done");

  const legal = C.legalMoves(s);
  check("the legal moves include every spinner value", [2, 3, 4, 5, 100]
    .every((v) => legal.some((m) => m.type === "n" && m.value === v)));
  check("every legal move is accepted", legal.every((m) => C.move(s, m) !== null));
}

/* --------------------- 2. the second transcription, over the whole N range */

{
  const { A, B } = appletInit(C.WIDTH, C.HEIGHT);
  for (let N = C.MIN_N; N <= C.MAX_N; N++) {
    const g = C.geometry({ n: N });
    equal(`N=${N}: radii match Draw()`, g.r,
      Array.from({ length: N + 1 }, (_, i) => appletRadius(B.x, A.x, N, i)));
    equal(`N=${N}: arcs match the four draw calls`, g.arcs.length, N);
    for (let i = 0; i < N; i++) {
      const a = g.arcs[i], ref = appletStep(A.x, A.y, B.x, N, i, g.r);
      equal(`N=${N} i=${i}: lower bounding box`, a.lowerBox, ref.lowerBox);
      equal(`N=${N} i=${i}: upper bounding box`, a.upperBox, ref.upperBox);
      equal(`N=${N} i=${i}: lower shade`, [a.lowerShade, a.lowerShade, a.lowerShade], ref.lowerShade);
      equal(`N=${N} i=${i}: upper shade`, [a.upperShade, a.upperShade, a.upperShade], ref.upperShade);
    }
  }
  check("the first radius is the big radius", C.geometry({ n: 17 }).r[0] === C.R);
  check("the last radius is zero", C.geometry({ n: 17 }).r[17] === 0);
  check("shades run from 31 up towards 223", C.getShade(0, 8) === 31 && C.getShade(7, 8) === 199);
}

/* -------------------------------- the curves: collinear centres, equal join */

{
  for (let N = 2; N <= 100; N++) {
    const g = C.geometry({ n: N });
    check(`N=${N}: all painted semicircles have centres on the diameter`,
      g.arcs.every((a) => a.lower.c.y === g.A.y && a.upper.c.y === g.A.y));
    check(`N=${N}: all S-curves have centres on the diameter`,
      g.curves.every((c) => c.parts.every((p) => p.c.y === g.A.y)));
    check(`N=${N}: every interior S-curve has two parts`,
      g.curves.slice(1, N).every((c) => c.parts.length === 2));
    check(`N=${N}: the two halves of each S-curve meet exactly`,
      g.curves.slice(1, N).every((c) => near(c.parts[0].x0 === undefined ? c.parts[0].c.x + c.parts[0].r : c.parts[0].x1,
        c.parts[1].c.x - c.parts[1].r, 1e-9)));
    check(`N=${N}: the band edges are the curve joins`, g.bands.every((b, j) =>
      near(b.right, g.A.x + 2 * g.r[j], 1e-9)));
    check(`N=${N}: neighbouring bands share an edge`, g.bands.every((b, j) =>
      j === N - 1 || near(b.left, g.bands[j + 1].right, 1e-9)));
    check(`N=${N}: bands fill the whole diameter`,
      near(g.bands[N - 1].left, g.A.x, 1e-9) && near(g.bands[0].right, g.B.x, 1e-9));

    // "The diameter is divided into N equal parts" -- exact for the ideal
    // construction, and never more than one rounding unit off in the applet.
    for (let k = 0; k <= N; k++) {
      const x = g.A.x + 2 * g.r[N - k];
      check(`N=${N}: division point ${k} is one Nth of the diameter`,
        Math.abs(x - (g.A.x + (k * g.D) / N)) <= 1);
    }
  }
}

/* ------------------------------ the page's length claim, for every N and j */

{
  for (let N = 2; N <= 100; N++) {
    const g = C.geometry({ n: N });
    check(`N=${N}: interior curve length equals the big semicircle`,
      g.curves.slice(1, N).every((c) => near(C.curveLength(g, c.j), Math.PI * g.R, Math.PI + 1e-9)));
    check(`N=${N}: outer boundaries are big semicircles`,
      near(C.curveLength(g, 0), Math.PI * g.R) && near(C.curveLength(g, N), Math.PI * g.R));
    // With exact radii the equality is not approximate: r[j] + r[N-j] = R.
    for (let j = 1; j < N; j++) {
      check(`N=${N}: exact radii of curve ${j} sum to R`,
        near((g.R * j) / N + (g.R * (N - j)) / N, g.R, 1e-9));
    }
    check(`N=${N}: every band perimeter is the big circumference`, g.bands.every((b) =>
      near(C.curveLength(g, b.below) + C.curveLength(g, b.above), 2 * Math.PI * g.R, 2 * Math.PI + 1e-9)));
  }
}

/* --------------------------------- the page's equal-area claim, analytically */

{
  for (let N = 2; N <= 100; N++) {
    const g = C.geometry({ n: N });
    check(`N=${N}: the core reports one Nth of the disk for every band`,
      g.bands.every((b) => near(b.idealArea, (Math.PI * C.R * C.R) / N, 1e-9)));
    // A signed-area transcription using the *ideal* (unrounded) radii:
    // S_0 = -pi R^2/2, S_N = +pi R^2/2, S_j = pi R^2 (2j-N)/(2N).
    for (let j = 0; j < N; j++) {
      const signed = (k) => (k === 0 ? -Math.PI * C.R * C.R / 2
        : k === N ? Math.PI * C.R * C.R / 2
          : Math.PI * C.R * C.R * (2 * k - N) / (2 * N));
      check(`N=${N}: band ${j} has exact area pi R^2/N`,
        near(signed(j + 1) - signed(j), (Math.PI * C.R * C.R) / N, 1e-9));
    }
    // The applet rounds every radius to a whole pixel, so the *painted*
    // bands drift from the exact answer (badly for large N). A radius is at
    // most half a pixel off, which bounds the area error by about pi*R.
    check(`N=${N}: integer rounding costs at most pi*R px^2 per band`,
      g.bands.every((b) => Math.abs(C.bandArea(g, b.j) - (Math.PI * C.R * C.R) / N)
        <= Math.PI * C.R + 1));
  }
}

/* ---------------- the equal-area claim again, by independent integration */

// Height of S_j above the page at board x, using exact radii (y grows downward).
function curveY(g, j, x) {
  const cx = g.A.x + g.R;
  const big = Math.sqrt(Math.max(0, g.R * g.R - (x - cx) * (x - cx)));
  if (j === 0) return g.A.y + big;
  if (j === g.n) return g.A.y - big;
  const sw = g.A.x + 2 * g.r[j];
  const rr = x <= sw ? g.r[j] : g.r[g.n - j];
  const cc = x <= sw ? g.A.x + g.r[j] : sw + g.r[g.n - j];
  const dy = Math.sqrt(Math.max(0, rr * rr - (x - cc) * (x - cc)));
  return g.A.y + (x <= sw ? dy : -dy);
}

function integrateBands(g, columns) {
  const areas = new Array(g.n).fill(0);
  const dx = g.D / columns;
  for (let k = 0; k < columns; k++) {
    const x = g.A.x + (k + 0.5) * dx;
    const ys = [];
    for (let j = 0; j <= g.n; j++) ys.push(curveY(g, j, x));
    ys.sort((a, b) => a - b); // topmost curve first
    for (let t = 0; t < g.n; t++) areas[g.n - 1 - t] += (ys[t + 1] - ys[t]) * dx;
  }
  return areas;
}

{
  for (const N of [2, 3, 4, 5, 7, 10, 13, 32]) {
    const g = C.geometry({ n: N });
    const ideal = { ...g, r: Array.from({ length: N + 1 }, (_, i) => (g.R * (N - i)) / N) };
    const areas = integrateBands(ideal, 4000);
    const disk = Math.PI * g.R * g.R;
    const sum = areas.reduce((a, b) => a + b, 0);
    check(`N=${N}: integration recovers the whole disk`, Math.abs(sum - disk) / disk < 0.001,
      `sum=${sum.toFixed(2)} disk=${disk.toFixed(2)}`);
    check(`N=${N}: integration finds N equal areas`, areas.every((a) =>
      Math.abs(a - disk / N) / (disk / N) < 0.005),
      `min=${Math.min(...areas).toFixed(2)} max=${Math.max(...areas).toFixed(2)} target=${(disk / N).toFixed(2)}`);
  }
}

/* ---------------------------------------- the highlight and the probe point */

{
  const g = C.geometry({ n: 6 });
  for (let j = 0; j < 6; j++) {
    const p = C.probePoint(g, j);
    check(`probe ${j} lies in its own band`, C.bandAt(g, p) === j);
    check(`probe ${j} is on the diameter`, p.y === g.A.y);
    check(`probe ${j} is inside the circle`, p.x > g.A.x && p.x < g.B.x);
  }
  check("a point left of the circle selects the leftmost band", C.bandAt(g, { x: -50 }) === 5);
  check("a point right of the circle selects the rightmost band", C.bandAt(g, { x: 999 }) === 0);
  check("a non-numeric point selects the first band", C.bandAt(g, { x: NaN }) === 0);
}

done("n-circle-parts");
