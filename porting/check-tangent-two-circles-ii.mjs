#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-two-circles-ii/tangent-two-circles-ii-core.js.
 *
 *   node porting/check-tangent-two-circles-ii.mjs
 *
 * The opening figure is checked against the applet's init(). Then comes a
 * fresh, literal transcription of TangentTwoCirclesIICanvas.Compute(),
 * ComputeN() and Perp(): it orders Om/Qm by x, works out both radii, chooses
 * External from the signs of P-O and R-Q or a circle intersection, finds the
 * contact points with the auxiliary and Thales circles, intersects the two
 * drawn tangents for C, and builds N as the image of M on circle Q. The two
 * implementations are compared over a systematic grid covering both centre
 * orders, both radius directions, nested, intersecting, touching and separate
 * circles, and four positions of M. Finally the page's claims are checked
 * independently: the number of tangents, the side of the contacts, the third
 * tangent at external contact, the crossing of inner tangents, and the two
 * centres of similitude on the line MN.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("tangent-two-circles-ii/tangent-two-circles-ii-core.js", "TangentTwoCirclesIICore");
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const pt = (x, y) => ({ x, y });
const onCircle = (c, r, angle) => pt(c.x + r * Math.cos(angle), c.y - r * Math.sin(angle));

/* -------------------------------------------------------- 1. the opening */

{
  const s = K.start();
  equal("init(): Om = (90, 180)", s.Om, pt(90, 180));
  equal("init(): P = Om + 2*step = (150, 180)", s.P, pt(150, 180));
  equal("init(): R = (340, 180)", s.R, pt(340, 180));
  equal("init(): Qm = R - step = (310, 180)", s.Qm, pt(310, 180));
  check("init(): M is 120 degrees round circle O", pnear(s.M, pt(60, 180 - 60 * Math.sin(K.ANGLE)), 1e-9));
  check("init(): M is on the first circle", near(K.dist(s.M, s.Om), 60));
  check("applet panel starts with names shown", s.showNames === true);
  const f = K.compute(s);
  check("opening: O is the left centre and Q the right one", f.O === s.Om && f.Q === s.Qm);
  check("opening radii are 60 and 30", f.rO === 60 && f.rQ === 30);
  check("opening centre distance is 220", f.d === 220);
  check("opening draws the outer tangents", f.external && !f.noDraw);
  check("opening K is absent (circles are not tangent)", f.K === null);
  check("opening has four common tangents", K.tangentCount(f) === 4);
  check("opening contact points exist", !!f.U && !!f.S && !!f.T1 && !!f.T2 && !!f.S1 && !!f.S2);
  check("opening C is the outer centre of similitude", pnear(f.C, pt(530, 180)));
  check("opening N is the image of M on circle Q with parallel radius",
    pnear(f.N, pt(s.Qm.x - 15, s.Qm.y + (s.M.y - s.Om.y) / 2)));
  check("opening N is on the second circle", near(K.dist(f.N, f.Q), f.rQ));
  check("opening M, N and C are collinear", near(cross(f.M, f.N, f.C), 0, 1e-8));
  check("opening status names the four tangents and the similitude point",
    /4 lines just touch both circles/.test(K.describe(f, s)) && /M and N line up/.test(K.describe(f, s)));
}

/* ---------------------------------------------- 2. drag behaviour of the applet */

