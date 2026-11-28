#!/usr/bin/env node
"use strict";

/*
 * Logic test for occluded-wheel/occluded-wheel-core.js.
 *
 *   node porting/check-occluded-wheel.mjs
 *
 * The page's exact claim is quoted in full below and checked word for word.
 * Its geometric part (a rotating wheel, a fence that moves horizontally) is
 * compared with a SECOND, literal transcription of OccludedWheelCanvas's
 * constructor, init(), DrawFence(), DrawWheel(), run() and of the eight
 * PVSpin ranges in OccludedWheelPanel, over every value of each range and
 * over 20,000 random full configurations. The "eye" part of the claim is
 * perception and is deliberately left untested.
 *
 * Both original pages were read live at cut-the-knot.org (November 2026):
 *   Curriculum/Geometry/OccludedWheel.shtml      (Roget's Palisade illusion)
 *   Curriculum/Geometry/OccluderImportance.shtml (motion binding, a different
 *     applet with a different claim, quoted in the maths section).
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("occluded-wheel/occluded-wheel-core.js", "OccludedWheelCore");
const W = 600, H = 560;

/* ---------------------- a second transcription, straight from the bytecode */

/** Constructor fields + init(): Math.min(W,H)/2 - 50, then Math.round. */
function refCanvas(rim, w = W, h = H) {
  const R = Math.round(Math.floor(Math.min(w, h) / 2) - 50);
  return {
    width: w, height: h, cx: Math.floor(w / 2), cy: Math.floor(h / 2),
    radius: R, innerRadius: R - rim,
    picketTop: Math.floor(h / 2) - R - 10, picketHeight: 2 * (R + 10),
  };
}

/** DrawFence, offsets 13-91: while (X0 > 0) X0 -= Wp+Gp; fillRect loop. */
function refFence(state) {
  const g = refCanvas(state.rim);
  const P = state.picketWidth + state.picketGap;
  let x = state.x0;
  while (x > 0) x -= P;
  const bars = [];
  for (; x < g.width; x += P) {
    bars.push({ x, y: g.picketTop, width: state.picketWidth, height: g.picketHeight });
  }
  // A fillRect wholly off the left edge cannot change the picture; the port's
  // phase starts in (-P, 0], so only the visible bars are comparable.
  return bars.filter((b) => b.x + b.width > 0);
}

/** DrawWheel, offsets 95-201: Angle + i*2*pi/N, endpoint at radius Ri. */
function refSpokes(state) {
  const g = refCanvas(state.rim);
  const step = 6.283185307179586 / state.spokes;
  const out = [];
  for (let i = 0; i < state.spokes; i++) {
    const theta = state.angle + i * step;
    out.push({
      from: { x: g.cx, y: g.cy },
      to: { x: g.cx + g.innerRadius * Math.cos(theta), y: g.cy + g.innerRadius * Math.sin(theta) },
      angle: theta,
    });
  }
  return out;
}

/** run(), offsets 11-68: one frame, then the Period-40 clock. */
function refAdvance(state, frames) {
  let angle = state.angle, x0 = state.x0;
  for (let i = 0; i < frames; i++) {
    angle += state.wheelSpeed === 0 ? 0 : Math.PI / (70 - state.wheelSpeed);
    x0 += state.opposite ? state.fenceSpeed : -state.fenceSpeed;
  }
  return { angle, x0 };
}

function refDelay(elapsed) {
  return elapsed > 0 ? 40 - elapsed : 1;
}

const PAGE_CLAIM = "The applet shows a wheel that may rotate and a picket fence that may move " +
  "horizontally. Depending on several parameters, the eye may indeed see the wheel or a " +
  "spider like design. This is known as Roget's \"Palisade\" Illusion. I would think that " +
  "Poggendorff's illusion lies at the root of the present one. However, the latter does not " +
  "appear if only the fence or only the fence move. When draw thickly, the spokes seem " +
  "(to me) to acquire a bluish cue.";

const OTHER_CLAIM = "Depending on whether you hit the Start button right away or after " +
  "trying other controls, you will see either a wobbling regular n-gon (a square at the " +
  "outset) or a combination of moving, stretching and shrinking line segments.";

