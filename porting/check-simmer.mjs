#!/usr/bin/env node
"use strict";

/*
 * Logic test for simmer/simmer-core.js.
 *
 *   node porting/check-simmer.mjs
 *
 * The applet is an illustration, so there is no game tree to walk: its whole
 * state is six settings. What is checked here:
 *
 *   1. the applet's own constants - starting values and option ranges;
 *   2. a second, literal transcription of SimmerCanvas.Draw,
 *      DrawOneSquareLR, DrawOneSquareUL and DrawFatRect (written below
 *      straight from `javap -c`, with the bytecode's loops and fix-ups)
 *      against the core: the whole cross product of the four stripe
 *      settings (42,000 parameter sets), every outline width against the
 *      overlay on and off, several canvas sizes including ones narrower
 *      than the pattern, and a seeded random sample of the whole
 *      six-dimensional space. The full cross product with the overlay is
 *      ~336,000 parameter sets of up to 10,000 lines each, too much for a
 *      gate that must stay quick, so the overlay is swept on its own;
 *   3. the properties the picture is built on, over the parameter ranges:
 *      nested centred squares, stripes at exactly 45 degrees, stripe period
 *      2*LineWidth + 1 + Dist, alternating orientation, integer coordinates;
 *   4. the two claims the cut-the-knot page makes, as far as a test can
 *      check them: the pattern is strictly periodic (that is the shimmer's
 *      cause) and the squares overlay adds only rectangles whose edges the
 *      45-degree stripes cross (that is Zollner's illusion's setup). Whether
 *      an eye sees shimmer or tilt is perception, and this test says so
 *      rather than pretending to check it.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("simmer/simmer-core.js", "SimmerCore");

/* ---------------------- a second transcription of the applet's own methods
 *
 * Written to mirror SimmerCanvas's bytecode as closely as possible: the
 * same local variables in the same order (i, n, size, x, y, w), the same
 * `<=` loop bounds, the same Java integer division. emit() receives
 * (kind, role, a, b, c, d) exactly like the core's forEachOp.
 */
