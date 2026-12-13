#!/usr/bin/env node
"use strict";

/*
 * Logic test for yiu/yiu-core.js.
 *
 *   node porting/check-yiu.mjs
 *
 * Section 1 checks the position: start, clamping, options, purity, the demo's
 * absence of a result.
 *
 * Section 2 transcribes the applet's own methods a second time, as literally
 * as the bytecode allows (GeoSDoub.FindIncenter is the angle-bisector
 * construction, not the side-length formula; FindCircumcenter meets the
 * perpendicular bisectors; Intersect is Cramer's rule with the applet's
 * |det| < 1 bail-out; YiuCanvas.GetArea is Heron), and compares every point
 * and both readouts with the core over a whole grid of triangles plus a
 * deterministic random sample.
 *
 * Section 3 checks what the picture actually claims:
 *   - O_A, O_B, O_C always lie on the circumcircle of ABC (the "Dist" readout
 *     is 0), and each is equidistant from the two vertices and I;
 *   - each I_A is the incenter of IBC;
 *   - the three lines I_A O_A are concurrent when ABC is isosceles (by
 *     symmetry) but NOT always: a scalene triangle gives a positive "Area".
 *     So the applet's readout is a question, not an always-true theorem.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const Core = loadCore("yiu/yiu-core.js", "YiuCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const maxOf = (xs) => xs.reduce((m, v) => Math.max(m, v), 0);
const linesAt = (p, a, b, c) => {
  // distances from p to the sidelines of triangle abc
  const d = (u, v) => Math.abs((v.y - u.y) * p.x - (v.x - u.x) * p.y + u.y * v.x - u.x * v.y) / dist(u, v);
  return [d(a, b), d(b, c), d(c, a)];
};

/* ------------------------------------------------------------ 1. the state */

{
  const st = Core.start({});
  check("a new position has three points on the board",
    [st.A, st.B, st.C].every((p) => finite(p) &&
      p.x >= 0 && p.x <= Core.VIEW.width && p.y >= 0 && p.y <= Core.VIEW.height));
  const twiceArea = Math.abs((st.B.x - st.A.x) * (st.C.y - st.A.y) - (st.B.y - st.A.y) * (st.C.x - st.A.x));
  check("the starting triangle is not flat", twiceArea > 5000, `twice the area is ${twiceArea}`);
  check("an illustration has no win or loss", Core.result(st) === null);
  check("the applet's one display option is present and off",
    st.options.calculations === false && Object.keys(st.options).length === 1);

  const moved = Core.moveVertex(st, "A", { x: 9000, y: -20 });
  check("dragging a vertex clamps to the board",
    moved.A.x === Core.VIEW.width - 12 && moved.A.y === 12);
  check("moving a vertex does not change the old position",
    st.A.x === Core.START.A.x && moved.A !== st.A);
  check("an unknown vertex or a bad point is ignored",
    Core.moveVertex(st, "Z", { x: 1, y: 1 }) === st &&
    Core.moveVertex(st, "A", { x: NaN, y: 3 }) === st);
  check("an option can be switched without touching the points",
    Core.setOption(st, "calculations", true).options.calculations === true &&
    Core.setOption(st, "calculations", true).A === st.A &&
    Core.setOption(st, "missing", true) === st);

  const g = Core.compute(st);
  check("the start position gives a valid picture", g.valid === true);
  check("compute does not change its argument",
    st.A.x === Core.START.A.x && st.B.y === Core.START.B.y && st.options.calculations === false);
}

/* ----------------------- 2. the applet's own methods, transcribed literally */

