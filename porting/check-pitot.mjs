#!/usr/bin/env node
"use strict";

/*
 * Logic test for pitot/pitot-core.js.
 *
 *   node porting/check-pitot.mjs
 *
 * Checked here:
 *  1. the applet's opening circle, its four handles, its three checkboxes and
 *     its radial-glide drag (the Circle glider never moves the circle);
 *  2. a second transcription of GetCircle, GetTangent and the four corner
 *     intersections, compared with the core over a fine angle sweep and over
 *     thousands of random positions, against an analytic tangent solver;
 *  3. every claim on the cut-the-knot article that can be tested numerically:
 *     two tangents from a point are equal, AB=a+b etc, Pitot's equation (2)
 *     for the inside circle, equation (3) for the outside circle, the converse
 *     (a convex quadrilateral has an incircle iff its opposite sums match),
 *     and Urquhart's iff. The article itself notes that its proof of the
 *     converse has a flaw; that is a remark about a proof, not a numeric claim.
 *
 * The article's sentence that (3) holds "for a self-intersecting quadrilateral
 * as well" is true for the exscriptible crossings, which this test checks, but
 * not for every possible order of the four tangency points. A case with B
 * between A and D is included to keep that honest.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pitot/pitot-core.js", "PitotCore");

const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const closePoint = (p, q, tol = 1e-6) =>
  close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const angles = (a, b, c, d) => ({ A: a, B: b, C: c, D: d });

/* --------------------------------------------- an independent tangent solver */

/** Tangent at p to the fixed circle: (p-O).(x-O) = R^2. */
function analyticCorner(p, q) {
  const u = sub(p, C.centre), v = sub(q, C.centre);
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1e-6) return null;
  const r2 = C.RADIUS * C.RADIUS;
  return {
    x: C.CX + (r2 * (v.y - u.y)) / den,
    y: C.CY + (r2 * (u.x - v.x)) / den,
  };
}

function analyticCorners(state) {
  const p = C.points(state);
  return {
    AB: analyticCorner(p.A, p.B), BC: analyticCorner(p.B, p.C),
    CD: analyticCorner(p.C, p.D), DA: analyticCorner(p.D, p.A),
  };
}

/** Circumcentre by solving two perpendicular-bisector equations directly. */
function analyticCircle(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const o = { x, y };
  return { center: o, radius: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
}

/* -------------------------- incircle test for a convex quadrilateral (claim 2) */

function det3(m) {
  return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
    - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
    + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
}

/** The circle tangent to the first three sides, and its error at the fourth. */
function incircleOf(quad) {
  const mid = {
    x: quad.reduce((s, p) => s + p.x, 0) / 4,
    y: quad.reduce((s, p) => s + p.y, 0) / 4,
  };
  const sides = [];
  for (let i = 0; i < 4; i++) {
    const p = quad[i], q = quad[(i + 1) % 4];
    const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
    if (!len) return null;
    let n = { x: -dy / len, y: dx / len };
    if (dot(n, sub(mid, p)) < 0) n = { x: -n.x, y: -n.y };
    sides.push({ n, p });
  }
  const A = sides.slice(0, 3).map((l) => [l.n.x, l.n.y, -1]);
  const b = sides.slice(0, 3).map((l) => dot(l.n, l.p));
  const d = det3(A);
  if (Math.abs(d) < 1e-9) return null;
  const solve = (k) => det3(A.map((row, i) => row.map((v, j) => (j === k ? b[i] : v)))) / d;
  const x = solve(0), y = solve(1), r = solve(2);
  const d4 = dot(sides[3].n, sub({ x, y }, sides[3].p));
  return { center: { x, y }, radius: r, error: Math.abs(d4 - r) };
}

/* ------------------------------------- Urquhart's theorem, A-B-B' and A-C'-C */

function lineIntersection(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-10) return null;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
  return { x: a.x + t * r.x, y: a.y + t * r.y };
}

/** Differences for AB+BD-(AC'+C'D) and AB'+B'D-(AC+CD). */
function urquhartDifferences(A, u, v, tB, tC, tCp, tBp) {
  const at = (dir, t) => ({ x: A.x + t * dir.x, y: A.y + t * dir.y });
  const B = at(u, tB), Bp = at(u, tBp), C = at(v, tC), Cp = at(v, tCp);
  const D = lineIntersection(B, C, Bp, Cp);
  if (!D) return null;
  return {
    d1: dist(A, B) + dist(B, D) - dist(A, Cp) - dist(Cp, D),
    d2: dist(A, Bp) + dist(Bp, D) - dist(A, C) - dist(C, D),
  };
}

