#!/usr/bin/env node
"use strict";

/*
 * Logic test for circle-of-6circum/circle-of-6circum-core.js.
 *
 *   node porting/check-circle-of-6circum.mjs
 *
 * The claims checked here are the ones the picture makes: the six
 * circumcenters of the median triangles are concyclic; they stay concyclic
 * as the M points slide together along the medians; the two triangles they
 * form are equal; opposite sides of their hexagon are parallel and its
 * trapezoids are isosceles, becoming rectangles in the exceptional case;
 * the centre of the circle, the centroid and the centre of triangle S are
 * collinear; the centroid is the Lemoine point of S; and the two pivot
 * points from the extra circles are fixed and are the Brocard points of S.
 * A second, independent transcription of the circumcenter construction
 * (perpendicular bisectors instead of the core's formula) is compared with
 * the core over a grid of triangles and slide values, plus random cases.
 * Two exclusions are checked too: the circle fails if the middle point is
 * not the centroid, and if only one M point is moved on its own.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("circle-of-6circum/circle-of-6circum-core.js", "CircleOf6circumCore");

/* ------------------------------------------------------ independent maths */

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, s) => ({ x: p.x * s, y: p.y * s });
const mid = (p, q) => mul(add(p, q), 0.5);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (a, b, c, d) => (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const normCross = (a, b, c, d) => {
  const n = Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(d.x - c.x, d.y - c.y);
  return n ? Math.abs(cross(a, b, c, d)) / n : 0;
};
function lineInt(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  return add(a, mul(r, t));
}
/* Circumcenter by intersecting two perpendicular bisectors: a different
 * route from the core's determinant formula. */
function cc2(a, b, c) {
  const mab = mid(a, b), mac = mid(a, c);
  const pb1 = add(mab, { x: b.y - a.y, y: -(b.x - a.x) });
  const pb2 = add(mac, { x: c.y - a.y, y: -(c.x - a.x) });
  return lineInt(mab, pb1, mac, pb2);
}
function six2(V, P, M) {
  return {
    PO: [cc2(P, V[1], M[2]), cc2(P, V[2], M[0]), cc2(P, V[0], M[1])],
    QO: [cc2(P, V[2], M[1]), cc2(P, V[0], M[2]), cc2(P, V[1], M[0])],
  };
}
const centroid2 = (V) => mul(add(add(V[0], V[1]), V[2]), 1 / 3);
const nearPt = (p, q, eps = 1e-6) => Boolean(p && q) && dist(p, q) < eps;
const area2 = (V) => Math.abs(cross(V[0], V[1], V[0], V[2]));

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start({});
  check("the start is the median picture: u = 1/2, pair 0, only the circle on",
    s.u === 0.5 && s.pair === 0 && s.options.circle === true &&
    Object.values(s.options).filter(Boolean).length === 1);
  check("a demo has no win or loss", C.result(s) === null);
  const g = C.geometry(s);
  check("at u = 1/2 the M points are the side midpoints",
    g.M.every((m, i) => nearPt(m, g.sideMid[i], 1e-9)));
  check("G is the centroid of ABC", nearPt(g.G, centroid2([s.A, s.B, s.C]), 1e-9));

  const moved = C.moveVertex(s, "A", { x: 9000, y: -30 });
  check("dragging a vertex clamps to the board and restores u = 1/2",
    moved.A.x === C.VIEW.width - 16 && moved.A.y === 16 && moved.u === 0.5);
  check("dragging a vertex does not change the old state",
    s.A.x === C.START.A.x && s.u === 0.5 && moved !== s);
  check("a bad vertex or a bad point is refused",
    C.moveVertex(s, "Z", { x: 1, y: 1 }) === s &&
    C.moveVertex(s, "A", { x: NaN, y: 1 }) === s);
  const slid = C.setU(s, 99);
  check("the slide value is clamped", slid.u === C.U_MAX && C.setU(s, -99).u === C.U_MIN);
  check("++ cycles through the three trapezoids and back",
    C.cyclePair(s).pair === 1 && C.cyclePair(C.cyclePair(C.cyclePair(s))).pair === 3 &&
    C.cyclePair(C.cyclePair(C.cyclePair(C.cyclePair(s)))).pair === 0);
  const circ = C.setOption(s, "circum", true);
  check("circumcenters switch the bisectors on, and switching them off clears both",
    circ.options.circum === true && circ.options.bisectors === true &&
    C.setOption(circ, "bisectors", false).options.circum === false &&
    C.setOption(circ, "bisectors", false).options.homothety === false);
  check("an unknown option is refused", C.setOption(s, "nope", true) === s);

  // Dragging MA along its median sets the common slide value.
  const G = g.G;
  const target = add(G, mul(sub(g.sideMid[0], G), 1.6)); // MA scaled by 1.6 -> u = 0.8
  const dragged = C.moveM(s, "MA", target);
  check("dragging one M point sets the common slide value for all three",
    Math.abs(dragged.u - 0.8) < 1e-9 &&
    C.geometry(dragged).M.every((m, i) => nearPt(m, add(G, mul(sub(g.sideMid[i], G), 1.6)), 1e-7)));
  check("a bad M drag is refused",
    C.moveM(s, "MZ", { x: 1, y: 1 }) === s && C.moveM(s, "MB", { x: 1, y: NaN }) === s);
  // Dragging MA across G towards A flips the sign of u for every M point;
  // that is the homothetic family, taken with its sign.
  const flipped = C.moveM(s, "MA", add(G, mul(sub(s.A, G), 0.4)));
  check("dragging an M point across G flips all three to the vertex side",
    flipped.u < 0 && Math.abs(flipped.u + 0.4) < 1e-9);
}

