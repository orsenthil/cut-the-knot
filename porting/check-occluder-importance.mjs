#!/usr/bin/env node
"use strict";

/*
 * Logic test for occluder-importance/occluder-importance-core.js.
 *
 *   node porting/check-occluder-importance.mjs
 *
 * The live page (checked 28 November 2026) embeds OccluderImportance at
 * https://www.cut-the-knot.org/Curriculum/Geometry/OccluderImportance.shtml
 * and claims that occluders coloured like the background practically
 * disappear, so the object loses its identity and only pieces of line
 * segments are seen; without occluders the segments "appropriate their
 * endpoints" (motion binding). Both statements are about perception: the
 * test keeps them verbatim and does not pretend to measure them.
 *
 * The geometric substrate is compared with a second, literal transcription
 * of reset/CreateNGon/CreateNGonOccluder/DrawObject/SetOccludingColor from
 * javap bytecode, over all 4 rotating shapes x 4 occluder shapes x 81 side
 * sizes x 100 animation frames (129,600 configurations), all 4x4x81 inradius
 * values, all 106 shade settings on three backgrounds, and 4,000 further
 * random configurations. The page's claims are checked where coordinates
 * can check them: the shape never changes, the occluders never move, and
 * shade 0 makes the occluders exactly the background colour.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("occluder-importance/occluder-importance-core.js", "OccluderImportanceCore");

const W = C.VIEW.width, H = C.VIEW.height;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const samePoint = (a, b) => near(a.x, b.x) && near(a.y, b.y);
const samePoints = (a, b) => a.length === b.length && a.every((p, i) => samePoint(p, b[i]));
const sameRows = (a, b) => a.length === b.length && a.every((row, i) => samePoints(row, b[i]));
const shapes = [0, 1, 2, 3];

/* -------------------- a second transcription, straight from the bytecode */

/** reset()'s tableswitch for RotShape / OccluderShape, then CreateNGon's n/m. */
function javapSides(code) {
  switch (code) {
    case 0: return 4; // square
    case 1: return 3; // triangle
    case 2: return 6; // hexagon
    case 3: return 5; // pentagon
    default: return null;
  }
}

/** reset(): centre = (W/2,H/2), except the triangle at (9W/16, H/2). */
function javapCenter(rotShape) {
  if (rotShape === 1) return { x: Math.trunc((W * 9) / 16), y: Math.trunc(H / 2) };
  return { x: Math.trunc(W / 2), y: Math.trunc(H / 2) };
}

/**
 * CreateNGon + CreateNGonOccluder, offsets 0-165: each point is
 *   anchor + Side * cos/sin(π/m + 2πk/m + 2πi/n).
 */
function javapPicture(st) {
  const n = javapSides(st.rotShape);
  const m = javapSides(st.occluderShape);
  const c = javapCenter(st.rotShape);
  const r = Math.trunc(Math.min(W, H) / 3);
  const fixed = [];
  for (let i = 0; i < n; i++) {
    const theta = Math.PI / n + (2 * Math.PI * i) / n;
    fixed.push({ x: c.x + r * Math.cos(theta), y: c.y + r * Math.sin(theta) });
  }
  const occ = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let k = 0; k < m; k++) {
      const theta = Math.PI / m + (2 * Math.PI * k) / m + (2 * Math.PI * i) / n;
      row.push({ x: fixed[i].x + st.side * Math.cos(theta), y: fixed[i].y + st.side * Math.sin(theta) });
    }
    occ.push(row);
  }
  /*
   * GeoSDoub.Dist(Fixed[0], line through Occluder[0][0..1]) is the apothem
   * of a regular m-gon, Side*cos(π/m); for Side=0 the bytecode's
   * SqDist < 0.1 branch returns 0. DrawObject subtracts 5.
   */
  const inr = st.side === 0 ? -5 : st.side * Math.cos(Math.PI / m) - 5;
  const phi = (st.frame * 2 * Math.PI) / 100;
  const dx = inr * Math.cos(phi), dy = inr * Math.sin(phi);
  const object = fixed.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  return { center: c, radius: r, fixed, occ, inr, phi, dx, dy, object };
}

