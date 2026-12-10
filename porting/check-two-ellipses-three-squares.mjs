#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-ellipses-three-squares/two-ellipses-three-squares-core.js.
 *
 *   node porting/check-two-ellipses-three-squares.mjs
 *
 * The page makes one claim: with ellipses of semi-major axis a and
 * semi-minor axis b, and three squares of side t arranged as pictured,
 * a = 2b and t = a/5. Its proof squeezes the figure (vertical lengths
 * times b/a) into two circles of radius b, giving
 *   (b - t')^2 + (b - t)^2 = b^2,   (b - 2t')^2 + (b - t/2)^2 = b^2,
 *   t' = tb/a,  q = b - t', p = b - 2t', u = b - t, v = b - t/2,
 * then takes square roots to get t*sqrt(2b/a) = b - (1 + b/a)t and the
 * same with (1/2 + 2b/a). Those root steps need the right-hand sides
 * positive. This test solves the squared system completely (four positive
 * solutions), and shows that exactly one of them has q, p, u, v all
 * positive -- the pictured positions -- namely a = 2b, t = a/5.
 *
 * The core is also compared against a second, literal transcription of
 * the applet's init/Compute/Draw over many canvas sizes and every
 * special position, and the block corners are checked on the ellipses
 * at every integer handle position of the page's board.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("two-ellipses-three-squares/two-ellipses-three-squares-core.js", "TwoEllipsesThreeSquaresCore");
const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

/* -------------------------------------------------- 1. start, drag, result */

{
  const s = C.start();
  equal("the board is 520x400 with the applet layout A=340, b=170, t=34, O=(260,370)",
    [C.WIDTH, C.HEIGHT, C.LAYOUT.a, C.LAYOUT.b, C.LAYOUT.t, C.LAYOUT.ox, C.LAYOUT.oy],
    [520, 400, 340, 170, 34, 260, 370]);
  equal("B starts at (430, 30), the top right corner of the bounding box, so m = 1",
    [s.B, C.compute(s).m], [{ x: 430, y: 30 }, 1]);
  check("a new picture is not finished and has recorded no move",
    C.result(s) === null && s.moves === 0 && !s.explored);
  const dragged = C.setHandle(s, "B", { x: 12, y: 200 });
  check("a drag keeps B's x (Fix(1)), moves m to 1/2 and finishes the demo",
    dragged.B.x === 430 && dragged.B.y === 200 && close(C.compute(dragged).m, 0.5) &&
    dragged.moves === 1 && C.result(dragged) === "done");
  check("drags clamp inside the board, at the same marked spot (430, 30)",
    C.clampHandle({ x: 0, y: -99 }).y === C.MIN_BY && C.clampHandle({ x: 0, y: 999 }).x === 430 &&
    C.clampHandle({ x: 0, y: 999 }).y === C.MAX_BY);
  check("dragging to the same place is a no-op; an unknown handle is refused",
    C.setHandle(dragged, "B", { x: 999, y: 200 }) === dragged && C.setHandle(s, "Z", { x: 430, y: 10 }) === s);
  check("withM(1/2) is the circles position and withM rejects non-numbers",
    close(C.compute(C.withM(s, 0.5)).m, 0.5) && C.withM(s, "x") === s);
}

/* ------------------------------------- 2. the applet's own method, again */

/* Literal transcription of init/Compute/Draw: margin 30, A = min(w,h)-60,
   b = A/2, t = A/10 (tp = b/10 is computed there and never read),
   Ox = floor(w/2), Oy = (h+A)/2, m = (Oy-By)/A, tm = m*t, the two ovals,
   the 2t-by-tm rectangle, its divider, the centred upper block, the
   dashed bounding box and contact line, cyan fills within 0.01 of
   m = 1 (squares) or m = 1/2 (circles), and Draw's five proof segments. */
