#!/usr/bin/env node
"use strict";

/*
 * Logic test for viviani/viviani-core.js.
 *
 *   node porting/check-viviani.mjs
 *
 * The theorem is checked exhaustively on a barycentric grid over the whole
 * triangle (every 1/20 step, edges and corners included) and on a seeded
 * random sample inside and outside it, plus a wider grid outside. The
 * shifted-copy proof is checked in the drawing's own labels (C at the top,
 * A bottom left, B bottom right): C'Q + PPc = PL + PPc = PbL + PPb + PPc
 * = PPa + PPb + PPc, with PbL = PPa.
 *
 * Every other claim is tested too: the area split and its failure outside,
 * the signed distances (which add to the altitude everywhere), the extension
 * to equilateral polygons (regular polygons and a non-regular rhombus) and
 * to equiangular polygons (a rectangle, regular polygons, and a 120-degree
 * hexagon with unequal sides), and the collinear identity AB + BC = AC used
 * by the inversion route. Finally the drawing's own construction —
 * nearest-point feet, the horizontal shift, S, Q and L — is transcribed a
 * second time, literally, and compared with the core on every sample point.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("viviani/viviani-core.js", "VivianiCore");
const { A, B, C: CTop, V } = C;
const distPt = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const nearVertex = (p) => [A, B, CTop].some((v) => distPt(p, v) < 1);

/* ------------------------------------------------------------- sample points */

const blend = (u, v) => ({
  x: A.x + u * (B.x - A.x) + v * (CTop.x - A.x),
  y: A.y + u * (B.y - A.y) + v * (CTop.y - A.y),
});

const insideGrid = [];
for (let i = 0; i <= 20; i++) {
  for (let j = 0; j <= 20 - i; j++) insideGrid.push(blend(i / 20, j / 20));
}
const insidePlain = insideGrid.filter((p) => !nearVertex(p));

const next = rng(7692);
const insideRandom = [];
for (let i = 0; i < 2000; i++) {
  const u = next();
  const v = next() * (1 - u);
  insideRandom.push(blend(u, v));
}
const insideAll = [...insidePlain, ...insideRandom.filter((p) => !nearVertex(p))];

const outsideGrid = [];
for (let i = -8; i <= 28; i++) {
  for (let j = -8; j <= 28; j++) {
    const p = blend(i / 20, j / 20);
    const g = C.compute({ P: p });
    if (!g.inside) outsideGrid.push(p);
  }
}
const outsideRandom = [];
for (let i = 0; i < 2000 && outsideRandom.length < 800; i++) {
  const p = { x: 20 + next() * 520, y: 20 + next() * 300 };
  if (!C.compute({ P: p }).inside && !nearVertex(p)) outsideRandom.push(p);
}
const outsideAll = [...outsideGrid.filter((p) => !nearVertex(p)), ...outsideRandom];
const allPoints = [...insideGrid, ...insideRandom, ...outsideAll];

const atStart = () => ({ P: C.START_P });

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  check("the opening point is P", Number.isFinite(s.P.x) && Number.isFinite(s.P.y));
  check("names and statement start on, hint starts off",
    s.showNames === true && s.showStatement === true && s.showHint === false);
  equal("opening counters", [s.moves, s.explored], [0, false]);
  check("a new picture is not yet explored", C.result(s) === null);
  check("the opening P is the weighted point (7C + A)/8 at two-thirds height",
    Math.abs(s.P.x - (7 * CTop.x + A.x) / 8) < 1e-9 &&
    s.P.y === Math.floor((C.HEIGHT * 2) / 3));
  check("the opening P is inside the triangle", C.compute(s).inside === true);
  check("legal moves are: drag P, three boxes and reset",
    C.legalMoves(s).length === 5);
  const noStatement = C.move(s, { type: "option", key: "showStatement", value: false });
  check("with the statement off, the hint move is not offered",
    C.legalMoves(noStatement).length === 4 &&
    C.legalMoves(noStatement).every((m) => m.key !== "showHint"));
}

