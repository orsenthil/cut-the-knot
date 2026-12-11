#!/usr/bin/env node
"use strict";

/*
 * Logic test for iterations-on-parabola/iterations-on-parabola-core.js.
 *
 *   node porting/check-iterations-on-parabola.mjs
 *
 * The applet is a picture of f(x) = 1 - x^2 iterated on a pixel grid, so the
 * checks are in two halves:
 *
 *   1. The mathematics of the page "Graphing Equations Is Useful, II":
 *      f(f(x)) = x^2(2 - x^2), the fixed points (-1 +/- sqrt 5)/2, the 2-cycle
 *      0 <-> 1, the page's convergence and divergence claims, and its claim
 *      that f^n has no other real solutions (scanned for n = 1..8).
 *   2. The applet itself: a second, literal transcription of Iterate(), RtoD()
 *      and DtoRx() straight from the bytecode, compared with the core over
 *      every starting pixel and many widths, plus the stack's 100 point limit
 *      and the fate of every start on the 520 pixel grid.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("iterations-on-parabola/iterations-on-parabola-core.js", "IterationsOnParabolaCore");

const F = (x) => 1 - x * x;
const ALPHA = (-1 + Math.sqrt(5)) / 2; // 0.618..., fixed
const BETA = (-1 - Math.sqrt(5)) / 2; // -1.618..., fixed
const f32 = Math.fround;

/* ------------------------------------------------------------------ 1. maths */

{
  equal("f(-1) = 0", F(-1), 0);
  equal("f(0) = 1", F(0), 1);
  equal("f(1) = 0", F(1), 0);
  equal("f(2) = -3", F(2), -3);
  const fixed = C.fixedPoints();
  check("the fixed points are the two roots of x = 1 - x^2",
    Math.abs(fixed.positive - ALPHA) < 1e-12 && Math.abs(fixed.negative - BETA) < 1e-12,
    JSON.stringify(fixed));
  check("f leaves each fixed point alone",
    Math.abs(F(ALPHA) - ALPHA) < 1e-12 && Math.abs(F(BETA) - BETA) < 1e-12);
}

{
  // f(f(x)) = 1 - (1 - x^2)^2 = x^2 (2 - x^2), the page's own formula.
  let worst = 0;
  for (let i = -300; i <= 300; i++) {
    const x = i / 100;
    worst = Math.max(worst, Math.abs(F(F(x)) - x * x * (2 - x * x)));
  }
  check("f(f(x)) = x^2(2 - x^2) for 601 values from -3 to 3", worst < 1e-12, `worst ${worst}`);
}

{
  // x(x-1)(x^2+x-1) = x^4 - 2x^2 + x, so the fixed points of f^2 are exactly
  // the fixed points of f together with the 2-cycle 0 -> 1 -> 0.
  let worst = 0;
  for (let i = -300; i <= 300; i++) {
    const x = i / 100;
    worst = Math.max(worst, Math.abs((F(F(x)) - x) - (-x * (x - 1) * (x * x + x - 1))));
  }
  check("f^2(x) = x factors as x(x-1)(x^2+x-1)", worst < 1e-9, `worst ${worst}`);
  check("0 and 1 are a 2-cycle", F(0) === 1 && F(1) === 0);
}

{
  /*
   * The page says: "if x != 1-x^2 then also x != 1-(1-x^2)^2". That is false:
   * 0 and 1 are points with x != f(x) yet x = f(f(x)), as the page itself
   * says two paragraphs earlier ("if n is even there are two more solutions").
   */
  const counterexamples = [0, 1].filter((x) => x !== F(x) && x === F(F(x)));
  equal("the page's claim 'x != f(x) implies x != f(f(x))' has counterexamples", counterexamples, [0, 1]);
}