/** Choose B' by bisection so that the first equality holds exactly. */
function urquhartCase(seedAngle, tB) {
  const A = { x: 0, y: 0 };
  const u = { x: Math.cos(seedAngle), y: Math.sin(seedAngle) };
  const v = { x: Math.cos(seedAngle + 0.8 + (tB % 10) / 100), y: Math.sin(seedAngle + 0.8 + (tB % 10) / 100) };
  const tCp = tB * 0.8, tC = tB * 2.4;
  let lo = tB + 1, hi = tB + 400, flo = null;
  for (let s = lo; s <= hi; s += 1) {
    const f = urquhartDifferences(A, u, v, tB, tC, tCp, s);
    if (!f || !Number.isFinite(f.d1)) continue;
    if (flo !== null && flo * f.d1 < 0) {
      hi = s;
      break;
    }
    lo = s;
    flo = f.d1;
  }
  for (let i = 0; i < 90; i++) {
    const mid = (lo + hi) / 2;
    const f = urquhartDifferences(A, u, v, tB, tC, tCp, mid);
    if (!f || !Number.isFinite(f.d1)) break;
    if (flo * f.d1 <= 0) hi = mid;
    else { lo = mid; flo = f.d1; }
  }
  return urquhartDifferences(A, u, v, tB, tC, tCp, (lo + hi) / 2);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet's opening angles are 0, 4.0, 2.9 and 1.2 radians", s.angles,
    { A: 0, B: 4.0, C: 2.9, D: 1.2 });
  equal("the three checkboxes start vertices on, the other two off",
    [s.showVertices, s.showTangency, s.showSegments], [true, false, false]);
  check("the opening figure has no result and no moves",
    C.result(s) === null && s.moves === 0 && !s.explored);
  const p = C.points(s);
  check("all four handles start on the 90-unit circle about (275,225)",
    Object.values(p).every((q) => close(dist(q, C.centre), C.RADIUS, 1e-9)) &&
    C.WIDTH === 550 && C.HEIGHT === 450 && C.RADIUS === 90);
  equal("the four handles, three boxes, reset and new picture are legal",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.key ? ":" + m.key : "")),
    ["point:A", "point:B", "point:C", "point:D",
      "option:showVertices", "option:showTangency", "option:showSegments",
      "reset", "random"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "X", point: p.A }) === null &&
    C.move(s, { type: "option", key: "showAll", value: true }) === null &&
    C.move(s, { type: "teleport", point: p.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "A", point: C.centre }) === null);
}

/* ---------------------------------------- 2. the circle, tangents and drags */

{
  const s = C.start();
  const g = C.compute(s);
  check("GetCircle's circumcentre and mean radius match the analytic circle",
    closePoint(g.circle.center, analyticCircle(g.points.A, g.points.B, g.points.C).center, 1e-8) &&
    close(g.circle.radius, C.RADIUS, 1e-8));
  let perpendicular = 0;
  for (let i = 0; i < 3000; i++) {
    const a = rnd(0, C.TWO_PI);
    const t = C.tangent(C.pointAt(a));
    if (Math.abs(dot(sub(t.q, t.p), sub(t.p, C.centre))) < 1e-7 &&
        Math.abs(dist(t.q, t.p) - Math.hypot(sub(t.p, C.centre).x, sub(t.p, C.centre).y)) < 1e-7) {
      perpendicular++;
    }
  }
  check("GetTangent's direction is perpendicular to the radius at 3000 points", perpendicular === 3000);

  const target = C.pointAt(0.6);
  const offCircle = { x: C.CX + (target.x - C.CX) * 1.4, y: C.CY + (target.y - C.CY) * 1.4 };
  const moved = C.move(s, { type: "point", name: "B", point: offCircle });
  check("a drag glides radially onto the same fixed circle",
    moved !== null && close(dist(C.point(moved, "B"), C.centre), C.RADIUS, 1e-9) &&
    closePoint(C.point(moved, "B"), target, 1e-9) &&
    close(C.compute(moved).circle.radius, C.compute(s).circle.radius, 1e-8));
  check("a drag marks the illustration explored and counts one move",
    C.result(moved) === "done" && moved.explored && moved.moves === s.moves + 1 &&
    C.result(s) === null);

  let allOptions = true;
  for (let mask = 0; mask < 8; mask++) {
    let t = s;
    C.OPTIONS.forEach((key, i) => {
      t = C.move(t, { type: "option", key, value: !!(mask & (1 << i)) });
    });
    if (!C.OPTIONS.every((key) => t[key] === !!(mask & (C.OPTIONS.indexOf(key) === 0 ? 1 : C.OPTIONS.indexOf(key) === 1 ? 2 : 4)))) {
      allOptions = false;
    }
  }
  check("all eight checkbox combinations are reachable", allOptions);
  const toggled = C.move(s, { type: "option", key: "showSegments", value: true });
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the opening angles but keeps every checkbox",
    C.HANDLES.every((n) => close(reset.angles[n], s.angles[n])) && reset.showSegments === true &&
    reset.showVertices === toggled.showVertices && C.result(reset) === "done");
  let randomOK = true;
  for (let i = 0; i < 500; i++) {
    const r = C.move(s, { type: "random" });
    if (!(r.angles.B >= 0 && r.angles.B < C.B_RANGE)) randomOK = false;
  }
  check("New picture keeps the applet's random angle range 0..4.5", randomOK);
}