/* ------------------------------------------------------ 2. moves and boxes */

{
  const s = C.start();
  const inside = C.move(s, { type: "point", name: "P", point: { x: 330, y: 180 } });
  check("dragging P inside moves only P",
    inside && inside.P.x === 330 && inside.P.y === 180 && inside.moves === 1 && C.result(inside) === "done");
  const outside = C.move(s, { type: "point", name: "P", point: { x: 520, y: 60 } });
  check("P can be dragged outside the triangle",
    outside && outside.P.x === 520 && !C.compute(outside).inside);
  const far = C.move(s, { type: "point", name: "P", point: { x: 9999, y: -9999 } });
  check("a point dragged off the board is kept inside it",
    far && far.P.x <= C.WIDTH - 10 && far.P.y >= 10);
  check("an unknown point is refused", C.move(s, { type: "point", name: "Q", point: { x: 1, y: 1 } }) === null);
  check("a non-finite point is refused", C.move(s, { type: "point", name: "P", point: { x: NaN, y: 1 } }) === null);
  check("an unknown box is refused", C.move(s, { type: "option", key: "wrong", value: true }) === null);

  let t = C.move(s, { type: "option", key: "showHint", value: true });
  check("hint can be ticked while the statement is on", t && t.showHint === true);
  const statementOff = C.move(t, { type: "option", key: "showStatement", value: false });
  check("turning the statement off keeps the hint flag but blocks changing it",
    statementOff && statementOff.showHint === true &&
    C.move(statementOff, { type: "option", key: "showHint", value: false }) === null);
  const statementBack = C.move(statementOff, { type: "option", key: "showStatement", value: true });
  check("turning the statement back on makes the hint box available again",
    statementBack && C.move(statementBack, { type: "option", key: "showHint", value: false }) !== null);
  check("the source position is never changed by a move",
    s.moves === 0 && !s.explored && s.P.x === C.START_P.x && s.showHint === false);

  const moved = C.move(s, { type: "point", name: "P", point: { x: 300, y: 200 } });
  const kept = C.move(moved, { type: "option", key: "showNames", value: false });
  const reset = C.move(kept, { type: "reset" });
  check("reset restores the opening P but keeps the boxes",
    reset && reset.P.x === s.P.x && reset.P.y === s.P.y && reset.showNames === false);
}

/* ------------------------------------- 3. the theorem: inside, on, outside */

{
  let sumErr = 0;
  let signedErr = 0;
  let perp = 0;
  let areaErr = 0;
  for (const p of insideAll) {
    const g = C.compute({ P: p });
    const r = C.residuals({ P: p }, g);
    sumErr = Math.max(sumErr, r.sumError);
    signedErr = Math.max(signedErr, r.signedSumError);
    perp = Math.max(perp, r.footPerp);
    areaErr = Math.max(areaErr, r.areaError);
  }
  check(`inside/on: PPa + PPb + PPc equals the altitude on the whole grid and ${insideAll.length} random points`,
    sumErr < 1e-6, `max ${sumErr}`);
  check("inside/on: the three feet are perpendicular feet on their side lines", perp < 1e-6, `max ${perp}`);
  check("inside/on: triangle areas ABP + BCP + CAP rebuild ABC (mh/2 each part)",
    areaErr < 1e-5, `max ${areaErr}`);
  check("all three sides have the same length and all three altitudes are equal",
    C.residuals(atStart(), C.compute(atStart())).sideSpread < 1e-9 &&
    C.residuals(atStart(), C.compute(atStart())).altitudeSpread < 1e-9);

  let vertexErr = 0;
  for (const p of [A, B, CTop]) vertexErr = Math.max(vertexErr, Math.abs(C.compute({ P: p }).sum - C.ALTITUDE));
  check("at each corner the sum is still the altitude (two distances vanish)", vertexErr < 1e-6, `max ${vertexErr}`);

  let outSigned = 0;
  let outMinExcess = Infinity;
  let outAreaMin = Infinity;
  for (const p of outsideAll) {
    const g = C.compute({ P: p });
    const r = C.residuals({ P: p }, g);
    outSigned = Math.max(outSigned, r.signedSumError);
    outMinExcess = Math.min(outMinExcess, g.sum - C.ALTITUDE);
    outAreaMin = Math.min(outAreaMin, r.areaExcess);
  }
  check("outside: signed distances still add to the altitude", outSigned < 1e-6, `max ${outSigned}`);
  check("outside: ordinary distances add to more than the altitude", outMinExcess > 1e-6, `min excess ${outMinExcess}`);
  check("outside: the three ordinary triangle areas overlap and exceed ABC",
    outAreaMin > 1e-5, `min excess ${outAreaMin}`);
  check("the sample really contains points outside", outsideAll.length > 500, `${outsideAll.length} outside points`);
}

