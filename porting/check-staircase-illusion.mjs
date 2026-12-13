#!/usr/bin/env node
"use strict";

/*
 * Logic test for staircase-illusion/staircase-illusion-core.js.
 *
 * What is checked:
 *
 *   1. The opening picture and every option range are the applet's own: six
 *      scroll bars 0..200 shown as 0..2 (the applet divides by 100), the step
 *      spinner 1..10, three exclusive shadings, and the initial values
 *      A1 = B1 = A2 = B2 = C = E = 1, N = 5, no shading.
 *   2. A second, independent transcription of StaircaseIllusonCanvas's
 *      Draw()/DrawPara()/DrawFatLine1()/DrawFatLine2(), written from javap
 *      output with Java's truncating int arithmetic, agrees with the core over
 *      the whole parameter space: every value of every slider, every N, every
 *      shading, several canvas sizes, a grid through all six sliders at once
 *      and random states. It compares the integer metrics, every corner of
 *      every face, which faces are filled and which tone they get, the inset
 *      fill polygon and the twenty one-pixel lines that make each fat edge.
 *   3. What the picture is, measured: every face is a parallelogram; each
 *      face shares its long edge with the next; the two boundary zigzags are
 *      translates of each other; the step repeats every two faces; reading the
 *      ribbon from the far end with the steps reversed gives exactly the same
 *      faces (the "two angles" the page describes); faces never overlap; at
 *      the starting settings no edge is horizontal or vertical and no corner
 *      is a right angle.
 *   4. The shading: the outline is identical in all three modes, Shade #1 and
 *      Shade #2 fill complementary faces, and "No shade" fills none.
 *   5. The applet centres the staircase horizontally and vertically, and the
 *      whole ribbon stays inside the bounds implied by its own metrics.
 *   6. Degenerate settings (everything zero, C = 0, E = 0, a huge N) still
 *      give finite numbers, and the option clamps and the "done" result work.
 *
 * The page's claim that staring makes your perception shift is about your
 * eyes, not about the code: what the test can check is that the drawing
 * really has two consistent readings and no depth clue that would rule one
 * out. That is what section 3 does; the maths section says so plainly.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("staircase-illusion/staircase-illusion-core.js", "StaircaseIllusionCore");

/* ---------------------------------------------------------------------- */
/* The applet's drawing, transcribed a second time from javap output.       */
/* Names and order follow StaircaseIllusonCanvas: Draw, DrawPara,           */
/* DrawFatLine1, DrawFatLine2. Java ints use Math.trunc for both (int)      */
/* casts and int division, which truncate toward zero.                     */
/* ---------------------------------------------------------------------- */

function Polygon() {
  this.points = [];
  this.addPoint = function (x, y) { this.points.push({ x: x, y: y }); };
}

function Graphics2DRecorder() {
  this.foreground = "black";
  this.color = "black";
  this.lines = [];
  this.fills = [];
  this.lastPolygon = null;
  this.setColor = function (c) { this.color = c; };
  this.drawLine = function (x1, y1, x2, y2) {
    this.lines.push({ x1: x1, y1: y1, x2: x2, y2: y2, color: this.color });
  };
  this.fillPolygon = function (poly) {
    this.fills.push({ points: poly.points.slice(), color: this.color });
  };
}

function DrawFatLine1(g, x1, y1, x2, y2) {
  const t = 5;
  const off = Math.trunc((t - 1) / 2);
  for (let i = 0; i < t; i++) g.drawLine(x1 + i - off, y1, x2 + i - off, y2);
  return off;
}

function DrawFatLine2(g, x1, y1, x2, y2) {
  const t = 5;
  const off = Math.trunc((t - 1) / 2);
  for (let i = 0; i < t; i++) g.drawLine(x1, y1 + i - off, x2, y2 + i - off);
  return off;
}