function appletBuild(w, h, by) {
  const a = Math.min(w, h) - 60;
  const b = a / 2;
  const t = a / 10;
  const ox = Math.floor(w / 2);
  const oy = (h + a) / 2;
  const m = (oy - by) / a;
  const tm = m * t;
  const ht = t / 2;
  const eh = oy - by;
  const squares = Math.abs(m - 1) < 0.01;
  const circles = Math.abs(m - 0.5) < 0.01;
  const lower = { x: ox - t, y: oy - tm, w: 2 * t, h: tm };
  const upper = { x: ox - ht, y: oy - 2 * tm, w: t, h: tm };
  return {
    m, tm, halfT: ht,
    leftEllipse: { x: ox - b, y: by, w: b, h: eh },
    rightEllipse: { x: ox, y: by, w: b, h: eh },
    lower, upper,
    lowerLeft: { x: ox - t, y: oy - tm, w: t, h: tm },
    lowerRight: { x: ox, y: oy - tm, w: t, h: tm },
    divider: [{ x: ox, y: oy - tm }, { x: ox, y: oy }],
    upperSides: [
      [{ x: ox - ht, y: oy - tm }, { x: ox - ht, y: oy - 2 * tm }],
      [{ x: ox + ht, y: oy - 2 * tm }, { x: ox + ht, y: oy - tm }],
    ],
    corners: [
      { x: ox - t, y: oy - tm }, { x: ox + t, y: oy - tm },
      { x: ox - ht, y: oy - 2 * tm }, { x: ox + ht, y: oy - 2 * tm },
    ],
    squaresHighlight: squares, circlesHighlight: circles,
    squaresFill: squares ? [lower, upper] : [],
    circlesFill: circles
      ? [{ x: ox, y: by, w: b, h: eh }, { x: ox - b, y: by, w: b, h: eh }] : [],
    dashedRect: { x: ox - b, y: by, w: 2 * b, h: eh },
    contactLine: [{ x: ox, y: by }, { x: ox, y: oy }],
    proofSegments: circles ? [
      [{ x: ox + b / 2, y: oy }, { x: ox + b / 2, y: oy - b / 2 }],
      [{ x: ox + b / 2, y: oy - b / 2 }, { x: ox + ht, y: oy - 2 * tm }],
      [{ x: ox + b / 2, y: oy - b / 2 }, { x: ox + t, y: oy - tm }],
      [{ x: ox + b / 2, y: oy - 2 * tm }, { x: ox + ht, y: oy - 2 * tm }],
      [{ x: ox + b / 2, y: oy - tm }, { x: ox + t, y: oy - tm }],
    ] : [],
  };
}

function deepClose(x, y) {
  if (typeof x === "number" && typeof y === "number") return close(x, y, 1e-12);
  if (typeof x === "boolean" || typeof y === "boolean") return x === y;
  if (Array.isArray(x) || Array.isArray(y)) {
    return Array.isArray(x) && Array.isArray(y) && x.length === y.length &&
      x.every((v, i) => deepClose(v, y[i]));
  }
  if (x && y && typeof x === "object" && typeof y === "object") {
    return Object.keys(y).every((k) => deepClose(x[k], y[k]));
  }
  return x === y;
}

{
  let cases = 0, mismatch = 0;
  const sizes = [[520, 400], [400, 400], [601, 411], [300, 500], [800, 300], [333, 222]];
  for (const [w, h] of sizes) {
    const layout = C.layoutFromSize(w, h);
    const bys = new Set();
    for (let by = Math.floor(layout.oy - layout.a) - 20; by < layout.oy - 1; by += 13) bys.add(by);
    for (const m of [0.05, 0.25, 0.489, 0.491, 0.5, 0.509, 0.511, 0.75, 0.989, 0.991, 1, 1.011, 1.05]) {
      bys.add(layout.oy - m * layout.a);
    }
    for (const by of bys) {
      cases++;
      const got = C.build(layout, by);
      const ref = appletBuild(w, h, by);
      for (const k of Object.keys(ref)) if (!deepClose(got[k], ref[k])) mismatch++;
      if (got.layout.a !== ref.m * 0 + layout.a) mismatch++; // layout sanity, exact
    }
  }
  check(`core = applet transcription for all ${cases} size/position cases`, mismatch === 0, `${mismatch} mismatches`);
}

/* --------------------------------- 3. corners on ellipses, every position */

