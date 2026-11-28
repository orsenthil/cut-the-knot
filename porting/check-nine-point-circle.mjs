#!/usr/bin/env node
"use strict";

/*
 * Logic test for nine-point-circle/nine-point-circle-core.js.
 *
 *   node porting/check-nine-point-circle.mjs
 *
 * Checked: the applet's opening points, its four checkboxes (including the
 * Complement quirk in itemStateChanged) and its lack of a win or loss; then a
 * second, literal transcription of the applet's own methods —
 * GeoSDoub.Intersect, FindAltitude, FindCircumcenter, Dist and
 * NinePointCircleCanvas.Compute — compared with the core over every ordered
 * triple of a 5×5 grid (13,800 triangles), 600 random triangles and a set of
 * near-degenerate ones. The page's exact claim (nine points on one circle),
 * its rectangle proof (right angles, common centre, diameters) and the
 * half-circumradius identity are checked on every non-degenerate sample.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nine-point-circle/nine-point-circle-core.js", "NinePointCircleCore");

const sameNum = (a, b, tol) =>
  (Number.isNaN(a) && Number.isNaN(b)) ||
  (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
const samePt = (p, q, tol) => Boolean(p && q) && sameNum(p.x, q.x, tol) && sameNum(p.y, q.y, tol);
const near = (p, q, tol) => Boolean(p && q) && Number.isFinite(p.x) && Number.isFinite(q.x)
  && Math.hypot(p.x - q.x, p.y - q.y) <= tol;

/* ------------------------------------------------------------------------- *
 * A second transcription, straight from the Java bytecode. This deliberately
 * does not call any core helper, so a shared mistake cannot cancel out.
 * ------------------------------------------------------------------------- */

function javaIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y;
  const b1 = p2.x - p1.x;
  const c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y;
  const b2 = p4.x - p3.x;
  const c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

function javaAltitude(P, A, B) {
  const Q = { x: P.x + (B.y - A.y), y: P.y - (B.x - A.x) };
  return javaIntersect(P, Q, A, B);
}

function javaCircumcenter(A, B, Cc) {
  const S3 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const S4 = { x: (B.x + Cc.x) / 2, y: (B.y + Cc.y) / 2 };
  const S5 = { x: S3.x + (B.y - A.y), y: S3.y - (B.x - A.x) };
  const S6 = { x: S4.x + (Cc.y - B.y), y: S4.y - (Cc.x - B.x) };
  return javaIntersect(S3, S5, S4, S6);
}

const javaDist = (P, Q) => Math.sqrt((P.x - Q.x) ** 2 + (P.y - Q.y) ** 2);
const javaMid = (P, Q) => ({ x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 });

/** NinePointCircleCanvas.Compute, in the bytecode's order. */
function javaCompute(s) {
  const Ha = javaAltitude(s.A, s.B, s.C);
  const Hb = javaAltitude(s.B, s.C, s.A);
  const Hc = javaAltitude(s.C, s.A, s.B);
  const H = javaIntersect(s.A, Ha, s.B, Hb);
  const Ma = javaMid(s.B, s.C), Mb = javaMid(s.C, s.A), Mc = javaMid(s.A, s.B);
  const Hma = javaMid(H, s.A), Hmb = javaMid(H, s.B), Hmc = javaMid(H, s.C);
  const N = javaCircumcenter(Ma, Mb, Mc);
  const r = (javaDist(N, Ma) + javaDist(N, Mb) + javaDist(N, Mc)) / 3;
  return { Ha, Hb, Hc, H, Ma, Mb, Mc, Hma, Hmb, Hmc, N, r };
}

/** NinePointCircleCanvas.init for the applet's suggested 400×250 canvas. */
function javaStart(width, height) {
  const d = 20;
  return {
    A: { x: width / 2 - 40, y: d },
    B: { x: d, y: height - 2 * d },
    C: { x: width - 2 * d, y: height - 2 * d },
  };
}

const stateOf = (pts) => ({ ...C.start(), A: pts[0], B: pts[1], C: pts[2] });

/* --------------------------------------------------------- 1. the controls */