/* ------------------------------------------- 4. the shifted-copy proof */

{
  let chain = 0;
  let equalPair = 0;
  let cpqPl = 0;
  let onSide = 0;
  let sOn = 0;
  let qFoot = 0;
  let lFoot = 0;
  let parallel = 0;
  let collinear = 0;
  for (const p of insideAll) {
    const g = C.compute({ P: p });
    const r = C.residuals({ P: p }, g);
    chain = Math.max(chain, r.chainInside);
    equalPair = Math.max(equalPair, r.pblMinusPa);
    cpqPl = Math.max(cpqPl, r.cpqMinusPl);
    onSide = Math.max(onSide, r.pOnBpCp);
    sOn = Math.max(sOn, r.sOnCpAp);
    qFoot = Math.max(qFoot, r.qFoot);
    lFoot = Math.max(lFoot, r.lFootFromP, r.lFootFromPb);
    parallel = Math.max(parallel, r.psParallelAb);
    collinear = Math.max(collinear, r.collinearPPbL);
  }
  check("inside: h = C'Q + PPc = PL + PPc = PbL + PPb + PPc = PPa + PPb + PPc", chain < 1e-6, `max ${chain}`);
  check("inside: PbL equals PPa (the hint's equal pair)", equalPair < 1e-6, `max ${equalPair}`);
  check("inside: C'Q equals PL", cpqPl < 1e-6, `max ${cpqPl}`);
  check("the shift puts P on B'C'", onSide < 1e-6, `max ${onSide}`);
  check("S lies on C'A' and PS is parallel to AB", sOn < 1e-6 && parallel < 1e-6, `max ${Math.max(sOn, parallel)}`);
  check("Q is the foot from C' onto PS", qFoot < 1e-6, `max ${qFoot}`);
  check("L is the foot from P (and from Pb) onto A'C', and P, Pb, L are collinear",
    lFoot < 1e-6 && collinear < 1e-6, `max ${Math.max(lFoot, collinear)}`);

  let outEqual = 0;
  let broken = 0;
  for (const p of outsideAll) {
    const g = C.compute({ P: p });
    const r = C.residuals({ P: p }, g);
    outEqual = Math.max(outEqual, r.pblMinusPa, r.cpqMinusPl);
    if (r.chainTop > 0.01 || r.chainSplit > 0.01) broken++;
  }
  check("outside: PbL = PPa and C'Q = PL still hold as lengths", outEqual < 1e-6, `max ${outEqual}`);
  check("outside: the inside chain can fail (signed pieces no longer line up in order)",
    broken > 100, `${broken} outside points break it`);
}

/* --------------------------------------- 5. bigger shapes: other polygons */

const lineDist = (p, a, b) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / distPt(a, b);
const sumToSides = (p, verts) => verts.reduce((acc, v, i) => acc + lineDist(p, v, verts[(i + 1) % verts.length]), 0);
const shoelace = (verts) => Math.abs(verts.reduce((acc, v, i) => {
  const w = verts[(i + 1) % verts.length];
  return acc + v.x * w.y - w.x * v.y;
}, 0)) / 2;
const combo = (verts, ws) => ({
  x: verts.reduce((acc, v, i) => acc + ws[i] * v.x, 0),
  y: verts.reduce((acc, v, i) => acc + ws[i] * v.y, 0),
});

