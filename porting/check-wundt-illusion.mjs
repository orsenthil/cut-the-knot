#!/usr/bin/env node
"use strict";

/*
 * Logic test for wundt-illusion/wundt-illusion-core.js.
 *
 *   node porting/check-wundt-illusion.mjs
 *
 * The second half is a literal second transcription of the drawing method:
 * the i = 0..N fan loop with d = Width/N and Math.round, each spoke drawn
 * three times shifted by k+1, then the j = -1..1 blue loops with int
 * division for (Height-Diff)/2. It is compared call for call with the core
 * over every scrollbar setting on the board this page uses (45 x 196 =
 * 8,820 pictures), and over every fan count on several other board sizes.
 *
 * The page makes no numerical claim. It says the illusion is named for the
 * 19th-century German psychologist Wilhelm Wundt and relates to the Orbison
 * and Hering illusions; those are history and perception, not decidable from
 * the drawing. What is decidable — and checked here exhaustively — is the
 * geometry behind the trick: every stroke is one straight segment, the
 * spokes end on the horizontal middle line in even steps, each spoke is
 * drawn three times with a one-unit shift, and the two blue bundles are
 * three lines one unit apart, Diff units apart (one more when the rounding
 * of (Height-Diff)/2 falls that way).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("wundt-illusion/wundt-illusion-core.js", "WundtIllusionCore");

/* -------- a second transcription, written straight from the drawing calls */

function appletCalls(n, diff, cw, ch) {
  const out = [];
  const d = cw / n; // (double) Width / N
  const cx = Math.trunc(cw / 2);
  const cy = Math.trunc(ch / 2);
  const fat = (x1, y1, x2, y2, kind, i) => {
    for (let k = 0; k < 3; k++) {
      out.push({ kind, i, k, x1: x1 - k - 1, y1: y1 - k - 1, x2: x2 - k - 1, y2 });
    }
  };
  for (let i = 0; i <= n; i++) {
    const ex = Math.floor(d * i + 0.5); // Math.round, as a long, then int
    fat(cx, 0, ex, cy, "fanTop", i);
    fat(cx, ch, ex, cy, "fanBottom", i);
  }
  const y0 = Math.trunc((ch - diff) / 2);
  for (let j = -1; j < 2; j++) {
    out.push({ kind: "bandTop", j, x1: 0, y1: y0 + j, x2: cw, y2: y0 + j });
    out.push({ kind: "bandBottom", j, x1: 0, y1: ch - y0 + j, x2: cw, y2: ch - y0 + j });
  }
  return out;
}

const signature = (calls) => calls.map((c) =>
  `${c.kind}:${c.x1},${c.y1},${c.x2},${c.y2}`).join("|");

const BOARD = { width: 480, height: 300 };

/* --------------------------------------------- 1. defaults, ranges, no game */

