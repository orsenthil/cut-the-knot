#!/usr/bin/env node
"use strict";

/*
 * Logic test for rabh/rabh-core.js.
 *
 *   node porting/check-rabh.mjs
 *
 * What is checked:
 *  1. the applet's parameters and option ranges, and every option change;
 *  2. the cut-the-knot page's claims: A = L*R/2 = pi*R^2, the peeled rings
 *     making a triangle of base L and height R, the circumference preserved
 *     by every half-unrolled ring, and the Jacobian identity (including the
 *     page's misprinted partial derivatives);
 *  3. a second transcription of RABHCanvas.Draw/DrawCurve, compared primitive
 *     by primitive over the entire option space (every layer count, thickness,
 *     gap, scrollbar value and colour mode).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("rabh/rabh-core.js", "RABHCore");

const TOL = 1e-9;
const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;

/* ------------------------------------ a second, literal transcription of Draw */

const COEF = [0.1, 0.25, 0.4, 0.6, 0.8];
const ANGLES = [120, 90, 80, 70, 25];

/** RABHCanvas.Draw + DrawCurve, read instruction by instruction from javap. */
function appletDraw(s) {
  const out = [];
  const q = Math.floor(s.Step / 6);   // Java integer division (Step >= 0)
  const rem = s.Step % 6;
  for (let i = 0; i < s.NLayers; i++) {
    const r = (s.T + s.Gap) * (s.NLayers - i);  // T+Gap times (NLayers-i)
    const style = {
      i,
      rainbowIndex: i % 9,                       // Colors.length == 9
      grayBucket: Math.min(9, Math.floor((10 * i) / s.NLayers)),
      grayLevel: Math.min(255, 50 + (50 + Math.floor((175 * i) / s.NLayers))),
    };
    if (i > q || (i === q && rem === 0)) {
      // drawOval(O.x-r, O.y-r, 2r, 2r)
      out.push(Object.assign({ type: "circle", cx: 325, cy: 190, r }, style));
    } else if (i < q) {
      // int c = (int)(2*r*Math.PI); drawLine(O.x-c/2, O.y+r, O.x+c/2, O.y+r)
      const c = Math.trunc(2 * r * Math.PI);
      out.push(Object.assign({
        type: "line", x1: 325 - Math.trunc(c / 2), y1: 190 + r,
        x2: 325 + Math.trunc(c / 2), y2: 190 + r,
      }, style));
    } else if (rem >= 1 && rem <= 5) {
      // DrawCurve(g, c, O.x, O.y+r, rem)
      const c = Math.trunc(2 * r * Math.PI);
      const half = Math.floor((c * COEF[rem - 1]) / 2 + 0.5);  // a(double) = Math.round
      const angle = ANGLES[rem - 1];
      // d stays a double in the bytecode (dstore 7); only its uses are rounded.
      const d = ((c - 2 * half) * 180) / Math.PI / angle / 2;
      const left = Math.floor(325 - half - d + 0.5);
      const right = Math.floor(325 + half - d + 0.5);
      const y = Math.floor(190 + r - 2 * d + 0.5);
      const size = Math.floor(2 * d + 0.5);
      out.push(Object.assign({
        type: "line", x1: 325 - half, y1: 190 + r, x2: 325 + half, y2: 190 + r,
      }, style));
      out.push(Object.assign({
        type: "arc", x: left, y, w: size, h: size, start: -90, sweep: -angle,
      }, style));
      out.push(Object.assign({
        type: "arc", x: right, y, w: size, h: size, start: -90, sweep: angle,
      }, style));
    }
  }
  return out;
}

const FIELDS = ["type", "i", "rainbowIndex", "grayBucket", "grayLevel",
  "cx", "cy", "r", "x1", "y1", "x2", "y2", "x", "y", "w", "h", "start", "sweep"];
function samePrimitive(a, b) {
  return FIELDS.every((k) => (a[k] === undefined ? 0 : a[k]) === (b[k] === undefined ? 0 : b[k]));
}

