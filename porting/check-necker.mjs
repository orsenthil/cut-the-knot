#!/usr/bin/env node
"use strict";

/*
 * Logic test for necker/necker-core.js.
 *
 *   node porting/check-necker.mjs
 *
 * The applet has no moves to win: the only thing it does is choose one of
 * three ways of drawing the same cube. So the test checks the whole drawing
 * machine instead. Four independent transcriptions of NeckerCanvas are used:
 * its init() geometry, its Draw0/Draw1/Draw2 paint orders, its
 * NeckerPanel radio-button handler, and its DrawFatLine loops. Each is
 * compared with the core over every size in a large grid, including tiny and
 * very wide canvases. Then the page's claims are checked on the same grid:
 * the twelve-edge cube graph, equal-length front and back edges (the
 * orthographic projection), the two shaded readings, and the plain wireframe.
 *
 * The page's 1832 / Louis Albert Necker attribution was checked against the
 * live cut-the-knot page and Wikipedia's Necker cube article; it is history,
 * not something the little Java program can be tested for.
 */

import { readFileSync } from "node:fs";
import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("necker/necker-core.js", "NeckerCore");

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("a new drawing uses the applet's default mode", s.mode, 1);
  equal("a new drawing uses the 400x300 parameters", [s.width, s.height], [400, 300]);
  equal("the inspection dot starts at vertex 0", s.vertex, 0);
  equal("the only buttons are the three modes", C.legalMoves(), [0, 1, 2]);
  check("an illustration can never be won or lost", C.result(s) === null);

  const pressed = C.setMode(s, 2);
  equal("pressing button 2 changes the mode", pressed.mode, 2);
  equal("pressing a button leaves the old position alone", s.mode, 1);
  check("a move returns a new position", pressed !== s);
  const ignored = C.setMode(s, 7);
  equal("an unknown mode is ignored", ignored.mode, 1);
  check("an ignored press still returns a copy", ignored !== s);
}

/* ----------- 2. NeckerPanel.itemStateChanged, transcribed from the bytecode */

/*
 * Raw bytecode: get N.getState() -> ifeq 24; Which=1; goto 69
 *   24: get U.getState() -> ifeq 48; Which=0; goto 69
 *   48: get L.getState() -> ifeq 69; Which=2
 */
function bytecodeRadio(u, n, l, current) {
  let which = current;
  if (n !== 0) which = 1;
  else if (u !== 0) which = 0;
  else if (l !== 0) which = 2;
  return which;
}

{
  let ok = true;
  for (let bits = 0; bits < 8; bits++) {
    const u = (bits & 1) !== 0, n = (bits & 2) !== 0, l = (bits & 4) !== 0;
    const expected = bytecodeRadio(u ? 1 : 0, n ? 1 : 0, l ? 1 : 0, 2);
    if (C.radioMode(u, n, l, 2) !== expected) ok = false;
  }
  check("all eight radio-button states match itemStateChanged", ok);
  equal("button 1 wins over a still-checked button 0", C.radioMode(true, true, true, 0), 1);
  equal("button 0 wins over a still-checked button 2", C.radioMode(true, false, true, 1), 0);
  equal("button 2 is the last fallback", C.radioMode(false, false, true, 1), 2);
  equal("with no box checked the mode stays put", C.radioMode(false, false, false, 2), 2);
}

/* ----------------- 3. DrawFatLine's six strokes for a thickness of one ---- */

function bytecodeFat(w) {
  const out = [];
  let k = -w;
  for (;;) {
    if (k > w) break;
    // drawLine(x1+k, y1, x2+k, y2) then drawLine(x1, y1+k, x2, y2+k)
    out.push([k, 0], [0, k]);
    k++;
  }
  return out;
}

{
  for (const w of [0, 1, 2, 3]) {
    equal(`fat line width ${w} has the bytecode's stroke offsets`,
      C.fatLine(w).map((o) => [o.x, o.y]), bytecodeFat(w));
  }
}

/* ------------- 4. NeckerCanvas.init(), transcribed straight from javap ---- */

function bytecodeLayout(w, h) {
  const M = 20;
  const side = Math.min(w, h) - 2 * M;
  const r2 = Math.sqrt(2.0);
  const den = 1.0 + r2 / 2.0;
  const a = Math.round(side / den);
  const b = Math.trunc(Math.round(side / den / r2) / 2);
  const x0 = Math.trunc((w - a - b) / 2);
  const y0 = Math.trunc((h - a - b) / 2) + b;
  const V = new Array(8);
  V[0] = { x: x0, y: y0 };
  V[1] = { x: x0 + b, y: y0 - b };
  V[2] = { x: x0 + b + a, y: y0 - b };
  V[3] = { x: x0 + a, y: y0 };
  V[4] = { x: x0, y: y0 + a };
  V[5] = { x: x0 + b, y: y0 - b + a };
  V[6] = { x: x0 + b + a, y: y0 - b + a };
  V[7] = { x: x0 + a, y: y0 + a };
  const faces = {
    L: [0, 1, 5, 4], R: [3, 2, 6, 7], B: [0, 1, 2, 3], T: [4, 5, 6, 7],
    W1: [1, 2, 6, 5], W2: [0, 3, 7, 4],
  };
  return { side, a, b, x0, y0, V, faces };
}

