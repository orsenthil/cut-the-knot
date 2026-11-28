#!/usr/bin/env node
"use strict";

/*
 * Logic test for one-third-napoleon/one-third-napoleon-core.js.
 *
 *   node porting/check-one-third-napoleon.mjs
 *
 * 1. Start position, the four applet checkboxes and the two small helpers.
 * 2. A second transcription of OneThirdNapoleonCanvas.Compute straight from
 *    javap -c (InSegment, GeoSDoub.Rotate, the (i+2)%3 placement and Midpoint),
 *    compared against the core on 720 configurations including negative and
 *    coincident corners.
 * 3. Every claim on the cut-the-knot page checked on hundreds of triangles:
 *    both orientations of the middle-third triangles give equilateral tips;
 *    the tips are exactly the centroids of the equilateral triangles on the
 *    WHOLE sides (so A'B'C' is Napoleon's triangle); the page's squared-side
 *    formulas; AF^2=c^2/3 and AD^2=b^2/3; the two right angles in the hint;
 *    and the area difference of the two Napoleon triangles equals area(ABC).
 * 4. Edge cases: degenerate triangles, clamping, truncation, flags and Reset.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("one-third-napoleon/one-third-napoleon-core.js", "OneThirdNapoleonCore");
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const eqPoint = (a, b, tol = 1e-8) => near(a.x, b.x, tol) && near(a.y, b.y, tol);
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (a) => Math.hypot(a.x, a.y);
const dist = (a, b) => len(sub(a, b));
const area = (tri) => Math.abs(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))) / 2;

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the applet's starting corners", s.points, [
    { x: 290, y: 170 }, { x: 110, y: 170 }, { x: 200, y: 40 },
  ]);
  equal("the four checkboxes start as names/hint on, premise/statement off", s.show, {
    names: true, premise: false, statement: false, hint: true,
  });
  check("a fresh diagram is unexplored", s.explored === false);
  const g = C.geometry(s);
  check("the start is a non-degenerate triangle", !g.degenerate && g.area > 0);
  check("the status names the Napoleon triangle", /A'B'C' sides/.test(C.describe(s, g)));
  const pos = C.position(s, g);
  check("Track gets a plain position with board units and all nine named points",
    ["A", "B", "C", "K", "L", "P", "Q", "M", "N"].every((k) => pos[k].x === pos[k].x) &&
    pos.tips.length === 3 && pos.A.x === 290);
  check("InSegment puts t=1/3 nearer the second point", eqPoint(
    C.inSegment({ x: 0, y: 0 }, { x: 90, y: 30 }, 1 / 3), { x: 60, y: 20 },
  ));
  check("Rotate turns a point about its centre by the requested angle and sense", eqPoint(
    C.rotate({ x: 10, y: 20 }, { x: 20, y: 20 }, Math.PI / 2, 1), { x: 10, y: 30 },
  ));
}

/* ----------------------------------- 2. a second transcription of Compute */

/* OneThirdNapoleonCanvas.InSegment, javap -c lines 989-1017. */
function appletInSegment(p, q, t) {
  return {
    x: t * p.x + (1 - t) * q.x,
    y: t * p.y + (1 - t) * q.y,
  };
}

/* GeoSDoub.Rotate, javap -c: x = p.x + cos(a)*(q.x-p.x) - dir*sin(a)*(q.y-p.y),
 * y = p.y + dir*sin(a)*(q.x-p.x) + cos(a)*(q.y-p.y). */
function appletRotate(p, q, angle, dir) {
  const cs = Math.cos(angle), sn = Math.sin(angle) * dir;
  return {
    x: p.x + cs * (q.x - p.x) - sn * (q.y - p.y),
    y: p.y + sn * (q.x - p.x) + cs * (q.y - p.y),
  };
}

/* OneThirdNapoleonCanvas.Midpoint, javap -c lines 962-988. */
function appletMidpoint(p, q, r) {
  return { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
}

/* OneThirdNapoleonCanvas.Compute, javap -c lines 1018-1096. */
function appletCompute(points) {
  const V = points, up = [], down = [], napoleons = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    up[i] = appletInSegment(V[i], V[j], 0.3333333333333333);
    down[i] = appletInSegment(V[i], V[j], 0.6666666666666666);
  }
  for (let i = 0; i < 3; i++) {
    const k = (i + 2) % 3;
    napoleons[k] = appletRotate(up[i], down[i], 1.0471975511965976, 1);
  }
  return { up, down, napoleons, centre: appletMidpoint(V[0], V[1], V[2]) };
}

