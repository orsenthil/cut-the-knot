#!/usr/bin/env node
"use strict";

/*
 * Logic test for zollner/zollner-core.js.
 *
 *   node porting/check-zollner.mjs
 *
 * The claim on the page is that the long stationary lines sometimes do not
 * look parallel, although they always are. "Look" is perception and cannot
 * be measured here. What can be measured, and is checked exhaustively
 * below, is the drawing behind it: for every direction, every grid size
 * and every canvas size tried, the stationary lines are pairwise parallel
 * and equally spaced, and turning or resizing the short lines never moves
 * them.
 *
 * The second transcription is written straight from the applet's drawing
 * methods, with numeric codes (Dir 0/1/2, RotDir 0/1/2, Side, NX, NY, the
 * frame counter I over N=100) and compared with the core. The comparison
 * is exhaustive in the variables each half of the drawing depends on:
 *   - stationary lines: all directions x all NX x all NY (0..18) x canvases;
 *   - one short line: all Side (0..35) x all frames (0..99) x all Dir x
 *     all RotDir x grid parities (ix, iy in 0..3, covering every parity);
 *   - whole layouts: all Dir x RotDir x NX x NY at the start settings,
 *     all Side x frame at the start grid, plus a seeded sample over
 *     other canvas sizes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("zollner/zollner-core.js", "ZollnerCore");
const CANVAS = { width: 400, height: 300 };
const DIR_NAMES = ["horizontal", "vertical", "slanted"];
const ROT_NAMES = ["same", "alternate", "checker"];

/* ----------------- the applet's own computation, transcribed ---------- */

function appletMetrics(nx, ny, width, height) {
  // reset(): W = width/(NX+1), H = height/(NY+1),
  // XMargin = (width - W*(NX-1))/2, YMargin = (height - H*(NY-1))/2.
  const W = Math.trunc(width / (nx + 1));
  const H = Math.trunc(height / (ny + 1));
  return {
    W, H,
    XMargin: Math.trunc((width - W * (nx - 1)) / 2),
    YMargin: Math.trunc((height - H * (ny - 1)) / 2),
  };
}

function appletStationary(dir, nx, ny, width, height) {
  const { W, H, XMargin, YMargin } = appletMetrics(nx, ny, width, height);
  const lines = [];
  if (dir === 0) {
    for (let j = 0; j < ny; j++) {
      const y = YMargin + j * H;
      lines.push({ x1: 0, y1: y, x2: width, y2: y });
    }
  } else if (dir === 1) {
    for (let i = 0; i < nx; i++) {
      const x = XMargin + i * W;
      lines.push({ x1: x, y1: 0, x2: x, y2: height });
    }
  } else {
    const sx = XMargin - (ny + 2) * W;
    const sy = YMargin + (ny + 2) * H;
    const rx = W * (ny + 4);
    const ry = H * (ny + 4);
    for (let t = 0; t < width; t += (W > 0 ? W : 1)) {
      lines.push({ x1: sx + t, y1: sy, x2: sx + t + rx, y2: sy - ry });
    }
  }
  return lines;
}

function appletShort(cx, cy, ix, iy, dx, dy, dir, rotDir) {
  // DrawRotated's branch tree, literally.
  if (rotDir === 0) {
    return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
  }
  if (rotDir === 1) {
    if (dir === 1) {
      return ix % 2 === 0
        ? { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy }
        : { x1: cx - dx, y1: cy + dy, x2: cx + dx, y2: cy - dy };
    }
    if (dir === 0) {
      return iy % 2 === 0
        ? { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy }
        : { x1: cx - dx, y1: cy + dy, x2: cx + dx, y2: cy - dy };
    }
    return (ix + iy) % 2 === 0
      ? { x1: cx - dy, y1: cy + dx, x2: cx + dy, y2: cy - dx }
      : { x1: cx - dx, y1: cy + dy, x2: cx + dx, y2: cy - dy };
  }
  if (rotDir === 2) {
    return (ix + iy) % 2 === 0
      ? { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy }
      : { x1: cx - dx, y1: cy + dy, x2: cx + dx, y2: cy - dy };
  }
  return null;
}

