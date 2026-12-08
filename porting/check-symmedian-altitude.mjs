#!/usr/bin/env node
"use strict";

/*
 * Logic test for symmedian-altitude/symmedian-altitude-core.js.
 *
 *   node porting/check-symmedian-altitude.mjs
 *
 * Checks the opening figure against Reset(), then walks a large grid of right
 * triangles (and two thousand deterministic pseudo-random ones). For each it
 * compares the core's M, H, Ap, Mp and Bp with a SECOND, literal transcription
 * of the applet's own Midpoint(), GeoSDoub.NearestPoint() and GetOrthogonal(),
 * and checks every claim on the page with independent formulas: the median is
 * half the hypotenuse, triangle AMC is isosceles, the altitude foot divides AB
 * as AC^2 : BC^2 (so CH is the symmedian), the isogonal angles match, the acute
 * angles are complementary, and CH is perpendicular to AB. The page's line
 * "angle HBC + angle CBH = 90" is a typo: those are the same angle at B; the
 * test shows it fails except in the isosceles case and checks the corrected
 * "angle BCH + angle CBH = 90" instead. Dragging, clamping, the four checkboxes
 * and the collapsed triangle are checked too.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("symmedian-altitude/symmedian-altitude-core.js", "SymmedianAltitudeCore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-6) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const P = (x, y) => ({ x, y });
const state = (C, dx, dy) => ({
  C: P(C.x, C.y), A: P(C.x + dx, C.y), B: P(C.x, C.y + dy),
  showNames: true, showPremise: false, showStatement: false, showHint: false,
});

/* ------------------------------------------- the applet's methods, again */

// Transcribed from javap -c of GeoSDoub / SymmedianAltitudeCanvas, independently
// of the core's helpers (no shared code, not even a shared distance function).
function javaSqDist(p, q) {
  const dx = p.x - q.x, dy = p.y - q.y;
  return dx * dx + dy * dy;
}
function javaDist(p, q) {
  return Math.sqrt(javaSqDist(p, q));
}
function javaMidpoint(p, q) {
  return P((p.x + q.x) / 2.0, (p.y + q.y) / 2.0);
}
// GeoSDoub.NearestPoint(P, A, B): if SqDist(A,P) < 0.1 return A; otherwise
// project P onto the line AB with t = ((P-A).(B-A)) / |B-A|^2.
function javaNearestPoint(p, a, b) {
  if (javaSqDist(a, p) < 0.1) return P(a.x, a.y);
  const dx = b.x - a.x, dy = b.y - a.y;
  const dot = (p.x - a.x) * dx + (p.y - a.y) * dy;
  const t = dot / (dx * dx + dy * dy);
  return P(a.x + dx * t, a.y + dy * t);
}
// GetOrthogonal(): 30 / Dist(C,H) multiplied by (H - C).
function javaOrthogonal(c, h) {
  const k = 30.0 / javaDist(c, h);
  return P((h.x - c.x) * k, (h.y - c.y) * k);
}
const javaTranslate = (p, v) => P(p.x + v.x, p.y + v.y);

/* --------------------------- independent angle and foot, for the page's claims */

function angleAt(v, p, q) {
  const ux = p.x - v.x, uy = p.y - v.y;
  const wx = q.x - v.x, wy = q.y - v.y;
  const nu = Math.hypot(ux, uy), nw = Math.hypot(wx, wy);
  if (nu === 0 || nw === 0) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (ux * wx + uy * wy) / (nu * nw)))) * 180) / Math.PI;
}
// The symmedian from C cuts AB in the ratio AC^2 : BC^2.
function symmedianFoot(A, B, C) {
  const ac2 = (A.x - C.x) ** 2 + (A.y - C.y) ** 2;
  const bc2 = (B.x - C.x) ** 2 + (B.y - C.y) ** 2;
  const t = ac2 / (ac2 + bc2);
  return P(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t);
}

/* ------------------------------------------------- 1. the opening figure */

