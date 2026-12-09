#!/usr/bin/env node
"use strict";

/*
 * Logic test for twisted-cord/twisted-cord-core.js.
 *
 *   node porting/check-twisted-cord.mjs
 *
 * The first section transcribes the applet's own DrawCords / DrawOneCord /
 * DrawOneBob / DrawOneCheat a second time, literally: mutable x and y counters,
 * the two nested pixel loops, the bob's `return y + StepLen` followed by the
 * caller's `+ NSteps*StepLen`, and the shortening strokes of the cheat bob.
 * That transcription is compared with the core over the whole scrollbar space
 * (both checkboxes, and all four observations the applet's random Cheat draw
 * can produce), stroke for stroke and in paint order; a smaller sample is
 * compared as complete pictures on a full-height canvas.
 *
 * The article's testable claim is that the lines are really parallel. Every
 * stroke in this construction is vertical; the step, phase, spacing, centring
 * and cheat effects below are checked over the parameter space too. The other
 * statement on the page (the second picture is the Brick Wall illusion, which
 * needs a 90-degree turn) is about what a reader sees, not a formula, so the
 * test records the construction it can check and the maths section says so.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("twisted-cord/twisted-cord-core.js", "TwistedCordCore");
const TINY = { width: 400, height: 36 };  // one bob per cord: cheap enough to exhaust
const CANVAS = { width: 400, height: 300 };

/* -------------------- the applet's drawing methods, transcribed directly */

function appletScan(opts, size, onStrip, onLine) {
  const NLines = opts.NLines, NSteps = opts.NSteps;
  const StepLen = opts.StepLen, StepW = opts.StepW;
  const Cheat = !!opts.cheat, Alternate = !!opts.alternate;
  const width = size.width, height = size.height;

  // DrawCords: locals 3..6, in the bytecode's order.
  const local3 = NSteps * StepW;                                  // strip width + 1
  const local4 = NLines * local3;                                 // all strips
  const local5 = Math.trunc((width - local4) / (NLines + 1));     // free gap
  const local6 = Math.trunc((width - local4 - local5 * (NLines - 1)) / 2);
  // DrawOneCord: Math.round(3*Math.random())+1 is supplied as cheatAt.
  const local8 = Cheat ? opts.cheatAt : 100;

  /** DrawOneBob, returning the y it hands back to DrawOneCord. */
  function DrawOneBob(cord, count, x, y, alt) {
    let local5 = alt ? x + NSteps * StepW - 1 : x;
    let local6 = y;
    for (let local7 = 0; local7 < NSteps; local7++) {
      for (let local8b = 0; local8b < StepW; local8b++) {
        onLine(cord, count, false, local5, local6, local5, local6 + NSteps * StepLen);
        if (alt) local5 -= 1;
        else local5 += 1;
      }
      local6 += StepLen;
    }
    return local6 + StepLen;
  }

  /** DrawOneCheat: the strokes shorten by two StepLens on each row. */
  function DrawOneCheat(cord, count, x, y, alt) {
    let local5 = alt ? x + NSteps * StepW - 1 : x;
    let local6 = y;
    for (let local7 = 0; local7 < NSteps; local7++) {
      const length = (2 * (NSteps - local7) - 1) * StepLen;
      for (let local8b = 0; local8b < StepW; local8b++) {
        onLine(cord, count, true, local5, local6, local5, local6 + length);
        if (alt) local5 -= 1;
        else local5 += 1;
      }
      local6 += StepLen;
    }
    return local6 + StepLen;
  }

  for (let i = 0; i < NLines; i++) {
    const n = (2 * i) % (NSteps + 1);
    const x = local6 + (local5 + local3) * i;
    const alt = Alternate && i % 2 === 0;
    onStrip(i, x, n, alt);
    let y = -n * StepLen;
    let count = 0;
    while (y < height) {
      let ret;
      if (count < local8) ret = DrawOneBob(i, count, x, y, alt);
      else if (count === local8) ret = DrawOneCheat(i, count, x, y, alt);
      else ret = DrawOneBob(i, count, x, y, !alt);
      y = ret + NSteps * StepLen;
      count++;
    }
  }
  return {
    width, height, stepW: local3, stripWidth: local3 - 1, total: local4,
    gap: local5, left: local6, spacing: local5 + local3, interval: local8,
    stepY: (NSteps + 1 + NSteps) * StepLen,
  };
}