{
  equal("the defaults are N=25, Diff=80", C.start(), C.DEFAULTS);
  equal("the scrollbar ranges exclude visibleAmount from each maximum", C.RANGES, {
    n: { min: 5, max: 49, visible: 1, scrollMax: 50, start: 25 },
    diff: { min: 0, max: 195, visible: 5, scrollMax: 200, start: 80 },
  });
  equal("out-of-range and fractional values are clamped and truncated",
    C.start({ n: 900, diff: -12.9 }), { n: 49, diff: 0 });
  equal("the N scrollbar cannot go below 5, so N=0 is never drawn",
    C.start({ n: 0 }), { n: 5, diff: 80 });
  check("unknown options leave the defaults alone", (() => {
    const s = C.start({ n: undefined, diff: undefined, extra: 4 });
    return s.n === 25 && s.diff === 80 && !("extra" in s);
  })());
  check("withSetting changes a copy and never the position it was given", (() => {
    const s = C.start();
    const t = C.withSetting(s, "n", 49);
    return s.n === 25 && t.n === 49 && t.diff === s.diff;
  })());
  check("withSetting clamps past either end, like AWT does", (() => {
    return C.withSetting(C.start(), "n", -4).n === 5 &&
      C.withSetting(C.start(), "n", 999).n === 49 &&
      C.withSetting(C.start(), "diff", -1).diff === 0 &&
      C.withSetting(C.start(), "diff", 999).diff === 195;
  })());
  check("the illustration has no win and no loss",
    C.result(C.start()) === null && C.result(C.start({ n: 5, diff: 0 })) === null);
  check("N=5 draws 6 spoke positions and 36 fan segments (the loop is i <= N)", (() => {
    const L = C.layout(C.start({ n: 5 }), BOARD);
    return L.counts.positions === 6 && L.counts.fanLines === 36;
  })());
  check("N=49 draws 50 spoke positions and 300 fan segments", (() => {
    const L = C.layout(C.start({ n: 49 }), BOARD);
    return L.counts.positions === 50 && L.counts.fanLines === 300;
  })());
  check("each blue bundle has exactly three lines, one unit apart", (() => {
    const L = C.layout(C.start(), BOARD);
    return L.counts.blueEach === 3 && L.top.length === 3 && L.bottom.length === 3 &&
      L.top[1].y1 - L.top[0].y1 === 1 && L.top[2].y1 - L.top[1].y1 === 1 &&
      L.bottom[1].y1 - L.bottom[0].y1 === 1 && L.bottom[2].y1 - L.bottom[1].y1 === 1;
  })());
  check("Diff=0 makes the two blue bundles overlap exactly", (() => {
    const cl = C.claims(C.start({ diff: 0 }), BOARD);
    return cl.bundlesOverlap && cl.bandGap === 0;
  })());
  check("an odd Diff on a 300-high board leaves a gap of Diff+1", (() => {
    const cl = C.claims(C.start({ diff: 81 }), BOARD);
    return cl.bandGap === 82 && cl.expectedGap === 82 && cl.gapMatchesExpected;
  })());
  check("Diff=195 on a 300-high board leaves a gap of 196", (() => {
    const cl = C.claims(C.start({ diff: 195 }), BOARD);
    return cl.bandGap === 196 && cl.gapMatchesExpected;
  })());
  check("the band handle sits on the middle line of the top bundle", (() => {
    const s = C.start({ diff: 28 });
    const p = C.bandHandlePoint(s, BOARD);
    const L = C.layout(s, BOARD);
    return p.x === BOARD.width - 24 && p.y === L.y0 && L.top[1].y1 === p.y;
  })());
  check("dragging the band handle back gives the gap (Diff, or Diff+1 when odd, clamped at 195)", (() => {
    for (let diff = 0; diff <= 195; diff++) {
      const s = C.start({ diff });
      const back = C.diffFromY(C.bandHandlePoint(s, BOARD).y, BOARD);
      const expected = Math.min(195, 300 - 2 * Math.trunc((300 - diff) / 2));
      if (back !== expected) return false;
    }
    return true;
  })());
  check("dragging the band handle to either extreme reaches the scrollbar ends", (() => {
    return C.diffFromY(150, BOARD) === 0 && C.diffFromY(110, BOARD) === 80 &&
      C.diffFromY(-999, BOARD) === 195 && C.diffFromY(9999, BOARD) === 0;
  })());
  check("the fan handle sits on the shared endpoint of the i=1 spokes", (() => {
    const s = C.start({ n: 25 });
    const p = C.fanHandlePoint(s, BOARD);
    const L = C.layout(s, BOARD);
    const top1 = L.fanTop.find((c) => c.i === 1 && c.k === 0);
    const bot1 = L.fanBottom.find((c) => c.i === 1 && c.k === 0);
    return p.y === L.cy && p.x === top1.x2 && p.x === bot1.x2 &&
      top1.y2 === p.y && bot1.y2 === p.y;
  })());
  check("reading the fan handle back gives N to within two, for every N (large N share a rounded endpoint)", (() => {
    for (let n = 5; n <= 49; n++) {
      const s = C.start({ n });
      const back = C.fanFromX(C.fanHandlePoint(s, BOARD).x, BOARD);
      if (Math.abs(back - n) > 2) return false;
    }
    return true;
  })());
  check("dragging the fan handle to the extremes reaches the scrollbar ends", (() => {
    return C.fanFromX(-50, BOARD) === 49 && C.fanFromX(100000, BOARD) === 5;
  })());
}