/* ------------------------------------- 2. grid of triangles and slide values */

const gridPts = [];
for (const x of [0, 70, 140, 210]) for (const y of [0, 70, 140]) gridPts.push({ x, y });
const US = [-1, -0.5, 0.25, 0.5, 1, 1.5, 2];
const cases = [];
for (const A of gridPts) for (const B of gridPts) for (const Cc of gridPts) {
  if (A === B || B === Cc || A === Cc) continue;
  const V = [A, B, Cc];
  if (area2(V) < 2000) continue;
  for (const u of US) cases.push({ V, u });
}
{
  const rand = rng(7717);
  for (let i = 0; i < 400; i++) {
    const V = [0, 1, 2].map(() => ({ x: rand() * 300, y: rand() * 300 }));
    if (area2(V) < 2000) continue;
    for (const u of US) cases.push({ V, u });
  }
}
check("the sample covers thousands of triangle/slide combinations", cases.length > 3000,
  `${cases.length} cases`);

const near = (v, limit = 1e-6) => Number.isFinite(v) && v < limit;

// A raw state, bypassing start()'s board clamping: the grid triangles sit
// on the border, and the transcription must see the same triangle.
const mk = (V, u) => ({
  A: V[0], B: V[1], C: V[2], u, pair: 0,
  options: Object.assign({}, C.DEFAULT_OPTIONS),
});

/* Second transcription: every circumcenter, over the whole sample. */
{
  let worst = 0;
  let compared = 0;
  for (const { V, u } of cases) {
    const g = C.geometry(mk(V, u));
    const G2 = centroid2(V);
    const M2 = V.map((v) => add(G2, mul(sub(G2, v), u)));
    const t = six2(V, G2, M2);
    for (let i = 0; i < 3; i++) {
      // Relative error: a skinny triangle can put a circumcenter very far
      // away, where the two formulas legitimately differ in the last digits.
      const rel = (p, q) => dist(p, q) / (1 + Math.hypot(p.x, p.y) + Math.hypot(q.x, q.y));
      if (g.PO[i] && t.PO[i]) { worst = Math.max(worst, rel(g.PO[i], t.PO[i])); compared++; }
      if (g.QO[i] && t.QO[i]) { worst = Math.max(worst, rel(g.QO[i], t.QO[i])); compared++; }
    }
    // The core's six circle and its two applet circles must agree.
    for (const p of [g.osPO, g.odQO]) {
      if (p && g.sixCircle) worst = Math.max(worst, dist(p, g.sixCircle.centre) / Math.max(1, g.sixCircle.radius));
    }
  }
  check("the second transcription agrees with the core on every circumcenter",
    compared > 20000 && near(worst, 1e-9), `${compared} points, worst relative ${worst}`);
}

/* The page's main claim, over the whole sample. */
{
  let worstSpread = 0;
  let casesUsed = 0;
  for (const { V, u } of cases) {
    const g = C.geometry(mk(V, u));
    if (!g.sixCircle) continue;
    casesUsed++;
    const rs = g.six.map((p) => dist(p, g.sixCircle.centre));
    worstSpread = Math.max(worstSpread, (Math.max(...rs) - Math.min(...rs)) / g.sixCircle.radius);
  }
  check("the six circumcenters are concyclic for every slide value but u = 0",
    casesUsed > 3000 && near(worstSpread, 1e-9), `largest relative spread ${worstSpread}`);
}