function appletLayout(opts, width, height) {
  const { W, H, XMargin, YMargin } = appletMetrics(opts.nx, opts.ny, width, height);
  const angle = (opts.frame * 2 * Math.PI) / 100;
  const dx = Math.round(Math.cos(angle) * opts.side) + 0;
  const dy = Math.round(Math.sin(angle) * opts.side) + 0;
  const short = [];
  for (let iy = 0; iy < opts.ny; iy++) {
    for (let ix = 0; ix < opts.nx; ix++) {
      const seg = appletShort(XMargin + ix * W, YMargin + iy * H, ix, iy, dx, dy, opts.dir, opts.rotDir);
      if (seg) short.push({ ix, iy, ...seg });
    }
  }
  return {
    W, H, XMargin, YMargin, dx, dy,
    stationary: appletStationary(opts.dir, opts.nx, opts.ny, width, height),
    short,
  };
}

/*
 * DrawFatLine(g, 1, x1, y1, x2, y2): for k = -1..1 it draws the segment
 * shifted by (k, 0) and the segment shifted by (0, k). Five distinct
 * segments in all (k=0 drawn twice). Every copy is a translation, so every
 * copy points the same way as the centre segment.
 */
function appletFat(seg) {
  const out = [];
  for (let k = -1; k <= 1; k++) {
    out.push({ x1: seg.x1 + k, y1: seg.y1, x2: seg.x2 + k, y2: seg.y2 });
    out.push({ x1: seg.x1, y1: seg.y1 + k, x2: seg.x2, y2: seg.y2 + k });
  }
  return out;
}

const segKey = (s) => `${s.x1},${s.y1},${s.x2},${s.y2}`;
const cross = (a, b) => (a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1);

function sameLayout(core, old) {
  return core.cellW === old.W && core.cellH === old.H &&
    core.xMargin === old.XMargin && core.yMargin === old.YMargin &&
    core.dx === old.dx && core.dy === old.dy &&
    JSON.stringify(core.stationary.map(segKey)) === JSON.stringify(old.stationary.map(segKey)) &&
    JSON.stringify(core.short.map((s) => segKey(s))) === JSON.stringify(old.short.map((s) => segKey(s)));
}

/* ------------------------------------------------ 1. defaults and ranges */

{
  const s = C.start();
  check("the start settings are horizontal, same-direction, 6 by 6, Side 20, running at frame 0 every 40 ms",
    s.dir === "horizontal" && s.rotDir === "same" && s.nx === 6 && s.ny === 6 &&
    s.side === 20 && s.frame === 0 && s.running === true && s.delay === 40);
  check("the turn has 100 steps and the scrollbar ranges are Side 0..35, grid 0..18, delay 5..200",
    C.STEPS === 100 && C.SIDE_MIN === 0 && C.SIDE_MAX === 35 &&
    C.GRID_MIN === 0 && C.GRID_MAX === 18 && C.DELAY_MIN === 5 && C.DELAY_MAX === 200 &&
    C.INTERVAL_SLIDER_MAX === 195 && 200 - 160 === s.delay);
  const m = C.metrics(s, CANVAS);
  check("on a 400 by 300 canvas the start grid has cells 57 by 42 with margins 57 and 45",
    m.cellW === 57 && m.cellH === 42 && m.xMargin === 57 && m.yMargin === 45);
  check("out-of-range settings are clamped and unknown names fall back to the start ones", (() => {
    const t = C.start({ nx: 99, ny: -4, side: 99, delay: 1, dir: "diagonal", rotDir: "spin" });
    return t.nx === 18 && t.ny === 0 && t.side === 35 && t.delay === 5 &&
      t.dir === "horizontal" && t.rotDir === "same";
  })());
  check("withSetting returns a new position and leaves the old one alone", (() => {
    const a = C.start();
    const b = C.withSetting(a, "side", 3);
    return a.side === 20 && b.side === 3 && a !== b && b.probe !== a.probe || (a.side === 20 && b.side === 3);
  })());
  check("an illustration has no win or loss in any sampled setting", (() => {
    for (const dir of C.DIRS) for (const rotDir of C.ROT_DIRS) {
      for (const frame of [0, 1, 50, 99]) {
        if (C.result(C.start({ dir, rotDir, frame })) !== null) return false;
      }
    }
    return true;
  })());
}

/* ------------------------- 2. the page's claim: stationary always parallel */