/* ----------------- 2. every drawing call, against the second transcription */

{
  const sizes = [
    BOARD, // the page's board: every setting below
    { width: 400, height: 300 },
    { width: 500, height: 300 },
    { width: 320, height: 200 },
    { width: 375, height: 281 },
    { width: 37, height: 23 },
  ];
  let cases = 0, same = true, countsOK = true, countsOtherOK = true,
    blueOK = true, fanOK = true, gapsOK = true, spacingOK = true,
    thirdsOK = true, spanOK = true, symmetryOK = true;
  const fullSettings = (size) => size === BOARD;

  for (const size of sizes) {
    const ns = [];
    for (let n = 5; n <= 49; n++) ns.push(n);
    const diffs = fullSettings(size)
      ? Array.from({ length: 196 }, (_, i) => i)
      : [0, 1, 79, 80, 81, 194, 195];
    for (const n of ns) {
      for (const diff of diffs) {
        const state = { n, diff };
        const L = C.layout(state, size);
        const cl = C.claims(state, size);
        const old = appletCalls(n, diff, size.width, size.height);
        if (signature(L.calls) !== signature(old)) {
          if (same) console.error(`  first drawing mismatch at ${JSON.stringify({ state, size })}`);
          same = false;
        }
        const countsHere = L.counts.positions === n + 1 &&
          L.counts.fanLines === 6 * (n + 1) && L.counts.blueEach === 3 &&
          L.calls.length === 6 * (n + 1) + 6;
        if (size === BOARD) { if (!countsHere) countsOK = false; }
        else if (!countsHere) countsOtherOK = false;
        if (!cl.blueHorizontal || !cl.blueSpacingOne || !cl.everyStrokeIsOneSegment) blueOK = false;
        if (!cl.fanOnMidline || !cl.fanStartsAtApexes || !cl.endpointsOrdered ||
          !(cl.maxEndpointError <= 0.5 + 1e-9)) fanOK = false;
        if (!cl.gapMatchesExpected || cl.bandGap < 0) gapsOK = false;
        /* Successive middle-line endpoints differ by floor or ceil of the
           exact spacing Width/N, because each is rounded separately. */
        const step = size.width / n;
        for (let i = 1; i < L.endpoints.length; i++) {
          const d = L.endpoints[i] - L.endpoints[i - 1];
          if (d !== Math.floor(step) && d !== Math.ceil(step)) spacingOK = false;
        }
        /* Each spoke position is drawn three times, shifted one unit left
           (and one unit up at the apex end) per copy. */
        for (const c of L.fanTop) {
          const base = L.fanTop.find((b) => b.i === c.i && b.k === 0);
          if (c.x1 !== base.x1 - c.k || c.x2 !== base.x2 - c.k ||
            c.y1 !== base.y1 - c.k || c.y2 !== base.y2) thirdsOK = false;
        }
        for (const c of L.fanBottom) {
          const base = L.fanBottom.find((b) => b.i === c.i && b.k === 0);
          if (c.x1 !== base.x1 - c.k || c.x2 !== base.x2 - c.k ||
            c.y1 !== base.y1 - c.k || c.y2 !== base.y2) thirdsOK = false;
        }
        if (cl.firstEndpoint !== -1 || cl.lastEndpoint !== size.width - 1) spanOK = false;
        for (let i = 0; i < L.endpoints.length; i++) {
          const pair = L.endpoints[i] + L.endpoints[L.endpoints.length - 1 - i];
          if (Math.abs(pair - (size.width - 2)) > 1) symmetryOK = false;
        }
        cases++;
      }
    }
  }

  check(`core and second transcription make the same ${cases} pictures, call by call`, same);
  check("spoke and blue counts match the loops on the page board for all 8,820 settings", countsOK);
  check("spoke and blue counts match the loops on other board sizes too", countsOtherOK);
  check("the blue lines are horizontal, full width, one unit apart, in every picture", blueOK);
  check("every spoke ends on the middle line, starts at an apex, and endpoints round to within half a unit", fanOK);
  check("the blue bundles are the expected gap apart (Diff, rounded by halving) in every picture", gapsOK);
  check("successive spoke endpoints are floor or ceil of the exact spacing Width/N", spacingOK);
  check("each spoke is drawn three times, shifted one unit left per copy", thirdsOK);
  check("the spoke endpoints span from one unit left of the board to one unit short of its right edge", spanOK);
  check("spoke positions pair up symmetrically about the centre to within one unit", symmetryOK);
}

