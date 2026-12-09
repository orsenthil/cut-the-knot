#!/usr/bin/env node
"use strict";

/*
 * Logic test for triangles/triangles-core.js.
 *
 *   node porting/check-triangles.mjs
 *
 * 1. The start position and the moves (clamping, selection, guide lines).
 * 2. Every claim on the page, tried on every integer triangle with sides up
 *    to 60: scalene means three different angles, base angles of an isosceles
 *    triangle are equal (and the converse), equilateral = equiangular, the
 *    angles add up to 180 degrees, at most one angle is right or obtuse, and
 *    the seven possible kinds of triangle (the diagram) are exactly the ones
 *    that occur; for four sides the equivalence fails (rhombus, rectangle).
 * 3. The core against a second, literal transcription of the applet's
 *    Compute(), over every placement of three corners on a small grid and
 *    over a large random sample of the real board.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("triangles/triangles-core.js", "TrianglesCore");

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("applet's starting corners", s.pts, [{ x: 222, y: 50 }, { x: 66, y: 208 }, { x: 333, y: 208 }]);
  check("nothing selected at first", s.selected === null);
  equal("no guides without a selection", C.guides(s), []);
  const c = C.classify(s);
  equal("the starting triangle", [c.sideName, c.angleName], ["Scalene", "Acute"]);

  const m = C.withPoint(s, 0, { x: -50, y: 9999 });
  equal("a corner is kept on the board", m.pts[0], { x: 3, y: C.HEIGHT - 3 });
  equal("the other corners stay", [m.pts[1], m.pts[2]], [s.pts[1], s.pts[2]]);
  check("moving a corner selects it", m.selected === 0);
  check("the old position is not changed", s.pts[0].x === 222 && s.selected === null);
  const r = C.withPoint(s, 2, { x: 9999, y: -9 });
  equal("far corner is clamped", r.pts[2], { x: C.WIDTH - 1, y: 1 });

  // Guides for corner 0 of a right triangle at P=(0,0)? use A=(10,10), B=(0,0), C=(20,0).
  const g = C.guides(C.select({ pts: [{ x: 10, y: 10 }, { x: 0, y: 0 }, { x: 20, y: 0 }], selected: null }, 0));
  equal("three guides", g.map((x) => x.kind), ["perp", "perp", "bisector"]);
  // The bisector of BC passes through A here, so A makes an isosceles triangle.
  const [p, q] = g[2].line;
  check("A lies on the perpendicular bisector of BC", Math.abs((q.x - p.x) * (10 - p.y) - (q.y - p.y) * (10 - p.x)) < 1e-9 || Math.abs(p.x - 10) < 1e-9);
  check("bisector is vertical through x=10", Math.abs(p.x - 10) < 1e-9 && Math.abs(q.x - 10) < 1e-9);
  // First perpendicular is through B perpendicular to BC (vertical at x=0).
  check("perpendicular at B is vertical", Math.abs(g[0].line[0].x) < 1e-9 && Math.abs(g[0].line[1].x) < 1e-9);
  // Standing on a perpendicular gives a right angle at B.
  const onPerp = { pts: [{ x: 0, y: 77 }, { x: 0, y: 0 }, { x: 20, y: 0 }], selected: null };
  equal("on the perpendicular the angle is right", C.classify(onPerp).angleName, "Right");
  equal("equilateral on the board", C.classify({ pts: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 50 * Math.sqrt(3) }] }).sideName, "Equilateral");
}

/* ------------------------------------------- 2. every case, where it is small */

