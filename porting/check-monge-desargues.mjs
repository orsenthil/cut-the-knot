#!/usr/bin/env node
"use strict";

/*
 * Logic test for monge-desargues/monge-desargues-core.js.
 *
 *   node porting/check-monge-desargues.mjs
 *
 * 1. The applet's Reset position, fixed radii, nine draggable objects,
 *    three check boxes and Reset; the degenerate drop the port refuses.
 * 2. The page's claims over thousands of configurations: X, Y, Z collinear
 *    (including intersecting circles), the equal-radius interpretation, the
 *    tangent construction, and the parallel diameter segments in Hint.
 * 3. A second bytecode transcription — Tangents.GetExternalTangents,
 *    SelectTangent, GeoSDoub.Intersect, AdjustToRadius, ComputeSignedAngle,
 *    ApplyAngle and the mouseDragged fix-ups — compared over every sample
 *    and over thousands of drags of every kind.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("monge-desargues/monge-desargues-core.js", "MongeDesarguesCore");

/* ---------------------------------------------------------------- helpers */

const NAN = { x: NaN, y: NaN };
const sameNaN = (p) => Number.isNaN(p.x) && Number.isNaN(p.y);
const near = (p, q, tol = 1e-6) =>
  (sameNaN(p) && sameNaN(q)) ||
  (Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(q.x) && Number.isFinite(q.y) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const len = (p) => Math.hypot(p.x, p.y);
const vsub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross2 = (p, q) => p.x * q.y - p.y * q.x;
const rngNext = rng(20261128);
const rnd = (lo, hi) => lo + rngNext() * (hi - lo);

/* --------------------------------- a second transcription of the bytecode */

/* GeoSDoub.Intersect(a,b,c,d): a1,b1,c1 / a2,b2,c2, then |den| < 1 => NaN. */
function AppletIntersect(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { ...NAN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

/* GeoSDoub.Intersect(DoubLine,DoubLine) unwraps the two lines' endpoints. */
function AppletIntersectLines(one, two) {
  return AppletIntersect(one.a, one.b, two.a, two.b);
}

/* GeoSDoub.FindOrientation(a,b,c): +1 for a positive cross product. */
function AppletOrientation(a, b, c) {
  // javap order: c.x, (a.y - b.y), c.y, (b.x - a.x), then a.x*b.y - a.y*b.x.
  const value = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - a.y * b.x);
  return value > 0 ? 1 : -1;
}

/* GeoSDoub.IntersectCirclesX / IntersectCirclesY; the Y branch swaps x,y. */
function AppletCircleCross(k1, k2) {
  const horizontal = Math.abs(k1.x - k2.x) > 1;
  const axis = horizontal ? "x" : "y";
  const other = horizontal ? "y" : "x";
  if (!horizontal && Math.abs(k1[axis] - k2[axis]) <= 1) return [{ ...k1 }, { ...k1 }];
  const slope = -(k1[other] - k2[other]) / (k1[axis] - k2[axis]);
  const base = (k1.x ** 2 + k1.y ** 2 - k2.x ** 2 - k2.y ** 2 - k1.r ** 2 + k2.r ** 2) /
    (2 * (k1[axis] - k2[axis]));
  const shift = base - k1[axis];
  const A = slope * slope + 1;
  const B = slope * shift - k1[other];
  const D = B * B - A * (shift * shift + k1[other] ** 2 - k1.r ** 2);
  if (!(D >= 0)) return null;
  const root = Math.sqrt(D);
  const t0 = (-B + root) / A;
  const t1 = (-B - root) / A;
  const mk = (t) => horizontal ? { x: slope * t + base, y: t } : { x: t, y: slope * t + base };
  return [mk(t0), mk(t1)];
}

/* Tangents.GetExternalTangents: invert the smaller circle to a point. */
function AppletExternalTangents(s, i, j) {
  const r1 = len(vsub(s.b[i], s.c[i]));
  const r2 = len(vsub(s.b[j], s.c[j]));
  const big = r1 >= r2 ? i : j;
  const small = r1 >= r2 ? j : i;
  const R = r1 >= r2 ? r1 : r2;
  const r = r1 >= r2 ? r2 : r1;
  const auxiliary = { x: s.c[big].x, y: s.c[big].y, r: R - r };
  const power = (s.c[small].x - auxiliary.x) ** 2 + (s.c[small].y - auxiliary.y) ** 2 - (R - r) ** 2;
  if (!(power >= 0) || R - r === 0) return [NAN, NAN].map(() => ({ a: NAN, b: NAN }));
  const touch = AppletCircleCross(auxiliary, { ...s.c[small], r: Math.sqrt(power) });
  if (!touch) return [{ a: NAN, b: NAN }, { a: NAN, b: NAN }];
  return touch.map((p) => {
    const dx = p.x - auxiliary.x, dy = p.y - auxiliary.y;
    return {
      a: { x: auxiliary.x + (R * dx) / (R - r), y: auxiliary.y + (R * dy) / (R - r) },
      b: { x: s.c[small].x + (r * dx) / (R - r), y: s.c[small].y + (r * dy) / (R - r) },
    };
  });
}

/* Tangents.SelectTangent(ci,cj,lines,1). */
function AppletSelectTangent(s, i, j, lines) {
  const first = lines[0];
  const mid = { x: (first.a.x + first.b.x) / 2, y: (first.a.y + first.b.y) / 2 };
  return AppletOrientation(s.c[i], s.c[j], mid) * 1 > 0 ? first : lines[1];
}

/* The three centres X,Y,Z that Draw passes to ShowLine. */
function AppletCentres(s) {
  const pairs = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => AppletExternalTangents(s, i, j));
  return pairs.map((lines) => AppletIntersect(lines[0].a, lines[0].b, lines[1].a, lines[1].b));
}

/* AdjustToRadius(centre, dragged, other): move `other` onto the dragged radius. */
function AppletAdjustRadius(c, dragged, other) {
  const target = len(vsub(dragged, c));
  const current = len(vsub(other, c));
  if (current === 0) return;
  const k = target / current;
  other.x = c.x + k * (other.x - c.x);
  other.y = c.y + k * (other.y - c.y);
}

/* ComputeSignedAngle(c, c+(200,0), p), then ApplyAngle(c2, p2, angle). */
function AppletRotate(c, p, c2, p2) {
  const ref = { x: c.x + 200, y: c.y };
  const top = (c.x - ref.x) ** 2 + (c.y - ref.y) ** 2 +
    (c.x - p.x) ** 2 + (c.y - p.y) ** 2 - (ref.x - p.x) ** 2 - (ref.y - p.y) ** 2;
  let cosine = top / 2 / (len(vsub(c, ref)) * len(vsub(c, p)));
  cosine = Math.max(-1, Math.min(1, cosine));
  const angle = Math.acos(cosine) * (AppletOrientation(c, ref, p) === 1 ? 1 : -1);
  const d = len(vsub(c2, p2));
  p2.x = c2.x + d * Math.cos(angle);
  p2.y = c2.y + d * Math.sin(angle);
}

function AppletOtherTwo(i) {
  return i === 0 ? [1, 2] : i === 1 ? [0, 2] : [0, 1];
}

/* mouseDragged: UpdateLocation, ImproveData, AdjustToRadius, AdjustAngles. */
function AppletDrag(state, selection, target) {
  const s = { c: state.c.map((p) => ({ ...p })), a: state.a.map((p) => ({ ...p })),
    b: state.b.map((p) => ({ ...p })) };
  const i = selection.index;
  if (selection.kind === "point") {
    const fam = selection.family;
    const other = fam === "a" ? "b" : "a";
    s[fam][i] = { ...target };
    AppletAdjustRadius(s.c[i], s[fam][i], s[other][i]);
    for (const k of AppletOtherTwo(i)) AppletRotate(s.c[i], s[fam][i], s.c[k], s[fam][k]);
  } else if (selection.kind === "center") {
    s.c[i] = { ...target };
    AppletAdjustRadius(s.c[i], s.b[i], s.a[i]);
    for (const fam of ["a", "b"]) {
      for (const k of AppletOtherTwo(i)) AppletRotate(s.c[i], s[fam][i], s.c[k], s[fam][k]);
    }
  } else if (selection.kind === "circle") {
    const dx = target.x - state.c[i].x, dy = target.y - state.c[i].y;
    s.c[i] = { x: state.c[i].x + dx, y: state.c[i].y + dy };
    s.a[i] = { x: state.a[i].x + dx, y: state.a[i].y + dy };
    s.b[i] = { x: state.b[i].x + dx, y: state.b[i].y + dy };
    AppletAdjustRadius(s.c[i], s.b[i], s.a[i]);
    for (const fam of ["a", "b"]) {
      for (const k of AppletOtherTwo(i)) AppletRotate(s.c[i], s[fam][i], s.c[k], s[fam][k]);
    }
  }
  return s;
}

/* ------------------------------------------------------------ test sample */

function stateOf(c, r, aFamily) {
  return {
    c: c.map((p) => ({ ...p })),
    a: c.map((p, i) => aFamily ? { ...p } : { x: p.x, y: p.y - r[i] }),
    b: c.map((p, i) => ({ x: p.x + r[i], y: p.y })),
    options: { names: false, line: false, hint: false },
    moves: 0,
    explored: false,
  };
}

const start = C.start();
const general = [];
for (let t = 0; t < 6500 && general.length < 3000; t++) {
  const c = [0, 1, 2].map(() => ({ x: rnd(5, 395), y: rnd(5, 295) }));
  const r = [0, 1, 2].map(() => rnd(6, 30));
  if (Math.min(Math.abs(r[0] - r[1]), Math.abs(r[1] - r[2]), Math.abs(r[2] - r[0])) < 0.5) continue;
  general.push(stateOf(c, r, false));
}
const intersecting = general.filter((s) => C.PAIRS.some(([i, j]) =>
  len(vsub(s.c[i], s.c[j])) < C.dist(s.c[i], s.b[i]) + C.dist(s.c[j], s.b[j])));
const equalRadii = [];
for (let t = 0; t < 2500 && equalRadii.length < 600; t++) {
  const c = [0, 1, 2].map(() => ({ x: rnd(30, 370), y: rnd(30, 270) }));
  if (len(vsub(c[0], c[1])) < 30) continue;
  const r = [rnd(8, 28), 0, rnd(8, 28)];
  r[1] = r[0];
  equalRadii.push(stateOf(c, r, false));
}
const degenerate = [
  start,
  stateOf([{ x: 100, y: 100 }, { x: 110, y: 104 }, { x: 108, y: 112 }], [20, 20, 20], false),
  stateOf([{ x: 80, y: 80 }, { x: 100, y: 80 }, { x: 120, y: 80 }], [20, 21, 22], false),
];
const all = [...general, ...equalRadii, ...degenerate];

/* ----------------------------------------------------------- 1. the rules */

{
  equal("Reset puts the three centres at the bytecode's coordinates", start.c,
    [{ x: 160, y: 150 }, { x: 220, y: 170 }, { x: 200, y: 130 }]);
  equal("Reset puts A1,A2,A3 at the bytecode's coordinates", start.a,
    [{ x: 160, y: 132 }, { x: 220, y: 158 }, { x: 200, y: 104 }]);
  equal("Reset puts B1,B2,B3 at the bytecode's coordinates", start.b,
    [{ x: 160, y: 168 }, { x: 220, y: 182 }, { x: 200, y: 156 }]);
  equal("MoveableCircle takes its radius from |centre B|", C.compute(start).radii, [18, 12, 26]);
  equal("all three check boxes start unchecked", start.options, { names: false, line: false, hint: false });
  check("the applet's nine points, three toggles and Reset are available",
    C.legalMoves(start).length === 16 &&
    C.legalMoves(start).filter((m) => m.type === "point").length === 6 &&
    C.legalMoves(start).filter((m) => m.type === "center").length === 3 &&
    C.legalMoves(start).filter((m) => m.type === "circle").length === 3 &&
    C.legalMoves(start).filter((m) => m.type === "option").length === 3);
  check("a new picture has not been explored and has no result", C.result(start) === null);
  check("an unknown object or check box is refused",
    C.move(start, { type: "point", family: "c", index: 0, point: { x: 1, y: 1 } }) === null &&
    C.move(start, { type: "center", index: 9, point: { x: 1, y: 1 } }) === null &&
    C.move(start, { type: "option", name: "sizes", value: true }) === null);
  const moved = C.move(start, { type: "point", family: "a", index: 0,
    point: { x: start.c[0].x + 18, y: start.c[0].y } });
  check("dragging A1 keeps its circle's radius and rotates A2,A3 to the same angle",
    moved && Math.abs(C.dist(moved.c[0], moved.a[0]) - 18) < 1e-9 &&
    Math.abs(moved.a[0].y - moved.c[0].y) < 1e-9 &&
    Math.abs(C.signedAngle(moved.c[1], moved.a[1])) < 1e-9 &&
    Math.abs(C.signedAngle(moved.c[2], moved.a[2])) < 1e-9 &&
    moved.b.every((p, i) => p.x === start.b[i].x && p.y === start.b[i].y));
  const shifted = C.move(start, { type: "circle", index: 1, point: { x: 260, y: 190 } });
  check("dragging circle 2 translates its centre and both boundary points",
    shifted && shifted.c[1].x === 260 && shifted.c[1].y === 190 &&
    ["a", "b"].every((f) => shifted[f][1].x === start[f][1].x + 40 &&
      shifted[f][1].y === start[f][1].y + 20) &&
    C.dist(shifted.c[1], shifted.b[1]) === 12);
  const centred = C.move(start, { type: "center", index: 2, point: { x: 210, y: 120 } });
  check("dragging centre 3 snaps A3 to B3's new radius and keeps each family's angle", centred &&
    centred.c[2].x === 210 && centred.c[2].y === 120 && centred.c[0].x === 160 &&
    Math.abs(C.dist(centred.c[2], centred.a[2]) - C.dist(centred.c[2], centred.b[2])) < 1e-9 &&
    Math.abs(C.dist(centred.c[0], centred.a[0]) - 18) < 1e-9 &&
    Math.abs(C.dist(centred.c[1], centred.b[1]) - 12) < 1e-9 &&
    Math.abs(C.signedAngle(centred.c[0], centred.a[0]) -
      C.signedAngle(centred.c[2], centred.a[2])) < 1e-9 &&
    Math.abs(C.signedAngle(centred.c[0], centred.b[0]) -
      C.signedAngle(centred.c[2], centred.b[2])) < 1e-9);
  const toggled = C.move(moved, { type: "option", name: "hint", value: true });
  check("a check box changes only that flag and marks the picture explored", toggled &&
    toggled.options.hint === true && toggled.options.names === false &&
    toggled.a[0].x === moved.a[0].x && C.result(toggled) === "done" && toggled.moves === 2);
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the points but keeps the check boxes", reset && reset.options.hint === true &&
    C.NAMES.every((n) => C.dist(reset[n[0]][Number(n[1])], start[n[0]][Number(n[1])]) === 0));
  check("dropping a boundary point on its own centre is refused (undefined angle)",
    C.move(start, { type: "point", family: "a", index: 0, point: { x: 160, y: 150 } }) === null);
  check("a move leaves its input position untouched", start.c[0].x === 160 && start.a[0].y === 132 &&
    start.moves === 0 && start.explored === false && moved.c[0].x === 160 &&
    moved.c[0].y === 150 && moved.moves === 1 && moved.explored === true);
}