{
  // The page: "wherever you start in ((-1-sqrt5)/2, (1+sqrt5)/2), the
  // iteration settles into the 2-loop 1, 0, 1, 0, ...". Checked on 1000
  // midpoint starts of the open interval.
  const N = 1000, lo = BETA, hi = -BETA, h = (hi - lo) / N;
  let settled = 0;
  for (let i = 0; i < N; i++) {
    let x = lo + (i + 0.5) * h;
    for (let k = 0; k < 400; k++) x = F(x);
    if (Math.min(Math.abs(x), Math.abs(x - 1)) < 1e-9) settled++;
  }
  equal("1000 starts inside the interval settle into the 2-cycle", settled, N);
  // ... but "wherever" is too strong: alpha is inside the interval and stays.
  let x = ALPHA;
  for (let k = 0; k < 400; k++) x = F(x);
  check("the fixed point alpha = 0.618... is inside the interval and stays there", Math.abs(x - ALPHA) < 1e-12);
  // and its preimages go to it: f(-0.618...) = alpha
  x = -Math.sqrt(1 - ALPHA);
  for (let k = 0; k < 400; k++) x = F(x);
  check("a preimage of alpha, -0.618..., ends at alpha, not at the 2-cycle", Math.abs(x - ALPHA) < 1e-12, `${x}`);
}

{
  // The page: outside the interval the iteration "will certainly diverge to
  // -infinity". True strictly outside; the two endpoints are fixed points.
  const N = 1000;
  let diverged = 0, total = 0;
  for (const side of [-1, 1]) {
    const lo = side < 0 ? -3 : -BETA, hi = side < 0 ? BETA : 3;
    const h = (hi - lo) / N;
    for (let i = 0; i < N; i++) {
      let x = lo + (i + 0.5) * h;
      for (let k = 0; k < 100; k++) x = F(x);
      total++;
      if (!Number.isFinite(x) || Math.abs(x) > 1e6) diverged++;
    }
  }
  equal("every start strictly outside the interval runs away", diverged, total);
  check("the endpoints are fixed points, not divergent",
    Math.abs(F(BETA) - BETA) < 1e-12 && Math.abs(F(-BETA) - BETA) < 1e-12);
}

{
  /*
   * The page: "Are there any other solutions? The answer is No." For real x,
   * f^n(x) = x is scanned for n = 1..8; every sign change must sit at one of
   * the roots we know: the fixed points, plus 0 and 1 when n is even.
   */
  const iterate = (n, x) => { for (let k = 0; k < n; k++) x = F(x); return x; };
  let counts = true, onlyKnown = true, brackets = 0;
  for (let n = 1; n <= 8; n++) {
    const known = [ALPHA, BETA].concat(n % 2 === 0 ? [0, 1] : []);
    const h = 0.0005;
    let found = 0;
    let prev = iterate(n, -2 + 0.5 * h) - (-2 + 0.5 * h);
    for (let i = 1; i < 8000; i++) {
      const x = -2 + (i + 0.5) * h;
      const cur = iterate(n, x) - x;
      if (prev * cur < 0) {
        found++;
        brackets++;
        if (!known.some((k) => Math.abs(k - x) < 0.01)) onlyKnown = false;
      }
      prev = cur;
    }
    if (found !== known.length) counts = false;
  }
  check("for n = 1..8 the only real solutions are the fixed points (and 0, 1 for even n)",
    counts && onlyKnown, `${brackets} sign changes`);
}

{
  // Why the loop wins: |(f^2)'| at 0 and 1 is 0, while the fixed points repel.
  const d = (x) => -2 * x;
  check("the fixed points repel: |f'| > 1 at both", Math.abs(d(ALPHA)) > 1 && Math.abs(d(BETA)) > 1,
    `${d(ALPHA)}, ${d(BETA)}`);
  check("the 2-cycle attracts: |f'(0) f'(1)| = 0 < 1", Math.abs(d(0) * d(1)) < 1);
}

/* -------------------------------------------------------------- 2. the applet */

/*
 * A second transcription of IterationsOnParabolacanvas, as literally as
 * possible from the bytecode: the same fields, the same Java int/float
 * arithmetic, the same stack and bWhich toggle.
 */
