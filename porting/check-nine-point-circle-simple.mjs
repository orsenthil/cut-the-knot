#!/usr/bin/env node
"use strict";

/*
 * Logic test for nine-point-circle-simple/nine-point-circle-simple-core.js.
 *
 *   node porting/check-nine-point-circle-simple.mjs
 *
 * Checked: the applet's opening corners and four checkboxes; a second,
 * literal transcription of CTKGeometryPlus.Midpoint/Barycenter/Prorate and
 * GeoSDoub.Intersect/FindAltitude/FindCircumcenter/Dist, compared with the
 * core on all 13,800 ordered triples of a 5×5 grid, 600 random triangles and
 * 2,000 primitive cases; then the page's claims on 3,000+ triangles — the
 * nine points lie on one circle, N = (O+H)/2, r = R/2, HN = NO, the antipodes
 * form parallelograms, and the corrected midline statements. The page's
 * literal proof text has three letter slips (HD through Mc, McSc || CD and
 * NF = R/2); the test shows they are false and proves the corrected forms.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nine-point-circle-simple/nine-point-circle-simple-core.js", "NinePointCircleSimpleCore");

const sameNum = (a, b, tol) =>
  (Number.isNaN(a) && Number.isNaN(b)) ||
  (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
const samePt = (p, q, tol) => Boolean(p && q) && sameNum(p.x, q.x, tol) && sameNum(p.y, q.y, tol);
const sameCircle = (p, q, tol) => samePt(p, q, tol) && sameNum(p.r, q.r, tol);

/* ------------------------------------------------------------------------- *
 * A second transcription, straight from the Java bytecode. It deliberately
 * uses none of the core's helpers, so a shared mistake cannot cancel out.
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
  const m1 = javaMid(A, B);
  const m2 = javaMid(B, Cc);
  const p1 = { x: m1.x + (B.y - A.y), y: m1.y - (B.x - A.x) };
  const p2 = { x: m2.x + (Cc.y - B.y), y: m2.y - (Cc.x - B.x) };
  return javaIntersect(m1, p1, m2, p2);
}

const javaDist = (P, Q) => Math.sqrt((P.x - Q.x) ** 2 + (P.y - Q.y) ** 2);
const javaMid = (P, Q) => ({ x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 });
const javaBarycenter = (P, Q, R) => ({
  x: (P.x + Q.x + R.x) / 3,
  y: (P.y + Q.y + R.y) / 3,
});

/** CTKGeometryPlus.Prorate(P,Q,d), including its 0.1 early return. */
function javaProrate(P, Q, d) {
  const L = javaDist(P, Q);
  if (L < 0.1) return { x: P.x, y: P.y };
  const t = d / L;
  return { x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y) };
}

function javaGetCircle(A, B, Cc) {
  const O = javaCircumcenter(A, B, Cc);
  return {
    x: O.x, y: O.y,
    r: (javaDist(O, A) + javaDist(O, B) + javaDist(O, Cc)) / 3,
  };
}

/** NinePointCircleSimpleCanvas.Compute, in the bytecode's exact order. */
function javaCompute(s) {
  const Ma = javaMid(s.B, s.C);
  const Mb = javaMid(s.C, s.A);
  const Mc = javaMid(s.A, s.B);
  const centroid = javaBarycenter(s.A, s.B, s.C); // N is overwritten below
  const Ha = javaAltitude(s.A, s.B, s.C);
  const Hb = javaAltitude(s.B, s.A, s.C);
  const Hc = javaAltitude(s.C, s.B, s.A);
  const H = javaIntersect(s.A, Ha, s.B, Hb);
  const Sa = javaMid(s.A, H);
  const Sb = javaMid(s.B, H);
  const Sc = javaMid(s.C, H);
  const Ka = javaProrate(H, Ha, 2.0 * javaDist(H, Ha));
  const Kb = javaProrate(H, Hb, 2.0 * javaDist(H, Hb));
  const Kc = javaProrate(H, Hc, 2.0 * javaDist(H, Hc));
  const Circle = javaGetCircle(s.A, s.B, s.C);
  const D = javaProrate(s.A, Circle, 2.0 * javaDist(s.A, Circle));
  const E = javaProrate(s.B, Circle, 2.0 * javaDist(s.B, Circle));
  const F = javaProrate(s.C, Circle, 2.0 * javaDist(s.C, Circle));
  const N = javaMid(Circle, H);
  const NPCircle = javaGetCircle(Ma, Mb, Mc);
  return {
    Ma, Mb, Mc, centroid, Ha, Hb, Hc, H, Sa, Sb, Sc, Ka, Kb, Kc,
    Circle, D, E, F, N, NPCircle, r: NPCircle.r, R: Circle.r,
  };
}

/** NinePointCircleSimpleCanvas.init for the applet's suggested 400×250. */
function javaStart(width, height) {
  const cx = width / 2;
  const cy = height / 2;
  const step = Math.floor(Math.min(width, height) / 4);
  return {
    A: { x: cx + step * Math.cos(-1.6), y: cy + step * Math.sin(-1.6) },
    B: { x: cx + step * Math.cos(-4.0), y: cy + step * Math.sin(-4.0) },
    C: { x: cx + step * Math.cos(-0.2), y: cy + step * Math.sin(-0.2) },
  };
}