const gcd = (a, b) => b ? gcd(b, a % b) : a;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

/* ---------------------------------------- 1. defaults and the page's words */

{
  equal("fresh picture: the constructor's fields and all eight spin starts", C.start(), {
    rim: 5, spoke: 1, spokes: 20, transparency: 0,
    wheelSpeed: 3, fenceSpeed: 3, picketWidth: 20, picketGap: 4,
    opposite: false, angle: 0, x0: 0, running: false, frames: 0,
  });
  equal("the eight panel ranges, read from SetSpin's min/max arguments", C.LIMITS, {
    rim: [0, 20], spoke: [1, 12], spokes: [4, 44], transparency: [0, 255],
    wheelSpeed: [0, 50], fenceSpeed: [0, 50], picketWidth: [1, 50], picketGap: [1, 50],
  });
  equal("the page's claim is kept word for word, including its repeated 'fence'", C.PAGE_CLAIM, PAGE_CLAIM);
  equal("the sibling OccluderImportance claim is a different claim", C.OTHER_CLAIM, OTHER_CLAIM);
  check("the two claims are about different effects",
    /Palisade/.test(C.PAGE_CLAIM) && /wobbling regular n-gon/.test(C.OTHER_CLAIM));
  const s = C.start();
  check("an illustration has no win and no loss: it starts stopped", s.running === false && s.frames === 0);
}

/* ------------------------------------------- 2. every option, every value */

{
  let clamped = 0, starts = 0;
  for (const name of Object.keys(C.LIMITS)) {
    const [lo, hi] = C.LIMITS[name];
    if (C.clampOption(name, lo - 5) !== lo || C.clampOption(name, hi + 5) !== hi ||
        C.clampOption(name, lo + 0.9) !== lo || C.clampOption(name, "nonsense") !== null) {
      throw new Error(`option ${name} does not clip as the spin box does`);
    }
    clamped++;
    // The start of every spin lies inside its own range.
    if (C.START[name] >= lo && C.START[name] <= hi) starts++;
  }
  check("all eight spin boxes clip below, above and fractional values", clamped === 8);
  check("all eight starts lie in their ranges", starts === 8);
  const bad = C.start({ rim: 999, spokes: -3, picketWidth: 0.2, wheelSpeed: "x" });
  equal("a bad edit keeps the start value or clips to the nearest end",
    [bad.rim, bad.spokes, bad.picketWidth, bad.wheelSpeed], [20, 4, 1, 3]);
  equal("toggle and reset behave like the applet's checkbox and button",
    [C.setRunning(C.start(), true).running, C.reset(C.start({ spokes: 30 })).spokes,
      C.setOption(C.start(), "opposite", true).opposite], [true, 20, true]);
}

/* ----------------------------------- 3. canvas.init over many board sizes */

{
  const r = rng(19745);
  let matched = 0;
  for (let t = 0; t < 5000; t++) {
    const w = 40 + Math.floor(r() * 1300), h = 40 + Math.floor(r() * 1000);
    const rim = Math.floor(r() * 21);
    if (JSON.stringify(C.canvas({ rim }, { width: w, height: h })) === JSON.stringify(refCanvas(rim, w, h))) matched++;
  }
  check("5000 canvas sizes: R, Ri, Cx, Cy and the picket band match init()", matched === 5000);
  equal("the page's 600x560 board gives R=230, Ri=225 and pickets y=40..520", C.canvas(C.start()), {
    width: 600, height: 560, cx: 300, cy: 280, radius: 230, innerRadius: 225,
    picketTop: 40, picketHeight: 480,
  });
}

/* ----------------------- 4. DrawFence's phase, over the whole small ranges */

