#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-color-coloring/two-color-coloring-core.js.
 *
 *   node porting/check-two-color-coloring.mjs
 *
 * 1. A second transcription of the applet's own methods: the determinant
 *    form of FindOrientation, the implicit-coefficient Intersect used by
 *    SqueezeIn, the Inside hit test, and colouring by toggling every chosen
 *    half plane in turn (the FillPoly XOR). Compared with the core over
 *    thousands of cases.
 * 2. The page's claims over hundreds of configurations: the cells tile the
 *    board, each is convex, colours match the parity count at sample
 *    points, neighbouring cells sharing a side always differ, and the
 *    adjacency graph is connected, so there are exactly two proper
 *    colourings. The coincident-line qualification is checked exactly:
 *    a line drawn twice flips the count twice, so its two sides agree.
 * 3. The controls: 1..40 lines, prefix kept when the count changes, drag
 *    modes near an end and in the middle, and the demo's "done" state.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-color-coloring/two-color-coloring-core.js", "TwoColorColoringCore");
const BOX = C.BOUNDS;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

/* ----------------- the applet's own methods, transcribed a second time ----- */

// GeoSDoub.FindOrientation, straight from its bytecode: the determinant.
function javaSideValue(a, b, p) {
  return p.x * (a.y - b.y) + p.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
}
function javaOrientation(a, b, p) {
  return javaSideValue(a, b, p) > 0 ? 1 : -1;
}
function javaContains(line, p) {
  return javaSideValue(line.p1, line.p2, p) > 0;
}

// FillPoly toggles the colour on every chosen half plane: the parity below.
function javaColorAt(lines, p) {
  let colour = 0;
  for (const line of lines) if (javaContains(line, p)) colour ^= 1;
  return colour;
}

// GeoSDoub.Intersect, using its implicit-line coefficients and |det| < 1 test.
function javaIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

// MoveableLineAdvanced.SqueezeIn, meeting the four edges in its order.
function javaSqueeze(line) {
  const a = line.p1, b = line.p2;
  const ends = [];
  if (Math.abs(a.x - b.x) < 0.1) {
    ends.push({ x: b.x, y: BOX.y - 5 });
    ends.push({ x: b.x, y: BOX.y + BOX.height + 5 });
  } else {
    const top = javaIntersect(a, b, { x: BOX.x, y: BOX.y }, { x: BOX.x + BOX.width, y: BOX.y });
    if (!Number.isNaN(top.x) && top.x >= BOX.x && top.x <= BOX.x + BOX.width) ends.push(top);
    const right = javaIntersect(a, b, { x: BOX.x + BOX.width, y: BOX.y }, { x: BOX.x + BOX.width, y: BOX.y + BOX.height });
    if (!Number.isNaN(right.y) && right.y >= BOX.y && right.y <= BOX.y + BOX.height) ends.push(right);
    if (ends.length < 2) {
      const bottom = javaIntersect(a, b, { x: BOX.x + BOX.width, y: BOX.y + BOX.height }, { x: BOX.x, y: BOX.y + BOX.height });
      if (!Number.isNaN(bottom.x) && bottom.x >= BOX.x && bottom.x <= BOX.x + BOX.width) ends.push(bottom);
    }
    if (ends.length < 2) {
      const left = javaIntersect(a, b, { x: BOX.x, y: BOX.y + BOX.height }, { x: BOX.x, y: BOX.y });
      if (!Number.isNaN(left.y) && left.y >= BOX.y && left.y <= BOX.y + BOX.height) ends.push(left);
    }
    while (ends.length < 2) {
      const k = ends.length;
      ends.push({ x: BOX.x + k * BOX.width, y: BOX.y + k * BOX.height });
    }
  }
  const centre = { x: BOX.x + BOX.width / 2, y: BOX.y + BOX.height / 2 };
  if (javaOrientation(a, b, centre) !== javaOrientation(ends[0], ends[1], centre)) ends.reverse();
  return { p1: ends[0], p2: ends[1] };
}