/** SetOccludingColor(float), offsets 0-91, one float multiplication at a time. */
function javapMix(shade, dark, background) {
  const f = Math.fround(shade / 100);
  const one = Math.fround(1 - f);
  const red = Math.trunc(Math.fround(Math.fround(Math.fround(f * dark.r) +
    Math.fround(Math.fround(one * background.r)))));
  const green = Math.trunc(Math.fround(Math.fround(Math.fround(f * dark.g) +
    Math.fround(Math.fround(one * background.g)))));
  const blue = Math.trunc(Math.fround(Math.fround(Math.fround(f * dark.b) +
    Math.fround(Math.fround(one * background.b)))));
  // java.awt.Color(int,int,int) clamps each channel into 0..255.
  const clamp = (v) => Math.max(0, Math.min(255, v));
  return { r: clamp(red), g: clamp(green), b: clamp(blue) };
}

function javapShade(shade, backgroundHex) {
  const n = parseInt(backgroundHex.replace("#", ""), 16);
  return javapMix(shade, C.DARK_GREEN, { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 });
}

function samePicture(st) {
  const mine = C.geometry(st);
  const theirs = javapPicture(st);
  return samePoint(mine.center, theirs.center) && mine.radius === theirs.radius &&
    samePoints(mine.fixed, theirs.fixed) && sameRows(mine.occluders, theirs.occ) &&
    near(mine.inradius, theirs.inr) && near(mine.angle, theirs.phi) &&
    near(mine.offset.x, theirs.dx) && near(mine.offset.y, theirs.dy) &&
    samePoints(mine.object, theirs.object);
}

/* -------------------------------------- 1. page parameters and the controls */

{
  equal("the live page's colours parse as black foreground on white background",
    C.pageColors({ fcolor: "000000", bcolor: "ffffff" }), C.PAGE_COLORS);
  equal("the constructors' catch keeps black on lightGray", C.pageColors({}), C.FALLBACK_COLORS);
  equal("Side scrollbar matches its five constructor ints", C.scrollbar([0, 40, 5, 0, 80]), C.SCROLLBARS.side);
  equal("Interval scrollbar matches its five constructor ints", C.scrollbar([0, 60, 5, 0, 105]), C.SCROLLBARS.delay);
  equal("Colors scrollbar matches its five constructor ints", C.scrollbar([0, 0, 5, 0, 105]), C.SCROLLBARS.shade);
  equal("the canvas fields start at the applet's values", C.start(),
    { side: 40, delay: 60, shade: 0, rotShape: 0, occluderShape: 0, frame: 0, running: false, touches: 0 });
  equal("the clamps are the three scrollbars' ranges", C.LIMITS,
    { side: [0, 80], delay: [0, 105], shade: [0, 105] });
  equal("green.darker() is the applet's DarkGreen", C.DARK_GREEN, { r: 0, g: 178, b: 0 });
  equal("the page's first claim is kept word for word", C.claims().pageClaim1, C.PAGE_CLAIM_1);
  equal("the page's second claim is kept word for word", C.claims().pageClaim2, C.PAGE_CLAIM_2);
  check("this applet is not the OccludedWheel palisade claim",
    C.claims().wheelClaim.includes("picket fence") && !C.PAGE_CLAIM_1.includes("picket fence"));
}

/* ------------- 2. exhaustive geometry against the bytecode transcription */

{
  let same = 0, cases = 0;
  for (const rotShape of shapes) {
    for (const occluderShape of shapes) {
      for (let side = 0; side <= 80; side++) {
        for (let frame = 0; frame < 100; frame++) {
          const st = C.start({ rotShape, occluderShape, side, frame });
          cases++;
          if (samePicture(st)) same++;
        }
      }
    }
  }
  equal("all 4x4x81x100 configurations match reset/CreateNGon/DrawObject", same, cases);
  equal("the exhaustive comparison really covered 129,600 configurations", cases, 4 * 4 * 81 * 100);
}

/* --------------------------- 3. colour, interval, and random configurations */

