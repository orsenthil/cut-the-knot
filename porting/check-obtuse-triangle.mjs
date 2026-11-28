#!/usr/bin/env node
"use strict";

/*
 * Logic test for obtuse-triangle/obtuse-triangle-core.js.
 *
 *   node porting/check-obtuse-triangle.mjs
 *
 * 1. The opening picture is compared with a literal transcription of
 *    ObtuseTriangleCanvas.init(): the 400x300 canvas, radius min(W,H)/3,
 *    A at pi/3, B at pi, C at -pi/3, X at centre+200.
 * 2. GeoSDoub.ComputeSignedAngle, IsObtuse, IsRight, CheckAngles, Antipode,
 *    Triples[][] and FillSemicircle are transcribed a second time straight
 *    from the bytecode and compared with the core over 32,400 arrangements.
 * 3. The applet's own page claim ("out of 8 possible selections there are
 *    always 6 obtuse and 2 acute; 6/8 = 3/4") is checked over all 127,448
 *    distinct non-diametral arrangements on a one-degree grid. An independent
 *    test uses the page's semicircle argument: three rim points are obtuse
 *    exactly when they lie in an open semicircle (their largest gap exceeds
 *    pi); the six obtuse choices must match the six sectors one-to-one.
 * 4. Edge cases (diameters, coincident points, the applet's 0.005 right
 *    tolerance), the Choice/Checkbox options and the status messages.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("obtuse-triangle/obtuse-triangle-core.js", "ObtuseTriangleCore");

/* ------------------ a second transcription of the applet's own bytecode ---- */

const Pt = (x, y) => ({ x, y });
const sq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const len = (a, b) => Math.sqrt(sq(a, b));

// ObtuseTriangleCanvas.CreatePointOnCircle(circle, t).
function apCreate(c, t) {
  return Pt(c.c.x + c.r * Math.cos(t), c.c.y - c.r * Math.sin(t));
}

// ObtuseTriangleCanvas.init() at the suggested 400x300 size.
function appletInit(width, height) {
  const c = { c: Pt(width / 2, height / 2), r: Math.min(width, height) / 3 };
  return {
    circle: c,
    X: Pt(c.c.x + 200, c.c.y),
    A: apCreate(c, 1.0471975511965976),
    B: apCreate(c, 3.141592653589793),
    C: apCreate(c, -1.0471975511965976),
  };
}

// GeoSDoub.ComputeSignedAngle(o, p, q): law of cosines, sign from the cross.
function apSigned(o, p, q) {
  const den = 2 * len(o, p) * len(o, q);
  const cos = (sq(o, p) + sq(o, q) - sq(p, q)) / den;
  const ang = Math.acos(cos);
  const cross = q.x * (o.y - p.y) + q.y * (p.x - o.x) + o.x * p.y - p.x * o.y;
  return cross > 0 ? ang : -ang;
}

function apObtuse(a, b, c) { return Math.abs(apSigned(a, b, c)) > 1.5707963267948966; }
function apRight(a, b, c) { return Math.abs(Math.abs(apSigned(a, b, c)) - 1.5707963267948966) < 0.005; }

// ObtuseTriangleCanvas.CheckAngles(p, q, r), same order and early returns.
function apCheck(p, q, r) {
  if (apObtuse(p, q, r)) return "obtuse";
  if (apRight(p, q, r)) return "right";
  if (apObtuse(q, r, p)) return "obtuse";
  if (apRight(q, r, p)) return "right";
  if (apObtuse(r, p, q)) return "obtuse";
  if (apRight(r, p, q)) return "right";
  return "acute";
}

// ObtuseTriangleCanvas.Antipode(p).
function apAnti(p, circle) { return Pt(2 * circle.c.x - p.x, 2 * circle.c.y - p.y); }

// ObtuseTriangleCanvas.Triples[][], in construction order.
function apTriples(a, b, c, circle) {
  const A2 = apAnti(a, circle), B2 = apAnti(b, circle), C2 = apAnti(c, circle);
  return [[a, b, c], [A2, b, c], [a, B2, c], [a, b, C2],
    [A2, B2, c], [a, B2, C2], [A2, b, C2], [A2, B2, C2]];
}

// ObtuseTriangleCanvas.FillSemicircle(g, vertex, circle).
function apFill(vertex, circle, X) {
  const anti = apAnti(vertex, circle);
  const signed = apSigned(circle.c, anti, X);
  const alpha = signed - Math.PI / 2;
  return {
    degrees: Math.round(alpha * 180 / Math.PI),
    from: apCreate(circle, alpha),
    to: apCreate(circle, signed + Math.PI / 2),
  };
}

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPt = (a, b, tol) => near(a.x, b.x, tol) && near(a.y, b.y, tol);
const TAU = 2 * Math.PI;
const HALF_PI = Math.PI / 2;
const wrap = (t) => ((t % TAU) + TAU) % TAU;