/* -------------------------- 3. the picture's claims, checked directly */

{
  check("changing the fan count never moves a blue line", (() => {
    const a = C.layout(C.start({ n: 5, diff: 80 }), BOARD);
    const b = C.layout(C.start({ n: 49, diff: 80 }), BOARD);
    return JSON.stringify(a.top) === JSON.stringify(b.top) &&
      JSON.stringify(a.bottom) === JSON.stringify(b.bottom);
  })());
  check("changing the blue gap never moves a fan spoke", (() => {
    const a = C.layout(C.start({ n: 25, diff: 0 }), BOARD);
    const b = C.layout(C.start({ n: 25, diff: 195 }), BOARD);
    return JSON.stringify(a.fanTop) === JSON.stringify(b.fanTop) &&
      JSON.stringify(a.fanBottom) === JSON.stringify(b.fanBottom);
  })());
  check("the outermost spokes join the apexes to opposite middle corners (offset by one)", (() => {
    const L = C.layout(C.start({ n: 25 }), BOARD);
    const leftTop = L.fanTop.find((c) => c.i === 0 && c.k === 0);
    const rightTop = L.fanTop.find((c) => c.i === 25 && c.k === 0);
    const leftBot = L.fanBottom.find((c) => c.i === 0 && c.k === 0);
    const rightBot = L.fanBottom.find((c) => c.i === 25 && c.k === 0);
    return leftTop.x1 === 239 && leftTop.y1 === -1 && leftTop.x2 === -1 && leftTop.y2 === 150 &&
      rightTop.x2 === 479 && rightTop.y2 === 150 &&
      leftBot.y1 === 299 && leftBot.x2 === -1 &&
      rightBot.y1 === 299 && rightBot.x2 === 479;
  })());
  check("the middle spoke (when N is even) ends in the centre column", (() => {
    const L = C.layout(C.start({ n: 24 }), BOARD);
    const mid = L.fanTop.find((c) => c.i === 12 && c.k === 0);
    return mid.x2 === 239 && mid.y2 === 150;
  })());
  check("no setting draws a blue line off the top or bottom of the page board", (() => {
    let ok = true;
    for (let diff = 0; diff <= 195; diff++) {
      const L = C.layout(C.start({ diff }), BOARD);
      for (const b of L.top.concat(L.bottom)) {
        if (b.y1 < 0 || b.y1 > BOARD.height) ok = false;
      }
    }
    return ok;
  })());
  check("at Diff=0 the blue bundles coincide with the middle line the spokes end on", (() => {
    const L = C.layout(C.start({ diff: 0 }), BOARD);
    return L.top[1].y1 === L.cy && L.bottom[1].y1 === L.cy && L.cy === 150;
  })());
}

done("wundt-illusion");