{
  const s = K.start();
  const t = K.move(s, "P", { x: 200, y: 90 });
  check("dragging a base handle gives all four points the same y (UpdatePoints)",
    [t.Om, t.P, t.Qm, t.R].every((p) => p.y === 90));
  check("dragging P changes only P's x",
    t.P.x === 200 && t.Om.x === s.Om.x && t.Qm.x === s.Qm.x && t.R.x === s.R.x);
  check("UpdateM keeps M on the enlarged circle O", near(K.dist(t.M, t.Om), K.dist(t.Om, t.P)));
  check("move does not change the position it was given", s.P.x === 150 && s.Om.y === 180 && pnear(s.M, K.start().M));
  const clamped = K.move(s, "R", { x: 1000, y: -1000 });
  check("handles stay on the canvas", clamped.R.x === K.WIDTH - K.MARGIN && clamped.R.y === K.MARGIN);
  const m = K.move(s, "M", { x: s.Om.x + 200, y: s.Om.y });
  check("dragging M projects it back on circle O (RestrictToCircle)",
    near(K.dist(m.M, m.Om), 60) && m.Om.x === s.Om.x && m.Om.y === s.Om.y && m.P.x === s.P.x);
  check("dragging M to the centre restores the applet's 120-degree position",
    pnear(K.move(s, "M", s.Om).M, onCircle(s.Om, 60, K.ANGLE), 1e-9));
  const tiny = { ...s, P: pt(s.Om.x, s.Om.y) };
  check("a vanished circle parks M at O (UpdateM's first branch)", pnear(K.move(tiny, "Qm", { x: 250, y: 90 }).M, pt(90, 90)));
  const shifted = K.translate(s, 20, -30);
  check("dragging the whole diagram keeps every radius and M on its circle",
    near(K.dist(shifted.Om, shifted.P), 60) && near(K.dist(shifted.Qm, shifted.R), 30) &&
    near(K.dist(shifted.M, shifted.Om), 60));
  equal("dragging the whole diagram preserves the x differences",
    [shifted.Om.x - s.Om.x, shifted.P.x - s.P.x, shifted.Qm.x - s.Qm.x, shifted.R.x - s.R.x, shifted.M.x - s.M.x],
    [20, 20, 20, 20, 20]);
  check("option() toggles only the names checkbox",
    K.option(s, "showNames", false).showNames === false &&
      K.option(K.option(s, "showNames", false), "showNames", true).showNames === true &&
      K.option(s, "unknown", false) === s);
}

/* ------------------------------- 3. a second transcription of the Java applet */

/** GeoSDoub.Intersect(circle, circle), solved independently. */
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
  if (h <= 1e-8) return [pt(mx, my)];
  return [pt(mx + h * dy / d, my - h * dx / d), pt(mx - h * dy / d, my + h * dx / d)];
}

/** GeoSDoub.Intersect(line, line), with the applet's |det| < 1 NaN test. */
function javaLineIntersect(p, q, r, t) {
  const a1 = p.y - q.y, a2 = q.x - p.x, a3 = p.x * q.y - p.y * q.x;
  const b1 = r.y - t.y, b2 = t.x - r.x, b3 = r.x * t.y - r.y * t.x;
  const den = a1 * b2 - b1 * a2;
  if (!(Math.abs(den) >= 1)) return null;
  return pt((a2 * b3 - b2 * a3) / den, (a3 * b1 - b3 * a1) / den);
}

/** Compute(), ComputeN() and Perp() transcribed from the bytecode. */
function javaCompute(s) {
  let O, Q;
  if (s.Om.x < s.Qm.x) { O = s.Om; Q = s.Qm; } else { O = s.Qm; Q = s.Om; }
  const l1 = Math.hypot(O.x - s.P.x, O.y - s.P.y);
  const l3 = Math.hypot(Q.x - s.R.x, Q.y - s.R.y);
  let Kpt = null;
  if (Math.abs(Math.hypot(O.x - Q.x, O.y - Q.y) - l1 - l3) < 1 && l1 + l3 > 0) {
    Kpt = pt(Math.round((l3 * O.x + l1 * Q.x) / (l1 + l3)),
      Math.round((l3 * O.y + l1 * Q.y) / (l1 + l3)));
  }
  const External = (s.P.x - O.x) * (s.R.x - Q.x) > 0 || javaIntersect(O, l1, Q, l3) !== null;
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
  if (dp <= 1e-8) return { O, Q, l1, l3, External, Kpt, noDraw: true };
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
  // The two lines the applet draws; C is their intersection.
  const first = External ? [T1, T2] : [T1, S2];
  const second = External ? [S1, S2] : [S1, T2];
  const C = javaLineIntersect(first[0], first[1], second[0], second[1]);
  let N = null;
  const dm = Math.hypot(s.M.x - O.x, s.M.y - O.y);
  if (dm >= 1) {
    const ratio = l3 / dm;
    N = External
      ? pt(Q.x + ratio * (s.M.x - O.x), Q.y + ratio * (s.M.y - O.y))
      : pt(Q.x - ratio * (s.M.x - O.x), Q.y - ratio * (s.M.y - O.y));
  }
  return { O, Q, l1, l3, External, Kpt, noDraw: false, U: T0, S: S0, T1, S1, T2, S2, C, N };
}

