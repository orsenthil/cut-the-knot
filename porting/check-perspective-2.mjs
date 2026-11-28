#!/usr/bin/env node
"use strict";

/*
 * Logic test for perspective-2/perspective-2-core.js.
 *
 *   node porting/check-perspective-2.mjs
 *
 * Four things are checked:
 *  1. the applet's opening position, its seven scrollbar defaults and ranges,
 *     its two draggable pictures, its options and its Reset, exactly as
 *     Perspective2Canvas/Perspective2Panel set them in the bytecode;
 *  2. the cut-the-knot page's only quantitative claims — that the two figures
 *     are the same size, that the far wall is a smaller projected rectangle —
 *     including the settings where the applet breaks the informal wording;
 *  3. a second, independent transcription of Draw(), DrawLeftWall,
 *     DrawRightWall, DrawFloor, DrawCeiling and GeoSDoub.Intersect, compared
 *     with the core over the seven sliders' endpoints and thousands of random
 *     configurations (every segment, not just a summary);
 *  4. the perspective ratios 0.85 and 0.9, Java integer division, the
 *     |det| < 1 parallel cut-off, and move/refusal/result edges.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perspective-2/perspective-2-core.js", "Perspective2Core");
const W = 360, H = 460, IW = 109, IH = 148;

/* ------------------------------------------------------------------ helpers */

const same = (a, b, tol = 1e-7) => {
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
};
const samePoint = (p, q, tol) => same(p.x, q.x, tol) && same(p.y, q.y, tol);
const sameSegments = (a, b) =>
  a.length === b.length && a.every((l, i) =>
    l.group === b[i].group && l.kind === b[i].kind &&
    samePoint(l.a, b[i].a) && samePoint(l.b, b[i].b));

/* -------------------------------- a second transcription, straight from javap */

/** Java's int division, written as the truncating operation it is. */
function jdiv(n, d) {
  const q = n / d;
  return q < 0 ? Math.ceil(q) : Math.floor(q);
}

/** GeoSDoub.Intersect, transcribed again from the class file. */
function crossLines(a, b, c, d) {
  const u = a.y - b.y;
  const v = b.x - a.x;
  const w = a.x * b.y - a.y * b.x;
  const u2 = c.y - d.y;
  const v2 = d.x - c.x;
  const w2 = c.x * d.y - c.y * d.x;
  const denominator = u * v2 - u2 * v;
  if (Math.abs(denominator) < 1) return { x: NaN, y: NaN };
  return {
    x: (v * w2 - v2 * w) / denominator,
    y: (w * u2 - w2 * u) / denominator,
  };
}

/** Perspective2Canvas.Draw's four locals, then its drawRect (as a box). */
function appletBox(s) {
  const cw = jdiv(W * s.RelSize, 100);
  const ch = jdiv(H * s.RelSize, 100);
  return {
    x: jdiv((W - cw) * s.XPos, 100),
    y: jdiv((H - ch) * s.YPos, 100),
    w: cw, h: ch,
  };
}

/** DrawLeftWall and DrawRightWall share this integer spoke block verbatim. */
function appletWallSpokes(out, X, Y, boxW, boxH, nwh) {
  for (const group of ["left", "right"]) {
    for (let i = 0; i <= nwh; i++) {
      const k = i === 0 ? -1 : 0;
      out.push({ group, kind: "spoke",
        a: { x: X + boxW, y: Y + jdiv(i * boxH, nwh + 1) + k },
        b: { x: W, y: jdiv(i * H, nwh + 1) + k } });
      out.push({ group, kind: "spoke",
        a: { x: X, y: Y + boxH - jdiv(i * boxH, nwh + 1) + k },
        b: { x: 0, y: H - jdiv(i * H, nwh + 1) + k } });
    }
  }
}

