#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-reflections/ortho-reflections-core.js.
 *
 *   node porting/check-ortho-reflections.mjs
 *
 * Section 2 transcribes the applet's own GeoSDoub.FindAltitude, Intersect,
 * FindCircumcenter, ComputeAngle, FindOrientation, Rotate,
 * ReflectPointInLine, GetParallelTo and Canvas.DrawReflection a second time,
 * straight from javap -c, and compares every result with the core on a grid of
 * triangles and thousands of random ones (including obtuse and right ones and
 * lines parallel to a sideline).
 *
 * Section 3 checks every claim on the page: K_a, K_b and K_c lie on the
 * circumcircle; the three reflected lines concur at Q; Q lies on the circle;
 * alpha + beta + angle C = 180 degrees (equation (1)); and the angle chase
 * angle T_a Q T_b = 2(90 - C), which is a directed-angle identity modulo 180
 * degrees, so the test compares sines as well as the page's own ordering.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ortho-reflections/ortho-reflections-core.js", "OrthoReflectionsCore");
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/* ------------------- a second, independent transcription of the bytecode */

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), javap -c. */
function jIntersect(a, b, c, e) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - e.y, b2 = e.x - c.x, c2 = c.x * e.y - c.y * e.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

/** GeoSDoub.FindAltitude(a,b,c): q = (a.x+c.y-b.y, a.y-c.x+b.x). */
function jAltitude(a, b, c) {
  const q = { x: a.x + c.y - b.y, y: a.y - c.x + b.x };
  return jIntersect(a, q, b, c);
}

function jMid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

/** GeoSDoub.FindCircumcenter(a,b,c), javap -c. */
function jCircum(a, b, c) {
  const m1 = jMid(a, b), m2 = jMid(b, c);
  const p = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
  const q = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
  return jIntersect(m1, p, m2, q);
}

/** Canvas.GetCircle(a,b,c): the mean of the three circumradius estimates. */
function jCircle(a, b, c) {
  const o = jCircum(a, b, c);
  return { c: o, r: (d(o, a) + d(o, b) + d(o, c)) / 3 };
}

function jSq(p, q) { return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; }

/** GeoSDoub.ComputeAngle(v,p,q), whose acos is deliberately not clamped. */
function jAngle(v, p, q) {
  const top = (jSq(v, p) + jSq(v, q) - jSq(p, q)) / 2;
  return Math.acos(top / (Math.sqrt(jSq(v, p)) * Math.sqrt(jSq(v, q))));
}

/** GeoSDoub.FindOrientation(p0,p1,p2), the literal determinant expression. */
function jOrientation(p0, p1, p2) {
  const det = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x)
    + p0.x * p1.y - p1.x * p0.y;
  return det > 0 ? 1 : -1;
}

/** GeoSDoub.Rotate(centre,p,angle,sign), javap -c. */
function jRotate(centre, p, angle, sign) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: centre.x + co * (p.x - centre.x) - sign * si * (p.y - centre.y),
    y: centre.y + sign * si * (p.x - centre.x) + co * (p.y - centre.y),
  };
}

/** GeoSDoub.ReflectPointInLine(p,a,b), javap -c. */
function jReflect(p, a, b) {
  const theta = jAngle(b, p, a);
  const s = jOrientation(b, p, a);
  return jRotate(b, p, 2 * theta, s);
}

/** GeoSDoub.GetParallelTo(h,p,q), javap -c. */
function jParallel(h, p, q) {
  return { x: h.x + 100 * (p.x - q.x), y: h.y + 100 * (p.y - q.y) };
}

/** Canvas.DrawReflection(g,P,Q) reduced to the two points of its DoubLine. */
function jReflectionLine(M, H, P, Q) {
  let T = jIntersect(M, H, P, Q);
  if (!finite(T)) T = jParallel(H, P, Q);
  return { T, K: jReflect(H, P, Q) };
}