{
  let phases = 0;
  for (let wp = 1; wp <= 50; wp++) {
    for (let gp = 1; gp <= 50; gp++) {
      const P = wp + gp;
      for (const x0 of [-2 * P - 1, -P, -P + 1, -1, 0, 1, P, P + 1, 2 * P]) {
        let raw = x0;
        while (raw > 0) raw -= P; // the applet's literal loop
        const phase = C.fencePhase(x0, P);
        const turns = (raw - phase) / P;
        if (phase <= 1e-12 && phase > -P - 1e-12 && near(turns, Math.round(turns))) phases++;
      }
    }
  }
  check("all picket periods: the port's phase is the applet's normalised X0", phases === 22500);

  let bars = 0;
  for (let wp = 1; wp <= 50; wp++) {
    for (let gp = 1; gp <= 50; gp++) {
      const P = wp + gp;
      for (const x0 of [-P, -Math.floor(P / 2), -1, 0, 1, P, P + 3]) {
        const s = C.start({ picketWidth: wp, picketGap: gp });
        const mine = C.fence({ ...s, x0 }).bars;
        const theirs = refFence({ ...s, x0 });
        if (JSON.stringify(mine) === JSON.stringify(theirs)) bars++;
      }
    }
  }
  check("17,500 picket configurations: every visible rect matches DrawFence", bars === 17500);
}

/* -------------------------- 5. DrawWheel and run(), many random states */

{
  const r = rng(85811);
  let spokes = 0, steps = 0, alphas = 0, stillFence = 0, fences = 0;
  for (let t = 0; t < 20000; t++) {
    const s = C.start({
      rim: Math.floor(r() * 21), spoke: 1 + Math.floor(r() * 12),
      spokes: 4 + Math.floor(r() * 41), transparency: Math.floor(r() * 256),
      wheelSpeed: Math.floor(r() * 51), fenceSpeed: Math.floor(r() * 51),
      picketWidth: 1 + Math.floor(r() * 50), picketGap: 1 + Math.floor(r() * 50),
      opposite: r() < 0.5, angle: r() * 20 - 10, x0: Math.floor(r() * 2001) - 1000,
    });
    if (JSON.stringify(C.spokes(s)) === JSON.stringify(refSpokes(s))) spokes++;
    const frames = Math.floor(r() * 21);
    const mine = C.advance(s, frames), theirs = refAdvance(s, frames);
    if (near(mine.angle, theirs.angle, 1e-9) && mine.x0 === theirs.x0) steps++;
    if (C.fenceAlpha(s) === 255 - s.transparency) alphas++;
    if (JSON.stringify(C.fence(s).bars) === JSON.stringify(refFence(s))) fences++;
    const onlyWheel = { ...s, fenceSpeed: 0 };
    if (JSON.stringify(C.fence(onlyWheel).bars) === JSON.stringify(C.fence(s).bars)) stillFence++;
  }
  check("20,000 configurations: all N spoke endpoints match DrawWheel", spokes === 20000);
  check("20,000 configurations: every visible picket matches DrawFence", fences === 20000);
  check("20,000 configurations: run()'s angle and X0 match the bytecode", steps === 20000);
  check("20,000 transparencies: fence alpha is 255 - T", alphas === 20000);
  check("20,000 configurations: stopping the fence leaves every picket fixed", stillFence === 20000);
}

/* ------------------------------ 6. the page's motion claims, exhaustively */

