#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-tangent-circles-in-para/two-tangent-circles-in-para-core.js.
 *
 *   node porting/check-two-tangent-circles-in-para.mjs
 *
 * The picture is a droodle: ABCD is a parallelogram, O is the centre of a
 * circle inscribed in angle BAD, T is where that circle last meets the
 * diagonal AC, and Q — where the line OT meets the bisector at C — is the
 * centre of the circle inscribed in angle BCD. First the rules of the
 * picture (reflected corners with level sides, O restricted to its
 * bisector with a signed coefficient, the names toggle, reset and the
 * degenerate refusals) are checked. Then a second, literal transcription
 * of the applet's Compute, ComputeO, ComputeCoef, FindAngleBisector,
 * Intersect, NearestPoint and DrawLine is compared with the core over a
 * grid of parallelograms and coefficients. Finally every claim made for
 * the picture is tested over all of them: the second circle passes through
 * T (QT equals its radius) so the circles touch at T, T lies between A and
 * C, the touching is external with OQ = rO + rQ, AO/CQ = AT/TC, the signed
 * sum AO + CQ equals ((a+b) - 2*sqrt(ab)*sin(h))/cos(h), and the vector OQ
 * keeps its direction and length as O slides — for every parallelogram in
 * the grid, horizontal-sided or not.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-tangent-circles-in-para/two-tangent-circles-in-para-core.js", "TwoTangentCirclesInParaCore");