/** Canvas.Draw and DrawReflections, statement by statement. */
function jGeometry(A, B, Cc, M) {
  const circle = jCircle(A, B, Cc);
  const Ha = jAltitude(A, B, Cc), Hb = jAltitude(B, A, Cc), Hc = jAltitude(Cc, B, A);
  const H = jIntersect(A, Ha, B, Hb);
  if (![Ha, Hb, Hc, H, circle.c].every(finite)) return null;
  const Ka = { x: 2 * Ha.x - H.x, y: 2 * Ha.y - H.y };
  const Kb = { x: 2 * Hb.x - H.x, y: 2 * Hb.y - H.y };
  const Kc = { x: 2 * Hc.x - H.x, y: 2 * Hc.y - H.y };
  const ab = jReflectionLine(M, H, A, B);
  const bc = jReflectionLine(M, H, B, Cc);
  const ca = jReflectionLine(M, H, Cc, A);
  if (![ab.T, ab.K, bc.T, bc.K, ca.T, ca.K].every(finite)) return null;
  return {
    circle, Ha, Hb, Hc, H, Ka, Kb, Kc,
    lines: { c: ab, a: bc, b: ca },
    Q: jIntersect(ab.T, ab.K, bc.T, bc.K),
    Qab: jIntersect(bc.T, bc.K, ca.T, ca.K),
    Qbc: jIntersect(ca.T, ca.K, ab.T, ab.K),
  };
}

/* ----------------------------------------------------------- the cases */

const exact = [
  ["opening", C.start()],
  ["equilateral", C.start({
    A: { x: 200, y: 60 }, B: { x: 200 - 60 * Math.sqrt(3), y: 160 },
    C: { x: 200 + 60 * Math.sqrt(3), y: 160 }, M: { x: 200, y: 20 },
  })],
  ["right", C.start({ A: { x: 60, y: 210 }, B: { x: 330, y: 210 }, C: { x: 60, y: 50 }, M: { x: 300, y: 20 } })],
  ["obtuse", C.start({ A: { x: 40, y: 120 }, B: { x: 360, y: 120 }, C: { x: 180, y: 140 }, M: { x: 100, y: 20 } })],
  ["isosceles", C.start({ A: { x: 200, y: 25 }, B: { x: 70, y: 240 }, C: { x: 330, y: 240 }, M: { x: 250, y: 20 } })],
  ["thin", C.start({ A: { x: 35, y: 35 }, B: { x: 365, y: 48 }, C: { x: 190, y: 65 }, M: { x: 360, y: 285 } })],
];

// A coarse grid over the board, then a seeded random walk over the whole
// parameter space: triangle corners and the free point on the moving line.
const gridCases = [];
const corners = [70, 150, 230, 330];
for (const ax of corners) for (const ay of [30, 160, 270]) {
  for (const bx of corners) for (const by of [30, 160, 270]) {
    for (const cx of corners) for (const cy of [30, 160, 270]) {
      if (Math.abs(C.twiceArea({ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy })) < 3000) continue;
      gridCases.push(C.start({
        A: { x: ax, y: ay }, B: { x: bx, y: by }, C: { x: cx, y: cy },
        M: { x: 40 + ((ax + bx + cy) % 320), y: 20 + ((ay + cx) % 260) },
      }));
    }
  }
}

const rand = rng(1801);
const sample = exact.map(([, s]) => s);
for (let i = 0; i < 6000 && sample.length < exact.length + gridCases.length + 4000; i++) {
  const A = { x: 15 + rand() * 370, y: 15 + rand() * 270 };
  const B = { x: 15 + rand() * 370, y: 15 + rand() * 270 };
  const Cc = { x: 15 + rand() * 370, y: 15 + rand() * 270 };
  if (Math.min(d(A, B), d(B, Cc), d(Cc, A)) < 45) continue;
  if (Math.abs(C.twiceArea(A, B, Cc)) < 3000) continue;
  sample.push(C.start({ A, B, C: Cc, M: { x: 15 + rand() * 370, y: 15 + rand() * 270 } }));
}

// Lines parallel to a sideline: the applet replaces the missing crossing T by
// a point 100 side-lengths away. These are the cases its GetParallelTo quirk
// was written for, so they get their own checks with a looser tolerance.
const parallelCases = [];
for (const [, s] of exact) {
  const g = C.compute(s);
  if (g.degenerate) continue;
  for (const key of ["a", "b", "c"]) {
    const side = g.sides[key];
    const v = C.sub(side.Q, side.P);
    parallelCases.push(C.move(s, { type: "point", name: "M",
      point: C.clampPoint(C.add(g.H, C.mul(v, 0.7))) }));
  }
}