/* ------------------- 5. Draw0 / Draw1 / Draw2, in the exact paint order --- */

function bytecodeDrawing(which) {
  const out = [];
  const fill = (name, color) => out.push({ fill: name, edge: undefined, color });
  const join = (i, j, color) => out.push({ fill: undefined, edge: [i, j], color });
  if (which === 0) {
    fill("W1", "gray");
    join(1, 5, "gray"); join(4, 5, "gray"); join(6, 5, "gray");
    fill("L", "lightGray"); fill("R", "lightGray");
    join(0, 4, "black"); join(6, 2, "black"); join(6, 7, "black");
    join(4, 7, "black"); join(7, 3, "black");
    fill("B", "lightGray");
    join(0, 1, "black"); join(1, 2, "black"); join(0, 3, "black"); join(2, 3, "black");
  } else if (which === 1) {
    const es = [[0, 1], [0, 4], [1, 2], [6, 2], [6, 7], [4, 7],
      [1, 5], [4, 5], [6, 5], [0, 3], [2, 3], [7, 3]];
    for (const e of es) join(e[0], e[1], "black");
  } else {
    fill("W2", "gray");
    join(0, 3, "gray"); join(2, 3, "gray"); join(7, 3, "gray");
    fill("L", "lightGray"); fill("R", "lightGray");
    join(0, 1, "black"); join(0, 4, "black"); join(1, 2, "black");
    join(6, 2, "black"); join(1, 5, "black");
    fill("T", "lightGray");
    join(4, 5, "black"); join(6, 5, "black"); join(6, 7, "black"); join(4, 7, "black");
  }
  return out;
}

{
  for (const m of [0, 1, 2]) {
    equal(`mode ${m} paints exactly what Draw${m} paints`, C.drawing(m), bytecodeDrawing(m));
  }
}

/* ---------------------- 6. the whole parameter space, not a few samples --- */

{
  let layoutBad = 0, fitBad = 0, orthographicBad = 0, drawBad = 0;
  let count = 0;
  for (let w = 40; w <= 1000; w += 11) {
    for (let h = 40; h <= 1000; h += 11) {
      const got = C.layout(w, h);
      const ref = bytecodeLayout(w, h);
      count++;
      if (JSON.stringify([got.side, got.a, got.b, got.x0, got.y0, got.V]) !==
          JSON.stringify([ref.side, ref.a, ref.b, ref.x0, ref.y0, ref.V])) layoutBad++;
      // Every vertex is on the canvas, and the figure is centred in both axes.
      const xs = got.V.map((p) => p.x), ys = got.V.map((p) => p.y);
      const loX = Math.min(...xs), hiX = Math.max(...xs);
      const loY = Math.min(...ys), hiY = Math.max(...ys);
      // The Java code centres horizontally and puts the top of the figure at
      // (h-a-b)/2, i.e. b/2 below the vertical centre.
      if (Math.abs(loX - (w - (got.a + got.b)) / 2) > 1 ||
          Math.abs(hiX - loX - (got.a + got.b)) > 1 ||
          Math.abs(loY - (h - (got.a + got.b)) / 2) > 1 ||
          Math.abs(hiY - loY - (got.a + got.b)) > 1 ||
          loX < 0 || loY < 0 || hiX > w || hiY > h) fitBad++;
      // Orthographic projection: the back square is a translation of the
      // front square, so matching edges have exactly the same length.
      const len = (i, j) => Math.hypot(got.V[i].x - got.V[j].x, got.V[i].y - got.V[j].y);
      for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) {
        if (len(i, j) !== len(i + 4, j + 4) ||
            got.V[i + 4].x !== got.V[i].x || got.V[i + 4].y !== got.V[i].y + got.a) orthographicBad++;
      }
      for (const m of [0, 1, 2]) {
        if (JSON.stringify(C.drawing(m)) !== JSON.stringify(bytecodeDrawing(m))) drawBad++;
      }
    }
  }
  check(`${count} canvas sizes: layout matches NeckerCanvas.init exactly`, layoutBad === 0, `${layoutBad} bad`);
  check(`${count} canvas sizes: the cube fits and is centred`, fitBad === 0, `${fitBad} bad`);
  check(`${count} canvas sizes: projection is orthographic`, orthographicBad === 0, `${orthographicBad} bad`);
  check(`${count} canvas sizes: all three Draw methods match`, drawBad === 0, `${drawBad} bad`);
}

/* ------------------------- 7. the known 400x300 picture, vertex by vertex -- */

{
  const p = C.layout(400, 300);
  equal("400x300: side and the two step sizes", [p.side, p.a, p.b], [260, 152, 54]);
  equal("400x300: the origin", [p.x0, p.y0], [97, 101]);
  equal("400x300: all eight vertices",
    p.V.map((v) => [v.x, v.y]),
    [[97, 101], [151, 47], [303, 47], [249, 101], [97, 253], [151, 199], [303, 199], [249, 253]]);
  equal("400x300: PolyL", p.faces.L.map((v) => [v.x, v.y]), [[97, 101], [151, 47], [151, 199], [97, 253]]);
  equal("400x300: PolyW2", p.faces.W2.map((v) => [v.x, v.y]), [[97, 101], [249, 101], [249, 253], [97, 253]]);
}