const pt = (x, y) => ({ x, y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const samePt = (a, b, eps = 1e-7) => near(a.x, b.x, eps) && near(a.y, b.y, eps);
const lerp = (a, b, t) => pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the opening A", s.A, pt(125, 225));
  equal("the opening B", s.B, pt(313, 225));
  equal("the opening C", s.C, pt(275, 75));
  equal("the opening D", s.D, pt(87, 75));
  check("the opening coefficient is 0.3 and names start shown",
    s.coef === 0.3 && s.showNames === true);
  check("the opening corners form a parallelogram about the centre",
    near(s.A.x + s.C.x, s.B.x + s.D.x) && near(s.A.y + s.C.y, s.B.y + s.D.y));
  check("an illustration has no result before it is explored", C.result(s) === null);
  check("the draggable handles are A, B, C, D and O (Q is worked out)",
    C.legalMoves(s).map((m) => m.name || m.type).join(",") === "A,B,C,D,O,names,reset");

  const g = C.compute(s);
  check("the opening drawing is not degenerate", g.ok && !!g.Q && !!g.T);
  check("the opening T lies on AC, nearer C than A",
    g.paramT > 0.6 && g.paramT < 0.62);
  check("the opening circles touch at T (QT is the second radius)",
    near(dist(g.Q, g.T), g.rQ, 1e-8) && near(dist(g.O, g.T), g.rO, 1e-8));
  check("the status says the circles touch at T", /touch at T/.test(C.describe(s)));

  check("an unknown move is refused", C.move(s, { type: "point", name: "Q", point: pt(1, 1) }) === null);
  check("an unknown move type is refused", C.move(s, { type: "nonesuch" }) === null);
  check("a non-numeric pointer is refused",
    C.move(s, { type: "point", name: "A", point: pt(NaN, 1) }) === null &&
    C.move(s, { type: "point", name: "O", point: null }) === null);
  check("dragging A reflects C and keeps AB level", (() => {
    const m = C.move(s, { type: "point", name: "A", point: pt(150, 235) });
    return m && near(m.A.x, 150) && near(m.A.y, 235) &&
      near(m.C.x, 250) && near(m.C.y, 65) &&
      near(m.B.y, m.A.y) && near(m.D.y, m.C.y) && m.explored === true;
  })());
  check("dragging B reflects D and keeps the sides level", (() => {
    const m = C.move(s, { type: "point", name: "B", point: pt(300, 215) });
    return m && near(m.B.x, 300) && near(m.B.y, 215) &&
      near(m.D.x, 100) && near(m.D.y, 85) && near(m.A.y, m.B.y);
  })());
  check("dragging C reflects A", (() => {
    const m = C.move(s, { type: "point", name: "C", point: pt(290, 90) });
    return m && m.A.x === 110 && m.A.y === 210 && m.B.y === m.A.y;
  })());
  check("dragging D reflects B", (() => {
    const m = C.move(s, { type: "point", name: "D", point: pt(80, 80) });
    return m && m.B.x === 320 && m.B.y === 220 && m.C.y === m.D.y;
  })());
  check("dragging O puts it on the A-bisector", (() => {
    const m = C.move(s, { type: "point", name: "O", point: pt(300, 100) });
    if (!m) return false;
    const gm = C.compute(m);
    return gm.ok && Math.abs(C.cross(m.A, gm.meetO, gm.O)) < 1e-7 &&
      m.coef >= C.COEF_MIN && m.coef <= C.COEF_MAX && C.result(m) === "done";
  })());
  check("dragging O onto A stops at the coefficient limit", (() => {
    const m = C.move(s, { type: "point", name: "O", point: pt(s.A.x, s.A.y) });
    return m && m.coef === C.COEF_MAX;
  })());
  check("dragging O past the meet point keeps it there (signed coefficient)", (() => {
    const meet = C.bisectorMeet(s.A, s.D, s.B);
    const beyond = pt(meet.x + (meet.x - s.A.x) * 0.25, meet.y + (meet.y - s.A.y) * 0.25);
    const m = C.move(s, { type: "point", name: "O", point: beyond });
    if (!m || !(m.coef < 0)) return false;
    const gm = C.compute(m);
    return gm.O && dist(gm.O, meet) > 1 && near(gm.O.x, beyond.x, 1e-6);
  })());
  check("centreFromPoint refuses a non-numeric point",
    C.centreFromPoint(s, pt(NaN, 5)) === null);
  check("the names toggle works both ways", (() => {
    const off = C.move(s, { type: "names" });
    return off && off.showNames === false &&
      C.move(off, { type: "names" }).showNames === true;
  })());
  check("reset restores the drawing but keeps the names setting", (() => {
    const moved = C.move(C.move(s, { type: "names" }),
      { type: "point", name: "C", point: pt(290, 90) });
    const r = C.move(moved, { type: "reset" });
    return r.A.x === 125 && r.C.x === 275 && r.coef === 0.3 &&
      r.showNames === false && r.explored === true && r.moves === moved.moves + 1;
  })());
  check("a collapsed parallelogram is reported, not drawn", (() => {
    const bad = C.start({
      A: pt(100, 200), B: pt(100, 200), C: pt(300, 100), D: pt(300, 100),
    });
    return !C.compute(bad).ok && /away from corner A/.test(C.describe(bad));
  })());
  check("O exactly at A (coefficient 1) is the applet's degenerate case", (() => {
    const bad = Object.assign({}, s, { coef: 1 });
    return !C.compute(bad).ok;
  })());
}

/* ------------------------- 2. a literal second transcription of the applet */

/* GeoSDoub.Intersect(p1,p2,p3,p4): NaN when |determinant| < 1. */
function apIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y;
  const b1 = p2.x - p1.x;
  const c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y;
  const b2 = p4.x - p3.x;
  const c2 = p3.x * p4.y - p3.y * p4.x;
  const d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / d, (c1 * a2 - c2 * a1) / d);
}

/* GeoSDoub.NearestPoint(p, a, b): the bytecode's guard is SqDist(a,p) < 0.1. */
function apNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return pt(p.x, p.y);
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}

/* GeoSDoub.ComputeAngle(vertex, p, q) by the cosine rule, FindOrientation
 * by the sign of its cross product, and Rotate about the vertex. */