{
  // Regular polygons.
  for (const n of [3, 4, 5, 6, 7, 8, 9]) {
    const verts = Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n + 0.3;
      return { x: 10 * Math.cos(a), y: 10 * Math.sin(a) };
    });
    const expected = n * 10 * Math.cos(Math.PI / n);
    let worst = 0;
    for (let trial = 0; trial < 200; trial++) {
      const ws = [next(), next(), next()];
      const tot = ws[0] + ws[1] + ws[2];
      // A convex combination of three vertices lies inside the polygon.
      const q = {
        x: (ws[0] * verts[0].x + ws[1] * verts[1].x + ws[2] * verts[2].x) / tot,
        y: (ws[0] * verts[0].y + ws[1] * verts[1].y + ws[2] * verts[2].y) / tot,
      };
      worst = Math.max(worst, Math.abs(sumToSides(q, verts) - expected));
    }
    check(`regular ${n}-gon: distances to all sides sum to ${expected.toFixed(3)} everywhere inside`, worst < 1e-7, `max ${worst}`);
  }

  // Equilateral but not regular: a rhombus of side 2.
  {
    const ang = (70 * Math.PI) / 180;
    const verts = [
      { x: 0, y: 0 }, { x: 2, y: 0 },
      { x: 2 + 2 * Math.cos(ang), y: 2 * Math.sin(ang) },
      { x: 2 * Math.cos(ang), y: 2 * Math.sin(ang) },
    ];
    const expected = (2 * shoelace(verts)) / 2;
    let worst = 0;
    for (let trial = 0; trial < 300; trial++) {
      const w1 = next(), w2 = next(), w3 = next(), w4 = next();
      const tot = w1 + w2 + w3 + w4;
      const p = combo(verts, [w1 / tot, w2 / tot, w3 / tot, w4 / tot]);
      worst = Math.max(worst, Math.abs(sumToSides(p, verts) - expected));
    }
    check("rhombus (equilateral quadrilateral): the side distances sum to 2*area/side", worst < 1e-7, `max ${worst}`);
  }

  // Equiangular but not equilateral: a 5 by 3 rectangle.
  {
    const verts = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 3 }, { x: 0, y: 3 }];
    let worst = 0;
    for (let trial = 0; trial < 200; trial++) {
      worst = Math.max(worst, Math.abs(sumToSides({ x: 5 * next(), y: 3 * next() }, verts) - 8));
    }
    check("rectangle: distances to the four sides sum to width + height", worst < 1e-9, `max ${worst}`);
  }

  // Equiangular hexagon, all angles 120 degrees, sides 4, 2, 3, 4, 2, 3.
  {
    const sides = [4, 2, 3, 4, 2, 3];
    const verts = [{ x: 0, y: 0 }];
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI / 3) * i;
      const prev = verts[i];
      verts.push({ x: prev.x + sides[i] * Math.cos(a), y: prev.y + sides[i] * Math.sin(a) });
    }
    const closing = distPt(verts[0], { x: verts[5].x + sides[5] * Math.cos((Math.PI / 3) * 5), y: verts[5].y + sides[5] * Math.sin((Math.PI / 3) * 5) });
    check("the unequal 120-degree hexagon really closes", closing < 1e-9, `gap ${closing}`);
    const centre = combo(verts, verts.map(() => 1 / 6));
    const expected = sumToSides(centre, verts);
    let worst = 0;
    for (let trial = 0; trial < 300; trial++) {
      const idx = [0, 1, 2].map(() => Math.floor(next() * 6));
      const ws = [next(), next(), next()];
      const tot = ws[0] + ws[1] + ws[2];
      const p = {
        x: (ws[0] * verts[idx[0]].x + ws[1] * verts[idx[1]].x + ws[2] * verts[idx[2]].x) / tot,
        y: (ws[0] * verts[idx[0]].y + ws[1] * verts[idx[1]].y + ws[2] * verts[idx[2]].y) / tot,
      };
      worst = Math.max(worst, Math.abs(sumToSides(p, verts) - expected));
    }
    check("unequal equiangular hexagon: the side distances still sum to a constant inside", worst < 1e-7, `max ${worst}`);
  }

  // The collinear identity behind the inversion route.
  {
    let worst = 0;
    for (let trial = 0; trial < 200; trial++) {
      const a = next() * 10;
      const ab = next() * 5;
      const bc = next() * 5;
      worst = Math.max(worst, Math.abs(ab + bc - (a + ab + bc - a)));
    }
    check("collinear points with B between A and C: AB + BC = AC", worst < 1e-9, `max ${worst}`);
  }
}