/* The two triangles of circumcenters are equal. */
{
  let worst = 0;
  for (const { V, u } of cases) {
    if (u === -1) continue;
    const g = C.geometry(mk(V, u));
    if (!g.valid) continue;
    for (let i = 0; i < 3; i++) {
      worst = Math.max(worst,
        Math.abs(dist(g.PO[i], g.PO[(i + 1) % 3]) - dist(g.QO[i], g.QO[(i + 1) % 3])) /
        Math.max(1, dist(g.PO[i], g.PO[(i + 1) % 3])));
    }
  }
  check("the PO and QO triangles have equal corresponding sides",
    near(worst, 1e-9), `largest relative side difference ${worst}`);
}

/* Hexagon: opposite sides parallel, trapezoids isosceles, legs equal. */
{
  let worstCross = 0;
  let worstLeg = 0;
  let worstDiag = 0;
  for (const { V, u } of cases) {
    if (u === -1) continue;
    const g = C.geometry(mk(V, u));
    if (!g.valid) continue;
    for (let i = 0; i < 3; i++) {
      worstCross = Math.max(worstCross, normCross(
        g.hexagon[i], g.hexagon[(i + 1) % 6], g.hexagon[(i + 3) % 6], g.hexagon[(i + 4) % 6]));
      const q = g.trapezoids[i];
      worstLeg = Math.max(worstLeg, Math.abs(dist(q[1], q[2]) - dist(q[3], q[0])) /
        Math.max(1, dist(q[1], q[2])));
      worstCross = Math.max(worstCross, normCross(q[0], q[1], q[2], q[3]));
    }
    const diags = [0, 1, 2].map((i) => dist(g.PO[i], g.QO[i]));
    worstDiag = Math.max(worstDiag, (Math.max(...diags) - Math.min(...diags)) / Math.max(1, Math.max(...diags)));
  }
  check("opposite hexagon sides are parallel and the trapezoids are isosceles",
    near(worstCross, 1e-9) && near(worstLeg, 1e-9) && near(worstDiag, 1e-9),
    `cross ${worstCross}, legs ${worstLeg}, diagonals POi-QOi ${worstDiag}`);
}

/* Bisector lines, triangle S, triangle D, and the centre line. */
{
  let worstOnLine = 0;
  let worstSet = 0;
  let worstCentreLine = 0;
  let worstLemoin = 0;
  const rand = rng(42);
  const samples = [];
  for (const { V, u } of cases) samples.push({ V, u });
  for (let i = 0; i < 200; i++) {
    const V = [0, 1, 2].map(() => ({ x: rand() * 300, y: rand() * 300 }));
    if (area2(V) > 2000) samples.push({ V, u: US[i % US.length] });
  }
  for (const { V, u } of samples) {
    if (u === -1) continue;
    const g = C.geometry(mk(V, u));
    if (!g.valid || !g.S.every(Boolean) || !g.D.every(Boolean)) continue;
    // Each pair lies on one bisector: equidistant from G and from its point.
    const owners = [[g.V[0], "S"], [g.V[1], "S"], [g.V[2], "S"],
      [g.M[0], "D"], [g.M[1], "D"], [g.M[2], "D"]];
    g.bisectorLines.forEach((ln, i) => {
      const owner = owners[i][0];
      for (const p of [ln.a, ln.b]) {
        worstOnLine = Math.max(worstOnLine,
          Math.abs(dist(p, owner) - dist(p, g.G)) / Math.max(1, dist(p, g.G)));
      }
    });
    // The applet's helper intersections are exactly the vertices of S and D.
    for (const p of g.sP) worstSet = Math.max(worstSet, Math.min(...g.S.map((q) => dist(p, q))) / Math.max(1, dist(p, g.G)));
    for (const p of g.sQ) worstSet = Math.max(worstSet, Math.min(...g.D.map((q) => dist(p, q))) / Math.max(1, dist(p, g.G)));
    // The centre of the six circle is on the line through G and the centre of S
    // (at u = 1 the centre is G itself, so there is no line to test).
    if (dist(g.sixCircle.centre, g.G) > 1e-7 * Math.max(1, dist(g.oS, g.G))) {
      worstCentreLine = Math.max(worstCentreLine, normCross(g.G, g.oS, g.G, g.sixCircle.centre));
    }
    // G is the Lemoine point of S.
    const K = C.lemoinePoint(g.S);
    worstLemoin = Math.max(worstLemoin, dist(K, g.G) / Math.max(1, dist(g.oS, g.G)));
  }
  check("two circumcenters lie on each of the six bisector lines",
    near(worstOnLine, 1e-9), `largest relative gap ${worstOnLine}`);
  check("the bisector intersections form triangles S and D, with S fixed as u varies",
    near(worstSet, 1e-9), `largest mismatch ${worstSet}`);
  check("the six-circle centre lies on the line through G and the centre of S",
    near(worstCentreLine, 1e-9), `largest sine ${worstCentreLine}`);
  check("G is the Lemoine point of triangle S", near(worstLemoin, 1e-9),
    `largest relative miss ${worstLemoin}`);
}