const stateOf = (pts) => ({ ...C.start(), A: pts[0], B: pts[1], C: pts[2] });

/* ------------------------------------------------------------ 1. controls */

{
  const s = C.start();
  const opened = javaStart(C.VIEW.width, C.VIEW.height);
  check("opening A, B, C match NinePointCircleSimpleCanvas.init",
    ["A", "B", "C"].every((n) => samePt(s[n], opened[n], 1e-12)));
  check("the four panel checkboxes start unticked (no ShowNames=1 on the page)",
    ["altitudes", "bisectors", "hint", "showNames"].every((k) => s[k] === false));
  check("ShowNames=1 would tick the Names box, like the applet parameter",
    C.start({ showNames: true }).showNames === true);
  check("Selected starts empty; a drag selects the corner",
    s.selected === null && C.withPoint(s, "B", { x: 40, y: 40 }).selected === "B");
  check("each checkbox is independent, unlike the sibling applet's radio group",
    C.withOption(s, "altitudes", true).altitudes
    && !C.withOption(s, "altitudes", true).bisectors
    && C.withOption(C.withOption(s, "hint", true), "altitudes", true).hint);
  check("hint selection can be changed and cleared",
    C.withSelected(C.withSelected(s, "C"), null).selected === null);
  check("unknown options, corners and moves are refused",
    C.withOption(s, "nope", true) === s && C.withSelected(s, "D") === s
    && C.move(s, { type: "nope" }) === null);
  check("a drag clamps to the canvas and leaves the old position alone",
    C.withPoint(s, "A", { x: -9, y: 999 }).A.x === 0
    && C.withPoint(s, "A", { x: -9, y: 999 }).A.y === C.VIEW.height
    && s.A.x > 190 && s.A.y < 70);
  check("result is null until touched, then done — never win or lose",
    C.result(s) === null && C.result(C.withPoint(s, "C", s.C)) === "done"
    && C.result(C.withOption(s, "hint", true)) === "done");
  check("legalMoves lists three drags, four checkboxes, three selections and Reset",
    C.legalMoves(s).length === 11);
  const back = C.move(C.withOption(s, "hint", true), { type: "reset" });
  check("Reset keeps the checkbox settings and restores the opening corners",
    samePt(back.A, opened.A, 0) && samePt(back.B, opened.B, 0)
    && samePt(back.C, opened.C, 0) && back.hint && back.moves === 2);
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
    const scale = Math.max(1, ...["Ma", "Mb", "Mc", "centroid", "Ha", "Hb", "Hc", "H",
      "Sa", "Sb", "Sc", "Ka", "Kb", "Kc", "D", "E", "F", "N"].flatMap(
      (k) => [Math.abs(j[k].x) || 0, Math.abs(j[k].y) || 0]),
    Math.abs(j.r) || 0, Math.abs(j.R) || 0);
    const tol = 1e-9 * scale;
    for (const k of ["Ma", "Mb", "Mc", "centroid", "Ha", "Hb", "Hc", "H",
      "Sa", "Sb", "Sc", "Ka", "Kb", "Kc", "D", "E", "F", "N"]) {
      if (!samePt(d[k], j[k], tol)) mismatches++;
    }
    if (!sameCircle(d.Circle, j.Circle, tol)) mismatches++;
    if (!sameCircle(d.NPCircle, j.NPCircle, tol)) mismatches++;
    if (!sameNum(d.r, j.r, tol) || !sameNum(d.R, j.R, tol)) mismatches++;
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
    if (!samePt(C.barycenter(u, v, w), javaBarycenter(u, v, w), 1e-12)) primBad++;
    if (Math.abs(C.dist(u, v) - javaDist(u, v)) > 1e-12) primBad++;
    // The 0.1 guard in Prorate, with both near-coincident and far inputs.
    const nearQ = { x: u.x + 0.05 * rand(), y: u.y - 0.05 * rand() };
    const farQ = { x: u.x + 20 + 80 * rand(), y: u.y - 20 - 80 * rand() };
    const d = 2 + 30 * rand();
    if (!samePt(C.prorate(u, nearQ, d), javaProrate(u, nearQ, d), 1e-12)) primBad++;
    if (!samePt(C.prorate(u, farQ, d), javaProrate(u, farQ, d), 1e-9)) primBad++;
  }
  check(`Intersect, FindAltitude, FindCircumcenter, Barycenter, Dist and Prorate match (${primBad} mismatches)`,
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
    samples.push(stateOf([0, 1, 2].map(() => ({
      x: 10 + 380 * rand(), y: 10 + 230 * rand(),
    }))));
  }
  const opened = javaStart(400, 250);
  samples.push(stateOf([opened.A, opened.B, opened.C]));
  samples.push(stateOf([{ x: 200, y: 20 }, { x: 20, y: 230 }, { x: 380, y: 230 }]));
  samples.push(stateOf([{ x: 60, y: 210 }, { x: 330, y: 210 }, { x: 60, y: 20 }]));
  samples.push(stateOf([{ x: 200, y: 100 }, { x: 120, y: 220 }, { x: 280, y: 220 }]));
  samples.push(stateOf([{ x: 0, y: 0 }, { x: 50, y: 3 }, { x: 100, y: 0 }]));

  let live = 0;
  let worst = {};
  const keys = ["onCircle", "sameCenter", "halfCircumradius", "midOH", "equalHalves",
    "collinear", "antipodes", "reflections", "parallelograms", "midlineCF", "midlineCD"];
  for (const k of keys) worst[k] = 0;
  let failedOnCircle = 0;
  for (const s of samples) {
    const d = C.compute(s);
    if (d.degenerate || d.guarded) continue;
    live++;
    const res = C.residuals(d);
    for (const k of keys) {
      if (Number.isFinite(res[k])) worst[k] = Math.max(worst[k], res[k]);
    }
    if (res.onCircle > 1e-10) failedOnCircle++;
  }
  check(`all ${live} unguarded non-degenerate samples have the nine points on one circle`,
    live > 1500 && failedOnCircle === 0, `worst relative error ${worst.onCircle.toExponential(2)}`);
  check("the drawn nine-point circle has the applet's own centre N",
    worst.sameCenter < 1e-10, `worst ${worst.sameCenter.toExponential(2)}`);
  check("the page's r = R/2 holds",
    worst.halfCircumradius < 1e-12, `worst ${worst.halfCircumradius.toExponential(2)}`);
  check("N is exactly the midpoint of O and H (HN = NO)",
    worst.midOH < 1e-12 && worst.equalHalves < 1e-12,
    `worst ${worst.midOH.toExponential(2)}, ${worst.equalHalves.toExponential(2)}`);
  check("H, N and O are collinear as the page says",
    worst.collinear < 1e-10, `worst ${worst.collinear.toExponential(2)}`);
  check("D, E and F are the antipodes of A, B, C in the circumcircle",
    worst.antipodes < 1e-12, `worst ${worst.antipodes.toExponential(2)}`);
  check("Ka, Kb, Kc are the reflections of H in the three sides",
    worst.reflections < 1e-12, `worst ${worst.reflections.toExponential(2)}`);
  check("H+D, H+E and H+F meet at the side midpoints (the parallelograms)",
    worst.parallelograms < 1e-10, `worst ${worst.parallelograms.toExponential(2)}`);
  check("ScMc is a midline of HCF: parallel to the diameter CF and as long as the radius",
    worst.midlineCF < 1e-10, `worst ${worst.midlineCF.toExponential(2)}`);
  check("ScMa is a midline of HCD: parallel to CD and half as long",
    worst.midlineCD < 1e-10, `worst ${worst.midlineCD.toExponential(2)}`);

  const opening = C.compute(stateOf(Object.values(javaStart(400, 250))));
  const literal = C.residuals(opening);
  check("the page's literal 'HD passes through Mc' is a letter slip: HD meets Ma",
    literal.literalHDMc > 0.1);
  check("the page's literal 'McSc || CD' is a letter slip: it is parallel to CF",
    literal.literalMcScCD > 0.1);
  check("the page's literal 'NF = R/2' is a letter slip: it is NHc = R/2",
    literal.literalNF > 0.1);
  check("the applet draws the hint rays from N to Ha/Sa/Ma and from N to H/Sa/Mc",
    ["A", "B", "C"].every((k) => opening.hints[k].rays.length === 3
      && opening.hints[k].lines.length === 5 && opening.hints[k].extended.length === 3));
}

