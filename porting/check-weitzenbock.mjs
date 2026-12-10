#!/usr/bin/env node
"use strict";

/*
 * Logic test for weitzenbock/weitzenbock-core.js.
 *
 *   node porting/check-weitzenbock.mjs
 *
 * Every ordered triangle whose corners come from the 4x4 lattice
 * (3360 triangles) is tried, plus 3000 seeded random triangles. The
 * claims tested are: a^2+b^2+c^2 >= 4√3 S; the scaled form
 * S_a+S_b+S_c >= 3S; for an interior Fermat point the identity
 * S_a+S_b+S_c = 3S + S_|x-y| + S_|y-z| + S_|z-x| with 120° at F and the
 * three Napoleon lines through F; the pairwise |x-y| >= |a-b| and its
 * cyclic partners; Hadwiger–Finsler in both forms; at a wide corner,
 * F at that corner and the corresponding inequality; F minimising
 * XA+XB+XC against a fine grid of rival points X; and equality only
 * for an equilateral triangle. A second, independent transcription
 * (rotation by 60° for the Napoleon points, determinant line
 * intersections for F) is compared with the core on every triangle.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("weitzenbock/weitzenbock-core.js", "WeitzenbockCore");
const SQRT3 = Math.sqrt(3);
const LIMIT = (2 * Math.PI) / 3;
const E = (k) => (SQRT3 / 4) * k * k;
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/* -------------------------------- second transcription, written afresh */

function rot(p, about, ang) {
  const co = Math.cos(ang), si = Math.sin(ang);
  const vx = p.x - about.x, vy = p.y - about.y;
  return { x: about.x + vx * co - vy * si, y: about.y + vx * si + vy * co };
}
function outward2(p, q, opp) {
  const c1 = rot(q, p, Math.PI / 3);
  const c2 = rot(q, p, -Math.PI / 3);
  // the candidate on the opposite side of line pq from opp
  return Math.sign(cross(p, q, c1)) !== Math.sign(cross(p, q, opp)) ? c1 : c2;
}
function intersect2(p, q, r, t) {
  // Solve p + u(q-p) = r + v(t-r) by Cramer's rule on the 2x2 system.
  const a = q.x - p.x, b = -(t.x - r.x);
  const c = q.y - p.y, d = -(t.y - r.y);
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) return null;
  const ex = r.x - p.x, ey = r.y - p.y;
  const u = (ex * d - b * ey) / det;
  return { x: p.x + a * u, y: p.y + c * u };
}
function angle2(v, p, q) {
  const ux = p.x - v.x, uy = p.y - v.y, wx = q.x - v.x, wy = q.y - v.y;
  return Math.acos(Math.max(-1, Math.min(1, (ux * wx + uy * wy) / (dist(v, p) * dist(v, q)))));
}
function fermat2(s) {
  const wide =
    angle2(s.A, s.B, s.C) > LIMIT ? "A" :
    angle2(s.B, s.C, s.A) > LIMIT ? "B" :
    angle2(s.C, s.A, s.B) > LIMIT ? "C" : null;
  if (wide) return { point: { ...s[wide] }, wide };
  const Ap = outward2(s.B, s.C, s.A), Bp = outward2(s.C, s.A, s.B), Cp = outward2(s.A, s.B, s.C);
  const p1 = intersect2(s.A, Ap, s.B, Bp);
  const p2 = intersect2(s.B, Bp, s.C, Cp);
  const p3 = intersect2(s.C, Cp, s.A, Ap);
  return {
    wide,
    point: { x: (p1.x + p2.x + p3.x) / 3, y: (p1.y + p2.y + p3.y) / 3 },
  };
}

/* ------------------------------------------------------------ triangle sets */

const lattice = [];
for (let i = 0; i <= 3; i++)
  for (let j = 0; j <= 3; j++) lattice.push({ x: i, y: j });

const triangles = [];
for (const A of lattice)
  for (const B of lattice)
    for (const Cc of lattice) {
      if (A === B || B === Cc || A === Cc) continue;
      if (cross(A, B, Cc) === 0) continue;
      triangles.push({ A, B, C: Cc });
    }

const rand = rng(20261210);
const randomTriangles = [];
for (let t = 0; t < 3000; t++) {
  randomTriangles.push({
    A: { x: rand() * 6 - 3, y: rand() * 6 - 3 },
    B: { x: rand() * 6 - 3, y: rand() * 6 - 3 },
    C: { x: rand() * 6 - 3, y: rand() * 6 - 3 },
  });
}
const all = triangles.concat(randomTriangles).filter((s) => !C.isDegenerate(s));

const angleDeg = (rad) => (rad * 180) / Math.PI;

/* ------------------------------------------------------------ 1. start */

