#!/usr/bin/env node
"use strict";

/*
 * Logic test for stereographic-projection/stereographic-projection-core.js.
 *
 *   node porting/check-stereographic-projection.mjs
 *
 * The applet is a 3D picture, so the "game" is the map from the plane to the
 * sphere. It is compared with two other transcriptions (the bytecode's own
 * x/y/z formulas, and a line-meets-sphere solve that uses none of the
 * applet's algebra) over every value of the H slider, and every claim of the
 * page (Hubert Shutrick's "Stereographic Projection and Radical Axes") is
 * tested numerically: angles kept, circles through N to lines, other circles
 * to circles, the "same size" section, the isosceles triangle in the proof,
 * radical axes, and the link with inversion.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("stereographic-projection/stereographic-projection-core.js", "StereographicProjectionCore");

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const len = (a) => Math.hypot(a.x, a.y, a.z);
const hs = [];
for (let v = C.LIMITS.h.min; v <= C.LIMITS.h.max; v++) hs.push(v / 100); // every H the slider reaches

// Plain pseudo-random numbers, so a failure can be repeated.
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet's opening values", [s.dist, s.radius, s.h, s.transparent], [35, 50, 0, true]);
  equal("their readings are 3.5, 1 and 0", C.values(s), { dist: 3.5, radius: 1, h: 0 });
  // A JScrollBar(0, value, 10, min, max) reaches max - 10, so 90, 190 and 190.
  equal("limits", C.NAMES.map((n) => [C.LIMITS[n].min, C.LIMITS[n].max]), [[0, 90], [0, 190], [-100, 190]]);
  equal("a slider is kept in range", [C.withValue(s, "dist", 500).dist, C.withValue(s, "radius", -3).radius,
    C.withValue(s, "h", -500).h, C.withValue(s, "h", 1e9).h], [90, 0, -100, 190]);
  check("moving a slider leaves the old position alone", s.dist === 35 && C.withValue(s, "dist", 10).dist === 10);
  equal("the sphere can be made opaque", C.withTransparent(s, false).transparent, false);
  check("a demo is explored once all three sliders have moved",
    !C.explored(s) && !C.explored(C.withValue(C.withValue(s, "dist", 20), "h", 5)) &&
    C.explored(C.withValue(C.withValue(C.withValue(s, "dist", 20), "radius", 5), "h", 5)) &&
    !C.explored(C.withValue(s, "dist", 35)));
  check("N and the centre of the sphere sit one apart", near(C.apex(0.4).y - C.centre(0.4).y, 1));
  const c = C.compute(s);
  equal("50 corners, 25 rays", [c.plane.length, c.onSphere.length, c.rays.length], [50, 50, 25]);
  check("the rays start at N and reach every second corner",
    c.rays.every((r, i) => r.from.y === 2 && r.to === c.plane[2 * i]));
  check("the axis runs from O to N", c.axis.from.y === 0 && c.axis.to.y === 2);
}

/* ------------------------------------- 2. the map, over every H the slider has */

/** The applet's own method, again, as literally as the bytecode reads: Recompute's loop. */
function appletProject(p, H) {
  const x = p.x, z = p.z;
  const t = 2 + H;
  const L12 = t * t + x * x + z * z;
  return { x: (2 * t * x) / L12, y: (t * t * H + t * (x * x + z * z)) / L12, z: (2 * t * z) / L12 };
}
/** No applet algebra at all: meet the line from N to the plane point with the sphere. */
function geometricProject(p, H) {
  const N = { x: 0, y: 2 + H, z: 0 }, S = { x: 0, y: 1 + H, z: 0 };
  const dir = sub(p, N); // N + t dir
  const f = sub(N, S);
  const a = dot(dir, dir), b = 2 * dot(f, dir); // c = |f|^2 - 1 = 0, N is on the sphere
  const t = -b / a; // the other root
  return { x: N.x + t * dir.x, y: N.y + t * dir.y, z: N.z + t * dir.z };
}

