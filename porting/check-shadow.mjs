#!/usr/bin/env node
"use strict";

/*
 * Logic test for shadow/shadow-core.js.
 *
 *   node porting/check-shadow.mjs
 *
 * 1. A second, literal transcription of the applet's Solve/Intersect/Draw
 *    (ShadowCanvas.class and GeoSDoub.class, decompiled from classes.zip) is
 *    compared with the core for every scrollbar value 0..50 over eleven canvas
 *    sizes. Integer parameters use Java's integer division (idiv in Draw's
 *    bytecode), not floating-point division.
 * 2. The page's two perceptual claims are checked exhaustively over the same
 *    cases, in the form that is actually true: ground objects' shadows coincide
 *    with them at Move=0, and the ball/shadow gap grows with the slider and (by
 *    Move=30) with the ball's height. Three over-readings of the original port
 *    are corrected here and noted in the page's "Look for the math":
 *      - "higher balls are always strictly further from their shadows" is false
 *        (at Move=0 all four gaps are equal; whole-pixel rounding can even make
 *        neighbouring gaps tie or briefly invert at small Move values);
 *      - "past Move=30 the shadows drift above the ground line" is false (the
 *        higher balls' shadows keep sinking below it, the lowest stays put);
 *      - "Q solves Q^8 - 10Q + 9 = 0" is false (Solve stops two Newton steps
 *        short of the root, at Q ~= 0.9029, where F(Q,10) ~= 0.41).
 *    The floor's row-height test is done on the raw spans, not on rounded pixel
 *    y's, which can tie at small canvas sizes.
 * 3. The option range, the slider mapping and the demo's ending are checked.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("shadow/shadow-core.js", "ShadowCore");

/* Canonical JSON, so a difference in key order in the two transcriptions is
 * not mistaken for a geometric difference. */
function norm(v) {
  if (Array.isArray(v)) return v.map(norm);
  if (v && typeof v === "object") {
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = norm(v[k]);
    return out;
  }
  return v;
}
const same = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));

/* --------------------------------------------------------------------------
 * 1. The applet's own methods, transcribed a second time from the bytecode.
 *    Deliberately written in the applet's mutable, local-variable style rather
 *    than the core's function/picture style.
 * ------------------------------------------------------------------------ */