{
  const s = C.start({});
  check("start: 400x300 corners", near(s.A.x, 150, 1e-9) && near(s.A.y, 170, 1e-9) &&
    near(s.B.x, 250, 1e-9) && near(s.B.y, 170, 1e-9) &&
    near(s.C.x, 225, 1e-9) && near(s.C.y, 150 - 50 * (SQRT3 / 2) - 10, 1e-9));
  const s2 = C.start({ width: 800, height: 600 });
  check("start: 800x600 corners", near(s2.A.x, 300, 1e-9) && near(s2.B.x, 500, 1e-9) &&
    near(s2.A.y, 320, 1e-9) && near(s2.C.y, 300 - 100 * (SQRT3 / 2) - 10, 1e-9));
}

/* ------------------------------------------------------------ 2. moves / immutability */

{
  const s = C.start({});
  const snapshot = JSON.stringify(s);
  const moved = C.withPoint(s, "A", { x: 10, y: 20 });
  check("withPoint: moves only the named corner, input unchanged",
    JSON.stringify(s) === snapshot && moved.A.x === 10 && moved.A.y === 20 &&
    moved.B.x === s.B.x && moved.C.x === s.C.x);
  check("move(): refuses junk, accepts a named point",
    C.move(s, null) === null && C.move(s, {}) === null &&
    C.withPoint(s, "Z", { x: 1, y: 1 }).A.x === s.A.x &&
    C.move(s, { point: "B", to: { x: 1, y: 2 } }).B.x === 1);
  check("result: a demo is never won or lost", C.result(s) === null);
}

/* ------------------------------------------------------------ 3. degenerate */

{
  const s = { A: { x: 0, y: 0 }, B: { x: 2, y: 0 }, C: { x: 4, y: 0 } };
  const m = C.measurements(s);
  check("degenerate: no Fermat point, claims all false, nothing throws",
    m.degenerate === true && m.fermat === null &&
    Object.values(C.claims(s)).every((v) => v === false));
  const coincident = { A: { x: 1, y: 1 }, B: { x: 1, y: 1 }, C: { x: 3, y: 2 } };
  check("coincident corners: degenerate, no Fermat point",
    C.isDegenerate(coincident) && C.fermatPoint(coincident) === null);
}

/* ------------------------------------------- 4. second transcription agrees */

{
  let napOk = true, ferOk = true, wideOk = true, n = 0;
  for (const s of all) {
    const core = C.napoleon(s);
    const tol = 1e-7 * Math.max(1, dist(s.A, s.B), dist(s.B, s.C), dist(s.C, s.A));
    const mine = {
      Ap: outward2(s.B, s.C, s.A),
      Bp: outward2(s.C, s.A, s.B),
      Cp: outward2(s.A, s.B, s.C),
    };
    for (const k of ["Ap", "Bp", "Cp"]) {
      if (dist(core[k], mine[k]) > tol) napOk = false;
    }
    // outward: equilateral, and the new vertex across the side from the corner
    const pairs = [[s.B, s.C, s.A, core.Ap], [s.C, s.A, s.B, core.Bp], [s.A, s.B, s.C, core.Cp]];
    for (const [p, q, opp, apex] of pairs) {
      if (!near(dist(p, apex), dist(p, q), tol) || !near(dist(q, apex), dist(p, q), tol)) napOk = false;
      if (Math.sign(cross(p, q, opp)) === Math.sign(cross(p, q, apex))) napOk = false;
    }
    const f2 = fermat2(s);
    const f1 = C.fermatPoint(s);
    if (!f1 || dist(f1, f2.point) > tol) ferOk = false;
    if (C.obtuseVertex(s) !== f2.wide) wideOk = false;
    n++;
  }
  check(`second transcription: Napoleon points (all ${n} triangles)`, napOk);
  check(`second transcription: Fermat point (all ${n} triangles)`, ferOk);
  check("second transcription: wide corner is the strictly-over-120 one", wideOk);
}

/* ------------------------------------------- 5. the inequalities hold everywhere */