/** DrawLeftWall's Math.pow(0.85, ...) loop, following locals 7..27. */
function appletLeftRays(out, X, Y, boxW, boxH, nwh, nwv) {
  const ratio = 0.85;
  for (let side = 0; side < 2; side++) {
    const exponent = nwv + (side === 0 ? 1 : 0);
    let step = X / ((Math.pow(ratio, exponent) - 1) / (ratio - 1));
    let start = side === 0 ? 0 : -step / 2;
    let j = 0;
    while (start + step < X && j < (side === 0 ? nwv : nwv + 1)) {
      start += step;
      const A = { x: start, y: 0 }, B = { x: start, y: H };
      let m = 0;
      while (m < (side === 0 ? nwh + 1 : nwh)) {
        const t1 = side === 0 ? m + 1 : m + 2;
        const t2 = side === 0 ? m : m + 1;
        const p = crossLines(A, B,
          { x: 0, y: t1 * H / (nwh + 1) },
          { x: X, y: Y + t1 * boxH / (nwh + 1) + 1 });
        const q = crossLines(A, B,
          { x: 0, y: t2 * H / (nwh + 1) },
          { x: X, y: Y + t2 * boxH / (nwh + 1) + 1 });
        out.push({ group: "left", kind: "ray", a: p, b: q });
        m += 2;
      }
      step *= ratio;
      j++;
    }
  }
}

/** DrawRightWall's mirror-image loop. */
function appletRightRays(out, X, Y, boxW, boxH, nwh, nwv) {
  const ratio = 0.85;
  for (let side = 0; side < 2; side++) {
    const exponent = nwv + (side === 0 ? 1 : 0);
    let step = (W - X - boxW) / ((Math.pow(ratio, exponent) - 1) / (ratio - 1));
    let start = W + (side === 0 ? 0 : step / 2);
    let j = 0;
    while (start - step > X + boxW && j < (side === 0 ? nwv : nwv + 1)) {
      start -= step;
      const A = { x: start, y: 0 }, B = { x: start, y: H };
      let m = 0;
      while (m < (side === 0 ? nwh + 1 : nwh)) {
        const t1 = side === 0 ? m + 1 : m + 2;
        const t2 = side === 0 ? m : m + 1;
        const p = crossLines(A, B,
          { x: W, y: t1 * H / (nwh + 1) },
          { x: X + boxW, y: Y + t1 * boxH / (nwh + 1) });
        const q = crossLines(A, B,
          { x: W, y: t2 * H / (nwh + 1) },
          { x: X + boxW, y: Y + t2 * boxH / (nwh + 1) });
        out.push({ group: "right", kind: "ray", a: p, b: q });
        m += 2;
      }
      step *= ratio;
      j++;
    }
  }
}

/** DrawFloor and DrawCeiling, both their spokes and their 0.9 ray loops. */
function appletCaps(out, X, Y, boxW, boxH, ncf, ncfa) {
  for (let i = 0; i < ncf; i++) {
    const k = i === 0 ? -1 : 0;
    out.push({ group: "floor", kind: "spoke",
      a: { x: X + boxW - jdiv(i * boxW, ncf) + k, y: Y + boxH },
      b: { x: W - jdiv(i * W, ncf) + k, y: H } });
    out.push({ group: "ceiling", kind: "spoke",
      a: { x: jdiv(i * W, ncf) + k, y: 0 },
      b: { x: X + jdiv(i * boxW, ncf) + k, y: Y } });
  }
  const ratio = 0.9;
  const denom = (Math.pow(ratio, ncfa + 1) - 1) / (ratio - 1);

  let step = (H - Y - boxH) / denom;
  let y = H;
  const f0 = { x: 0, y: H - 1 }, f1 = { x: W - 1, y: H - 1 };
  const fw0 = { x: X, y: Y + boxH }, fw1 = { x: X + boxW, y: Y + boxH };
  for (let j = 0; j < ncfa; j++) {
    y -= step;
    const a = { x: 0, y }, b = { x: W, y };
    out.push({ group: "floor", kind: "ray",
      a: crossLines(f0, fw0, a, b), b: crossLines(f1, fw1, a, b) });
    step *= ratio;
  }

  step = Y / denom;
  y = 0;
  const c0 = { x: X, y: Y }, c1 = { x: X + boxW, y: Y };
  const e0 = { x: 0, y: 0 }, e1 = { x: W, y: 0 };
  for (let j = 0; j < ncfa; j++) {
    y += step;
    const a = { x: 0, y }, b = { x: W, y };
    out.push({ group: "ceiling", kind: "ray",
      a: crossLines(c0, e0, a, b), b: crossLines(c1, e1, a, b) });
    step *= ratio;
  }
}