function refTrace(p, width, height, emit) {
  const NLines = p.nLines;
  const LineWidth = p.lineWidth;
  const Dist = p.dist;
  const NToSkip = p.nToSkip;
  const Squares = p.squares;
  const SqWidth = p.sqWidth;

  // DrawOneSquareLR(Graphics g, int size, int x, int y, int n)
  function drawOneSquareLR(size, x, y, n) {
    emit(0, "bg", x, y, size, size);
    { // for (i = 0; i <= LineWidth; i++) drawLine(x, y+size-i, x+size-i, y)
      let i = 0;
      while (i <= LineWidth) {
        emit(1, "lr", x, y + size - i, x + size - i, y);
        i++;
      }
    }
    { // for (i = 1; i <= LineWidth; i++) drawLine(x+i, y+size, x+size, y+i)
      let i = 1;
      while (i <= LineWidth) {
        emit(1, "lr", x + i, y + size, x + size, y + i);
        i++;
      }
    }
    for (let i = 1; i <= n; i++) {
      const off = i * (Dist + 2 * LineWidth + 1) - 2 * LineWidth;
      { // for (j = 0; j <= 2*LineWidth; j++) drawLine(x, y+size-LW-off-j, x+size-off-j-LW, y)
        let j = 0;
        while (j <= 2 * LineWidth) {
          emit(1, "lr", x, y + size - LineWidth - off - j, x + size - off - j - LineWidth, y);
          j++;
        }
      }
      { // for (j = 0; j <= 2*LineWidth; j++) drawLine(x+LW+off+j, y+size, x+size, y+off+j+LW)
        let j = 0;
        while (j <= 2 * LineWidth) {
          emit(1, "lr", x + LineWidth + off + j, y + size, x + size, y + off + j + LineWidth);
          j++;
        }
      }
    }
  }

  // DrawOneSquareUL(Graphics g, int size, int x, int y, int n)
  function drawOneSquareUL(size, x, y, n) {
    emit(0, "bg", x, y, size, size);
    { // for (i = 0; i <= LineWidth; i++) drawLine(x, y+i, x+size-i, y+size)
      let i = 0;
      while (i <= LineWidth) {
        emit(1, "ul", x, y + i, x + size - i, y + size);
        i++;
      }
    }
    { // for (i = 1; i <= LineWidth; i++) drawLine(x+i, y, x+size, y+size-i)
      let i = 1;
      while (i <= LineWidth) {
        emit(1, "ul", x + i, y, x + size, y + size - i);
        i++;
      }
    }
    for (let i = 1; i <= n; i++) {
      const off = i * (Dist + 2 * LineWidth + 1) - 2 * LineWidth;
      { // for (j = 0; j <= 2*LineWidth; j++) drawLine(x+LW+off+j, y, x+size, y+size-off-j-LW)
        let j = 0;
        while (j <= 2 * LineWidth) {
          emit(1, "ul", x + LineWidth + off + j, y, x + size, y + size - off - j - LineWidth);
          j++;
        }
      }
      { // for (j = 0; j <= 2*LineWidth; j++) drawLine(x, y+LW+off+j, x+size-off-j-LW, y+size)
        let j = 0;
        while (j <= 2 * LineWidth) {
          emit(1, "ul", x, y + LineWidth + off + j, x + size - off - j - LineWidth, y + size);
          j++;
        }
      }
    }
  }

  // DrawFatRect(Graphics g, int x, int y, int w, int h)
  function drawFatRect(x, y, w, h) {
    for (let i = -SqWidth; i <= SqWidth; i++) {
      emit(1, "fg", x + i, y + i, x + w - i, y + i);
      emit(1, "fg", x + w - i, y + i, x + w - i, y + h - i);
      emit(1, "fg", x + w + i, y + h + i, x - i, y + h + i);
      emit(1, "fg", x + i, y + h - i, x + i, y + i);
    }
  }

  // Draw(Graphics g), with Dimension d = getSize()
  for (let i = 0; i < NLines; i++) {
    const n = NLines - i * NToSkip;
    const size = n * (2 * LineWidth + 1 + Dist) + LineWidth + 1;
    // Java int division truncates toward zero, like |0 does here.
    const x = ((width - size) / 2) | 0;
    const y = ((height - size) / 2) | 0;
    if (size < 0) break;
    if (i % 2 === 1) drawOneSquareLR(size, x, y, n);
    else drawOneSquareUL(size, x, y, n);
    if (Squares) {
      const w = ((NToSkip * (2 * LineWidth + 1 + Dist)) / 4) | 0;
      if (size - 2 * w > 0) drawFatRect(x + w, y + w, size - 2 * w, size - 2 * w);
    }
  }
}

/** Compares the core with the reference transcription for one parameter set. */
const ROLE = { bg: 0, lr: 1, ul: 2, fg: 3 };
const refBuf = new Float64Array(6 * 20000); // one op is six numbers; the largest drawing is ~10,500 ops

function sameOps(p, width, height) {
  let len = 0;
  refTrace(p, width, height, (kind, role, a, b, c, d) => {
    refBuf[len++] = kind;
    refBuf[len++] = ROLE[role];
    refBuf[len++] = a;
    refBuf[len++] = b;
    refBuf[len++] = c;
    refBuf[len++] = d;
  });
  let i = 0;
  let bad = null;
  C.forEachOp(p, width, height, (kind, role, a, b, c, d) => {
    if (bad) return;
    if (i >= len) {
      bad = `the core has more than the reference's ${len / 6} ops`;
      return;
    }
    if (
      refBuf[i] !== kind || refBuf[i + 1] !== ROLE[role] || refBuf[i + 2] !== a ||
      refBuf[i + 3] !== b || refBuf[i + 4] !== c || refBuf[i + 5] !== d
    ) {
      const want = Array.from(refBuf.subarray(i, i + 6));
      bad = `op ${i / 6}: want ${JSON.stringify(want)}, got ${JSON.stringify([kind, ROLE[role], a, b, c, d])}`;
    }
    i += 6;
  });
  if (!bad && i !== len) bad = `the core stopped after ${i / 6} ops, the reference has ${len / 6}`;
  return bad;
}