{
  let wOk = true, scaledOk = true, hfOk = true, hfaOk = true, eqOnly = true;
  for (const s of all) {
    const m = C.measurements(s);
    const tol = 1e-7 * Math.max(1, m.sumSquares);
    if (m.sumSquares + tol < m.weitzenbockRight) wOk = false;
    if (m.equilateralSum + tol < 3 * m.area) scaledOk = false;
    const { a, b, c } = m.sides;
    const hfRight = m.weitzenbockRight + (a - b) ** 2 + (b - c) ** 2 + (c - a) ** 2;
    if (m.sumSquares + tol < hfRight) hfOk = false;
    const haRight = 3 * m.area + m.sideDiffAreas.ab + m.sideDiffAreas.bc + m.sideDiffAreas.ca;
    if (m.equilateralSum + tol < haRight) hfaOk = false;
    const equalSides = near(a, b, 1e-9) && near(b, c, 1e-9);
    if (near(m.sumSquares, m.weitzenbockRight, tol) && !equalSides) eqOnly = false;
    if (!Object.values(C.claims(s)).every(Boolean)) {
      // claims() must agree on every non-degenerate triangle in the sets
      wOk = false;
    }
  }
  check("Weitzenbock: a^2+b^2+c^2 >= 4√3 S (every triangle)", wOk);
  check("scaled form: S_a+S_b+S_c >= 3S (every triangle)", scaledOk);
  check("Hadwiger–Finsler, sides form (5) (every triangle)", hfOk);
  check("Hadwiger–Finsler, areas form (6) (every triangle)", hfaOk);
  check("equality in Weitzenbock only for equal sides", eqOnly);
}

/* ------------------------------------------- 6. interior Fermat point */

{
  let idOk = true, angOk = true, concOk = true, pairOk = true, tileOk = true, n = 0;
  for (const s of all) {
    const m = C.measurements(s);
    if (m.moreThan120) continue;
    // skip the exact-120 boundary here; it is section 7
    if (Math.max(m.angles.A, m.angles.B, m.angles.C) >= LIMIT - 1e-9) continue;
    n++;
    const tol = 1e-7 * Math.max(1, m.sumSquares);
    const { x, y, z } = m.distances;
    const right = 3 * m.area + E(Math.abs(x - y)) + E(Math.abs(y - z)) + E(Math.abs(z - x));
    if (Math.abs(m.equilateralSum - right) > tol) idOk = false;
    const F = m.fermat;
    if (Math.abs(C.angleAt(F, s.A, s.B) - LIMIT) > 1e-7) angOk = false;
    if (Math.abs(C.angleAt(F, s.B, s.C) - LIMIT) > 1e-7) angOk = false;
    if (Math.abs(C.angleAt(F, s.C, s.A) - LIMIT) > 1e-7) angOk = false;
    if (m.concurrencySpread > 1e-7 * Math.max(1, m.sides.a)) concOk = false;
    const { a, b, c } = m.sides;
    const t = 1e-7 * Math.max(1, a, b, c);
    if (Math.abs(x - y) + t < Math.abs(a - b)) pairOk = false;
    if (Math.abs(y - z) + t < Math.abs(b - c)) pairOk = false;
    if (Math.abs(z - x) + t < Math.abs(c - a)) pairOk = false;
    // each outward equilateral: three copies of the F-triangle on that
    // side, plus the small equilateral on the difference of its distances
    if (Math.abs(m.equilateralAreas.a - (3 * C.triangleArea(F, s.B, s.C) + E(Math.abs(y - z)))) > tol) tileOk = false;
    if (Math.abs(m.equilateralAreas.b - (3 * C.triangleArea(F, s.C, s.A) + E(Math.abs(z - x)))) > tol) tileOk = false;
    if (Math.abs(m.equilateralAreas.c - (3 * C.triangleArea(F, s.A, s.B) + E(Math.abs(x - y)))) > tol) tileOk = false;
  }
  check(`identity (3) holds for interior F (${n} triangles)`, idOk);
  check("120° at F between every pair of corners (interior)", angOk);
  check("AA', BB', CC' concur at F (interior)", concOk);
  check("pairwise |x-y| >= |a-b|, |y-z| >= |b-c|, |z-x| >= |c-a| (interior)", pairOk);
  check("each S_side = 3·(F-triangle) + S_difference (interior)", tileOk);
}

/* ------------------------------------------- 7. wide angles, incl. exactly 120° */