// MoveableLineAdvanced.Inside: distance to the line and the 0.1 / 0.9 tests.
function javaMotion(line, p) {
  const a = line.p1, b = line.p2;
  const dx = a.x - b.x, dy = a.y - b.y;
  const len2 = dx * dx + dy * dy;
  if (!len2) return null;
  const dot = (a.x - p.x) * dx + (a.y - p.y) * dy;
  const t = dot / len2;
  const dist = Math.sqrt(Math.max(0, (a.x - p.x) ** 2 + (a.y - p.y) ** 2 - (dot * dot) / len2));
  if (dist >= 5) return null;
  if (t < 0.1) return "rotate1";
  if (t > 0.9) return "rotate2";
  return "translate";
}

// An independent split of the board: clip with the determinant side value
// and toggle the piece on the chosen side, one line at a time.
function javaClipSide(poly, line, side) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i], next = poly[(i + 1) % poly.length];
    const vc = side * javaSideValue(line.p1, line.p2, cur);
    const vn = side * javaSideValue(line.p1, line.p2, next);
    if (vc >= 0) out.push(cur);
    if ((vc >= 0) !== (vn >= 0)) {
      const t = vc / (vc - vn);
      out.push({ x: cur.x + (next.x - cur.x) * t, y: cur.y + (next.y - cur.y) * t });
    }
  }
  return out;
}
function javaArea(poly) {
  let twice = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    twice += p.x * q.y - q.x * p.y;
  }
  return Math.abs(twice) / 2;
}
function javaCells(lines) {
  let pieces = [{
    polygon: [
      { x: BOX.x, y: BOX.y }, { x: BOX.x + BOX.width, y: BOX.y },
      { x: BOX.x + BOX.width, y: BOX.y + BOX.height }, { x: BOX.x, y: BOX.y + BOX.height },
    ],
    colour: 0,
  }];
  for (const line of lines) {
    if (line.p1.x === line.p2.x && line.p1.y === line.p2.y) continue;
    const next = [];
    for (const piece of pieces) {
      const chosen = javaClipSide(piece.polygon, line, 1);
      if (chosen.length >= 3 && javaArea(chosen) > 1e-9) next.push({ polygon: chosen, colour: piece.colour ^ 1 });
      const other = javaClipSide(piece.polygon, line, -1);
      if (other.length >= 3 && javaArea(other) > 1e-9) next.push({ polygon: other, colour: piece.colour });
    }
    pieces = next;
  }
  return pieces;
}

function sameLine(a, b) {
  const same = (p, q) => near(p.x, q.x, 1e-6) && near(p.y, q.y, 1e-6);
  return (same(a.p1, b.p1) && same(a.p2, b.p2)) || (same(a.p1, b.p2) && same(a.p2, b.p1));
}
function centroid(poly) {
  let x = 0, y = 0;
  for (const p of poly) { x += p.x; y += p.y; }
  return { x: x / poly.length, y: y / poly.length };
}
function isConvex(poly) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], c = poly[(i + 2) % poly.length];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-7) continue;
    const now = cross > 0 ? 1 : -1;
    if (sign && now !== sign) return false;
    sign = now;
  }
  return true;
}
function inPolygon(poly, p) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function distToLine(line, p) {
  const len = Math.hypot(line.p2.x - line.p1.x, line.p2.y - line.p1.y);
  return len ? Math.abs(C.sideValue(line, p)) / len : Infinity;
}

/** Length of the overlap of segments a-b and c-d when they are collinear. */
function segOverlap(a, b, c, d) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return 0;
  const ux = dx / len, uy = dy / len;
  const dc = Math.abs((c.x - a.x) * uy - (c.y - a.y) * ux);
  const dd = Math.abs((d.x - a.x) * uy - (d.y - a.y) * ux);
  if (dc > 1e-4 || dd > 1e-4) return 0;
  const tc = (c.x - a.x) * ux + (c.y - a.y) * uy;
  const td = (d.x - a.x) * ux + (d.y - a.y) * uy;
  return Math.max(0, Math.min(len, Math.max(tc, td)) - Math.max(0, Math.min(tc, td)));
}

