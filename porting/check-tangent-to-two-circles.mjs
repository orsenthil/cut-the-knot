#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-to-two-circles/tangent-to-two-circles-core.js.
 *
 *   node porting/check-tangent-to-two-circles.mjs
 *
 * Checks the opening figure, the four drags, the three checkbox options and
 * every page claim: the second radius d^2/(4r), external tangency, T on the
 * segment between the centres, and the locus circle with centre the midpoint
 * of AB and radius d/2, with OA = OT = OB. The grid varies the distance AB
 * and the first radius (including the equal-radii case). A SECOND, independent
 * transcription of the applet's own bytecode methods (SecondRadius,
 * ComputePoints, Adjust and GeoSDoub.Intersect) is compared with the core over
 * the same grid; the test never calls the core's helpers to build its answers.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("tangent-to-two-circles/tangent-to-two-circles-core.js", "TangentToTwoCirclesCore");

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-7) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol * (1 + Math.abs(p.x) + Math.abs(q.x)) &&
  Math.abs(p.y - q.y) <= tol * (1 + Math.abs(p.y) + Math.abs(q.y));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const rd = (v) => Math.round(v * 1000) / 1000;

/* ------------------------------------------------- the applet, a second time */

// TangentToTwoCirclesCanvas.SecondRadius(double), straight from the bytecode.
function appletSecondRadius(r, d) {
  if (Math.abs(r) < 0.1 || d < 0.1) return 1;
  return (d * d / 4) / r;
}

// GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), straight from javap.
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

// TangentToTwoCirclesCanvas.ComputePoints(), with DoubCircle(center, radius).
function appletCompute(s) {
  const rA = dist(s.C, s.A), rB = dist(s.D, s.B);
  const local1 = rA / (rA + rB), local3 = rB / (rA + rB);
  const T = {
    x: s.C.x * local3 + s.D.x * local1,
    y: s.C.y * local3 + s.D.y * local1,
  };
  const tang = { x: T.x - (s.C.y - T.y), y: T.y + (s.C.x - T.x) };
  const O = appletIntersect(T, tang, s.A, s.B);
  return { rA, rB, T, tang, O, M: { x: (s.A.x + s.B.x) / 2, y: (s.A.y + s.B.y) / 2 } };
}

// TangentToTwoCirclesCanvas.Adjust(p1,p2,p3,p4) and its four call sites.
function appletAdjust(s, which) {
  const A = { ...s.A }, B = { ...s.B }, C = { ...s.C }, D = { ...s.D };
  const d = dist(A, B);
  if (which === "A") {
    C.x = A.x;
    D.y = B.y - appletSecondRadius(A.y - C.y, d);
  } else if (which === "B") {
    D.x = B.x;
    C.y = A.y - appletSecondRadius(B.y - D.y, d);
  } else if (which === "C") {
    D.y = B.y - appletSecondRadius(A.y - C.y, d);
  } else if (which === "D") {
    C.y = A.y - appletSecondRadius(B.y - D.y, d);
  }
  return { A, B, C, D };
}

// Mover.UpdateLocation() runs before AdjustPoints() in the applet, so the
// adjusted radius uses the new distance AB.
function appletMoved(s, name, q) {
  const t = { ...s, A: { ...s.A }, B: { ...s.B }, C: { ...s.C }, D: { ...s.D } };
  if (name === "A") t.A.x = q.x;
  else if (name === "B") t.B.x = q.x;
  else if (name === "C") t.C.y = q.y;
  else if (name === "D") t.D.y = q.y;
  return t;
}

/** A legal tangent configuration, built only with the applet's own method. */
function config(ax, bx, r) {
  const A = { x: ax, y: 458 }, B = { x: bx, y: 458 };
  const C = { x: ax, y: 458 - r };
  const D = { x: bx, y: 458 - appletSecondRadius(r, bx - ax) };
  return { A, B, C, D, showNames: true, showHint: true, tracePoints: false, trace: [] };
}

/* ------------------------------------------------------- 1. the opening move */

{
  const s = C.start();
  equal("opening A, B, C, D follow the applet's init() with the middle random radius",
    [s.A, s.B, s.C, s.D].map((p) => [rd(p.x), rd(p.y)]),
    [[150, 458], [375, 458], [150, 370.5], [375, 313.357]]);
  check("the page's second applet has show=1: names and hint start on, tracing off",
    s.showNames && s.showHint && !s.tracePoints);
  check("the opening trace is empty", s.trace.length === 0);
  const ref = appletCompute(s);
  check("opening radii match the applet's own SecondRadius", near(ref.rA, 87.5) && near(ref.rB, appletSecondRadius(87.5, 225)));
  check("the opening figure has a finite T and O", Number.isFinite(ref.T.x) && Number.isFinite(ref.O.x));
}