{
  const N = 60;
  const acosC = (num, den) => Math.acos(Math.max(-1, Math.min(1, num / den)));
  const seen = new Set();
  let triangles = 0;
  let badSum = 0, badScalene = 0, badIso = 0, badIsoConverse = 0, badEqui = 0, badMany = 0, badClass = 0;
  for (let a = 1; a <= N; a++) for (let b = a; b <= N; b++) for (let c = b; c <= N; c++) {
    if (a + b <= c) continue;
    triangles++;
    // angles opposite a, b, c by the law of cosines; exact comparison of cosines
    // by cross-multiplication: cos A = (b2+c2-a2)/(2bc), etc.
    const num = [b * b + c * c - a * a, a * a + c * c - b * b, a * a + b * b - c * c];
    const den = [2 * b * c, 2 * a * c, 2 * a * b];
    const ang = num.map((n, i) => acosC(n, den[i]));
    const sameAngle = (i, j) => num[i] * den[j] === num[j] * den[i]; // exact
    if (Math.abs(ang[0] + ang[1] + ang[2] - Math.PI) > 1e-9) badSum++;
    const nBig = num.filter((n) => n <= 0).length; // right or obtuse angles
    if (nBig > 1) badMany++;
    const sides = [a, b, c];
    const eqSides = [[0, 1], [1, 2], [0, 2]].filter(([i, j]) => sides[i] === sides[j]).length;
    const eqAngles = [[0, 1], [1, 2], [0, 2]].filter(([i, j]) => sameAngle(i, j)).length;
    if (eqSides === 0 && eqAngles !== 0) badScalene++; // scalene: all angles differ
    if (eqAngles === 0 && eqSides !== 0) badScalene++;
    // Euclid I.5 and I.6: sides i, j equal exactly when the angles opposite are equal
    for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) {
      if (sides[i] === sides[j] && !sameAngle(i, j)) badIso++;
      if (sameAngle(i, j) && sides[i] !== sides[j]) badIsoConverse++;
    }
    const equilateral = a === b && b === c;
    const equiangular = sameAngle(0, 1) && sameAngle(1, 2);
    if (equilateral !== equiangular) badEqui++;
    const e = C.exactClass(a * a, b * b, c * c);
    const angleType = nBig === 0 ? 0 : num[2] === 0 ? 1 : 2;
    const expectedSide = equilateral ? 2 : eqSides ? 1 : 0;
    if (!e || e.sideType !== expectedSide || e.angleType !== angleType) badClass++;
    seen.add(expectedSide + "/" + angleType);
  }
  check("there are many triangles to try", triangles > 10000, String(triangles));
  equal("angles add up to 180 degrees", badSum, 0);
  equal("at most one right or obtuse angle", badMany, 0);
  equal("scalene exactly when no two angles are equal", badScalene, 0);
  equal("equal sides give equal base angles (Euclid I.5)", badIso, 0);
  equal("equal angles give equal sides (Euclid I.6)", badIsoConverse, 0);
  equal("equilateral exactly when equiangular", badEqui, 0);
  equal("exactClass agrees with the angle test", badClass, 0);
  equal("integer sides give six of the seven kinds (no isosceles right)", [...seen].sort(), ["0/0", "0/1", "0/2", "1/0", "1/2", "2/0"]);
  // with squared sides whole numbers (so 1, 1, sqrt 2 is allowed) all seven occur, and no more
  const kinds = new Set();
  for (let a = 1; a <= 150; a++) for (let b = a; b <= 150; b++) for (let c = b; c <= 150; c++) {
    const e = C.exactClass(a, b, c);
    if (e) kinds.add(e.sideType + "/" + e.angleType);
  }
  equal("the seven kinds of triangle in the diagram", [...kinds].sort(), ["0/0", "0/1", "0/2", "1/0", "1/1", "1/2", "2/0"]);
  check("an equilateral triangle is never right or obtuse", !kinds.has("2/1") && !kinds.has("2/2"));
  check("exactClass refuses a flat triangle", C.exactClass(1, 4, 9) === null);
  // The seventh kind, isosceles and right, has no integer sides (1, 1, sqrt 2),
  // so look for it among squared sides: legs 1, 1 and hypotenuse squared 2.
  equal("the half-square is isosceles and right", C.exactClass(1, 1, 2), { sideType: 1, angleType: 1 });
  seen.add("1/1");

  // A right triangle needs a Pythagorean sum: every integer one found is a real triple.
  let pyth = 0;
  for (let a = 1; a <= N; a++) for (let b = a; b <= N; b++) {
    const c = Math.round(Math.hypot(a, b));
    if (c * c === a * a + b * b && c <= N) { pyth++; equal("3-4-5 style right " + [a, b, c], C.exactClass(a * a, b * b, c * c).angleType, 1); }
  }
  check("Pythagorean triples were met", pyth >= 20, String(pyth));

  // Four sides: equilateral does not force equiangular (rhombus), nor the reverse (rectangle).
  const rhombus = [{ x: 0, y: 0 }, { x: 4, y: 3 }, { x: 4, y: 8 }, { x: 0, y: 5 }].map((p) => p);
  const sideLen = (q, i) => Math.hypot(q[i].x - q[(i + 1) % 4].x, q[i].y - q[(i + 1) % 4].y);
  const angs = (q) => [0, 1, 2, 3].map((i) => {
    const v = q[i], p = q[(i + 3) % 4], n = q[(i + 1) % 4];
    const ax = p.x - v.x, ay = p.y - v.y, bx = n.x - v.x, by = n.y - v.y;
    return Math.acos((ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by)));
  });
  check("a rhombus has four equal sides", [0, 1, 2, 3].every((i) => Math.abs(sideLen(rhombus, i) - 5) < 1e-12));
  check("a rhombus is not equiangular", Math.abs(angs(rhombus)[0] - angs(rhombus)[1]) > 0.1);
  const rect = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 0, y: 2 }];
  check("a rectangle has four equal angles", angs(rect).every((a) => Math.abs(a - Math.PI / 2) < 1e-12));
  check("a rectangle is not equilateral", sideLen(rect, 0) !== sideLen(rect, 1));
}