{
  let worst = 0, off = 0, back = 0, ray = 0, n = 0;
  for (const H of hs) {
    for (let k = 0; k < 40; k++) {
      const p = { x: (rnd() - 0.5) * 24, y: 0, z: (rnd() - 0.5) * 24 };
      const a = C.project(p, H), b = appletProject(p, H), g = geometricProject(p, H);
      worst = Math.max(worst, dist(a, b), dist(a, g));
      off = Math.max(off, Math.abs(len(sub(a, C.centre(H))) - 1)); // on the sphere
      back = Math.max(back, dist(C.unproject(a, H), p)); // and the way back
      const N = C.apex(H);
      ray = Math.max(ray, len(cross(sub(a, N), sub(p, N)))); // N, the image and the point are collinear
      n++;
    }
  }
  check(`the core, the bytecode's formulas and a line-meets-sphere solve agree (${n} points, every H)`, worst < 1e-9, worst);
  check("every image is on the sphere", off < 1e-9, off);
  check("unproject undoes project", back < 1e-8, back);
  check("N, the image and the point are on one line", ray < 1e-8, ray);
}
function dist(a, b) { return len(sub(a, b)); }

{
  // CreateSphereCircle, the applet's setup code, uses 4 / (4 + rho^2) and so on (H = 0).
  let worst = 0;
  const pts = C.planeCircle(3.5, 1, 50);
  for (const p of pts) {
    const q = 4 + p.x * p.x + p.z * p.z;
    const lit = { x: (4 * p.x) / q, y: (2 * (p.x * p.x + p.z * p.z)) / q, z: (4 * p.z) / q };
    worst = Math.max(worst, dist(lit, C.project(p, 0)));
  }
  check("the opening circle on the sphere is the one CreateSphereCircle builds", worst < 1e-12, worst);
  // CTKPolygon3D.DefinePoints: even N starts half a step round, odd N at 0.
  const even = C.planeCircle(0, 1, 50), odd = C.planeCircle(0, 1, 5);
  check("polygon corners start half a step round when their number is even",
    near(even[0].x, Math.cos(Math.PI / 50)) && near(odd[0].x, 1) && near(odd[0].z, 0));
}

/* ----------------------------------------------- 3. the page's claims, tried */

/** A circle in the plane (centre (c, 0, e), radius r) lifted to the sphere, many points. */
function lifted(cx, cz, r, H, n = 60) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    out.push(C.project({ x: cx + r * Math.cos(a), y: 0, z: cz + r * Math.sin(a) }, H));
  }
  return out;
}
/** Plane through three points: unit normal and offset. */
function planeThrough(a, b, c) {
  const n = cross(sub(b, a), sub(c, a));
  const l = len(n);
  const u = { x: n.x / l, y: n.y / l, z: n.z / l };
  return { n: u, k: dot(u, a) };
}

{
  // c) circles not through N go to circles: the image is flat, and round.
  let flat = 0, round = 0, trials = 0;
  for (const H of hs.filter((_, i) => i % 7 === 0)) {
    for (let k = 0; k < 6; k++) {
      const cx = (rnd() - 0.5) * 12, cz = (rnd() - 0.5) * 12, r = 0.1 + rnd() * 4;
      const pts = lifted(cx, cz, r, H);
      const pl = planeThrough(pts[0], pts[20], pts[40]);
      for (const q of pts) flat = Math.max(flat, Math.abs(dot(pl.n, q) - pl.k));
      // its centre is the foot of the sphere's centre on that plane
      const s = C.centre(H);
      const foot = { x: s.x + pl.n.x * (pl.k - dot(pl.n, s)), y: s.y + pl.n.y * (pl.k - dot(pl.n, s)), z: s.z + pl.n.z * (pl.k - dot(pl.n, s)) };
      const R0 = dist(foot, pts[0]);
      for (const q of pts) round = Math.max(round, Math.abs(dist(foot, q) - R0));
      trials++;
    }
  }
  check(`c) the image of a circle is flat (${trials} circles, many H)`, flat < 1e-8, flat);
  check("c) and round: all its points are one distance from one centre", round < 1e-8, round);
}

{
  // c) the radius of the circle on the sphere is half the gap between the images of the ends of a diameter.
  let worst = 0;
  for (let k = 0; k < 200; k++) {
    const H = (Math.round(rnd() * 290) - 100) / 100, cx = rnd() * 9, r = 0.1 + rnd() * 3.7;
    const state = { dist: Math.round(cx * 10), radius: Math.round(r * 50), h: Math.round(H * 100), transparent: true };
    const v = C.values(state), c = C.compute(state);
    const pts = lifted(v.dist, 0, v.radius, v.h, 90);
    const pl = planeThrough(pts[0], pts[30], pts[60]);
    const s = C.centre(v.h);
    const off = dot(pl.n, s) - pl.k;
    const R = Math.sqrt(Math.max(0, 1 - off * off)); // radius of a slice of the unit sphere
    worst = Math.max(worst, Math.abs(R - c.sphereRadius));
  }
  check("describe's radius (half of A'B') is the radius of the slice of the sphere", worst < 1e-7, worst);
}

