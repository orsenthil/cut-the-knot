#!/usr/bin/env node
"use strict";

/*
 * Logic test for top-illusion/top-illusion-core.js.
 *
 *   node porting/check-top-illusion.mjs
 *
 * Exhaustively verifies:
 *   1. Initial state, option ranges, clamping, and immutability.
 *   2. Direct independent transcription of TopIllusionCanvas.init(),
 *      DrawTop(), and run() across all combinations of variant (1, 2),
 *      lineWidth (1..8), opening (10..90 in steps of 5, plus every integer
 *      10..90), and speed (Slow/Fast), plus radius quantization over 0..500.
 *   3. Mathematical properties of the two arc arrangements (bijection onto
 *      rings 1..16, interleaved vs. grouped Benham structure, complementary
 *      solid black sector, outer margin 4/5 * R, full revolution step counts
 *      of 34 and 18, and SVG arc/sector endpoint coordinates).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("top-illusion/top-illusion-core.js", "TopIllusionCore");

/* --------------------------------- 1. defaults, clamping, and immutability */

{
  const s = C.start();
  equal("default variant is 1 (Benham=false)", s.variant, 1);
  equal("default speed is Slow (Fast=false)", s.fast, false);
  equal("default running is false", s.running, false);
  equal("default line width W is 1", s.lineWidth, 1);
  equal("default arc angle Opening is 45", s.opening, 45);
  equal("default angle is 0", s.angle, 0);

  // Clamping at bounds
  equal("lineWidth below 1 clamps to 1", C.withLineWidth(s, 0).lineWidth, 1);
  equal("lineWidth negative clamps to 1", C.withLineWidth(s, -5).lineWidth, 1);
  equal("lineWidth above 8 clamps to 8", C.withLineWidth(s, 12).lineWidth, 8);
  equal("opening below 10 clamps to 10", C.withOpening(s, 5).opening, 10);
  equal("opening above 90 clamps to 90", C.withOpening(s, 120).opening, 90);
  equal("invalid variant defaults to 1", C.withVariant(s, 99).variant, 1);
  equal("variant 2 sets variant to 2", C.withVariant(s, 2).variant, 2);

  // Immutability
  const s2 = C.withOpening(C.withLineWidth(C.withFast(C.withVariant(s, 2), true), 6), 60);
  equal("original state variant unchanged", s.variant, 1);
  equal("original state lineWidth unchanged", s.lineWidth, 1);
  equal("original state opening unchanged", s.opening, 45);
  equal("original state fast unchanged", s.fast, false);
  equal("chained state has new values", [s2.variant, s2.fast, s2.lineWidth, s2.opening], [2, true, 6, 60]);
}

/* --------------------- 2. independent transcription of TopIllusionCanvas */

/**
 * Literal bytecode transcription of TopIllusionCanvas.init() + DrawTop().
 * Produces the exact list of (r, startAngle, arcAngle) calls to g.drawArc
 * and the single (R, startAngle, arcAngle) call to g.fillArc.
 */
function javaDrawTop(rawR, N, W, Opening, Benham) {
  let R = Math.round(rawR);
  R = Math.trunc(Math.trunc(R / (N + 1)) / 4) * (N + 1) * 4;
  const band = Math.trunc(R / 4);
  const step = Math.trunc(band / (N + 1));

  const drawArcs = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      for (let k = 0; k < W; k++) {
        const r = Benham
          ? step * (4 * j + i + 1) + k
          : step * (j + 4 * i + 1) + k;
        drawArcs.push({ r, start: Opening * j, extent: Opening });
      }
    }
  }
  const fillArc = {
    R,
    start: 4 * Opening,
    extent: 360 - 4 * Opening,
  };
  return { R, step, drawArcs, fillArc };
}

