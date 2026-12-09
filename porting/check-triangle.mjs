#!/usr/bin/env node
"use strict";

/*
 * Logic test for triangle/triangle-core.js (the applet Triangle: triangular
 * numbers drawn as an N by N+1 rectangle of dots).
 *
 *   node porting/check-triangle.mjs
 *
 * Every N from 1 to 10 and every view is tried, not samples. The drawing is
 * compared with a second, literal transcription of the applet's
 * DrawCirclesForGreeks / DrawCirclesForGauss / SetCircles / update. The facts
 * the picture shows (1 + ... + N = N(N+1)/2, rows pairing to N + 1,
 * T(n-1) + T(n) = n^2) are checked as well. The manifest's page for this
 * applet (pigeonhole/triangle.shtml) does not embed it, so none of that
 * page's claims about five points in a triangle belong to this port.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("triangle/triangle-core.js", "TriangleCore");
const T = (n) => (n * (n + 1)) / 2;
const NS = Array.from({ length: 10 }, (_, i) => i + 1);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("opens at N = 10, No animation", [s.n, s.mode], [10, "none"]);
  equal("range is 1 to 10", [C.MIN_N, C.MAX_N], [1, 10]);
  let s1 = C.start({ n: 1 });
  s1 = C.stepN(s1, -1);
  check("'<' stops at 1", s1.n === 1);
  let s10 = C.stepN(C.start({ n: 10 }), +1);
  check("'>' stops at 10", s10.n === 10);
  let walk = C.start({ n: 1 }); const seen = [1];
  for (let i = 0; i < 12; i++) { walk = C.stepN(walk, +1); seen.push(walk.n); }
  equal("'>' counts 1 up to 10 and stays", seen, [1,2,3,4,5,6,7,8,9,10,10,10,10]);
  const before = JSON.stringify(s);
  C.tick(s); C.stepN(s, 1); C.setMode(s, "gauss"); C.enterN(s, "3");
  check("functions leave their input alone", JSON.stringify(s) === before);
}

/* --------------------------------------------- 2. typing a number in the box */

{
  const s = C.start({ n: 4, mode: "gauss" });
  for (let v = -3; v <= 15; v++) {
    const r = C.enterN(s, String(v));
    const ok = v >= 1 && v <= 10;
    check(`typing ${v}: ${ok ? "accepted" : "refused"}`, r.valid === ok && r.state.n === (ok ? v : 4) && r.text === String(ok ? v : 4));
  }
  for (const bad of ["", "abc", "5.5", "1e1", " "]) {
    const r = C.enterN(s, bad);
    check(`typing ${JSON.stringify(bad)} changes nothing`, !r.valid && r.state.n === 4 && r.state.mode === "gauss");
  }
  check("typing keeps the view", C.enterN(s, " 7 ").state.mode === "gauss");
}

/* --------------------------------------- 3. what the picture shows, for all N */

for (const n of NS) {
  const s = C.start({ n });
  const d = C.dots(s);
  const up = d.filter((x) => x.part === "upper"), lo = d.filter((x) => x.part === "lower");
  check(`N=${n}: N x (N+1) dots`, d.length === n * (n + 1));
  check(`N=${n}: each triangle has T(N) = N(N+1)/2 dots`, up.length === T(n) && lo.length === T(n));
  check(`N=${n}: 1 + 2 + ... + N = N(N+1)/2`, Array.from({ length: n }, (_, i) => i + 1).reduce((a, b) => a + b, 0) === T(n));
  for (let row = 0; row < n; row++) {
    const u = up.filter((x) => x.row === row).length, l = lo.filter((x) => x.row === row).length;
    check(`N=${n}, row ${row}: ${u} + ${l} = N + 1`, u === n - row && l === row + 1 && u + l === n + 1);
  }
}

{
  let ok = true;
  for (let n = 1; n <= 2000; n++) if (T(n - 1) + T(n) !== n * n) ok = false;
  check("T(n-1) + T(n) = n^2 for n up to 2000 (the page of the Square applet)", ok);
  // The staircase: upper triangle dot (col,row) mirrors to the lower one through the centre.
  let mirror = true;
  for (const n of NS) {
    const d = C.dots(C.start({ n }));
    const key = (a) => a.col + "," + a.row;
    const lowerSet = new Set(d.filter((x) => x.part === "lower").map(key));
    for (const u of d.filter((x) => x.part === "upper")) if (!lowerSet.has((n - u.col) + "," + (n - 1 - u.row))) mirror = false;
  }
  check("turning one triangle half a turn gives the other, so they are equal", mirror);
}

/* ------------------------------------------------------- 4. Gauss animation */