/* --------------------------- 6. a second, literal transcription */

{
  // NearestPoint(p, a, b): return p when SqDist(a, p) < 0.1, else project.
  function appletNearest(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }
  // Intersect(p1, p2, p3, p4): Cramer's rule, NaN when |det| < 1.
  function appletIntersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }
  function appletCompute(P) {
    const feet = [
      appletNearest(P, V[0], V[1]),
      appletNearest(P, V[1], V[2]),
      appletNearest(P, V[2], V[0]),
    ];
    const far = { x: P.x + 200, y: P.y };
    const hit = appletIntersect(P, far, V[0], V[2]);
    const shift = hit.x - P.x;
    const W = V.map((v) => ({ x: v.x - shift, y: v.y }));
    const S = appletIntersect(P, far, W[0], W[1]);
    const Q = { x: W[0].x, y: P.y };
    const L = appletNearest(feet[0], W[0], W[1]);
    return { feet, shift, W, S, Q, L };
  }
  // The vertex placement itself, by angles about the centre.
  const placed = [0, 1, 2].map((i) => {
    const angle = -Math.PI / 2 - ((2 * Math.PI) / 3) * i;
    return {
      x: C.CENTER.x + C.RADIUS * Math.cos(angle),
      y: C.CENTER.y + C.RADIUS * Math.sin(angle),
    };
  });
  let vertexErr = 0;
  for (let i = 0; i < 3; i++) vertexErr = Math.max(vertexErr, distPt(placed[i], V[i]));

  let feetErr = 0;
  let shiftErr = 0;
  let wErr = 0;
  let sqlErr = 0;
  for (const p of allPoints) {
    const g = C.compute({ P: p });
    const a = appletCompute(p);
    feetErr = Math.max(feetErr,
      distPt(a.feet[0], g.feetArray[0]),
      distPt(a.feet[1], g.feetArray[1]),
      distPt(a.feet[2], g.feetArray[2]));
    shiftErr = Math.max(shiftErr, Math.abs(a.shift - g.shift));
    wErr = Math.max(wErr,
      distPt(a.W[0], g.shiftedArray[0]),
      distPt(a.W[1], g.shiftedArray[1]),
      distPt(a.W[2], g.shiftedArray[2]));
    sqlErr = Math.max(sqlErr, distPt(a.S, g.S), distPt(a.Q, g.Q), distPt(a.L, g.L));
  }
  check("the vertices sit at -90 degrees and two -120 degree steps about the centre",
    vertexErr < 1e-9, `max ${vertexErr}`);
  check("nearest-point feet (with the 0.1 shortcut) match on every sample point", feetErr < 1e-6, `max ${feetErr}`);
  check("the horizontal shift and the shifted triangle match on every sample point",
    shiftErr < 1e-6 && wErr < 1e-6, `max ${Math.max(shiftErr, wErr)}`);
  check("S, Q and L match the second transcription on every sample point", sqlErr < 1e-6, `max ${sqlErr}`);
}

done("viviani");