const rand = rng(20261128);
const configs = [C.start({}).points];
for (let n = 0; n < 719; n++) {
  configs.push(Array.from({ length: 3 }, () => ({
    x: Math.floor(rand() * 801) - 250,
    y: Math.floor(rand() * 801) - 250,
  })));
}
let upDiff = 0, downDiff = 0, tipDiff = 0, centreDiff = 0, inwardDiff = 0;
for (const points of configs) {
  const g = C.geometry(C.start({ points }));
  const r = appletCompute(points);
  for (let i = 0; i < 3; i++) {
    if (!eqPoint(g.up[i], r.up[i], 1e-12)) upDiff++;
    if (!eqPoint(g.down[i], r.down[i], 1e-12)) downDiff++;
    if (!eqPoint(g.tips[i], r.napoleons[i], 1e-12)) tipDiff++;
  }
  if (!eqPoint(g.centre, r.centre, 1e-12)) centreDiff++;
  /* The page's inward case: same construction with dir = -1. */
  for (let i = 0; i < 3; i++) {
    const k = (i + 2) % 3;
    const inward = appletRotate(r.up[i], r.down[i], 1.0471975511965976, -1);
    if (!eqPoint(g.inwardTips[k], inward, 1e-12)) inwardDiff++;
  }
}
check("720 configs: UpPoint matches Canvas.InSegment with UpCoef", upDiff === 0, `${upDiff} differences`);
check("720 configs: DownPoint matches Canvas.InSegment with DownCoef", downDiff === 0, `${downDiff} differences`);
check("720 configs: Napoleons[] matches GeoSDoub.Rotate and the (i+2)%3 placement", tipDiff === 0, `${tipDiff} differences`);
check("720 configs: the label centre matches Canvas.Midpoint", centreDiff === 0, `${centreDiff} differences`);
check("720 configs: the inward tips use the same Rotate with dir=-1", inwardDiff === 0, `${inwardDiff} differences`);

/* --------------------------------------------- 3. every claim on the page */

/* Keep the area claims well conditioned: discard very flat triangles. */
const claimConfigs = [];
for (let n = 0; n < 900 && claimConfigs.length < 700; n++) {
  const pts = Array.from({ length: 3 }, () => ({
    x: Math.floor(rand() * 900) + 10,
    y: Math.floor(rand() * 900) + 10,
  }));
  if (Math.abs(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))) > 2000) claimConfigs.push(pts);
}
let outward = 0, inward = 0, centroids = 0, areaClaim = 0, squared = 0,
  af = 0, ad = 0, rightF = 0, rightD = 0, thirds = 0;
const worst = { side: 0, centroid: 0, area: 0, square: 0, sqrt: 0, dot: 0 };
for (const points of claimConfigs) {
  const g = C.geometry(C.start({ points }));
  const [A, B, Cc] = points;
  const a = dist(B, Cc), b = dist(Cc, A), c = dist(A, B);
  const scale = Math.max(a, b, c);
  const [G, D, F] = g.tips;                 // the page's G, D, F are A', B', C'
  const [Gi, Di, Fi] = g.inwardTips;

  /* "Then GDF is equilateral" — and the inward version too. */
  const sides = [dist(G, D), dist(D, F), dist(F, G)];
  const sidesIn = [dist(Gi, Di), dist(Di, Fi), dist(Fi, Gi)];
  const spread = Math.max(...sides) - Math.min(...sides);
  const spreadIn = Math.max(...sidesIn) - Math.min(...sidesIn);
  worst.side = Math.max(worst.side, spread / scale, spreadIn / scale);
  if (spread < 1e-9 * scale) outward++;
  if (spreadIn < 1e-9 * scale) inward++;

  /* "GDF is exactly Napoleon's triangle": the tip on side i is the centroid
   * of the equilateral triangle erected on the WHOLE side i. */
  let centErr = 0;
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    const classicApex = C.rotate(points[i], points[j], -C.ANGLE, 1);
    const centroid = C.midpoint3(points[i], points[j], classicApex);
    centErr = Math.max(centErr, dist(centroid, g.tips[k]));
  }
  worst.centroid = Math.max(worst.centroid, centErr / scale);
  if (centErr < 1e-9 * scale) centroids++;

  /* The page's derivation: (DF)^2 = (a^2+b^2+c^2)/6 +/- (2*sqrt(3)/3) S. */
  const base = (a * a + b * b + c * c) / 6;
  /* The applet always rotates by +60 degrees, so which of the page's two
   * formulas is the "outward" one follows the orientation of ABC. */
  const shift = (2 * Math.sqrt(3) / 3) * g.signedArea;
  const sq = [dist(G, D) ** 2, dist(D, F) ** 2, dist(F, G) ** 2];
  const sqIn = [dist(Gi, Di) ** 2, dist(Di, Fi) ** 2, dist(Fi, Gi) ** 2];
  const sqErr = Math.max(...sq.map((v) => Math.abs(v - (base + shift))),
    ...sqIn.map((v) => Math.abs(v - (base - shift)))) / (scale * scale);
  worst.square = Math.max(worst.square, sqErr);
  if (sqErr < 1e-10) squared++;

  /* "The difference in areas of the two triangles is exactly that of ABC." */
  const diff = Math.abs(area([G, D, F]) - area([Gi, Di, Fi]));
  const areaErr = Math.abs(diff - g.area) / g.area;
  worst.area = Math.max(worst.area, areaErr);
  if (areaErr < 1e-10) areaClaim++;

  /* AKF is isosceles with a 120 degree apex, so AF^2 = c^2/3; likewise
   * AMD gives AD^2 = b^2/3. */
  const afErr = Math.abs(dist(A, F) ** 2 - c * c / 3) / (c * c);
  const adErr = Math.abs(dist(A, D) ** 2 - b * b / 3) / (b * b);
  worst.sqrt = Math.max(worst.sqrt, afErr, adErr);
  if (afErr < 1e-12) af++;
  if (adErr < 1e-12) ad++;

  /* The hint's right angles: AFL at F and AMD at D. */
  const dot1 = ((A.x - F.x) * (g.up[0].x - F.x) + (A.y - F.y) * (g.up[0].y - F.y)) / (c * c);
  const dot2 = ((A.x - D.x) * (g.down[2].x - D.x) + (A.y - D.y) * (g.down[2].y - D.y)) / (b * b);
  worst.dot = Math.max(worst.dot, Math.abs(dot1), Math.abs(dot2));
  if (Math.abs(dot1) < 1e-10) rightF++;
  if (Math.abs(dot2) < 1e-10) rightD++;

  /* All five marked segments on each side have length side/3. */
  const segments = C.premiseSegments(g);
  let thirdErr = 0;
  for (let i = 0; i < 3; i++) {
    const side = [c, a, b][i];
    for (const [p, q] of segments.slice(i * 5, i * 5 + 5)) {
      thirdErr = Math.max(thirdErr, Math.abs(dist(p, q) - side / 3) / side);
    }
  }
  if (thirdErr < 1e-12) thirds++;
}
const N = claimConfigs.length;
check(`${N} triangles: "Then GDF is equilateral" holds for the outward tips`, outward === N, `${outward}/${N}, worst spread ${worst.side.toExponential(2)}`);
check(`${N} triangles: the inward tips are equilateral too`, inward === N, `${inward}/${N}`);
check(`${N} triangles: each tip is the centroid of the equilateral triangle on the whole side`, centroids === N, `${centroids}/${N}, worst ${worst.centroid.toExponential(2)}`);
check(`${N} triangles: the area difference of the two Napoleon triangles is area(ABC)`, areaClaim === N, `${areaClaim}/${N}, worst ${worst.area.toExponential(2)}`);
check(`${N} triangles: (DF)^2 = (a^2+b^2+c^2)/6 +/- (2*sqrt(3)/3) S for both orientations`, squared === N, `${squared}/${N}, worst ${worst.square.toExponential(2)}`);
check(`${N} triangles: AF^2 = c^2/3 (AKF is isosceles with a 120 degree apex)`, af === N, `${af}/${N}, worst ${worst.sqrt.toExponential(2)}`);
check(`${N} triangles: AD^2 = b^2/3`, ad === N, `${ad}/${N}`);
check(`${N} triangles: angle AFL is right`, rightF === N, `${rightF}/${N}, worst ${worst.dot.toExponential(2)}`);
check(`${N} triangles: angle AMD is right`, rightD === N, `${rightD}/${N}`);
check(`${N} triangles: every marked premise segment is one third of a side`, thirds === N, `${thirds}/${N}`);

