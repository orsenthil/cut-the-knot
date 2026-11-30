#!/usr/bin/env node
"use strict";

/*
 * Logic test for rhombus-in-cyclic-quadri/rhombus-in-cyclic-quadri-core.js.
 *
 *   node porting/check-rhombus-in-cyclic-quadri.mjs
 *
 * 1. The bytecode's constants and opening picture (circle radius min(w,h)/6,
 *    the four angles, the two checkboxes) are compared with a separate
 *    transcription of Reset()/PointOnCircle().
 * 2. A second transcription of GeoSDoub.Intersect, ComputeAngle,
 *    FindOrientation, Rotate, FindAngleBisector and Canvas.Compute (written
 *    with determinants/linear solves instead of the core's formulas) is
 *    compared with the core over all C(16,4) = 1820 ordered angle quadruples.
 * 3. Every page claim is swept over the same configurations: the equal
 *    opposite angles, the equal third angles, the isosceles triangles, the
 *    perpendicular bisectors, and the "always a rhombus" sentence — which is
 *    false for the applet's own bisector choice in some drags and true for
 *    the internal bisectors the page describes.
 * 4. Every move the UI can make is checked, including refused moves and the
 *    demo's single "done" ending.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("rhombus-in-cyclic-quadri/rhombus-in-cyclic-quadri-core.js",
  "RhombusInCyclicQuadriCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPt = (a, b, tol = 1e-6) => ok(a) && ok(b) && near(a.x, b.x, tol) && near(a.y, b.y, tol);

/* -------------------- the applet's methods, transcribed a second time ------ */