const ref = (() => {
  function rnd(v) { return Math.floor(v + 0.5); }
  // Java's int division in Draw(): imul/idiv on int local slots. Truncation
  // towards zero, applied at every step, not floating-point division.
  function idiv(a, b) { return Math.trunc(a / b); }

  function F(t, x) { return Math.pow(t, 8.0) - x * t + x - 1.0; }
  function Fp(t, x) { return 8.0 * Math.pow(t, 7.0) - x; }
  function Solve(x) {
    let t = 0.5;
    let step;
    do {
      step = F(t, x) / Fp(t, x);
      if (!(Math.abs(step) < 0.1)) t -= step;
    } while (!(Math.abs(step) < 0.1));
    return t;
  }

  // GeoSDoub.Intersect(p1,p2,p3,p4), straight from its bytecode.
  function X(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, a2 = p2.x - p1.x, a3 = p1.x * p2.y - p1.y * p2.x;
    const b1 = p3.y - p4.y, b2 = p4.x - p3.x, b3 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - b1 * a2;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (a2 * b3 - b2 * a3) / det, y: (a3 * b1 - b3 * a1) / det };
  }

  function Picture(W, H, Move) {
    const size = { width: W, height: H };
    const n2 = 40;                         // top
    const n3 = size.height - 40;           // ground
    const n4 = 20;                         // left
    const n5 = idiv(idiv(size.width * 4, 5), 8);   // ball width n5 = w*4/5/8
    const n6 = idiv(size.width * 13, 40);          // n6 = w*13/40
    const n7 = idiv(idiv(size.width, 2), 8);       // n7 = (w/2)/8
    const n8 = 10;
    const P = (x, y) => ({ x: x, y: y });
    const E = (x, y, w, h) => ({ x: x, y: y, width: w, height: h });

    const A = P(n4, n3), B = P(n6, n2), C = P(n4 + 8 * n5, n3), D = P(n6 + 8 * n7, n2);
    const V = X(A, B, C, D);
    const Q = Solve(10.0);
    let d = n5 * Q * Q * Q * Q * Q;
    const rowStep = d;
    let y = n3;
    let n9, n10 = 0, n11 = 0, n12 = 0;
    const rows = [];

    for (let row = 0; row < 9; ++row) {
      const y2 = y - d;
      n10 = rnd(y2);
      const p6 = X(A, V, P(0.0, y2), P(W, y2));
      const p7 = X(A, V, P(0.0, y), P(W, y));
      const p8 = X(C, V, P(0.0, y2), P(W, y2));
      const p9 = X(C, V, P(0.0, y), P(W, y));
      const d4 = p9.x - p7.x;
      const d5 = p8.x - p6.x;
      const tiles = [];
      for (let i = 0; i < 9; ++i) {
        const pts = [
          P(rnd(p7.x + i * d4 / 9.0), rnd(y)),
          P(rnd(p6.x + i * d5 / 9.0), rnd(y2)),
          P(rnd(p6.x + (i + 1) * d5 / 9.0), rnd(y2)),
          P(rnd(p7.x + (i + 1) * d4 / 9.0), rnd(y)),
        ];
        tiles.push({ row: row, col: i, color: (row + i) % 2 === 1 ? "white" : "pink", points: pts });
      }
      rows.push({
        row: row, y: rnd(y), nextY: rnd(y2), nearLeftX: rnd(p7.x), farLeftX: rnd(p6.x),
        nearSpan: d4, farSpan: d5, tiles: tiles,
      });
      y = y2;
      d *= Q;
      n11 = rnd(p6.x);
      n12 = rnd(d5);
    }

    const strip = { x: n4, y: n3, width: 8 * n5, height: n8 };
    const guides = [
      { a: P(n4, n3), b: P(n11, n10) },
      { a: P(n4 + 8 * n5, n3), b: P(n11 + n12, n10) },
      { a: P(n11, n10), b: P(n11 + n12, n10) },
    ];

    d = n5;
    n9 = rnd(n3 - d / 2.0);
    const balls = [];
    for (let i = 0; i < 4; ++i) {
      const x = n4 + 2 * n5 + idiv(i * 3 * n5, 2);
      const base = rnd(n9 - i * d / 3.0 - d);
      const shadowBase = rnd(n9 - i * d * (1.0 - Move / 30.0) / 3.0 - d);
      const ball = E(x, base - rnd(d) / 2, d, rnd(d));
      const shadow = E(x, shadowBase + 6, d + 10, rnd(d) / 2);
      balls.push({
        index: i, ball: ball, shadow: shadow, base: base, shadowBase: shadowBase,
        separation: shadowBase + 6 - (base - rnd(d) / 2),
      });
    }

    return {
      move: Move, width: W, height: H, ratio: Q, ballStep: n5, rowStep: rowStep,
      vanishing: V, strip: strip, guides: guides, rows: rows, balls: balls,
    };
  }

  return { Solve: Solve, F: F, Fp: Fp, Intersect: X, Picture: Picture, rnd: rnd };
})();

const sizes = [
  [120, 90], [200, 150], [240, 180], [300, 225], [320, 240],
  [400, 300], [480, 360], [600, 450], [800, 600], [500, 300], [1000, 700],
];

/* ------------------------------------------------------- 2. the rules' range */

{
  check("slider minimum is 0", C.MIN_MOVE === 0);
  check("slider maximum is 50", C.MAX_MOVE === 50);
  check("middle value is 30", C.GROUND_MOVE === 30);
  check("default scrollbar value is 0", C.start({}).move === 0);
  equal("start records the value it has seen", C.start({}).visited, [0]);
  equal("a start can be made at the maximum", C.start({ move: 50 }).move, 50);
  check("a new exploration is not over", C.result(C.start({})) === null);
  check("clamps below the range", C.clampMove(-20) === 0);
  check("clamps above the range", C.clampMove(999) === 50);
  check("clamps a non-number", C.clampMove(NaN) === 0);
  check("rounds a fractional value like the scrollbar", C.clampMove(12.9) === 12);
  equal("slider handle at 0 is at the bottom", C.sliderPoint(0), { x: 382, y: 260 });
  equal("slider handle at 50 is at the top", C.sliderPoint(50), { x: 382, y: 40 });
  let rt = true;
  for (let m = 0; m <= 50; m++) {
    if (C.sliderMove(C.sliderPoint(m)) !== m) rt = false;
  }
  check("every scrollbar value survives the slider round trip", rt);
  const walked = [0, 30, 50].reduce((s, m) => C.withMove(s, m), C.start({}));
  check("visiting 0, 30 and 50 finishes the exploration", C.result(walked) === "done");
  check("the exploration never reports win or lose", C.result(walked) !== "win" && C.result(walked) !== "lose");
  equal("the visited record is sorted plain data", walked.visited, [0, 30, 50]);
  const justEnds = C.withMove(C.start({}), 50);
  check("touching both ends without the middle is not finished", C.result(justEnds) === null);
  check("withMove does not change the position given to it", C.start({}).move === 0);
}