const J = (() => {
  // GeoSDoub.SqDist and Dist.
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const jDist = (p, q) => Math.sqrt(sqDist(p, q));

  // GeoSDoub.ComputeAngle(p,q,r): the angle at p, from the cosine rule.
  function computeAngle(p, q, r) {
    const num = sqDist(p, q) + sqDist(p, r) - sqDist(q, r);
    return Math.acos(num / 2 / jDist(p, q) / jDist(p, r));
  }

  // GeoSDoub.FindOrientation(a,b,c): +1 or -1.
  function findOrientation(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }

  // GeoSDoub.Rotate(p, center, angle, orientation): center turned around p.
  function rotate(p, center, angle, orientation) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return {
      x: p.x + cos * (center.x - p.x) - orientation * sin * (center.y - p.y),
      y: p.y + orientation * sin * (center.x - p.x) + cos * (center.y - p.y),
    };
  }

  // GeoSDoub.Intersect(a,b,c,d): Cramer's rule, NaN when |det| < 1.
  function intersect(a, b, c, d) {
    const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
    const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
    const det = A1 * B2 - A2 * B1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
  }

  // GeoSDoub.FindIncenter(a,b,c): the two angle bisectors at a and b.
  function findIncenter(a, b, c) {
    const angleA = computeAngle(a, b, c);
    const angleB = computeAngle(b, c, a);
    const halfA = angleA / 2;
    const halfB = angleB / 2;
    const orientation = findOrientation(a, b, c);
    const p1 = rotate(a, b, halfA, orientation);
    const p2 = rotate(b, c, halfB, orientation);
    return intersect(a, p1, b, p2);
  }

  // GeoSDoub.FindCircumcenter(a,b,c): two perpendicular bisectors.
  function findCircumcenter(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
    const q = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
    return intersect(m1, p, m2, q);
  }

  // YiuCanvas.GetArea: Heron on the three points.
  function getArea(p, q, r) {
    const a = jDist(q, r), b = jDist(r, p), c = jDist(p, q);
    const h = (a + b + c) / 2;
    return Math.sqrt(h * (h - a) * (h - b) * (h - c));
  }

  // YiuCanvas.DrawAddOns, in its own order.
  function drawAddOns(A, B, C) {
    const I = findIncenter(A, B, C);
    const IA = findIncenter(I, B, C);
    const IB = findIncenter(I, C, A);
    const IC = findIncenter(I, A, B);
    const OA = findCircumcenter(I, B, C);
    const OB = findCircumcenter(I, C, A);
    const OC = findCircumcenter(I, A, B);
    const P1 = intersect(IA, OA, IB, OB);
    const P2 = intersect(IB, OB, IC, OC);
    const P3 = intersect(IC, OC, IA, OA);
    const O = findCircumcenter(A, B, C);
    const R = jDist(O, A);
    const distSum = Math.abs(jDist(O, OA) - R) + Math.abs(jDist(O, OB) - R) + Math.abs(jDist(O, OC) - R);
    const area = getArea(P1, P2, P3);
    return { I, IA, IB, IC, OA, OB, OC, P1, P2, P3, O, R, distSum, area };
  }

  return { jDist, findIncenter, findCircumcenter, intersect, drawAddOns, getArea };
})();

/* ---------------------------------- the whole grid (and a random sample) */

const xs = [30, 90, 150, 210, 270, 330, 376];
const ys = [24, 80, 140, 200, 276];
const pts = [];
for (const x of xs) for (const y of ys) pts.push({ x, y });

const cases = [];
for (const A of pts) for (const B of pts) for (const C of pts) {
  const twice = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
  const shortest = Math.min(dist(A, B), dist(B, C), dist(C, A));
  if (twice > 4000 && shortest > 40) cases.push([A, B, C]);
}
const rand = rng(20261212);
for (let i = 0; i < 1500; i++) {
  cases.push([0, 1, 2].map(() => ({ x: 10 + rand() * 380, y: 10 + rand() * 280 })));
}

const errors = { I: 0, Iabc: 0, O: 0, Oabc: 0, P: 0, dist: 0, area: 0 };
let compared = 0;
let unbounded = 0;
for (const [A, B, C] of cases) {
  const g = Core.compute({ A, B, C });
  const app = J.drawAddOns(A, B, C);
  const allFinite = [app.I, app.IA, app.IB, app.IC, app.OA, app.OB, app.OC,
    app.P1, app.P2, app.P3, app.O].every(finite) &&
    Number.isFinite(app.distSum) && Number.isFinite(app.area);
  if (!g.valid || !allFinite) { unbounded++; continue; }
  compared++;
  errors.I = Math.max(errors.I, dist(g.I, app.I));
  errors.Iabc = maxOf([dist(g.IA, app.IA), dist(g.IB, app.IB), dist(g.IC, app.IC)]);
  errors.O = Math.max(errors.O, dist(g.O, app.O));
  errors.Oabc = maxOf([dist(g.OA, app.OA), dist(g.OB, app.OB), dist(g.OC, app.OC)]);
  errors.P = maxOf([dist(g.P1, app.P1), dist(g.P2, app.P2), dist(g.P3, app.P3)]);
  errors.dist = Math.max(errors.dist, Math.abs(g.dist - app.distSum));
  errors.area = Math.max(errors.area, Math.abs(g.area - app.area));
}

check("the comparison really covered thousands of triangles", compared > 5000,
  `${compared} compared, ${unbounded} degenerate or unbounded`);