/* ------------------------------------------------------- 1. the applet's rules */

{
  const s = C.start();
  equal("the page's <param> defaults are the applet's defaults",
    [s.NLayers, s.T, s.Gap, s.Step, s.rainbow], [25, 2, 2, 0, false]);
  check("a fresh illustration has no result yet", C.result(s) === null && s.moves === 0);
  equal("the applet's spinners, scrollbar and radio pair are all available",
    [...new Set(C.legalMoves(s).map((m) => m.type))],
    ["layers", "thickness", "gap", "step", "colors", "reset"]);
  check("the scrollbar maximum is 6*NLayers+5 at both ends",
    C.maxStep(C.start({ NLayers: 10 })) === 65 && C.maxStep(C.start({ NLayers: 30 })) === 185 &&
    C.maxStep(s) === 155);
  const clamped = C.start({ NLayers: -2, T: 99, Gap: -7, Step: 999, rainbow: "yes" });
  equal("bad option values clamp to the applet's ranges",
    [clamped.NLayers, clamped.T, clamped.Gap, clamped.Step, clamped.rainbow], [10, 5, 0, 65, false]);
  check("a bad colour choice falls back to Gray scale and Reset restores the params",
    C.move(s, { type: "colors", value: undefined }).rainbow === true &&
    (() => { const r = C.move(C.start({ NLayers: 30, Step: 100, rainbow: true }), { type: "reset" });
      return r.NLayers === 25 && r.T === 2 && r.Gap === 2 && r.Step === 0 && r.rainbow === false && r.moves === 1; })());
  check("changing the layer count shortens a scrollbar value that is now too long",
    C.move(C.start({ NLayers: 30, Step: 180 }), { type: "layers", value: 10 }).Step === 65);
  check("unknown moves, non-numeric values and no-op changes are refused or inert",
    C.move(s, { type: "jump", value: 1 }) === null &&
    C.move(s, { type: "step", value: NaN }) === null &&
    C.move(s, { type: "step", value: 0 }) === s && s.moves === 0);
  const moved = C.move(s, { type: "step", value: 6 });
  const colors = C.move(moved, { type: "colors" });
  check("any real change marks the illustration explored, without a win or loss",
    moved.explored && C.result(moved) === "done" && moved.moves === 1 &&
    colors.rainbow && colors.moves === 2 && C.result(colors) === "done" && !s.explored);
  equal("the peel handle maps the whole track to whole scrollbar steps",
    [C.stepFromX(C.TRACK.x0, s), C.stepFromX(C.TRACK.x1, s),
      C.stepFromX(C.xFromStep(37, s), s)], [0, 155, 37]);
}

/* --------------------------------- 2. every option, against the bytecode twice */

{
  const rngNext = rng(7210);
  let cases = 0, primitives = 0, failures = 0, sample = "";
  for (let N = 10; N <= 30; N++) {
    for (let T = 1; T <= 5; T++) {
      for (let gap = 0; gap <= 3; gap++) {
        for (let step = 0; step <= 6 * N + 5; step++) {
          for (const rainbow of [false, true]) {
            const state = { NLayers: N, T, Gap: gap, Step: step, rainbow, moves: 0, explored: false };
            const got = C.pieces(state);
            const want = appletDraw(state);
            cases++;
            primitives += want.length;
            if (got.length !== want.length || !got.every((p, k) => samePrimitive(p, want[k]))) {
              failures++;
              if (!sample) sample = JSON.stringify({ state, got: got.slice(0, 3), want: want.slice(0, 3) });
            }
          }
        }
      }
    }
  }
  check("the core's rings match a second transcription of Draw over the whole option space",
    failures === 0 && cases === 105840 && primitives > 2400000,
    `${cases} option sets, ${primitives} drawing primitives, ${failures} differences${sample ? ": " + sample : ""}`);

  // One random pass with a coloured view, checking the independent SVG paths.
  let paths = 0, badPaths = 0;
  for (let k = 0; k < 2000; k++) {
    const N = 10 + Math.floor(rngNext() * 21);
    const state = {
      NLayers: N, T: 1 + Math.floor(rngNext() * 5), Gap: Math.floor(rngNext() * 4),
      Step: Math.floor(rngNext() * (6 * N + 6)), rainbow: k % 2 === 0,
    };
    for (const p of C.pieces(state)) {
      const d = C.pathFor(p);
      paths++;
      if (!d.startsWith("M ") || /NaN|undefined|Infinity/.test(d)) badPaths++;
      if (p.type === "arc" && !d.includes(`A ${p.w / 2} ${p.w / 2} 0 0`)) badPaths++;
      if (p.type === "circle" && !d.endsWith(" Z")) badPaths++;
    }
  }
  check("every SVG path is finite and has the right arc or circle commands",
    paths > 30000 && badPaths === 0, `${paths} paths, ${badPaths} bad`);
}