{
  // c) the "same size" section in the proof, in the diagram (the plane z = 0). C is the pole of the circle on the
  // sphere, E is where NC meets the chord AB, and the horizontal line through E meets NA and NB at F and G.
  // The page says EA = EG, EB = EF (so FG = AB), and that the section is a circle as big as the one on the sphere;
  // the homothety from N then makes the circle in the plane of radius FG/2 * d/(d - y_E).
  let worst = 0, tried = 0;
  for (const H of [-1, -0.5, 0, 0.7, 1.9]) {
    for (let k = 0; k < 30; k++) {
      const cx = rnd() * 7, r = 0.2 + rnd() * 3;
      const A = C.project({ x: cx - r, y: 0, z: 0 }, H), B = C.project({ x: cx + r, y: 0, z: 0 }, H);
      const N = C.apex(H), S = C.centre(H), d = 2 + H;
      let u = { x: (A.x + B.x) / 2 - S.x, y: (A.y + B.y) / 2 - S.y };
      const l = Math.hypot(u.x, u.y);
      if (l < 1e-6) continue; // a great circle: its pole is not defined by its centre this way
      u = { x: u.x / l, y: u.y / l };
      const pole = { x: S.x + u.x, y: S.y + u.y };
      const dn = { x: pole.x - N.x, y: pole.y - N.y }, dab = { x: B.x - A.x, y: B.y - A.y };
      const den = dn.x * dab.y - dn.y * dab.x;
      if (Math.abs(den) < 1e-6) continue; // NC parallel to AB: E is at infinity
      const t = ((A.x - N.x) * dab.y - (A.y - N.y) * dab.x) / den;
      const E = { x: N.x + t * dn.x, y: N.y + t * dn.y };
      if (Math.abs(E.y - N.y) < 1e-6) continue;
      const hit = (P) => N.x + ((E.y - N.y) / (P.y - N.y)) * (P.x - N.x);
      const F = hit(A), G = hit(B);
      const EA = Math.hypot(A.x - E.x, A.y - E.y), EB = Math.hypot(B.x - E.x, B.y - E.y);
      const AB = Math.hypot(dab.x, dab.y);
      worst = Math.max(worst, Math.abs(EA - Math.abs(G - E.x)), Math.abs(EB - Math.abs(F - E.x)), Math.abs(Math.abs(F - G) - AB),
        Math.abs(r - (Math.abs(F - G) / 2) * Math.abs(d / (d - E.y))));
      tried++;
    }
  }
  check(`c) EA = EG, EB = EF, FG = AB, and the circle in the plane is its image (${tried} circles)`, tried > 60 && worst < 1e-7, worst);
}

{
  // a) angles are kept: two directions at a plane point, and the directions of their images.
  let worst = 0, n = 0;
  const eps = 1e-6;
  for (const H of hs.filter((_, i) => i % 11 === 0)) {
    for (let k = 0; k < 12; k++) {
      const p = { x: (rnd() - 0.5) * 16, y: 0, z: (rnd() - 0.5) * 16 };
      const a1 = rnd() * 6.2832, a2 = rnd() * 6.2832;
      const tangent = (a) => {
        const q = C.project({ x: p.x + eps * Math.cos(a), y: 0, z: p.z + eps * Math.sin(a) }, H);
        const q0 = C.project({ x: p.x - eps * Math.cos(a), y: 0, z: p.z - eps * Math.sin(a) }, H);
        return sub(q, q0);
      };
      const t1 = tangent(a1), t2 = tangent(a2);
      const onSphere = Math.acos(dot(t1, t2) / (len(t1) * len(t2)));
      let inPlane = Math.abs(a1 - a2) % 6.283185307179586;
      if (inPlane > Math.PI) inPlane = 2 * Math.PI - inPlane;
      worst = Math.max(worst, Math.abs(onSphere - inPlane));
      n++;
    }
  }
  check(`a) angles are preserved (${n} pairs of directions)`, worst < 1e-5, worst);
}