for (const n of NS) {
  let s = C.setMode(C.start({ n }), "gauss");
  check(`N=${n}: Gauss starts at row ${1 % n} after its first repaint`, s.step === 1 % n);
  const rows = [];
  for (let i = 0; i < n; i++) { rows.push(s.step); s = C.tick(s); }
  equal(`N=${n}: Gauss visits each row once per N repaints`, rows.slice().sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i));
  let total = 0;
  for (let i = 0; i < n; i++) {
    const lit = C.dots({ n, mode: "gauss", step: i }).filter((x) => x.lit);
    total += lit.length;
    check(`N=${n}, step ${i}: lit row has N + 1 dots`, lit.length === n + 1 && lit.every((x) => x.row === i));
  }
  check(`N=${n}: the rows add up to 2 x (1+...+N)`, total === 2 * T(n));
  check(`N=${n}: Gauss never shifts the triangles`, C.dots({ n, mode: "gauss", step: 3 % n }).every((x) => x.x === C.layout(n).marginX + x.col * C.layout(n).stride));
}

/* ----------------- 5. views: Greeks and No animation, reset on every change */

{
  for (const mode of ["none", "greeks"]) {
    let s = C.setMode(C.start({ n: 5 }), mode);
    for (let i = 0; i < 4; i++) {
      check(`${mode}: step is never 0 after a repaint (${s.step})`, s.step < 0);
      const L = C.layout(5);
      const d = C.dots(s);
      check(`${mode}: upper moved by -1, lower by +1`, d.every((x) => x.x === L.marginX + x.col * L.stride + (x.part === "upper" ? -1 : 1)));
      s = C.tick(s);
    }
    check(`${mode}: the view does not animate = ${mode === "none"}`, C.animated(s) === (mode !== "none"));
  }
  check("Gauss animates", C.animated(C.setMode(C.start({}), "gauss")));
  const g = C.tick(C.tick(C.setMode(C.start({ n: 6 }), "gauss")));
  equal("changing N resets step then repaints once", C.stepN(g, -1).step, 1);
  equal("changing the view resets step", C.setMode(g, "gauss").step, 1);
  check("unknown view ignored", C.setMode(g, "zzz") === g);
}

/* ----------- 6. a second transcription of the applet's drawing, literally */

function appletDraw(N, gauss, step) {
  // SetCircles
  const NX = N + 1, NY = N, a = 10, margin = 20, w = 500, h = 350;
  const s1 = a * (NX - 1), s3 = a * (NY - 1);
  const R = Math.trunc(Math.floor(Math.min((w - s1 - 2 * margin) / NX, (h - s3 - 2 * margin) / NY) + 0.5) / 2);
  const s4 = 2 * R * NX, s5 = 2 * R * NY;
  const MarginX = Math.trunc((w - s4 - s1) / 2), MarginY = Math.trunc((h - s5 - s3) / 2);
  const calls = [];
  const d = 1;
  for (let i = 0; i < NX; i++) {
    for (let j = 0; j < NY; j++) {
      const x = MarginX + i * (2 * R + a), y = MarginY + j * (2 * R + a);
      const upper = NX - i - 1 > j;
      if (!gauss) {
        const off = upper ? (step === 0 ? 0 : -d) : (step === 0 ? 0 : d);
        calls.push([upper ? "U" : "L", x + off, y + off, 2 * R]);
      } else {
        calls.push([(upper ? "U" : "L") + (j === step ? "*" : ""), x, y, 2 * R]);
      }
    }
  }
  return { R, calls };
}

{
  let compared = 0;
  for (const n of NS) {
    for (const mode of C.MODES) {
      for (const step of [-7, -1, 0, 1, 2, n - 1].filter((v) => mode !== "gauss" || (v >= 0 && v < n))) {
        const a = appletDraw(n, mode === "gauss", step);
        const L = C.layout(n);
        const mine = C.dots({ n, mode, step }).map((x) => [(x.part === "upper" ? "U" : "L") + (x.lit ? "*" : ""), x.x, x.y, 2 * L.r]);
        check(`N=${n} ${mode} step ${step}: same draw calls as the applet`, L.r === a.R && JSON.stringify(mine) === JSON.stringify(a.calls));
        compared++;
      }
    }
  }
  check("compared many drawings", compared > 100);
}

/* ------------------------------- 7. the picture fits the 500 x 350 canvas */

for (const n of NS) {
  const L = C.layout(n), d = C.dots(C.start({ n }));
  check(`N=${n}: dot size ${2 * L.r} is at least 2 and dots stay inside the canvas`,
    L.r >= 1 && d.every((x) => x.x >= 0 && x.y >= 0 && x.x + 2 * L.r <= L.width && x.y + 2 * L.r <= L.height));
  check(`N=${n}: dots do not touch`, L.stride > 2 * L.r);
}

done("triangle");