/** Solve two linear equations by elimination; GeoSDoub.Intersect's < 1 cutoff. */
function appletIntersect(a, b, c, d) {
  const rows = [[b.x - a.x, -(d.x - c.x), c.x - a.x],
                [b.y - a.y, -(d.y - c.y), c.y - a.y]];
  const det = rows[0][0] * rows[1][1] - rows[1][0] * rows[0][1];
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  const t = (rows[0][2] * rows[1][1] - rows[1][2] * rows[0][1]) / det;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** ComputeAngle(a,b,c): cosine rule at a, straight acos (no clamping). */
function appletAngle(a, b, c) {
  const ab = dist(a, b), ac = dist(a, c), bc = dist(b, c);
  return Math.acos((ab * ab + ac * ac - bc * bc) / (2 * ab * ac));
}

/** FindOrientation(a,b,c): the Java shoelace expression, regrouped. */
function appletOrientation(a, b, c) {
  const value = 2 * cross(a, b) - cross(sub(b, a), sub(c, a));
  return value > 0 ? 1 : -1;
}

/** Rotate(a,b,t,i) as a complex multiplication of the vector b-a by i*t. */
function appletRotate(a, b, t, i) {
  const co = Math.cos(t), si = Math.sin(i * t);
  const rx = b.x - a.x, ry = b.y - a.y;
  return { x: a.x + co * rx - si * ry, y: a.y + si * rx + co * ry };
}

/** FindAngleBisector(a,b,c), then Canvas.Compute() with the applet's order. */
function appletCompute(s) {
  const P = appletIntersect(s.A, s.B, s.C, s.D);
  const Q = appletIntersect(s.A, s.D, s.C, s.B);
  if (!ok(P) || !ok(Q)) return null;
  const bisect = (v, p, w) => {
    const r = appletRotate(v, p, appletAngle(v, p, w) / 2, appletOrientation(v, p, w));
    return appletIntersect(v, r, p, w);
  };
  const E = bisect(Q, s.A, s.B);
  const F = bisect(P, s.B, s.C);
  if (!ok(E) || !ok(F)) return null;
  const G = appletIntersect(s.C, s.D, E, Q);
  const H = appletIntersect(s.A, s.D, P, F);
  const S = appletIntersect(P, F, Q, E);
  if (![G, H, S].every(ok)) return null;
  return { P, Q, E, F, G, H, S };
}

/** The bisector a proof would choose: the sum of the two unit rays. */
function innerBisector(vertex, p, q) {
  const u = sub(p, vertex), v = sub(q, vertex);
  const r = { x: u.x / len(u) + v.x / len(v), y: u.y / len(u) + v.y / len(v) };
  return appletIntersect(vertex, { x: vertex.x + r.x, y: vertex.y + r.y }, p, q);
}

/** The page's construction using the *inner* bisectors, for comparison. */
function proofPoints(s) {
  const P = appletIntersect(s.A, s.B, s.C, s.D);
  const Q = appletIntersect(s.A, s.D, s.C, s.B);
  if (!ok(P) || !ok(Q)) return null;
  const E = innerBisector(Q, s.A, s.B);
  const F = innerBisector(P, s.B, s.C);
  if (!ok(E) || !ok(F)) return null;
  const G = appletIntersect(s.C, s.D, E, Q);
  const H = appletIntersect(s.A, s.D, P, F);
  if (!ok(G) || !ok(H)) return null;
  return { P, Q, E, F, G, H };
}
const sideSpread = (g) => {
  const sides = [dist(g.E, g.F), dist(g.F, g.G), dist(g.G, g.H), dist(g.H, g.E)];
  return Math.max(...sides) / Math.min(...sides) - 1;
};

/* ---------------------------------------------- 1. the opening picture ----- */

{
  const s = C.start();
  equal("opening radius is min(width,height)/6", C.BASE_RADIUS, 280 / 6);
  check("opening centre is the middle of the canvas", nearPt(s.center, { x: 200, y: 140 }, 0));
  equal("four corners are the applet's gliders", C.HANDLES, ["A", "B", "C", "D"]);
  const angles = [Math.PI / 6, 2.6179938779914944, 3.765191430678208, 4.71238898038469];
  let all = true;
  C.HANDLES.forEach((name, k) => {
    const p = { x: 200 + C.BASE_RADIUS * Math.cos(angles[k]), y: 140 + C.BASE_RADIUS * Math.sin(angles[k]) };
    all = all && nearPt(s[name], p, 0);
  });
  check("Reset() places A,B,C,D at the bytecode's angles", all);
  check("both checkboxes start unchecked", !s.showNames && !s.showRhombus);
  check("the opening picture is not yet explored", C.result(s) === null);
  const g = C.geometry(s), ref = appletCompute(s);
  check("the opening construction agrees with the bytecode", ["P", "Q", "E", "F", "G", "H", "S"]
    .every((n) => nearPt(g[n], ref[n], 1e-12)));
  check("the opening picture is a rhombus", g.rhombus && g.sideSpread < 1e-10);
}

/* ------------------------- 2. all ordered quadruples, second transcription -- */

const N = 16;
let valid = 0, compared = 0, degenerateCount = 0, degenerateAgreement = true;
let maxPointError = 0, maxProofSpread = 0;
let rhombusCount = 0, innerBoth = 0, failedWithInner = 0, failedWithOuter = 0;
let eqCount = 0, suppCount = 0, otherCount = 0;
let maxThirdAngle = 0, maxIsoError = 0, maxPerpError = 0, maxMidError = 0;
let maxHalfQ = 0, maxHalfP = 0, alignedP = 0, maxHalfAPD = 0;
const counterexamples = [];

for (let ia = 0; ia < N; ia++) {
  for (let ib = ia + 1; ib < N; ib++) {
    for (let ic = ib + 1; ic < N; ic++) {
      for (let id = ic + 1; id < N; id++) {
        const angles = [ia, ib, ic, id].map((i) => (i * 2 * Math.PI) / N);
        const custom = {};
        C.HANDLES.forEach((name, k) => { custom[name] = angles[k]; });
        const s = C.start({ angles: custom });
        const ref = appletCompute(s);
        const g = C.geometry(s);
        if (!ref) {
          degenerateCount++;
          degenerateAgreement = degenerateAgreement && g.bad && !g.rhombus;
          continue;
        }
        valid++;
        if (g.bad) continue;
        compared++;
        for (const n of ["P", "Q", "E", "F", "G", "H", "S"]) {
          maxPointError = Math.max(maxPointError, dist(g[n], ref[n]));
        }
        const proof = proofPoints(s);
        if (proof) maxProofSpread = Math.max(maxProofSpread, sideSpread(proof));

        if (g.rhombus) rhombusCount++;
        if (g.insideQ && g.insideP) innerBoth++;
        if (g.rhombus && !(g.insideQ && g.insideP)) failedWithInner++;
        if (!g.rhombus && !(g.insideQ && g.insideP)) failedWithOuter++;
        if (!g.rhombus && counterexamples.length < 4) {
          counterexamples.push(angles.map((a) => Math.round((a * 180) / Math.PI)));
        }

        // The page's (1): BAD = DCQ, or its supplement when Q is on the other ray.
        const bad = appletAngle(s.A, s.B, s.D);
        const dcq = appletAngle(s.C, s.D, ref.Q);
        if (near(bad, dcq, 1e-8)) eqCount++;
        else if (near(bad + dcq, Math.PI, 1e-8)) suppCount++;
        else otherCount++;

        if (g.insideQ && g.insideP) {
          // The page's (2) and P/Q's half angles.
          maxThirdAngle = Math.max(maxThirdAngle,
            Math.abs(appletAngle(ref.E, s.A, ref.Q) - appletAngle(ref.G, s.C, ref.Q)));
          maxHalfQ = Math.max(maxHalfQ,
            Math.abs(appletAngle(ref.Q, s.A, ref.E) - appletAngle(ref.Q, s.A, s.B) / 2),
            Math.abs(appletAngle(ref.Q, ref.E, s.B) - appletAngle(ref.Q, s.A, s.B) / 2));
          maxHalfP = Math.max(maxHalfP,
            Math.abs(appletAngle(ref.P, s.B, ref.F) - appletAngle(ref.P, s.B, s.C) / 2),
            Math.abs(appletAngle(ref.P, ref.F, s.C) - appletAngle(ref.P, s.B, s.C) / 2));
          // When A,B and C,D lie on the same rays from P, BPC is APD and the
          // applet's bisector also halves the angle named on the page.
          const ab = appletAngle(ref.P, s.A, s.B), cd = appletAngle(ref.P, s.C, s.D);
          const sameRays = (near(ab, 0, 1e-8) && near(cd, 0, 1e-8)) ||
            (near(ab, Math.PI, 1e-8) && near(cd, Math.PI, 1e-8));
          if (sameRays && g.insideP) {
            alignedP++;
            maxHalfAPD = Math.max(maxHalfAPD,
              Math.abs(appletAngle(ref.P, s.A, ref.F) - appletAngle(ref.P, s.A, s.D) / 2),
              Math.abs(appletAngle(ref.P, ref.F, s.D) - appletAngle(ref.P, s.A, s.D) / 2));
          }
          maxIsoError = Math.max(maxIsoError,
            Math.abs(g.EP - g.GP) / Math.max(1, g.EP),
            Math.abs(g.FQ - g.HQ) / Math.max(1, g.FQ));
          maxPerpError = Math.max(maxPerpError, Math.abs(g.perpFP), Math.abs(g.perpEQ));
          maxMidError = Math.max(maxMidError, g.midEG, g.midFH);
        }
      }
    }
  }
}

check("every ordered angle quadruple was swept", N === 16 && eqCount + suppCount + otherCount === valid);
check("parallel-line degeneracies agree with the bytecode", degenerateCount > 0 && degenerateAgreement,
  `${degenerateCount} degenerate quadruples`);
check("the core matches the second transcription everywhere", maxPointError < 1e-6,
  "worst point error " + maxPointError);
check("the page's construction with inner bisectors is always a rhombus",
  maxProofSpread < 1e-8, "worst side spread " + maxProofSpread);
check("the applet is a rhombus exactly when both chosen bisectors are inner",
  innerBoth === rhombusCount && failedWithInner === 0 && failedWithOuter > 0,
  `inner ${innerBoth}, rhombus ${rhombusCount}, outer ${failedWithOuter}`);
check("the page's 'always a rhombus' has counterexamples in the applet",
  rhombusCount < valid && rhombusCount > 0,
  `${rhombusCount} of ${valid}; e.g. ${JSON.stringify(counterexamples)}`);
check("BAD and DCQ are equal or supplementary, never unrelated",
  eqCount > 0 && suppCount > 0 && otherCount === 0,
  `equal ${eqCount}, supplementary ${suppCount}`);
check("(2) AEQ = CGQ whenever the inner bisectors are chosen", maxThirdAngle < 1e-7,
  "worst difference " + maxThirdAngle);
check("QE halves AQB and PF halves BPC, the two angles the applet uses",
  maxHalfQ < 1e-7 && maxHalfP < 1e-7,
  `Q ${maxHalfQ}, P ${maxHalfP}`);
check("PF also halves APD whenever those are the same rays", alignedP > 0 && maxHalfAPD < 1e-7,
  `${alignedP} configurations, worst ${maxHalfAPD}`);
check("EGP and FHQ are isosceles with bases EG and FH", maxIsoError < 1e-7,
  "worst relative error " + maxIsoError);
check("FP and EQ are the perpendicular bisectors of EG and FH",
  maxPerpError < 1e-6 && maxMidError < 1e-6,
  `dot ${maxPerpError}, midpoint ${maxMidError}`);

/* --------------------------------------------------------- 3. the moves ---- */

{
  const s = C.start();
  check("legal moves are the four corners, rotate, two boxes and reset",
    C.legalMoves(s).length === 8 && C.legalMoves(s).filter((m) => m.type === "point").length === 4);
  const p = { x: 300, y: 140 };
  const dragged = C.move(s, { type: "point", name: "A", point: p });
  check("a corner is projected onto the circle, not placed at the pointer",
    nearPt(dragged.A, { x: 200 + C.BASE_RADIUS, y: 140 }, 1e-10));
  check("other corners are untouched by a drag", nearPt(dragged.B, s.B, 0) && nearPt(dragged.D, s.D, 0));
  check("a drag counts as exploring", dragged.explored && C.result(dragged) === "done");
  check("a pointer at the circle centre is refused", C.move(s, { type: "point", name: "A", point: s.center }) === null);
  check("an unknown corner is refused", C.move(s, { type: "point", name: "X", point: p }) === null);
  const rotated = C.move(s, { type: "rotate", delta: 0.5 });
  check("rotating keeps every corner on the circle", C.HANDLES.every((n) =>
    near(dist(rotated[n], rotated.center), C.BASE_RADIUS, 1e-10)));
  check("rotating turns all four corners by the same angle", C.HANDLES.every((n) =>
    near(C.angleOf(rotated[n], rotated.center) - C.angleOf(s[n], s.center), 0.5, 1e-10)));
  check("a non-numeric rotation is refused", C.move(s, { type: "rotate", delta: NaN }) === null);
  check("the rhombus option starts off and toggles", !s.showRhombus &&
    C.move(s, { type: "toggle", key: "rhombus" }).showRhombus);
  check("the names option toggles independently",
    C.move(C.move(s, { type: "toggle", key: "names" }), { type: "toggle", key: "rhombus" }).showNames);
  check("an option can be set explicitly", C.move(s, { type: "toggle", key: "rhombus", value: true }).showRhombus);
  check("an unknown option is refused", C.move(s, { type: "toggle", key: "nope" }) === null);
  const changed = C.move(C.move(dragged, { type: "toggle", key: "names" }), { type: "toggle", key: "rhombus" });
  const reset = C.move(changed, { type: "reset" });
  check("Reset restores the opening corners", C.HANDLES.every((n) => nearPt(reset[n], s[n], 1e-12)));
  check("Reset keeps both checkbox choices", reset.showNames && reset.showRhombus);
  check("unknown moves are refused", C.move(s, { type: "fly" }) === null && C.move(null, { type: "reset" }) === null);
  check("moves never mutate the position they are given", nearPt(s.A,
    { x: 200 + C.BASE_RADIUS * Math.cos(Math.PI / 6), y: 140 + C.BASE_RADIUS * Math.sin(Math.PI / 6) }, 1e-12));
}

done("rhombus-in-cyclic-quadri");
