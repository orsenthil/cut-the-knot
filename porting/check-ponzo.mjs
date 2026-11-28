#!/usr/bin/env node
"use strict";

/*
 * Logic test for ponzo/ponzo-core.js.
 *
 *   node porting/check-ponzo.mjs
 *
 * Five things are checked:
 *  1. the applet's opening scrollbars, its canvas size, its Reset and its
 *     clamps at both ends of every control;
 *  2. a second transcription of PonzoCanvas.reset() and Draw(), written from
 *     javap -c -p with Java's own int-division behaviour, compared against
 *     the core over every N x Diff pair, every W x H x Gap triple (over a
 *     million pictures) and thousands of random complete settings;
 *  3. the cut-the-knot page's claim that the two red blocks are "exactly the
 *     same size", checked on all of those pictures, including moved blocks;
 *  4. the geometric depth cue behind the qualitative "do not appear as such"
 *     claim: guide-line spacing at the two blocks, the vanishing point and
 *     the parallel-line edge cases;
 *  5. the added handles' clamps, refused moves and the done result.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ponzo/ponzo-core.js", "PonzoCore");

/* ------------------------- a second transcription of the applet's bytecode */

/** Java int division: `(a/b)|0` truncates towards zero, unlike Math.floor. */
const jdiv = (a, b) => ((a / b) | 0);

/**
 * PonzoCanvas.reset() and Draw(), transcribed from `javap -c -p` into plain
 * numbers. No use of the core's helpers, so a shared mistake cannot hide.
 */
function appletGeometry(s, size) {
  const w = size ? size.width : 400;
  const h = size ? size.height : 328;
  const canvas = { w, h };

  // reset(): three*height/2, then the four int fields.
  const LSide = jdiv(jdiv(3 * h, 2), s.N - 1);
  const YL0 = jdiv(h - LSide * (s.N - 1), 2);
  const RSide = jdiv(jdiv(3 * h, 2) - s.Diff, s.N - 1);
  const YR0 = jdiv(h - RSide * (s.N - 1), 2);

  // Draw(): N lines from the left edge to the right edge.
  const lines = [];
  for (let i = 0; i < s.N; i++) {
    lines.push([0, YL0 + LSide * i, w, YR0 + RSide * i]);
  }

  // Draw(): the five local ints and the two identical red fillRects.
  const barW = jdiv(w * s.W, 100);
  const gap = jdiv(w * s.Gap, 100);
  const barH = jdiv(h * s.H, 100);
  const x = jdiv(w - 2 * barW - gap, 2);
  const y = jdiv(h - barH, 2);
  const rects = [[x, y, barW, barH], [x + barW + gap, y, barW, barH]];

  return { LSide, YL0, RSide, YR0, lines, barW, gap, barH, x, y, rects, canvas };
}

const sameScalars = (g, a) =>
  g.LSide === a.LSide && g.YL0 === a.YL0 && g.RSide === a.RSide && g.YR0 === a.YR0 &&
  g.barW === a.barW && g.gap === a.gap && g.barH === a.barH && g.x === a.x && g.y === a.y &&
  g.left.w === a.rects[0][2] && g.left.h === a.rects[0][3] &&
  g.right.w === a.rects[1][2] && g.right.h === a.rects[1][3] &&
  g.left.x - g.left.dx === a.rects[0][0] && g.left.y - g.left.dy === a.rects[0][1] &&
  g.right.x - g.right.dx === a.rects[1][0] && g.right.y - g.right.dy === a.rects[1][1];

const sameRails = (g, a) => {
  if (g.rails.length !== a.lines.length) return false;
  return g.rails.every((l, i) => {
    const q = a.lines[i];
    return l.a.x === q[0] && l.a.y === q[1] && l.b.x === q[2] && l.b.y === q[3];
  });
};

/* ------------------------------------------------------ 1. the opening board */