/* ------------------------------------------- 1. the rules of the demo */

{
  const s = C.start();
  check("the opening picture has four finite dots", [s.A, s.B, s.C, s.M].every(C.finite));
  check("the opening triangle is not degenerate", !C.compute(s).degenerate);
  equal("a fresh illustration is unexplored, with no result", [s.moves, s.explored, C.result(s)], [0, false, null]);
  check("the applet's two display boxes start unchecked", !s.names && !s.altitudes);
  check("legal moves cover four dots, two boxes and reset", C.legalMoves(s).length === 7);
  const moved = C.move(s, { type: "point", name: "A", point: { x: 200, y: 40 } });
  check("dragging one corner leaves the others alone",
    moved && moved.A.x === 200 && moved.A.y === 40 && moved.B.x === s.B.x && moved.C.y === s.C.y);
  check("an explored illustration is done, with no win or loss", C.result(moved) === "done");
  check("corners closer than a fingertip are refused", C.move(s, { type: "point", name: "C", point: s.B }) === null);
  check("a dot dragged off the board is clamped inside it",
    C.move(s, { type: "point", name: "M", point: { x: -99, y: 999 } }).M.x === C.PAD);
  check("unknown moves, bad boxes and non-finite points are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === null
    && C.move(s, { type: "option", key: "hint", value: true }) === null
    && C.move(s, { type: "point", name: "B", point: { x: NaN, y: 10 } }) === null);
  const t = C.move(C.move(s, { type: "option", key: "names", value: true }),
    { type: "option", key: "altitudes", value: true });
  check("both applet switches can be ticked", t.names && t.altitudes && t.moves === 2);
  const back = C.move(C.move(t, { type: "option", key: "names", value: false }),
    { type: "option", key: "altitudes", value: false });
  check("both applet switches can be unticked", !back.names && !back.altitudes);
  const reset = C.move(back, { type: "reset" });
  check("Reset restores the dots and keeps the switches",
    d(reset.A, C.DEFAULT.A) === 0 && d(reset.M, C.DEFAULT.M) === 0 && !reset.names);
  check("a nudge is one arrow-key step",
    d(C.nudge(s, "B", 3, -4).B, { x: s.B.x + 3, y: s.B.y - 4 }) < 1e-9);
  check("a move never changes the position it was given", s.moves === 0 && !s.explored);
}

/* ------------------ 2. the core against the applet's own bytecode */