function DrawPara(g, p, dx, dy, w, h, col, fill) {
  g.setColor(g.foreground);
  const r = DrawFatLine1(g, p.x, p.y, p.x + dx, p.y + dy);
  const poly = new Polygon();
  poly.addPoint(p.x + r, p.y);
  poly.addPoint(p.x + dx + r, p.y + dy);
  poly.addPoint(p.x + dx + w - r, p.y + dy + h);
  poly.addPoint(p.x + w - r, p.y + h);
  g.lastPolygon = poly.points;
  g.setColor(col);
  if (fill) g.fillPolygon(poly);
  g.setColor(g.foreground);
  DrawFatLine2(g, p.x + dx, p.y + dy, p.x + dx + w, p.y + dy + h);
  DrawFatLine1(g, p.x + dx + w, p.y + dy + h, p.x + w, p.y + h);
  DrawFatLine2(g, p.x + w, p.y + h, p.x, p.y);
  p.x += dx;
  p.y += dy;
  return p;
}

/** The applet's Draw() as a data record: metrics plus one record per face. */
function appletDraw(state, width, height) {
  const W = Math.trunc(width);
  const H = Math.trunc(height);
  const g = new Graphics2DRecorder();
  const m = Math.min(W, H);
  const a1 = Math.trunc((m * state.A1) / 80.0);
  const b1 = Math.trunc((m * state.B1) / 20.0);
  const a2 = Math.trunc((m * state.A2) / 40.0);
  const b2 = Math.trunc((m * state.B2) / 20.0);
  const c = Math.trunc((W * state.C) / 2.0);
  const e = Math.trunc((W * state.E) / 10.0);
  const x0 = Math.trunc((W - state.N * (b2 + a1) - c) / 2);
  const y0 = Math.trunc((H - state.N * (b1 + a2) + e) / 2);
  g.setColor(g.foreground);
  const p = { x: x0, y: y0 };
  const quads = [];
  for (let i = 0; i < state.N; i++) {
    for (let k = 0; k < 2; k++) {
      const at = { x: p.x, y: p.y };
      const dx = k === 0 ? a1 : b2;
      const dy = k === 0 ? b1 : a2;
      const linesFrom = g.lines.length;
      const fillsFrom = g.fills.length;
      DrawPara(g, p, dx, dy, c, -e,
        state.shade === 1 ? (k === 0 ? "gray" : "lightGray") : (k === 0 ? "lightGray" : "gray"),
        state.shade > 0);
      quads.push({
        p: at, dx: dx, dy: dy, w: c, h: -e,
        fill: g.fills.length > fillsFrom ? g.fills[g.fills.length - 1].color : null,
        polygon: g.lastPolygon,
        lines: g.lines.slice(linesFrom),
      });
    }
  }
  return {
    metrics: { width: W, height: H, m: m, a1: a1, b1: b1, a2: a2, b2: b2, c: c, e: e, x0: x0, y0: y0 },
    quads: quads,
  };
}

const samePoint = (a, b) => a.x === b.x && a.y === b.y;

/**
 * Compares the core's layout with the transcription for one state and canvas.
 * Returns null when they agree, else a short description of the first
 * difference. It also checks the transcription against its own edges: each of
 * the four fat edges must be five one-pixel lines offset -2..2, in x for
 * DrawFatLine1 and in y for DrawFatLine2, and the fill polygon must be the
 * face inset by r = 2 in x.
 */
