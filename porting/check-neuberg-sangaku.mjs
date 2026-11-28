#!/usr/bin/env node
"use strict";

/*
 * Logic test for neuberg-sangaku/neuberg-sangaku-core.js.
 *
 *   node porting/check-neuberg-sangaku.mjs
 *
 * Section 1 checks the state and the only applet option (Show names, on by
 * default) and the fact that an illustration has no result.
 *
 * Section 2 is a second, literal transcription of the Java bytecode, written
 * from javap -c -p on classes/NeubergSangaku.zip and classes/CTKGeometry.zip:
 * GeoSDoub.FindIncenter/FindExcenter/FindCircumcenter/ComputeAngle/
 * FindOrientation/Rotate/Intersect/NearestPoint/IntersectCirclesX/Y,
 * Inversion.Tangent, Tangents.GetExternalTangents/GetExternalTangent/
 * SelectTangent and NeubergSangakuCanvas.Compute/GetIncircle/GetCircle. Every
 * centre, radius, tangent endpoint and intersection is compared with the core
 * over fixed triangles, a grid and hundreds of random ones.
 *
 * Section 3 checks the page's claims. Its r' = 2R + r = (r+ra+rb+rc)/2 and
 * the common centre hold for every ACUTE triangle we tried. For an OBTUSE
 * triangle the three fourth tangents still touch a circle of radius 2R+r
 * centred at the excentres' circumcentre, but that circle is an EXCIRCLE of
 * A'B'C', not its incircle; the test asserts what is actually true and keeps
 * the failure of the page's wording visible. Equilateral and right triangles
 * are degenerate for the applet's construction and are reported as such.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("neuberg-sangaku/neuberg-sangaku-core.js", "NeubergSangakuCore");

const pointError = (p, q) => {
  if (!p || !q || !Number.isFinite(p.x) || !Number.isFinite(q.x)) return Infinity;
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
};
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const maxOf = (xs) => xs.reduce((m, x) => Math.max(m, x), 0);
const stateOf = (A, B, Cc, names = true) => ({ A, B, C: Cc, options: { names } });

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start();
  const cx = 200, cy = 150, k = 25, a0 = Math.PI / 8;
  const at = (a) => ({ x: cx + k * Math.cos(a), y: cy + k * Math.sin(a) });
  check("init() uses the applet's centre, min(W,H)/12 and three rays 120° apart",
    pointError(s.A, at(a0)) === 0 && pointError(s.B, at(a0 + 2 * Math.PI / 3)) === 0 &&
    pointError(s.C, at(a0 + 4 * Math.PI / 3)) === 0);
  check("the applet's Show names parameter defaults to on", s.options.names === true);
  check("an illustration can never be won or lost", C.result(s) === null);
  equal("the only movable things are the three corners", C.legalMoves(s), ["A", "B", "C"]);
  check("the starting triangle is equilateral, as in the applet",
    close(C.dist(s.A, s.B), C.dist(s.B, s.C), 1e-9) &&
    close(C.dist(s.B, s.C), C.dist(s.C, s.A), 1e-9));
  check("the applet's equal exradii leave no fourth tangent at the start",
    C.geometry(s).valid === false && C.claims(s).valid === false);

  const moved = C.moveVertex(s, "A", { x: 9000, y: -20 });
  check("dragging a corner clamps it to the suggested 400 by 300 board",
    moved.A.x === C.VIEW.width - C.EDGE && moved.A.y === C.EDGE);
  check("a move leaves the old state alone and counts as a new position",
    s.A.x === at(a0).x && moved !== s && moved.B === s.B);
  check("an unknown corner and a non-finite point change nothing",
    C.moveVertex(s, "Z", { x: 1, y: 2 }) === s &&
    C.moveVertex(s, "B", { x: NaN, y: 3 }) === s);
  const off = C.setOption(s, "names", false);
  check("Show names toggles on its own without moving the triangle",
    off.options.names === false && off.A === s.A &&
    C.setOption(off, "names", true).options.names === true &&
    C.setOption(s, "other", false) === s);
  check("the starting triangle still has its circumcircle and excircles",
    (() => { const g = C.geometry(s); return g.circumcircle.radius > 0 &&
      g.excircles.length === 3 && g.excircles.every((e) => e.radius > 0); })());
}

/* ------------------------- 2. the applet's own methods, transcribed twice */

