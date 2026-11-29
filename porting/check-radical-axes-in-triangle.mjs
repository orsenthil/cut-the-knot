#!/usr/bin/env node
"use strict";

/*
 * Logic test for radical-axes-in-triangle/radical-axes-in-triangle-core.js.
 *
 *   node porting/check-radical-axes-in-triangle.mjs
 *
 * 1. The applet's opening positions, its four handles, its parameter rides and
 *    its two checkboxes, including the Reset button this port adds.
 * 2. The page's claims over thousands of triangles and positions of P: Q lies
 *    on the circumcircle, the two tangent-chord angles, the supplementary
 *    angles, P-Q-X collinearity, CX || AB, the fixed point X, and X as the
 *    second meeting of the parallel through C with the circumcircle.
 * 3. A second transcription of Compute, GetCircle, Perp, Other,
 *    GetCircumcircle and both Intersect routines, compared with the core over
 *    the whole range of random positions, plus the applet's edge cases.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("radical-axes-in-triangle/radical-axes-in-triangle-core.js", "RadicalAxesInTriangleCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const finiteP = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const pointOK = (p, q, tol) =>
  (!finiteP(p) && !finiteP(q)) || (finiteP(p) && finiteP(q) && dist(p, q) <= tol);
const angle = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b) || 1))));
};
/** Perpendicular distance of p from the infinite line through a and b. */
const offLine = (p, a, b) => Math.abs(cross(sub(p, a), sub(b, a))) / (dist(a, b) || 1);

const next = rng(20261128);
const rnd = () => next();
const rndPoint = () => ({ x: 8 + rnd() * (C.WIDTH - 16), y: 8 + rnd() * (C.HEIGHT - 16) });
const stateOf = (A, B, Cc, t) => ({
  A: A, B: B, C: Cc,
  P: { x: t * A.x + (1 - t) * B.x, y: t * A.y + (1 - t) * B.y },
  coefP: t, showNames: true, showHint: true, moves: 0,
});

/* ---------------------- a second, bytecode-literal transcription of Compute */

/** Perp(p,q) from RadicalAxesInTriangleCanvas: p + rotate90(q-p). */
function appletPerp(p, q) {
  return { x: p.x + (q.y - p.y), y: p.y - (q.x - p.x) };
}

/** GeoSDoub.Intersect(DoubPoint x4), with its |det| < 1 NaN result. */
function appletIntersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

/** GetCircle(p,q,r): centre = perpendicular bisector of pq ^ perp at p to pr. */
function appletGetCircle(p, q, r) {
  const mid = { x: (p.x + q.x) / 2.0, y: (p.y + q.y) / 2.0 };
  const centre = appletIntersect(mid, appletPerp(mid, p), p, appletPerp(p, r));
  return { centre: centre, radius: (dist(centre, p) + dist(centre, q)) / 2.0 };
}

/** Other(DoubPoint[], ref): index 0 unless it is within one pixel of ref. */
function appletOther(points, ref) {
  if (!points) return { x: NaN, y: NaN };
  if (dist(points[0], ref) < 1) return points[1];
  return points[0];
}

/** GeoSDoub.IntersectCirclesX / IntersectCirclesY as written in the bytecode. */
function appletCircleCrossings(ca, cb) {
  if (Math.abs(ca.centre.x - cb.centre.x) > 1) {
    const m = -(ca.centre.y - cb.centre.y) / (ca.centre.x - cb.centre.x);
    const k = (ca.centre.x ** 2 - cb.centre.x ** 2 + ca.centre.y ** 2 - cb.centre.y ** 2 -
      ca.radius ** 2 + cb.radius ** 2) / 2 / (ca.centre.x - cb.centre.x);
    const u = k - ca.centre.x;
    const bb = m * u - ca.centre.y, cc = u * u + ca.centre.y ** 2 - ca.radius ** 2;
    const dd = bb * bb - (m * m + 1) * cc;
    if (dd < 0) return null;
    const s = Math.sqrt(dd);
    return [
      { x: m * (-bb + s) / (m * m + 1) + k, y: (-bb + s) / (m * m + 1) },
      { x: m * (-bb - s) / (m * m + 1) + k, y: (-bb - s) / (m * m + 1) },
    ];
  }
  if (Math.abs(ca.centre.y - cb.centre.y) > 1) {
    const m = -(ca.centre.x - cb.centre.x) / (ca.centre.y - cb.centre.y);
    const k = (ca.centre.x ** 2 - cb.centre.x ** 2 + ca.centre.y ** 2 - cb.centre.y ** 2 -
      ca.radius ** 2 + cb.radius ** 2) / 2 / (ca.centre.y - cb.centre.y);
    const u = k - ca.centre.y;
    const bb = m * u - ca.centre.x, cc = u * u + ca.centre.x ** 2 - ca.radius ** 2;
    const dd = bb * bb - (m * m + 1) * cc;
    if (dd < 0) return null;
    const s = Math.sqrt(dd);
    return [
      { x: (-bb + s) / (m * m + 1), y: m * (-bb + s) / (m * m + 1) + k },
      { x: (-bb - s) / (m * m + 1), y: m * (-bb - s) / (m * m + 1) + k },
    ];
  }
  return [ca.centre, ca.centre];
}

function appletCircumcircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const centre = appletIntersect(m1, appletPerp(m1, a), m2, appletPerp(m2, b));
  return {
    centre: centre,
    radius: (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3.0,
  };
}

/** GeoSDoub.IntersectX / IntersectY of a DoubLine and a DoubCircle. */
function appletLineCrossings(p, q, circle) {
  if (Math.abs(p.y - q.y) > 1) {
    const m = (p.x - q.x) / (p.y - q.y), k = q.x - m * q.y;
    const A = m * m + 1, bb = m * (k - circle.centre.x) - circle.centre.y;
    const cc = (k - circle.centre.x) ** 2 + circle.centre.y ** 2 - circle.radius ** 2;
    const dd = bb * bb - A * cc;
    if (dd < 0) return null;
    const s = Math.sqrt(dd);
    return [
      { x: m * (-bb + s) / A + k, y: (-bb + s) / A },
      { x: m * (-bb - s) / A + k, y: (-bb - s) / A },
    ];
  }
  if (Math.abs(p.x - q.x) > 1) {
    const m = (p.y - q.y) / (p.x - q.x), k = q.y - m * q.x;
    const A = m * m + 1, bb = m * (k - circle.centre.y) - circle.centre.x;
    const cc = (k - circle.centre.y) ** 2 + circle.centre.x ** 2 - circle.radius ** 2;
    const dd = bb * bb - A * cc;
    if (dd < 0) return null;
    const s = Math.sqrt(dd);
    return [
      { x: (-bb + s) / A, y: m * (-bb + s) / A + k },
      { x: (-bb - s) / A, y: m * (-bb - s) / A + k },
    ];
  }
  return null;
}

/** DoubCircle.Tangent(p), the quarter turn around p used when X is near C. */
function appletTangent(p, circle) {
  if (Math.abs(dist(circle.centre, p) - circle.radius) > 1) return null;
  return { x: p.x + circle.centre.y - p.y, y: p.y - circle.centre.x + p.x };
}

function appletCompute(state) {
  const { A, B, C: Cc, P } = state;
  if (dist(P, A) < 2 || dist(P, B) < 2 || dot(sub(P, A), sub(P, B)) > 0) {
    return { noDraw: true };
  }
  try {
    const circleA = appletGetCircle(A, P, Cc);
    const circleB = appletGetCircle(B, P, Cc);
    const Q = appletOther(appletCircleCrossings(circleA, circleB), P);
    if (!finiteP(Q)) return { noDraw: true };
    const fallbackPQ = dist(P, Q) < 1;
    const line = fallbackPQ ? [P, appletPerp(P, A)] : [P, Q];
    const circleQ = appletCircumcircle(A, B, Q);
    const X = appletOther(appletLineCrossings(line[0], line[1], circleQ), Q);
    if (!finiteP(X)) return { noDraw: true };
    const fallbackCX = dist(Cc, X) <= 1;
    const tp = fallbackCX ? appletTangent(Cc, circleQ) : null;
    if (fallbackCX && !tp) return { noDraw: true };
    return {
      noDraw: false, circleA: circleA, circleB: circleB, circleQ: circleQ,
      Q: Q, X: X, line: line, cx: fallbackCX ? [Cc, tp] : [Cc, X],
      fallbackPQ: fallbackPQ, fallbackCX: fallbackCX,
    };
  } catch (e) {
    return { noDraw: true };
  }
}