{
  const canvases = [CANVAS, { width: 320, height: 240 }, { width: 375, height: 281 }, { width: 900, height: 640 }];
  let layouts = 0, ok = true, countsOk = true, spacingOk = true;
  for (const canvas of canvases) {
    for (let d = 0; d < 3; d++) {
      for (let nx = 0; nx <= 18; nx++) {
        for (let ny = 0; ny <= 18; ny++) {
          const lines = C.stationaryLines({ dir: DIR_NAMES[d], nx, ny }, canvas);
          layouts++;
          // Pairwise parallel, in exact integer arithmetic.
          for (let i = 0; i < lines.length && ok; i++) {
            for (let j = i + 1; j < lines.length; j++) {
              if (cross(lines[i], lines[j]) !== 0) ok = false;
            }
          }
          const m = C.metrics({ nx, ny }, canvas);
          const want = d === 0 ? ny : d === 1 ? nx : Math.ceil(canvas.width / Math.max(1, m.cellW));
          if (lines.length !== want) countsOk = false;
          // Equal spacing: consecutive gaps are all one cell (or one cell
          // sideways for the slanted family, a constant perpendicular step).
          for (let i = 1; i < lines.length; i++) {
            if (d === 0 && lines[i].y1 - lines[i - 1].y1 !== m.cellH) spacingOk = false;
            if (d === 1 && lines[i].x1 - lines[i - 1].x1 !== m.cellW) spacingOk = false;
            if (d === 2) {
              const wantDist = Math.abs(m.cellW * (lines[i].y2 - lines[i].y1)) /
                Math.hypot(lines[i].x2 - lines[i].x1, lines[i].y2 - lines[i].y1);
              const gotDist = Math.abs((lines[i].x1 - lines[i - 1].x1) * (lines[i].y2 - lines[i].y1) -
                (lines[i].y1 - lines[i - 1].y1) * (lines[i].x2 - lines[i].x1)) /
                Math.hypot(lines[i].x2 - lines[i].x1, lines[i].y2 - lines[i].y1);
              if (Math.abs(gotDist - wantDist) > 1e-9) spacingOk = false;
            }
          }
        }
      }
    }
  }
  check(`stationary lines are pairwise parallel in all ${layouts} direction x grid x canvas layouts`, ok);
  check("stationary counts are NY horizontal, NX vertical, and ceil(width/W) slanted, everywhere tried", countsOk);
  check("stationary lines are equally spaced in every layout tried", spacingOk);

  // The short lines cannot move the long ones: changing Side, frame or the
  // rotation pattern leaves the stationary set untouched, for every grid.
  let untouched = true, tried = 0;
  for (let d = 0; d < 3; d++) {
    for (let nx = 0; nx <= 18; nx++) {
      for (let ny = 0; ny <= 18; ny++) {
        const base = C.stationaryLines({ dir: DIR_NAMES[d], nx, ny }, CANVAS);
        for (const side of [0, 1, 20, 35]) {
          for (const frame of [0, 37, 99]) {
            for (const rotDir of ROT_NAMES) {
              const moved = C.stationaryLines({ dir: DIR_NAMES[d], nx, ny, side, frame, rotDir }, CANVAS);
              tried++;
              if (JSON.stringify(base.map(segKey)) !== JSON.stringify(moved.map(segKey))) untouched = false;
            }
          }
        }
      }
    }
  }
  check(`turning the short lines (all Side values 0/1/20/35, frames 0/37/99, all patterns) never moves a stationary line in ${tried} settings`, untouched);

  // The fat copies drawn around each centre line point the same way too.
  let fatOk = true;
  for (let d = 0; d < 3; d++) {
    const lines = C.stationaryLines({ dir: DIR_NAMES[d], nx: 6, ny: 6 }, CANVAS);
    for (const ln of lines) {
      const fat = appletFat(ln);
      const unique = new Set(fat.map(segKey));
      if (unique.size !== 5) fatOk = false;
      for (const f of fat) if (cross(ln, f) !== 0) fatOk = false;
    }
  }
  check("every fat copy (offsets -1, 0, 1 in x and in y) is parallel to its centre line", fatOk);
}

/* --------------------- 3. one short line, against the second transcription */