/* --------------------------------- 3. core against the applet's own method */

{
  const Q = ref.Solve(10.0);
  check("Newton stops after two steps at x=10", Math.abs(Q - 0.9029088050314465) < 1e-12);
  check("core uses the same ratio", C.RATIO === Q);
  // Solve stops when the NEXT Newton step is < 0.1, without applying it, so Q
  // is only an approximation: F(Q,10) is ~0.41, not 0. (t=1 is the exact root
  // of t^8-10t+9 in (0,1]; the applet never reaches it.) Assert that honestly.
  check("Q is an early-stopped Newton value, not a root (F(Q,10)~=0.41)",
    Math.abs(ref.F(Q, 10) - 0.4126360610735933) < 1e-9);
  check("the pending Newton step at Q is below 0.1, which is why Solve stops",
    Math.abs(ref.F(Q, 10) / ref.Fp(Q, 10)) < 0.1);
  check("F' is not zero at Q", Math.abs(ref.Fp(Q, 10)) > 1);

  for (const [w, h] of sizes) {
    for (let move = 0; move <= C.MAX_MOVE; move++) {
      const got = C.picture({ move: move, width: w, height: h });
      const expected = ref.Picture(w, h, move);
      if (!same(got, expected) && w === 120 && move === 0) {
        console.error("GOT", JSON.stringify(norm(got), null, 1));
        console.error("REF", JSON.stringify(norm(expected), null, 1));
      }
      check(`Draw at ${w}x${h}, Move=${move}`, same(got, expected));
    }
  }
}

/* -------------------------------------------- 4. the page's claims, exhaustively */