{
  // ... but lengths and areas are not: the local scale factor is 2d / (d^2 + rho^2).
  const H = 0, eps = 1e-6;
  const scale = (x) => dist(C.project({ x: x + eps, y: 0, z: 0 }, H), C.project({ x, y: 0, z: 0 }, H)) / eps;
  check("lengths are not kept: the scale is 1 at O, 1/2 at distance 2, and falls off outside",
    near(scale(0), 1, 1e-5) && near(scale(2), 0.5, 1e-5) && scale(10) < 0.04 && !near(scale(0), scale(3), 1e-3));
  for (const h of [-0.7, 0, 1.3]) {
    const d = 2 + h;
    check(`the scale is 2d/(d^2+rho^2) at H = ${h}`, near(
      dist(C.project({ x: 3 + eps, y: 0, z: 0 }, h), C.project({ x: 3, y: 0, z: 0 }, h)) / eps, 2 * d / (d * d + 9), 1e-5));
  }
}

{
  // b) circles through N go to lines, and every line comes from one.
  // (1) a line in the plane, lifted: the points and N lie in one plane.
  let flat = 0, lines = 0;
  for (const H of [-1, -0.3, 0, 0.9, 1.9]) {
    for (let k = 0; k < 20; k++) {
      const a = { x: (rnd() - 0.5) * 10, y: 0, z: (rnd() - 0.5) * 10 };
      const dir = { x: Math.cos(rnd() * 6), y: 0, z: Math.sin(rnd() * 6) };
      const pts = [-3, -1, 0.5, 2, 6].map((t) => C.project({ x: a.x + t * dir.x, y: 0, z: a.z + t * dir.z }, H));
      const N = C.apex(H);
      const pl = planeThrough(N, pts[0], pts[1]);
      for (const q of pts) flat = Math.max(flat, Math.abs(dot(pl.n, q) - pl.k));
      lines++;
    }
  }
  check(`b) the image of a line passes through N and lies in a plane with it (${lines} lines)`, flat < 1e-8, flat);
  // (2) the other way: a plane through N cuts a circle through N; its points go to a straight line.
  let straight = 0, cuts = 0;
  for (const H of [-0.8, 0, 1.1]) {
    const S = C.centre(H), N = C.apex(H);
    for (let k = 0; k < 20; k++) {
      // A plane through N: normal n at random, as long as the plane really cuts the sphere and is not horizontal.
      let n = { x: rnd() - 0.5, y: rnd() - 0.5, z: rnd() - 0.5 };
      const l = len(n); n = { x: n.x / l, y: n.y / l, z: n.z / l };
      // points of the circle: sphere points q with n . (q - N) = 0, found by rotating about the circle's axis
      const off = dot(n, sub(N, S));
      const c0 = { x: S.x + n.x * off, y: S.y + n.y * off, z: S.z + n.z * off };
      const rc = Math.sqrt(Math.max(0, 1 - off * off));
      if (rc < 0.05 || Math.abs(n.y) < 0.05) continue;
      let u = cross(n, { x: 1, y: 0, z: 0 }); if (len(u) < 0.1) u = cross(n, { x: 0, y: 1, z: 0 });
      const ul = len(u); u = { x: u.x / ul, y: u.y / ul, z: u.z / ul };
      const w = cross(n, u);
      const flatPts = [0.4, 1.3, 2.2, 3.1, 4.4, 5.5].map((a) => C.unproject({
        x: c0.x + rc * (Math.cos(a) * u.x + Math.sin(a) * w.x),
        y: c0.y + rc * (Math.cos(a) * u.y + Math.sin(a) * w.y),
        z: c0.z + rc * (Math.cos(a) * u.z + Math.sin(a) * w.z),
      }, H));
      const dir = sub(flatPts[1], flatPts[0]);
      for (const q of flatPts) straight = Math.max(straight, len(cross(dir, sub(q, flatPts[0]))) / len(dir));
      cuts++;
    }
  }
  check(`b) a circle through N goes to a straight line (${cuts} circles)`, cuts > 20 && straight < 1e-7, straight);
}