/* ---------------------------------- 2. every claim of the page, over a grid */

const bad = {};
const flag = (name, ok, where) => {
  if (!ok) { bad[name] = (bad[name] || 0) + 1; bad[name + "_where"] = where; }
};
let cases = 0, equalRadii = 0;
const axs = [100, 150, 200, 240, 310];
const spans = [120, 175, 225, 300];
const radii = [50, 87.5, 125, 200];

for (const ax of axs) for (const span of spans) for (const r of radii) {
  const bx = ax + span;
  const s = config(ax, bx, r);
  const f = C.compute(s);
  const ref = appletCompute(s);
  const label = `A=${ax}, B=${bx}, r=${r}`;
  cases++;
  if (near(ref.rA, ref.rB)) equalRadii++;
  const d = dist(s.A, s.B);

  // Independent transcription of the applet's own method must agree.
  flag("core rA equals the second transcription", near(f.rA, ref.rA), label);
  flag("core rB equals the second transcription", near(f.rB, ref.rB), label);
  flag("core T equals the second transcription", pnear(f.T, ref.T), label);
  flag("core tangent end equals the second transcription", pnear(f.tangentEnd, ref.tang), label);
  flag("core O equals the second transcription", pnear(f.O, ref.O), label);

  // The page: two circles tangent to AB at A and B and to each other at T.
  flag("rB = d^2/(4 rA) (applet's SecondRadius)", near(ref.rB, appletSecondRadius(r, d)), label);
  flag("circle centres are directly above A and B", s.C.x === s.A.x && s.D.x === s.B.x, label);
  flag("the circles touch externally: CD = rA + rB", near(dist(s.C, s.D), ref.rA + ref.rB), label);
  flag("T is on the line between the two centres", Math.abs(cross(s.C, s.D, ref.T)) < 1e-7 * (1 + d), label);
  flag("T is rA from C and rB from D", near(dist(s.C, ref.T), ref.rA) && near(dist(s.D, ref.T), ref.rB), label);

  // The page's claimed locus: centre the midpoint of AB, radius half its length.
  flag("T lies on the circle centred at the midpoint of AB, radius AB/2",
    near(dist(ref.M, ref.T), d / 2), label);
  flag("the tangent at T is perpendicular to the radius CT",
    Math.abs(dot({ x: ref.tang.x - ref.T.x, y: ref.tang.y - ref.T.y },
      { x: ref.T.x - s.C.x, y: ref.T.y - s.C.y })) < 1e-6 * (1 + d * d), label);

  // The page's proof: the tangent at T meets AB at O, and OA = OT = OB.
  flag("O lies on AB", Math.abs(ref.O.y - s.A.y) < 1e-7 * (1 + Math.abs(s.A.y)), label);
  flag("O lies on the tangent at T", Math.abs(cross(ref.T, ref.tang, ref.O)) < 1e-6 * (1 + d), label);
  flag("OA = OT", near(dist(ref.O, s.A), dist(ref.O, ref.T)), label);
  flag("OB = OT", near(dist(ref.O, s.B), dist(ref.O, ref.T)), label);
  flag("O is the midpoint of AB", pnear(ref.O, ref.M), label);
  flag("OA = OT = OB = AB/2", near(dist(ref.O, s.A), d / 2) && near(dist(ref.O, s.B), d / 2), label);
  flag("the status line reports the equal lengths", /OA = .*OT = .*OB =/.test(C.describe(f)), label);
}

check("the grid covered 80 positions", cases === 80, String(cases));
check("the grid included the equal-radii case", equalRadii > 0, String(equalRadii));
for (const name of Object.keys(bad)) {
  if (!name.endsWith("_where")) {
    check(`${name} (${bad[name]} failures, first at ${bad[name + "_where"]})`, false);
  }
}
for (const name of [
  "core rA equals the second transcription", "core rB equals the second transcription",
  "core T equals the second transcription", "core tangent end equals the second transcription",
  "core O equals the second transcription", "rB = d^2/(4 rA) (applet's SecondRadius)",
  "circle centres are directly above A and B", "the circles touch externally: CD = rA + rB",
  "T is on the line between the two centres", "T is rA from C and rB from D",
  "T lies on the circle centred at the midpoint of AB, radius AB/2",
  "the tangent at T is perpendicular to the radius CT", "O lies on AB",
  "O lies on the tangent at T", "OA = OT", "OB = OT", "O is the midpoint of AB",
  "OA = OT = OB = AB/2", "the status line reports the equal lengths",
]) check(`${name} on every one of the ${cases} positions`, !bad[name]);