/* ------------------------------------ 3. the page's claims, checked exhaustively */

{
  // The page: A = L*R/2 and, in modern terms, pi*R^2.
  let worstArea = 0;
  for (let R = 1; R <= 2000; R++) {
    const L = 2 * Math.PI * R;
    worstArea = Math.max(worstArea, Math.abs(L * R / 2 - Math.PI * R * R) / (Math.PI * R * R));
  }
  check("A = L*R/2 = pi*R^2 for every radius, to machine precision", worstArea < 1e-15);

  // The fully unrolled picture is a stack of horizontal lines. Its exact
  // discrete area is (N+1)/N of the triangle: the page's formula is the limit.
  let worstRatio = 0, worstDiscrete = 0;
  for (let N = 10; N <= 30; N++) {
    for (let T = 1; T <= 5; T++) {
      for (let gap = 0; gap <= 3; gap++) {
        const g = C.geometry(C.start({ NLayers: N, T, Gap: gap, Step: 6 * N + 5 }));
        worstRatio = Math.max(worstRatio, Math.abs(g.discreteRatio - (N + 1) / N));
        const exact = Math.PI * (T + gap) * (T + gap) * N * (N + 1);
        worstDiscrete = Math.max(worstDiscrete, Math.abs(g.discreteArea - exact) / exact);
      }
    }
  }
  check("the drawn stack has area (N+1)/N times the triangle, not exactly the triangle",
    worstRatio < 1e-9 && worstDiscrete < 1e-12 && C.geometry(C.start()).discreteRatio > 1,
    `max ratio error ${worstRatio}; finite stacks are ${(100 / C.geometry(C.start()).discreteRatio).toFixed(2)}% above pi*R^2`);

  // Each half-unrolled ring keeps its circumference: straight middle + two arcs.
  let worstLength = 0, minC = Infinity;
  for (let c = 20; c <= 3000; c++) {
    for (let rem = 1; rem <= 5; rem++) {
      const half = Math.round((c * COEF[rem - 1]) / 2);
      const d = ((c - 2 * half) * 180) / Math.PI / ANGLES[rem - 1] / 2;
      const length = 2 * half + 2 * d * (ANGLES[rem - 1] * Math.PI) / 180;
      worstLength = Math.max(worstLength, Math.abs(length - c));
      minC = Math.min(minC, c);
    }
  }
  check("a peeling ring's straight part plus its two curled ends has length C",
    worstLength < 1e-9 && minC === 20, `max error ${worstLength} over C=20..3000`);

  // The page's Jacobian u=y sin(x/y), v=y cos(x/y) is 1.
  let worstJ = 0, worstPrinted = 0, printedDiffers = 0;
  const h = 1e-5;
  for (let xi = -12; xi <= 12; xi += 2) {
    for (let yi = -12; yi <= -1; yi++) {
      const x = xi + 0.3, y = yi + 0.15;
      const u = (a, b) => b * Math.sin(a / b);
      const v = (a, b) => b * Math.cos(a / b);
      const ux = (u(x + h, y) - u(x - h, y)) / (2 * h);
      const uy = (u(x, y + h) - u(x, y - h)) / (2 * h);
      const vx = (v(x + h, y) - v(x - h, y)) / (2 * h);
      const vy = (v(x, y + h) - v(x, y - h)) / (2 * h);
      worstJ = Math.max(worstJ, Math.abs(ux * vy - uy * vx - C.jacobian(x, y)));
      worstPrinted = Math.max(worstPrinted, Math.abs(C.jacobian(x, y, "printed") - 1));
      if (Math.abs(uy - (Math.sin(x / y) - y * Math.cos(x / y))) > 0.1) printedDiffers++;
    }
  }
  check("the page's Jacobian is 1, confirmed by finite differences", worstJ < 1e-6);
  check("the page's printed partials are not the derivatives, but their determinant is still 1",
    worstPrinted < 1e-12 && printedDiffers > 100,
    `${printedDiffers} grid points where sin(x/y)-y*cos(x/y) is not u_y`);
  check("the page's polar convention flips orientation but still preserves area",
    near(C.jacobian(1.4, -3, "polar"), -1) && near(Math.abs(C.jacobian(1.4, -3, "polar")), 1) &&
    near(C.jacobian(1.4, -3, "printed"), 1));

  // At every step the counts add up: circles before, one curl, lines after.
  let countCases = 0, badCounts = 0;
  for (let N = 10; N <= 30; N++) {
    for (let step = 0; step <= 6 * N + 5; step++) {
      const g = C.geometry(C.start({ NLayers: N, Step: step }));
      const q = Math.floor(step / 6), rem = step % 6;
      const wantCircles = N - q - (rem > 0 && q < N ? 1 : 0);
      const wantCurls = rem > 0 && q < N ? 1 : 0;
      if (g.counts.circles !== wantCircles || g.counts.curls !== wantCurls ||
          g.counts.lines !== q || g.q !== q || g.rem !== rem) badCounts++;
      countCases++;
    }
  }
  check("at every scrollbar value: q flat rings, at most one curl, the rest circles",
    badCounts === 0 && countCases > 2000, `${countCases} values, ${badCounts} bad`);

  // Even the largest option set fits the SVG box after the core's scaling.
  let tight = Infinity, spill = 0;
  for (let N = 10; N <= 30; N++) {
    for (let T = 1; T <= 5; T++) {
      for (let gap = 0; gap <= 3; gap++) {
        const s = C.start({ NLayers: N, T, Gap: gap, Step: 6 * N + 5 });
        const g = C.geometry(s);
        const halfWidth = g.scale * Math.PI * g.radius;
        const halfHeight = g.scale * g.radius;
        tight = Math.min(tight, C.WIDTH / 2 - halfWidth, C.HEIGHT / 2 - halfHeight);
        if (C.WIDTH / 2 - halfWidth < 0 || C.HEIGHT / 2 - halfHeight < 0) spill++;
      }
    }
  }
  check("the largest unrolled triangle still fits the board with room to spare",
    spill === 0 && tight > 4, `${spill} spills, smallest margin ${tight.toFixed(2)} units`);

  // Reset is rebuilt from the grayscale table; its clamped levels stay 100..255.
  let badGray = 0;
  for (let N = 10; N <= 30; N++) {
    for (let i = 0; i < N; i++) {
      const level = C.grayLevel(i, N);
      if (level < 100 || level > 255 || level !== C.pieces(C.start({ NLayers: N, Step: 0 }))[i].grayLevel) badGray++;
      if (i > 0 && level < C.grayLevel(i - 1, N)) badGray++;
    }
  }
  check("the applet's grayscale climbs from 100 and is clamped at 255 (Java would throw)",
    badGray === 0, `${badGray} bad swatches`);
}

done("rabh");
