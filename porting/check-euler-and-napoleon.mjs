#!/usr/bin/env node
"use strict";

/*
 * Logic test for euler-and-napoleon/euler-and-napoleon-core.js.
 *
 *   node porting/check-euler-and-napoleon.mjs
 *
 * The applet's own method (Rotate, Intersect with its "nearly parallel"
 * cut-off, Barycenter, FindCircumcenter) is written out a second time and
 * compared with the core on every triangle with corners in a grid, in every
 * order. The cut-the-knot page's statements are then tested on the same
 * triangles, including the ten Euler lines through the centroid.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("euler-and-napoleon/euler-and-napoleon-core.js", "EulerAndNapoleonCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (p, q, tol = 1e-6) => dist(p, q) <= tol;

/* ------------------------------------------- the applet, transcribed again */

function rotate(p0, p1, angle, sense) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const x = p0.x + c * (p1.x - p0.x) - sense * s * (p1.y - p0.y);
  const y = p0.y + sense * s * (p1.x - p0.x) + c * (p1.y - p0.y);
  return { x, y };
}
function intersect(p, q, r, s) {
  const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
  const x = b1 * c2 - b2 * c1, y = c1 * a2 - c2 * a1, d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return { x: NaN, y: NaN };
  return { x: x / d, y: y / d };
}
const bary = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });
const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
function circumcenter(p, q, r) {
  const m = midpoint(p, q), n = midpoint(q, r);
  const m2 = { x: m.x + (q.y - p.y), y: m.y - (q.x - p.x) };
  const n2 = { x: n.x + (r.y - q.y), y: n.y - (r.x - q.x) };
  return intersect(m, m2, n, n2);
}
function applet(A, B, Cc) {
  const angle = 1.0471975511965976;
  const Ap = rotate(B, Cc, angle, -1);
  const Bp = rotate(Cc, A, angle, -1);
  const Cp = rotate(A, B, angle, -1);
  const F = bary(intersect(A, Ap, B, Bp), intersect(B, Bp, Cc, Cp), intersect(Cc, Cp, A, Ap));
  return {
    Ap, Bp, Cp, F,
    Aq: bary(Ap, B, Cc), Am: midpoint(B, Cc), G: bary(A, B, Cc), Gf: bary(B, Cc, F),
  };
}

/* --------------------------------------------------------------- the cases */

// Every ordered triple of distinct points of a skew 5 x 4 grid.
const grid = [];
for (let i = 0; i < 5; i++)
  for (let j = 0; j < 4; j++) grid.push({ x: 150 + 80 * i + 7 * j, y: 60 + 90 * j + 3 * i * i });
const triples = [];
for (const A of grid)
  for (const B of grid)
    for (const Cc of grid)
      if (A !== B && B !== Cc && Cc !== A) triples.push({ A, B, C: Cc });
// ... and the awkward shapes: flat, isosceles, equilateral both ways, 60 and
// 120 degree corners.
const h = 100 * Math.sqrt(3);
const equilateralOut = { A: { x: 300, y: 100 }, B: { x: 400, y: 100 + h }, C: { x: 200, y: 100 + h } };
const equilateralIn = { A: equilateralOut.A, B: equilateralOut.C, C: equilateralOut.B };
const flat = { A: { x: 150, y: 200 }, B: { x: 300, y: 200 }, C: { x: 500, y: 200 } };
const isosceles = { A: { x: 300, y: 60 }, B: { x: 420, y: 300 }, C: { x: 180, y: 300 } };
triples.push(equilateralOut, flat, isosceles);

const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
/** Distance of g from the line through p and q. */
const off = (p, q, g) => Math.abs(cross(p, q, g)) / dist(p, q);

/* ------------------------------------------------- 1. against the applet */