/* ---------------------------------------------------- 1. the opening picture */

{
  const s = C.start();
  check("opening A is at one fifth across and down", s.A.x === 450 / 5 && s.A.y === 450 / 5);
  check("opening B is at mid width, one fifth up from the bottom",
    s.B.x === 225 && s.B.y === C.HEIGHT - C.HEIGHT / 5);
  check("opening C is at four fifths across, 1.5 fifths down",
    s.C.x === 360 && Math.abs(s.C.y - 1.5 * C.HEIGHT / 5) < 1e-12);
  check("opening P rides AB at coefP = 0.7",
    s.coefP === 0.7 && pointOK(s.P, C.lerp(s.A, s.B, 0.7), 1e-12));
  check("both applet checkboxes start on and nothing is explored",
    s.showNames === true && s.showHint === true && C.result(s) === null);
  check("the four draggable points and the three controls are the legal moves",
    JSON.stringify(C.legalMoves(s)) === JSON.stringify(["A", "B", "C", "P", "names", "hint", "reset"]));
}

/* ----------------------------------- 2. dragging, the parameter and the options */

{
  const s = C.start();
  const mA = C.move(s, { type: "point", name: "A", point: { x: 60, y: 70 } });
  check("dragging A keeps P at the same fraction of AB",
    mA.A.x === 60 && mA.coefP === s.coefP && pointOK(mA.P, C.lerp(mA.A, mA.B, 0.7), 1e-12));
  const mB = C.move(s, { type: "point", name: "B", point: { x: 300, y: 250 } });
  check("dragging B keeps P at the same fraction of AB",
    mB.B.x === 300 && pointOK(mB.P, C.lerp(mB.A, mB.B, 0.7), 1e-12));
  const target = { x: 150, y: 200 };
  const mP = C.move(s, { type: "point", name: "P", point: target });
  check("dragging P projects onto AB and updates coefP exactly",
    pointOK(mP.P, { x: 176.025, y: 172.5675 }, 1e-6) ||
      offLine(mP.P, s.A, s.B) < 1e-9 &&
      Math.abs(mP.coefP - C.coefficient(s.A, s.B, target)) < 1e-12);
  const mC = C.move(s, { type: "point", name: "C", point: { x: 400, y: 100 } });
  check("dragging C leaves A, B, P and coefP alone",
    mC.C.x === 400 && mC.A.x === s.A.x && pointOK(mC.P, s.P, 1e-12) && mC.coefP === s.coefP);
  const outside = C.move(s, { type: "point", name: "C", point: { x: -40, y: 999 } });
  check("a handle cannot leave the board", outside.C.x >= 2 && outside.C.x <= C.WIDTH - 2 &&
    outside.C.y >= 2 && outside.C.y <= C.HEIGHT - 2);
  check("an unknown handle or a non-finite point is refused",
    C.move(s, { type: "point", name: "Q", point: { x: 5, y: 5 } }) === null &&
    C.move(s, { type: "point", name: "C", point: { x: NaN, y: 5 } }) === null &&
    C.move(s, null) === null);
  let t = C.move(C.move(C.move(s, { type: "names" }), { type: "hint", value: false }), { type: "reset" });
  check("both checkbox buttons toggle in both directions and Reset keeps the view",
    C.move(s, { type: "names" }).showNames === false &&
    C.move(s, { type: "names", value: true }).showNames === true &&
    C.move(s, { type: "hint" }).showHint === false &&
    C.move(s, { type: "hint", value: true }).showHint === true &&
    t.showNames === false && t.showHint === false && t.moves === 3);
  check("the illustration is marked done by the first change, never won or lost",
    C.result(s) === null && C.result(C.move(s, { type: "names" })) === "done" &&
    C.result(C.move(s, { type: "point", name: "C", point: { x: 1, y: 2 } })) === "done");
}

/* ------------------------ 3. the construction: the opening picture is genuine */

{
  const s = C.start();
  const g = C.compute(s);
  check("the opening picture draws both circles and marks Q and X",
    !g.noDraw && finiteP(g.Q) && finiteP(g.X) &&
    Math.abs(dist(g.circleA.c, s.A) - g.circleA.r) < 1e-8 &&
    Math.abs(dist(g.circleB.c, s.B) - g.circleB.r) < 1e-8 &&
    Math.abs(C.dot(C.sub(g.circleA.c, s.A), C.sub(s.C, s.A))) < 1e-8);
  const abc = C.circumcircle(s.A, s.B, s.C);
  check("the opening Q lies on the circumcircle of ABC",
    Math.abs(dist(g.Q, abc.c) - abc.r) < 1e-8);
}

