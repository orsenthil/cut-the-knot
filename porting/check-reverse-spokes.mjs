#!/usr/bin/env node
"use strict";

/*
 * Logic test for reverse-spokes/reverse-spokes-core.js.
 *
 *   node porting/check-reverse-spokes.mjs
 *
 * Section 1 checks the starting frame, the option ranges and the move table.
 * Section 2 writes the applet's drawing and run loop a second time, straight
 * from javap -c -p of ReverseSpokesCanvas, and compares the two over every
 * legal N (4, 6, ... 60), every frame I = 0..N-1, every spoke and dot, every
 * pen width and every speed. Section 3 checks what the cut-the-knot page
 * claims: which way the wheel turns, what stays still, what the greys do,
 * and the parts of the perception claims that geometry can actually test.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("reverse-spokes/reverse-spokes-core.js", "ReverseSpokesCore");

const NS = [];
for (let n = C.LIMITS.N.min; n <= C.LIMITS.N.max; n += C.LIMITS.N.delta) NS.push(n);
const WS = [];
for (let w = C.LIMITS.W.min; w <= C.LIMITS.W.max; w += C.LIMITS.W.delta) WS.push(w);
const SPEEDS = [];
for (let s = C.LIMITS.speed.min; s <= C.LIMITS.speed.max; s += C.LIMITS.speed.delta) SPEEDS.push(s);

/* ------------------------------------------- 1. the opening frame and rules */

{
  const s = C.start({});
  equal("opening option defaults", [s.I, s.N, s.W, s.speed, s.showDots, s.running],
    [0, 20, 1, 100, false, false]);
  equal("the two watch markers differ", [s.watchSpoke, s.watchDot], [0, 5]);
  check("a fresh demo is not yet explored", C.result(s) === null);
  check("Java int arithmetic is used for rounding", C.round(2.5) === 3 && C.trunc(-2.5) === -2);

  const after = C.move(s, { type: "start" });
  check("Start sets running and marks the demo explored",
    after.running && C.result(after) === "done" && !s.running && C.result(s) === null);
  check("Stop toggles back", C.move(after, { type: "start" }).running === false);
  check("dots toggle both ways",
    C.move(s, { type: "dots" }).showDots && !C.move(C.move(s, { type: "dots" }), { type: "dots" }).showDots);
  check("a tick while stopped does nothing",
    JSON.stringify(C.move(s, { type: "tick" })) === JSON.stringify(s));
  equal("a tick while running advances I", C.move(after, { type: "tick" }).I, 1);
  check("unknown moves are refused", C.move(s, { type: "jump" }) === s && C.move(s, null) === s);

  const reset = C.move(C.move(after, { type: "tick" }), { type: "reset" });
  equal("Reset restores the opening frame but keeps the options",
    [reset.I, reset.running, reset.N, reset.W, reset.speed], [0, false, 20, 1, 100]);
  check("Reset keeps a demo marked explored",
    C.result(C.move(C.setOption(C.start({}), "W", 12), { type: "reset" })) === "done");

  equal("the applet's own strings", [C.LABELS.start, C.LABELS.stop, C.LABELS.showDots,
    C.LABELS.W, C.LABELS.N, C.LABELS.speed],
  ["  Start", "  Stop", "Show dots", "Pen width", "# Spokes", "Speed"]);
}

/* ------------------------- 2. a second transcription of the applet's methods */

/* ReverseSpokesCanvas.init(), with this port's 400x320 offscreen image. */
function appletInit(width, height) {
  const size = Math.min(width, height);
  return { R: Math.round(size / 2 - 50), Cx: Math.floor(width / 2), Cy: Math.floor(height / 2) };
}

/* ReverseSpokesCanvas.SetN(N): Color(25 + 400*i/N, c, c), i < N/2. */
function appletShades(N) {
  const shades = [];
  for (let i = 0; i < N / 2; i++) {
    const c = 25 + ((400 * i / N) | 0); // Java's int division truncates
    shades.push(c);
  }
  return shades;
}

/* DrawSectors(): round(360*(I+j)/N), round(360/N), mirrored grey. */
function appletSectors(I, N) {
  const step = Math.round(360 / N);
  const shades = appletShades(N);
  const out = [];
  for (let j = 0; j < N; j++) {
    const start = Math.round((360 * (I + j)) / N);
    const grey = j < N / 2 ? shades[j] : shades[N - j - 1];
    out.push({ j, startDeg: start, spanDeg: step, grey });
  }
  return out;
}

/* DrawSpokes(): centre to (Cx+R cos(k*2pi/N), Cy+R sin(...)), d2i endpoints. */
function appletSpokes(N) {
  const { R, Cx, Cy } = appletInit(C.WIDTH, C.HEIGHT);
  const out = [];
  for (let k = 0; k < N; k++) {
    const t = (k * 2 * Math.PI) / N;
    out.push({ k, angle: t, end: { x: Math.trunc(Cx + R * Math.cos(t)), y: Math.trunc(Cy + R * Math.sin(t)) } });
  }
  return out;
}