const gridFail = {};
const note = (key, info) => {
  gridFail[key] = (gridFail[key] || 0) + 1;
  if (!gridFail[key + "_info"]) gridFail[key + "_info"] = info;
};
let gridCases = 0, outerCases = 0, innerCases = 0, nestedCases = 0, withC = 0;
const xs = [40, 90, 150, 210, 270];
const ys = [40, 150, 260];
const offsets = [-70, -35, -15, 15, 35, 70];
const angles = [0, K.ANGLE, Math.PI, -1];
for (const y of ys) {
  for (const omx of xs) {
    for (const qmx of xs) {
      if (omx === qmx) continue;
      for (const po of offsets) {
        for (const ro of offsets) {
          for (const angle of angles) {
            const O0 = pt(omx, y);
            const s = {
              Om: O0, P: pt(omx + po, y), Qm: pt(qmx, y), R: pt(qmx + ro, y),
              M: onCircle(O0, Math.abs(po), angle), showNames: true,
            };
            const f = K.compute(s), j = javaCompute(s);
            gridCases++;
            if (j.noDraw !== f.noDraw) note("noDraw", JSON.stringify(s));
            if (j.Kpt === null ? f.K !== null : !pnear(j.Kpt, f.K)) note("K", JSON.stringify(s));
            if (j.External !== f.external) note("External", JSON.stringify(s));
            if (!near(j.l1, f.rO) || !near(j.l3, f.rQ)) note("radii", JSON.stringify(s));
            if (j.noDraw) { nestedCases++; continue; }
            if (j.External) outerCases++; else innerCases++;
            if (j.C) withC++;
            if (j.C === null ? f.C !== null : !pnear(j.C, f.C)) note("C", JSON.stringify(s) + " " + JSON.stringify(j.C) + " vs " + JSON.stringify(f.C));
            if (j.N === null ? f.N !== null : !pnear(j.N, f.N)) note("N", JSON.stringify(s));
            for (const key of ["O", "Q", "U", "S", "T1", "S1", "T2", "S2"]) {
              if (!pnear(j[key], f[key])) note(key, JSON.stringify(s));
            }
          }
        }
      }
    }
  }
}
check("systematic grid is broad (both centre orders, radius directions and M positions)",
  gridCases > 8000 && outerCases > 2000 && innerCases > 1000 && nestedCases > 100 && withC > 2000,
  `cases=${gridCases} outer=${outerCases} inner=${innerCases} nested=${nestedCases} withC=${withC}`);
for (const key of ["noDraw", "K", "External", "radii", "O", "Q", "U", "S", "T1", "S1", "T2", "S2", "C", "N"]) {
  check("core matches the bytecode transcription: " + key, !gridFail[key],
    String(gridFail[key]) + " failures; e.g. " + gridFail[key + "_info"]);
}

/* --------------------------------------- 4. the page's claims, independently */

function stateWith(centres, radii, angle = K.ANGLE, sign = 1) {
  const O = pt(centres[0], 150);
  return {
    Om: O, Qm: pt(centres[1], 150),
    P: pt(centres[0] + sign * radii[0], 150), R: pt(centres[1] + radii[1], 150),
    M: onCircle(O, radii[0], angle), showNames: true,
  };
}

// The number of tangents for each relation of the two circles.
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
}
{
  // The page says "2, 3 or 4" and that a circle inside another has none. It
  // misses internal tangency (1 tangent) and nested concentric-equal circles.
  const f = K.compute(stateWith([80, 200], [150, 30]));
  check("page correction: internal tangency has 1 tangent, not 0/2/3/4",
    f.d === Math.abs(f.rQ - f.rO) && K.tangentCount(f) === 1);
  const nested = K.compute(stateWith([80, 200], [170, 30]));
  check("nested circles: no construction at all (noDraw)", nested.noDraw && nested.pairs.length === 0);
  const concentric = K.compute(stateWith([80, 80], [50, 50]));
  check("concentric equal circles have no common tangent", K.tangentCount(concentric) === 0);
}

// With two intersection points the two tangents are external: their contact
// points lie on the same side of the centre line, and the auxiliary radius
// is |rO - rQ|.
{
  const f = K.compute(stateWith([80, 320], [120, 130]));
  check("overlap: the applet selects outer tangents", f.external);
  check("overlap: both outer contacts of a tangent are on one side of OQ",
    (f.T1.y - f.O.y) * (f.T2.y - f.Q.y) > 0 && (f.S1.y - f.O.y) * (f.S2.y - f.Q.y) > 0);
  check("overlap: auxiliary circle radius is |rO - rQ|", near(f.aux.r, Math.abs(f.rO - f.rQ)));
}