/* -------------------- 4. the second transcription over random configurations */

{
  let compared = 0, mismatches = 0, noDrawBoth = 0, fallbackPQ = 0, fallbackCX = 0;
  let tangentParallel = 0;
  let worst = 0;
  for (let i = 0; i < 4000; i++) {
    const A = rndPoint(), B = rndPoint(), D = rndPoint();
    const t = 0.02 + rnd() * 0.96;
    const s = stateOf(A, B, D, t);
    const a = C.compute(s), b = appletCompute(s);
    compared++;
    if (a.noDraw !== b.noDraw) { mismatches++; continue; }
    if (a.noDraw) { noDrawBoth++; continue; }
    if (a.fallbackPQ !== b.fallbackPQ || a.fallbackCX !== b.fallbackCX) mismatches++;
    const scale = Math.max(dist(A, B), dist(A, D), dist(B, D), 1);
    const tol = 1e-6 * scale;
    const pieces = [
      [a.Q, b.Q], [a.X, b.X],
      [a.circleA.c, b.circleA.centre], [a.circleB.c, b.circleB.centre],
      [a.circleQ.c, b.circleQ.centre], [a.line[1], b.line[1]], [a.cx[1], b.cx[1]],
    ];
    for (const [p, q] of pieces) {
      if (!pointOK(p, q, tol)) { mismatches++; break; }
    }
    for (const pair of [[a.circleA.r, b.circleA.radius], [a.circleB.r, b.circleB.radius],
      [a.circleQ.r, b.circleQ.radius]]) {
      const d = Math.abs(pair[0] - pair[1]);
      if (d > tol) { mismatches++; break; }
    }
    worst = Math.max(worst, finiteP(a.X) && finiteP(b.X) ? dist(a.X, b.X) / scale : 0);
    if (a.fallbackPQ) fallbackPQ++;
    if (a.fallbackCX) {
      fallbackCX++;
      // DoubCircle.Tangent(C) replaces the line C-X when X is within a pixel
      // of C (a nearly isosceles triangle, so AB almost touches the circle
      // there). The tangent is then parallel to AB to about a pixel.
      if (Math.abs(cross(sub(a.cx[1], D), sub(B, A))) / dist(A, B) <= 1.1) tangentParallel++;
    }
  }
  check("a second transcription agrees with the core on all 4000 positions",
    mismatches === 0, `${mismatches} mismatches; worst X ${worst.toExponential(2)} boards`);
  check("the sample covered drawn positions, hidden positions and both fallbacks",
    compared === 4000 && noDrawBoth > 0 && fallbackPQ > 0 && fallbackCX > 0,
    `drawn ${compared - noDrawBoth}, hidden ${noDrawBoth}, PQ fallback ${fallbackPQ}, CX fallback ${fallbackCX}`);
  check("every tangent fallback is the tangent at C, parallel to AB to a pixel",
    tangentParallel === fallbackCX, `${tangentParallel}/${fallbackCX}`);
}

/* ----------------------------- 5. every claim on the cut-the-knot page ------- */