{
  const s = C.start();
  const expected = javaStart(C.VIEW.width, C.VIEW.height);
  check("opening A, B, C match NinePointCircleCanvas.init",
    ["A", "B", "C"].every((n, i) => samePt(s[n], expected[n], 1e-12)));
  check("init's unused height/2 is not used for A's y",
    s.A.y === 20 && s.A.y !== C.VIEW.height / 2 - 20);
  check("Ar starts ticked, Br, Cr and Names do not (no ShowNames parameter)",
    s.Ar === true && s.Br === false && s.Cr === false && s.showNames === false);
  check("the four checkboxes are the applet's Ar, Br, Cr, Names",
    JSON.stringify(C.OPTIONS) === JSON.stringify(["Ar", "Br", "Cr", "showNames"]));

  const a = C.selectRectangle(s, "Ar", true);
  const b = C.selectRectangle(s, "Br", true);
  const c = C.selectRectangle(s, "Cr", true);
  check("a radio press highlights just that rectangle",
    [a.Ar, a.Br, a.Cr, b.Ar, b.Br, b.Cr, c.Ar, c.Br, c.Cr]
      .join(",") === "true,false,false,false,true,false,false,false,true");
  const off = C.selectRectangle(s, "Ar", false);
  check("itemStateChanged's complement quirk is kept for a false press",
    !off.Ar && off.Br && off.Cr);
  const named = C.withOption(s, "showNames", true);
  check("Names is independent of the rectangle group",
    named.showNames && named.Ar && !named.Br && !named.Cr);
  check("unknown options and rectangles are refused",
    C.withOption(s, "nope", true) === s && C.selectRectangle(s, "nope", true) === s);

  const moved = C.withPoint(s, "B", { x: -9, y: 999 });
  check("a drag clamps to the canvas and leaves the old position alone",
    moved.B.x === 0 && moved.B.y === C.VIEW.height
      && s.B.x === 20 && s.B.y === 210 && moved.moves === 1);
  check("result is null until touched, then done — never win or lose",
    C.result(s) === null && C.result(moved) === "done"
      && C.result(C.selectRectangle(s, "Cr", true)) === "done");
  check("legalMoves lists the three drags, three rectangles, Names and Reset",
    C.legalMoves(s).length === 8);
  const back = C.move(moved, { type: "reset" });
  check("Reset restores the opening picture and keeps the options",
    samePt(back.A, expected.A, 0) && samePt(back.B, expected.B, 0)
      && samePt(back.C, expected.C, 0) && back.Ar && back.moves === 2);
  check("an unknown move is refused", C.move(s, { type: "nope" }) === null);
}

/* ------------------- 2. the core against a second transcription of the code */

{
  const rand = rng(20261128);
  const grid = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) grid.push({ x, y });
  let compared = 0;
  let mismatches = 0;
  const compare = (s) => {
    const d = C.compute(s);
    const j = javaCompute(s);
    const tol = 1e-9 * Math.max(1, Math.abs(j.r) || 0, Math.abs(j.N.x) || 0, Math.abs(j.N.y) || 0);
    for (const key of Object.keys(j)) {
      if (key === "r") {
        if (!sameNum(d.r, j.r, tol)) mismatches++;
      } else if (!samePt(d[key], j[key], tol)) mismatches++;
    }
    compared++;
  };
  for (let i = 0; i < grid.length; i++) {
    for (let k = 0; k < grid.length; k++) {
      if (k === i) continue;
      for (let m = 0; m < grid.length; m++) {
        if (m === i || m === k) continue;
        compare(stateOf([grid[i], grid[k], grid[m]]));
      }
    }
  }
  check(`all ${compared} ordered grid triangles match the bytecode's Compute (${mismatches} mismatches)`,
    compared === 13800 && mismatches === 0);
  for (let n = 0; n < 600; n++) {
    compare(stateOf([0, 1, 2].map(() => ({
      x: -20 + 440 * rand(), y: -20 + 290 * rand(),
    }))));
  }
  check(`600 random triangles match the bytecode's Compute (${mismatches} mismatches)`,
    mismatches === 0);

  // The primitives separately, including nearly-parallel lines where the
  // applet's |det| < 1 guard returns NaN.
  let primBad = 0;
  for (let n = 0; n < 2000; n++) {
    const p = () => ({ x: 100 * rand(), y: 100 * rand() });
    const [p1, p2, p3, p4] = [p(), p(), p(), p()];
    const a = C.intersect(p1, p2, p3, p4);
    const b = javaIntersect(p1, p2, p3, p4);
    if (!samePt(a, b, 1e-9 * Math.max(1, Math.abs(b.x), Math.abs(b.y)))) primBad++;
    const [u, v, w] = [p(), p(), p()];
    if (!samePt(C.findAltitude(u, v, w), javaAltitude(u, v, w), 1e-9)) primBad++;
    if (!samePt(C.findCircumcenter(u, v, w), javaCircumcenter(u, v, w), 1e-8)) primBad++;
    if (Math.abs(C.dist(p1, p2) - javaDist(p1, p2)) > 1e-12) primBad++;
  }
  check(`Intersect, FindAltitude, FindCircumcenter and Dist match (${primBad} mismatches)`,
    primBad === 0);
  const parallel = C.intersect({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 1 }, { x: 10, y: 11 });
  check("parallel lines give NaN, as GeoSDoub.Intersect does",
    Number.isNaN(parallel.x) && Number.isNaN(parallel.y));
}

/* --------------------------------------- 3. the page's claims, exhaustively */