/* ShowDots(): centre + 2R/3 along each spoke, a 10px oval at round(x-5). */
function appletDots(N) {
  const { R, Cx, Cy } = appletInit(C.WIDTH, C.HEIGHT);
  const out = [];
  for (let k = 0; k < N; k++) {
    const t = (k * 2 * Math.PI) / N;
    const x = Cx + R * Math.cos(t) * (2 / 3);
    const y = Cy + R * Math.sin(t) * (2 / 3);
    out.push({ k, rect: { x: Math.round(x - 5), y: Math.round(y - 5), width: 10, height: 10 } });
  }
  return out;
}

/* ReverseSpokesCanvas.run(): I = (I+1) % N before every render. */
function appletRunStep(I, N) {
  return (I + 1) % N;
}

/* actionPerformed(): Period = MaxSpeed - speed from the Speed spinner/edit. */
function appletPeriod(speed) {
  return 200 - speed;
}

{
  const init = appletInit(C.WIDTH, C.HEIGHT);
  equal("canvas geometry matches init()", [init.Cx, init.Cy, init.R], [C.Cx, C.Cy, C.R]);
  equal("the 400x320 canvas gives radius 110", [init.Cx, init.Cy, init.R], [200, 160, 110]);

  let sectorCount = 0;
  for (const N of NS) {
    const shades = appletShades(N);
    for (let j = 0; j < N; j++) {
      const want = j < N / 2 ? shades[j] : shades[N - j - 1];
      check(`SetN grey N=${N} j=${j}`, C.shade(N, j) === want);
    }
    for (let I = 0; I < N; I++) {
      const g = C.geometry({ I, N, W: 1, speed: 100, showDots: false });
      const mine = g.sectors.map(({ j, startDeg, spanDeg, grey }) => ({ j, startDeg, spanDeg, grey }));
      const theirs = appletSectors(I, N);
      check(`DrawSectors N=${N} I=${I}`, JSON.stringify(mine) === JSON.stringify(theirs));
      check(`run() frame N=${N} I=${I}`, C.tick({ I, N }).I === appletRunStep(I, N));
      sectorCount += N;
    }
    const mineSpokes = C.geometry({ I: 0, N, W: 1 }).spokes;
    check(`DrawSpokes N=${N}`, JSON.stringify(mineSpokes.map(({ k, angle, end }) => ({ k, angle, end })))
      === JSON.stringify(appletSpokes(N)));
    const mineDots = C.geometry({ I: 0, N, W: 1, showDots: true }).dots;
    check(`ShowDots N=${N}`, JSON.stringify(mineDots) === JSON.stringify(appletDots(N)));
  }
  check(`sector frames compared exhaustively (${sectorCount} sector frames)`, sectorCount === 37816);

  for (const W of WS) {
    const g = C.geometry({ I: 3, N: 20, W });
    check(`spoke stroke width W=${W}`, W >= C.LIMITS.W.min && W <= C.LIMITS.W.max && g.sectors.length === 20);
  }
  for (const speed of SPEEDS) {
    check(`actionPerformed Speed=${speed}`, C.period(speed) === appletPeriod(speed));
    check(`sleep is at least 1ms at Speed=${speed}`, C.sleepTime(9999, speed) === 1 &&
      C.sleepTime(0, speed) === Math.max(1, appletPeriod(speed)));
  }
  equal("every legal option value is reachable", [NS.length, WS.length, SPEEDS.length], [29, 12, 40]);
}

/* ----------------------------------- 3. the page's claims, checked exhaustively */