function compareLayout(state, W, H) {
  const mine = C.layout(state, W, H);
  const app = appletDraw(state, W, H);
  const mk = mine.metrics, ak = app.metrics;
  const metricNames = ["width", "height", "m", "a1", "b1", "a2", "b2", "c", "e", "x0", "y0"];
  for (let i = 0; i < metricNames.length; i++) {
    const k = metricNames[i];
    if (mk[k] !== ak[k]) return "metric " + k + ": core " + mk[k] + " but applet " + ak[k];
  }
  if (mine.quads.length !== app.quads.length) return "face count";
  for (let i = 0; i < app.quads.length; i++) {
    const q = app.quads[i], mq = mine.quads[i];
    if (mq.index !== i) return "face " + i + " index";
    const corners = [
      { x: q.p.x, y: q.p.y },
      { x: q.p.x + q.dx, y: q.p.y + q.dy },
      { x: q.p.x + q.dx + q.w, y: q.p.y + q.dy + q.h },
      { x: q.p.x + q.w, y: q.p.y + q.h },
    ];
    for (let k = 0; k < 4; k++) {
      if (!samePoint(corners[k], mq.points[k])) return "face " + i + " corner " + k;
    }
    const expectedTone = q.fill === null ? "none" : q.fill === "gray" ? "dark" : "light";
    if (mq.tone !== expectedTone) return "face " + i + " tone " + mq.tone + " but applet " + expectedTone;
    const r = 2;
    const inset = [
      { x: q.p.x + r, y: q.p.y },
      { x: q.p.x + q.dx + r, y: q.p.y + q.dy },
      { x: q.p.x + q.dx + q.w - r, y: q.p.y + q.dy + q.h },
      { x: q.p.x + q.w - r, y: q.p.y + q.h },
    ];
    if (!q.polygon) return "face " + i + " has no fill polygon";
    for (let k = 0; k < 4; k++) {
      if (!samePoint(inset[k], q.polygon[k])) return "face " + i + " fill polygon corner " + k;
    }
    if (q.lines.length !== 20) return "face " + i + " has " + q.lines.length + " fat lines, not 20";
    const edges = [
      { x1: q.p.x, y1: q.p.y, x2: q.p.x + q.dx, y2: q.p.y + q.dy, axis: "x" },
      { x1: q.p.x + q.dx, y1: q.p.y + q.dy, x2: q.p.x + q.dx + q.w, y2: q.p.y + q.dy + q.h, axis: "y" },
      { x1: q.p.x + q.dx + q.w, y1: q.p.y + q.dy + q.h, x2: q.p.x + q.w, y2: q.p.y + q.h, axis: "x" },
      { x1: q.p.x + q.w, y1: q.p.y + q.h, x2: q.p.x, y2: q.p.y, axis: "y" },
    ];
    for (let e = 0; e < 4; e++) {
      for (let k = 0; k < 5; k++) {
        const line = q.lines[e * 5 + k];
        const off = k - 2;
        if (edges[e].axis === "x") {
          if (line.x1 !== edges[e].x1 + off || line.x2 !== edges[e].x2 + off ||
              line.y1 !== edges[e].y1 || line.y2 !== edges[e].y2) {
            return "face " + i + " fat line " + e + "/" + k;
          }
        } else if (line.x1 !== edges[e].x1 || line.x2 !== edges[e].x2 ||
                   line.y1 !== edges[e].y1 + off || line.y2 !== edges[e].y2 + off) {
          return "face " + i + " fat line " + e + "/" + k;
        }
      }
    }
  }
  return null;
}

/* ------------------------------------------------- 1. opening and options */

{
  const s = C.start();
  equal("the applet's six scroll bars start at 1.00", [s.A1, s.B1, s.A2, s.B2, s.C, s.E], [1, 1, 1, 1, 1, 1]);
  equal("the step spinner starts at 5", s.N, 5);
  equal("no shading is chosen at first", s.shade, 0);
  equal("nothing has been explored yet", C.result(s), null);
  equal("changing an option marks the picture explored", C.result(C.withOption(s, "N", 7)), "done");
  equal("the scroll bars run 0 to 2", [C.LIMITS.A1.min, C.LIMITS.A1.max], [0, 2]);
  equal("the spinner runs 1 to 10", [C.LIMITS.N.min, C.LIMITS.N.max], [1, 10]);
  equal("all six scroll bars share one range", C.SLIDERS.every((n) => C.LIMITS[n].max === 2 && C.LIMITS[n].min === 0), true);
  equal("a slider stops at 0", C.withOption(s, "A1", -5).A1, 0);
  equal("a slider stops at 2", C.withOption(s, "B2", 9).B2, 2);
  equal("the spinner stops at 10", C.withOption(s, "N", 99).N, 10);
  equal("the spinner stops at 1", C.withOption(s, "N", -4).N, 1);
  equal("the spinner is whole", C.withOption(s, "N", 6.8).N, 6);
  equal("shading stops at 2", C.withOption(s, "shade", 9).shade, 2);
  equal("shading stops at 0", C.withOption(s, "shade", -2).shade, 0);
  equal("an unknown option changes nothing", C.withOption(s, "Z", 3), s);
  const r = C.reset(C.withOption(s, "C", 1.5));
  equal("reset restores the start", [r.A1, r.B1, r.A2, r.B2, r.C, r.E, r.N, r.shade], [1, 1, 1, 1, 1, 1, 5, 0]);
}