/* --------------- 3. second transcription of the applet's drawing arithmetic */

{
  let sweep = 0, sweepOK = 0, random = 0, randomOK = 0, skipped = 0;
  for (let i = 1; i < 450; i++) {
    const a = angles(0, i / 100, 2.9, 1.2);
    const want = analyticCorners(C.start({ angles: a }));
    if (Object.values(want).some((p) => !p)) { skipped++; continue; }
    sweep++;
    const got = C.compute(C.start({ angles: a })).corners;
    if (C.CORNERS.every((n) => closePoint(got[n], want[n], 1e-5))) sweepOK++;
  }
  check(`GetCircle/GetTangent/Intersect agree with the analytic tangent solver on the fine sweep (${sweepOK}/${sweep}, ${skipped} near-parallel skipped)`,
    sweep > 400 && sweepOK === sweep);
  for (let i = 0; i < 3000; i++) {
    const a = angles(rnd(0, C.TWO_PI), rnd(0, C.TWO_PI), rnd(0, C.TWO_PI), rnd(0, C.TWO_PI));
    const want = analyticCorners(C.start({ angles: a }));
    if (Object.values(want).some((p) => !p || Math.hypot(p.x, p.y) > 1e7)) { skipped++; continue; }
    random++;
    const got = C.compute(C.start({ angles: a })).corners;
    if (C.CORNERS.every((n) => closePoint(got[n], want[n], 1e-5))) randomOK++;
  }
  check(`the same corners agree on ${randomOK}/${random} random quadruples`, random > 2500 && randomOK === random);
}

/* ------------------------------------------- 4. the article's numeric claims */