{
  const s = C.start();
  equal("the five scrollbars open at the applet's constructor values",
    [s.N, s.Diff, s.W, s.H, s.Gap], [25, 400, 2, 60, 30]);
  equal("the scrollbar ranges match the five java.awt.Scrollbar constructors",
    C.OPTION_NAMES.map((n) => [C.OPTIONS[n].min, C.OPTIONS[n].max]),
    [[5, 30], [0, 400], [0, 100], [0, 100], [0, 100]]);
  check("the canvas is the 400x400 applet tag minus the 72px control strip",
    C.WIDTH === 400 && C.HEIGHT === 328 && C.PANEL_HEIGHT === 72);

  const g = C.compute(s);
  equal("the opening rails are LSide 20, YL0 -76, RSide 3, YR0 128",
    [g.LSide, g.YL0, g.RSide, g.YR0], [20, -76, 3, 128]);
  equal("the opening red rectangles are the Draw() locals",
    [g.x, g.y, g.barW, g.barH, g.gap, g.right.x], [132, 66, 8, 196, 120, 260]);
  check("both opening blocks are the exact same rectangle size",
    g.sameSize && g.left.w === g.right.w && g.left.h === g.right.h);
  check("an untouched illustration has no outcome", C.result(s) === null && s.moves === 0);
  check("the status reports equal blocks and the off-board vanishing point",
    /25 guide lines; each red block is 8 by 196 board units — the same size/.test(C.describe(s)) &&
    /meet at \(471, 164\) off the board/.test(C.describe(s)));
  check("the guide lines crowd together from left to right at the opening",
    Math.abs(g.spacingLeft - 14.22) < 1e-9 && Math.abs(g.spacingRight - 8.78) < 1e-9 &&
    g.spacingRight < g.spacingLeft);
  check("the simple depth-cue model sees the right block as larger",
    g.apparentRight > g.apparentLeft && Math.abs(g.barW - g.right.w) === 0);
  check("the eight legal moves are five sliders, two blocks and Reset",
    C.legalMoves(s).length === 8 &&
    C.legalMoves(s).filter((m) => m.type === "option").length === 5 &&
    C.legalMoves(s).filter((m) => m.type === "block").length === 2 &&
    C.legalMoves(s).some((m) => m.type === "reset"));
}

/* -------------------------------------- 2. controls, clamps and refused moves */

{
  const s = C.start();
  check("every scrollbar clamps at both ends like java.awt.Scrollbar",
    C.clampOption("N", -9) === 5 && C.clampOption("N", 999) === 30 &&
    C.clampOption("Diff", -1) === 0 && C.clampOption("Diff", 9999) === 400 &&
    C.clampOption("W", -1) === 0 && C.clampOption("W", 999) === 100 &&
    C.clampOption("H", -1) === 0 && C.clampOption("H", 999) === 100 &&
    C.clampOption("Gap", -1) === 0 && C.clampOption("Gap", 999) === 100);
  check("a scrollbar value is rounded to the nearest int",
    C.clampOption("N", 12.6) === 13 && C.clampOption("Gap", 30.4) === 30);
  check("unknown keys, NaN, null and non-moves are refused",
    C.clampOption("nonesuch", 10) === null && C.clampOption("N", NaN) === null &&
    C.clampOption("W", null) === null && C.move(s, { type: "nonesuch" }) === null &&
    C.move(s, { type: "option", name: "W", value: NaN }) === null &&
    C.move(s, { type: "block", name: "middle", point: { x: 1, y: 1 } }) === null &&
    C.move(s, null) === null);
  const moved = C.move(s, { type: "option", name: "Diff", value: 0 });
  check("a change finishes the play as done and counts one move",
    moved.Diff === 0 && moved.moves === 1 && C.result(moved) === "done");
  check("Reset restores all five scrollbars and both blocks", (() => {
    const r = C.reset(moved);
    return r.N === 25 && r.Diff === 400 && r.W === 2 && r.H === 60 && r.Gap === 30 &&
      r.left.dx === 0 && r.left.dy === 0 && r.right.dx === 0 && r.right.dy === 0 &&
      C.result(r) === null;
  })());
  check("an untouched block starts at the Draw() rectangle centre", (() => {
    const g = C.compute(s);
    return g.leftCenter.x === 136 && g.leftCenter.y === 164 &&
      g.rightCenter.x === 264 && g.rightCenter.y === 164;
  })());
  check("dragging a block changes only its offset, never its size", (() => {
    const m = C.move(s, { type: "block", name: "left", point: { x: 200, y: 100 } });
    const g = C.compute(m);
    return m.left.dx === 64 && m.left.dy === -64 && g.leftCenter.x === 200 &&
      g.leftCenter.y === 100 && g.sameSize && g.rightCenter.x === 264;
  })());
  check("block centres are clamped to remain on the board", (() => {
    const m = C.move(s, { type: "block", name: "right", point: { x: 10000, y: -10000 } });
    const g = C.compute(m);
    return g.rightCenter.x <= C.WIDTH - g.barW / 2 && g.rightCenter.y >= g.barH / 2 &&
      g.rightCenter.x === 396 && g.rightCenter.y === 98;
  })());
  check("a later slider change keeps a dragged block on the board", (() => {
    let m = C.move(s, { type: "block", name: "left", point: { x: 396, y: 300 } });
    m = C.move(m, { type: "option", name: "W", value: 100 });
    const g = C.compute(m);
    return g.barW === 400 && g.leftCenter.x <= C.WIDTH - g.barW / 2 &&
      g.leftCenter.y <= C.HEIGHT - g.barH / 2 && g.sameSize;
  })());
  const wide = C.compute(C.start({ W: 100, H: 100, Gap: 100 }));
  check("the applet's max sliders make the blocks fill and overhang the board",
    wide.barW === 400 && wide.barH === 328 && wide.gap === 400 && wide.x === -400 &&
    wide.left.x === -400 && wide.right.x === 400 && wide.sameSize);
  const zero = C.compute(C.start({ W: 0, H: 0, Gap: 0 }));
  check("zero-width and zero-height blocks are drawn as zero-size rectangles",
    zero.barW === 0 && zero.barH === 0 && zero.left.w === 0 && zero.right.h === 0 &&
    zero.x === 200 && zero.right.x === 200 && zero.sameSize);
  check("a very large gap puts the left block partly off the board, as in the applet",
    C.compute(C.start({ Gap: 100 })).left.x === -8);
}