/** The complete picture, for a smaller set of full-height comparisons. */
function appletLayout(state, size) {
  const strips = [], lines = [];
  appletScan(state, size,
    (cord, x, phase, alternate) => strips.push({ cord, x, y: 0, width: 0, height: 0, phase, alternate }),
    (cord, bob, cheat, x1, y1, x2, y2) => lines.push({ cord, bob, cheat, x1, y1, x2, y2 }));
  const m = C.metrics(state, size);
  for (const strip of strips) { strip.width = m.stripWidth; strip.height = m.height - 1; }
  return { strips, lines };
}

/** Stroke-for-stroke equality, without keeping either picture in memory. */
function sameScan(state, size) {
  const expected = [];
  const coreMetrics = C.scan(state, size,
    (...a) => { expected.push(0, ...a); },
    (...a) => { expected.push(1, ...a); });
  let at = 0, ok = true;
  const compare = (tag, ...args) => {
    if (!ok) return;
    if (expected[at++] !== tag) { ok = false; return; }
    for (let j = 0; j < args.length; j++) {
      if (expected[at++] !== args[j]) { ok = false; return; }
    }
  };
  const oldMetrics = appletScan(state, size,
    (...a) => compare(0, ...a),
    (...a) => compare(1, ...a));
  if (at !== expected.length) ok = false;
  for (const key of ["width", "height", "stepW", "stripWidth", "total", "gap", "left", "spacing", "interval", "stepY"]) {
    if (coreMetrics[key] !== oldMetrics[key]) { ok = false; break; }
  }
  return ok;
}

/* --------------------------------------------- 1. the position and its rules */

{
  equal("init()'s slider values and both checkboxes are the applet's", C.start(), C.DEFAULTS);
  equal("the four scrollbar ranges are the applet's", C.LIMITS, {
    NLines: [1, 20], NSteps: [2, 8], StepLen: [5, 20], StepW: [1, 10],
  });
  check("out-of-range values are clamped, not accepted", (() => {
    const s = C.start({ NLines: 500, NSteps: 1, StepLen: -4, StepW: 99, cheatAt: 99 });
    return s.NLines === 20 && s.NSteps === 2 && s.StepLen === 5 &&
      s.StepW === 10 && s.cheatAt === 4;
  })());
  check("withSetting returns a new position and leaves the old one alone", (() => {
    const s = C.start(), n = C.withSetting(s, "NLines", 20);
    return s.NLines === 10 && n.NLines === 20 && n.StepW === s.StepW;
  })());
  check("unknown settings are ignored", C.withSetting(C.start(), "bogus", 7).bogus === undefined);
  check("an illustration has no win, loss or end condition", C.result(C.start()) === null);
}

/* ----------- 2. the core against the applet over the whole scrollbar space */

{
  let compared = 0, bad = null;
  for (let lines = 1; lines <= 20 && !bad; lines++) {
    for (let steps = 2; steps <= 8 && !bad; steps++) {
      for (let len = 5; len <= 20 && !bad; len++) {
        for (let w = 1; w <= 10 && !bad; w++) {
          for (const cheat of [false, true]) {
            for (const alternate of [false, true]) {
              // Cheat's random draw is 1..4; with Cheat off it is never read.
              const observations = cheat ? [1, 2, 3, 4] : [1];
              for (const cheatAt of observations) {
                const state = C.start({ NLines: lines, NSteps: steps, StepLen: len, StepW: w, cheat, alternate, cheatAt });
                if (!sameScan(state, TINY)) { bad = { state, size: TINY }; break; }
                compared++;
              }
              if (bad) break;
            }
            if (bad) break;
          }
        }
      }
    }
  }
  check(`core and bytecode agree stroke for stroke on all ${compared} scrollbar/checkbox settings`, !bad, JSON.stringify(bad));
  check("the exhaustive comparison covered the whole scrollbar space", compared === 20 * 7 * 16 * 10 * (2 + 8));
}