// At external contact the vertical line through K is the third tangent.
{
  const f = K.compute(stateWith([80, 220], [60, 80]));
  check("external tangency: K is drawn", !!f.K);
  check("external tangency: K is the contact point on the centre line",
    near(f.K.x, f.O.x + f.rO) && near(f.K.y, f.O.y));
  check("external tangency: K is the weighted centre from the bytecode",
    near(f.K.x, Math.round((f.rQ * f.O.x + f.rO * f.Q.x) / (f.rO + f.rQ))));
}

// Away from each other, the opposite-sense radii select the inner tangents.
{
  const s = stateWith([80, 320], [60, 40], K.ANGLE, -1);
  const f = K.compute(s);
  check("opposite radius directions select inner tangents", !f.external && !f.noDraw);
  check("inner tangents use an auxiliary circle of radius rO + rQ", near(f.aux.r, f.rO + f.rQ));
  const line = f.pairs[0];
  const t = (f.O.y - line[0].y) / (line[1].y - line[0].y);
  const x = line[0].x + t * (line[1].x - line[0].x);
  check("an inner tangent crosses the centre line between the circles", x > f.O.x && x < f.Q.x,
    `x=${x}, centres ${f.O.x} and ${f.Q.x}`);
  const impossible = K.compute({ ...s, R: pt(s.R.x - 300, s.R.y) });
  check("inner construction is unavailable when the circles overlap", impossible.external || impossible.noDraw);
}

// Similitude claim: C is a centre of similitude, on OQ, and M, N, C line up.
// The applet draws the outer pair when External, else the inner pair, so C
// is the outer centre in the first case and the inner centre in the second.
{
  let checked = 0, wrong = 0, wrongSide = 0, wrongParallel = 0, wrongOther = 0;
  const rand = rng(20261207);
  for (let i = 0; i < 400; i++) {
    const ox = 40 + rand() * 100, qx = ox + 100 + rand() * 160;
    const r1 = 20 + rand() * 60, r2 = 20 + rand() * 60;
    const sign = i % 2 ? -1 : 1;
    const s = stateWith([ox, qx], [r1, r2], rand() * 2 * Math.PI, sign);
    const f = K.compute(s);
    if (f.noDraw || !f.C || !f.N) continue;
    checked++;
    const outer = f.external;
    const centre = outer
      ? pt((r2 * f.O.x - r1 * f.Q.x) / (r2 - r1), f.O.y)
      : pt((r2 * f.O.x + r1 * f.Q.x) / (r1 + r2), f.O.y);
    if (Math.abs(r2 - r1) < 1e-6 && outer) continue; // the outer centre is at infinity
    if (!pnear(f.C, centre, 1e-5) || !near(f.C.y, f.O.y, 1e-5)) wrong++;
    if (!near(cross(f.M, f.N, f.C), 0, 1e-6)) wrongSide++;
    // QN is parallel to OM, same sense outside, opposite sense inside.
    const om = pt(f.M.x - f.O.x, f.M.y - f.O.y);
    const qn = pt(f.N.x - f.Q.x, f.N.y - f.Q.y);
    const scale = outer ? 1 : -1;
    if (!near(qn.x * om.y - qn.y * om.x, 0, 1e-5) ||
        !near(dot(qn, om) * scale, Math.hypot(qn.x, qn.y) * Math.hypot(om.x, om.y), 1e-5)) wrongParallel++;
    // The other image of M under the similarity lies on the other line
    // through the other centre of similitude, as the page says.
    const other = outer
      ? pt(f.Q.x + (r2 / r1) * (f.M.x - f.O.x) * -1, f.Q.y + (r2 / r1) * (f.M.y - f.O.y) * -1)
      : pt(f.Q.x + (r2 / r1) * (f.M.x - f.O.x), f.Q.y + (r2 / r1) * (f.M.y - f.O.y));
    const otherCentre = outer
      ? pt((r2 * f.O.x + r1 * f.Q.x) / (r1 + r2), f.O.y)
      : pt((r2 * f.O.x - r1 * f.Q.x) / (r2 - r1), f.O.y);
    if (Math.abs(r2 - r1) > 1e-6 && !near(cross(f.M, other, otherCentre), 0, 1e-5)) wrongOther++;
  }
  check("similitude point C is the correct centre of similitude on OQ", checked > 200 && wrong === 0,
    `checked=${checked}, wrong=${wrong}`);
  check("the line MN passes through that centre in many layouts", wrongSide === 0, `wrong=${wrongSide}`);
  check("QN is parallel to OM with the sign chosen by the tangents", wrongParallel === 0, `wrong=${wrongParallel}`);
  check("the second image of M passes through the other centre (page claim)", wrongOther === 0, `wrong=${wrongOther}`);
}
{
  // Equal radii: the outer tangents are parallel, so C is absent; the single
  // finite centre of similitude is the midpoint.
  const s = stateWith([80, 320], [60, 60]);
  const f = K.compute(s);
  check("equal radii: outer tangents are parallel (no finite C)", f.external && f.C === null);
  check("equal radii: the status says the lines are parallel, not that they meet",
    /are parallel/.test(K.describe(f, s)) && !/meet at a point/.test(K.describe(f, s)));
  check("equal radii: one finite centre of similitude at the midpoint",
    pnear(pt((f.rQ * f.O.x + f.rO * f.Q.x) / (f.rO + f.rQ), f.O.y), K.midpoint(f.O, f.Q)));
  const inner = K.compute(stateWith([80, 320], [60, 60], K.ANGLE, -1));
  check("equal radii: inner tangents still meet at the midpoint", !inner.external && pnear(inner.C, K.midpoint(inner.O, inner.Q)));
}