/* ------------------------------------------- 2. the page's claims, in bulk */

{
  let maxCollinear = 0, maxCentreError = 0, tangentErrors = 0, tangentChecked = 0;
  let intersectingCount = 0, maxIntersecting = 0;
  for (const s of general) {
    const g = C.compute(s), r = C.residuals(s);
    if (!g.centres.every((p) => C.finite(p)) || !r.centres.every(C.finite)) continue;
    maxCollinear = Math.max(maxCollinear, r.collinearity);
    for (let k = 0; k < 3; k++) {
      maxCentreError = Math.max(maxCentreError,
        Math.hypot(g.centres[k].x - r.centres[k].x, g.centres[k].y - r.centres[k].y));
    }
    // Each computed tangent line must touch both circles of its pair.
    for (let k = 0; k < 3; k++) {
      const [i, j] = C.PAIRS[k];
      const ri = C.dist(s.c[i], s.b[i]), rj = C.dist(s.c[j], s.b[j]);
      const scale = Math.max(1, Math.abs(g.centres[k].x), Math.abs(g.centres[k].y),
        Math.hypot(g.selected[k].a.x, g.selected[k].a.y));
      for (const line of g.tangents[k].lines) {
        if (!C.finite(line.a) || !C.finite(line.b)) continue;
        tangentChecked++;
        if (Math.abs(C.distanceToLine(s.c[i], line.a, line.b) - ri) > 1e-5 * scale ||
            Math.abs(C.distanceToLine(s.c[j], line.a, line.b) - rj) > 1e-5 * scale) tangentErrors++;
      }
    }
  }
  for (const s of intersecting) {
    const r = C.residuals(s);
    if (!r.centres.every(C.finite)) continue;
    intersectingCount++;
    maxIntersecting = Math.max(maxIntersecting, r.collinearity);
  }
  check("the page's claim holds: X,Y,Z are collinear for distinct radii",
    general.length >= 3000 && maxCollinear < 1e-7, `max deviation ${maxCollinear}`);
  check("the collinearity also holds when circles overlap",
    intersectingCount >= 250 && maxIntersecting < 1e-7,
    `${intersectingCount} cases, max ${maxIntersecting}`);
  check("the tangent intersections are the analytic homothety centres", maxCentreError < 1e-4,
    `max error ${maxCentreError}`);
  check("both external tangents of every pair touch both circles",
    tangentChecked >= 6000 && tangentErrors === 0, `${tangentChecked} lines, ${tangentErrors} errors`);

  let equalAtInfinity = 0, maxParallel = 0;
  for (const s of equalRadii) {
    const g = C.compute(s), r = C.residuals(s);
    if (!sameNaN(g.centres[0])) continue;
    equalAtInfinity++;
    const d = vsub(s.c[1], s.c[0]);
    const e = vsub(r.centres[2], r.centres[1]);
    maxParallel = Math.max(maxParallel, Math.abs(cross2(d, e)) / (len(d) * len(e)));
  }
  check("equal radii put their homothety centre at infinity (NaN in the applet)",
    equalAtInfinity === equalRadii.length, `${equalAtInfinity}/${equalRadii.length}`);
  check("with equal radii the other two centres line up parallel to the equal pair",
    equalAtInfinity >= 590 && maxParallel < 1e-7, `max sine ${maxParallel}`);

  const g0 = C.compute(start);
  const diameters = g0.diameters.map(([a, b]) => vsub(a, b));
  check("at Reset the three A_iB_i segments are parallel, so Desargues applies",
    Math.abs(cross2(diameters[0], diameters[1])) < 1e-9 &&
    Math.abs(cross2(diameters[1], diameters[2])) < 1e-9);
  const turned = C.move(start, { type: "point", family: "a", index: 0,
    point: { x: 178, y: 150 } });
  const g1 = C.compute(turned), r1 = C.residuals(turned);
  const d1 = g1.diameters.map(([a, b]) => vsub(a, b));
  check("every drag keeps the A_iB_i bars parallel, and X,Y,Z stay collinear",
    Math.abs(cross2(d1[0], d1[1])) < 1e-9 && Math.abs(cross2(d1[1], d1[2])) < 1e-9 &&
    r1.collinearity < 1e-7 &&
    Math.abs(C.signedAngle(turned.c[0], turned.a[0]) -
      C.signedAngle(turned.c[1], turned.a[1])) < 1e-9 &&
    Math.abs(C.signedAngle(turned.c[1], turned.a[1]) -
      C.signedAngle(turned.c[2], turned.a[2])) < 1e-9);
}

