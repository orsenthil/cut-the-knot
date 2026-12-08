"use strict";

/*
 * Logic test for Thebault 3 Proof.
 *
 * The core is loaded exactly as the browser loads it (a plain script defining
 * one global), so this test also proves it has no DOM dependency. It checks:
 *
 *   - a second transcription of the applet's GetTouchyCircle, using Java's
 *     rotate-an-edge-and-intersect FindAngleBisector, over every figure;
 *   - the tangencies the construction promises;
 *   - every claim on the cut-the-knot page, over a grid of triangles and D
 *     positions: PE and QG perpendicular to BC, EF and GH through I, the two
 *     perpendicular bisectors, the three pairs of parallel hexagon sides,
 *     P-I-Q collinear, and both of the alternative endings (the vector
 *     barycenter identity and I as the sin^2/cos^2 barycenter of Q and P);
 *   - the page's own lettering, "PG and QE are perpendicular to BC; so PG||QC",
 *     is a typo: E is P's touch point and G is Q's, so it is PE and QG.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../thebault-3proof/thebault-3proof-core.js", import.meta.url), "utf8");
const Core = new Function(`${src}\nreturn Thebault3ProofCore;`)();

let checks = 0;
function near(actual, expected, tolerance, label) {
  checks++;
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    `${label}: got ${actual}, expected ${expected} (tolerance ${tolerance})`);
}
function eq(actual, expected, label) {
  checks++;
  assert.deepEqual(actual, expected, label);
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (v) => {
  const n = Math.hypot(v.x, v.y);
  return { x: v.x / n, y: v.y / n };
};

/** FindOrientation in GeoSDoub: +1 when q is left of p->r. */
function orient(p, q, r) {
  return cross(sub(q, p), sub(r, p)) > 0 ? 1 : -1;
}

/** GeoSDoub.Rotate: turn p->q by t, with the orientation-sensitive sign s. */
function rotate(p, q, t, s) {
  const co = Math.cos(t), si = Math.sin(t), v = sub(q, p);
  return { x: p.x + co * v.x - s * si * v.y, y: p.y + s * si * v.x + co * v.y };
}

function intersect(p, q, r, s) {
  const v = sub(q, p), w = sub(s, r), den = cross(v, w);
  if (Math.abs(den) < 1e-12) return null;
  return { x: p.x + v.x * (cross(sub(r, p), w) / den),
    y: p.y + v.y * (cross(sub(r, p), w) / den) };
}

/**
 * Literal second transcription of GetTouchyCircle: FindAngleBisector(D,P,Q)
 * rotates P about D by half the angle and meets PQ, then the applet's own
 * quadratic for t is solved. This shares no code with the core's bisector.
 */
function javaTouch(D, P, Q, circum) {
  const a = dist(D, P), b = dist(D, Q);
  const angle = Math.acos(Math.max(-1, Math.min(1,
    (a * a + b * b - dist(P, Q) ** 2) / (2 * a * b))));
  const half = angle / 2;
  const s = orient(D, P, Q);
  const turned = rotate(D, P, half, s);
  const onSide = intersect(D, turned, P, Q);
  if (!onSide) return null;
  const u = unit(sub(onSide, D));
  const cos2 = Math.cos(half) ** 2;
  const power = dist(D, circum.center) ** 2 - circum.r ** 2;
  const bq = dot(sub(D, circum.center), u) + circum.r * Math.sin(half);
  const disc = bq * bq - cos2 * power;
  if (disc < 0) return null;
  const t = (-bq + Math.sqrt(disc)) / cos2;
  const center = { x: D.x + t * u.x, y: D.y + t * u.y };
  const radius = Core.lineDist(center, D, P);
  return { center, radius };
}

const CLAIMS = [
  "Pbc", "Pad", "Pcirc", "Qbc", "Qad", "Qcirc",
  "PEperpBC", "QGperpBC", "PEparallelQG",
  "EFthroughI", "GHthroughI",
  "DGequalsDH", "QGequalsQH", "DEequalsDF", "PEequalsPF",
  "DPperpDQ", "GHparallelDP", "EFparallelDQ",
  "PIQcollinear", "barycentric", "IEequalsGEsin", "IGequalsGEcos",
  "IEperpIG", "IOnPQ", "phiEqualsHalf",
];