function applet(width) {
  const MARGIN = 11;
  const PortR = { x: -3, y: -3, width: 6, height: 6 };
  const PortD = { x: MARGIN, y: MARGIN, width: width - 2 * MARGIN, height: width - 2 * MARGIN };
  const MaxStack = 100;
  const a = (d) => Math.round(d) | 0; // Java: (int) Math.round(d)
  const DtoRx = (px) =>
    f32(f32(PortR.x) + f32(f32(f32(PortR.width) / f32(PortD.width)) * f32(px - PortD.x)));
  const DtoRy = (py) => {
    const ratio = (PortR.height / PortD.height) | 0; // int division
    return PortR.y + ((ratio * (PortD.y + PortD.height - py)) | 0);
  };
  const RtoDraw = (rx, ry) => [
    PortD.x + f32(f32(PortD.width) / f32(PortR.width)) * (rx - PortR.x),
    PortD.y + PortD.height - f32(f32(PortD.height) / f32(PortR.height)) * (ry - PortR.y),
  ];
  const RtoD = (rx, ry) => RtoDraw(rx, ry).map(a);
  const F = (x) => 1 - x * x;

  /** mouseClicked: the two starting points, bWhich = true. */
  function click(x0, y0) {
    const S = [[x0, y0], [x0, y0]];
    return { S, bWhich: true, lastRaw: [x0, y0] };
  }

  /** run(): one Iterate(), then return the pushed point and the new flag. */
  function iterate(state) {
    const S = state.S;
    if (S.length >= MaxStack) S.shift();
    const xi = S.length === 0 ? state.x0 : S[S.length - 1][0];
    const rx = DtoRx(xi);
    const y = F(rx);
    const raw = state.bWhich ? RtoDraw(rx, y) : RtoDraw(y, y);
    const p = RtoD(rx, y);
    const q = RtoD(y, y);
    S.push(state.bWhich ? p : q);
    state.bWhich = !state.bWhich;
    state.lastRaw = raw.map((v) => Math.round(v));
    return S[S.length - 1];
  }

  return { PortD, DtoRx, DtoRy, RtoD, click, iterate, F };
}

{
  // Every coordinate change at every px for widths 23..130, against the core.
  let bad = 0;
  for (let width = 23; width <= 130; width++) {
    const A = applet(width);
    for (let px = 0; px <= width; px++) {
      if (A.DtoRx(px) !== C.toRealX(px, width)) bad++;
      if (A.RtoD(C.toRealX(px, width), 0)[0] !== C.toDeviceX(C.toRealX(px, width), width)) bad++;
      if (A.DtoRy(px) !== C.toRealY(px, width)) bad++;
    }
  }
  equal("the coordinate changes match the bytecode for widths 23..130", bad, 0);
}

{
  // The whole orbit, step by step, for every starting pixel at width 520.
  // The applet stores coordinates as Java ints; once the rounded value leaves
  // the int range the cast wraps and the applet draws nonsense, so the
  // comparison stops at the last step that still fits an int.
  let bad = 0, steps = 0;
  for (let x0 = 11; x0 <= 509; x0++) {
    const A = applet(520);
    const as = A.click(x0, x0);
    as.x0 = x0;
    let core = C.start({ width: 520, x0, y0: x0 });
    for (let i = 0; i < 60; i++) {
      const pushed = A.iterate(as);
      core = C.step(core);
      const last = core.points[core.points.length - 1];
      if (Math.abs(as.lastRaw[0]) > 2147483647 || Math.abs(as.lastRaw[1]) > 2147483647) break;
      steps++;
      if (pushed[0] !== last[0] || pushed[1] !== last[1] || as.bWhich !== core.which) bad++;
    }
  }
  equal(`the orbit matches Iterate() for ${steps} steps over every start at width 520`, bad, 0);
}

{
  // The same orbit at many widths, every start in the port.
  let bad = 0, steps = 0;
  for (const width of [23, 24, 30, 40, 60, 100, 200, 300, 301, 519, 520, 521, 700, 1000]) {
    const A = applet(width);
    const D = A.PortD;
    for (let x0 = D.x; x0 <= D.x + D.width; x0++) {
      const as = A.click(x0, x0);
      as.x0 = x0;
      let core = C.start({ width, x0, y0: x0 });
      for (let i = 0; i < 12; i++) {
        const pushed = A.iterate(as);
        core = C.step(core);
        const last = core.points[core.points.length - 1];
        if (Math.abs(as.lastRaw[0]) > 2147483647 || Math.abs(as.lastRaw[1]) > 2147483647) break;
        steps++;
        if (pushed[0] !== last[0] || pushed[1] !== last[1] || as.bWhich !== core.which) bad++;
      }
    }
  }
  equal(`the orbit matches at 14 other widths (${steps} steps)`, bad, 0);
}