/* ---------------------- 2. the core against the applet, transcribed twice */

const sizes = [[460, 460], [400, 300], [300, 300], [200, 150], [375, 600], [1000, 800]];
let cases = 0;
let mismatches = 0;
let firstMismatch = null;
function run(state, W, H) {
  cases++;
  const err = compareLayout(state, W, H);
  if (err) {
    mismatches++;
    if (!firstMismatch) {
      firstMismatch = err + " for " + JSON.stringify({
        A1: state.A1, B1: state.B1, A2: state.A2, B2: state.B2, C: state.C, E: state.E,
        N: state.N, shade: state.shade,
      }) + " on " + W + "x" + H;
    }
  }
}

/* every value of every slider, every N, every shading, on two canvas sizes */
for (const [W, H] of [[460, 460], [400, 300]]) {
  for (const name of C.SLIDERS) {
    for (let v = 0; v <= 200; v++) {
      for (let n = 1; n <= 10; n++) {
        for (let shade = 0; shade <= 2; shade++) {
          const opts = { N: n, shade: shade };
          opts[name] = v / 100;
          run(C.start(opts), W, H);
        }
      }
    }
  }
}

/* a grid through all six sliders at once, on every size */
for (const [W, H] of sizes) {
  for (const A1 of [0, 1, 2]) for (const B1 of [0, 1, 2]) for (const A2 of [0, 1, 2]) {
    for (const B2 of [0, 1, 2]) for (const Cv of [0, 1, 2]) for (const Ev of [0, 1, 2]) {
      for (const n of [1, 5, 10]) {
        for (let shade = 0; shade <= 2; shade++) {
          run(C.start({ A1: A1, B1: B1, A2: A2, B2: B2, C: Cv, E: Ev, N: n, shade: shade }), W, H);
        }
      }
    }
  }
}

/* random states, including non-integer slider values */
const random = rng(20261212);
for (let i = 0; i < 3000; i++) {
  const opts = {};
  for (const name of C.SLIDERS) opts[name] = Math.round(random() * 200) / 100;
  opts.N = 1 + Math.floor(random() * 10);
  opts.shade = Math.floor(random() * 3);
  run(C.start(opts), 100 + Math.floor(random() * 900), 100 + Math.floor(random() * 900));
}

equal("the second transcription agrees with the core everywhere (" + cases + " layouts)", mismatches, 0);
if (firstMismatch) console.error("  first mismatch: " + firstMismatch);

/* ------------------------------- 3. what the picture is, measured */

