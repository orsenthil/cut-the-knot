#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-two-circles-i/tangent-two-circles-i-core.js.
 *
 *   node porting/check-tangent-two-circles-i.mjs
 *
 * The opening figure is checked against the applet's init(). The second half
 * of the test is a fresh, literal transcription of the bytecode of
 * TangentTwoCirclesICanvas.Compute(): it orders Om/Qm by x, works out both
 * radii, chooses External from the signs of P-O and R-Q or an intersection,
 * intersects the auxiliary circle with the circle on OQ as diameter, turns
 * the radius to U by 90 degrees with Perp(), and steps it out by the two
 * radii. The two implementations are compared over a systematic grid that
 * includes both centre orders, both radius directions, nested, intersecting,
 * touching and separate circles. The page's claims about 0/1/2/3/4 tangents,
 * the right angle at U, the internal tangent crossing between the centres,
 * and the contact line at external tangency are checked independently.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("tangent-two-circles-i/tangent-two-circles-i-core.js", "TangentTwoCirclesICore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const pt = (x, y) => ({ x, y });

/* -------------------------------------------------------- 1. the opening */

{
  const s = K.start();
  equal("init(): Om = (90, 180)", s.Om, pt(90, 180));
  equal("init(): P = Om + 2*step = (150, 180)", s.P, pt(150, 180));
  equal("init(): R = (340, 180)", s.R, pt(340, 180));
  equal("init(): Qm = R - step = (310, 180)", s.Qm, pt(310, 180));
  check("applet panel starts with names shown", s.showNames === true);
  const f = K.compute(s);
  check("opening: O is the left centre and Q the right one", f.O === s.Om && f.Q === s.Qm);
  check("opening radii are 60 and 30", f.rO === 60 && f.rQ === 30);
  check("opening circles are separate, so the applet draws external tangents", f.external && !f.noDraw);
  check("opening centre distance is 220", f.d === 220);
  check("opening K is absent (circles are not tangent)", f.K === null);
  check("opening has four common tangents", K.tangentCount(f) === 4);
  check("opening contact points exist", !!f.U && !!f.S && !!f.T1 && !!f.T2 && !!f.S1 && !!f.S2);
  check("opening status names the four tangents", /4 lines just touch both circles/.test(K.describe(f, s)));
}

/* ---------------------------------------------- 2. drag behaviour of the applet */

{
  const s = K.start();
  const t = K.move(s, "P", { x: 200, y: 90 });
  check("dragging a handle gives all four points the same y (UpdatePoints)",
    [t.Om, t.P, t.Qm, t.R].every((p) => p.y === 90));
  check("dragging P changes only P's x",
    t.P.x === 200 && t.Om.x === s.Om.x && t.Qm.x === s.Qm.x && t.R.x === s.R.x);
  check("move does not change the position it was given", s.P.x === 150 && s.Om.y === 180);
  const clamped = K.move(s, "R", { x: 1000, y: -1000 });
  check("handles stay on the canvas", clamped.R.x === K.WIDTH - K.MARGIN && clamped.R.y === K.MARGIN);
  const shifted = K.translate(s, 20, -30);
  check("dragging the whole diagram keeps every radius", near(K.dist(shifted.Om, shifted.P), 60) &&
    near(K.dist(shifted.Qm, shifted.R), 30));
  equal("dragging the whole diagram preserves the x differences",
    [shifted.Om.x - s.Om.x, shifted.P.x - s.P.x, shifted.Qm.x - s.Qm.x, shifted.R.x - s.R.x],
    [20, 20, 20, 20]);
  check("option() toggles only the names checkbox",
    K.option(s, "showNames", false).showNames === false &&
      K.option(K.option(s, "showNames", false), "showNames", true).showNames === true &&
      K.option(s, "unknown", false) === s);
}

/* ------------------------------- 3. a second transcription of the Java applet */

/** Circle intersections, solved independently with the law of cosines. */
function javaIntersect(c1, r1, c2, r2) {
  const dx = c2.x - c1.x, dy = c2.y - c1.y;
  const d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
  if (!(d > 1e-8)) return null;
  if (d > r1 + r2 + 1e-8 || d + Math.min(r1, r2) < Math.max(r1, r2) - 1e-8) return null;
  const along = (r1 * r1 - r2 * r2 + d2) / (2 * d);
  const h2 = r1 * r1 - along * along;
  if (h2 < -1e-7) return null;
  const h = Math.sqrt(Math.max(0, h2));
  const mx = c1.x + (dx / d) * along, my = c1.y + (dy / d) * along;
  if (h <= 1e-8) return [{ x: mx, y: my }];
  return [
    { x: mx + h * dy / d, y: my - h * dx / d },
    { x: mx - h * dy / d, y: my + h * dx / d },
  ];
}

/** Compute(), transcribed straight from the bytecode, without using the core. */
function javaCompute(s) {
  let O, Q;
  if (s.Om.x < s.Qm.x) { O = s.Om; Q = s.Qm; } else { O = s.Qm; Q = s.Om; }
  const l1 = Math.hypot(O.x - s.P.x, O.y - s.P.y);
  const l3 = Math.hypot(Q.x - s.R.x, Q.y - s.R.y);
  let Kpt = null;
  if (Math.abs(Math.hypot(O.x - Q.x, O.y - Q.y) - l1 - l3) < 1) {
    Kpt = pt(Math.round((l3 * O.x + l1 * Q.x) / (l1 + l3)),
      Math.round((l3 * O.y + l1 * Q.y) / (l1 + l3)));
  }
  const External = (s.P.x - O.x) * (s.R.x - Q.x) > 0 ||
    javaIntersect(O, l1, Q, l3) !== null;
  const big = l1 > l3 ? O : Q;
  const A = l1 > l3 ? Q : O;
  const auxR = External ? Math.abs(l1 - l3) : l1 + l3;
  const l5 = Math.hypot(O.x - Q.x, O.y - Q.y) / 2;
  const middle = pt((O.x + Q.x) / 2, (O.y + Q.y) / 2);
  const hits = javaIntersect(big, auxR, middle, l5);
  if (!hits || !hits.length) return { O, Q, l1, l3, External, Kpt, noDraw: true };
  const T0 = hits.length === 1 ? hits[0] : (hits[0].y > hits[1].y ? hits[1] : hits[0]);
  const S0 = hits.length === 1 ? hits[0] : (hits[0].y > hits[1].y ? hits[0] : hits[1]);
  // Perp(A, T0): the sign depends on whether the field A is the same object as Q.
  const dp = Math.hypot(A.x - T0.x, A.y - T0.y);
  if (dp <= 1e-8) return { O, Q, l1, l3, External, Kpt, noDraw: true, degenerate: true };
  const u = A === Q
    ? pt((A.y - T0.y) / dp, -(A.x - T0.x) / dp)
    : pt(-(A.y - T0.y) / dp, (A.x - T0.x) / dp);
  const l9 = l1 > l3 ? l1 : l3, l11 = l1 > l3 ? l3 : l1;
  const T1 = pt(big.x + l9 * u.x, big.y + l9 * u.y);
  const S1 = pt(big.x + l9 * u.x, big.y - l9 * u.y);
  const T2 = External ? pt(A.x + l11 * u.x, A.y + l11 * u.y)
    : pt(A.x - l11 * u.x, A.y + l11 * u.y);
  const S2 = External ? pt(A.x + l11 * u.x, A.y - l11 * u.y)
    : pt(A.x - l11 * u.x, A.y - l11 * u.y);
  return { O, Q, l1, l3, External, Kpt, noDraw: false, U: T0, S: S0, T1, S1, T2, S2 };
}

const gridFail = {};
const note = (key, info) => {
  gridFail[key] = (gridFail[key] || 0) + 1;
  if (!gridFail[key + "_info"]) gridFail[key + "_info"] = info;
};
let gridCases = 0, outerCases = 0, innerCases = 0, nestedCases = 0, overlapCases = 0;
const xs = [40, 90, 150, 210, 270];
const ys = [40, 150, 260];
const offsets = [-70, -35, -15, 15, 35, 70];
for (const y of ys) {
  for (const omx of xs) {
    for (const qmx of xs) {
      if (omx === qmx) continue;
      for (const po of offsets) {
        for (const ro of offsets) {
          const s = {
            Om: pt(omx, y), P: pt(omx + po, y),
            Qm: pt(qmx, y), R: pt(qmx + ro, y), showNames: true,
          };
          const f = K.compute(s), j = javaCompute(s);
          gridCases++;
          if (j.noDraw !== f.noDraw) note("noDraw", JSON.stringify(s));
          if (j.Kpt === null ? f.K !== null : !pnear(j.Kpt, f.K)) note("K", JSON.stringify(s));
          if (j.External !== f.external) note("External", JSON.stringify(s));
          if (!near(j.l1, f.rO) || !near(j.l3, f.rQ)) note("radii", JSON.stringify(s));
          if (j.noDraw) { nestedCases++; continue; }
          if (j.External) outerCases++; else innerCases++;
          if (K.dist(f.O, f.Q) < f.rO + f.rQ - 1e-7) overlapCases++;
          for (const key of ["U", "S", "T1", "S1", "T2", "S2"]) {
            if (!pnear(j[key], f[key])) note(key, JSON.stringify(s) + " " + JSON.stringify(j[key]) + " vs " + JSON.stringify(f[key]));
          }
          if (!pnear(j.O, f.O) || !pnear(j.Q, f.Q)) note("centre order", JSON.stringify(s));
          if (j.External !== f.external) note("External", JSON.stringify(s));
        }
      }
    }
  }
}
check("systematic grid is broad (both centre orders, both radius directions)",
  gridCases > 2000 && outerCases > 500 && innerCases > 100 && nestedCases > 100,
  `cases=${gridCases} outer=${outerCases} inner=${innerCases} nested=${nestedCases}`);
for (const key of ["noDraw", "K", "External", "radii", "centre order", "U", "S", "T1", "S1", "T2", "S2"]) {
  check("core matches the bytecode transcription: " + key, !gridFail[key],
    String(gridFail[key]) + " failures; e.g. " + gridFail[key + "_info"]);
}

/* --------------------------------------- 4. the page's claims, independently */

// U lies on both circles used in the construction, and the angle at U is right.
let constructions = 0, wrongRightAngle = 0, wrongCircles = 0;
for (const y of [50, 150, 250]) {
  for (const [omx, qmx] of [[50, 330], [90, 250], [150, 360]]) {
    for (const po of [-50, 50]) {
      for (const ro of [-40, 40]) {
        const f = K.compute({ Om: pt(omx, y), P: pt(omx + po, y), Qm: pt(qmx, y), R: pt(qmx + ro, y), showNames: false });
        if (f.noDraw) continue;
        constructions++;
        const big = f.aux.center;
        if (!near(K.dist(big, f.U), f.aux.r, 1e-7) ||
          !near(K.dist(f.thales.center, f.U), f.thales.r, 1e-7)) wrongCircles++;
        // Thales: angle (big centre)-U-(small centre) is a right angle.
        const a = { x: big.x - f.U.x, y: big.y - f.U.y };
        const b = { x: f.small.x - f.U.x, y: f.small.y - f.U.y };
        if (!near(a.x * b.x + a.y * b.y, 0, 1e-6)) wrongRightAngle++;
        // Each drawn tangent touches each circle at the right distance.
        for (const [p, q] of f.pairs) {
          for (const [cen, r] of [[f.O, f.rO], [f.Q, f.rQ]]) {
            const len = K.dist(p, q);
            const distance = Math.abs(cross(cen, p, q)) / len;
            if (!near(distance, r, 1e-6)) wrongCircles++;
          }
        }
      }
    }
  }
}
check("U exists on the auxiliary and Thales circles in many configurations", constructions >= 34 && wrongCircles === 0,
  `cases=${constructions}, failures=${wrongCircles}`);
check("Thales' right angle at U: the radius to U is normal to the tangent", wrongRightAngle === 0);

// The number of tangents for each relation of the two circles.
function stateWith(centres, radii) {
  return {
    Om: pt(centres[0], 150), Qm: pt(centres[1], 150),
    P: pt(centres[0] + radii[0], 150), R: pt(centres[1] + radii[1], 150), showNames: true,
  };
}
const cases = [
  ["separate circles have 4 common tangents (2 outer, 2 inner)", stateWith([80, 320], [60, 40]), 4],
  ["externally tangent circles have 3 common tangents", stateWith([80, 220], [60, 80]), 3],
  ["overlapping circles have only 2 common tangents", stateWith([80, 320], [120, 130]), 2],
  ["internally tangent circles have 1 common tangent", stateWith([80, 200], [150, 30]), 1],
  ["a circle strictly inside another has none", stateWith([80, 200], [170, 30]), 0],
];
for (const [label, s, count] of cases) {
  const f = K.compute(s);
  check(label + " (page claim checked)", K.tangentCount(f) === count,
    `got ${K.tangentCount(f)}, noDraw=${f.noDraw}`);
  check(label + ": the drawing agrees with the count",
    count <= 1 ? (f.noDraw && f.pairs.length === 0) : (!f.noDraw && f.pairs.length === 2));
}
{
  // The page's "one inside the other has no tangents" statement misses the
  // internally tangent case; the test keeps the true count and the page says so.
  // The applet's auxiliary circle degenerates there, so it draws no tangent.
  const f = K.compute(stateWith([80, 200], [150, 30]));
  check("page correction: internal tangency has 1 point in common but 1 tangent, not 0/3",
    f.d === Math.abs(f.rQ - f.rO) && K.tangentCount(f) === 1 && f.noDraw);
  const nested = K.compute(stateWith([80, 200], [170, 30]));
  check("nested circles: no construction at all (noDraw)", nested.noDraw && nested.pairs.length === 0);
}

// Two tangents for overlapping circles are both external: contact points on
// the same side of the centre line, and the auxiliary radius is |rO - rQ|.
{
  const f = K.compute(stateWith([80, 320], [120, 130]));
  check("overlap: the applet selects external tangents", f.external);
  check("overlap: both outer tangents have contacts on the same side of OQ",
    (f.T1.y - f.O.y) * (f.T2.y - f.Q.y) > 0 && (f.S1.y - f.O.y) * (f.S2.y - f.Q.y) > 0);
  check("overlap: auxiliary circle radius is |rO - rQ|", near(f.aux.r, Math.abs(f.rO - f.rQ)));
}

// At external tangency the applet draws the vertical line through K; that
// line is the common tangent at the point where the circles touch.
{
  const f = K.compute(stateWith([80, 220], [60, 80]));
  check("external tangency: K is drawn", !!f.K);
  check("external tangency: K is the contact point on the centre line",
    near(f.K.x, f.O.x + f.rO) && near(f.K.y, f.O.y));
  check("external tangency: K is the weighted centre from the bytecode",
    near(f.K.x, (f.rQ * f.O.x + f.rO * f.Q.x) / (f.rO + f.rQ)));
}

// Inner tangents: the auxiliary radius is rO + rQ, the construction exists
// only outside each other, and the lines cross OQ between the centres.
{
  const s = stateWith([80, 320], [60, 40]);
  s.R = pt(s.R.x, s.R.y);
  const reverse = { ...s, P: pt(s.P.x - 120, s.P.y) }; // radii point opposite ways
  const f = K.compute(reverse);
  check("opposite radius directions select inner tangents", !f.external && !f.noDraw);
  check("inner tangents use an auxiliary circle of radius rO + rQ", near(f.aux.r, f.rO + f.rQ));
  const tangent = f.pairs[0];
  const t = (f.O.y - tangent[0].y) / (tangent[1].y - tangent[0].y);
  const x = tangent[0].x + t * (tangent[1].x - tangent[0].x);
  check("inner tangent crosses the centre line between the circles", x > f.O.x && x < f.Q.x,
    `x=${x}, centres ${f.O.x} and ${f.Q.x}`);
  const impossible = K.compute({ ...reverse, R: pt(reverse.R.x - 300, reverse.R.y) });
  check("inner construction is unavailable when the circles overlap", impossible.external || impossible.noDraw,
    `external=${impossible.external}, noDraw=${impossible.noDraw}`);
}

// Exact construction claim: tangent from the other centre to the auxiliary
// circle has length sqrt(d^2 - rAux^2) and U is its point of contact.
{
  const rand = rng(20261207);
  let wrong = 0, tried = 0;
  for (let i = 0; i < 500; i++) {
    const omx = 40 + rand() * 200, qmx = omx + 80 + rand() * 100;
    const r1 = 20 + rand() * 60, r2 = 20 + rand() * 60;
    const f = K.compute({
      Om: pt(omx, 150), P: pt(omx + r1, 150), Qm: pt(qmx, 150), R: pt(qmx + r2, 150),
      showNames: true,
    });
    if (f.noDraw) continue;
    tried++;
    const tangentLength = Math.sqrt(Math.max(0, f.d * f.d - f.aux.r * f.aux.r));
    const radial = { x: f.U.x - f.aux.center.x, y: f.U.y - f.aux.center.y };
    const toSmall = { x: f.U.x - f.small.x, y: f.U.y - f.small.y };
    if (!near(K.dist(f.small, f.U), tangentLength, 1e-6) ||
      !near(radial.x * toSmall.x + radial.y * toSmall.y, 0, 1e-5)) wrong++;
  }
  check("tangent length from the other centre fits sqrt(d^2 - rAux^2) and is normal at U",
    tried > 450 && wrong === 0, `tried=${tried}, wrong=${wrong}`);
}

done("tangent-two-circles-i");