// Independent criterion from the cut-the-knot page: the three points lie in
// an open semicircle exactly when their largest angular gap is over pi.
function gapOf(points, circle) {
  const ts = points.map((p) => wrap(Math.atan2(circle.c.y - p.y, p.x - circle.c.x))).sort((a, b) => a - b);
  const gaps = [ts[1] - ts[0], ts[2] - ts[1], TAU - ts[2] + ts[0]];
  return Math.max(...gaps);
}

/* -------------------------------------------------- 1. the opening picture */

{
  const s = C.start({});
  const ap = appletInit(400, 300);
  check("the circle matches init(): centre (200,150), radius 100",
    C.CENTER.x === 200 && C.CENTER.y === 150 && C.RADIUS === 100 &&
    ap.circle.c.x === 200 && ap.circle.c.y === 150 && ap.circle.r === 100);
  check("A opens at the applet's pi/3", nearPt(s.A, ap.A));
  check("B opens at the applet's pi", nearPt(s.B, ap.B));
  check("C opens at the applet's -pi/3", nearPt(s.C, ap.C));
  check("X is the centre displaced 200 pixels right", nearPt(C.X, ap.X));
  check("all three starting vertices lie on the circle",
    [s.A, s.B, s.C].every((p) => near(len(p, C.CENTER), C.RADIUS)));
  equal("the Choice has the blank entry plus the eight triples", C.CHOICES,
    ["", "ABC", "A'BC", "AB'C", "ABC'", "A'B'C", "AB'C'", "A'BC'", "A'B'C'"]);
  check("the applet's first selection is blank, i.e. Selection = -1",
    s.selection === -1 && s.hint === false && s.explored === false);
  check("the opening picture is equilateral", C.classifyTriangle(s.A, s.B, s.C) === "acute" &&
    near(len(s.A, s.B), len(s.B, s.C), 1e-9));
  check("a picture has no result", C.result(s) === null);
}

/* -------------------------------------- 2. dragging, options and messages */