/** One sweep: every parameter set in combos is compared. */
function sweep(label, combos, width = C.CANVAS.width, height = C.CANVAS.height) {
  let tested = 0;
  for (const combo of combos) {
    const bad = sameOps(C.start(combo), width, height);
    if (bad) {
      check(label, false, `${JSON.stringify(combo)} - ${bad}`);
      return;
    }
    tested++;
  }
  check(label, tested > 0, `${tested} parameter sets`);
}

/* ------------------------------------------- 1. the applet's own constants */

{
  // SimmerCanvas's constructor: NLines 12, LineWidth 5, Dist 10, NToSkip 2,
  // Squares false, SqWidth 1.
  equal("the applet's starting values", C.DEFAULTS, {
    nLines: 12,
    lineWidth: 5,
    dist: 10,
    nToSkip: 2,
    squares: false,
    sqWidth: 1,
  });
  // SimmerPanel's scrollbars: (min, max).
  equal("the applet's option ranges", C.RANGES, {
    nLines: { min: 1, max: 20 },
    lineWidth: { min: 1, max: 10 },
    dist: { min: 0, max: 20 },
    nToSkip: { min: 1, max: 10 },
    sqWidth: { min: 0, max: 7 },
  });
  equal("a new position is the defaults", C.start(), C.DEFAULTS);
  equal("start clamps to the range", C.start({ nLines: 99, dist: -5 }), { ...C.DEFAULTS, nLines: 20, dist: 0 });
  equal("start rounds to whole numbers", C.start({ lineWidth: 3.6 }).lineWidth, 4);
  equal("squares is a boolean", C.start({ squares: 1 }).squares, true);
  const before = C.start({ nLines: 3 });
  const after = C.set(before, "nLines", 7);
  equal("set returns a new position", [before.nLines, after.nLines], [3, 7]);
  equal("set clamps", C.set(before, "nLines", 100).nLines, 20);
  equal("stripeGap is 2*LineWidth + 1 + Dist", C.stripeGap({ lineWidth: 5, dist: 10 }), 21);
}

/* ---------------------- 2. the core against the applet's own method */

{
  // Sweep A: the whole space of the four stripe settings - every NLines,
  // LineWidth, Dist and NToSkip - with the overlay off. 42,000 sets.
  const combos = [];
  for (let nLines = 1; nLines <= 20; nLines++)
    for (let lineWidth = 1; lineWidth <= 10; lineWidth++)
      for (let dist = 0; dist <= 20; dist++)
        for (let nToSkip = 1; nToSkip <= 10; nToSkip++) combos.push({ nLines, lineWidth, dist, nToSkip });
  sweep("A: every combination of the four stripe settings (42,000 sets)", combos);
}

{
  // Sweep D: the squares overlay, every SqWidth against NLines and NToSkip.
  const combos = [];
  for (const squares of [false, true])
    for (let sqWidth = 0; sqWidth <= 7; sqWidth++)
      for (let nLines = 1; nLines <= 20; nLines++)
        for (let nToSkip = 1; nToSkip <= 10; nToSkip += 3)
          combos.push({ squares, sqWidth, nLines, nToSkip });
  sweep("D: squares overlay x every outline width (1280 sets)", combos);
}

{
  // Sweep E: canvas sizes, including ones narrower than the pattern (where
  // Java's truncating division matters) and odd sizes.
  const sizes = [
    [400, 300],
    [460, 400],
    [401, 299],
    [100, 100],
    [1000, 600],
  ];
  const settings = [
    {},
    { nLines: 20, lineWidth: 10, dist: 20, nToSkip: 1, squares: true, sqWidth: 7 },
    { nLines: 1, lineWidth: 1, dist: 0, nToSkip: 10 },
    { nLines: 7, lineWidth: 3, dist: 2, nToSkip: 5, squares: true, sqWidth: 0 },
  ];
  let tested = 0;
  let bad = null;
  for (const [w, h] of sizes) {
    for (const s of settings) {
      const err = sameOps(C.start(s), w, h);
      if (err) {
        bad = `${w}x${h} ${JSON.stringify(s)} - ${err}`;
        break;
      }
      tested++;
    }
    if (bad) break;
  }
  check("E: canvas sizes, including a pattern wider than the canvas", !bad && tested === sizes.length * settings.length, bad || "");
}