{
  let n = 0, feet = 0, orth = 0, circleC = 0, circleR = 0;
  let kGap = 0, mirror = 0, lineT = 0, lineK = 0, qGap = 0, angleGap = 0;
  for (const s of sample) {
    const g = C.compute(s);
    if (g.degenerate) continue;
    const a = jGeometry(s.A, s.B, s.C, s.M);
    if (!a || !finite(a.Q) || !finite(g.Q)) continue;
    n++;
    const scale = Math.max(1, d(s.A, s.B), d(s.B, s.C), d(s.C, s.A));
    feet = Math.max(feet, d(a.Ha, g.feet.a), d(a.Hb, g.feet.b), d(a.Hc, g.feet.c));
    orth = Math.max(orth, d(a.H, g.H));
    circleC = Math.max(circleC, d(a.circle.c, g.circle.c));
    circleR = Math.max(circleR, Math.abs(a.circle.r - g.circle.r));
    kGap = Math.max(kGap, d(a.Ka, g.K.a), d(a.Kb, g.K.b), d(a.Kc, g.K.c));
    for (const key of ["a", "b", "c"]) {
      mirror = Math.max(mirror, d(a.lines[key].K, g.lines[key].K));
      lineT = Math.max(lineT, d(a.lines[key].T, g.lines[key].T) / scale);
    }
    qGap = Math.max(qGap, d(a.Q, g.Q) / scale);
    if (finite(a.Qab) && finite(g.pairs.ab)) qGap = Math.max(qGap, d(a.Qab, g.pairs.ab) / scale);
    if (finite(a.Qbc) && finite(g.pairs.bc)) qGap = Math.max(qGap, d(a.Qbc, g.pairs.bc) / scale);
    angleGap = Math.max(angleGap, Math.abs(jAngle(s.B, s.A, s.C) - C.angleAt(s.B, s.A, s.C)));
  }
  check("the bytecode comparison covered thousands of configurations", n > 3500, `${n}`);
  check("GeoSDoub.FindAltitude matches the three feet", feet < 1e-6, `max ${feet}`);
  check("GeoSDoub.Intersect finds the same orthocenter H", orth < 1e-6, `max ${orth}`);
  check("Canvas.GetCircle finds the same centre", circleC < 1e-6, `max ${circleC}`);
  check("Canvas.GetCircle finds the same radius", circleR < 1e-6, `max ${circleR}`);
  check("Canvas.Extend gives the same K_a, K_b, K_c", kGap < 1e-6, `max ${kGap}`);
  check("GeoSDoub.ReflectPointInLine gives the same line point K", mirror < 1e-6, `max ${mirror}`);
  check("ComputeAngle/FindOrientation/Rotate reproduce the reflection", mirror < 1e-6);
  check("DrawReflection gives the same crossing T on each sideline", lineT < 1e-6, `max ${lineT}`);
  check("DrawReflections finds the same Q for all three pairs", qGap < 1e-6, `max ${qGap}`);
  check("ComputeAngle agrees on the angle at C", angleGap < 1e-12, `max ${angleGap}`);

  // The parallel-to-a-side cases use the applet's 100-side-length stand-in.
  let pn = 0, pq = 0;
  for (const s of parallelCases) {
    const g = C.compute(s);
    const a = jGeometry(s.A, s.B, s.C, s.M);
    if (g.degenerate || !a || !finite(a.Q)) continue;
    pn++;
    const scale = Math.max(1, d(s.A, s.B), d(s.B, s.C), d(s.C, s.A));
    pq = Math.max(pq, d(a.Q, g.Q) / scale, d(a.lines.a.T, g.lines.a.T) / scale,
      d(a.lines.b.T, g.lines.b.T) / scale, d(a.lines.c.T, g.lines.c.T) / scale);
  }
  check("parallel-line cases were actually exercised", pn >= 12, `${pn}`);
  check("GetParallelTo matches the applet when a line misses a sideline", pq < 1e-6, `max ${pq}`);
}

/* ---------------------------------------- 3. every claim on the page */

// The page warns that configurations differ and several cases have to be
// considered. Its angle chase is the case shown in its figure: an acute
// triangle with the line crossing BC at T_a and AC at T_b between the ends.
const onSegment = (p, x, y) => finite(p) && d(p, x) + d(p, y) - d(x, y) < 1
  && d(p, x) > 1 && d(p, y) > 1;
const pageFigure = (s, g) => {
  if (Math.max(C.angleAt(s.A, s.B, s.C), C.angleAt(s.B, s.A, s.C), g.angleC) >= Math.PI / 2) return false;
  return onSegment(g.sides.a.T, s.B, s.C) && onSegment(g.sides.b.T, s.C, s.A);
};
// A crossing 100 side-lengths away means the line was almost parallel to a
// sideline: the applet's stand-in is only an approximation there.
const conditioned = (g) => ["a", "b", "c"].every((k) => finite(g.sides[k].T)
  && Math.abs(g.sides[k].T.x) < 2000 && Math.abs(g.sides[k].T.y) < 2000);