{
  // Radius quantization matches Java for every raw radius 0..500
  let quantMatch = true;
  for (let raw = 0; raw <= 500; raw++) {
    const jR = Math.trunc(Math.trunc(Math.round(raw) / 5) / 4) * 5 * 4;
    if (C.quantizeRadius(raw) !== jR) {
      quantMatch = false;
      break;
    }
  }
  check("quantizeRadius matches Java init() for all raw radii 0..500", quantMatch);

  // Exhaustive comparison of DrawTop over all variants (1..2), W (1..8),
  // and Opening (10..90 step 5 -> 17 values; 2 * 8 * 17 = 272 combinations).
  let allDrawMatch = true;
  let totalChecked = 0;
  for (const variant of [1, 2]) {
    for (let W = 1; W <= 8; W++) {
      for (let opening = 10; opening <= 90; opening += 5) {
        totalChecked++;
        const st = C.start({ variant, lineWidth: W, opening });
        const comp = C.compute(st, 160);
        const ref = javaDrawTop(160, 4, W, opening, variant === 2);

        if (comp.radius !== ref.R || comp.ringStep !== ref.step) {
          allDrawMatch = false;
          break;
        }
        if (comp.sector.startDeg !== ref.fillArc.start || comp.sector.extentDeg !== ref.fillArc.extent) {
          allDrawMatch = false;
          break;
        }

        // Expand each core arc band into its W concentric 1-px radii
        const coreExpanded = [];
        for (const a of comp.arcs) {
          for (let k = 0; k < a.width; k++) {
            coreExpanded.push({
              r: a.innerRadius + k,
              start: a.startDeg,
              extent: a.extentDeg,
            });
          }
        }
        if (coreExpanded.length !== ref.drawArcs.length) {
          allDrawMatch = false;
          break;
        }
        for (let idx = 0; idx < coreExpanded.length; idx++) {
          const a = coreExpanded[idx];
          const b = ref.drawArcs[idx];
          if (a.r !== b.r || a.start !== b.start || a.extent !== b.extent) {
            allDrawMatch = false;
            break;
          }
        }
        if (!allDrawMatch) break;
      }
    }
  }
  equal("checked all 272 (variant, W, opening) combinations", totalChecked, 272);
  check("compute() matches Java DrawTop() identically for all 272 combinations", allDrawMatch);
}

/* --------------------- 3. mathematical structure of the two variants */

{
  const g1 = C.compute(C.start({ variant: 1, lineWidth: 1, opening: 45 }));
  const g2 = C.compute(C.start({ variant: 2, lineWidth: 1, opening: 45 }));

  // Both variants place exactly one arc on each of the 16 ring indices 1..16
  const rings1 = g1.arcs.map((a) => a.ringIndex).sort((a, b) => a - b);
  const rings2 = g2.arcs.map((a) => a.ringIndex).sort((a, b) => a - b);
  const expectedRings = Array.from({ length: 16 }, (_, idx) => idx + 1);
  equal("Variant 1 is a bijection onto rings 1..16", rings1, expectedRings);
  equal("Variant 2 is a bijection onto rings 1..16", rings2, expectedRings);

  // Variant 1 interleaves sectors: sector j has rings j+1, j+5, j+9, j+13
  const v1BySector = [0, 1, 2, 3].map((j) =>
    g1.arcs.filter((a) => a.j === j).map((a) => a.ringIndex).sort((a, b) => a - b)
  );
  equal("Variant 1 interleaves the 4 angular sectors radially", v1BySector, [
    [1, 5, 9, 13],
    [2, 6, 10, 14],
    [3, 7, 11, 15],
    [4, 8, 12, 16],
  ]);

  // Variant 2 (Benham) groups 4 consecutive rings per angular sector
  const v2BySector = [0, 1, 2, 3].map((j) =>
    g2.arcs.filter((a) => a.j === j).map((a) => a.ringIndex).sort((a, b) => a - b)
  );
  equal("Variant 2 (Benham) groups 4 consecutive rings per angular sector", v2BySector, [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
  ]);

  // Outermost arc at W=1 sits at 16/20 = 4/5 of R
  equal("outermost arc inner radius is 4/5 of R", Math.max(...g1.arcs.map((a) => a.innerRadius)), g1.radius * 0.8);

  // At default Opening = 45°, the black sector is exactly half the disk (180°)
  equal("at opening=45°, black sector starts at 180°", g1.sector.startDeg, 180);
  equal("at opening=45°, black sector spans 180°", g1.sector.extentDeg, 180);
  equal("at opening=45°, black fraction is 0.5", g1.blackFraction, 0.5);
  equal("at opening=45°, white fraction is 0.5", g1.whiteFraction, 0.5);

  // At Opening = 90°, 4 * 90 = 360°, so solid black sector vanishes
  const g90 = C.compute(C.start({ opening: 90 }));
  equal("at opening=90°, black sector extent is 0°", g90.sector.extentDeg, 0);
  equal("at opening=90°, black sector is hidden", g90.sector.visible, false);

  // At Opening = 10°, solid black sector covers 320°
  const g10 = C.compute(C.start({ opening: 10 }));
  equal("at opening=10°, black sector covers 320°", g10.sector.extentDeg, 320);

  // Complementary angles sum to 360° for every integer opening 10..90
  let sumOk = true;
  for (let op = 10; op <= 90; op++) {
    const g = C.compute(C.start({ opening: op }));
    if (4 * op + g.sector.extentDeg !== 360) sumOk = false;
    if (Math.abs(g.blackFraction + g.whiteFraction - 1) > 1e-12) sumOk = false;
  }
  check("arc region + black sector sum to 360° for all openings 10..90", sumOk);
}