/** Adjacency (a shared side of positive length), components, properness. */
function adjacency(cells) {
  const adj = cells.map(() => []);
  let pairs = 0, proper = 0;
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      let shared = 0;
      for (let e = 0; e < cells[i].polygon.length; e++) {
        const a = cells[i].polygon[e], b = cells[i].polygon[(e + 1) % cells[i].polygon.length];
        for (let f = 0; f < cells[j].polygon.length; f++) {
          const c = cells[j].polygon[f], d = cells[j].polygon[(f + 1) % cells[j].polygon.length];
          shared = Math.max(shared, segOverlap(a, b, c, d));
        }
      }
      if (shared > 1e-6) {
        pairs++;
        adj[i].push(j); adj[j].push(i);
        if (cells[i].colour !== cells[j].colour) proper++;
      }
    }
  }
  let components = 0;
  const seen = new Array(cells.length).fill(false);
  for (let i = 0; i < cells.length; i++) {
    if (seen[i]) continue;
    components++;
    const queue = [i]; seen[i] = true;
    while (queue.length) {
      const u = queue.pop();
      for (const v of adj[u]) if (!seen[v]) { seen[v] = true; queue.push(v); }
    }
  }
  return { pairs, proper, components, adj };
}

/* ------------------------------------------------------- 1. the start state */

{
  const s = C.start({});
  equal("the picture starts with one line", s.n, 1);
  equal("one line in a fresh state", s.lines.length, 1);
  equal("line numbering is off at first", s.showNames, false);
  equal("a fresh picture is not done", C.result(s), null);
  equal("the board is 500 by 450", [C.WIDTH, C.HEIGHT], [500, 450]);
  equal("the spin range is 1 to 40 lines", [C.MIN_LINES, C.MAX_LINES], [1, 40]);
}

{
  // Reset draws P1 from the top band and P2 from the bottom band, then the
  // ends are settled on the border along the same line.
  const r1 = rng(2024), r2 = rng(2024);
  let agree = 0;
  for (let i = 0; i < 500; i++) {
    const raw = {
      p1: { x: r1() * C.WIDTH, y: r1() * C.BAND },
      p2: { x: r1() * C.WIDTH, y: C.HEIGHT - C.BAND + r1() * C.BAND },
    };
    if (sameLine(C.randomLine(r2), javaSqueeze(raw))) agree++;
  }
  check("fresh lines match the band drawing, squeezed to the border", agree === 500, `${agree}/500`);
}

/* ------------------------------------- 2. the applet's methods, again */

{
  const r = rng(4242);
  let agree = 0;
  for (let i = 0; i < 12000; i++) {
    const a = { x: r() * 600 - 50, y: r() * 550 - 50 };
    const b = { x: r() * 600 - 50, y: r() * 550 - 50 };
    const p = { x: r() * 600 - 50, y: r() * 550 - 50 };
    if (javaOrientation(a, b, p) === C.orientation(a, b, p)) agree++;
  }
  check("FindOrientation agrees at 12,000 random point triples", agree === 12000, `${agree}/12000`);
}

{
  const r = rng(555);
  const cases = [];
  for (let i = 0; i < 4000; i++) {
    cases.push({ p1: { x: r() * 500, y: r() * 450 }, p2: { x: r() * 500, y: r() * 450 } });
  }
  for (let i = 0; i < 2000; i++) {
    cases.push({ p1: { x: r() * 500, y: r() * C.BAND }, p2: { x: r() * 500, y: C.HEIGHT - C.BAND + r() * C.BAND } });
  }
  let agree = 0;
  for (const line of cases) {
    if (sameLine(C.squeeze(line), javaSqueeze(line))) agree++;
  }
  check("Squeeze agrees with the second transcription on 6,000 lines", agree === cases.length, `${agree}/${cases.length}`);
}