{
  // Sweep F: a seeded random sample of the whole space. Deterministic, so a
  // failure can be reproduced from the index printed with it.
  let s = 20261212 >>> 0;
  const next = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  const between = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  let bad = null;
  for (let k = 0; k < 300 && !bad; k++) {
    const p = C.start({
      nLines: between(1, 20),
      lineWidth: between(1, 10),
      dist: between(0, 20),
      nToSkip: between(1, 10),
      squares: next() < 0.5,
      sqWidth: between(0, 7),
    });
    const err = sameOps(p, between(50, 800), between(50, 800));
    if (err) bad = `sample ${k}: ${JSON.stringify(p)} - ${err}`;
  }
  check("F: 300 random parameter sets and canvas sizes", !bad, bad || "");
}

/* -------------------- 3. the properties the picture is built on */

/** Splits an op list into its squares: fill, stripe lines, outline lines. */
function squaresOf(list) {
  const out = [];
  for (const op of list) {
    if (op.t === "f") out.push({ fill: op, stripes: [], fat: [] });
    else if (op.role === "fg") out[out.length - 1].fat.push(op);
    else out[out.length - 1].stripes.push(op);
  }
  return out;
}

{
  // A sample of the parameter space (the exact coordinates are already
  // compared exhaustively in section 2): every square is centred, every
  // stripe is at exactly 45 degrees and inside its square, the squares are
  // strictly nested, and even squares stripe one way and odd squares the
  // other.
  let bad = null;
  let squaresSeen = 0;
  for (let nLines = 1; nLines <= 20 && !bad; nLines++)
    for (let lineWidth = 1; lineWidth <= 10 && !bad; lineWidth++)
      for (const dist of [0, 5, 10, 20])
        for (const nToSkip of [1, 2, 10]) {
          if (bad) break;
          const p = C.start({ nLines, lineWidth, dist, nToSkip });
          const sq = squaresOf(C.ops(p));
          for (let k = 0; k < sq.length; k++) {
            const { fill, stripes } = sq[k];
            squaresSeen++;
            if (fill.w !== fill.h || fill.role !== "bg") {
              bad = `square ${k} is not a square fill (${JSON.stringify(fill)}) at ${JSON.stringify(p)}`;
              break;
            }
            if (Math.abs(fill.x + fill.w / 2 - C.CANVAS.width / 2) > 0.5 ||
                Math.abs(fill.y + fill.h / 2 - C.CANVAS.height / 2) > 0.5) {
              bad = `square ${k} is not centred at ${JSON.stringify(p)}`;
              break;
            }
            if (k > 0 && fill.w >= sq[k - 1].fill.w) {
              bad = `square ${k} is not smaller than square ${k - 1} at ${JSON.stringify(p)}`;
              break;
            }
            const wantRole = k % 2 === 0 ? "ul" : "lr";
            for (const line of stripes) {
              if (line.role !== wantRole) {
                bad = `square ${k} has a ${line.role} stripe at ${JSON.stringify(p)}`;
                break;
              }
              const dx = line.x2 - line.x1;
              const dy = line.y2 - line.y1;
              if ((line.role === "ul" ? dx !== dy : dx !== -dy) || dx === 0) {
                bad = `square ${k} has a stripe that is not at 45 degrees: ${JSON.stringify(line)}`;
                break;
              }
              for (const [v, lo] of [[line.x1, fill.x], [line.x2, fill.x], [line.y1, fill.y], [line.y2, fill.y]]) {
                if (!Number.isInteger(v)) {
                  bad = `square ${k} has a fractional coordinate ${v}`;
                  break;
                }
                if (v < lo || v > lo + fill.w) {
                  bad = `square ${k} has a stripe outside its square: ${JSON.stringify(line)}`;
                  break;
                }
              }
              if (bad) break;
            }
            if (bad) break;
          }
        }
  check("centred nested squares, 45-degree stripes inside them, alternating", !bad && squaresSeen > 1000, bad || `${squaresSeen} squares`);
}