/* --------------------- 4. rotation timing & SVG geometry */

{
  // Slow: PI/17 per 20ms -> 34 steps per full revolution, 50/34 Hz
  const slowStart = C.start({ fast: false });
  let st = slowStart;
  for (let i = 0; i < 34; i++) st = C.step(st);
  check("Slow completes 1 full revolution in 34 steps", Math.min(st.angle, 2 * Math.PI - st.angle) < 1e-12);
  check("Slow frequency is 50/34 Hz (~1.47 Hz)", Math.abs(C.revolutionsPerSecond(false) - 50 / 34) < 1e-12);

  // Fast: PI/9 per 10ms -> 18 steps per full revolution, 100/18 Hz
  const fastStart = C.start({ fast: true });
  st = fastStart;
  for (let i = 0; i < 18; i++) st = C.step(st);
  check("Fast completes 1 full revolution in 18 steps", Math.min(st.angle, 2 * Math.PI - st.angle) < 1e-12);
  check("Fast frequency is 100/18 Hz (~5.56 Hz)", Math.abs(C.revolutionsPerSecond(true) - 100 / 18) < 1e-12);

  // Continuous advance(state, periodMs) matches discrete step(state, 1)
  const sStep = C.step(slowStart, 1);
  const sAdv = C.advance(slowStart, C.SLOW_PERIOD_MS);
  check("advance(slow, 20ms) matches step(slow, 1)", Math.abs(sStep.angle - sAdv.angle) < 1e-12);

  const fStep = C.step(fastStart, 1);
  const fAdv = C.advance(fastStart, C.FAST_PERIOD_MS);
  check("advance(fast, 10ms) matches step(fast, 1)", Math.abs(fStep.angle - fAdv.angle) < 1e-12);

  // AWT polar coordinates: 0° -> (cx+r, cy), 90° -> (cx, cy-r), 180° -> (cx-r, cy), 270° -> (cx, cy+r)
  const p0 = C.awtPoint(180, 180, 100, 0);
  const p90 = C.awtPoint(180, 180, 100, 90);
  const p180 = C.awtPoint(180, 180, 100, 180);
  const p270 = C.awtPoint(180, 180, 100, 270);
  check("AWT 0° is 3 o'clock (280, 180)", Math.hypot(p0.x - 280, p0.y - 180) < 1e-9);
  check("AWT 90° is 12 o'clock (180, 80)", Math.hypot(p90.x - 180, p90.y - 80) < 1e-9);
  check("AWT 180° is 9 o'clock (80, 180)", Math.hypot(p180.x - 80, p180.y - 180) < 1e-9);
  check("AWT 270° is 6 o'clock (180, 280)", Math.hypot(p270.x - 180, p270.y - 280) < 1e-9);

  // Sector path empty at 0° extent and uses large-arc=1 above 180°
  equal("sectorPath is empty when extent is 0", C.sectorPath(180, 180, 160, 360, 0), "");
  check("sectorPath uses large-arc=1 for 320°", C.sectorPath(180, 180, 160, 40, 320).includes("A 160 160 0 1 0"));
  check("sectorPath uses large-arc=0 for 180°", C.sectorPath(180, 180, 160, 180, 180).includes("A 160 160 0 0 0"));
}

done("top-illusion");
