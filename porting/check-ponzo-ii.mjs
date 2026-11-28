#!/usr/bin/env node
"use strict";

/*
 * Logic test for ponzo-ii/ponzo-ii-core.js.
 *
 *   node porting/check-ponzo-ii.mjs
 *
 * Five things are checked:
 *  1. the four scrollbars, their AWT-reachable ranges, the reset and the done
 *     marker;
 *  2. a second transcription of PonzoIICanvas.Draw() and DrawFatLine(), read
 *     from javap -c -p, compared with the core over the *whole* option space
 *     (7 x 96 x 41 x 9 = 247,968 pictures) and over 2,000 random canvas sizes;
 *  3. the cut-the-knot page's only claim, "the circles do not necessarily
 *     look aligned, although they always are", checked on every one of those
 *     pictures: every centre's y is the same int height/2;
 *  4. the equal outer and inner radii, the odd/even V-count quirk, and the
 *     envelope of the fat-line thickening;
 *  5. the added handles' target values, refused moves and status text.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ponzo-ii/ponzo-ii-core.js", "PonzoIiCore");

/* ---------------------- a second transcription of the applet's own bytecode */

/** Java int division: truncate towards zero, not Math.floor. */
const truncDiv = (a, b) => (a / b) | 0;
/** Java Math.round(double) for the positive operands this applet passes. */
const javaRound = (x) => Math.floor(x + 0.5);

/**
 * Draw() and DrawFatLine() written out again from javap -c -p without using
 * anything in the core. `lines` is the list of drawLine calls DrawFatLine
 * would make, so a shared mistake in the thickening cannot hide.
 */
function bytecodePicture(o, w, h) {
  const N = o.N, red = o.r, lean = o.A, thick = o.E;
  const radius = javaRound(w / (3 * N + 1));
  const left = truncDiv(w - radius * (3 * N + 1), 2);
  const middle = truncDiv(h, 2);
  const spot = javaRound(((100 - red) * radius) / 100);

  const centres = [];
  for (let i = 0; i < N; i++) {
    const x = left + 3 * i * radius + radius;
    centres.push([x, middle, radius, spot]);
  }

  const vs = [];
  const limit = N % 2 === 1 ? N : N + 1;
  for (let i = 0; i < limit; i++) {
    const x = left + 3 * i * radius + radius;
    for (let j = 0; j < 2; j++) {
      const y = middle + (j === 0 ? -radius : radius);
      const arms = [
        [x - 3 * radius, y + lean, x, y - lean],
        [x, y - lean, x + 3 * radius, y + lean],
      ];
      const lines = [];
      for (const arm of arms) {
        const [x1, y1, x2, y2] = arm;
        for (let k = 1 - thick; k < thick; k++) {
          lines.push([x1 + k, y1 + k, x2 + k, y2 + k]);
          lines.push([x1, y1 + k, x2 + k, y2]);
        }
      }
      vs.push({ i, j, armA: arms[0], armB: arms[1], lines });
    }
  }
  return { radius, left, middle, spot, limit, centres, vs };
}

/** Cheap comparable summary for the exhaustive sweep (no arrays retained). */
function pictureSignature(o, w, h) {
  const a = bytecodePicture(o, w, h);
  const first = a.centres[0], last = a.centres[a.centres.length - 1];
  const v = a.vs[0], z = a.vs[a.vs.length - 1];
  const strokes = a.vs.length * 2 * (2 * o.E - 1);
  return [
    a.radius, a.left, a.middle, a.spot, a.limit, a.centres.length,
    ...first, ...last, ...v.armA, ...v.armB, ...z.armA, ...z.armB, strokes,
  ].join(",");
}

function coreSignature(s, w, h) {
  const g = C.compute(s, { width: w, height: h });
  const first = g.circles[0], last = g.circles[g.circles.length - 1];
  const v = g.vs[0], z = g.vs[g.vs.length - 1];
  const strokes = g.vs.length * 2 * (2 * g.E - 1);
  return [
    g.R, g.x0, g.ymid, g.inner, g.count, g.circles.length,
    first.x, first.y, first.radius, first.inner,
    last.x, last.y, last.radius, last.inner,
    v.left.a.x, v.left.a.y, v.left.b.x, v.left.b.y,
    v.right.a.x, v.right.a.y, v.right.b.x, v.right.b.y,
    z.left.a.x, z.left.a.y, z.left.b.x, z.left.b.y,
    z.right.a.x, z.right.a.y, z.right.b.x, z.right.b.y,
    strokes,
  ].join(",");
}