{
  const rand = rng(7650);
  let compared = 0;
  let ok = true;
  for (let trial = 0; trial < 400; trial++) {
    const state = C.start({
      NLines: 1 + Math.floor(rand() * 20),
      NSteps: 2 + Math.floor(rand() * 7),
      StepLen: 5 + Math.floor(rand() * 16),
      StepW: 1 + Math.floor(rand() * 10),
      cheat: rand() < 0.5,
      alternate: rand() < 0.5,
      cheatAt: 1 + Math.floor(rand() * 4),
    });
    const size = trial % 2 ? CANVAS : { width: 375, height: 280 };
    const core = C.layout(state, size);
    const old = appletLayout(state, size);
    if (JSON.stringify(core.strips) !== JSON.stringify(old.strips) ||
        JSON.stringify(core.lines) !== JSON.stringify(old.lines)) {
      ok = false;
      console.error("  picture mismatch at", JSON.stringify({ state, size }));
      break;
    }
    compared++;
  }
  check(`core and bytecode paint the same complete picture in ${compared} full-height cases`, ok && compared === 400);
}

/* ------------------------------------------- 3. the page's claims, exhaustively */

{
  let cases = 0, parallel = 0, spaced = 0, phases = 0, covered = 0, centred = 0;
  let bad = null;
  for (let lines = 1; lines <= 20; lines++) {
    for (let steps = 2; steps <= 8; steps++) {
      for (let len = 5; len <= 20; len++) {
        for (let w = 1; w <= 10; w++) {
          const cl = C.claims(C.start({ NLines: lines, NSteps: steps, StepLen: len, StepW: w }), CANVAS);
          if (cl.linesParallel) parallel++;
          if (cl.evenlySpaced) spaced++;
          if (cl.phasesMatch) phases++;
          if (cl.covered) covered++;
          if (cl.centered) centred++;
          if (!cl.linesParallel || !cl.evenlySpaced || !cl.phasesMatch || !cl.covered || !cl.centered) bad = { lines, steps, len, w, cl };
          cases++;
        }
      }
    }
  }
  check(`all strokes are vertical in every one of ${cases} slider settings`, !bad && parallel === cases, JSON.stringify(bad));
  check(`strips are evenly spaced and centred in all ${cases} settings`, spaced === cases && centred === cases);
  check(`each cord begins at its (2i mod NSteps+1) phase in all ${cases} settings`, phases === cases);
  check(`every cord has at least one stroke inside the canvas in all ${cases} settings`, covered === cases);
}

{
  const base = C.claims(C.start(), CANVAS);
  check("the default picture really draws 10 strips and 300 strokes", base.stripCount === 10 && base.lineCount === 300);
  const widest = C.claims(C.start({ NLines: 20, NSteps: 8, StepLen: 20, StepW: 10 }), CANVAS);
  check("the largest options still give parallel, covered, centred strips",
    widest.linesParallel && widest.covered && widest.evenlySpaced && widest.centered &&
    widest.stripCount === 20);
  const smallest = C.claims(C.start({ NLines: 1, NSteps: 2, StepLen: 5, StepW: 1 }), CANVAS);
  check("the smallest options still give a centered single cord",
    smallest.linesParallel && smallest.covered && smallest.centered && smallest.stripCount === 1);
}

/* --------------------------------- 4. the two checkboxes and their edge cases */