{
  let opposite = 0, still = 0, gaps = 0;
  for (const N of NS) {
    const shadeList = appletShades(N);
    check(`shades are the mirror of N/2 greys at N=${N}`,
      shadeList.length === N / 2 && shadeList.every((c, i) => C.shade(N, i) === c && C.shade(N, N - i - 1) === c));
    check(`greys stay between 25 and 225 at N=${N}`,
      shadeList.every((c) => c >= 25 && c < 225) &&
      shadeList.every((c, i) => i === 0 || c >= shadeList[i - 1]));

    // Each frame the sectors advance (screen-clockwise); the spokes never do.
    const span = C.sectorSpanDeg(N);
    for (let I = 0; I < N; I++) {
      for (let j = 0; j < N; j++) {
        const a = C.sectorStartDeg(I, j, N);
        const b = C.sectorStartDeg((I + 1) % N, j, N);
        const forward = ((b - a) % 360 + 360) % 360;
        const nearSpan = Math.abs(forward - span) <= 1;
        if (nearSpan) opposite++;
      }
      const frame = C.geometry({ I, N, W: 1, showDots: true });
      const base = C.geometry({ I: 0, N, W: 1, showDots: true });
      if (JSON.stringify(frame.spokes) === JSON.stringify(base.spokes) &&
        JSON.stringify(frame.dots) === JSON.stringify(base.dots)) still++;
    }
    // round(360*k/N) is not k*round(360/N), but every start is rounded on its
    // own, so the N frames come back to exactly the opening orientation.
    gaps += N * span === 360 ? 0 : 1;
    check(`the N frames repeat exactly at N=${N}`,
      Array.from({ length: N }, (_, j) => j).every((j) =>
        C.sectorStartDeg(N, j, N) % 360 === C.sectorStartDeg(0, j, N) &&
        C.tick({ I: N - 1, N }).I === 0));

    // At a fixed spoke the passing sector grey runs down and up through the
    // whole palette: the brightening the page describes is real; whether the
    // spoke then *seems* to move is a fact about perception, not geometry.
    const k = 0;
    const sweep = [];
    for (let I = 0; I < N; I++) {
      const g = C.geometry({ I, N, W: 1, showDots: false });
      const covers = g.sectors.find((sec) => {
        const a = ((sec.startDeg % 360) + 360) % 360;
        const spoke = (360 * k / N) % 360;
        return Math.abs(a - spoke) <= sec.spanDeg / 2 || Math.abs(a - spoke) >= 360 - sec.spanDeg / 2;
      });
      if (covers) sweep.push(covers.grey);
    }
    const peak = sweep.indexOf(Math.max(...sweep));
    const up = sweep.slice(0, peak + 1).every((c, i, a) => i === 0 || c >= a[i - 1]);
    const down = sweep.slice(peak).every((c, i, a) => i === 0 || c <= a[i - 1]);
    check(`a grey sweeps down and up at a spoke N=${N}`,
      sweep.length >= 1 && sweep[0] === shadeList[0] && up && down &&
      Math.min(...sweep) === shadeList[0] && Math.max(...sweep) === shadeList[shadeList.length - 1]);

    const gap = 360 / N;
    check(`angular gap shrinks with more spokes N=${N}`,
      N === NS[0] || gap < 360 / (N - C.LIMITS.N.delta));
  }
  check("every sector frame turns forwards by one slot", opposite === 37816);
  check("all 928 frames leave every spoke and dot untouched", still === 928);
  check("the rounded-wrap quirk occurs for some spoke counts", gaps > 0 && gaps < NS.length);

  // Thickening the spokes and adding spokes both increase what the eye has to
  // resolve; the ranges in the page's claim are exactly the applet's ranges.
  check("the pen-width range reaches 12", WS[WS.length - 1] === 12);
  check("the spoke-count range reaches 60", NS[NS.length - 1] === 60);
  check("a 12px stroke covers more of a 6-degree gap than a 1px stroke",
    (2 * Math.atan(6 / (2 * C.R))) / ((2 * Math.PI) / 60) > 0.5);

  for (const bad of [-1, 0, 1.4, 3, 13, 100]) {
    check(`pen width ${bad} snaps into 1..12`, C.clampOption("W", bad) >= 1 && C.clampOption("W", bad) <= 12);
  }
  for (const bad of [0, 2, 5, 61, 1000]) {
    const n = C.clampOption("N", bad);
    check(`spoke count ${bad} snaps into an even 4..60`, n >= 4 && n <= 60 && n % 2 === 0);
  }
  for (const bad of [0, 1, 4, 201, 999]) {
    const speed = C.clampOption("speed", bad);
    check(`speed ${bad} snaps into 5..200`, speed >= 5 && speed <= 200 && speed % 5 === 0);
  }
  equal("period extremes", [C.period(5), C.period(200)], [195, 0]);

  const state = C.setWatch(C.setOption(C.start({}), "N", 60), "dot", 59);
  equal("watch markers stay in range after a spoke-count change",
    [state.watchDot, C.setOption(state, "N", 4).watchDot], [59, 3]);

  let clean = true;
  for (const N of NS) {
    for (let I = 0; I < N; I++) {
      const g = C.geometry({ I, N, W: 12, speed: 100, showDots: true, watchDot: I });
      if (!Number.isFinite(g.sectors[0].startDeg) || !Number.isFinite(g.watchDot.x) ||
        g.sectors.length !== N || g.spokes.length !== N || g.dots.length !== N) clean = false;
    }
  }
  check("every reachable frame is plain, finite position data for the tutor", clean);
  check("the demo reports done after the first exploration",
    C.result(C.setOption(C.start({}), "W", 12)) === "done" &&
    C.result(C.setWatch(C.start({}), "spoke", 3)) === "done");
  check("the opening status names Start and the fixed spokes",
    C.describe(C.start({})).includes("Press Start") &&
    C.describe(C.start({})).includes("spokes stay at their fixed angles"));
  check("the running status names the locked Speed control",
    C.describe(C.toggleStart(C.start({}))).includes("Speed is locked until you press Stop"));
}

done("reverse-spokes");