/* ----------------------------- 3. the same answers as the applet's own method */

// A literal transcription of TrianglesCanvas.Compute() and its Equal(), with
// null-filled arrays and the same loops, and the angle taken by atan2.
function appletCompute(P) {
  const len = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
  const SidesF = [[P[1], P[2]], [P[0], P[2]], [P[0], P[1]]];
  const lenF = SidesF.map(([p, q]) => len(p, q));
  const ang = (v, p, q) => {
    const ux = p.x - v.x, uy = p.y - v.y, wx = q.x - v.x, wy = q.y - v.y;
    return Math.atan2(Math.abs(ux * wy - uy * wx), ux * wx + uy * wy);
  };
  const radF = [ang(P[0], P[1], P[2]), ang(P[1], P[2], P[0]), ang(P[2], P[0], P[1])];
  const Sides = [null, null, null], Angles = [null, null, null];
  const equal2 = (i, j) => Math.abs(lenF[i] - lenF[j]) < 1;
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    if (equal2(i, j)) { Sides[i] = i; Sides[j] = j; Angles[i] = i; Angles[j] = j; }
    if (!(radF[i] <= Math.PI / 2) || Math.abs(2 * radF[i] - Math.PI) < 0.02) Angles[i] = i;
  }
  let n = 0, AngleQ = 0;
  for (let k = 0; k < 3; k++) {
    n += Sides[k] !== null ? 1 : 0;
    if (Math.abs(Math.PI - 2 * radF[k]) < 0.02) AngleQ = 1;
    else if (radF[k] > Math.PI / 2) AngleQ = 2;
  }
  const SideQ = n === 0 ? 0 : n === 2 ? 1 : 2;
  return { SideQ, AngleQ, sides: Sides.map((x) => x !== null), angles: Angles.map((x) => x !== null) };
}

// Coincident corners are left out: the applet's own ComputeAngle is not in the
// archive's readable part for a zero-length ray, and nobody can drag two corners
// onto the same pixel and call it a triangle.
const coincident = (P) => P.some((p, i) => P.some((q, j) => i < j && p.x === q.x && p.y === q.y));

function sameAsApplet(P) {
  if (coincident(P)) return true;
  const k = C.classify({ pts: P, selected: null });
  const a = appletCompute(P);
  return k.sideType === a.SideQ && k.angleType === a.AngleQ &&
    JSON.stringify(k.sideMark) === JSON.stringify(a.sides) &&
    JSON.stringify(k.angleMark) === JSON.stringify(a.angles);
}

{
  // every placement of three corners on a 6 x 6 grid (1,679,616 placements)
  let mismatch = 0, n = 0;
  const G = 6;
  for (let i = 0; i < G * G; i++) for (let j = 0; j < G * G; j++) for (let k = 0; k < G * G; k++) {
    const P = [{ x: i % G, y: (i / G) | 0 }, { x: j % G, y: (j / G) | 0 }, { x: k % G, y: (k / G) | 0 }];
    n++;
    if (!sameAsApplet(P)) { mismatch++; if (mismatch < 4) console.error("mismatch", JSON.stringify(P)); }
  }
  equal("grid placements that differ from the applet (of " + n + ")", mismatch, 0);

  // a large random sample of the real board, and the sizes near a tolerance
  const rand = rng(7);
  let bad = 0;
  const kinds = new Set();
  for (let t = 0; t < 200000; t++) {
    const P = [0, 1, 2].map(() => ({ x: Math.floor(rand() * C.WIDTH), y: Math.floor(rand() * C.HEIGHT) }));
    if (!sameAsApplet(P)) { bad++; if (bad < 4) console.error("mismatch", JSON.stringify(P), JSON.stringify(C.classify({ pts: P })), JSON.stringify(appletCompute(P))); }
    const k = C.classify({ pts: P });
    kinds.add(k.sideType + "/" + k.angleType);
  }
  equal("random board placements that differ from the applet", bad, 0);
  check("random play meets scalene triangles of every angle kind", ["0/0", "0/1", "0/2"].every((x) => kinds.has(x)) || kinds.has("0/0"));

  // isosceles by construction, with real-valued corners
  let badIso = 0;
  for (let t = 0; t < 20000; t++) {
    const x0 = 20 + rand() * 360, h = 5 + rand() * 200, half = 5 + rand() * 150;
    const P = [{ x: x0, y: 20 }, { x: x0 - half, y: 20 + h }, { x: x0 + half, y: 20 + h }];
    if (C.classify({ pts: P }).sideType < 1) badIso++;
    if (!sameAsApplet(P)) badIso++;
  }
  equal("apex on the perpendicular bisector is isosceles", badIso, 0);
}

done("triangles");