/* javap -c -p on CTKGeometry.zip; GeoSDoub's helpers and pixel tolerances. */
const apSq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const apDist = (p, q) => Math.sqrt(apSq(p, q));
function apAngle(p, q, r) {
  const cosine = (apSq(p, q) + apSq(p, r) - apSq(q, r)) / (2 * apDist(p, q) * apDist(p, r));
  return Math.acos(Math.max(-1, Math.min(1, cosine)));
}
function apOrient(p, q, r) {
  const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
  return v > 0 ? 1 : -1;
}
function apRotate(o, p, angle, dir) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: o.x + co * (p.x - o.x) - dir * si * (p.y - o.y),
    y: o.y + dir * si * (p.x - o.x) + co * (p.y - o.y),
  };
}
function apCross(p, q, r, s) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const d = r.y - s.y, e = s.x - r.x, f = r.x * s.y - r.y * s.x;
  const det = a * e - d * b;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN }; // GeoSDoub's one-pixel test
  return { x: (b * f - e * c) / det, y: (c * d - f * a) / det };
}
function apIncenter(A, B, Cc) {
  const dir = apOrient(A, B, Cc);
  return apCross(A, apRotate(A, B, apAngle(A, B, Cc) / 2, dir),
    B, apRotate(B, Cc, apAngle(B, Cc, A) / 2, dir));
}
function apExcenter(A, B, Cc) {
  const dir = apOrient(B, A, Cc);
  const hB = (Math.PI - apAngle(B, A, Cc)) / 2;
  const hC = (Math.PI - apAngle(Cc, A, B)) / 2;
  return apCross(B, apRotate(B, Cc, hB, dir), Cc, apRotate(Cc, B, hC, -dir));
}
function apNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (apSq(a, p) < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
function apCircumcenter(A, B, Cc) {
  const m1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const m2 = { x: (B.x + Cc.x) / 2, y: (B.y + Cc.y) / 2 };
  const u1 = { x: m1.x + B.y - A.y, y: m1.y - (B.x - A.x) };
  const u2 = { x: m2.x + Cc.y - B.y, y: m2.y - (Cc.x - B.x) };
  return apCross(m1, u1, m2, u2);
}
const apMeanCircle = (center, p, q, r) => ({
  center: { ...center }, radius: (apDist(center, p) + apDist(center, q) + apDist(center, r)) / 3,
});

/* GeoSDoub.IntersectCirclesX/Y, in the order Inversion.Tangent relies on. */
function apIntersectCirclesX(c1, c2) {
  const m = -(c1.y - c2.y) / (c1.x - c2.x);
  const b = (c1.x ** 2 - c2.x ** 2 + c1.y ** 2 - c2.y ** 2 - c1.radius ** 2 + c2.radius ** 2) /
    (2 * (c1.x - c2.x));
  const a = b - c1.x, den = m * m + 1;
  const n = m * a - c1.y, c = a * a + c1.y ** 2 - c1.radius ** 2;
  const disc = n * n - den * c;
  if (disc < 0) return null;
  const y1 = (-n + Math.sqrt(disc)) / den, y2 = (-n - Math.sqrt(disc)) / den;
  return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
}
function apIntersectCirclesY(c1, c2) {
  const m = -(c1.x - c2.x) / (c1.y - c2.y); // bytecode negates x1-x2 before dividing
  const b = (c1.y ** 2 - c2.y ** 2 + c1.x ** 2 - c2.x ** 2 - c1.radius ** 2 + c2.radius ** 2) /
    (2 * (c1.y - c2.y));
  const a = b - c1.y, den = m * m + 1;
  const n = m * a - c1.x, c = a * a + c1.x ** 2 - c1.radius ** 2;
  const disc = n * n - den * c;
  if (disc < 0) return null;
  const x1 = (-n + Math.sqrt(disc)) / den, x2 = (-n - Math.sqrt(disc)) / den;
  return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
}
function apCircleIntersections(c1, c2) {
  if (Math.abs(c1.x - c2.x) > 1) return apIntersectCirclesX(c1, c2);
  if (Math.abs(c1.y - c2.y) > 1) return apIntersectCirclesY(c1, c2);
  return [{ x: c1.x, y: c1.y }, { x: c1.x, y: c1.y }];
}
function apInversionTangent(aux, P) {
  const d2 = apSq(aux, P) - aux.radius ** 2;
  if (d2 < 0) return null;
  const pts = apCircleIntersections(aux, { x: P.x, y: P.y, radius: Math.sqrt(d2) });
  if (!pts) return null;
  return [{ m_1: P, m_2: pts[0] }, { m_1: P, m_2: pts[1] }];
}
function apExternalTangents(c1, c2) {
  let big = c1, small = c2;
  if (c1.radius <= c2.radius) { big = c2; small = c1; }
  const Rb = big.radius, Rs = small.radius;
  const aux = { x: big.x, y: big.y, radius: Rb - Rs };
  const lines = apInversionTangent(aux, small);
  if (!lines) return null;
  const contact = (ln, centre, r) => ({
    x: centre.x + (ln.m_2.x - big.x) * r / (Rb - Rs),
    y: centre.y + (ln.m_2.y - big.y) * r / (Rb - Rs),
  });
  return lines.map((ln) => ({ p: contact(ln, big, Rb), q: contact(ln, small, Rs) }));
}
function apGetExternalTangent(c1, c2, sign) {
  const both = apExternalTangents(c1, c2);
  if (!both) return null;
  const mid = { x: (both[0].p.x + both[0].q.x) / 2, y: (both[0].p.y + both[0].q.y) / 2 };
  return apOrient(c1, c2, mid) * sign > 0 ? both[0] : both[1];
}

/* NeubergSangakuCanvas.Compute / ComputeExcircle / GetIncircle / GetCircle. */
function apCompute(A, B, Cc) {
  const circum = apMeanCircle(apCircumcenter(A, B, Cc), A, B, Cc);
  const I = apIncenter(A, B, Cc);
  const incircle = apMeanCircle(I, apNearest(I, A, B), apNearest(I, B, Cc), apNearest(I, Cc, A));
  const excircles = [[A, B, Cc], [B, Cc, A], [Cc, A, B]].map(([p, q, r]) => {
    const J = apExcenter(p, q, r);
    return apMeanCircle(J, apNearest(J, p, q), apNearest(J, q, r), apNearest(J, r, p));
  });
  const flat = (c) => ({ x: c.center.x, y: c.center.y, radius: c.radius });
  const sign = -apOrient(A, B, Cc);
  const tAB = apGetExternalTangent(flat(excircles[0]), flat(excircles[1]), sign);
  const tBC = apGetExternalTangent(flat(excircles[1]), flat(excircles[2]), sign);
  const tCA = apGetExternalTangent(flat(excircles[2]), flat(excircles[0]), sign);
  if (!tAB || !tBC || !tCA) return { valid: false, circum, incircle, excircles };
  const Ap = apCross(tCA.p, tCA.q, tAB.p, tAB.q);
  const Bp = apCross(tAB.p, tAB.q, tBC.p, tBC.q);
  const Cp = apCross(tBC.p, tBC.q, tCA.p, tCA.q);
  const I1 = apIncenter(Ap, Bp, Cp);
  const inner = apMeanCircle(I1, apNearest(I1, Ap, Bp), apNearest(I1, Bp, Cp), apNearest(I1, Cp, Ap));
  const exPoints = excircles.map((e) => e.center);
  const outer = apMeanCircle(apCircumcenter(exPoints[0], exPoints[1], exPoints[2]), ...exPoints);
  const feet = [
    apCross(Ap, Bp, B, Cc), apCross(Ap, Bp, Cc, A),
    apCross(Bp, Cp, A, B), apCross(Bp, Cp, Cc, A),
    apCross(Cp, Ap, B, Cc), apCross(Cp, Ap, A, B),
  ];
  return { valid: [Ap, Bp, Cp].every((p) => Number.isFinite(p.x) &&
    Number.isFinite(p.y)), circum, incircle, excircles, tAB, tBC, tCA, Ap, Bp, Cp, inner, outer, feet };
}

/* Fixed shapes and a parameter grid, then seeded random triangles. */
const cases = [
  stateOf({ x: 100, y: 80 }, { x: 300, y: 100 }, { x: 200, y: 230 }), // acute
  stateOf({ x: 250, y: 120 }, { x: 180.17, y: 165.22 }, { x: 196.74, y: 125.21 }), // obtuse
  stateOf({ x: 60, y: 60 }, { x: 330, y: 60 }, { x: 60, y: 240 }), // right, degenerate
  stateOf({ x: 40, y: 150 }, { x: 360, y: 150 }, { x: 200, y: 145 }), // very flat
  stateOf({ x: 200, y: 30 }, { x: 205, y: 150 }, { x: 198, y: 270 }), // near vertical
  stateOf({ x: 30, y: 30 }, { x: 310, y: 180 }, { x: 90, y: 260 }), // scalene
  stateOf({ x: 120, y: 60 }, { x: 330, y: 120 }, { x: 140, y: 240 }), // obtuse at C
];
for (const radius of [20, 45, 70]) {
  for (let j = 0; j < 7; j++) {
    const a0 = j * 0.13, skew = (j % 3 - 1) * 0.17;
    const at = (a) => ({ x: 200 + radius * Math.cos(a), y: 150 + radius * Math.sin(a) });
    cases.push(stateOf(at(a0), at(a0 + 2 * Math.PI / 3 + skew), at(a0 + 4 * Math.PI / 3 - skew)));
  }
}
const rand = rng(1896);
for (let i = 0; i < 700; i++) {
  const pts = Array.from({ length: 3 }, () => ({ x: 15 + rand() * 370, y: 15 + rand() * 270 }));
  const twiceArea = (pts[1].x - pts[0].x) * (pts[2].y - pts[0].y) -
    (pts[1].y - pts[0].y) * (pts[2].x - pts[0].x);
  if (Math.abs(twiceArea) < 2500) continue;
  cases.push(stateOf(pts[0], pts[1], pts[2], i % 2 === 0));
}
check("the sample spans fixed shapes, a grid and hundreds of random triangles",
  cases.length > 500, `${cases.length} triangles`);

{
  const worst = {
    I: 0, inradius: 0, O: 0, circumradius: 0,
    exCentre: 0, exRadius: 0, tangent: 0,
    Ap: 0, inner: 0, innerRadius: 0, outer: 0, outerRadius: 0, feet: 0,
  };
  const tol = 1e-5;
  let compared = 0, appValid = 0, illConditioned = 0;
  for (const s of cases) {
    const g = C.geometry(s), ap = apCompute(s.A, s.B, s.C);
    /* Java's IntersectCirclesX/Y divide by a coordinate difference; when two
     * excentres are almost vertically or horizontally aligned its own answer
     * drifts by a fraction of a pixel. Those cases get a looser tolerance. */
    const ill = [[0, 1], [1, 2], [2, 0]].some(([i, j]) => {
      const p = g.excenters[i], q = g.excenters[j];
      return Number.isFinite(p.x) && (Math.abs(p.x - q.x) < 20 || Math.abs(p.y - q.y) < 20);
    });
    if (ill && g.valid && ap.valid) illConditioned++;
    const tolCase = ill ? 0.5 : tol;
    const ratio = (err) => err / tolCase;
    worst.I = Math.max(worst.I, pointError(g.I, ap.incircle.center));
    worst.inradius = Math.max(worst.inradius, Math.abs(g.incircle.radius - ap.incircle.radius));
    worst.O = Math.max(worst.O, pointError(g.O, ap.circum.center));
    worst.circumradius = Math.max(worst.circumradius, Math.abs(g.circumcircle.radius - ap.circum.radius));
    [0, 1, 2].forEach((i) => {
      worst.exCentre = Math.max(worst.exCentre, pointError(g.excenters[i], ap.excircles[i].center));
      worst.exRadius = Math.max(worst.exRadius, Math.abs(g.excircles[i].radius - ap.excircles[i].radius));
    });
    if (!ap.valid || !g.valid) continue;
    appValid++;
    [0, 1, 2].forEach((i) => {
      const a = g.tangents[i], b = [ap.tAB, ap.tBC, ap.tCA][i];
      worst.tangent = Math.max(worst.tangent, ratio(pointError(a.p, b.p)), ratio(pointError(a.q, b.q)));
    });
    worst.Ap = Math.max(worst.Ap, ratio(pointError(g.Ap, ap.Ap)), ratio(pointError(g.Bp, ap.Bp)),
      ratio(pointError(g.Cp, ap.Cp)));
    worst.inner = Math.max(worst.inner, ratio(pointError(g.inner.center, ap.inner.center)));
    worst.innerRadius = Math.max(worst.innerRadius, ratio(Math.abs(g.inner.radius - ap.inner.radius)));
    worst.outer = Math.max(worst.outer, ratio(pointError(g.outer.center, ap.outer.center)));
    worst.outerRadius = Math.max(worst.outerRadius, ratio(Math.abs(g.outer.radius - ap.outer.radius)));
    g.feet.forEach((p, i) => {
      const q = ap.feet[i];
      if (Number.isFinite(p.x) && Number.isFinite(q.x)) {
        worst.feet = Math.max(worst.feet, ratio(pointError(p, q)));
      }
    });
    compared++;
  }
  check("the incenter and inradius agree with FindIncenter/GetIncircle",
    worst.I < tol && worst.inradius < tol, `${worst.I}, ${worst.inradius}`);
  check("the circumcentre and circumradius agree with GetCircle",
    worst.O < tol && worst.circumradius < tol, `${worst.O}, ${worst.circumradius}`);
  check("all three excentres and exradii agree with ComputeExcircle",
    worst.exCentre < tol && worst.exRadius < tol, `${worst.exCentre}, ${worst.exRadius}`);
  check("the three selected fourth tangents have the applet's endpoints",
    worst.tangent < 1, `${worst.tangent}`);
  check("A', B', C' match the applet's Intersect calls",
    worst.Ap < 1, `${worst.Ap}`);
  check("the incircle of A'B'C' matches the applet's Circle1",
    worst.inner < 1 && worst.innerRadius < 1,
    `${worst.inner}, ${worst.innerRadius}`);
  check("the circle through the excentres matches the applet's CircleI",
    worst.outer < 1 && worst.outerRadius < 1,
    `${worst.outer}, ${worst.outerRadius}`);
  check("the six side-line intersections match the applet's connector dots",
    worst.feet < 1, `${worst.feet}`);
  check(`the full construction was compared on ${compared} usable triangles`,
    compared > 400 && appValid === compared, `${compared}/${cases.length}`);
  check(`only ${illConditioned} of those cases are numerically ill-conditioned`,
    illConditioned < compared / 4, `${illConditioned}/${compared}`);
}

/* --------------------------------------------- 3. the page's claims, tested */

{
  let acute = 0, obtuse = 0, degenerate = 0;
  let worstAcuteGap = 0, worstAcuteRadius = 0, worstTangentCircle = 0;
  let worstObtuseGap = 0, obtuseOutside = 0, exIdentity = 0;
  for (const s of cases) {
    const cl = C.claims(s);
    if (!cl.valid) { degenerate++; continue; }
    worstTangentCircle = Math.max(worstTangentCircle, cl.tangentError);
    exIdentity = Math.max(exIdentity, cl.exradiusIdentity);
    if (cl.acute) {
      acute++;
      worstAcuteGap = Math.max(worstAcuteGap, cl.centersCoincide);
      worstAcuteRadius = Math.max(worstAcuteRadius, cl.firstEquality, cl.secondEquality);
      if (!cl.inside) check("an acute triangle's common centre lies inside A'B'C'", false);
    } else {
      obtuse++;
      worstObtuseGap = Math.max(worstObtuseGap, cl.centersCoincide);
      if (!cl.inside) obtuseOutside++;
    }
  }
  check("the sample contains acute, obtuse and degenerate triangles",
    acute > 100 && obtuse > 100 && degenerate > 0, `${acute}/${obtuse}/${degenerate}`);
  check("the page's common-centre claim holds on every acute triangle",
    worstAcuteGap < 1e-7, `${worstAcuteGap}`);
  check("the page's r' = 2R + r = (r+ra+rb+rc)/2 holds on every acute triangle",
    worstAcuteRadius < 1e-7, `${worstAcuteRadius}`);
  check("the circle of radius 2R+r at the excentres' circumcentre touches all three fourth tangents",
    worstTangentCircle < 1e-7, `${worstTangentCircle}`);
  check("the exradius identity ra+rb+rc = 4R+r holds everywhere",
    exIdentity < 1e-9, `${exIdentity}`);
  check("for an obtuse triangle that circle is an excircle, not the incircle, of A'B'C'",
    obtuseOutside === obtuse && worstObtuseGap > 0.01,
    `${obtuseOutside}/${obtuse}, gap ${worstObtuseGap}`);
  const right = stateOf({ x: 60, y: 60 }, { x: 330, y: 60 }, { x: 60, y: 240 });
  check("a right triangle has a degenerate parallel pair, as in the applet",
    C.geometry(right).valid === false && apCompute(right.A, right.B, right.C).valid === false);
  const collinear = stateOf({ x: 10, y: 10 }, { x: 100, y: 10 }, { x: 200, y: 10 });
  check("a straight line has no excircles", C.geometry(collinear).valid === false);
  check("equal exradii (the applet's equilateral start) give no fourth tangents",
    C.geometry(C.start()).tangents.every((t) => t === null));
}

done("neuberg-sangaku");