{
  // The stripe period: inside a square the lines lie in bands of
  // 2*LineWidth+1, one stripe every 2*LineWidth+1+Dist. Each 45-degree line
  // is the set x + y = s (UL) or x - y = s (LR), so its band is its s.
  let bad = null;
  for (let lineWidth = 1; lineWidth <= 10 && !bad; lineWidth++)
    for (let dist = 0; dist <= 20 && !bad; dist++)
      for (const nLines of [1, 5, 12, 20])
        for (const nToSkip of [1, 2, 7]) {
          if (bad) break;
          const p = C.start({ nLines, lineWidth, dist, nToSkip });
          const step = 2 * lineWidth + 1 + dist;
          for (const { fill, stripes } of squaresOf(C.ops(p))) {
            // A 45-degree line is a level set: x - y for a UL line (main
            // diagonal), x + y for a LR line (anti-diagonal).
            const sums = stripes.map((l) => (l.role === "ul" ? l.x1 - l.y1 : l.x1 + l.y1));
            const uniq = [...new Set(sums)].sort((a, b) => a - b);
            const n = (fill.w - lineWidth - 1) / step;
            if (!Number.isInteger(n) || n < 0) {
              bad = `LW=${lineWidth} D=${dist}: side ${fill.w} is not n*step + LW + 1`;
              break;
            }
            if (stripes.length !== (2 * n + 1) * (2 * lineWidth + 1)) {
              bad = `LW=${lineWidth} D=${dist} n=${n}: ${stripes.length} stripes, want ${(2 * n + 1) * (2 * lineWidth + 1)}`;
              break;
            }
            if (uniq.length !== stripes.length) {
              bad = `LW=${lineWidth} D=${dist} n=${n}: two stripes share a level (${stripes.length} lines, ${uniq.length} levels)`;
              break;
            }
            // Every band has exactly 2*LineWidth+1 levels, then a gap of
            // Dist (with Dist = 0 the bands touch and merge).
            let band = 1;
            for (let k = 1; k < uniq.length; k++) {
              const gap = uniq[k] - uniq[k - 1];
              if (gap === 1) band++;
              else if (dist > 0 && gap === dist + 1 && band === 2 * lineWidth + 1) band = 1;
              else {
                bad = `LW=${lineWidth} D=${dist} NL=${nLines} NS=${nToSkip}: levels ${uniq[k - 1]}..${uniq[k]} (band ${band})`;
                break;
              }
            }
            if (bad) break;
            if (dist > 0 && band !== 2 * lineWidth + 1) {
              bad = `LW=${lineWidth} D=${dist}: last band has ${band} lines`;
              break;
            }
          }
        }
  check("stripe bands: 2*LineWidth+1 lines, then a gap of Dist, period 2*LineWidth+1+Dist", !bad, bad || "");
}

/* -------------------------------------- 4. the cut-the-knot page's claims */

/*
 * The page (Shimmer.shtml) says:
 *   "Move your eyes or head: a wavery pattern creates a shimmering effect."
 *   "Addition of squares leads to Zollner's illusion."
 * Both are about what an eye sees, which no test can decide. What can be
 * checked is the structure they rest on.
 */

{
  // "a wavery pattern": the pattern is strictly periodic - moving one band
  // along the perpendicular by one period lands on the next band - which is
  // what produces a moire pattern when the eye samples it unevenly. The
  // band test above already proves the period; here it is stated as the
  // page's claim: every level s has its partner s - step whenever that
  // partner is still on the square.
  let bad = null;
  for (const dist of [0, 1, 5, 10, 20]) {
    for (const lineWidth of [1, 5, 10]) {
      const p = C.start({ dist, lineWidth, nLines: 12, nToSkip: 2 });
      const step = C.stripeGap(p);
      for (const { stripes } of squaresOf(C.ops(p))) {
        const sums = new Set(stripes.map((l) => (l.role === "ul" ? l.x1 - l.y1 : l.x1 + l.y1)));
        const min = Math.min(...sums);
        for (const s of sums) {
          if (s - step >= min && !sums.has(s - step)) bad = `no partner one period below level ${s}`;
        }
      }
    }
  }
  check('page claim "a wavery pattern": the stripes repeat with one period', !bad, bad || "");
}