{
  const r = rng(777);
  let agree = 0, total = 0;
  for (let i = 0; i < 3000; i++) {
    const line = {
      p1: { x: r() * 500, y: r() * 450 },
      p2: { x: r() * 500, y: r() * 450 },
    };
    if (Math.hypot(line.p1.x - line.p2.x, line.p1.y - line.p2.y) < 20) continue;
    for (let j = 0; j < 8; j++) {
      const t = r();
      const p = { x: line.p1.x + (line.p2.x - line.p1.x) * t + (r() - 0.5) * 8,
        y: line.p1.y + (line.p2.y - line.p1.y) * t + (r() - 0.5) * 8 };
      total++;
      if (javaMotion(line, p) === C.hitMotion(line, p)) agree++;
    }
  }
  check("Inside picks the same drag mode at 3,000 lines", agree === total && total > 20000, `${agree}/${total}`);
}

{
  // Colour parity at sample points, over many configurations.
  const r = rng(90210);
  let agree = 0, total = 0;
  for (let k = 0; k < 60; k++) {
    const lines = Array.from({ length: 1 + (k % 10) }, () => C.randomLine(r));
    for (let gy = 0; gy < 9; gy++) for (let gx = 0; gx < 11; gx++) {
      const p = { x: 23 + gx * 45, y: 19 + gy * 47 };
      total++;
      if (javaColorAt(lines, p) === C.colorAt(lines, p)) agree++;
    }
  }
  check("the parity colour matches toggling every chosen side", agree === total, `${agree}/${total}`);
}

/* --------------------------------------------- 3. the page's claims */

{
  // The cells tile the board, are convex, match the independent split in
  // count, areas and colours, and agree with the parity at sample points.
  const r = rng(31415);
  let tiled = 0, convex = 0, split = 0, sampled = 0, sampleTotal = 0;
  const configs = 120;
  for (let k = 0; k < configs; k++) {
    const n = 1 + (k % 8);
    const lines = Array.from({ length: n }, () => C.randomLine(r));
    const cells = C.cells(lines);
    const totalArea = cells.reduce((sum, c) => sum + c.area, 0);
    if (near(totalArea, C.WIDTH * C.HEIGHT, 1e-3)) tiled++;
    if (cells.every((c) => isConvex(c.polygon))) convex++;

    const java = javaCells(lines);
    const areas = cells.map((c) => c.area).sort((x, y) => x - y);
    const javaAreas = java.map((c) => javaArea(c.polygon)).sort((x, y) => x - y);
    const even = cells.filter((c) => c.colour === 0).length;
    const javaEven = java.filter((c) => c.colour === 0).length;
    if (cells.length === java.length && even === javaEven &&
        areas.every((a, i) => near(a, javaAreas[i], 1e-4))) split++;

    for (let gy = 0; gy < 13; gy++) for (let gx = 0; gx < 17; gx++) {
      const p = { x: 12 + gx * 29, y: 11 + gy * 33 };
      if (lines.some((line) => distToLine(line, p) < 1e-6)) continue;
      sampleTotal++;
      const hits = cells.filter((c) => inPolygon(c.polygon, p));
      if (hits.length === 1 && hits[0].colour === javaColorAt(lines, p)) sampled++;
    }
    // Every cell's own colour is the parity at its centre.
    if (cells.every((c) => C.colorAt(lines, centroid(c.polygon)) === c.colour)) sampled++;
    sampleTotal++;
  }
  check(`the cells tile the board in all ${configs} configurations`, tiled === configs, `${tiled}/${configs}`);
  check("every cell is convex", convex === configs, `${convex}/${configs}`);
  check("the cells match the independent split (count, colours, areas)", split === configs, `${split}/${configs}`);
  check("every sample point lies in exactly one cell of the parity colour", sampled === sampleTotal, `${sampled}/${sampleTotal}`);
}