function apAngle(v, p, q) {
  const c = ((p.x - v.x) ** 2 + (p.y - v.y) ** 2 +
    (q.x - v.x) ** 2 + (q.y - v.y) ** 2 -
    (p.x - q.x) ** 2 - (p.y - q.y) ** 2) /
    (2 * dist(v, p) * dist(v, q));
  return Math.acos(Math.max(-1, Math.min(1, c)));
}
function apOrientation(a, b, c) {
  const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return cross > 0 ? 1 : -1;
}
function apRotate(a, b, ang, orient) {
  const co = Math.cos(ang), si = Math.sin(ang);
  return pt(a.x + co * (b.x - a.x) - orient * si * (b.y - a.y),
    a.y + orient * si * (b.x - a.x) + co * (b.y - a.y));
}

/* GeoSDoub.FindAngleBisector: rotate one side by half the angle, then cut
 * the opposite side. */
function apBisectorFoot(v, p, q) {
  const turned = apRotate(v, p, apAngle(v, p, q) / 2, apOrientation(v, p, q));
  return apIntersect(v, turned, p, q);
}

/* GeoSDoub.Intersect(DoubCircle, DoubLine), by substitution this time:
 * the line through a and b is a + t*(b-a); solve for t. */
function apLineCircle(center, r, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const fx = a.x - center.x, fy = a.y - center.y;
  const qa = dx * dx + dy * dy;
  const qb = 2 * (fx * dx + fy * dy);
  const qc = fx * fx + fy * fy - r * r;
  const disc = qb * qb - 4 * qa * qc;
  if (disc < 0) return [];
  const root = Math.sqrt(disc);
  const t1 = (-qb - root) / (2 * qa), t2 = (-qb + root) / (2 * qa);
  return [pt(a.x + t1 * dx, a.y + t1 * dy), pt(a.x + t2 * dx, a.y + t2 * dy)];
}