{
  let wideOk = true, wideEOk = true, refinedOk = true, nWide = 0;
  for (const s of all) {
    const m = C.measurements(s);
    if (!m.moreThan120) continue;
    nWide++;
    const w = m.obtuseVertex;
    if (!m.fermat || dist(m.fermat, s[w]) > 1e-9 * Math.max(1, m.sides.a)) wideOk = false;
    const oppSide = w === "A" ? "a" : w === "B" ? "b" : "c";
    if (m.equilateralAreas[oppSide] + 1e-9 < 3 * m.area) wideEOk = false;
    const { x, y, z } = m.distances;
    const right = 3 * m.area + E(Math.abs(x - y)) + E(Math.abs(y - z)) + E(Math.abs(z - x));
    const tol = 1e-7 * Math.max(1, m.sumSquares);
    if (m.equilateralSum + tol < right) refinedOk = false;
  }
  check(`angle over 120°: F is the wide corner (${nWide} triangles)`, wideOk && nWide > 0);
  check("angle over 120°: equilateral on the opposite side >= 3S", wideEOk);
  check("angle over 120°: sum >= 3S with the Fermat differences (refined (4))", refinedOk);

  // angles of 119°, 120°, 121° at C, with CA = 2 and CB = 3
  const at = (deg) => {
    const th = (deg * Math.PI) / 180;
    return {
      A: { x: 2, y: 0 },
      B: { x: 3 * Math.cos(th), y: 3 * Math.sin(th) },
      C: { x: 0, y: 0 },
    };
  };
  const s119 = at(119), s120 = at(120), s121 = at(121);
  check("119° at C: no wide corner, F inside",
    C.obtuseVertex(s119) === null && dist(C.fermatPoint(s119), s119.C) > 1e-3);
  check("121° at C: wide corner is C, F is C",
    C.obtuseVertex(s121) === "C" && dist(C.fermatPoint(s121), s121.C) < 1e-12);
  const m120 = C.measurements(s120);
  const tol120 = 1e-8 * Math.max(1, m120.sumSquares);
  const fE120 = m120.fermatDiffAreas;
  check("exactly 120° at C: F is C and identity (3) holds as the limit",
    C.obtuseVertex(s120) === null &&
    dist(m120.fermat, s120.C) <= 1e-6 &&
    Math.abs(m120.equilateralSum - (3 * m120.area + fE120.xy + fE120.yz + fE120.zx)) <= tol120 &&
    Object.values(C.claims(s120)).every(Boolean));
  check("angleAt sanity: 119/120/121 measured in degrees",
    near(angleDeg(C.angleAt(s119.C, s119.A, s119.B)), 119, 1e-9) &&
    near(angleDeg(C.angleAt(s120.C, s120.A, s120.B)), 120, 1e-9) &&
    near(angleDeg(C.angleAt(s121.C, s121.A, s121.B)), 121, 1e-9));
}

/* ------------------------------------------- 8. F minimises XA+XB+XC */

{
  let minOk = true, tested = 0;
  const rivals = (s) => {
    const xs = [s.A.x, s.B.x, s.C.x], ys = [s.A.y, s.B.y, s.C.y];
    const lox = Math.min(...xs) - 1, hix = Math.max(...xs) + 1;
    const loy = Math.min(...ys) - 1, hiy = Math.max(...ys) + 1;
    const pts = [];
    for (let px = lox; px <= hix + 1e-9; px += 0.5)
      for (let py = loy; py <= hiy + 1e-9; py += 0.5) pts.push({ x: px, y: py });
    return pts;
  };
  const sumAt = (s, X) => dist(X, s.A) + dist(X, s.B) + dist(X, s.C);
  // every lattice triangle (the exhaustive set), rivals on a 0.5 grid
  for (const s of triangles) {
    const F = C.fermatPoint(s);
    const best = sumAt(s, F);
    const tol = 1e-9 * Math.max(1, best);
    for (const X of rivals(s)) {
      tested++;
      if (sumAt(s, X) + tol < best) { minOk = false; break; }
    }
    if (!minOk) break;
  }
  check(`F minimises XA+XB+XC against ${tested} rival points (lattice set)`, minOk);
}

/* ------------------------------------------- 9. equilateral, reflected points */

{
  const s = { A: { x: 0, y: 0 }, B: { x: 2, y: 0 }, C: { x: 1, y: SQRT3 } };
  const m = C.measurements(s);
  const centroid = { x: 1, y: SQRT3 / 3 };
  check("equilateral: F is the centre, x=y=z, equality throughout",
    dist(m.fermat, centroid) < 1e-12 &&
    near(m.distances.x, m.distances.y, 1e-12) && near(m.distances.y, m.distances.z, 1e-12) &&
    near(m.sumSquares, m.weitzenbockRight, 1e-9) &&
    near(m.equilateralSum, 3 * m.area, 1e-9));

  let reflOk = true;
  for (const t of all.slice(0, 500)) {
    const mm = C.measurements(t);
    if (!mm.fermat) continue;
    const { Fa, Fb, Fc } = mm.reflected;
    const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    if (dist(mid(Fa, mm.fermat), mid(t.B, t.C)) > 1e-7) reflOk = false;
    if (dist(mid(Fb, mm.fermat), mid(t.C, t.A)) > 1e-7) reflOk = false;
    if (dist(mid(Fc, mm.fermat), mid(t.A, t.B)) > 1e-7) reflOk = false;
    if (!near(C.triangleArea(t.B, t.C, Fa), C.triangleArea(t.B, t.C, mm.fermat), 1e-7)) reflOk = false;
  }
  check("reflected points complete the parallelograms on each side", reflOk);
}

done("weitzenbock");