{
  // Neighbours sharing a side differ, and the adjacency graph is connected:
  // so a proper two-colouring exists, flipping the colours gives another,
  // and connectedness says there are no others (exactly two in all).
  const r = rng(2718);
  let proper = 0, connected = 0, configs = 0;
  for (let k = 0; k < 80; k++) {
    const n = 1 + (k % 8);
    const lines = Array.from({ length: n }, () => C.randomLine(r));
    const cells = C.cells(lines);
    const { pairs, proper: ok, components } = adjacency(cells);
    configs++;
    if (ok === pairs) proper++;
    if (components === 1) connected++;
  }
  check(`neighbours sharing a side differ in all ${configs} configurations`, proper === configs, `${proper}/${configs}`);
  check("the adjacency graph is connected, so exactly two proper colourings", connected === configs, `${connected}/${configs}`);
}

{
  // Hand-checkable configurations.
  const single = [{ p1: { x: 100, y: 0 }, p2: { x: 300, y: 450 } }];
  const singleCells = C.cells(single);
  check("one line makes two regions of opposite colours",
    singleCells.length === 2 && singleCells[0].colour !== singleCells[1].colour);
  check("one line halves the board", near(singleCells[0].area + singleCells[1].area, C.WIDTH * C.HEIGHT, 1e-6));

  const parallels = [0, 1, 2, 3, 4].map((i) => ({ p1: { x: 80 + i * 85, y: 0 }, p2: { x: 80 + i * 85, y: 450 } }));
  const parallelCells = C.cells(parallels);
  check("five parallel lines make six strips", parallelCells.length === 6);
  check("the six strips alternate in colour",
    parallelCells.map((c) => c.colour).join("") === "101010" ||
    parallelCells.map((c) => c.colour).join("") === "010101");
  const pa = adjacency(parallelCells);
  check("the strips form a chain needing both colours", pa.components === 1 && pa.proper === pa.pairs && pa.pairs === 5);

  const throughCentre = Array.from({ length: 5 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    return {
      p1: { x: 250 - 220 * Math.cos(a), y: 225 - 220 * Math.sin(a) },
      p2: { x: 250 + 220 * Math.cos(a), y: 225 + 220 * Math.sin(a) },
    };
  });
  const wedgeCells = C.cells(throughCentre);
  check("five lines through one point make ten wedges on the board", wedgeCells.length === 10);
  const wa = adjacency(wedgeCells);
  check("the wedges alternate around the point and form one ring", wa.components === 1 && wa.proper === wa.pairs);

  equal("no lines give one region", C.cells([]).map((c) => c.colour), [0]);
  check("crossing one line changes the colour, crossing nothing does not",
    C.colorAt(single, { x: 10, y: 10 }) !== C.colorAt(single, { x: 490, y: 10 }) &&
    C.colorAt([], { x: 10, y: 10 }) === C.colorAt([], { x: 490, y: 10 }));
}

{
  // The qualification the parity rule needs: a geometric line drawn twice
  // flips the count twice when crossed, so the regions on its two sides get
  // the same colour. Drawn three times it flips three times and differs.
  const base = { p1: { x: 0, y: 90 }, p2: { x: 500, y: 360 } };
  const left = { x: 60, y: 60 }, right = { x: 440, y: 390 };
  const twice = C.cells([base, base]);
  const twiceAdj = adjacency(twice);
  check("the same line twice: two regions, the same colour on both sides",
    twice.length === 2 && twiceAdj.pairs === 1 && twiceAdj.proper === 0);
  const opposite = { p1: base.p2, p2: base.p1 };
  const twiceOpp = C.cells([base, opposite]);
  const twiceOppAdj = adjacency(twiceOpp);
  check("the same line twice, ends swapped: still the same colour on both sides",
    twiceOpp.length === 2 && twiceOppAdj.pairs === 1 && twiceOppAdj.proper === 0);
  const thrice = C.cells([base, base, base]);
  const thriceAdj = adjacency(thrice);
  check("the same line three times: the two sides differ again",
    thrice.length === 2 && thriceAdj.pairs === 1 && thriceAdj.proper === 1);
  check("crossing the double line twice over changes parity twice (no change)",
    C.colorAt([base, base], left) === C.colorAt([base, base], right));
  check("a proper colouring still exists for a double line (treat it as one line)",
    adjacency(C.cells([base])).proper === 1);
}