/* InsideTest.IsInside(p, a, b) and the canvas DrawLine extremes. */
function apInside(p, a, b) {
  return (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
}
function apSegment(O, Q, T) {
  if (apInside(Q, O, T)) return [O, T];
  if (apInside(T, O, Q)) return [O, Q];
  return [Q, T];
}

/* Canvas.ComputeOnBisector and Compute, including the dist(A,O) < 1 guard,
 * the farthest-from-A choice of T and Q as the meeting of line OT with the
 * C-bisector. */
function apCompute(s) {
  const meetO = apBisectorFoot(s.A, s.D, s.B);
  const O = pt(s.coef * s.A.x + (1 - s.coef) * meetO.x,
    s.coef * s.A.y + (1 - s.coef) * meetO.y);
  if (dist(s.A, O) < 1) return null;
  const rO = dist(O, apNearest(O, s.A, s.B));
  const hits = apLineCircle(O, rO, s.A, s.C);
  if (!hits.length) return null;
  const d0 = dist(s.A, hits[0]), d1 = dist(s.A, hits[1]);
  const T = d0 <= d1 ? hits[1] : hits[0];
  const footC = apBisectorFoot(s.C, s.B, s.D);
  const Q = apIntersect(O, T, s.C, footC);
  if (!Number.isFinite(Q.x)) return null;
  const rQ = dist(Q, apNearest(Q, s.C, s.D));
  return { O, Q, T, rO, rQ, meetO, seg: apSegment(O, Q, T) };
}

/* Parallelograms the applet can show: half-base w, slant s, half-height h
 * about the board centre, at six coefficients; then random ones. */
function drawing(w, s, h, coef) {
  return C.start({
    A: pt(200 - w, 150 + h), B: pt(200 + w + s, 150 + h),
    C: pt(200 + w, 150 - h), D: pt(200 - w - s, 150 - h), coef,
  });
}
const COEFS = [0.05, 0.2, 0.3, 0.5, 0.7, 0.9];
const drawings = [];
const shapes = [];
for (const w of [60, 90, 110]) {
  for (const s of [-60, -30, 0, 30, 60]) {
    for (const h of [50, 80, 110]) {
      shapes.push([w, s, h]);
      for (const coef of COEFS) drawings.push(drawing(w, s, h, coef));
    }
  }
}
const rand = rng(20261210);
const randomShapes = [];
for (let i = 0; i < 40; i++) {
  randomShapes.push([60 + rand() * 50, -60 + rand() * 120, 50 + rand() * 60]);
}
for (const [w, s, h] of randomShapes) {
  for (const coef of COEFS) drawings.push(drawing(w, s, h, coef));
}

/* Parallelograms whose horizontal sides are not horizontal at all: the
 * claim is made for parallelograms generally, so test it there too. */
const generalDrawings = [];
for (const [ux, uy] of [[200, -30], [170, 50], [150, -70], [220, 20]]) {
  for (const [vx, vy] of [[-40, -120], [30, -140], [-70, -100], [10, -160]]) {
    const A = pt(190, 230), B = pt(A.x + ux, A.y + uy);
    const D = pt(A.x + vx, A.y + vy), Cc = pt(B.x + vx, B.y + vy);
    if (Cc.x > 392 || Cc.y < 8 || D.x < 8 || B.x > 392) continue;
    for (const coef of [0.1, 0.3, 0.55, 0.8]) {
      generalDrawings.push(C.start({ A, B, C: Cc, D, coef }));
    }
  }
}

{
  let usable = 0, badO = 0, badQT = 0, badSeg = 0, badGuard = 0, rhombus = 0;
  for (const s of drawings.concat(generalDrawings)) {
    const core = C.compute(s), app = apCompute(s);
    /* A rhombus (|AB| = |AD|) puts both bisectors on the diagonal itself:
     * the two lines whose meeting defines Q coincide, so the applet's
     * Intersect has nothing to return. The core completes Q by the
     * homothety at T instead; those drawings are checked in section 3. */
    if (near(dist(s.A, s.B), dist(s.A, s.D), 1e-12)) { rhombus++; continue; }
    if (!core.ok || !app) { badGuard++; continue; }
    usable++;
    if (!samePt(core.O, app.O, 1e-6) || !near(core.rO, app.rO, 1e-6)) badO++;
    if (!samePt(core.Q, app.Q, 1e-6) || !samePt(core.T, app.T, 1e-6) ||
        !near(core.rQ, app.rQ, 1e-6)) badQT++;
    if (!samePt(core.segA, app.seg[0], 1e-6) || !samePt(core.segB, app.seg[1], 1e-6)) badSeg++;
  }
  check(`${rhombus} rhombus drawings set aside here (coincident bisectors, see section 3)`,
    rhombus > 0 && rhombus < 20);
  check(`${usable} drawings: guards agree with the applet's Compute`, badGuard === 0, `${badGuard} wrong`);
  check(`${usable} drawings: O and its radius match ComputeOnBisector`, badO === 0, `${badO} wrong`);
  check(`${usable} drawings: Q, T and the second radius match Compute`, badQT === 0, `${badQT} wrong`);
  check(`${usable} drawings: the drawn centre segment matches DrawLine`, badSeg === 0, `${badSeg} wrong`);

  /* The small helpers themselves, at the applet's own guard edges. */
  check("parallel lines: the core returns null, the transcription NaN",
    C.lineIntersection(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)) === null &&
    Number.isNaN(apIntersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x));
  check("NearestPoint returns p itself inside the 0.1 guard",
    samePt(C.nearestPoint(pt(1, 1), pt(1.05, 1.05), pt(90, 4)), pt(1, 1)) &&
    samePt(apNearest(pt(1, 1), pt(1.05, 1.05), pt(90, 4)), pt(1, 1)));
  check("FindAngleBisector (rotate) and bisectorMeet (unit sum) agree", (() => {
    const v = pt(120, 210), p = pt(320, 180), q = pt(80, 90);
    return samePt(apBisectorFoot(v, p, q), C.bisectorMeet(v, p, q), 1e-8);
  })());
  check("IsInside counts the endpoints as inside",
    C.isInside(pt(5, 0), pt(0, 0), pt(10, 0)) && C.isInside(pt(0, 0), pt(0, 0), pt(10, 0)) &&
    !C.isInside(pt(15, 0), pt(0, 0), pt(10, 0)));
}