{
  let points = true, fermat = true, circle = true, compared = 0;
  for (const t of triples) {
    const mine = C.figure(C.start({ points: t }));
    const its = applet(t.A, t.B, t.C);
    points &&= near(mine.A2, its.Ap) && near(mine.B2, its.Bp) && near(mine.C2, its.Cp) &&
      near(mine.A1, its.Aq) && near(mine.M, its.Am) && near(mine.G, its.G);
    if (dist(t.A, its.Ap) >= 2) {
      compared++;
      fermat &&= near(mine.F, its.F) && near(mine.G1, its.Gf);
    }
    const O = circumcenter(its.Ap, t.B, t.C);
    circle &&= near(O, mine.A1, 1e-5) && Math.abs(dist(O, t.B) - mine.radius) < 1e-5;
  }
  check(`apexes, centres, midpoint and centroid match the applet on ${triples.length} triangles`, points);
  check(`F and G' match the applet on ${compared} triangles`, fermat && compared > 6000);
  check("the applet's circumcircle of BCA'' has centre A' and the core's radius", circle);
}

/* ------------------------------------------------- 2. the page's claims */

{
  let equi = true, onCircle = true, euler = true, parallel = true, ratios = true, sixty = true;
  let ag = true, cg = 0;
  for (const t of triples) {
    const f = C.figure(C.start({ points: t }));
    const { A, B } = t, Cc = t.C;
    const side = dist(B, Cc);
    equi &&= Math.abs(dist(f.A2, B) - side) < 1e-6 && Math.abs(dist(f.A2, Cc) - side) < 1e-6;
    onCircle &&= Math.abs(dist(f.A1, f.F) - f.radius) < 1e-6;
    sixty &&= off(A, f.A2, f.F) < 1e-6;
    euler &&= off(f.G, f.A1, f.G1) < 1e-6;
    // GA' is parallel to AA'' and a third as long.
    parallel &&= near({ x: f.A1.x - f.G.x, y: f.A1.y - f.G.y },
      { x: (f.A2.x - A.x) / 3, y: (f.A2.y - A.y) / 3 });
    // A'M : A'A'' = 1 : 2 and G'M : FG' = 1 : 2.
    ratios &&= Math.abs(2 * dist(f.A1, f.M) - dist(f.A1, f.A2)) < 1e-6 &&
      Math.abs(2 * dist(f.G1, f.M) - dist(f.F, f.G1)) < 1e-6;
    ag &&= Math.abs(2 * dist(f.G, f.M) - dist(A, f.G)) < 1e-6;
    if (Math.abs(2 * dist(f.G, f.M) - dist(Cc, f.G)) < 1e-6) cg++;
  }
  check("BCA'' is equilateral", equi);
  check("F is on line AA''", sixty);
  check("F is on the circle round BCA'', so A' is the circumcentre of BCF", onCircle);
  check("G, A' and G' are in line: the Euler line of BCF passes through G", euler);
  check("GA' is parallel to AA'' (a third of it)", parallel);
  check("A'M : A'A'' = 1 : 2 and G'M : FG' = 1 : 2", ratios);
  check("GM : AG = 1 : 2", ag);
  check("the page's 'GM : CG = 1 : 2' is a slip (true only now and then)", cg < triples.length / 10);
}

/* ----------------------------------------- 3. the ten Euler lines (Beluhov) */

{
  let ten = true, lines = 0, undefinedLines = 0;
  for (const t of triples) {
    const F1 = C.figure(C.start({ points: t })).F;
    // Swapping B and C builds the triangles the other way: the other point.
    const F2 = C.figure(C.start({ points: { A: t.A, B: t.C, C: t.B } })).F;
    if (!F1 || !F2) continue;
    const five = [t.A, t.B, t.C, F1, F2];
    const G = bary(t.A, t.B, t.C);
    for (let i = 0; i < 5; i++)
      for (let j = i + 1; j < 5; j++)
        for (let k = j + 1; k < 5; k++) {
          const p = five[i], q = five[j], r = five[k];
          const longest = Math.max(dist(p, q), dist(q, r), dist(r, p));
          // No Euler line for a flat triangle or an equilateral one.
          if (Math.abs(cross(p, q, r)) < 1e-4 * longest * longest) { undefinedLines++; continue; }
          const d = (a, b) => 2 * (a.x * b.y - a.y * b.x);
          const rel = (v) => ({ x: v.x - p.x, y: v.y - p.y });
          const u = rel(q), v = rel(r), den = d(u, v);
          const uu = u.x * u.x + u.y * u.y, vv = v.x * v.x + v.y * v.y;
          const O = { x: p.x + (v.y * uu - u.y * vv) / den, y: p.y + (u.x * vv - v.x * uu) / den };
          const g = bary(p, q, r);
          if (dist(O, g) < 1e-3) { undefinedLines++; continue; }
          lines++;
          ten &&= off(O, g, G) < 1e-4;
        }
  }
  check(`every Euler line of the ten triangles passes through G (${lines} lines)`, ten && lines > 60000);
  check("a few of the ten triangles have no Euler line (flat or equilateral)", undefinedLines > 0);
}