/** Full comparison: circles, every V arm and every fat-line draw. */
function matchesExactly(s, w, h) {
  const g = C.compute(s, { width: w, height: h });
  const a = bytecodePicture(s, w, h);
  if (g.R !== a.radius || g.x0 !== a.left || g.ymid !== a.middle || g.inner !== a.spot ||
      g.count !== a.limit || g.circles.length !== a.centres.length || g.vs.length !== a.vs.length) {
    return false;
  }
  for (let i = 0; i < a.centres.length; i++) {
    const c = g.circles[i], q = a.centres[i];
    if (c.x !== q[0] || c.y !== q[1] || c.radius !== q[2] || c.inner !== q[3]) return false;
    if (c.outerBox.x !== q[0] - q[2] || c.outerBox.y !== q[1] - q[2] ||
        c.outerBox.w !== 2 * q[2] || c.outerBox.h !== 2 * q[2]) return false;
    if (c.innerBox.x !== q[0] - q[3] || c.innerBox.y !== q[1] - q[3]) return false;
  }
  for (let i = 0; i < a.vs.length; i++) {
    const v = g.vs[i], q = a.vs[i];
    const arms = [[v.left.a, v.left.b], [v.right.a, v.right.b]];
    for (const [k, arm] of arms.entries()) {
      const expected = k === 0 ? q.armA : q.armB;
      if (arm[0].x !== expected[0] || arm[0].y !== expected[1] ||
          arm[1].x !== expected[2] || arm[1].y !== expected[3]) return false;
    }
  }
  const strokes = C.fatStrokes(g).map((p) => p.join(","));
  const wanted = a.vs.flatMap((v) => v.lines.map((p) => p.join(",")));
  return strokes.length === wanted.length && strokes.every((p, i) => p === wanted[i]);
}

/* -------------------------------------------- 1. the opening board and moves */

{
  const s = C.start();
  equal("the four scrollbars open at the applet's constructor values",
    [s.N, s.r, s.A, s.E], [5, 10, 10, 2]);
  equal("the visible amounts and raw maxima match the AWT constructors",
    C.OPTION_NAMES.map((n) => [C.OPTIONS[n].visible, C.OPTIONS[n].min, C.OPTIONS[n].rawMax]),
    [[1, 3, 10], [10, 5, 110], [10, 0, 50], [2, 1, 11]]);
  equal("the reachable ranges stop at maximum minus visible",
    C.OPTION_NAMES.map((n) => [C.OPTIONS[n].min, C.OPTIONS[n].max]),
    [[3, 9], [5, 100], [0, 40], [1, 9]]);
  check("the canvas is the 500x300 applet minus its 66px panel and 10px imprint",
    C.WIDTH === 500 && C.HEIGHT === 224 && C.APPLET_HEIGHT === 300);

  const g = C.compute(s);
  equal("the opening Draw() locals are R=31, x0=2, ymid=112, inner=28",
    [g.R, g.x0, g.ymid, g.inner, g.count], [31, 2, 112, 28, 5]);
  equal("the five opening circle centres are x0 + R + 3iR",
    g.circles.map((c) => c.x), [33, 126, 219, 312, 405]);
  check("the opening V arms have the applet's lean of 10",
    g.vs[0].left.a.y === 91 && g.vs[0].left.b.y === 71 &&
    g.vs[0].right.b.y === 91 && g.vs[1].left.a.y === 153);
  check("an untouched picture has no outcome", C.result(s) === null && s.moves === 0);
  check("the status reports one shared horizontal line and the radii",
    /5 circles, all on the same horizontal line at y = 112/.test(C.describe(s)) &&
    /radius 31 and an inner spot of radius 28/.test(C.describe(s)));
  const moves = C.legalMoves(s);
  check("the four scrollbars and Reset are the legal moves",
    moves.length === 5 && moves.filter((m) => m.type === "option").length === 4 &&
    moves.some((m) => m.type === "reset"));
}

/* ------------------------------------- 2. clamps, refused moves, done, reset */

{
  check("each scrollbar clamps at both reachable ends",
    C.clampOption("N", -8) === 3 && C.clampOption("N", 99) === 9 &&
    C.clampOption("r", 1) === 5 && C.clampOption("r", 999) === 100 &&
    C.clampOption("A", -99) === 0 && C.clampOption("A", 999) === 40 &&
    C.clampOption("E", 0) === 1 && C.clampOption("E", 999) === 9);
  check("a scrollbar rounds to the nearest integer",
    C.clampOption("A", 12.6) === 13 && C.clampOption("E", 2.4) === 2);
  check("unknown names, NaN, null, bad moves and a missing move are refused",
    C.clampOption("nonesuch", 7) === null && C.clampOption("N", NaN) === null &&
    C.clampOption("r", null) === null && C.move(null, { type: "option", name: "N" }) === null &&
    C.move(C.start(), { type: "option", name: "N", value: NaN }) === null &&
    C.move(C.start(), { type: "option", name: "z", value: 5 }) === null &&
    C.move(C.start(), { type: "handle" }) === null && C.move(C.start(), null) === null);
  const moved = C.move(C.start(), { type: "option", name: "A", value: 40 });
  check("a change counts one move and finishes the exploration as done",
    moved.A === 40 && moved.moves === 1 && C.result(moved) === "done");
  check("Reset restores the four constructor values and clears the outcome",
    C.reset(moved).N === 5 && C.reset(moved).r === 10 && C.reset(moved).A === 10 &&
    C.reset(moved).E === 2 && C.result(C.reset(moved)) === null &&
    C.move(moved, { type: "reset" }).moves === 0);
  check("the handle targets map to the applet's A and r scrollbars",
    C.clampOption("A", 40) === 40 && C.clampOption("r", 5) === 5 &&
    C.compute(C.start({ r: 100 })).inner === 0 &&
    C.compute(C.start({ r: 5 })).inner === javaRound(0.95 * 31));
}