{
  let frames = 0, skipped = 0;
  let qCircle = 0, tangA = 0, tangB = 0, supplementary = 0, collinear = 0, parallel = 0;
  let parallelPoint = 0;
  let fixed = 0, triangles = 0;
  for (let i = 0; i < 320; i++) {
    const A = rndPoint(), B = rndPoint(), D = rndPoint();
    if (dist(A, B) < 100 || dist(A, D) < 100 || dist(B, D) < 100) continue;
    if (Math.abs(cross(sub(B, A), sub(D, A))) < 3500) continue;
    const abc = C.circumcircle(A, B, D);
    if (!finiteP(abc.c)) continue;
    const scale = Math.max(dist(A, B), dist(A, D), dist(B, D));
    const tol = 1e-6 * scale;
    triangles++;
    const Xs = [];
    for (let k = 1; k <= 39; k++) {
      const t = k / 40;
      const s = stateOf(A, B, D, t);
      const g = C.compute(s);
      if (g.noDraw || g.fallbackPQ) { skipped++; continue; }
      frames++;
      if (Math.abs(dist(g.Q, abc.c) - abc.r) <= tol) qCircle++;
      if (Math.abs(angle(g.Q, A, s.P) - angle(A, D, s.P)) <= 2e-7) tangA++;
      if (Math.abs(angle(g.Q, B, s.P) - angle(B, D, s.P)) <= 2e-7) tangB++;
      if (Math.abs(angle(g.Q, A, B) + angle(D, A, B) - Math.PI) <= 2e-7) supplementary++;
      if (offLine(g.X, s.P, g.Q) <= tol) collinear++;
      if (Math.abs(cross(sub(g.X, D), sub(B, A))) / dist(A, B) <= tol) parallel++;
      // X is the second meeting of the line through C parallel to AB.
      const u = mul(sub(B, A), 1 / dist(A, B));
      const s2 = -2 * dot(u, sub(D, abc.c));
      const predicted = add(D, mul(u, s2));
      if (dist(g.X, predicted) <= tol) parallelPoint++;
      Xs.push(g.X);
    }
    if (Xs.length > 1 && Xs.every((x) => dist(x, Xs[0]) <= tol)) fixed++;
  }
  check("the sweep covered many triangles and positions of P",
    triangles > 150 && frames > 4000, `${triangles} triangles, ${frames} drawn frames`);
  check("Q lies on the circumcircle of ABC in every drawn frame", qCircle === frames);
  check("angle AQP equals angle CAP in every drawn frame", tangA === frames);
  check("angle BQP equals angle CBP in every drawn frame", tangB === frames);
  check("angle AQB plus angle ACB is 180 degrees in every drawn frame", supplementary === frames);
  check("P, Q and X are collinear in every drawn frame", collinear === frames);
  check("CX is parallel to AB in every drawn frame", parallel === frames);
  check("X is the second crossing of the parallel through C with the circumcircle",
    parallelPoint === frames);
  check("X does not move as P slides along AB", fixed === triangles,
    `${fixed}/${triangles} triangles; ${skipped} one-pixel frames skipped`);
}

/* ------------------------------------------------------- 6. the applet's edges */

{
  const s = C.start();
  const atA = stateOf(s.A, s.B, s.C, 0.001);
  const atB = stateOf(s.A, s.B, s.C, 0.999);
  const off = stateOf(s.A, s.B, s.C, 1.2);
  check("P within two pixels of an endpoint hides the construction",
    C.compute(atA).noDraw && C.compute(atB).noDraw);
  check("P off side AB hides the construction, as the applet's NoDraw flag does",
    C.compute(off).noDraw && C.compute(stateOf(s.A, s.B, s.C, -0.2)).noDraw);
  check("the core and the second transcription agree on those hidden frames",
    appletCompute(atA).noDraw && appletCompute(atB).noDraw && appletCompute(off).noDraw);

  // The near-endpoint position from the scan where Q falls within one pixel
  // of P: the applet substitutes the perpendicular to PA at P for line PQ.
  const edge = stateOf(
    { x: 412.73584984010085, y: 104.49689960107207 },
    { x: 433.1322247814387, y: 203.89903344213963 },
    { x: 19.628732532728463, y: 294.17381905019283 }, 0.96);
  const g = C.compute(edge);
  check("the one-pixel PQ fallback really occurs at a near-endpoint position",
    !g.noDraw && g.fallbackPQ && appletCompute(edge).fallbackPQ);
  check("in that frame the drawn line is perpendicular to PA, not the line PQ",
    Math.abs(dot(sub(g.line[1], edge.P), sub(edge.A, edge.P))) < 1e-6 &&
    offLine(g.X, edge.P, g.Q) > 1);
  check("the fallback agrees with the second transcription at the edge",
    pointOK(g.X, appletCompute(edge).X, 1e-6) && pointOK(g.line[1], appletCompute(edge).line[1], 1e-6));

  // A degenerate triangle must not produce a drawing or throw.
  const flat = stateOf({ x: 50, y: 60 }, { x: 250, y: 60 }, { x: 350, y: 60 }, 0.5);
  check("a flat triangle leaves an exception caught as NoDraw", C.compute(flat).noDraw);
}

done("radical-axes-in-triangle");