/* ------------------------------------------------ 4. the awkward shapes */

{
  const frozen = C.figure(C.start({ points: equilateralIn }));
  check("equilateral the other way round: A sits on A'' and there is no F",
    dist(equilateralIn.A, frozen.A2) < 1e-6 && frozen.F === null && frozen.G1 === null &&
    C.describe(C.start({ points: equilateralIn })).frozen);
  const out = C.figure(C.start({ points: equilateralOut }));
  check("equilateral the usual way: F is the centre", near(out.F, out.G));

  const F1 = C.figure(C.start({ points: isosceles })).F;
  const F2 = C.figure(C.start({ points: { A: isosceles.A, B: isosceles.C, C: isosceles.B } })).F;
  check("isosceles: both Fermat points are on the axis with A",
    Math.abs(F1.x - 300) < 1e-6 && Math.abs(F2.x - 300) < 1e-6);

  const start = C.start();
  check("at the start the triangles stick outwards", C.figure(start).turn > 0 && C.describe(start).outward);

  // A corner of 120 degrees at B: F lands on B.
  const wide = { A: { x: 350, y: 100 }, B: { x: 300, y: 100 + 50 * Math.sqrt(3) }, C: { x: 200, y: 100 + 50 * Math.sqrt(3) } };
  check("a 120 degree corner holds the Fermat point", C.describe(C.start({ points: wide })).fermatAt === "B");

  // Past 120 degrees F is no longer the point of least total distance.
  const obtuse = { A: { x: 150, y: 300 }, B: { x: 450, y: 300 }, C: { x: 300, y: 270 } };
  const f = C.figure(C.start({ points: obtuse })).F;
  const f2 = C.figure(C.start({ points: { A: obtuse.A, B: obtuse.C, C: obtuse.B } })).F;
  const total = (p) => dist(p, obtuse.A) + dist(p, obtuse.B) + dist(p, obtuse.C);
  check("past 120 degrees neither point beats the wide corner itself",
    total(obtuse.C) < total(f) - 1 && total(obtuse.C) < total(f2) - 1);

  check("a flat triangle still has the line through G",
    off(C.figure(C.start({ points: flat })).G, C.figure(C.start({ points: flat })).A1,
      C.figure(C.start({ points: flat })).G1) < 1e-6 && C.describe(C.start({ points: flat })).flat);
}

/* ------------------------------------------------------ 5. the position */

{
  const s = C.start();
  check("the applet's start", near(s.B, { x: 426, y: 210 }) && near(s.C, { x: 213, y: 210 }) &&
    near(s.A, { x: 410.6666666666666, y: 84 }) && s.names === false);
  const far = C.withPoint(s, "A", { x: -999, y: 999 });
  check("a corner stays on the board",
    far.A.x === C.VIEW.x + C.MARGIN && far.A.y === C.VIEW.y + C.VIEW.height - C.MARGIN && near(far.B, s.B));
  const moved = C.shifted(s, 999, 0);
  check("dragging the whole triangle keeps its shape and stops at the edge",
    Math.abs(dist(moved.A, moved.B) - dist(s.A, s.B)) < 1e-9 &&
    Math.abs(Math.max(moved.A.x, moved.B.x, moved.C.x) - (C.VIEW.x + C.VIEW.width - C.MARGIN)) < 1e-9);
  check("moves do not change the position they are given", near(s.A, C.START.A) && near(s.B, C.START.B));
  check("names can be switched on", C.withNames(s, true).names === true && s.names === false);
  check("nothing is won or lost", C.result(s) === null);
  const [p, q] = C.span({ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 2, y: 0 });
  check("a line through three points is drawn to the outer two", Math.abs(p.x - q.x) === 5);
}

done("euler-and-napoleon");