const TOL = 1e-7;
const figures = [];
for (const base of [[100, 320], [130, 300], [60, 350]]) {
  for (const ax of [125, 170, 215, 260]) {
    for (const ay of [35, 85, 145]) {
      for (const fraction of [0.2, 0.45, 0.7, 0.9]) {
        const [bx, cx] = base;
        const dx = bx + fraction * (cx - bx);
        figures.push({
          A: { x: ax, y: ay },
          B: { x: bx, y: 200 },
          C: { x: cx, y: 200 },
          D: { x: dx, y: 200 },
          showNames: false,
          showStatement: false,
        });
      }
    }
  }
}

let usable = 0;
for (const state of figures) {
  const f = Core.compute(state);
  if (!f.valid || !f.dInside) continue;
  usable++;
  const m = Core.measure(f);
  for (const claim of CLAIMS) {
    near(m[claim], 0, TOL, `${claim} in ${JSON.stringify(state.A)} D=${state.D.x}`);
  }
  // Independent transcription of the applet's own construction.
  for (const [name, circle, P, Q] of [["P", f.P, f.A, f.C], ["Q", f.Q, f.A, f.B]]) {
    const j = javaTouch(f.D, P, Q, f.circum);
    assert.ok(j, `${name}: the second transcription must find the circle`);
    checks++;
    near(dist(j.center, circle.center), 0, 1e-7, `${name} centre, second transcription`);
    near(j.radius, circle.r, 1e-7, `${name} radius, second transcription`);
  }
  // The page's lettering: E belongs to circle P and G to circle Q. Check the
  // corrected claim, and check that its literal wording is false.
  near(dot(unit(sub(f.P.center, f.E)), unit(sub(f.C, f.B))), 0, TOL, "PE perpendicular to BC");
  near(dot(unit(sub(f.Q.center, f.G)), unit(sub(f.C, f.B))), 0, TOL, "QG perpendicular to BC");
  const literalPG = Math.abs(dot(unit(sub(f.P.center, f.G)), unit(sub(f.C, f.B))));
  const literalQE = Math.abs(dot(unit(sub(f.Q.center, f.E)), unit(sub(f.C, f.B))));
  checks += 2;
  assert.ok(literalPG > 0.05 && literalQE > 0.05,
    `the page's "PG and QE perpendicular" is a typo: PG=${literalPG}, QE=${literalQE}`);
}
assert.ok(usable >= 100, `expected at least 100 usable figures, got ${usable}`);

// The opening figure, its saved position, and the applet's option defaults.
const opening = Core.start();
const first = Core.compute(opening);
for (const claim of CLAIMS) near(Core.measure(first)[claim], 0, TOL, `${claim} in the opening figure`);
eq(opening.showNames, true, "applet's ShowNames parameter defaults to 1");
eq(opening.showStatement, false, "Show statement starts unchecked");
eq(Core.result(opening), null, "nothing is finished before the statement is shown");
eq(Core.result(Core.option(opening, "showStatement", true)), "done",
  "revealing the proof counts as exploring the demo");

const moved = Core.move(opening, "A", { x: 555, y: -30 });
near(moved.A.x, Core.WIDTH - Core.MARGIN, 0, "A is clamped to the right board edge");
near(moved.A.y, Core.MARGIN, 0, "A is clamped to the top board edge");
near(Core.move(opening, "D", { x: 10, y: 10 }).D.y, Core.BASE_Y, 0, "D stays on BC");
near(Core.move(opening, "D", { x: 10, y: 10 }).D.x, 20, 0, "D is clamped to the left base marker");
near(opening.A.x, 133, 0, "move does not mutate the given position");
eq(Core.move(opening, "X", { x: 1, y: 1 }), opening, "unknown handles are ignored");

const saved = JSON.parse(JSON.stringify(Core.option(opening, "showNames", false)));
eq(JSON.stringify(saved), JSON.stringify(Core.option(opening, "showNames", false)),
  "the saved position is plain data");
near(dist(Core.compute(saved).P.center, first.P.center), 0, 0, "options do not change the figure");
eq(Core.compute(saved).valid, true, "a round-tripped position still computes");

// Degenerate and out-of-range figures are reported, not silently trusted.
const flat = Core.compute({ B: { x: 100, y: 200 }, C: { x: 300, y: 200 },
  A: { x: 200, y: 200 }, D: { x: 220, y: 200 } });
eq(flat.valid, false, "a flat triangle has no circumcircle");
const outside = Core.compute(Object.assign({}, opening, { D: { x: 390, y: 200 } }));
eq(outside.dInside, false, "D outside BC is flagged");
assert.match(Core.describe(outside, opening), /outside BC/);
checks++;

console.log(`ok - ${checks} checks across ${usable} varied figures plus the opening figure`);