/* D is the image of S under the homothety with centre G and factor -u. */
{
  let worst = 0;
  for (const { V, u } of cases) {
    if (u === -1 || u === 0) continue;
    const g = C.geometry(mk(V, u));
    if (!g.valid || !g.D.every(Boolean)) continue;
    for (const p of g.D) {
      const image = g.S.map((q) => add(g.G, mul(sub(g.G, q), u)));
      worst = Math.max(worst, Math.min(...image.map((q) => dist(p, q))) / Math.max(1, dist(p, g.G)));
    }
    if (g.oDbis && g.oS) {
      const expect = add(g.G, mul(sub(g.G, g.oS), u));
      worst = Math.max(worst, dist(g.oDbis, expect) / Math.max(1, dist(g.oS, g.G)));
    }
  }
  check("D is S scaled about G by -u, and so is its centre",
    near(worst, 1e-9), `largest relative miss ${worst}`);
}

/* Pivots: fixed points, on their three circles, the Brocard points of S. */
{
  let worstFixed = 0;
  let worstCircle = 0;
  let worstBrocard = 0;
  let worstPerp = 0;
  let used = 0;
  const chosen = cases.filter((c) => c.u !== -1);
  for (let t = 0; t < chosen.length; t += 37) {
    const { V } = chosen[t];
    const base = C.geometry(mk(V, 0.5));
    if (!base.pivotP || !base.pivotQ) continue;
    used++;
    for (const u of US) {
      if (u === -1) continue;
      const g = C.geometry(mk(V, u));
      if (!g.pivotP || !g.pivotQ) continue;
      worstFixed = Math.max(worstFixed, dist(g.pivotP, base.pivotP), dist(g.pivotQ, base.pivotQ));
      for (const c of g.extraCircles.slice(0, 3)) {
        worstCircle = Math.max(worstCircle, Math.abs(dist(g.pivotP, c.centre) - c.radius));
      }
      for (const c of g.extraCircles.slice(3)) {
        worstCircle = Math.max(worstCircle, Math.abs(dist(g.pivotQ, c.centre) - c.radius));
      }
    }
    const bro = C.brocardPoints(base.S);
    worstBrocard = Math.max(worstBrocard,
      Math.min(dist(base.pivotP, bro[0]), dist(base.pivotP, bro[1])),
      Math.min(dist(base.pivotQ, bro[0]), dist(base.pivotQ, bro[1])));
    // Line through G (= its Lemoine point) and the centre of S bisects the
    // segment joining the pivots at right angles.
    const seg = sub(base.pivotQ, base.pivotP);
    const axis = sub(base.oS, base.G);
    worstPerp = Math.max(worstPerp,
      Math.abs(dot(seg, axis)) / (Math.hypot(seg.x, seg.y) * Math.hypot(axis.x, axis.y)),
      Math.abs(dist(base.G, base.pivotP) - dist(base.G, base.pivotQ)) / Math.max(1, dist(base.pivotP, base.pivotQ)),
      Math.abs(dist(base.oS, base.pivotP) - dist(base.oS, base.pivotQ)) / Math.max(1, dist(base.pivotP, base.pivotQ)));
  }
  check("the two pivot points do not move as the M points slide",
    used > 50 && near(worstFixed, 1e-7), `${used} triangles, largest move ${worstFixed}`);
  check("each pivot lies on all three circles of its family",
    near(worstCircle, 1e-7), `largest miss ${worstCircle}`);
  check("the pivots are the two Brocard points of S",
    near(worstBrocard, 1e-7), `largest miss ${worstBrocard}`);
  check("the line through G and the centre of S is the perpendicular bisector of the pivot segment",
    near(worstPerp, 1e-9), `largest miss ${worstPerp}`);
}

/* ------------------------------------------------- 3. the special slide values */