/** The whole Perspective2Canvas.update picture, in its own transcription. */
function appletDraw(s) {
  const box = appletBox(s);
  const out = [];
  appletWallSpokes(out, box.x, box.y, box.w, box.h, s.NLinesWH);
  appletLeftRays(out, box.x, box.y, box.w, box.h, s.NLinesWH, s.NLinesWV);
  appletRightRays(out, box.x, box.y, box.w, box.h, s.NLinesWH, s.NLinesWV);
  appletCaps(out, box.x, box.y, box.w, box.h, s.NLinesCF, s.NLinesCFA);
  return {
    box,
    segments: out,
    figures: {
      near: { x: 10, y: H - IH - 1, w: IW, h: IH },
      far: { x: box.x - jdiv(IW, 2) + 10, y: box.y + box.h - IH + 30, w: IW, h: IH },
    },
  };
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the seven scrollbars start at the applet's values",
    C.OPTIONS.map((n) => s[n]), [10, 8, 3, 8, 60, 25, 10]);
  equal("the ranges are the Scrollbar constructor arguments",
    C.OPTIONS.map((n) => [C.RANGES[n].min, C.RANGES[n].max, C.RANGES[n].value]),
    [[0, 22, 10], [0, 22, 8], [1, 22, 3], [0, 22, 8], [0, 110, 60], [0, 110, 25], [0, 110, 10]]);
  equal("the far wall opens at X=194, Y=103, W=36, H=46",
    [C.farBox(s).x, C.farBox(s).y, C.farBox(s).w, C.farBox(s).h], [194, 103, 36, 46]);
  equal("the near picture opens at (10,311) and the far one at (150,31)",
    [s.near.x, s.near.y, s.far.x, s.far.y], [10, 311, 150, 31]);
  equal("the two pictures are the same 109x148 Toon.gif",
    [C.compute(s).figures.near.w, C.compute(s).figures.near.h,
      C.compute(s).figures.far.w, C.compute(s).figures.far.h], [IW, IH, IW, IH]);
  equal("seven knobs, two draggable figures and a reset are offered",
    C.legalMoves(s).map((m) => m.type + ":" + (m.name || "")),
    ["option:NLinesWH", "option:NLinesWV", "option:NLinesCF", "option:NLinesCFA",
      "option:XPos", "option:YPos", "option:RelSize", "figure:near", "figure:far", "reset:"]);
  check("an untouched picture has no result", C.result(s) === null && s.moves === 0 && !s.explored);
  check("unknown knobs, figures and non-finite points are refused",
    C.move(s, { type: "option", name: "Nope", value: 4 }) === null &&
    C.move(s, { type: "figure", name: "Nope", point: s.near }) === null &&
    C.move(s, { type: "figure", name: "near", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "unknown" }) === null);
  const slid = C.move(s, { type: "option", name: "NLinesWH", value: 99 });
  check("a knob above its maximum clamps to the scrollbar's maximum",
    slid && slid.NLinesWH === 22 && slid.XPos === s.XPos && slid.near.x === s.near.x);
  const slidDown = C.move(slid, { type: "option", name: "NLinesWH", value: -40 });
  check("a knob below its minimum clamps to the scrollbar's minimum",
    slidDown && slidDown.NLinesWH === 0 && slidDown.moves === 2);
  const dragged = C.move(s, { type: "figure", name: "far", point: { x: 9000, y: -20 } });
  check("a figure drag is clamped to the board and leaves the knobs alone",
    dragged && dragged.far.x === W && dragged.far.y === 0 && dragged.near.x === s.near.x &&
    dragged.RelSize === s.RelSize);
  const reset = C.move(dragged, { type: "reset" });
  check("Reset restores the opening knobs and figures and marks the play done",
    reset && C.OPTIONS.every((n) => reset[n] === C.start()[n]) &&
    reset.near.x === 10 && reset.far.x === 150 && C.result(reset) === "done");
}

/* -------------------------------------- 2. the page's claims and their edges */