/* ----------------------------------- 3. every claim the page makes */

{
  const all = drawings.concat(generalDrawings);
  let badTouch = 0, badSegment = 0, badExternal = 0, badRatio = 0, badK = 0, badRadius = 0;
  let badParallelBis = 0, checked = 0;
  for (const s of all) {
    const g = C.compute(s);
    if (!g.ok) continue;
    checked++;
    const scale = Math.max(1, dist(s.A, s.C));
    const eps = 1e-8 * scale;
    /* The second circle passes through T and shares the line OT: tangent. */
    if (Math.abs(g.tangentResidual) > eps ||
        Math.abs(g.collinearResidual) > eps * scale ||
        !near(dist(g.O, g.T), g.rO, eps)) badTouch++;
    /* T is between A and C for these coefficients. */
    if (!(g.paramT > 0 && g.paramT < 1)) badSegment++;
    /* External tangency: OQ is the sum of the radii. */
    if (!near(g.dOQ, g.sumR, eps)) badExternal++;
    /* AO/CQ = AT/TC, and rO*(1-lambda) = rQ*lambda. */
    const lam = g.paramT;
    if (!near(g.AO / g.CQ, lam / (1 - lam), 1e-8) ||
        !near(g.rO * (1 - lam), g.rQ * lam, eps)) badRatio++;
    /* Signed AO + CQ is the closed form in the side lengths. */
    if (!near(g.signedSum, g.kTheory, 1e-7 * Math.max(1, Math.abs(g.kTheory)))) badK++;
    /* The two bisectors are parallel. */
    const dirA = C.sub(g.meetO, s.A), dirC = C.sub(g.meetQ, s.C);
    const crossN = Math.abs(dirA.x * dirC.y - dirA.y * dirC.x) /
      (Math.hypot(dirA.x, dirA.y) * Math.hypot(dirC.x, dirC.y));
    if (crossN > 1e-12) badParallelBis++;
    if (!near(g.rO + g.rQ, g.dOQ, eps)) badRadius++;
  }
  check(`${checked} drawings: the second circle passes through T, tangent there`,
    badTouch === 0, `${badTouch} wrong`);
  check(`${checked} drawings: T lies between A and C on the diagonal`,
    badSegment === 0, `${badSegment} wrong`);
  check(`${checked} drawings: the touch is external, OQ = rO + rQ`,
    badExternal === 0 && badRadius === 0, `${badExternal} wrong`);
  check(`${checked} drawings: AO/CQ = AT/TC and rO*(1-lambda) = rQ*lambda`,
    badRatio === 0, `${badRatio} wrong`);
  check(`${checked} drawings: signed AO + CQ = ((a+b) - 2*sqrt(ab)*sin(h))/cos(h)`,
    badK === 0, `${badK} wrong`);
  check(`${checked} drawings: the bisectors at A and C are parallel`,
    badParallelBis === 0, `${badParallelBis} wrong`);
  check(`${generalDrawings.length} drawings use non-horizontal parallelograms`,
    generalDrawings.length > 20);
  check("a rhombus (square grid shape): Q by homothety, circles still tangent at T", (() => {
    let n = 0;
    for (const coef of COEFS) {
      const g = C.compute(drawing(110, 0, 110, coef));
      if (!g.ok || Math.abs(g.tangentResidual) > 1e-7 * dist(g.A, g.C) ||
          !(g.paramT > 0 && g.paramT < 1)) return false;
      n++;
    }
    return n === COEFS.length;
  })());

  /* Fixed parallelogram, O sliding: the vector OQ does not move at all. */
  let badVec = 0, slides = 0;
  const slideSets = shapes.map(([w, s, h]) => COEFS.map((coef) => drawing(w, s, h, coef)))
    .concat(generalDrawings.reduce((acc, cur, i) => {
      const k = Math.floor(i / 4);
      (acc[k] = acc[k] || []).push(cur);
      return acc;
    }, []));
  for (const set of slideSets) {
    const vecs = set.map((s) => {
      const g = C.compute(s);
      return g.ok ? C.sub(g.Q, g.O) : null;
    }).filter(Boolean);
    if (vecs.length < 2) continue;
    slides++;
    const spread = (vals) => Math.max(...vals) - Math.min(...vals);
    if (spread(vecs.map((v) => v.x)) > 1e-7 || spread(vecs.map((v) => v.y)) > 1e-7) badVec++;
  }
  check(`${slides} fixed parallelograms: OQ keeps its vector as O slides`, badVec === 0, `${badVec} wrong`);

  /* The signed sum stays put even with O past the meet point, where the
   * touch turns internal: QT still equals the second radius. */
  let badSigned = 0, badInternal = 0;
  for (const [w, s, h] of shapes.slice(0, 12)) {
    for (const coef of [-0.3, -0.15, 0, 0.3, 0.8]) {
      const g = C.compute(drawing(w, s, h, coef));
      if (!g.ok) continue;
      if (!near(g.signedSum, g.kTheory, 1e-7 * Math.max(1, Math.abs(g.kTheory)))) badSigned++;
      if (Math.abs(g.tangentResidual) > 1e-7 * dist(g.A, g.C)) badInternal++;
    }
  }
  check("signed AO + CQ keeps the closed form for coefficients past the meet point",
    badSigned === 0, `${badSigned} wrong`);
  check("QT still equals the second radius past the meet point (internal touch)",
    badInternal === 0, `${badInternal} wrong`);

  /* Where T can be: sliding the coefficient from one end to the other
   * moves T along the whole diagonal, and at the midpoint the radii meet. */
  check("at the midpoint of AC the radii are equal", (() => {
    const s0 = C.start({});
    let lo = 0.01, hi = 0.99, atLo = C.compute(Object.assign({}, s0, { coef: lo }));
    if (!atLo.ok) return false;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const gm = C.compute(Object.assign({}, s0, { coef: mid }));
      if (!gm.ok) return false;
      if (gm.paramT > 0.5) lo = mid; else hi = mid;
    }
    const g = C.compute(Object.assign({}, s0, { coef: (lo + hi) / 2 }));
    return g.ok && Math.abs(g.paramT - 0.5) < 1e-6 &&
      near(g.rO, g.rQ, 1e-6 * g.rO);
  })());
  check("the ends of the slide: T nears A with a tiny first circle, nears C with a tiny second", (() => {
    const s0 = C.start({});
    const nearA = C.compute(Object.assign({}, s0, { coef: 0.98 }));
    const nearC = C.compute(Object.assign({}, s0, { coef: 0.02 }));
    return nearA.ok && nearC.ok &&
      nearA.paramT < 0.05 && nearA.rO < 10 && nearA.rQ > 50 &&
      nearC.paramT > 0.8 && nearC.rQ < 25 && nearC.rO > 50;
  })());
  check("a coefficient past the meet point slides T past C and describe says so", (() => {
    const s0 = C.start({});
    const g = C.compute(Object.assign({}, s0, { coef: -0.3 }));
    return g.ok && g.paramT > 1 && /past the end of the diagonal/.test(
      C.describe(Object.assign({}, s0, { coef: -0.3, explored: true })));
  })());
}

done("two-tangent-circles-in-para");