{
  let noWheelMotion = 0, noFenceMotion = 0, opposite = 0, delays = 0;
  for (let v = 0; v <= 50; v++) {
    const s = C.start({ wheelSpeed: 0, fenceSpeed: v });
    if (C.advance(s, 1).angle === s.angle) noWheelMotion++;
    const g = C.start({ wheelSpeed: 0, fenceSpeed: v, opposite: false });
    const h = C.start({ wheelSpeed: 0, fenceSpeed: v, opposite: true });
    if (C.advance(g, 1).x0 === g.x0 - v && C.advance(h, 1).x0 === h.x0 + v) opposite++;
  }
  check("wheel speed 0 gives no rotation, for every fence speed setting", noWheelMotion === 51);
  check("fence speed and the Opposite checkbox give exactly +/- Sp per frame", opposite === 51);
  for (const elapsed of [-5, 0, 1, 20, 39, 40, 80]) {
    if (C.frameDelay(elapsed) === refDelay(elapsed)) delays++;
  }
  check("run()'s sleep time is Period - elapsed, or 1 when elapsed <= 0", delays === 7);

  let repetitions = 0;
  for (let wp = 1; wp <= 50; wp++) {
    for (let gp = 1; gp <= 50; gp++) {
      const P = wp + gp;
      for (const sp of [0, 1, 3, 7, Math.min(50, P), 50]) {
        const s = C.start({ picketWidth: wp, picketGap: gp, fenceSpeed: sp, wheelSpeed: 0 });
        const k = sp === 0 ? 1 : P / gcd(sp, P);
        if (JSON.stringify(C.fence(C.advance(s, k)).bars) === JSON.stringify(C.fence(s).bars)) repetitions++;
      }
    }
  }
  check("15,000 picket cycles: the fence repeats after P/gcd(Sp,P) frames", repetitions === 15000);

  let sameBand = 0, wheelTurns = 0, invisibleWhenOld = 0;
  for (let rim = 0; rim <= 20; rim++) {
    const s = C.start({ rim });
    const f = C.fence(s);
    if (f.bars.every((b) => b.y === f.bars[0].y && b.height === f.bars[0].height)) sameBand++;
    const g = C.canvas(s);
    if (g.innerRadius === g.radius - rim) invisibleWhenOld++;
  }
  for (let v = 1; v <= 50; v++) {
    const s = C.start({ wheelSpeed: v });
    const after = C.advance(s, 2 * (70 - v));
    if (near(after.angle - s.angle, 2 * Math.PI, 1e-9)) wheelTurns++;
  }
  check("all rim widths: pickets keep the same y and height; Ri = R - rim", sameBand === 21 && invisibleWhenOld === 21);
  check("all wheel speeds: a full turn takes 2*(70-WSpeed) frames", wheelTurns === 50);

  let staticPickets = 0;
  for (let wp = 1; wp <= 50; wp++) {
    for (let gp = 1; gp <= 50; gp++) {
      const P = wp + gp;
      if (P > 50 && P % 2 === 0) { // Sp = P/2 is in range and gives one shift per two frames
        const s = C.start({ picketWidth: wp, picketGap: gp, fenceSpeed: P / 2 });
        const f0 = C.fence(s).bars;
        const f1 = C.fence(C.advance(s, 1)).bars;
        const f2 = C.fence(C.advance(s, 2)).bars;
        if (JSON.stringify(f0) !== JSON.stringify(f1) && JSON.stringify(f0) === JSON.stringify(f2)) staticPickets++;
      }
    }
  }
  check("pickets shift even when Sp is half the period; two frames restore them", staticPickets > 0);

  let spokesFixed = 0;
  for (let v = 0; v <= 50; v++) {
    const s = C.start({ wheelSpeed: v, fenceSpeed: 7 });
    const still = { ...s, wheelSpeed: 0 };
    if (JSON.stringify(C.spokes(still)) === JSON.stringify(C.spokes(C.advance(still, 1)))) spokesFixed++;
  }
  check("with only the fence moving, every spoke stays exactly where it was", spokesFixed === 51);
}

/* ----------------------------------- 7. what the page says cannot be tested */

{
  const s = C.start();
  const c = C.claims(s);
  check("the perceived spider design, bluish spokes and Poggendorff root are not numbers",
    c.spiderLikeDesign === null && c.spokeColourChangesWithWidth === null && c.poggendorffAtRoot === null &&
    c.illusionAbsentWithOneMotion === null);
  check("the testable part: wheel and fence are independent fields",
    c.wheelAndFenceAreIndependent && c.wheelStillWithoutWheelSpeed && c.fenceStillWithoutFenceSpeed);
  check("the drawing keeps one foreground colour at every spoke width",
    C.PAGE_PARAMS.fcolor === "000000" && C.PAGE_PARAMS.bcolor === "ffffff" &&
    [1, 6, 12].every((w) => C.fenceAlpha(C.start({ spoke: w })) === 255));
  check("the sibling claim is not this page's claim", c.pageClaim === PAGE_CLAIM && c.otherAppletClaim === OTHER_CLAIM);
}

done("occluded-wheel");