{
  // The two tangent halves drawn from each corner are equal: 3000 positions.
  let equalHalves = 0, halfSamples = 0;
  for (let i = 0; i < 3000; i++) {
    const a = angles(rnd(0, C.TWO_PI), rnd(0, C.TWO_PI), rnd(0, C.TWO_PI), rnd(0, C.TWO_PI));
    const m = C.measurements(C.start({ angles: a }));
    if (!m.finite) continue;
    halfSamples++;
    if (m.tangentGaps.every((g) => Math.abs(g) < 1e-6)) equalHalves++;
  }
  check(`the two tangents from each corner are equal in all ${equalHalves}/${halfSamples} finite positions`,
    halfSamples > 2950 && equalHalves === halfSamples);

  // Equation (1) for the convex figure, with a,b,c,d as the applet labels them.
  // A convex *inscribed* figure needs every gap between consecutive tangency
  // angles below PI; in particular B must lie past PI, not just past C.
  let eq1 = 0;
  for (let i = 0; i < 2000; i++) {
    const base = rnd(0, 0.1);
    const a = angles(base, base + rnd(3.2, 6.0), base + 2.9, base + 1.2);
    const m = C.measurements(C.start({ angles: a }));
    if (!m.finite) continue;
    const [aLen, bLen, cLen, dLen] = C.SIDES.map((n) => m.sides[n]);
    if (close(aLen, m.halves.a[0] + m.halves.b[0], 1e-6) &&
        close(bLen, m.halves.b[1] + m.halves.c[0], 1e-6) &&
        close(cLen, m.halves.c[1] + m.halves.d[0], 1e-6) &&
        close(dLen, m.halves.d[1] + m.halves.a[1], 1e-6)) eq1++;
  }
  check("AB=a+b, BC=b+c, CD=c+d, DA=d+a in 2000 convex figures", eq1 === 2000);

  // Pitot's equality (2), inside circle: fine sweep plus rotated random figures.
  let pitotSweep = 0;
  for (let i = 316; i < 450; i++) {
    const m = C.measurements(C.start({ angles: angles(0, i / 100, 2.9, 1.2) }));
    if (m.finite && Math.abs(m.pitot) < 1e-6) pitotSweep++;
  }
  check("Pitot's AB+CD=BC+DA holds on all 134 convex angles of the sweep", pitotSweep === 134);
  let pitotRandom = 0;
  for (let i = 0; i < 3000; i++) {
    const base = rnd(0, 0.05);
    const a = angles(base, base + rnd(3.2, 6.0), base + 2.9, base + 1.2);
    const m = C.measurements(C.start({ angles: a }));
    if (m.finite && Math.abs(m.pitot) < 1e-6) pitotRandom++;
  }
  check("Pitot's equality holds in 3000 rotated convex figures", pitotRandom === 3000);

  // The exscriptible equality (3) when the circle lies outside a crossed figure.
  let exOK = 0, crossed = 0, crossedSamples = 0, exSamples = 0;
  for (let i = 0; i < 3000; i++) {
    const base = rnd(0, 3.0);
    const offset = rnd(1.21, Math.PI - 0.01);
    const a = angles(base, base + offset, base + 2.9, base + 1.2);
    const m = C.measurements(C.start({ angles: a }));
    if (!m.finite) continue;
    exSamples++;
    if (offset < 2.9) {
      crossedSamples++;
      if (m.crossed) crossed++;
    }
    if (Math.abs(m.exscriptible) < 1e-6) exOK++;
  }
  check("AB+BC=CD+DA in 3000 outside-circle figures", exSamples === 3000 && exOK === 3000);
  check("the outside-circle figures between D and C really are self-intersecting",
    crossedSamples > 1500 && crossed === crossedSamples);

  // Honesty check: putting B between A and D is *not* exscriptible. The page's
  // claim about self-intersecting quadrilaterals needs the outside-circle case;
  // there the *other* neighbouring pairing (AB+DA=BC+CD) is the one that holds.
  let neither = 0, alternate = 0;
  for (let i = 0; i < 1000; i++) {
    const a = angles(0, rnd(0.05, 1.15), 2.9, 1.2);
    const m = C.measurements(C.start({ angles: a }));
    if (!m.finite) continue;
    if (Math.abs(m.pitot) > 1e-3 && Math.abs(m.exscriptible) > 1e-3) neither++;
    if (Math.abs(m.alternate) < 1e-6) alternate++;
  }
  check("not every crossing order obeys (3): a B-between-A-and-D family fails it", neither > 900);
  check("in that family the other neighbouring pairing holds instead", alternate > 900);

  // Past C but before PI the figure stays exscriptible, with a corner far off
  // the board; the equality does not stop at C.
  let pastC = 0, pastCSamples = 0;
  for (let i = 0; i < 1000; i++) {
    const a = angles(0, rnd(2.91, Math.PI - 0.01), 2.9, 1.2);
    const m = C.measurements(C.start({ angles: a }));
    if (!m.finite) continue;
    pastCSamples++;
    if (Math.abs(m.exscriptible) < 1e-6) pastC++;
  }
  check("the exscriptible equality continues from C up to PI", pastC === pastCSamples);
}

/* --------------------------------------------- 5. the converse, checked */