/* ---------------- 3. the core against the applet, over the whole option space */

let badScalars = 0, badRails = 0;
{
  const WG = [[2, 60, 30], [0, 0, 0], [100, 100, 100], [37, 71, 13]];
  for (let n = 5; n <= 30; n++) {
    for (let diff = 0; diff <= 400; diff += 1) {
      for (const [w, h, gap] of WG) {
        const s = C.start({ N: n, Diff: diff, W: w, H: h, Gap: gap });
        const g = C.compute(s);
        const a = appletGeometry(s);
        if (!sameScalars(g, a)) badScalars++;
        if (!sameRails(g, a)) badRails++;
      }
    }
  }
}
check("every N x Diff pair with four W/H/Gap triples matches reset() and Draw()",
  badScalars === 0 && badRails === 0, `${badScalars} scalar, ${badRails} rail mismatches`);

let badTriple = 0, unequalBlocks = 0, convergingCount = 0, wrongVanish = 0;
{
  for (let w = 0; w <= 100; w++) {
    for (let h = 0; h <= 100; h++) {
      for (let gap = 0; gap <= 100; gap++) {
        const s = C.start({ W: w, H: h, Gap: gap });
        const g = C.compute(s);
        const a = appletGeometry(s);
        if (!sameScalars(g, a)) badTriple++;
        // The page's one testable claim: both red blocks have the same size.
        if (!g.sameSize || g.left.w !== g.right.w || g.left.h !== g.right.h) unequalBlocks++;
        if (g.vanish) {
          convergingCount++;
          // The reported vanishing point lies on the first guide line.
          const yOnRail = g.YL0 + (g.vanish.x / C.WIDTH) * (g.YR0 - g.YL0);
          if (Math.abs(yOnRail - g.vanish.y) > 1e-8) wrongVanish++;
        } else parallelCount++;
      }
    }
  }
}
check("all 101 x 101 x 101 W/H/Gap pictures match a second bytecode transcription",
  badTriple === 0, `${badTriple} mismatches out of 1030301`);
check("the page's 'exactly the same size' claim holds for all 1030301 pictures",
  unequalBlocks === 0, `${unequalBlocks} unequal`);