{
  let shades = 0, cases = 0;
  for (const bg of ["#ffffff", "#f3f5f8", "#15171d"]) {
    for (let shade = 0; shade <= 105; shade++) {
      const st = C.start({ shade });
      cases++;
      if (JSON.stringify(C.occluderColor(st, bg)) === JSON.stringify(javapShade(shade, bg))) shades++;
    }
  }
  equal("all 106 shade settings on three backgrounds match SetOccludingColor", shades, cases);

  let intervals = 0;
  for (let delay = 0; delay <= 105; delay++) {
    if (C.interval(C.start({ delay })) === 100 - delay) intervals++;
  }
  equal("all 106 delay settings give the applet's sleep interval", intervals, 106);

  const r = rng(6872);
  let random = 0;
  for (let i = 0; i < 4000; i++) {
    const st = C.start({
      rotShape: shapes[Math.floor(r() * 4)],
      occluderShape: shapes[Math.floor(r() * 4)],
      side: Math.floor(r() * 81),
      frame: Math.floor(r() * 100),
      shade: Math.floor(r() * 106),
      delay: Math.floor(r() * 106),
      running: r() < 0.5,
    });
    if (samePicture(st) && st.shade === C.start(st).shade && st.delay === C.start(st).delay) random++;
  }
  equal("4000 random configurations match the bytecode's picture and controls", random, 4000);
}

/* ----------------------------- 4. the page's perceptual claim vs coordinates */

{
  equal("shade 0 makes the occluders exactly the background colour",
    C.occluderColor(C.start({ shade: 0 }), "#ffffff"), { r: 255, g: 255, b: 255 });
  equal("shade 100 gives the applet's dark green", C.occluderColor(C.start({ shade: 100 }), "#ffffff"),
    { r: 0, g: 178, b: 0 });
  check("shade above 100 clamps dark green's negative blue channel to black",
    C.occluderColor(C.start({ shade: 105 }), "#ffffff").b === 0);
  check("the perceptual 'loses its identity' is left to the eye, not computed",
    C.claims().perceived === null);

  let rigid = 0, still = 0, centred = 0, pool = 0, invariants = 0, cases = 0;
  const edgeLengths = (pts) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const j = (i + 1) % pts.length;
      out.push(Math.hypot(pts[j].x - pts[i].x, pts[j].y - pts[i].y));
    }
    return out;
  };
  for (const rotShape of shapes) {
    for (const occluderShape of shapes) {
      for (let side = 0; side <= 80; side++) {
        const base = C.start({ rotShape, occluderShape, side });
        const g0 = C.geometry(base);
        const edges = edgeLengths(g0.fixed);
        if (edges.every((d, i) => near(d, edgeLengths(g0.object)[i]))) rigid++;
        if (g0.occluders.every((row) => {
          const c = row.reduce((a, p) => ({ x: a.x + p.x / row.length, y: a.y + p.y / row.length }),
            { x: 0, y: 0 });
          return samePoint(c, g0.fixed[g0.occluders.indexOf(row)]);
        })) centred++;
        if (near(g0.inradius, side === 0 ? -5 : side * Math.cos(Math.PI / g0.occluderSides) - 5)) invariants++;
        for (let frame = 0; frame < 100; frame++) {
          const g = C.geometry(C.start({ rotShape, occluderShape, side, frame }));
          cases++;
          if (sameRows(g.occluders, g0.occluders)) still++;
          if (edgeLengths(g.object).every((d, i) => near(d, edges[i]))) {
            if (g.object.length === g0.object.length) pool++;
          }
        }
      }
    }
  }
  equal("all 4x4x81 shapes and sizes: the object starts as a rigid n-gon", rigid, 4 * 4 * 81);
  equal("all 4x4x81 shapes and sizes: each fixed vertex centres its occluder", centred, 4 * 4 * 81);
  equal("all 4x4x81 shapes and sizes: Inradius = Side*cos(pi/m) - 5", invariants, 4 * 4 * 81);
  equal("all 129,600 frames: the occluders never move", still, cases);
  equal("all 129,600 frames: the wobble keeps every edge length", pool, cases);

  let allSmall = 0;
  for (const st of [C.start(), C.start({ rotShape: 2, occluderShape: 2 }),
    C.start({ rotShape: 1, occluderShape: 1 })]) {
    const g = C.geometry(st);
    if (g.object.length <= C.MAX_OBJECT_SIDES && g.occluders.length * g.occluderSides <= C.MAX_OCCLUDER_POINTS) allSmall++;
  }
  equal("the SVG shape pools cover the largest configuration", allSmall, 3);

  // One full wobble returns to the same picture; halfway is the opposite shift.
  const base = C.start({ rotShape: 0, occluderShape: 0, side: 40 });
  const f0 = C.geometry(base), f100 = C.geometry(C.step(base, 100));
  const f50 = C.geometry(C.step(base, 50));
  check("after 100 steps the wobble comes back to its first frame",
    samePoints(f100.object, f0.object) && f100.angle === f0.angle);
  check("after 50 steps the translation points the other way",
    near(f50.offset.x, -f0.offset.x) && near(f50.offset.y, -f0.offset.y));
  equal("the triangle's centre is the only shifted centre",
    [C.center(C.start({ rotShape: 0 })), C.center(C.start({ rotShape: 1 })),
      C.center(C.start({ rotShape: 2 })), C.center(C.start({ rotShape: 3 }))],
    [{ x: 200, y: 150 }, { x: 225, y: 150 }, { x: 200, y: 150 }, { x: 200, y: 150 }]);
}