/* ---------------------- 3. the whole option space against the second reading */

let wrongSignature = 0, misaligned = 0, unequal = 0, wrongParity = 0;
{
  let pictures = 0;
  for (let n = 3; n <= 9; n++) {
    for (let r = 5; r <= 100; r++) {
      for (let a = 0; a <= 40; a++) {
        for (let e = 1; e <= 9; e++) {
          const s = C.start({ N: n, r, A: a, E: e });
          const g = C.compute(s);
          pictures++;
          if (coreSignature(s, C.WIDTH, C.HEIGHT) !== pictureSignature(s, C.WIDTH, C.HEIGHT)) {
            wrongSignature++;
          }
          if (!g.aligned || g.circles.some((c) => c.y !== g.ymid || c.y !== 112)) misaligned++;
          if (!g.equalRadii || g.circles.some((c) => c.radius !== g.R || c.inner !== g.inner)) unequal++;
          if (g.count !== (n % 2 === 1 ? n : n + 1) || g.vs.length !== 2 * g.count) wrongParity++;
        }
      }
    }
  }
  check(`all ${pictures} option combinations match the bytecode transcription`,
    wrongSignature === 0, `${wrongSignature} signature mismatches`);
  check("the page's 'they always are [aligned]' claim holds on all 247,968 pictures",
    misaligned === 0, `${misaligned} misaligned pictures`);
  check("every circle in every picture has the same outer and inner radius",
    unequal === 0, `${unequal} unequal pictures`);
  check("the odd/even V quirk holds: an even N gets one V past the last circle",
    wrongParity === 0, `${wrongParity} bad V counts`);
}

/* -------------------------------- 4. random sizes, full strokes, edge cases */

{
  const random = rng(20261128);
  let mismatches = 0;
  for (let t = 0; t < 2000; t++) {
    const s = C.start({
      N: 3 + Math.floor(random() * 7),
      r: 5 + Math.floor(random() * 96),
      A: Math.floor(random() * 41),
      E: 1 + Math.floor(random() * 9),
    });
    const w = 120 + Math.floor(random() * 1000);
    const h = 40 + Math.floor(random() * 600);
    if (!matchesExactly(s, w, h)) mismatches++;
  }
  check("2,000 random sizes match every circle, V arm and fat-line stroke",
    mismatches === 0, `${mismatches} pictures differed`);
}

{
  const thin = C.start({ E: 1, N: 3, A: 0 });
  const g = C.compute(thin);
  const strokes = C.fatStrokes(g);
  equal("E=1 draws exactly two strokes per V arm (k=0 only)",
    [g.vs.length, strokes.length], [6, 24]);
  check("fat-line offsets begin at 1-E and are asymmetric, as in DrawFatLine", (() => {
    const t = C.compute(C.start({ E: 3, N: 3 }));
    const arm = t.vs[0].left, k = 1 - t.E;
    const lines = C.fatStrokes(t).map((p) => p.join(","));
    return lines.includes([arm.a.x + k, arm.a.y + k, arm.b.x + k, arm.b.y + k].join(",")) &&
      lines.includes([arm.a.x, arm.a.y + k, arm.b.x + k, arm.b.y].join(",")) &&
      !lines.includes([arm.a.x + k, arm.a.y + k, arm.b.x + k, arm.b.y + k + 1].join(","));
  })());
  const wide = C.compute(C.start({ N: 9 }));
  check("N=9 makes R*(3N+1) exceed the board, so x0 is negative as in the applet",
    wide.x0 === -2 && wide.R === 18 && wide.circles[0].x - wide.R === -2);
  check("r=100 erases the inner spot and r=5 leaves the widest ring",
    C.compute(C.start({ r: 100 })).inner === 0 &&
    C.compute(C.start({ r: 5 })).inner === 29);
  check("changing the lean and thickness never moves or resizes a circle", (() => {
    const a = C.compute(C.start({ A: 0, E: 1 })).circles;
    const b = C.compute(C.start({ A: 40, E: 9 })).circles;
    return JSON.stringify(a) === JSON.stringify(b);
  })());
  check("the centre spacing is always three radii, whatever the settings", (() => {
    for (let n = 3; n <= 9; n++) {
      const g = C.compute(C.start({ N: n }));
      for (let i = 1; i < g.circles.length; i++) {
        if (g.circles[i].x - g.circles[i - 1].x !== 3 * g.R) return false;
      }
    }
    return true;
  })());
}

done("ponzo-ii");