{
  // The proof's triangle: D is where the tangent at C meets the xy-plane (in the plane through N, C, O); DC = DC'.
  let worst = 0, n = 0;
  for (const H of hs.filter((_, i) => i % 13 === 0)) {
    for (let k = 0; k < 8; k++) {
      const x = (rnd() - 0.5) * 14, p = { x, y: 0, z: 0 };
      const Q = C.project(p, H), S = C.centre(H);
      // tangent line at Q, in the plane z = 0: direction perpendicular to Q - S there
      const rad = sub(Q, S), tan = { x: -rad.y, y: rad.x, z: 0 };
      if (Math.abs(tan.y) < 1e-9) continue;
      const t = -Q.y / tan.y;
      const D = { x: Q.x + t * tan.x, y: 0, z: 0 };
      worst = Math.max(worst, Math.abs(dist(D, Q) - dist(D, p)));
      n++;
    }
  }
  check(`the proof's triangle D C C' is isosceles (${n} cases)`, n > 50 && worst < 1e-8, worst);
}

/* ---------------------------------------------------------- radical axes */

{
  // Circles x^2 + y^2 + a x + b y + c = 0; centre (-a/2, -b/2); L(S) = a x + b y + c.
  const circle = (cx, cz, r) => ({ a: -2 * cx, b: -2 * cz, c: cx * cx + cz * cz - r * r });
  const power = (S, x, z) => x * x + z * z + S.a * x + S.b * z + S.c;
  let axisPower = 0, orth = 0, meet = 0, trio = 0, centreOk = 0, sph = 0, trials = 0;
  for (let k = 0; k < 150; k++) {
    const c1 = [rnd() * 10 - 5, rnd() * 10 - 5, 0.3 + rnd() * 3], c2 = [rnd() * 10 - 5, rnd() * 10 - 5, 0.3 + rnd() * 3];
    const c3 = [rnd() * 10 - 5, rnd() * 10 - 5, 0.3 + rnd() * 3];
    const S1 = circle(...c1), S2 = circle(...c2), S3 = circle(...c3);
    centreOk = Math.max(centreOk, Math.abs(-S1.a / 2 - c1[0]), Math.abs(-S1.b / 2 - c1[1]));
    const A = S1.a - S2.a, B = S1.b - S2.b, Cc = S1.c - S2.c; // the radical axis A x + B y + C = 0
    if (Math.hypot(A, B) < 0.5) continue;
    const m = Math.hypot(A, B), foot = { x: (-A * Cc) / (m * m), z: (-B * Cc) / (m * m) }, dir = { x: -B / m, z: A / m };
    // (1) equal powers along it; (2) it is orthogonal to the line of centres
    for (const t of [-7, -1, 0, 2, 9]) {
      const x = foot.x + t * dir.x, z = foot.z + t * dir.z;
      axisPower = Math.max(axisPower, Math.abs(power(S1, x, z) - power(S2, x, z)));
    }
    orth = Math.max(orth, Math.abs(dir.x * (c1[0] - c2[0]) + dir.z * (c1[1] - c2[1])) / Math.hypot(c1[0] - c2[0], c1[1] - c2[1]));
    // (3) where the circles really cross, the crossing points are on the line
    const d = Math.hypot(c1[0] - c2[0], c1[1] - c2[1]);
    if (d < c1[2] + c2[2] && d > Math.abs(c1[2] - c2[2])) {
      const aa = (c1[2] ** 2 - c2[2] ** 2 + d * d) / (2 * d), hh = Math.sqrt(c1[2] ** 2 - aa * aa);
      const ux = (c2[0] - c1[0]) / d, uz = (c2[1] - c1[1]) / d;
      for (const sgn of [-1, 1]) {
        const px = c1[0] + aa * ux - sgn * hh * uz, pz = c1[1] + aa * uz + sgn * hh * ux;
        meet = Math.max(meet, Math.abs(A * px + B * pz + Cc) / m, Math.abs(power(S1, px, pz)));
      }
    }
    // (4) three circles: the three axes meet in a point (their equations sum to zero)
    const L12 = [S1.a - S2.a, S1.b - S2.b, S1.c - S2.c], L23 = [S2.a - S3.a, S2.b - S3.b, S2.c - S3.c];
    const det = L12[0] * L23[1] - L12[1] * L23[0];
    if (Math.abs(det) > 0.5) {
      const x = (-L12[2] * L23[1] + L12[1] * L23[2]) / det, z = (-L12[0] * L23[2] + L12[2] * L23[0]) / det;
      trio = Math.max(trio, Math.abs(power(S1, x, z) - power(S3, x, z)), Math.abs(power(S1, x, z) - power(S2, x, z)));
    }
    // (5) the sphere's definition: the two lifted circles lie in two planes; the line where the planes meet
    //     goes back to the radical axis.
    const H = [0, 0.5, -0.6][k % 3];
    const pl = [c1, c2].map((c) => { const q = lifted(c[0], c[1], c[2], H, 40); return planeThrough(q[0], q[13], q[27]); });
    const dirL = cross(pl[0].n, pl[1].n);
    if (len(dirL) > 1e-3) {
      // a point on both planes: solve with the third equation direction . x = 0
      const n1 = pl[0].n, n2 = pl[1].n;
      const k1 = pl[0].k, k2 = pl[1].k;
      const u = cross(n2, dirL), w = cross(dirL, n1), s = dot(dirL, dirL);
      const base = { x: (k1 * u.x + k2 * w.x) / s, y: (k1 * u.y + k2 * w.y) / s, z: (k1 * u.z + k2 * w.z) / s };
      for (const t of [-0.6, 0.3, 0.9]) {
        const q = { x: base.x + t * dirL.x, y: base.y + t * dirL.y, z: base.z + t * dirL.z };
        if (Math.abs(C.apex(H).y - q.y) < 1e-3) continue;
        const f = C.unproject(q, H);
        sph = Math.max(sph, Math.abs(power(S1, f.x, f.z) - power(S2, f.x, f.z)) / Math.max(1, Math.abs(f.x) + Math.abs(f.z)) ** 2);
      }
    }
    trials++;
  }
  check(`the centre of x^2 + y^2 + ax + by + c = 0 is (-a/2, -b/2)`, centreOk < 1e-12, centreOk);
  check(`the line L(S1) - L(S2) = 0 has equal power for both circles (${trials} pairs)`, axisPower < 1e-8, axisPower);
  check("the radical axis is orthogonal to the line of centres", orth < 1e-9, orth);
  check("it passes through the points where the circles cross", meet < 1e-8, meet);
  check("three radical axes meet in one point", trio < 1e-7, trio);
  check("the planes of the lifted circles meet in a line that projects onto the radical axis", sph < 1e-6, sph);
}