{
  const s = C.start();
  const g = C.compute(s);
  check("the far wall is a smaller rectangle than the whole picture by default",
    g.box.w < W && g.box.h < H && g.box.x > 0 && g.box.y > 0);
  check("the far picture stands at the far wall, the near one at the bottom edge",
    g.figures.far.x + IW / 2 > g.box.x && g.figures.far.x + IW / 2 < g.box.x + g.box.w &&
    g.figures.near.y + IH === H - 1);   // the applet starts it one pixel above the foot
  check("the opening picture has no off-board intersections",
    g.counts.nan === 0 && g.segments.every((l) => C.finite(l.a) && C.finite(l.b)));
  equal("the spoke count follows 4*(NLinesWH+1) + 2*NLinesCF",
    [g.counts.spokes, g.segments.filter((l) => l.kind === "spoke").length],
    [4 * (s.NLinesWH + 1) + 2 * s.NLinesCF, 4 * (s.NLinesWH + 1) + 2 * s.NLinesCF]);

  // The page states no formula, only that equal-size objects can look different
  // on a perspective drawing. The logic test checks the parts of that wording
  // that can be measured: the figures never change size, and the "far" box is
  // smaller only for ordinary settings. RelSize=110 — allowed by the applet —
  // makes it larger than the canvas; the port keeps that quirk.
  const big = C.start({ RelSize: 110, XPos: 0, YPos: 0 });
  const bg = C.compute(big);
  check("equal figures stay exactly equal at every setting, including RelSize=110",
    [bg.figures.near.w, bg.figures.near.h, bg.figures.far.w, bg.figures.far.h].join() ===
      [IW, IH, IW, IH].join());
  check("at the applet's RelSize=110 the 'far' box is larger than the canvas",
    bg.box.w === 396 && bg.box.h === 506 && bg.box.w > W && bg.box.h > H);
  const edge = C.move(s, { type: "option", name: "RelSize", value: -5 });
  check("RelSize 0 collapses the far box but keeps both figures visible",
    edge.RelSize === 0 && C.farBox(edge).w === 0 && C.farBox(edge).h === 0 &&
    C.compute(edge).figures.near.w === IW);
  const nanCase = C.start({ RelSize: 10, XPos: 0, YPos: 0, NLinesWH: 0, NLinesCFA: 8 });
  check("parallel lines give NaN under the applet's |det| < 1 cut-off",
    C.compute(nanCase).counts.nan === 8 &&
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 0 }).x));

  // Java int division, not floating division, places the very first spoke
  // one pixel high: i=1 gives trunc(46/11)=4, not 4.1818...
  const firstSpoke = g.segments.find((l) => l.group === "left" && l.kind === "spoke");
  const secondSpoke = g.segments[2];
  check("the k=-1 quirk lifts only the first pair of wall spokes by a pixel",
    firstSpoke.a.y === 102 && firstSpoke.b.y === -1 &&
    secondSpoke.a.y === 107 && secondSpoke.b.y === 41);
  check("idiv truncates toward zero like Java int division",
    C.idiv(46, 11) === 4 && C.idiv(-46, 11) === -4 && C.idiv(109, 2) === 54);

  // The two ray families crowd together geometrically; the ratio is in the
  // step size the applet multiplies after each row.
  const wallSteps = [...new Set(g.segments.filter((l) => l.group === "left" && l.kind === "ray")
    .map((l) => l.step))].sort((a, b) => b - a);
  const capSteps = [...new Set(g.segments.filter((l) => l.group === "floor" && l.kind === "ray")
    .map((l) => l.step))].sort((a, b) => b - a);
  // Two interleaved families (one from either side) share this set of steps,
  // so the next member of each family is 0.85 times the previous one.
  const linkedWallSteps = wallSteps.slice(0, -1).filter((v) =>
    wallSteps.some((u) => same(u / v, C.WALL_RATIO))).length;
  check("wall rays close in by a factor 0.85", wallSteps.length >= 10 &&
    linkedWallSteps >= wallSteps.length - 3,
    `${linkedWallSteps} of ${wallSteps.length} steps have a 0.85 successor`);
  check("floor rays close in by a factor 0.9", capSteps.length >= 3 &&
    capSteps.slice(1).every((v, i) => same(v / capSteps[i], C.FLOOR_RATIO)));
  check("the geometric denominators stay finite and non-negative",
    [0, 1, 8, 22].every((n) =>
      Number.isFinite(C.wallDenominator(n, 0)) && C.wallDenominator(n, 0) >= 0 &&
      Number.isFinite(C.wallDenominator(n, 1)) && C.wallDenominator(n, 1) >= 0 &&
      Number.isFinite(C.capDenominator(n)) && C.capDenominator(n) > 0));
  check("compute is pure and repeatable",
    JSON.stringify(C.compute(s)) === JSON.stringify(C.compute(s)) &&
    s.moves === 0 && s.explored === false);
}