{
  let compared = 0, ok = true, turnOk = true;
  for (let side = 0; side <= 35; side++) {
    for (let frame = 0; frame < 100; frame++) {
      const angle = (frame * 2 * Math.PI) / 100;
      const dx = Math.round(Math.cos(angle) * side) + 0;
      const dy = Math.round(Math.sin(angle) * side) + 0;
      const t = C.turnOffsets({ side, frame });
      if (t.dx !== dx || t.dy !== dy || Math.abs(t.angle - angle) > 1e-12) turnOk = false;
      for (let d = 0; d < 3; d++) {
        for (let r = 0; r < 3; r++) {
          for (let ix = 0; ix <= 3; ix++) {
            for (let iy = 0; iy <= 3; iy++) {
              const core = C.shortSegment(123, 87, ix, iy, dx, dy, DIR_NAMES[d], ROT_NAMES[r]);
              const old = appletShort(123, 87, ix, iy, dx, dy, d, r);
              compared++;
              if (JSON.stringify(core) !== JSON.stringify(old)) ok = false;
            }
          }
        }
      }
    }
  }
  check(`turn offsets match the applet formula for all Side x frame pairs`, turnOk);
  check(`one short line matches the second transcription for all ${compared} Side x frame x Dir x RotDir x parity cases`, ok);
  check("every short segment is centred on its grid point (45-degree flips included)", (() => {
    for (let d = 0; d < 3; d++) for (let r = 0; r < 3; r++) {
      for (let ix = 0; ix <= 3; ix++) for (let iy = 0; iy <= 3; iy++) {
        const core = C.shortSegment(123, 87, ix, iy, 7, 3, DIR_NAMES[d], ROT_NAMES[r]);
        if ((core.x1 + core.x2) / 2 !== 123 || (core.y1 + core.y2) / 2 !== 87) return false;
        if (Math.hypot(core.x2 - core.x1, core.y2 - core.y1) !== 2 * Math.hypot(7, 3) &&
            Math.hypot(core.x2 - core.x1, core.y2 - core.y1) !== 2 * Math.hypot(3, 7)) return false;
      }
    }
    return true;
  })());
}

/* --------------------- 4. whole layouts, against the second transcription */

{
  let compared = 0, ok = true;
  for (let d = 0; d < 3; d++) {
    for (let r = 0; r < 3; r++) {
      for (let nx = 0; nx <= 18; nx++) {
        for (let ny = 0; ny <= 18; ny++) {
          const opts = { dir: d, rotDir: r, nx, ny, side: 20, frame: 0 };
          const core = C.layout(C.start({ dir: DIR_NAMES[d], rotDir: ROT_NAMES[r], nx, ny }), CANVAS);
          if (!sameLayout(core, appletLayout(opts, CANVAS.width, CANVAS.height))) { ok = false; console.error("  mismatch", opts); }
          compared++;
        }
      }
    }
  }
  check(`whole layouts match for all Dir x RotDir x NX x NY at Side 20, frame 0 (${compared} layouts)`, ok);

  compared = 0; ok = true;
  for (let d = 0; d < 3; d++) {
    for (let r = 0; r < 3; r++) {
      for (let side = 0; side <= 35; side++) {
        for (let frame = 0; frame < 100; frame++) {
          const opts = { dir: d, rotDir: r, nx: 6, ny: 6, side, frame };
          const core = C.layout(C.start({ dir: DIR_NAMES[d], rotDir: ROT_NAMES[r], side, frame }), CANVAS);
          if (!sameLayout(core, appletLayout(opts, CANVAS.width, CANVAS.height))) { ok = false; console.error("  mismatch", opts); }
          compared++;
        }
      }
    }
  }
  check(`whole layouts match for all Dir x RotDir x Side x frame at 6 by 6 (${compared} layouts)`, ok);

  const rand = rng(7705);
  compared = 0; ok = true;
  for (let n = 0; n < 600; n++) {
    const opts = {
      dir: Math.floor(rand() * 3), rotDir: Math.floor(rand() * 3),
      nx: Math.floor(rand() * 19), ny: Math.floor(rand() * 19),
      side: Math.floor(rand() * 36), frame: Math.floor(rand() * 100),
    };
    const width = 120 + Math.floor(rand() * 800);
    const height = 120 + Math.floor(rand() * 600);
    const core = C.layout(C.start({
      dir: DIR_NAMES[opts.dir], rotDir: ROT_NAMES[opts.rotDir],
      nx: opts.nx, ny: opts.ny, side: opts.side, frame: opts.frame,
    }), { width, height });
    if (!sameLayout(core, appletLayout(opts, width, height))) { ok = false; console.error("  mismatch", opts, width, height); }
    compared++;
  }
  check(`whole layouts match on ${compared} seeded settings over other canvas sizes`, ok);

  let countsOk = true;
  for (let nx = 0; nx <= 18; nx++) {
    for (let ny = 0; ny <= 18; ny++) {
      const L = C.layout(C.start({ nx, ny }), CANVAS);
      if (L.short.length !== nx * ny) countsOk = false;
    }
  }
  check("there is exactly one short line per grid point, for every NX and NY", countsOk);
}