{
  const s = C.start();
  const L = C.layout(s, 460, 460);
  const m = L.metrics;
  equal("the applet's own numbers at the start", [m.a1, m.b1, m.a2, m.b2, m.c, m.e, m.x0, m.y0],
    [5, 23, 11, 23, 230, 46, 45, 168]);

  let notPara = 0, notShared = 0, notPeriod = 0, outOfBounds = 0, badMargins = 0;
  function measure(state, W, H) {
    const lay = C.layout(state, W, H);
    const k = lay.metrics;
    const span = state.N * (k.a1 + k.b2) + k.c;
    const rise = state.N * (k.b1 + k.a2);
    if (Math.abs(k.x0 - (W - span - k.x0)) > 1) badMargins++;
    if (Math.abs((k.y0 - k.e) - (H - k.y0 - rise)) > 1) badMargins++;
    const q = lay.quads;
    for (let i = 0; i < q.length; i++) {
      const [p0, p1, p2, p3] = q[i].points;
      const d = { x: p1.x - p0.x, y: p1.y - p0.y };
      const w = { x: p3.x - p0.x, y: p3.y - p0.y };
      if (p2.x - p1.x !== w.x || p2.y - p1.y !== w.y || p3.x - p2.x !== -d.x || p3.y - p2.y !== -d.y) notPara++;
      for (const p of q[i].points) {
        if (p.x < k.x0 || p.x > k.x0 + span || p.y < k.y0 - k.e || p.y > k.y0 + rise) outOfBounds++;
      }
      if (i > 0) {
        const prev = q[i - 1].points;
        if (prev[1].x !== p0.x || prev[1].y !== p0.y || prev[2].x !== p3.x || prev[2].y !== p3.y) notShared++;
      }
      if (i > 1) {
        const before = q[i - 2].points[0];
        const step = { x: k.a1 + k.b2, y: k.b1 + k.a2 };
        if (p0.x - before.x !== step.x || p0.y - before.y !== step.y) notPeriod++;
      }
    }
  }
  const grid = [0, 1, 2];
  for (const A1 of grid) for (const B1 of grid) for (const A2 of grid) for (const B2 of grid) {
    for (const Cv of grid) for (const Ev of grid) {
      for (const n of [1, 2, 5, 10]) measure(C.start({ A1: A1, B1: B1, A2: A2, B2: B2, C: Cv, E: Ev, N: n }), 460, 460);
    }
  }
  equal("every face is a parallelogram", notPara, 0);
  equal("each face shares its long edge with the next", notShared, 0);
  equal("the steps repeat every two faces", notPeriod, 0);
  equal("the ribbon stays inside its own bounds", outOfBounds, 0);
  equal("the applet centres the ribbon to within one pixel", badMargins, 0);

  /* Reading the ribbon from the far end with the steps reversed rebuilds
   * exactly the same faces: that is what "seen from two angles" means. */
  let reversalBad = 0;
  const key = (pts) => pts.map((p) => p.x + "," + p.y).sort().join(" ");
  for (const A1 of grid) for (const B2 of grid) for (const Cv of grid) for (const Ev of grid) {
    for (const n of [1, 3, 10]) {
      const lay = C.layout(C.start({ A1: A1, B2: B2, C: Cv, E: Ev, N: n }), 460, 460);
      const forward = lay.quads.map((q) => key(q.points)).sort();
      const backward = [];
      let p = { x: lay.end.x, y: lay.end.y };
      for (let i = lay.quads.length - 1; i >= 0; i--) {
        const pts = lay.quads[i].points;
        const d = { x: pts[1].x - pts[0].x, y: pts[1].y - pts[0].y };
        const w = { x: pts[3].x - pts[0].x, y: pts[3].y - pts[0].y };
        backward.push(key([
          p, { x: p.x - d.x, y: p.y - d.y },
          { x: p.x - d.x + w.x, y: p.y - d.y + w.y }, { x: p.x + w.x, y: p.y + w.y },
        ]));
        p = { x: p.x - d.x, y: p.y - d.y };
      }
      backward.sort();
      if (forward.join("|") !== backward.join("|")) reversalBad++;
    }
  }
  equal("reading from the far end swaps the two steps and finds the same faces", reversalBad, 0);

  /* No face overlaps another, over the whole 3^6 slider grid. */
  function axes(poly) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ex = b.x - a.x, ey = b.y - a.y, len = Math.hypot(ex, ey) || 1;
      out.push({ x: -ey / len, y: ex / len });
    }
    return out;
  }
  function spans(poly, ax) {
    let lo = Infinity, hi = -Infinity;
    for (const p of poly) {
      const d = p.x * ax.x + p.y * ax.y;
      if (d < lo) lo = d;
      if (d > hi) hi = d;
    }
    return [lo, hi];
  }
  function overlap(a, b) {
    const axs = axes(a).concat(axes(b));
    for (const ax of axs) {
      const sa = spans(a, ax), sb = spans(b, ax);
      if (sa[1] <= sb[0] + 1e-9 || sb[1] <= sa[0] + 1e-9) return false;
    }
    return true;
  }
  let overlaps = 0;
  for (const A1 of grid) for (const B1 of grid) for (const A2 of grid) for (const B2 of grid) {
    for (const Cv of grid) for (const Ev of grid) {
      const lay = C.layout(C.start({ A1: A1, B1: B1, A2: A2, B2: B2, C: Cv, E: Ev, N: 10 }), 460, 460);
      for (let i = 0; i < lay.quads.length; i++) {
        for (let j = i + 1; j < lay.quads.length; j++) {
          if (overlap(lay.quads[i].points, lay.quads[j].points)) overlaps++;
        }
      }
    }
  }
  equal("no two faces overlap, even at the extremes with ten steps", overlaps, 0);

  /* No depth clue at the starting settings: no right angles, no flat edges. */
  let rightAngles = 0, flatEdges = 0;
  for (const q of L.quads) {
    for (let i = 0; i < 4; i++) {
      const a = q.points[i], b = q.points[(i + 1) % 4], c2 = q.points[(i + 2) % 4];
      const e1 = { x: b.x - a.x, y: b.y - a.y };
      const e2 = { x: c2.x - b.x, y: c2.y - b.y };
      if (e1.x * e2.x + e1.y * e2.y === 0) rightAngles++;
      if (e1.x === 0 || e1.y === 0) flatEdges++;
    }
  }
  equal("no corner of the starting picture is a right angle", rightAngles, 0);
  equal("no edge of the starting picture is horizontal or vertical", flatEdges, 0);
}