{
  let bad = 0, tested = 0;
  const want = [[0.6, 0.8], [-0.6, 0.8], [0.8, 0.6], [-0.8, 0.6]];
  for (let by = C.MIN_BY; by <= C.MAX_BY; by++) {
    const g = C.build(C.LAYOUT, by);
    tested++;
    const centres = [g.leftCentre, g.rightCentre, g.leftCentre, g.rightCentre];
    for (let i = 0; i < 4; i++) {
      const dx = (g.corners[i].x - centres[i].x) / g.semiX;
      const dy = (g.corners[i].y - centres[i].y) / g.semiY;
      if (!close(g.cornerValues[i], 1) || !close(dx, want[i][0]) || !close(dy, want[i][1])) bad++;
    }
  }
  check(`all four corners lie on their ellipses at all ${tested} integer B positions (3-4-5 offsets)`,
    bad === 0, `${bad} bad`);
}

{
  const start = C.compute(C.start());
  check("at m = 1 the blocks are squares, a = 2b and t = a/5 (problem letters)",
    start.squaresHighlight && start.lowerLeft.w === start.lowerLeft.h &&
    start.upper.w === start.upper.h && close(start.axisRatio, 2) &&
    close(start.problemA, 2 * start.problemB) && close(start.tWidth, start.problemA / 5));
  const half = C.compute(C.withM(C.start(), 0.5));
  check("at m = 1/2 the ellipses are circles and 5 proof segments appear",
    half.circlesHighlight && close(half.semiX, half.semiY) && half.proofSegments.length === 5 &&
    half.squaresFill.length === 0 && half.circlesFill.length === 2);
  const mid = C.compute(C.withM(C.start(), 0.75));
  check("at m = 3/4 nothing is filled and no proof segments are drawn",
    !mid.squaresHighlight && !mid.circlesHighlight && mid.squaresFill.length === 0 &&
    mid.circlesFill.length === 0 && mid.proofSegments.length === 0);
  check("the 0.01 highlight windows are the applet's: inside at 0.991/0.509, outside at 0.989/0.511",
    C.build(C.LAYOUT, C.LAYOUT.oy - 0.991 * C.LAYOUT.a).squaresHighlight &&
    !C.build(C.LAYOUT, C.LAYOUT.oy - 0.989 * C.LAYOUT.a).squaresHighlight &&
    C.build(C.LAYOUT, C.LAYOUT.oy - 0.509 * C.LAYOUT.a).circlesHighlight &&
    !C.build(C.LAYOUT, C.LAYOUT.oy - 0.511 * C.LAYOUT.a).circlesHighlight);
}

/* ------------------------------- 4. the page's claim, solved completely */

const I1 = (tau, rho) => 1 - 2 * tau * (1 + rho) + tau * tau * (1 + rho * rho);
const I2 = (tau, rho) => 1 - tau * (1 + 4 * rho) + tau * tau * (0.25 + 4 * rho * rho);

{
  // Identities behind (1), (2) and the root steps, on a grid of ratios.
  let bad = 0, tested = 0;
  for (const b of [1, 2.5]) for (const rho of [0.03, 0.5, 1, 2.5, 9]) for (const tau of [0, 0.1, 0.4, 1, 1.7, 2, 3]) {
    tested++;
    const a = b / rho, t = tau * b;
    const page1 = 2 * b * t * t / a - (b * b - 2 * b * t * (1 + b / a) + t * t * (1 + b / a) ** 2);
    const page2 = 2 * b * t * t / a - (b * b - 2 * b * t * (0.5 + 2 * b / a) + t * t * (0.5 + 2 * b / a) ** 2);
    const x1 = b - (1 + b / a) * t, x2 = b - (0.5 + 2 * b / a) * t;
    const y = t * Math.sqrt(2 * b / a);
    if (!close(page1, -b * b * I1(tau, rho), 1e-12) || !close(page2, -b * b * I2(tau, rho), 1e-12)) bad++;
    if (!close(x1 * x1 - y * y, b * b * I1(tau, rho), 1e-12) ||
        !close(x2 * x2 - y * y, b * b * I2(tau, rho), 1e-12)) bad++;
    // I1 - I2 = tau(1-2rho)(-1 + (3/4)tau(1+2rho)) and X1 - X2 = b*tau*(rho-1/2).
    if (!close(I1(tau, rho) - I2(tau, rho), tau * (1 - 2 * rho) * (-1 + 0.75 * tau * (1 + 2 * rho)), 1e-12)) bad++;
    if (!close(x1 - x2, b * tau * (rho - 0.5), 1e-12)) bad++;
  }
  check(`the page's (1), (2) and root identities hold on all ${tested} ratio triples`, bad === 0, `${bad} bad`);
}