{
  let n = 0, good = 0, far = 0, figures = 0;
  let kCircle = 0, qCircle = 0, concur = 0, feet = 0;
  let eq1 = 0, chase = 0, inscribed = 0, farGap = 0;
  let literal = 0;
  for (const s of sample) {
    const g = C.compute(s);
    if (g.degenerate || !Object.values(g.pairs).every(finite)) continue;
    const r = C.residuals(s, g);
    if (![r.kOnCircle, r.qOnCircle, r.concur, r.altitudes].every(Number.isFinite)) continue;
    n++;
    kCircle = Math.max(kCircle, r.kOnCircle);
    feet = Math.max(feet, r.altitudes);
    if (!conditioned(g)) {
      far++;
      farGap = Math.max(farGap, r.qOnCircle, r.concur);
      continue;
    }
    good++;
    qCircle = Math.max(qCircle, r.qOnCircle);
    concur = Math.max(concur, r.concur);

    // Inscribed angles standing on the chord K_a K_b have the same sine.
    const ab = g.pairs.ab;
    const gap = Math.abs(Math.abs(Math.sin(C.angleAt(ab, g.K.a, g.K.b)))
      - Math.abs(Math.sin(C.angleAt(s.C, g.K.a, g.K.b))));
    if (Number.isFinite(gap)) inscribed = Math.max(inscribed, gap);

    if (pageFigure(s, g) && Number.isFinite(r.angleSum) && Number.isFinite(r.angleChase)) {
      figures++;
      eq1 = Math.max(eq1, r.angleSum);
      chase = Math.max(chase, r.angleChase);
      const rays = C.angleAt(ab, g.sides.a.T, g.sides.b.T);
      if (Math.abs(rays - Math.abs(Math.PI - 2 * g.angleC)) < 1e-8) literal++;
    }
  }
  check("the page's claims were checked on thousands of drawings", n > 3500, `${n}`);
  check("well-conditioned drawings cover thousands of cases", good > 3000, `${good}`);
  check("far-away crossings were exercised separately", far > 20, `${far}`);
  check("K_a, K_b and K_c lie on the circumcircle", kCircle < 1e-9, `max ${kCircle}`);
  check("the two ways of finding each K agree", C.residuals(C.start(), C.compute(C.start())).kAgrees < 1e-9);
  check("the common point Q lies on the circumcircle", qCircle < 1e-9, `max ${qCircle}`);
  check("all three pairs of reflections concur at Q", concur < 1e-9, `max ${concur}`);
  check("the feet of the altitudes and H are on the altitudes", feet < 1e-9, `max ${feet}`);
  check("the far-away stand-in keeps Q close to the circle", farGap < 0.03, `max ${farGap}`);
  check("the page's own figure occurs often in the sample", figures > 200, `${figures}`);
  check("page (1): alpha + beta + angle C = 180 degrees", eq1 < 1e-9, `max ${eq1}`);
  check("page's angle chase: angle T_a Q T_b = 2(90 - C)", chase < 1e-9, `max ${chase}`);
  check("the page's literal angle identity holds in every case its figure covers",
    literal === figures && literal > 200, `${literal} of ${figures}`);
  check("the angle at Q and the angle at C subtend the same arc", inscribed < 1e-9, `max ${inscribed}`);

  // The parallel stand-in also lands on the circle, up to its far-away T.
  let pn = 0, gap = 0;
  for (const s of parallelCases) {
    const g = C.compute(s);
    if (g.degenerate || !Object.values(g.pairs).every(finite)) continue;
    const r = C.residuals(s, g);
    if (!Number.isFinite(r.qOnCircle)) continue;
    pn++;
    gap = Math.max(gap, r.qOnCircle, r.concur);
  }
  check("parallel-line drawings were exercised", pn >= 12, `${pn}`);
  check("the applet's parallel stand-in keeps Q near the circle", gap < 0.02, `max ${gap}`);

  // Right triangles are an applet quirk: H is a vertex, two sidelines pass
  // through H, and ReflectPointInLine has a zero-length angle there, so no Q
  // is drawn. The feet and the three K's still behave as the theorem says.
  const right = exact[2][1];
  const gr = C.compute(right);
  const rr = C.residuals(right, gr);
  check("the applet's right-triangle case is not degenerate", !gr.degenerate);
  check("in a right triangle the applet draws no Q (its own quirk)",
    Object.values(gr.pairs).every((p) => !finite(p)));
  check("in a right triangle K_a, K_b and K_c are still on the circle", rr.kOnCircle < 1e-9);
  check("the status line describes what the drawing shows",
    C.describe(C.start()).includes("circle"));
}

done("ortho-reflections");
