#!/usr/bin/env node
"use strict";

/*
 * Logic test for six-concyclic-points-2/six-concyclic-points-2-core.js.
 *
 *   node porting/check-six-concyclic-points-2.mjs
 *
 * The core is compared with a second transcription of
 * SixConcyclicPoints2Canvas.Compute written another way (incentre as the
 * side-weighted mean of the corners, feet as tangent lengths along the sides,
 * lines met by a parameter, circle by Cramer's rule) on every triple of
 * corners from a 35-point grid over the board, coincident and collinear ones
 * included, and on 20000 random triangles. Then every claim on the
 * cut-the-knot page is tested on the same triangles.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("six-concyclic-points-2/six-concyclic-points-2-core.js", "SixConcyclicPoints2Core");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const along = (p, q, t) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (u, v) => u.x * v.y - u.y * v.x;
const dot = (u, v) => u.x * v.x + u.y * v.y;
const angle = (v, p, q) => Math.atan2(Math.abs(cross(sub(p, v), sub(q, v))), dot(sub(p, v), sub(q, v)));

/** The lines through p,q and r,s, with the applet's determinant cut-off. */
function meet(p, q, r, s) {
  const u = sub(q, p), v = sub(s, r), det = cross(u, v);
  if (Math.abs(det) < 1) return null;
  return along(p, q, cross(sub(r, p), v) / det);
}

function cramerCircle(a, b, c) {
  const u = sub(b, a), v = sub(c, a), det = 2 * cross(u, v);
  const x = (v.y * dot(u, u) - u.y * dot(v, v)) / det;
  const y = (u.x * dot(v, v) - v.x * dot(u, u)) / det;
  return { x: a.x + x, y: a.y + y, r: Math.hypot(x, y) };
}

function reference(A, B, Cc) {
  const a = len(B, Cc), b = len(Cc, A), c = len(A, B), s = (a + b + c) / 2;
  const I = {
    x: (a * A.x + b * B.x + c * Cc.x) / (2 * s),
    y: (a * A.y + b * B.y + c * Cc.y) / (2 * s),
  };
  const D = along(B, Cc, (s - b) / a);
  const E = along(Cc, A, (s - c) / b);
  const F = along(A, B, (s - a) / c);
  // Y and Z straight from AY = AZ = s - a, on the proper sides of A.
  const u = { x: (Cc.x - B.x) / a, y: (Cc.y - B.y) / a };
  const Y = { x: A.x - u.x * (s - a), y: A.y - u.y * (s - a) };
  const Z = { x: A.x + u.x * (s - a), y: A.y + u.y * (s - a) };
  const Ep = along(D, Z, 0.5), Fp = along(D, Y, 0.5);
  return {
    I, D, E, F, Y, Z, Ep, Fp, a, s,
    H: meet(E, Y, F, Z), circle: cramerCircle(A, Ep, Fp), r: Math.abs(cross(sub(B, A), sub(Cc, A))) / (2 * s),
  };
}

const triples = [];
const grid = [];
for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) grid.push({ x: 10 + 80 * i, y: 10 + 99.5 * j });
for (const A of grid) for (const B of grid) for (const Cp of grid) triples.push([A, B, Cp]);
const random = rng(20261205);
const rp = () => ({ x: 10 + random() * 480, y: 10 + random() * 398 });
for (let i = 0; i < 20000; i++) triples.push([rp(), rp(), rp()]);
/* Slivers around the flatness limit. */
for (let h = 0; h <= 40; h++) for (let x = 20; x <= 480; x += 23) {
  triples.push([{ x, y: 200 - h / 4 }, { x: 40, y: 200 }, { x: 440, y: 200 }]);
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("opening corners", [s.A, s.B, s.C], [{ x: 250, y: 139 }, { x: 166, y: 365 }, { x: 333, y: 358 }]);
  equal("all five boxes start clear", C.OPTION_KEYS.map((k) => s[k]), [false, false, false, false, false]);
  check("a new picture is not finished", C.result(s) === null);
  const d = C.compute(s);
  check("opening figure is complete", d.complete && !d.flat && d.distinct === 6);
  check("exploring finishes it", C.result(C.withOption(s, "showHint", true)) === "done");
  check("unknown option refused", C.withOption(s, "showAll", true) === s);
  check("bad point refused", C.withPoint(s, "A", { x: NaN, y: 0 }) === s && C.withPoint(s, "D", { x: 1, y: 1 }) === s);
  equal("corners stay on the board", C.withPoint(s, "A", { x: -50, y: 9999 }).A, { x: 10, y: 408 });
  const t = C.withShift(s, 1000, -1000);
  check("shifting keeps the shape", Math.abs(len(t.A, t.B) - len(s.A, s.B)) < 1e-9 && Math.abs(len(t.B, t.C) - len(s.B, s.C)) < 1e-9);
  check("shifting stops at the edge", Math.abs(t.C.x - 490) < 1e-9 && Math.abs(t.A.y - 10) < 1e-9);
  check("shifting against the edge is no move", C.withShift(t, 5, -5) === t);
  check("the old position is untouched", s.A.x === 250 && s.moves === 0);
}