{
  // The stack keeps at most 100 points, and they are the last 100 drawn.
  const A = applet(520);
  const as = A.click(302, 302);
  as.x0 = 302;
  let core = C.start({ width: 520, x0: 302 });
  let maxLength = 0;
  for (let i = 0; i < 250; i++) {
    A.iterate(as);
    core = C.step(core);
    maxLength = Math.max(maxLength, core.points.length);
  }
  equal("the stack never holds more than MaxStack = 100 points", maxLength, 100);
  equal("after 250 steps it holds the newest 100 points", core.points, as.S);
}

{
  // Round trip through the mapping at width 520.
  let bad = 0;
  for (let px = 11; px <= 509; px++) {
    if (C.toDeviceX(C.toRealX(px, 520), 520) !== px) bad++;
  }
  equal("device -> real -> device is the identity for all 499 pixels", bad, 0);
}

{
  // y0 is drawn but never changes the orbit (the applet's click y is ignored).
  let same = true;
  for (const y0 of [-100, 0, 11, 260, 509]) {
    let a = C.start({ width: 520, x0: 302, y0 });
    let b = C.start({ width: 520, x0: 302, y0: 302 });
    for (let i = 0; i < 30; i++) {
      a = C.step(a);
      b = C.step(b);
    }
    if (JSON.stringify(a.points.slice(2)) !== JSON.stringify(b.points.slice(2))) same = false;
  }
  check("the click's y only affects the first segment, never the orbit", same);
}

{
  // Every start on the applet's own grid either settles into the 2-cycle or
  // escapes, and which one is exactly the page's interval.
  const width = 520;
  const z0 = C.toDeviceX(0, width), one = C.toDeviceX(1, width);
  const settling = [], escaping = [];
  for (let x0 = 11; x0 <= 509; x0++) {
    let state = C.start({ width, x0 });
    let outcome = "running";
    for (let i = 0; i < 300; i++) {
      state = C.step(state);
      const f = C.fate(state);
      if (f === "two-cycle" || f === "escapes") { outcome = f; break; }
    }
    (outcome === "two-cycle" ? settling : outcome === "escapes" ? escaping : []).push(x0);
  }
  equal("every one of the 499 starts settles or escapes", settling.length + escaping.length, 499);
  equal("exactly the starts inside the interval settle", settling, Array.from({ length: 394 - 126 + 1 }, (_, i) => 126 + i));
  check("the boundary is the fixed point: 126 is inside, 125 outside",
    C.toRealX(126, width) > BETA && C.toRealX(125, width) < BETA &&
    C.toRealX(394, width) < -BETA && C.toRealX(395, width) > -BETA);
  equal("fate() agrees with the whole run for every start",
    Array.from({ length: 499 }, (_, i) => {
      let state = C.start({ width, x0: 11 + i });
      for (let k = 0; k < 60; k++) state = C.step(state);
      return C.fate(state);
    }).filter((f) => f === "two-cycle").length,
    settling.length,
  );
  check("the 2-cycle is drawn at the pixels of 0 and 1", (() => {
    let s = C.start({ width, x0: z0 });
    for (let k = 0; k < 6; k++) s = C.step(s);
    return s.points.slice(-4).every(([x, y]) =>
      (x === z0 || x === one) && (y === z0 || y === C.toDeviceY(1, width)));
  })());
}

{
  // start(): plain data with the applet's initial stack.
  const s = C.start({ width: 520 });
  equal("a new position starts at x0 = 0.5", s.x0, C.toDeviceX(0.5, 520));
  equal("the stack starts with the point twice", s.points.length, 2);
  check("the next point goes on the parabola", s.which === true);
  equal("the default width is the applet tag's 520", C.DEFAULT_WIDTH, 520);
  equal("the view is the square [-3, 3]^2", C.PORT_R, { x: -3, y: -3, width: 6, height: 6 });
}

done("iterations-on-parabola");