check("the vanishing point always lies on the outer guide line",
  wrongVanish === 0, `${wrongVanish} wrong`);
check("every W/H/Gap picture has a vanishing point on the outer guide line",
  convergingCount === 1030301, `${convergingCount} converging`);

const rnd = rng(19130822);
let badRandom = 0, unequalRandom = 0;
{
  for (let i = 0; i < 5000; i++) {
    const s = C.start({
      N: 5 + Math.floor(rnd() * 26),
      Diff: Math.floor(rnd() * 401),
      W: Math.floor(rnd() * 101),
      H: Math.floor(rnd() * 101),
      Gap: Math.floor(rnd() * 101),
      left: { dx: Math.floor(rnd() * 81) - 40, dy: Math.floor(rnd() * 61) - 30 },
      right: { dx: Math.floor(rnd() * 81) - 40, dy: Math.floor(rnd() * 61) - 30 },
    });
    const g = C.compute(s);
    const a = appletGeometry(s);
    const movedOk =
      g.left.x === a.rects[0][0] + s.left.dx && g.left.y === a.rects[0][1] + s.left.dy &&
      g.right.x === a.rects[1][0] + s.right.dx && g.right.y === a.rects[1][1] + s.right.dy &&
      g.left.w === a.rects[0][2] && g.right.h === a.rects[1][3];
    if (!sameScalars(g, a) || !movedOk || !sameRails(g, a)) badRandom++;
    if (!g.sameSize) unequalRandom++;
  }
}
check("5000 random complete settings match the applet, including moved blocks",
  badRandom === 0 && unequalRandom === 0, `${badRandom} geometry, ${unequalRandom} size errors`);

/* ------------------------------------- 4. the depth-cue claim and the edges */

{
  const parallel = C.compute(C.start({ Diff: 0 }));
  check("Diff 0 makes the guide lines parallel, with no vanishing point",
    parallel.LSide === parallel.RSide && parallel.vanish === null &&
    parallel.spacingLeft === parallel.spacingRight &&
    parallel.apparentLeft === parallel.apparentRight);
  let parallelDiffs = 0, convergingDiffs = 0;
  for (let diff = 0; diff <= 400; diff++) {
    const g = C.compute(C.start({ Diff: diff }));
    if (g.vanish === null) parallelDiffs++; else convergingDiffs++;
  }
  check("Diff 0 through 12 gives parallel rails; the other 388 settings converge",
    parallelDiffs === 13 && convergingDiffs === 388,
    `${parallelDiffs} parallel, ${convergingDiffs} converging`);
  const almost = C.compute(C.start({ Diff: 400 }));
  check("Diff 400 is the strongest convergence and the blocks sit in different spacing",
    almost.LSide === 20 && almost.RSide === 3 && almost.vanish.x > C.WIDTH &&
    Math.abs(almost.spacingLeft - almost.spacingRight) > 5 &&
    almost.apparentRight > almost.apparentLeft);
  const n5 = C.compute(C.start({ N: 5 }));
  const n30 = C.compute(C.start({ N: 30 }));
  check("the extreme line counts keep every rail finite",
    n5.rails.length === 5 && n30.rails.length === 30 &&
    n5.rails.every((l) => Number.isFinite(l.a.y) && Number.isFinite(l.b.y)) &&
    n30.rails.every((l) => Number.isFinite(l.a.y) && Number.isFinite(l.b.y)));
  check("the middle guide line stays on the board at the opening",
    (() => {
      const g = C.compute(C.start());
      const mid = g.rails[12];
      return mid.a.y === 164 && mid.b.y === 164 && mid.a.y === C.HEIGHT / 2;
    })());
  check("the blocks are drawn above the middle of the canvas",
    (() => {
      const g = C.compute(C.start());
      return g.left.y < C.HEIGHT / 2 && g.left.y + g.left.h / 2 === C.HEIGHT / 2;
    })());
  const changed = C.move(C.start(), { type: "option", name: "N", value: 30 });
  check("a changed picture speaks in plain words and is marked done",
    /30 guide lines/.test(C.describe(changed)) && C.result(changed) === "done" &&
    changed.moves === 1);
}

done("ponzo");