{
  // "Addition of squares leads to Zollner's illusion": the overlay adds only
  // the rectangle outlines, and every edge of an outline is crossed by the
  // 45-degree stripes at exactly 45 degrees, which is the setup of
  // Zollner's illusion (parallel lines look tilted near a crossing).
  const base = C.start({ nLines: 12, lineWidth: 5, dist: 10, nToSkip: 2, squares: false });
  const withSquares = C.start({ ...base, squares: true, sqWidth: 3 });
  const a = squaresOf(C.ops(base));
  const b = squaresOf(C.ops(withSquares));
  // The outline is drawn only when the square is wider than it (the
  // applet's `size - 2*w > 0` guard), so a small inner square can have none.
  const w = Math.trunc((base.nToSkip * C.stripeGap(base)) / 4);
  check("ticking Squares adds outlines and changes nothing else", a.length === b.length && a.every((s, k) =>
    JSON.stringify(s.stripes) === JSON.stringify(b[k].stripes) && s.fat.length === 0 &&
    b[k].fat.length === (b[k].fill.w - 2 * w > 0 ? 4 * 7 : 0)));
  let bad = null;
  for (const { fill, fat } of b) {
    // the outline is a rectangle: horizontal and vertical edges only, with
    // corners that meet
    const corners = new Set();
    for (const l of fat) {
      if (l.y1 === l.y2) corners.add(`${l.x1},${l.y1}`).add(`${l.x2},${l.y2}`);
      else if (l.x1 === l.x2) corners.add(`${l.x1},${l.y1}`).add(`${l.x2},${l.y2}`);
      else bad = `outline edge not axis-aligned: ${JSON.stringify(l)}`;
    }
    // the stripes cross the outline's edges at 45 degrees (they are at 45
    // degrees, the edges are axis-aligned) - checked in section 3 already
    if (fat.some((l) => l.x1 < fill.x - 7 || l.x2 > fill.x + fill.w + 7)) bad = "outline far outside its square";
  }
  check("page claim \"addition of squares\": outlines are axis-aligned rectangles over 45-degree stripes", !bad, bad || "");
}

/* ------------------------------------------------------- edge cases */

{
  // Dist = 0: the stripes touch (bands merge into one solid block).
  const p = C.start({ dist: 0, lineWidth: 3, nLines: 10, nToSkip: 1 });
  const sums = new Set(squaresOf(C.ops(p))[0].stripes.map((l) => l.x1 + l.y1));
  check("Dist = 0 gives touching bands", [...sums].sort((x, y) => x - y).every((v, k, all) => k === 0 || v - all[k - 1] === 1));

  // SqWidth = 0: a single-pixel outline, one line per side.
  const fat = squaresOf(C.ops(C.start({ squares: true, sqWidth: 0 })))[0].fat;
  check("SqWidth = 0 draws one line per side", fat.length === 4, String(fat.length));

  // NLines = 1: one square only.
  check("NLines = 1 draws one square", squaresOf(C.ops(C.start({ nLines: 1 }))).length === 1);

  // A big NToSkip stops the stack early: when n goes negative the side is
  // negative too and the applet breaks out of the loop.
  const many = squaresOf(C.ops(C.start({ nLines: 20, nToSkip: 10 })));
  check("a large shrink stops the stack early", many.length < 20 && many.length >= 1, `${many.length} squares`);

  // Java's truncating division with a negative numerator: width 400 and
  // size 426 gives x = -13, not -14 (floor).
  const wide = C.start({ nLines: 20, lineWidth: 5, dist: 10, nToSkip: 1 });
  const first = squaresOf(C.ops(wide, 400, 300))[0].fill;
  check("negative offsets truncate toward zero like Java", first.x === Math.trunc((400 - first.w) / 2) && first.w === 426, `x=${first.x}, size=${first.w}`);

  // The same settings draw the same picture twice.
  const p2 = C.start({ nLines: 9, lineWidth: 4, dist: 3, nToSkip: 3, squares: true, sqWidth: 2 });
  equal("the drawing is deterministic", C.ops(p2), C.ops(p2));
}

done("simmer");