/* ----------------------------------------- 3. the applet's four drags */

{
  const s = config(150, 375, 87.5);
  const a = C.move(s, "A", { x: 220, y: 20 });
  const ra = appletAdjust(appletMoved(s, "A", { x: 220, y: 20 }), "A");
  check("A moves horizontally only", a.A.x === 220 && a.A.y === s.A.y);
  check("dragging A keeps C on top of A", a.C.x === 220);
  check("dragging A matches the applet's Adjust", pnear(a.D, ra.D) && pnear(a.C, ra.C));
  check("the old position is unchanged", s.A.x === 150 && s.C.x === 150);

  const b = C.move(s, "B", { x: 340, y: 30 });
  const rb = appletAdjust(appletMoved(s, "B", { x: 340, y: 30 }), "B");
  check("B moves horizontally only", b.B.x === 340 && b.B.y === s.B.y);
  check("dragging B keeps D on top of B", b.D.x === 340);
  check("dragging B matches the applet's Adjust", pnear(b.D, rb.D) && pnear(b.C, rb.C));

  const c = C.move(s, "C", { x: 5, y: 330 });
  const rc = appletAdjust(appletMoved(s, "C", { x: 5, y: 330 }), "C");
  check("C moves vertically only", c.C.x === 150 && c.C.y === 330);
  check("dragging C matches the applet's Adjust", pnear(c.D, rc.D));
  check("dragging C leaves A and B put", pnear(c.A, s.A) && pnear(c.B, s.B));

  const d = C.move(s, "D", { x: 999, y: 270 });
  const rd2 = appletAdjust(appletMoved(s, "D", { x: 999, y: 270 }), "D");
  check("D moves vertically only", d.D.x === 375 && d.D.y === 270);
  check("dragging D matches the applet's Adjust", pnear(d.C, rd2.C));
  check("every drag keeps the circles externally tangent",
    [a, b, c, d].every((t) => near(dist(t.C, t.D), C.compute(t).rA + C.compute(t).rB)));

  check("handles are clamped to the board", C.move(s, "A", { x: -50, y: 9999 }).A.x === C.MARGIN);
  check("vertical handles are clamped too", C.move(s, "C", { x: -50, y: 9999 }).C.y === C.HEIGHT - C.MARGIN);
  check("an unknown point is ignored", C.move(s, "Z", { x: 1, y: 1 }) === s);
}

/* -------------------------------- 4. options, tracing and edge cases */

{
  let s = config(150, 375, 87.5);
  s = C.option(s, "tracePoints", true);
  check("an option turns on", s.tracePoints === true);
  s = C.move(s, "C", { x: 150, y: 340 });
  check("tracing C adds the new T once", s.trace.length === 1 && pnear(s.trace[0], C.compute(s).T));
  s = C.move(s, "D", { x: 375, y: 300 });
  check("tracing D keeps the earlier points", s.trace.length === 2);
  s = C.move(s, "A", { x: 180, y: 458 });
  check("dragging A clears the trace, as the applet does", s.trace.length === 0);
  s = C.move(s, "B", { x: 360, y: 458 });
  check("dragging B clears the trace too", s.trace.length === 0);
  s = C.option(s, "tracePoints", false);
  s = C.move(s, "C", { x: 150, y: 350 });
  check("tracing off adds nothing", s.trace.length === 0);
  check("unknown options are ignored", C.option(s, "bogus", true) === s);
  check("reset returns the opening figure and options", C.start().trace.length === 0 && C.start().showNames);
}

{
  check("the applet's small-radius guard returns 1", appletSecondRadius(0.05, 200) === 1);
  check("the applet's small-distance guard returns 1", appletSecondRadius(50, 0.05) === 1);
  const tiny = C.move(config(150, 375, 87.5), "A", { x: 375, y: 458 });
  check("A and B coincident trigger the same guard", C.compute(tiny).rB === 1);
  check("the status says plainly that the guard was used", /too close/.test(C.describe(C.compute(tiny))));
  const equal = config(150, 325, 87.5); // d = 175 = 2 r, so rA = rB
  const f = C.compute(equal);
  check("equal radii still give O at the midpoint", near(f.rA, f.rB) && pnear(f.O, f.M));
  check("equal radii still obey the locus claim", near(C.dist(f.M, f.T), f.d / 2));
}

done("tangent-to-two-circles");