/* --------------------------------- 5. plain-data state, shapes and handles */

{
  const s = C.start();
  equal("a low size clamps to the scrollbar minimum", C.setParam(s, "side", -7).side, 0);
  equal("a high size clamps to the scrollbar maximum", C.setParam(s, "side", 999).side, 80);
  equal("delay and shade clamp to 0..105",
    [C.setParam(s, "delay", -3).delay, C.setParam(s, "delay", 999).delay,
      C.setParam(s, "shade", -3).shade, C.setParam(s, "shade", 999).shade], [0, 105, 0, 105]);
  equal("an unknown or nonnumeric option is refused",
    [C.setParam(s, "colour", 4), C.setParam(s, "side", "nope")], [s, s]);
  equal("changing an option does not mutate the old position",
    [s.side, s.delay, s.shade, s.frame, s.touches], [40, 60, 0, 0, 0]);
  check("the checkbox codes are the applet's field codes",
    shapes.every((code) => C.SHAPE_SIDES[code] === javapSides(code)) &&
    C.SHAPE_CODES.triangle === 1 && C.SHAPE_CODES.square === 0 &&
    C.SHAPE_CODES.pentagon === 3 && C.SHAPE_CODES.hexagon === 2);
  equal("choosing a shape goes through its applet code",
    [C.setShape(s, "occluderShape", "triangle").occluderShape,
      C.setShape(s, "rotShape", "pentagon").rotShape], [1, 3]);
  equal("an unknown shape or checkbox group changes nothing",
    [C.setShape(s, "rotShape", "star"), C.setShape(s, "other", "square")], [s, s]);
  check("running and stepping are plain data",
    C.setRunning(s, true).running && !s.running && C.step(s).frame === 1 &&
    C.step(C.start({ frame: 99 })).frame === 0);
  check("an illustration has no win, loss or finished play",
    [s, C.step(s, 50), C.setParam(s, "shade", 0)].every((p) => C.result(p) === null));

  let frames = 0, sides = 0;
  for (const rotShape of shapes) {
    for (const occluderShape of shapes) {
      for (let side = 0; side <= 80; side += 8) {
        for (let frame = 0; frame < 100; frame++) {
          const st = C.start({ rotShape, occluderShape, side, frame });
          if (C.frameFromPoint(st, C.frameHandle(st)) === frame) frames++;
          if (C.sideFromPoint(st, C.sideHandle(st)) === side) sides++;
        }
      }
    }
  }
  equal("all 4x4x11x100 frames round-trip through the wobble handle", frames, 4 * 4 * 11 * 100);
  equal("all 4x4x11 side sizes round-trip through the occluder handle", sides, 4 * 4 * 11 * 100);
  const cf = C.clampFrameHandle(C.start(), { x: -100, y: 500 });
  check("dragging the wobble handle far away stays on its circle",
    near(Math.hypot(cf.x - 200, cf.y - 150), Math.abs(C.inradius(C.start()))));
  const cs = C.clampSideHandle(C.start(), { x: 1000, y: -500 });
  check("dragging the size handle far away stays inside 0..80",
    C.sideFromPoint(C.start(), cs) === 80);
  equal("an unknown handle changes nothing", C.paramFromHandle(s, "corner", { x: 0, y: 0 }), null);
  equal("dragging the handles sets their options",
    [C.paramFromHandle(s, "frame", C.frameHandle(C.start({ frame: 30 }))).value,
      C.paramFromHandle(s, "side", C.sideHandle(C.start({ side: 65 }))).value], [30, 65]);
  equal("the two labelled handles are the ones the page draws", C.handles(s).map((h) => h.name), ["frame", "side"]);
}

done("occluder-importance");