/* ------------------------- 2. the applet's method, and 3. the page's claims */

const worst = {};
const note = (k, v) => { worst[k] = Math.max(worst[k] || 0, Number.isFinite(v) ? v : Infinity); };
const count = { all: 0, flat: 0, complete: 0, partial: 0, nanDrawn: 0, snap: 0 };
let acute = true, opposite = true, between = true, inCircle = true;

for (const [A, B, Cp] of triples) {
  count.all++;
  const d = C.compute({ A, B, C: Cp });
  // Whatever is called complete holds only finite numbers.
  if (d.complete) {
    for (const k of ["I", "D", "E", "F", "Y", "Z", "Ep", "Fp", "H"]) if (!C.finite(d[k])) count.nanDrawn++;
  }
  if (d.flat) { count.flat++; continue; }
  // The page says "six points on one circle" whenever the circle exists.
  if (C.finite(d.circle)) note("six concyclic whenever the circle is drawn", d.spread / Math.max(1, d.circle.r));
  if (!d.complete) { count.partial++; continue; }
  count.complete++;
  const q = reference(A, B, Cp);
  const scale = 1 + q.s / Math.max(1, q.r);
  for (const k of ["I", "D", "E", "F", "Y", "Z", "Ep", "Fp"]) note("same " + k, len(d[k], q[k]) / scale);
  if (q.H) note("same H", len(d.H, q.H) / scale / scale);
  note("same circle", (len(d.circle, q.circle) + Math.abs(d.circle.r - q.circle.r)) / scale / scale);
  if (C.dist(B, d.I) ** 2 < 0.1 || C.dist(Cp, d.I) ** 2 < 0.1 || C.dist(A, d.I) ** 2 < 0.1) count.snap++;

  // Claim: A, E, F, I, E', F' on one circle (its diameter is AI).
  note("six concyclic", d.spread / scale);
  note("diameter AI", (len(d.circle, along(A, d.I, 0.5)) + Math.abs(2 * d.circle.r - len(A, d.I))) / scale / scale);
  // Claim: AY = AF = AE = AZ (all equal to s - a).
  for (const k of ["Y", "F", "E", "Z"]) note("A" + k, Math.abs(len(A, d[k]) - (q.s - q.a)) / scale);
  note("A is the midpoint of YZ", len(A, along(d.Y, d.Z, 0.5)) / scale);
  if (dot(sub(d.Y, A), sub(d.Z, A)) >= 0) opposite = false;
  if (!(dot(sub(d.D, d.E), sub(d.Z, d.E)) < 0)) between = false;
  // Claims about angles: EDC = EZA = DEC = AEZ, and the single-arc four.
  const edc = angle(d.D, d.E, Cp);
  for (const [name, v] of [["EZA", angle(d.Z, d.E, A)], ["DEC", angle(d.E, d.D, Cp)], ["AEZ", angle(d.E, A, d.Z)]]) {
    note("angle EDC = " + name, Math.abs(v - edc) / scale);
  }
  const bdf = angle(d.D, B, d.F);
  for (const v of [angle(d.F, B, d.D), angle(d.F, A, d.Y), angle(d.Y, A, d.F)]) note("single arcs", Math.abs(v - bdf) / scale);
  // Claims: right angles YEZ and YFZ, so EY and FZ are altitudes of DYZ.
  const cosine = (v, p, r) => Math.abs(Math.cos(angle(v, p, r)));
  note("YEZ = 90", cosine(d.E, d.Y, d.Z) / scale);
  note("YFZ = 90", cosine(d.F, d.Y, d.Z) / scale);
  // Claims: DH ⊥ BC, D, I, H collinear, DI = IH, H on the incircle.
  const dh = sub(d.H, d.D), bc = sub(Cp, B);
  note("DH ⊥ BC", Math.abs(dot(dh, bc)) / (Math.hypot(dh.x, dh.y) * q.a) / scale);
  note("I is the midpoint of DH", len(d.I, along(d.D, d.H, 0.5)) / scale / scale);
  note("H on the incircle", Math.abs(len(d.H, d.I) - q.r) / scale / scale);
  // Claim: the circle is the nine-point circle of DYZ: all nine points.
  const feet = [d.E, d.F, meet(d.D, d.H, d.Y, d.Z)];
  const nine = [A, d.Ep, d.Fp, feet[0], feet[1], d.I, along(d.Y, d.H, 0.5), along(d.Z, d.H, 0.5)];
  if (feet[2]) nine.push(feet[2]);
  for (const p of nine) note("nine-point circle", Math.abs(len(p, d.circle) - d.circle.r) / scale / scale);
  // DYZ is always acute: its angles are 90° less half an angle of ABC.
  const angD = angle(d.D, d.Y, d.Z), angY = angle(d.Y, d.D, d.Z), angZ = angle(d.Z, d.D, d.Y);
  if (Math.max(angD, angY, angZ) >= Math.PI / 2) acute = false;
  note("angle D", Math.abs(angD - (Math.PI - angle(A, B, Cp)) / 2) / scale);
  note("angle Y", Math.abs(angY - (Math.PI - angle(B, Cp, A)) / 2) / scale);
  note("angle Z", Math.abs(angZ - (Math.PI - angle(Cp, A, B)) / 2) / scale);
  if (Math.abs(d.incircle.r - q.r) / scale > 1e-6) inCircle = false;
}