{
  for (const [w, h] of sizes) {
    // All 51 slider positions for this canvas size, computed once.
    const pics = [];
    for (let move = 0; move <= C.MAX_MOVE; move++) {
      pics.push(C.picture({ move: move, width: w, height: h }));
    }
    const atGround = pics[0];
    const mid = pics[C.GROUND_MOVE];
    const last = pics[C.MAX_MOVE];

    // Page claim 1: "Objects on the ground touch their shadows." At Move=0 the
    // computed bases are identical; the drawn ovals overlap (or, at the
    // smallest size, just touch).
    let groundClaim = true;
    for (const b of atGround.balls) {
      if (b.base !== b.shadowBase) groundClaim = false;
      if (b.ball.y + b.ball.height < b.shadow.y - 0.5) groundClaim = false;
    }
    check(`ground objects' shadows coincide with them at ${w}x${h}`, groundClaim);

    // Page claim 2: "Objects in the air appear higher up as the distance
    // between them and their shadows grows." The true, quantitative form:
    //   - at Move=0 all four gaps are equal (nothing is "in the air" yet);
    //   - each ball's gap never shrinks as the slider moves, and is strictly
    //     bigger at Move=50 than at Move=0 for the three higher balls;
    //   - by Move=30 (and at Move=50) the gaps are strictly ordered by height;
    //   - spread = highest gap - lowest gap is never negative and never falls.
    // A stricter reading ("strictly further at every single Move") is FALSE:
    // ball and shadow bases are rounded to whole pixels separately, so
    // neighbouring gaps can tie or briefly invert at small Move values.
    let gapClaim = true;
    for (const b of atGround.balls) {
      if (b.separation !== atGround.balls[0].separation) gapClaim = false;
    }
    for (let move = 1; move <= C.MAX_MOVE; move++) {
      for (let i = 1; i < 4; i++) {
        if (!(pics[move].balls[i].separation >= pics[move - 1].balls[i].separation)) gapClaim = false;
      }
    }
    for (let i = 1; i < 4; i++) {
      if (!(last.balls[i].separation > atGround.balls[i].separation)) gapClaim = false;
      if (!(mid.balls[i].separation > mid.balls[i - 1].separation)) gapClaim = false;
      if (!(last.balls[i].separation > last.balls[i - 1].separation)) gapClaim = false;
    }
    let spread = -1;
    for (const p of pics) {
      const s = p.balls[3].separation - p.balls[0].separation;
      if (s < 0 || s < spread) gapClaim = false;
      spread = s;
    }
    check(`the gap grows with the slider and with height by Move=30 at ${w}x${h}`, gapClaim);

    // The four balls really are drawn at four different heights.
    let heightClaim = true;
    for (const p of pics) {
      for (let i = 1; i < 4; i++) {
        if (!(p.balls[i].ball.y < p.balls[i - 1].ball.y)) heightClaim = false;
      }
    }
    check(`higher balls are drawn higher at ${w}x${h}`, heightClaim);

    // At Move=30 the lift (1 - Move/30) vanishes, so every shadow has the same
    // base and they all line up on one horizontal line.
    let groundLine = true;
    for (const b of mid.balls) if (b.shadow.y !== mid.balls[0].shadow.y) groundLine = false;
    check(`all shadows share one ground line at Move=30 at ${w}x${h}`, groundLine);

    // Corrected quirk: past Move=30 the lift is negative, so the higher balls'
    // shadows keep SINKING (y grows) below that line and their gaps keep
    // growing, while the lowest ball's shadow has no i-term and stays put.
    // The old claim "drift above the ground line" had the direction backwards.
    let outsideQuirk = true;
    for (let i = 1; i < 4; i++) {
      if (!(last.balls[i].shadow.y > mid.balls[i].shadow.y)) outsideQuirk = false;
      if (!(last.balls[i].separation > mid.balls[i].separation)) outsideQuirk = false;
    }
    if (last.balls[0].shadow.y !== mid.balls[0].shadow.y) outsideQuirk = false;
    check(`past Move=30 higher shadows sink below the line at ${w}x${h}`, outsideQuirk);

    // Perspective on the RAW spans: rounded integer y's can tie at small canvas
    // sizes, but each row's near edge is strictly narrower than the one before.
    let perspective = true;
    let checkerboard = true;
    for (const p of pics) {
      for (let r = 1; r < p.rows.length; r++) {
        if (!(p.rows[r].nearSpan < p.rows[r - 1].nearSpan)) perspective = false;
      }
      if (!(p.ratio > 0 && p.ratio < 1)) perspective = false;
      for (const row of p.rows) {
        for (const t of row.tiles) {
          if (t.color !== ((t.row + t.col) % 2 === 1 ? "white" : "pink")) checkerboard = false;
          if (t.points.length !== 4) checkerboard = false;
        }
      }
    }
    check(`the floor rows shrink towards the vanishing point at ${w}x${h}`, perspective);
    check(`the floor checkerboard alternates at ${w}x${h}`, checkerboard);
  }

  // Assert the rounding quirk itself, so the correction is tested, not just
  // described: at small Move values neighbouring gaps can tie or invert.
  let roundingTie = false;
  for (const [w, h] of sizes) {
    for (let move = 1; move <= 5; move++) {
      const p = C.picture({ move: move, width: w, height: h });
      for (let i = 1; i < 4; i++) {
        if (p.balls[i].separation <= p.balls[i - 1].separation) roundingTie = true;
      }
    }
  }
  check("whole-pixel rounding ties or briefly inverts neighbouring gaps at small Move", roundingTie);

  // Exact arithmetic at the nominal 400x300 size, straight from the applet.
  const nominal = C.picture({ move: 30, width: 400, height: 300 });
  equal("at Move=30 all four shadow tops are y=206", nominal.balls.map((b) => b.shadow.y), [206, 206, 206, 206]);
  equal("ball tops rise by the applet's d/3 step", nominal.balls.map((b) => b.ball.y), [180, 167, 153, 140]);
}

done("shadow");