/* ----------------------------- 3. the same answers as the applet's methods */

{
  let crossingErrors = 0, centreErrors = 0, tangentErrors = 0, selectedErrors = 0;
  for (const s of all) {
    const g = C.compute(s);
    const pairs = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => AppletExternalTangents(s, i, j));
    const ac = AppletCentres(s);
    for (let k = 0; k < 3; k++) {
      if (!near(g.centres[k], ac[k])) centreErrors++;
      for (let m = 0; m < 2; m++) {
        if (!near(g.tangents[k].lines[m].a, pairs[k][m].a, 1e-5) ||
            !near(g.tangents[k].lines[m].b, pairs[k][m].b, 1e-5)) tangentErrors++;
      }
      const [i, j] = C.PAIRS[k];
      const chosen = AppletSelectTangent(s, i, j, pairs[k]);
      if (!near(g.selected[k].a, chosen.a, 1e-5) || !near(g.selected[k].b, chosen.b, 1e-5)) {
        selectedErrors++;
      }
    }
    const mineCross = [
      C.intersect(g.selected[0].a, g.selected[0].b, g.selected[1].a, g.selected[1].b),
      C.intersect(g.selected[0].a, g.selected[0].b, g.selected[2].a, g.selected[2].b),
      C.intersect(g.selected[1].a, g.selected[1].b, g.selected[2].a, g.selected[2].b),
    ];
    const chosen = [[0, 1], [1, 2], [2, 0]].map(([i, j], k) =>
      AppletSelectTangent(s, i, j, pairs[k]));
    const appletCross = [
      AppletIntersectLines(chosen[0], chosen[1]),
      AppletIntersectLines(chosen[0], chosen[2]),
      AppletIntersectLines(chosen[1], chosen[2]),
    ];
    // Draw's three unused selected-tangent crossings are mirrored too.
    for (let k = 0; k < 3; k++) {
      if (!near(g.tangentCrossings[k], mineCross[k]) ||
          !near(g.tangentCrossings[k], appletCross[k])) crossingErrors++;
    }
  }
  check("GeoSDoub.Intersect matches the core, including its |det| < 1 NaN cut-off",
    crossingErrors === 0, `${crossingErrors} differences in ${all.length * 3} crossings`);
  check("Tangents.GetExternalTangents matches the core line for line",
    tangentErrors === 0, `${tangentErrors} differences in ${all.length * 6} lines`);
  check("SelectTangent picks the same tangent of each pair",
    selectedErrors === 0, `${selectedErrors} differences in ${all.length * 3} pairs`);
  check("X,Y,Z from the second transcription match the core",
    centreErrors === 0, `${centreErrors} differences in ${all.length} pictures`);

  let dragErrors = 0, drags = 0;
  for (const s of [...general.slice(0, 700), ...degenerate]) {
    const attempts = [
      { kind: "point", family: "a", index: 0, point: { x: rnd(160, 210), y: rnd(120, 180) } },
      { kind: "point", family: "b", index: 1, point: { x: rnd(180, 260), y: rnd(140, 210) } },
      { kind: "center", index: 2, point: { x: rnd(170, 230), y: rnd(100, 170) } },
      { kind: "circle", index: 1, point: { x: rnd(190, 250), y: rnd(140, 200) } },
      { kind: "point", family: "a", index: 2, point: { x: rnd(180, 220), y: rnd(100, 160) } },
    ];
    for (const sel of attempts) {
      if (len(vsub(sel.point, s.c[sel.index])) < 1) continue;
      const mine = C.move(s, { type: sel.kind, family: sel.family, index: sel.index, point: sel.point });
      const theirs = AppletDrag(s, sel, sel.point);
      drags++;
      if (!mine) { dragErrors++; continue; }
      for (const family of ["c", "a", "b"]) {
        for (let i = 0; i < 3; i++) {
          if (!near(mine[family][i], theirs[family][i], 1e-5)) dragErrors++;
        }
      }
    }
  }
  check("every drag fix-up matches the applet's AdjustToRadius/AdjustAngles",
    drags > 3300 && dragErrors === 0, `${dragErrors} differences in ${drags} drags`);
  check("the sample covers general, overlapping, equal-radius and initial pictures",
    general.length === 3000 && intersecting.length >= 250 && equalRadii.length === 600 &&
    degenerate.length === 3);
}

done("monge-desargues");