{
  const s = K.start();
  equal("Reset(): C at (100, 240)", s.C, P(100, 240));
  equal("Reset(): A at (300, 240)", s.A, P(300, 240));
  equal("Reset(): B at (100, 100)", s.B, P(100, 100));
  check("default checkboxes: names on, the three overlays off",
    s.showNames === true && s.showPremise === false && s.showStatement === false && s.showHint === false);
  const f = K.compute(s);
  equal("opening midpoint M = (200, 170)", f.M, P(200, 170));
  check("opening altitude foot is distinct from M", K.dist(f.H, f.M) > 10);
  check("the applet's 30-pixel shift has length 30", near(K.dist(P(0, 0), f.v), 30, 1e-9));
  check("the four initial points are all on the 400 by 300 canvas",
    [s.A, s.B, s.C, f.H].every((p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300));
  check("the status describes the opening figure in words",
    /mirror images/.test(K.describe(s, f)) && /right angle/.test(K.describe(s, f)));
}

/* ------------------------- 2. a systematic grid plus random right triangles */

const failures = Object.create(null);
const first = Object.create(null);
function flag(key, ok, i, info) {
  if (!ok && !failures[key]) { failures[key] = 1; first[key] = `case ${i}: ${info || ""}`; }
  else if (!ok) failures[key]++;
}

const cases = [];
for (const cx of [80, 120, 160, 200, 240, 280, 320]) {
  for (const cy of [60, 100, 140, 180, 220, 260]) {
    for (const dx of [-180, -120, -100, -60, 60, 100, 120, 180]) {
      for (const dy of [-140, -100, -90, -50, 50, 90, 100, 140]) {
        const s = state(P(cx, cy), dx, dy);
        if ([s.A, s.B].some((p) => p.x < 0 || p.x > 400 || p.y < 0 || p.y > 300)) continue;
        cases.push(s);
      }
    }
  }
}
const rand = rng(20261207);
for (let i = 0; i < 3000; i++) {
  const s = state(P(40 + rand() * 320, 30 + rand() * 240),
    (rand() < 0.5 ? -1 : 1) * (15 + rand() * 185),
    (rand() < 0.5 ? -1 : 1) * (15 + rand() * 125));
  if ([s.A, s.B].some((p) => p.x < 0 || p.x > 400 || p.y < 0 || p.y > 300)) continue;
  cases.push(s);
}
check("a large systematic grid plus random right triangles", cases.length > 1000, String(cases.length));

let printedTypoFails = 0, printedTypoHolds = 0, nonIsoHolds = 0, isosceles = 0;
for (let i = 0; i < cases.length; i++) {
  const s = cases[i];
  const { A, B, C } = s;
  const f = K.compute(s);
  const ac = Math.hypot(A.x - C.x, A.y - C.y);
  const bc = Math.hypot(B.x - C.x, B.y - C.y);
  const ab = Math.hypot(A.x - B.x, A.y - B.y);

  // 1. The same answers as the applet's own methods, transcribed twice.
  const jM = javaMidpoint(A, B), jH = javaNearestPoint(C, A, B);
  const jV = javaOrthogonal(C, jH);
  flag("M agrees with the applet's Midpoint", pnear(f.M, jM), i, JSON.stringify([f.M, jM]));
  flag("H agrees with GeoSDoub.NearestPoint", pnear(f.H, jH), i, JSON.stringify([f.H, jH]));
  flag("the shift agrees with GetOrthogonal", pnear(f.v, jV), i, JSON.stringify([f.v, jV]));
  flag("Ap, Mp, Bp agree with Translate", pnear(f.Ap, javaTranslate(A, jV)) &&
    pnear(f.Mp, javaTranslate(jM, jV)) && pnear(f.Bp, javaTranslate(B, jV)), i, "");
  flag("the computed figure is valid for a proper right triangle", f.valid, i, "");

  // 2. Every claim on the applet's page, by an independent calculation.
  const med = Math.hypot(f.M.x - C.x, f.M.y - C.y);
  flag("median through the right angle equals half the hypotenuse",
    near(med, ab / 2, 1e-9), i, `${med} vs ${ab / 2}`);
  flag("CM = AM = BM (triangle AMC is isosceles)",
    near(med, Math.hypot(A.x - f.M.x, A.y - f.M.y), 1e-9) &&
    near(med, Math.hypot(B.x - f.M.x, B.y - f.M.y), 1e-9), i, "");
  const mca = angleAt(C, f.M, A);
  // MAC is the angle at A between AM (the line AB) and AC.
  const mac = angleAt(A, f.M, C);
  flag("base angles MCA and MAC are equal", near(mca, mac, 1e-8), i, `${mca}/${mac}`);
  const acm = angleAt(C, A, f.M), bch = angleAt(C, B, f.H);
  flag("symmedian is the isogonal of the median: angle ACM = angle BCH",
    near(acm, bch, 1e-8), i, `${acm}/${bch}`);
  const cab = angleAt(A, C, B), abc = angleAt(B, A, C);
  flag("angle CAB = angle BCH", near(cab, bch, 1e-8), i, `${cab}/${bch}`);
  flag("angle CAB + angle ABC = 90 degrees", near(cab + abc, 90, 1e-8), i, `${cab}+${abc}`);
  const hbc = angleAt(B, f.H, C);
  flag("angle ABC = angle HBC (H lies on AB)", near(abc, hbc, 1e-7), i, `${abc}/${hbc}`);
  flag("altitude foot is the symmedian foot: AH/HB = AC^2/BC^2",
    pnear(f.H, symmedianFoot(A, B, C), 1e-7), i, JSON.stringify([f.H, symmedianFoot(A, B, C)]));
  const cross = (f.H.x - C.x) * (B.x - A.x) + (f.H.y - C.y) * (B.y - A.y);
  flag("CH is perpendicular to AB", Math.abs(cross) < 1e-6 * (1 + ab * ac), i, String(cross));
  const chb = angleAt(f.H, C, B);
  flag("angle CHB is right", near(chb, 90, 1e-7), i, String(chb));
  flag("corrected page line: angle BCH + angle CBH = 90 degrees",
    near(bch + hbc, 90, 1e-7), i, `${bch}+${hbc}`);

  // The page prints "angle HBC + angle CBH = 90". HBC and CBH are the *same*
  // angle at B, so this says 2*angle ABC = 90 and is false except at ac == bc.
  const printed = hbc + hbc;
  if (near(printed, 90, 1e-7)) {
    printedTypoHolds++;
    if (!near(ac, bc, 1e-7)) nonIsoHolds++;
  } else if (printedTypoFails++ === 0) {
    check("the page's printed angle sum is not a true general claim", true,
      `e.g. case ${i}: HBC+CBH = ${printed.toFixed(3)} degrees`);
  }
  if (near(ac, bc, 1e-7)) isosceles++;
  // The applet hides the M label only when H and M are at most 10 px apart.
  if (near(ac, bc, 1e-9)) flag("the M label rule: H and M coincide when the legs are equal",
    K.dist(f.H, f.M) < 10, i, "");
}
for (const key of Object.keys(failures)) check(key + " (" + failures[key] + " failures; " + first[key] + ")", false);
check("the printed typo fails on non-isosceles triangles", printedTypoFails > 100, String(printedTypoFails));
check("the printed typo holds exactly on the equal-leg cases in the grid",
  printedTypoHolds > 0 && isosceles >= printedTypoHolds && nonIsoHolds === 0,
  `${printedTypoHolds}/${isosceles}, non-isosceles holds ${nonIsoHolds}`);
check("the isogonal angle, median formula, ratio and right angle held on every case",
  !Object.keys(failures).length);

/* ------------------------------------------------ 3. dragging and options */

{
  const s = K.start();
  const c = K.move(s, "C", P(180, 130));
  equal("dragging C to (180, 130)", [c.C, c.A.y, c.B.x], [P(180, 130), 130, 180]);
  check("dragging C keeps A's x and B's y", c.A.x === s.A.x && c.B.y === s.B.y);
  const a = K.move(s, "A", P(350, 999));
  equal("dragging A changes x only, clamped", [a.A, a.B, a.C], [P(350, 240), s.B, s.C]);
  const b = K.move(s, "B", P(-100, 20));
  equal("dragging B changes y only, clamped", [b.B, b.A, b.C], [P(100, 20), s.A, s.C]);
  check("the original position is untouched by a move",
    s.C.x === 100 && s.A.x === 300 && s.B.y === 100);
  check("an unknown point is ignored", K.move(s, "Z", P(1, 2)) === s);
  for (const name of K.OPTIONS) {
    check("option " + name + " turns on and off",
      K.option(s, name, true)[name] === true &&
      K.option(K.option(s, name, true), name, false)[name] === false &&
      K.option(s, name, "truthy")[name] === true);
  }
  check("an unknown option is ignored", K.option(s, "showColour", true) === s);
  equal("the marker clamp keeps A level and B upright",
    [K.clampPoint(s, "A", P(999, 10)), K.clampPoint(s, "B", P(10, -999))],
    [P(390, 240), P(100, 10)]);
}

/* ------------------------------------------------------- 4. degenerate cases */

{
  const collapsed = state(P(100, 200), 0, -100); // A = C
  const f = K.compute(collapsed);
  check("a collapsed leg does not divide by zero", !f.valid && Number.isFinite(f.H.x) && Number.isFinite(f.v.x));
  check("the status says the triangle collapsed", /collapsed/.test(K.describe(collapsed, f)));
  const same = state(P(100, 200), 100, 0); // B = C
  check("the other collapsed leg is handled too", !K.compute(same).valid);
  const equalEnds = state(P(100, 200), 0, 0); // A = B = C
  check("all three points together are handled", !K.compute(equalEnds).valid);
  const iso = state(P(100, 250), 160, -160);
  const g = K.compute(iso);
  check("with equal legs, H = M and the labels would overlap (applet hides M)",
    K.dist(g.H, g.M) < 10 && near(angleAt(g.C, g.A, g.M), angleAt(g.C, g.B, g.H), 1e-8));
}

done("symmedian-altitude");