{
  let ok = true, withCheat = 0;
  for (let lines = 1; lines <= 20 && ok; lines++) {
    for (let steps = 2; steps <= 8 && ok; steps++) {
      for (let len = 5; len <= 20 && ok; len++) {
        for (let w = 1; w <= 10 && ok; w++) {
          for (let cheatAt = 1; cheatAt <= 4; cheatAt++) {
            const s = C.start({ NLines: lines, NSteps: steps, StepLen: len, StepW: w, cheat: true, cheatAt });
            const cl = C.claims(s, CANVAS);
            // One cheat bob per cord, at the observed count — but only where
            // that bob's first row falls inside the 300px canvas: cord i
            // starts at -((2i) mod (NSteps+1))*StepLen and reaches bob
            // cheatAt after cheatAt*(2*NSteps+1)*StepLen.
            const stepY = (2 * steps + 1) * len;
            let expectedBobs = 0;
            for (let i = 0; i < lines; i++) {
              const yCheat = -((2 * i) % (steps + 1)) * len + cheatAt * stepY;
              if (yCheat < CANVAS.height) expectedBobs++;
            }
            if (cl.cheatBobs !== expectedBobs || !cl.linesParallel) { ok = false; break; }
            withCheat++;
          }
        }
      }
    }
  }
  check(`Cheat paints exactly one shortened bob per cord wherever it fits in all ${withCheat} settings`, ok);
  check("on a tall enough canvas Cheat paints one shortened bob on every cord, including the largest options", (() => {
    const tall = { width: 400, height: 2000 };
    const a = C.claims(C.start({ cheat: true, cheatAt: 4 }), tall);
    const b = C.claims(C.start({ NLines: 20, NSteps: 8, StepLen: 20, StepW: 10, cheat: true, cheatAt: 4 }), tall);
    return a.cheatBobs === 10 && b.cheatBobs === 20 && a.cheatLines === 10 * 3 * 2 && b.cheatLines === 20 * 8 * 10;
  })());
  check("without Cheat not a single stroke is shortened", C.claims(C.start(), CANVAS).cheatLines === 0);
  const cheat = C.layout(C.start({ cheat: true, cheatAt: 2 }), CANVAS);
  const shortened = cheat.lines.filter((l) => l.cheat);
  const ordinary = cheat.lines.filter((l) => !l.cheat && l.bob === 0);
  check("the Cheat bob's first stroke is (2*NSteps-1)*StepLen long",
    shortened.length > 0 && shortened[0].y2 - shortened[0].y1 === (2 * 3 - 1) * 10);
  check("the Cheat bob shortens by 2*StepLen on each of its rows",
    shortened.length === 10 * 3 * 2 &&
    shortened[0].y2 - shortened[0].y1 === 50 &&
    shortened[2].y2 - shortened[2].y1 === 30 &&
    shortened[4].y2 - shortened[4].y1 === 10);
  check("ordinary strokes keep one fixed length", ordinary.every((l) => l.y2 - l.y1 === 3 * 10));
  check("the Cheat setting does not move the strips", (() => {
    const a = C.layout(C.start(), CANVAS);
    const b = C.layout(C.start({ cheat: true, cheatAt: 4 }), CANVAS);
    return JSON.stringify(a.strips) === JSON.stringify(b.strips);
  })());
}

{
  const plain = C.layout(C.start(), CANVAS);
  const even = C.layout(C.start({ alternate: true }), CANVAS);
  const firstPlain = plain.lines[0];
  const firstEven = even.lines[0];
  check("Alternate begins an even cord at the right edge, other cords at the left",
    firstPlain.x1 === plain.strips[0].x &&
    firstEven.x1 === even.strips[0].x + even.strips[0].width &&
    even.lines.some((l) => l.cord === 1 && l.x1 === even.strips[1].x));
  check("Alternate does not change the strips or the stroke count",
    plain.strips.length === even.strips.length && plain.lines.length === even.lines.length);
  check("every stroke stays vertical with Alternate on", C.claims(C.start({ alternate: true }), CANVAS).linesParallel);
}

{
  check("a tiny canvas still yields one bob per cord and no NaN coordinates", (() => {
    const L = C.layout(C.start({ NLines: 20, NSteps: 8, StepW: 10, StepLen: 20 }), { width: 1, height: 1 });
    return L.lines.length === 20 * 8 * 10 && L.lines.every((l) => Number.isFinite(l.x1 + l.y1 + l.x2 + l.y2));
  })());
  check("non-numeric options fall back to the applet's defaults", (() => {
    const s = C.start({ NLines: NaN, StepW: "x" });
    return s.NLines === 10 && s.StepW === 2;
  })());
  check("the checker's transcription reproduces the default first stroke", (() => {
    const first = C.layout(C.start(), CANVAS).lines[0];
    let got = null;
    appletScan(C.start(), CANVAS, () => {}, (cord, bob, cheat, x1, y1, x2, y2) => {
      if (got === null) got = { cord, bob, cheat, x1, y1, x2, y2 };
    });
    return JSON.stringify(first) === JSON.stringify(got);
  })());
}

done("twisted-cord");