/* ----------------------------------------------- 4. what the shading does */

{
  const s = C.start();
  const none = C.layout(C.withOption(s, "shade", 0), 460, 460).quads;
  const one = C.layout(C.withOption(s, "shade", 1), 460, 460).quads;
  const two = C.layout(C.withOption(s, "shade", 2), 460, 460).quads;
  equal("No shade leaves every face empty", none.every((q) => q.tone === "none"), true);
  equal("Shade #1 fills every face", one.every((q) => q.tone !== "none"), true);
  equal("the outline does not change with the shading",
    JSON.stringify(one.map((q) => q.points)) === JSON.stringify(two.map((q) => q.points)) &&
    JSON.stringify(one.map((q) => q.points)) === JSON.stringify(none.map((q) => q.points)), true);
  equal("Shade #1 and Shade #2 darken opposite faces",
    one.every((q, i) => (q.tone === "dark") === (two[i].tone === "light")), true);
  equal("the darker faces alternate", one.every((q, i) => (q.tone === "dark") === (i % 2 === 0)), true);
}

/* ------------------------------- 5. degenerate settings and real numbers */

{
  const zero = C.start({ A1: 0, B1: 0, A2: 0, B2: 0, C: 0, E: 0, N: 10 });
  const lay = C.layout(zero, 460, 460);
  check("everything at zero still gives finite faces",
    lay.quads.every((q) => q.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))));
  const flatC = C.layout(C.start({ C: 0, E: 2, N: 10 }), 460, 460);
  check("C = 0 makes every long edge vertical",
    flatC.quads.every((q) => q.points[3].x === q.points[0].x));
  const flatE = C.layout(C.start({ E: 0, C: 2, N: 10 }), 460, 460);
  check("E = 0 makes every long edge horizontal",
    flatE.quads.every((q) => q.points[3].y === q.points[0].y));
  const tiny = C.layout(C.start(), 1, 1);
  check("a one-pixel canvas still gives finite numbers",
    tiny.quads.every((q) => q.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))));
  const big = C.layout(C.start({ N: 10 }), 4000, 4000);
  equal("ten steps give twenty faces", big.quads.length, 20);
}

done("staircase-illusion");