check("the incenter I matches the applet's angle-bisector FindIncenter", errors.I < 1e-9, `max ${errors.I}`);
check("O matches the applet's perpendicular-bisector FindCircumcenter", errors.O < 1e-9, `max ${errors.O}`);
check("I_A, I_B, I_C match the applet's subtriangle incenters", errors.Iabc < 1e-9, `max ${errors.Iabc}`);
check("O_A, O_B, O_C match the applet's subtriangle circumcenters", errors.Oabc < 1e-9, `max ${errors.Oabc}`);
check("the three pairwise intersections match the applet's Intersect", errors.P < 1e-8, `max ${errors.P}`);
check("the Dist readout matches the applet's GetDist sum", errors.dist < 1e-8, `max ${errors.dist}`);
check("the Area readout matches the applet's Heron GetArea", errors.area < 1e-8, `max ${errors.area}`);

/* ------------------------------------- 3. what the picture actually shows */

{
  let worstOnCircle = 0;
  let worstEquidistant = 0;
  let worstIncenter = 0;
  let worstHeron = 0;
  for (const [A, B, C] of cases) {
    const g = Core.compute({ A, B, C });
    if (!g.valid) continue;
    const R = g.R;
    for (const [X, V, W] of [[g.OA, B, C], [g.OB, C, A], [g.OC, A, B]]) {
      const ref = dist(X, V);
      worstOnCircle = Math.max(worstOnCircle, Math.abs(dist(g.O, X) - R) / R);
      worstEquidistant = Math.max(worstEquidistant,
        Math.abs(dist(X, W) - ref) / R, Math.abs(dist(X, g.I) - ref) / R);
    }
    for (const [X, P, Q] of [[g.IA, B, C], [g.IB, C, A], [g.IC, A, B]]) {
      const ds = linesAt(X, g.I, P, Q);
      worstIncenter = Math.max(worstIncenter, Math.abs(ds[0] - ds[1]), Math.abs(ds[1] - ds[2]));
    }
    // Heron against the shoelace area of the same three points
    const shoe = Math.abs((g.P2.x - g.P1.x) * (g.P3.y - g.P1.y) - (g.P3.x - g.P1.x) * (g.P2.y - g.P1.y)) / 2;
    worstHeron = Math.max(worstHeron, Math.abs(shoe - g.area));
  }
  check("O_A, O_B, O_C always lie on the circumcircle (so Dist is 0)",
    worstOnCircle < 1e-10, `largest relative gap ${worstOnCircle}`);
  check("each O_A is the same distance from both vertices and from I",
    worstEquidistant < 1e-12, `largest relative gap ${worstEquidistant}`);
  check("each I_A is equidistant from the three sidelines of IBC",
    worstIncenter < 1e-8, `largest gap ${worstIncenter}`);
  check("the Area readout is the true area (Heron = shoelace)",
    worstHeron < 1e-9, `largest gap ${worstHeron}`);
}

{
  // Symmetry: every isosceles triangle has the three lines concurrent.
  let worstIso = 0;
  for (const cx of [120, 200, 280]) {
    for (const half of [60, 120, 160]) {
      for (const h of [50, 120, 200]) {
        for (const lift of [0, 20]) {
          const g = Core.compute({
            A: { x: cx - half, y: 260 - lift },
            B: { x: cx + half, y: 260 - lift },
            C: { x: cx, y: 260 - lift - h },
          });
          if (g.valid) worstIso = Math.max(worstIso, g.area);
        }
      }
    }
  }
  check("for every isosceles triangle in a grid the three lines meet", worstIso < 1e-9,
    `worst area ${worstIso}`);

  // A scalene triangle: they do not, so "Area = 0" is not a theorem.
  const scal = { A: { x: 50, y: 200 }, B: { x: 300, y: 200 }, C: { x: 150, y: 50 } };
  const h = Core.compute(scal);
  check("for a scalene triangle they do not (Area > 0)", h.valid && h.area > 1e-3,
    `area ${h.area}`);
  check("the three intersections are distinct in that case", h.spread > 1e-3,
    `spread ${h.spread}`);
}

{
  // A flat triangle has no picture; the applet would divide by zero.
  const flat = { A: { x: 40, y: 40 }, B: { x: 180, y: 120 }, C: { x: 320, y: 200 } };
  const g = Core.compute(flat);
  check("a flat triangle is rejected instead of drawing NaN", g.valid === false);
  const same = { A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 200, y: 100 } };
  check("two coincident vertices are rejected", Core.compute(same).valid === false);
}

done("yiu");