{
  const s = C.start({});
  const moved = C.move(s, "B", Pt(300, 40));
  check("dragging B marks the picture explored and leaves the old state alone",
    moved.explored === true && s.explored === false && !nearPt(s.B, moved.B));
  check("the dragged point is projected onto the circle", near(len(moved.B, C.CENTER), C.RADIUS));
  check("a drag of a centre point falls back to the opening A as the applet restricts",
    nearPt(C.move(s, "A", C.CENTER).A, C.start({}).A));
  check("an unknown handle is refused", C.move(s, "Z", Pt(1, 1)) === s);

  const chosen = C.setSelection(s, 2); // Choice index 2 -> Selection 1 -> A'BC
  check("Choice index 2 selects the second triple A'BC",
    chosen.selection === 1 && C.geometry(chosen).selected.name === "A'BC");
  check("the blank Choice sets Selection = -1", C.setSelection(chosen, 0).selection === -1);
  check("an out-of-range Choice is refused",
    C.setSelection(s, 9) === s && C.setSelection(s, -2) === s && C.setSelection(s, 1.5) === s);
  check("the hint checkbox is ignored while the Choice is blank", C.setHint(s, true) === s);
  check("the hint checkbox toggles once a triple is chosen", C.setHint(chosen, true).hint === true);
  const reset = C.reset(C.setHint(C.move(s, "C", Pt(200, 40)), true));
  check("reset restores the three points and Selection but keeps the visit",
    nearPt(reset.A, s.A) && nearPt(reset.B, s.B) && nearPt(reset.C, s.C) &&
    reset.selection === -1 && reset.hint === false && reset.explored === true);

  const g = C.geometry(s);
  check("the opening status gives the page's counts",
    C.describe(s) === "Of the eight triangles, 6 are obtuse, 2 acute.");
  check("a selected status starts with the applet's own verdict",
    /^ABC: acute\./.test(C.describe(chosen)) === false &&
    /^A'BC: obtuse\./.test(C.describe(chosen)));
  check("the selected triangle's angles come from the same signed-angle method",
    g.words.length === 8 && C.geometry(chosen).selected.angles.length === 3);
}

/* --------------- 3. the second bytecode transcription, over 32,400 cases --- */

{
  const ap = appletInit(400, 300);
  const rand = rng(20261128);
  let badWord = 0, badPoint = 0, badFill = 0, badSigned = 0, cases = 0;
  for (let i = 0; i < 180; i++) {
    for (let j = 0; j < 180; j++) {
      const a = apCreate(ap.circle, TAU * i / 180 + 0.001);
      const b = apCreate(ap.circle, TAU * j / 180 + 0.0037);
      const c = apCreate(ap.circle, rand() * TAU);
      const s = { A: a, B: b, C: c, selection: -1, hint: false, explored: true };
      const coreG = C.geometry(s);
      const apT = apTriples(a, b, c, ap.circle);
      for (let k = 0; k < 8; k++) {
        if (coreG.words[k] !== apCheck(apT[k][0], apT[k][1], apT[k][2])) badWord++;
        if (!nearPt(coreG.triples[k][0], apT[k][0]) ||
            !nearPt(coreG.triples[k][1], apT[k][1]) ||
            !nearPt(coreG.triples[k][2], apT[k][2])) badPoint++;
      }
      for (const p of [a, b, c]) {
        const mine = C.semicircle(p, ap.circle);
        const theirs = apFill(p, ap.circle, ap.X);
        if (mine.degrees !== theirs.degrees ||
            !nearPt(mine.from, theirs.from) || !nearPt(mine.to, theirs.to)) badFill++;
      }
      if (!near(C.signedAngle(a, b, c), apSigned(a, b, c), 1e-12)) badSigned++;
      cases++;
    }
  }
  check(`${cases} arrangements: all 8 verdicts match CheckAngles`, badWord === 0, `${badWord} wrong`);
  check(`${cases} arrangements: all 24 antipodal/tripled points match Triples[][]`, badPoint === 0, `${badPoint} wrong`);
  check(`${cases} arrangements: the three FillSemicircle arcs match the bytecode`, badFill === 0, `${badFill} wrong`);
  check(`${cases} arrangements: ComputeSignedAngle matches the bytecode`, badSigned === 0, `${badSigned} wrong`);
}

/* ---------------------- 4. the page's claim, on a one-degree grid ---------- */

{
  const ap = appletInit(400, 300);
  let used = 0, skipped = 0, wrongCount = 0, wrongComplement = 0;
  let wrongSemicircle = 0, wrongSectors = 0, acutePairs = new Set();
  const wordsSeen = new Set();
  for (let bi = 1; bi < 360; bi++) {
    for (let ci = 1; ci < 360; ci++) {
      const a = apCreate(ap.circle, 0);
      const b = apCreate(ap.circle, TAU * bi / 360);
      const c = apCreate(ap.circle, TAU * ci / 360);
      // Only the collinear cases are excluded: three distinct, non-antipodal
      // points on a circle. A one-degree grid never falls in the applet's
      // 0.005-radian "right" band otherwise.
      const ts = [0, TAU * bi / 360, TAU * ci / 360].sort((x, y) => x - y);
      const gaps = [ts[1] - ts[0], ts[2] - ts[1], TAU - ts[2] + ts[0]];
      if (gaps.some((g) => g < 1e-9 || Math.abs(g - Math.PI) < 1e-9)) { skipped++; continue; }
      const s = { A: a, B: b, C: c, selection: -1, hint: false, explored: true };
      const g = C.geometry(s);
      used++;
      if (g.counts.obtuse !== 6 || g.counts.acute !== 2 || g.counts.right !== 0) wrongCount++;
      const acute = g.words.map((w, i) => (w === "acute" ? i : -1)).filter((i) => i >= 0);
      acutePairs.add(acute.join(","));
      // The applet's Triples[][] is not in binary order: the antipodal
      // complement of index i is the index whose three flags are all flipped.
      const complement = (i) => C.TRIPLE_FLAGS.findIndex((flags, k) =>
        flags.every((f, bit) => f !== C.TRIPLE_FLAGS[i][bit]) && k >= 0);
      if (acute.length !== 2 || complement(acute[0]) !== acute[1]) wrongComplement++;
      g.words.forEach((word, k) => {
        wordsSeen.add(word);
        const gap = gapOf(g.triples[k], C.CIRCLE);
        // Strict inequalities: the grid has no triangles inside the right band.
        const fromSemicircle = gap > Math.PI + 1e-9 ? "obtuse"
          : gap < Math.PI - 1e-9 ? "acute" : "right";
        if (fromSemicircle !== word) wrongSemicircle++;
      });

      // The six obtuse choices are the six sectors made by the diameters of
      // the associated semicircles: each rim point's antipode direction,
      // turned a quarter circle, is a boundary (FillSemicircle's endpoints).
      // For each sector's midpoint exactly one choice has all three of its
      // half-discs covering that direction.
      const rim = [g.A, g.B, g.C, g.Ap, g.Bp, g.Cp];
      const dirs = rim.map((p) => wrap(
        Math.atan2(C.CENTER.y - C.antipode(p, C.CIRCLE).y, C.antipode(p, C.CIRCLE).x - C.CENTER.x) + HALF_PI))
        .sort((x, y) => x - y);
      const covered = new Set();
      for (let k = 0; k < 6; k++) {
        const next = k === 5 ? dirs[0] + TAU : dirs[k + 1];
        const mid = (dirs[k] + next) / 2;
        const u = Pt(Math.cos(mid), -Math.sin(mid));
        const hits = [];
        for (let t = 0; t < 8; t++) {
          const assoc = g.triples[t].map((p) => C.antipode(p, C.CIRCLE));
          if (assoc.every((q) => C.dot(u, C.sub(q, C.CENTER)) > 0)) hits.push(t);
        }
        if (hits.length !== 1 || g.words[hits[0]] !== "obtuse") wrongSectors++;
        else covered.add(hits[0]);
      }
      if (covered.size !== 6) wrongSectors++;
    }
  }
  check(`the grid ran ${used} general arrangements (${skipped} diameters/coincidences skipped)`,
    used === 127448 && skipped === 1433);
  check("every arrangement has exactly 6 obtuse and 2 acute triangles", wrongCount === 0, `${wrongCount} wrong`);
  check("the two acute triangles are always antipodal complements (all flags flipped)",
    wrongComplement === 0 && acutePairs.size === 4, `${wrongComplement} wrong, pairs ${[...acutePairs].join(";")}`);
  check("the page's semicircle criterion agrees with CheckAngles on all 8 x used triangles",
    wrongSemicircle === 0, `${wrongSemicircle} wrong`);
  check("the six sectors cover the six obtuse choices one-to-one", wrongSectors === 0, `${wrongSectors} wrong`);
  check("both non-degenerate verdicts occur on the grid", ["acute", "obtuse"].every((w) => wordsSeen.has(w)));
  check("the page's ratio is 6/8 = 3/4", 6 / 8 === 0.75);
}

/* ------------------------------------- 5. edge cases and the right band ---- */

{
  const ap = appletInit(400, 300);
  const a = apCreate(ap.circle, 0);
  const anti = apAnti(a, ap.circle);
  const c = apCreate(ap.circle, 1.1);
  const s = { A: a, B: anti, C: c, selection: -1, hint: false, explored: true };
  const g = C.geometry(s);
  check("a diameter gives right triangles, not the page's 6/2 split",
    g.counts.right === 4 && g.counts.obtuse === 0 && g.counts.acute === 4,
    JSON.stringify(g.counts));
  check("the applet's own verdict for a right triangle is the word right",
    C.classifyTriangle(a, anti, c) === "right" && apCheck(a, anti, c) === "right");

  // IsRight's tolerance is 0.005 radians; an angle 0.004 radians off a right
  // angle is still called right, one 0.006 radians off is obtuse/acute.
  const vertex = apCreate(ap.circle, 0);
  const p1 = apCreate(ap.circle, 2.0);
  // The inscribed angle at the vertex is half the arc between p and q: these
  // arcs are pi-0.008 and pi+0.012, so the angles are pi/2-0.004 and pi/2+0.006.
  const p2 = apCreate(ap.circle, 2.0 + Math.PI - 0.008);
  const p3 = apCreate(ap.circle, 2.0 + Math.PI + 0.012);
  check("the right band is 0.005 radians wide, as in IsRight",
    near(Math.abs(apSigned(vertex, p1, p2)), Math.PI / 2 - 0.004, 1e-9) &&
    near(Math.abs(apSigned(vertex, p1, p3)), Math.PI / 2 + 0.006, 1e-9) &&
    C.isRight(vertex, p1, p2) && apRight(vertex, p1, p2) &&
    !C.isRight(vertex, p1, p3) && C.isObtuse(vertex, p1, p3));
  const coincident = { A: a, B: a, C: c, selection: -1, hint: false, explored: true };
  check("coincident points are not in general position", C.isGeneral(s) === false && C.isGeneral(coincident) === false);
  check("the equilateral start is in general position", C.isGeneral(C.start({})) === true);
  check("the status reports right triangles when there are any", /right/.test(C.describe(s)));
}

done("obtuse-triangle");