{
  // Degenerate and boundary cases.
  const dot = { p1: { x: 200, y: 200 }, p2: { x: 200, y: 200 } };
  equal("a line with both ends together cuts nothing", C.cells([dot]).length, 1);
  equal("a point-ended line toggles no colour", C.colorAt([dot], { x: 1, y: 1 }), 0);
  equal("a point-ended line cannot be grabbed", C.hitMotion(dot, { x: 200, y: 200 }), null);

  const edge = { p1: { x: 0, y: 0 }, p2: { x: 500, y: 0 } };
  equal("a line along the board edge cuts off nothing", C.cells([edge]).length, 1);

  const corner = { p1: { x: 0, y: 0 }, p2: { x: 500, y: 450 } };
  const cornerCells = C.cells([corner]);
  check("a corner-to-corner line halves the board", cornerCells.length === 2 &&
    near(cornerCells[0].area, cornerCells[1].area, 1e-6));
}

{
  // The largest spin: forty lines still tile the board with at most
  // 40*41/2 + 1 regions, and the split agrees with the second transcription.
  const s = C.start({ n: 40, rng: rng(8080) });
  const cells = C.cells(s.lines);
  const totalArea = cells.reduce((sum, c) => sum + c.area, 0);
  check("forty lines tile the board", near(totalArea, C.WIDTH * C.HEIGHT, 1e-3), `${cells.length} cells`);
  check("forty lines make at most 821 regions", cells.length <= (40 * 41) / 2 + 1, `${cells.length} cells`);
  check("forty lines match the independent split in cell count",
    cells.length === javaCells(s.lines).length, `${cells.length} cells`);
}

/* --------------------------------------------- 4. dragging and controls */

{
  const line = { p1: { x: 100, y: 0 }, p2: { x: 400, y: 450 } };
  const state = C.start({ n: 1 });
  state.lines = [line];
  const at = (t) => ({ x: line.p1.x + (line.p2.x - line.p1.x) * t, y: line.p1.y + (line.p2.y - line.p1.y) * t });
  equal("a grab near the first end rotates around the second", C.hitMotion(line, at(0.05)), "rotate1");
  equal("a grab near the second end rotates around the first", C.hitMotion(line, at(0.95)), "rotate2");
  equal("a grab in the middle slides the line", C.hitMotion(line, at(0.5)), "translate");
  equal("a grab far from the line takes hold of nothing", C.hitMotion(line, { x: 100, y: 300 }), null);

  const rotated = C.dragAt(state, 0, at(0.05));
  check("rotating keeps the far end fixed", near(rotated.lines[0].p2.x, 400) && near(rotated.lines[0].p2.y, 450));
  check("rotating keeps the chosen side of a test point",
    C.orientation(line.p1, line.p2, { x: 200, y: 200 }) ===
    C.orientation(rotated.lines[0].p1, rotated.lines[0].p2, { x: 200, y: 200 }));

  const slid = C.translate(state, 0, 40, 0);
  const before = { x: line.p2.x - line.p1.x, y: line.p2.y - line.p1.y };
  const after = { x: slid.lines[0].p2.x - slid.lines[0].p1.x, y: slid.lines[0].p2.y - slid.lines[0].p1.y };
  check("sliding preserves the direction of the line", near(before.x * after.y - before.y * after.x, 0, 1e-6));
  check("sliding keeps the chosen side of a test point",
    C.orientation(line.p1, line.p2, { x: 200, y: 200 }) ===
    C.orientation(slid.lines[0].p1, slid.lines[0].p2, { x: 200, y: 200 }));
}