// A tangent touches each circle at the right distance and goes through its
// centre of similitude, however M is placed.
{
  const rand = rng(7414);
  let pairs = 0, wrongDistance = 0, wrongCentre = 0;
  for (let i = 0; i < 300; i++) {
    const ox = 50 + rand() * 120, qx = ox + 140 + rand() * 100;
    const r1 = 20 + rand() * 50, r2 = 20 + rand() * 50;
    const s = stateWith([ox, qx], [r1, r2], rand() * 6, i % 2 ? -1 : 1);
    const f = K.compute(s);
    if (f.noDraw || !f.C) continue;
    for (const [p, q] of f.pairs) {
      pairs++;
      const len = K.dist(p, q);
      for (const [cen, r] of [[f.O, f.rO], [f.Q, f.rQ]]) {
        if (!near(Math.abs(cross(cen, p, q)) / len, r, 1e-6)) wrongDistance++;
      }
      if (!near(cross(f.C, p, q), 0, 1e-5) && !near(cross(f.C, q, p), 0, 1e-5)) wrongCentre++;
    }
  }
  check("each drawn line touches both circles at the correct distance", pairs > 300 && wrongDistance === 0,
    `pairs=${pairs}, wrong=${wrongDistance}`);
  check("every drawn common tangent passes through C (page claim)", wrongCentre === 0, `wrong=${wrongCentre}`);
}

// The radius to U is perpendicular to the tangent from the other centre.
{
  const rand = rng(20261207);
  let wrong = 0, tried = 0;
  for (let i = 0; i < 500; i++) {
    const omx = 40 + rand() * 200, qmx = omx + 80 + rand() * 100;
    const r1 = 20 + rand() * 60, r2 = 20 + rand() * 60;
    const f = K.compute(stateWith([omx, qmx], [r1, r2], rand() * 6, i % 2 ? -1 : 1));
    if (f.noDraw) continue;
    tried++;
    const tangentLength = Math.sqrt(Math.max(0, f.d * f.d - f.aux.r * f.aux.r));
    const radial = pt(f.U.x - f.aux.center.x, f.U.y - f.aux.center.y);
    const toSmall = pt(f.U.x - f.small.x, f.U.y - f.small.y);
    if (!near(K.dist(f.small, f.U), tangentLength, 1e-6) ||
        !near(dot(radial, toSmall), 0, 1e-5)) wrong++;
  }
  check("the tangent from the other centre has length sqrt(d^2 - rAux^2) and is normal at U",
    tried > 400 && wrong === 0, `tried=${tried}, wrong=${wrong}`);
}

done("tangent-two-circles-ii");