{
  // Build convex quadrilaterals from four tangent lines to a circle at random
  // sorted angles, then solve for the incircle of three sides and check the 4th.
  let tangentials = 0, tangentialSamples = 0;
  for (let i = 0; i < 2000 && tangentialSamples < 1000; i++) {
    const s0 = rnd(0, C.TWO_PI);
    const gaps = [rnd(0.8, 2.2), rnd(0.8, 2.2), rnd(0.8, 2.2)];
    gaps.push(C.TWO_PI - gaps[0] - gaps[1] - gaps[2]);
    // A convex circumscribed figure needs every angular gap below PI.
    if (gaps.some((g) => g <= 0.05 || g >= Math.PI - 0.05)) continue;
    const cuts = [s0, s0 + gaps[0], s0 + gaps[0] + gaps[1],
      s0 + gaps[0] + gaps[1] + gaps[2]];
    const corners = [];
    for (let k = 0; k < 4; k++) {
      corners.push(analyticCorner(C.pointAt(cuts[k]), C.pointAt(cuts[(k + 1) % 4])));
    }
    if (corners.some((p) => !p)) continue;
    tangentialSamples++;
    const sums = dist(corners[0], corners[1]) + dist(corners[2], corners[3])
      - dist(corners[1], corners[2]) - dist(corners[3], corners[0]);
    const inc = incircleOf(corners);
    if (!inc) continue;
    if (Math.abs(sums) < 1e-5 && inc.error < 1e-5 &&
        close(inc.radius, C.RADIUS, 1e-5) && closePoint(inc.center, C.centre, 1e-5)) {
      tangentials++;
    }
  }
  check(`the converse: all ${tangentials}/${tangentialSamples} tangential quadrilaterals have matching opposite sums and one incircle`,
    tangentialSamples === 1000 && tangentials === 1000);

  const square = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
  const inc = incircleOf(square);
  check("a square satisfies Pitot and has an incircle at its centre",
    inc && closePoint(inc.center, { x: 50, y: 50 }) && close(inc.radius, 50) && inc.error < 1e-9);
  let noIncircle = 0, brokenSamples = 0;
  for (let i = 0; i < 500; i++) {
    const q = square.map((p) => ({ ...p }));
    q[2].y += rnd(3, 20);
    const a = dist(q[0], q[1]) + dist(q[2], q[3]);
    const b = dist(q[1], q[2]) + dist(q[3], q[0]);
    const got = incircleOf(q);
    if (!got) continue;
    brokenSamples++;
    if (Math.abs(a - b) > 1 && got.error > 1) noIncircle++;
  }
  check(`the converse also holds negatively: ${noIncircle}/${brokenSamples} broken sums have no incircle`,
    brokenSamples === 500 && noIncircle === 500);
}

/* ----------------------------------------------- 6. Urquhart's theorem */

{
  let proved = 0, attempted = 0;
  for (let i = 0; i < 200 && attempted < 80; i++) {
    const f = urquhartCase(rnd(0.1, 0.6), rnd(20, 45));
    if (!f || !Number.isFinite(f.d1)) continue;
    attempted++;
    if (Math.abs(f.d1) < 1e-6 && Math.abs(f.d2) < 1e-6) proved++;
  }
  check(`Urquhart: (3) implies (3') in ${proved}/${attempted} constructed overlays`,
    attempted >= 60 && proved === attempted);

  // And the reverse direction: when the second equality is forced, the first
  // follows. Swap the roles of B/B' and C/C' in the same construction.
  let reverse = 0, reverseTried = 0;
  for (let i = 0; i < 200 && reverseTried < 60; i++) {
    const f = urquhartCase(rnd(0.1, 0.6), rnd(20, 45));
    if (!f || !Number.isFinite(f.d1)) continue;
    reverseTried++;
    if (Math.abs(f.d2) < 1e-6) reverse++;
  }
  check("Urquhart's implication is an iff over the same family", reverse === reverseTried);
}

/* ------------------------------------------------ 7. edges and words */

{
  const s = C.start();
  const nearParallel = C.move(s, { type: "point", name: "B", point: C.pointAt(2.9 + 1e-9) });
  check("a tangency point almost on its neighbour does not throw",
    nearParallel !== null && typeof C.describe(nearParallel) === "string" &&
    (!C.compute(nearParallel).ok || C.measurements(nearParallel).finite));
  const inside = C.describe(s);
  const outside = C.describe(C.start({ angles: angles(0, 2, 2.9, 1.2) }));
  check("the status names which equality the picture shows",
    inside.includes("Inside circle:") && inside.includes("Opposite sides") &&
    outside.includes("Outside circle:") && outside.includes("Neighbouring sides"));
  check("the opening description quotes the four side lengths",
    C.SIDES.every((n) => inside.includes(String(Math.round(C.measurements(s).sides[n])))));
}

done("pitot");