/* ------------------------ 3. the core against a second transcription of javap */

{
  const next = rng(20261128);
  const rnd = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  let compared = 0;

  // All seven sliders at both ends, one at a time and then all at once.
  const edges = [];
  for (const name of C.OPTIONS) {
    const r = C.RANGES[name];
    // Start each edge state properly so the far picture follows its new box.
    edges.push(C.start({ [name]: r.min }), C.start({ [name]: r.max }));
  }
  edges.push(C.start({ NLinesWH: 22, NLinesWV: 22, NLinesCF: 22, NLinesCFA: 22, XPos: 110, YPos: 110, RelSize: 110 }));
  edges.push(C.start({ NLinesWH: 0, NLinesWV: 0, NLinesCF: 1, NLinesCFA: 0, XPos: 0, YPos: 0, RelSize: 0 }));

  // The full cross of the interesting values of each knob, then random ones.
  const grid = {
    NLinesWH: [0, 1, 2, 10, 22], NLinesWV: [0, 1, 8, 22],
    NLinesCF: [1, 3, 22], NLinesCFA: [0, 8, 22],
    XPos: [0, 25, 60, 110], YPos: [0, 25, 110], RelSize: [0, 10, 25, 110],
  };
  const keys = Object.keys(grid);
  let bad = null;
  const compare = (s) => {
    const got = C.compute(s), want = appletDraw(s);
    compared++;
    if (!bad && (!samePoint(got.box, want.box) ||
        !samePoint(got.figures.near, want.figures.near) ||
        !samePoint(got.figures.far, want.figures.far) ||
        !sameSegments(got.segments, want.segments))) {
      bad = s;
    }
  };
  for (const s of edges) compare(s);
  // Walk the grid with a mixed-radix counter: 5*4*3*3*4*3*4 = 8640 pictures.
  const total = keys.reduce((n, k) => n * grid[k].length, 1);
  for (let index = 0; index < total; index++) {
    let rest = index;
    const opts = {};
    for (const k of keys) {
      opts[k] = grid[k][rest % grid[k].length];
      rest = Math.floor(rest / grid[k].length);
    }
    compare(C.start(opts));
  }
  for (let k = 0; k < 4000; k++) {
    compare(C.start({
      NLinesWH: rnd(0, 22), NLinesWV: rnd(0, 22),
      NLinesCF: rnd(1, 22), NLinesCFA: rnd(0, 22),
      XPos: rnd(0, 110), YPos: rnd(0, 110), RelSize: rnd(0, 110),
    }));
  }
  check("every segment matches the applet's four draw methods",
    !bad && compared === total + edges.length + 4000,
    bad ? `first mismatch at ${JSON.stringify(bad)}` : `${compared} pictures compared`);

  // Drag transcription: SimpleMoveablePic puts the picture's top-left at the
  // pointer; both figures are clamped to the board by the port.
  let drags = 0;
  for (let k = 0; k < 2000; k++) {
    const s = C.start({
      NLinesWH: rnd(0, 22), NLinesWV: rnd(0, 22),
      NLinesCF: rnd(1, 22), NLinesCFA: rnd(0, 22),
      XPos: rnd(0, 110), YPos: rnd(0, 110), RelSize: rnd(0, 110),
    });
    const name = k % 2 ? "near" : "far";
    const target = { x: rnd(-30, 390), y: rnd(-30, 490) };
    const got = C.move(s, { type: "figure", name, point: target });
    const want = {
      x: Math.min(W, Math.max(0, target.x)),
      y: Math.min(H, Math.max(0, target.y)),
    };
    if (!got || !samePoint(got[name], want) || got.moves !== 1 || !got.explored) {
      check("a figure drag follows the pointer", false, `sample ${k}`);
      break;
    }
    drags++;
  }
  check("every figure drag puts its top-left at the pointer", drags === 2000, `${drags} drags`);
}

done("perspective-2");