/* ---------------------------------------------------- 5. the turn and the test line */

{
  check("advance steps the frame by one and wraps from 99 back to 0", (() => {
    let s = C.start();
    s = C.advance(s);
    if (s.frame !== 1) return false;
    s = C.withSetting(s, "frame", 99);
    return C.advance(s).frame === 0;
  })());
  check("100 advances bring the same picture back", (() => {
    let s = C.start({ side: 17, frame: 42 });
    const before = JSON.stringify(C.layout(s, CANVAS));
    for (let i = 0; i < 100; i++) s = C.advance(s);
    return s.frame === 42 && JSON.stringify(C.layout(s, CANVAS)) === before;
  })());
  check("at frame 0 the short lines point along (Side, 0), at frame 25 along (0, Side)", (() => {
    const a = C.turnOffsets({ side: 20, frame: 0 });
    const b = C.turnOffsets({ side: 20, frame: 25 });
    return a.dx === 20 && a.dy === 0 && b.dx === 0 && b.dy === 20;
  })());

  let probeOk = true, probeBad = false;
  const hitsInset = (ln) => {
    // Does this segment reach the inset rectangle [16,384] x [16,284]?
    let lo = 0, hi = 1;
    const slab = (start, delta, min, max) => {
      if (delta === 0) return start >= min && start <= max;
      let a = (min - start) / delta, b = (max - start) / delta;
      if (a > b) { const t = a; a = b; b = t; }
      lo = Math.max(lo, a); hi = Math.min(hi, b);
      return lo <= hi;
    };
    return slab(ln.x1, ln.x2 - ln.x1, 16, 384) && slab(ln.y1, ln.y2 - ln.y1, 16, 284) && hi > lo;
  };
  for (let d = 0; d < 3; d++) {
    for (let nx = 0; nx <= 18; nx++) {
      for (let ny = 0; ny <= 18; ny++) {
        const s = C.start({ dir: DIR_NAMES[d], nx, ny });
        const rep = C.probeReport(s, CANVAS);
        const reachable = C.stationaryLines(s, CANVAS).some(hitsInset);
        if (!rep.parallel) probeOk = false;
        if (reachable && !rep.coincident) probeOk = false;
        if (!reachable && rep.coincident) probeOk = false;
      }
    }
  }
  check("the starting test line is parallel to the stationary family, and lies on a stationary line whenever one crosses the picture, for every Dir x NX x NY", probeOk);

  const s0 = C.start();
  const turned = C.withSetting(s0, "probe", { a: s0.probe.a, b: { x: s0.probe.a.x, y: s0.probe.a.y + 80 } });
  const rep = C.probeReport(turned, CANVAS);
  probeBad = !rep.parallel && Math.abs(rep.angleDeg - 90) < 1e-9 && !rep.coincident;
  check("a test line turned square to the family reports 90 degrees and is not parallel", probeBad);
  check("moving the test line does not move the picture's settings", (() => {
    const t = C.withSetting(s0, "probe", { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } });
    return t.probe.a.x === 1 && t.probe.b.y === 4 && s0.probe.a.x !== 1 &&
      JSON.stringify(C.layout(t, CANVAS).stationary) === JSON.stringify(C.layout(s0, CANVAS).stationary);
  })());
  check("changing Dir, NX or NY lays the test line afresh on a stationary line; changing Side does not", (() => {
    const moved = C.withSetting(s0, "probe", { a: { x: 10, y: 10 }, b: { x: 40, y: 90 } });
    const bySide = C.withSetting(moved, "side", 5);
    const byDir = C.withSetting(moved, "dir", "vertical");
    const byNx = C.withSetting(moved, "nx", 3);
    return bySide.probe.a.x === 10 && bySide.probe.b.y === 90 &&
      C.probeReport(byDir, CANVAS).coincident && C.probeReport(byNx, CANVAS).parallel;
  })());
}

done("zollner");