{
  const rand = rng(777);
  const samples = [];
  const grid = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) grid.push({ x, y });
  for (let i = 0; i < grid.length; i++) {
    for (let k = i + 1; k < grid.length; k++) {
      for (let m = k + 1; m < grid.length; m++) {
        samples.push(stateOf([grid[i], grid[k], grid[m]]));
      }
    }
  }
  for (let n = 0; n < 1000; n++) {
    const A = { x: 10 + 380 * rand(), y: 10 + 230 * rand() };
    const B = { x: 10 + 380 * rand(), y: 10 + 230 * rand() };
    const Cc = { x: 10 + 380 * rand(), y: 10 + 230 * rand() };
    samples.push(stateOf([A, B, Cc]));
  }
  // Well-spread triangles: equilateral, right and very flat ones included.
  samples.push(stateOf([{ x: 200, y: 20 }, { x: 20, y: 230 }, { x: 380, y: 230 }]));
  samples.push(stateOf([{ x: 60, y: 210 }, { x: 330, y: 210 }, { x: 60, y: 20 }]));
  samples.push(stateOf([{ x: 200, y: 100 }, { x: 120, y: 220 }, { x: 280, y: 220 }]));
  samples.push(stateOf([{ x: 0, y: 0 }, { x: 50, y: 3 }, { x: 100, y: 0 }]));

  let live = 0;
  let worst = {
    onCircle: 0, rectRight: 0, rectCenter: 0, commonCenter: 0,
    rightAtFeet: 0, diameter: 0, halfCircumradius: 0, midOH: 0,
  };
  let failedOnCircle = 0;
  for (const s of samples) {
    const d = C.compute(s);
    if (d.degenerate) continue;
    live++;
    const res = C.residuals(d);
    for (const key of Object.keys(worst)) {
      if (Number.isFinite(res[key])) worst[key] = Math.max(worst[key], res[key]);
    }
    if (res.onCircle > 1e-10) failedOnCircle++;
  }
  check(`all ${live} non-degenerate samples have the nine points on one circle`,
    live > 1500 && failedOnCircle === 0, `worst relative error ${worst.onCircle.toExponential(2)}`);
  check("each highlighted quadrilateral is a rectangle (adjacent sides at right angles)",
    worst.rectRight < 1e-9, `worst ${worst.rectRight.toExponential(2)}`);
  check("each rectangle's diagonals meet at its centre",
    worst.rectCenter < 1e-9, `worst ${worst.rectCenter.toExponential(2)}`);
  check("the three rectangles share one centre N",
    worst.commonCenter < 1e-9, `worst ${worst.commonCenter.toExponential(2)}`);
  check("the angle at each altitude foot is right",
    worst.rightAtFeet < 1e-9, `worst ${worst.rightAtFeet.toExponential(2)}`);
  check("Hma-Ma, Hmb-Mb and Hmc-Mc are diameters through N",
    worst.diameter < 1e-9, `worst ${worst.diameter.toExponential(2)}`);
  check("the circle's radius is half the circumradius of ABC",
    worst.halfCircumradius < 1e-12, `worst ${worst.halfCircumradius.toExponential(2)}`);
  check("N is the midpoint of the orthocentre and the circumcentre",
    worst.midOH < 1e-9, `worst ${worst.midOH.toExponential(2)}`);

  // The drawing lists are the applet's own DrawAltitudes and DrawThin* orders.
  const d = C.compute(samples[0]);
  check("DrawAltitudes' twelve segments are present", d.altitudes.length === 12);
  check("each rectangle has four sides and both diagonals",
    C.RECTANGLES.every((k) => d.rectangles[k].sides.length === 4 && d.rectangles[k].diagonals.length === 2));
  check("the eleven dots are the nine points plus H and N", Object.keys(d.dots).length === 11);
}

/* --------------------------------------------------- 4. degenerate pictures */

{
  const flat = C.compute(stateOf([
    { x: 10, y: 100 }, { x: 100, y: 100 }, { x: 200, y: 100 },
  ]));
  check("a flat triangle is marked degenerate and has no circle to draw",
    flat.degenerate && !Number.isFinite(flat.H.x) && C.residuals(flat) === null);
  const collapse = C.compute(stateOf([
    { x: 200, y: 20 }, { x: 200, y: 20 }, { x: 300, y: 200 },
  ]));
  check("two corners on top of each other are degenerate too", collapse.degenerate);
  const good = C.compute(C.start());
  check("the opening triangle is a good one to draw",
    !good.degenerate && good.r > 0 && Number.isFinite(good.N.x));
  const immutable = C.start();
  const before = JSON.stringify(immutable);
  C.compute(immutable);
  check("compute does not change the position it is given", JSON.stringify(immutable) === before);
}

done("nine-point-circle");