check("the sweep is large", count.complete > 50000, JSON.stringify(count));
check("it includes flat and coincident triangles", count.flat > 1000, JSON.stringify(count));
check("a complete figure never holds NaN", count.nanDrawn === 0);
check("the applet's snap never fires on a complete figure", count.snap === 0);
for (const [k, v] of Object.entries(worst)) check(k, v < 1e-6, String(v));
check("Y and Z are on opposite sides of A", opposite);
check("E is between D and Z (the angles at E are vertical)", between);
check("DYZ is always acute", acute);
check("the premise circle is the incircle", inCircle);

/* ------------------------------------------- 4. when the six are not six */

{
  const side = 240, h = side * Math.sqrt(3) / 2;
  const B = { x: 100, y: 350 }, Cp = { x: 340, y: 350 };
  const eq = C.compute({ A: { x: 220, y: 350 - h }, B, C: Cp });
  check("equilateral: E = E' and F = F'", len(eq.E, eq.Ep) < 1e-9 && len(eq.F, eq.Fp) < 1e-9);
  check("equilateral: four different places", eq.complete && eq.distinct === 4 && eq.spread < 1e-9);
  // BA = BC only: E meets E', F stays apart.
  const iso = C.compute({ A: { x: B.x + 240 * Math.cos(1.4), y: 350 - 240 * Math.sin(1.4) }, B, C: Cp });
  check("AB = BC: E = E' only", len(iso.E, iso.Ep) < 1e-9 && len(iso.F, iso.Fp) > 5 && iso.distinct === 5);
  const iso2 = C.compute({ A: { x: Cp.x - 240 * Math.cos(1.4), y: 350 - 240 * Math.sin(1.4) }, B, C: Cp });
  check("AC = BC: F = F' only", len(iso2.F, iso2.Fp) < 1e-9 && len(iso2.E, iso2.Ep) > 5 && iso2.distinct === 5);
  const apex = C.compute({ A: { x: 220, y: 80 }, B, C: Cp });
  check("AB = AC alone merges nothing", apex.distinct === 6);
  // |EE'| = 0 exactly when c = a: signed offset along DZ has the sign of c - a.
  let signs = true;
  for (let i = 0; i < 3000; i++) {
    const [A, Bq, Cq] = [rp(), rp(), rp()];
    const d = C.compute({ A, B: Bq, C: Cq });
    if (!d.complete) continue;
    const diff = len(A, Bq) - len(Bq, Cq);
    if (Math.abs(diff) < 1) continue;
    const offset = dot(sub(d.E, d.Ep), sub(d.Z, d.D));
    if (Math.abs(offset) < 1e-9 || (offset > 0) !== (diff < 0)) signs = false;
  }
  check("away from AB = BC, E and E' differ", signs);
}

/* ---------------------------------------------- 5. degenerate and clipping */

{
  const P = { x: 100, y: 100 };
  const cases = [
    [P, P, P], [P, P, { x: 300, y: 300 }], [P, { x: 200, y: 100 }, { x: 300, y: 100 }],
    [{ x: 200, y: 100 }, P, { x: 300, y: 100 }], [P, { x: 100, y: 200 }, { x: 100, y: 300 }],
    [P, { x: 100.4, y: 100 }, { x: 100, y: 100.4 }],
  ];
  let ok = true;
  for (const [A, B, Cp] of cases) {
    const d = C.compute({ A, B, C: Cp });
    if (!d.flat || d.complete || d.mergedE || d.mergedF) ok = false;
  }
  check("coincident, collinear and tiny triangles are flat, without a throw", ok);
  const small = C.compute({ A: { x: 100, y: 100 }, B: { x: 101.5, y: 100 }, C: { x: 100, y: 101.5 } });
  check("a tiny triangle past the flat limit is reported incomplete", !small.flat && !small.complete);
  const line = C.clipLine({ x: 100, y: 100 }, { x: 200, y: 100 });
  equal("a level line crosses the board", line, [{ x: 0, y: 100 }, { x: 500, y: 100 }]);
  equal("an upright line crosses the board", C.clipLine({ x: 40, y: 9 }, { x: 40, y: 90 }), [{ x: 40, y: 0 }, { x: 40, y: 418 }]);
  check("no line through one point", C.clipLine(P, P) === null);
  check("a line off the board", C.clipLine({ x: 0, y: -50 }, { x: 10, y: -50 }) === null);
}

console.log(JSON.stringify(count));
done("six-concyclic-points-2");