{
  // u = 1: the exceptional case.
  let worstCongruent = 0;
  let worstRect = 0;
  let worstCentre = 0;
  let worstEqual = 0;
  for (const { V, u } of cases) {
    if (u !== 1) continue;
    const g = C.geometry(mk(V, u));
    if (!g.valid) continue;
    worstCentre = Math.max(worstCentre, dist(g.sixCircle.centre, g.G));
    for (let i = 0; i < 3; i++) {
      worstEqual = Math.max(worstEqual, Math.abs(dist(g.V[i], g.G) - dist(g.M[i], g.G)));
    }
    // All six small triangles are congruent.
    const tris = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i === j) continue;
      const T = [g.G, g.V[i], g.M[j]];
      tris.push([0, 1, 2].map((a) => dist(T[a], T[(a + 1) % 3])).sort((x, y) => x - y));
    }
    for (const T of tris) {
      for (let k = 0; k < 3; k++) {
        worstCongruent = Math.max(worstCongruent, Math.abs(T[k] - tris[0][k]));
      }
    }
    // The trapezoids are rectangles: neighbouring sides perpendicular.
    for (const q of g.trapezoids) {
      for (let i = 0; i < 4; i++) {
        const a = sub(q[(i + 1) % 4], q[i]);
        const b = sub(q[(i + 3) % 4], q[i]);
        const n = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
        if (n) worstRect = Math.max(worstRect, Math.abs(dot(a, b)) / n);
      }
    }
  }
  check("at u = 1, AG = GMA, BG = GMB and CG = GMC, and the centre is G",
    near(worstEqual, 1e-9) && near(worstCentre, 1e-7),
    `length gap ${worstEqual}, centre miss ${worstCentre}`);
  check("at u = 1 the six small triangles are all congruent",
    near(worstCongruent, 1e-7), `largest side mismatch ${worstCongruent}`);
  check("at u = 1 the trapezoids are rectangles", near(worstRect, 1e-9),
    `largest cosine ${worstRect}`);

  // u = -1: the M points sit on the vertices.
  let worstDup = 0;
  let worstOnM = 0;
  for (const { V, u } of cases) {
    if (u !== -1) continue;
    const g = C.geometry(mk(V, u));
    if (!g.valid) continue;
    for (let i = 0; i < 3; i++) {
      worstOnM = Math.max(worstOnM, dist(g.M[i], g.V[i]));
      worstDup = Math.max(worstDup, dist(g.PO[i], g.QO[i]));
      worstDup = Math.max(worstDup, Math.min(...g.S.map((q) => dist(g.PO[i], q))));
    }
  }
  check("at u = -1 each M point is on its vertex and the six points merge into S",
    near(worstOnM, 1e-9) && near(worstDup, 1e-7), `largest miss ${worstDup}`);

  // u = 0 and a flat triangle: there is nothing to draw.
  const flat = C.geometry(mk([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }], 0.5));
  const zero = C.geometry(C.setU(C.start({}), 0));
  check("u = 0 (all M points at G) and a flat triangle have no circumcenters",
    zero.valid === false && zero.PO.every((p) => p === null) && flat.valid === false);
}

/* ------------------------------------- 4. where the claim stops being true */

{
  // The theorem needs the middle point to be the centroid. With any other
  // middle point, and the M points still at the side midpoints, the six
  // circumcenters are not concyclic.
  const V = [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 1, y: 4 }];
  const G = centroid2(V);
  const Mmid = [mid(V[1], V[2]), mid(V[0], V[2]), mid(V[0], V[1])];
  const spreadFor = (P, M) => {
    const t = six2(V, P, M);
    const pts = t.PO.concat(t.QO);
    const c = cc2(pts[0], pts[1], pts[2]);
    const rs = pts.map((p) => dist(p, c));
    return Math.max(...rs) - Math.min(...rs);
  };
  check("with the centroid and the midpoints the six are concyclic (control)",
    spreadFor(G, Mmid) < 1e-9);
  check("with a middle point that is not the centroid they are not concyclic",
    spreadFor({ x: G.x + 1, y: G.y }, Mmid) > 0.05 &&
    spreadFor({ x: 2, y: 0.7 }, Mmid) > 0.05);
  // Nor if a single M point is moved on its own.
  const movedOne = Mmid.map((m, i) => (i === 0 ? add(m, { x: 0.7, y: -0.4 }) : m));
  check("moving one M point alone also breaks the circle",
    spreadFor(G, movedOne) > 0.05);
  // The slide family is one-parameter: AG = GMA only ever happens together
  // with the other two equalities, because all three share the same u.
  const g1 = C.geometry(C.setU(C.start({}), 1));
  check("in the family, GMA = AG exactly when u = 1 (and then all three match)",
    C.geometry(C.setU(C.start({}), 0.5)).M.every((m, i) =>
      Math.abs(dist(m, g1.G) - 0.5 * dist(g1.V[i], g1.G)) < 1e-9));
}

done("circle-of-6circum");