/* ------------------------ 8. the page's two-interpretations claim --------- */

{
  const E = C.edges();
  equal("the wireframe has eight vertices", C.layout(400, 300).V.length, 8);
  equal("the cube has twelve edges", E.length, 12);
  const degree = Array(8).fill(0);
  for (const [i, j] of E) { degree[i]++; degree[j]++; }
  equal("every vertex has three edges", degree, [3, 3, 3, 3, 3, 3, 3, 3]);
  const seen = new Set([0]);
  for (let again = true; again;) {
    again = false;
    for (const [i, j] of E) {
      if (seen.has(i) && !seen.has(j)) { seen.add(j); again = true; }
      if (seen.has(j) && !seen.has(i)) { seen.add(i); again = true; }
    }
  }
  equal("the edge graph is connected", seen.size, 8);
  // Bipartite: the two squares are 0-1-2-3 and 4-5-6-7, joined by verticals.
  const color = Array(8).fill(-1);
  color[0] = 0;
  let bipartite = true;
  for (let again = true; again;) {
    again = false;
    for (const [i, j] of E) {
      if (color[i] >= 0 && color[j] < 0) { color[j] = 1 - color[i]; again = true; }
      if (color[j] >= 0 && color[i] < 0) { color[i] = 1 - color[j]; again = true; }
      if (color[i] >= 0 && color[j] >= 0 && color[i] === color[j]) bipartite = false;
    }
  }
  check("the edge graph is the cube graph, not a crossed impossible cube", bipartite);

  const F = C.facePolygons();
  equal("the six face cycles", F, {
    L: [0, 1, 5, 4], R: [3, 2, 6, 7], B: [0, 1, 2, 3],
    T: [4, 5, 6, 7], W1: [1, 2, 6, 5], W2: [0, 3, 7, 4],
  });
  for (const m of [0, 1, 2]) {
    const ops = C.drawing(m);
    const edgesUsed = ops.filter((o) => o.edge).map((o) => o.edge.slice().sort((a, b) => a - b).join("-"));
    const keys = E.map((e) => e.slice().sort((a, b) => a - b).join("-"));
    check(`mode ${m} draws each of the twelve edges exactly once`,
      edgesUsed.length === 12 && keys.every((k) => edgesUsed.filter((u) => u === k).length === 1));
  }
  const shaded = (m) => C.drawing(m).filter((o) => o.fill).map((o) => `${o.fill}:${o.color}`);
  equal("mode 0 makes the upper square the near face", shaded(0), ["W1:gray", "L:lightGray", "R:lightGray", "B:lightGray"]);
  equal("mode 2 makes the lower square the near face", shaded(2), ["W2:gray", "L:lightGray", "R:lightGray", "T:lightGray"]);
  equal("plain wireframe has no depth cue at all", shaded(1), []);
  equal("mode 0's receding edges", C.drawing(0).filter((o) => o.edge && o.color === "gray").map((o) => o.edge),
    [[1, 5], [4, 5], [6, 5]]);
  equal("mode 2's receding edges", C.drawing(2).filter((o) => o.edge && o.color === "gray").map((o) => o.edge),
    [[0, 3], [2, 3], [7, 3]]);
  check("mode 1 is all black lines", C.drawing(1).every((o) => o.color === "black" && o.edge));
}

/* ------------------------------- 9. the inspection dot -------------------- */

{
  const p = C.layout(400, 300);
  for (let i = 0; i < 8; i++) equal(`inspection dot can sit on vertex ${i}`, C.nearestVertex(p.V, p.V[i]), i);
  const s = C.start({});
  const stepped = C.inspect(s, p.V, { x: p.V[0].x + 100, y: p.V[0].y });
  equal("an arrow step right reaches vertex 3", stepped.vertex, 3);
  equal("inspection leaves the mode alone", stepped.mode, 1);
  equal("inspection leaves the old position alone", s.vertex, 0);
  check("inspection returns a new position", stepped !== s);
  check("the status names a vertex with three edges", /Point 3: 3 edges meet here\./.test(C.description(stepped)));
}

/* -------------------------------------- 10. registration and attribution -- */

{
  const meta = JSON.parse(readFileSync(new URL("../necker/meta.json", import.meta.url), "utf8"));
  equal("meta names the applet", meta.applet, "Necker");
  equal("meta marks it as a demo with no win or loss", meta.kind, "demo");
  equal("meta uses the assigned order", meta.order, 6732);
  check("meta has one to three tags", meta.tags.length >= 1 && meta.tags.length <= 3);
  check("the byline URL names the verified cut-the-knot page",
    /https:\/\/www\.cut-the-knot\.org\/Curriculum\/Geometry\/Necker\.shtml/.test(
      readFileSync(new URL("../necker/index.html", import.meta.url), "utf8")));
}

done("necker");