/* ------------------------------------------------- 4. options and edges */

{
  let s = C.start({});
  for (const key of ["names", "premise", "statement", "hint"]) {
    s = C.setFlag(s, key, false);
    check(`the ${key} checkbox can be switched off`, s.show[key] === false);
  }
  for (const key of ["names", "premise", "statement", "hint"]) {
    s = C.setFlag(s, key, true);
    check(`the ${key} checkbox can be switched back on`, s.show[key] === true);
  }
  check("switching a box marks the diagram explored", s.explored === true);
  check("an unknown box is refused", C.setFlag(s, "bogus", true) === s);
  const moved = C.movePoint(s, "B", -50, 9999);
  equal("a dragged corner is clamped to the canvas", moved.points[1], { x: 2, y: 248 });
  equal("a fractional pointer position is truncated like the applet's int MouseEvent",
    C.movePoint(s, "A", 10.9, 20.7).points[0], { x: 10, y: 20 });
  check("an unknown corner is refused", C.movePoint(s, "D", 10, 10) === null);
  check("a non-finite drag is refused", C.movePoint(s, "A", NaN, 10) === null);
  check("the original position is untouched by a move", s.points[1].x === 110);
  const r = C.reset(moved);
  equal("Reset restores the triangle", r.points, C.start({}).points);
  check("Reset keeps the player's boxes", Object.keys(r.show).every((k) => r.show[k] === true));
  check("the premise draws five marked segments per side", C.premiseSegments(C.geometry(s)).length === 15);
  equal("the hint draws A-F and A-D", C.hintSegments(C.geometry(s)).length, 2);
}

{
  const flat = C.start({ points: [{ x: 20, y: 20 }, { x: 120, y: 20 }, { x: 220, y: 20 }] });
  const g = C.geometry(flat);
  check("three collinear corners make the diagram degenerate", g.degenerate === true);
  check("the status asks for a real triangle", /Move the corners apart/.test(C.describe(flat, g)));
  equal("every tip exists even for a flat base", g.tips.length, 3);
  check("a fresh Reset is unexplored again", C.reset(flat).explored === false);
}

done("one-third-napoleon");