{
  // "Stereographic projection is a model of inversion": with the sphere resting on the plane (H = 0),
  // reflecting the sphere in its equator and projecting again is inversion in the circle of radius 2 about O.
  let worst = 0, constant = 0;
  for (let k = 0; k < 40; k++) {
    const p = { x: (rnd() - 0.5) * 12, y: 0, z: (rnd() - 0.5) * 12 };
    const q = C.project(p, 0);
    const mirror = { x: q.x, y: 2 * C.centre(0).y - q.y, z: q.z };
    const p2 = C.unproject(mirror, 0);
    worst = Math.max(worst, Math.abs(Math.hypot(p.x, p.z) * Math.hypot(p2.x, p2.z) - 4));
    // inverse points are on the same ray from O
    constant = Math.max(constant, Math.abs(p.x * p2.z - p.z * p2.x));
  }
  check("reflecting in the sphere's equator is inversion in the circle of radius 2 about O (H = 0)", worst < 1e-9 && constant < 1e-9, worst);
}

/* ------------------------------------------------------------ 4. what is said */

{
  const s = C.start();
  check("the opening text names the resting sphere and a circle clear of O",
    /rests on the plane/.test(C.describe(s)) && /clear of O/.test(C.describe(s)), C.describe(s));
  check("a circle of radius 0 is called a point", /single point/.test(C.describe(C.withValue(s, "radius", 0))));
  // H = 0: the circle of radius 2 about O goes to the equator, a great circle.
  const eq = C.withValue(C.withValue(s, "dist", 0), "radius", 100);
  check("the circle of radius 2 about O goes to the equator, a great circle", /great circle/.test(C.describe(eq)) && /goes around O/.test(C.describe(eq)));
  check("a lifted sphere and a sunken one are described",
    /lifted 1 above/.test(C.describe(C.withValue(s, "h", 100))) && /sinks 0.5 into/.test(C.describe(C.withValue(s, "h", -50))));
}

done("stereographic-projection");