{
  const r = rng(1234);
  const s = C.start({ n: 3, rng: r });
  equal("the spin cannot go below one line", C.setCount(s, 0, r).n, C.MIN_LINES);
  equal("the spin cannot go above forty lines", C.setCount(s, 99, r).n, C.MAX_LINES);
  equal("a blank spin leaves the count alone", C.setCount(s, NaN, r).n, 3);
  check("removing lines keeps the earlier ones",
    C.setCount(s, 2, r).lines.every((l, i) => sameLine(l, s.lines[i])));
  check("adding lines keeps the earlier ones",
    C.setCount(s, 7, r).lines.slice(0, 3).every((l, i) => sameLine(l, s.lines[i])));
  check("the selected line stays in range after shrinking",
    C.setCount(C.move(s, { type: "select", value: 19 }), 2, r).selected < 2);
  equal("selection wraps around", C.move(s, { type: "select", value: -1 }).selected, 2);
  equal("slide mode toggles", C.move(s, { type: "slide", value: true }).slide, true);
  equal("New picture keeps the count", C.move(s, { type: "new", rng: r }).n, 3);
  check("New picture keeps the numbering choice", (() => {
    const shown = C.move(s, { type: "showNames", value: true });
    return C.move(shown, { type: "new", rng: r }).showNames === true;
  })());
  check("the picture is done once a line has moved and an option changed", (() => {
    const moved = C.move(s, { type: "translate", dx: 5, dy: 0 });
    if (C.result(moved) !== null) return false;
    return C.result(C.move(moved, { type: "showNames", value: true })) === "done";
  })());
  check("changing only an option is not done yet", (() => {
    const shown = C.move(s, { type: "showNames", value: true });
    return C.result(shown) === null && C.result(C.move(shown, { type: "count", value: 5, rng: r })) === null;
  })());
  check("an end moved by the keys stays on the board", (() => {
    const q = C.moveEnd(s, 0, "p1", { x: 9999, y: -9999 });
    return [q.lines[0].p1, q.lines[0].p2].every((p) =>
      p.x >= -1e-6 && p.x <= 500 + 1e-6 && p.y >= -5 - 1e-6 && p.y <= 455 + 1e-6);
  })());
}

{
  // Squeeze never flips the chosen side, and the clipped segment of a line
  // has its ends on the board border with its midpoint on the line.
  const r = rng(60606);
  const centre = { x: 250, y: 225 };
  let kept = 0, total = 0, clipped = 0;
  for (let i = 0; i < 2000; i++) {
    const line = { p1: { x: r() * 500, y: r() * 450 }, p2: { x: r() * 500, y: r() * 450 } };
    if (Math.abs(C.sideValue(line, centre)) < 1e-9) continue;
    total++;
    const sq = C.squeeze(line);
    if (C.orientation(sq.p1, sq.p2, centre) === C.orientation(line.p1, line.p2, centre)) kept++;
    const seg = C.clippedSegment(line);
    if (seg) {
      const onBorder = seg.every((p) =>
        near(p.x, 0, 1e-6) || near(p.x, 500, 1e-6) || near(p.y, 0, 1e-6) || near(p.y, 450, 1e-6));
      const mid = { x: (seg[0].x + seg[1].x) / 2, y: (seg[0].y + seg[1].y) / 2 };
      if (onBorder && Math.abs(C.sideValue(line, mid)) < 1e-6) clipped++;
    }
  }
  check("squeeze keeps the chosen side", kept === total, `${kept}/${total}`);
  check("clipped segments end on the border and lie on the line", clipped === total, `${clipped}/${total}`);
  equal("a line missing the board has no clipped segment",
    C.clippedSegment({ p1: { x: -20, y: -10 }, p2: { x: 100, y: -10 } }), null);
}

done("two-color-coloring");