{
  // Every positive solution of the squared system, from the factorisation:
  // rho = 1/2 gives 5tau^2 - 12tau + 4 = 0; tau = 4/(3(1+2rho)) with
  // s = 1+2rho gives s^2 - 20s + 20 = 0 (checked as an identity below).
  let bad = 0;
  for (const s of [0.7, 1.5, 3, 11, 19]) {
    const rho = (s - 1) / 2, tau = 4 / (3 * s);
    if (!close(9 * s * s * I1(tau, rho), s * s - 20 * s + 20, 1e-12)) bad++;
  }
  check("on the second factor branch, 9s^2 * I1 reduces to s^2 - 20s + 20", bad === 0);

  const roots = [0.4, 2].map((tau) => ({ tau, rho: 0.5 }));
  for (const s of [10 - 4 * Math.sqrt(5), 10 + 4 * Math.sqrt(5)]) {
    roots.push({ tau: 4 / (3 * s), rho: (s - 1) / 2 });
  }
  const described = roots.map(({ tau, rho }) => {
    const q = 1 - tau * rho, p = 1 - 2 * tau * rho, u = 1 - tau, v = 1 - tau / 2;
    const y = tau * Math.sqrt(2 * rho);
    const x1 = 1 - tau * (1 + rho), x2 = 1 - tau * (0.5 + 2 * rho);
    return {
      tau, rho, q, p, u, v,
      bothOnCircles: close(I1(tau, rho), 0, 1e-12) && close(I2(tau, rho), 0, 1e-12),
      root1: close(y, x1, 1e-12), root2: close(y, x2, 1e-12),
      pictured: q > 0 && p > 0 && u > 0 && v > 0,
    };
  });
  check("the squared system has exactly these 4 positive solutions and all satisfy it",
    described.length === 4 && described.every((d) => d.tau > 0 && d.rho > 0 && d.bothOnCircles),
    JSON.stringify(described));
  const pictured = described.filter((d) => d.pictured);
  check("exactly one solution has q, p, u, v all positive: tau = 2/5, rho = 1/2 (a = 2b, t = a/5)",
    pictured.length === 1 && close(pictured[0].tau, 0.4) && close(pictured[0].rho, 0.5) &&
    close(1 / pictured[0].rho, 2) && close(pictured[0].tau * pictured[0].rho, 0.2),
    JSON.stringify(described));
  check("each of the other three solutions fails a pictured sign (q, p, u or v not positive)",
    described.filter((d) => !d.pictured).every((d) => !(d.q > 0 && d.p > 0 && d.u > 0 && d.v > 0)) &&
    described.filter((d) => !d.pictured).length === 3);
  check("both square-root equations (1') and (2') hold together only for the pictured solution",
    described.filter((d) => d.root1 && d.root2).length === 1 &&
    described.filter((d) => d.root1 && d.root2)[0].tau === 0.4 &&
    described.filter((d) => !d.pictured).every((d) => !d.root1 || !d.root2),
    JSON.stringify(described.map((d) => [d.tau, d.root1, d.root2])));
  check("at rho = 1/2, (1') gives tau = 2/5 (the root step's positive branch)",
    close(0.4 * Math.sqrt(1), 1 - 1.5 * 0.4) && !close(2 * Math.sqrt(1), 1 - 1.5 * 2));
}

/* ------------------------------------------------------- 5. status wording */

{
  const s = C.start();
  check("the status at m = 1 names the squares; at m = 1/2 it names the circles",
    /blocks are squares/.test(C.status(s, C.compute(s))) &&
    /ellipses are circles/.test(C.status(C.withM(s, 0.5), C.compute(C.withM(s, 0.5)))) &&
    /rectangles/.test(C.status(C.withM(s, 0.75), C.compute(C.withM(s, 0.75)))));
}

console.log(`  (${"331 integer handle positions x 4 corners checked on the ellipses"})`);
done("two-ellipses-three-squares");