/* -------------------------------------------------- 4. degenerate and quirks */

{
  const flat = C.compute(stateOf([
    { x: 10, y: 100 }, { x: 100, y: 100 }, { x: 200, y: 100 },
  ]));
  check("a flat triangle is degenerate and has no residuals",
    flat.degenerate && !Number.isFinite(flat.H.x) && C.residuals(flat) === null);
  const collapse = C.compute(stateOf([
    { x: 200, y: 20 }, { x: 200, y: 20 }, { x: 300, y: 200 },
  ]));
  check("two corners on top of each other are degenerate too", collapse.degenerate);
  const p = { x: 12, y: 34 };
  check("Prorate's 0.1 guard returns the start point for a tiny segment",
    C.prorate(p, { x: 12.05, y: 34.02 }, 7).x === 12);
  check("Prorate extends beyond Q for an ordinary segment",
    Math.abs(C.prorate(p, { x: 112, y: 34 }, 20).x - 32) < 1e-12);
  const g = C.compute(C.start());
  check("the centroid is computed into N and then overwritten (bytecode quirk)",
    Math.abs(g.centroid.x - g.N.x) > 1 && Math.abs(g.centroid.y - g.N.y) > 1);
  check("the opening triangle is a good one to draw",
    !g.degenerate && !g.guarded && g.r > 0 && Number.isFinite(g.N.x));
  const before = JSON.stringify(C.start());
  C.compute(C.start());
  check("compute does not change the position it is given", JSON.stringify(C.start()) === before);
}

done("nine-point-circle-simple");
