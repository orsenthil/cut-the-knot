#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-segments-in-arbelos/two-segments-in-arbelos-core.js.
 *
 *   node porting/check-two-segments-in-arbelos.mjs
 *
 * Section 1 walks the drawing's one handle and its two display options.
 * Section 2 sweeps C over 240 positions in each of five placements of A and
 * B (1,200 arbeloses), checking every claim in the problem and its solution:
 * the lengths CM, HM, GF and FH; both Pythagorean equations; the radius
 * r = a*b/(a+b) and centre height 2*sqrt(b*r); the similar-triangle ratio
 * (b+r)/(b-r) = (b+w)/b with w = DE; the second expression r = b*w/(2b+w);
 * the conclusion DE = AC; the tangencies at D and T; and the fact that the
 * left-hand twin has the same radius. It also scans for any larger circle
 * fitting in the right-hand lobe, which would contradict "largest".
 * Section 3 is a second, literal transcription of the applet's own method:
 * ApolloniusCircle.SetCircles/Compute with the same static fields and
 * thresholds, the million-radius stand-in circles for the line L in
 * ComputeSmallCircles, ComputeOneCircle's Signature/WasUsed choice, and
 * Compute's Extend/Intersect calls. It is compared with the core over all
 * 1,200 positions. The stand-in circle is centred one unit off C, so the
 * applet's circles sit up to about a unit from the exact ones; the exact
 * line L is what the core (and the page's geometry) uses.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("two-segments-in-arbelos/two-segments-in-arbelos-core.js", "TwoSegmentsInArbelosCore");
const P = (x, y) => ({ x: x, y: y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const max = (...xs) => Math.max(...xs);
function finitePoint(p) {
  return p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start({});
  equal("the board, baseline, ends and gap", [C.VIEW, C.BASE_Y, C.A, C.B, C.GAP],
    [{ width: 400, height: 300 }, 260, P(70, 260), P(330, 260), 10]);
  check("the fixed start fraction lies in the applet's random range",
    C.START_U >= 0.2 && C.START_U < 0.7 && near(C.START_X, 213) && C.START_X === C.A.x * C.START_U + C.B.x * (1 - C.START_U));
  check("C starts on the baseline at the fixed start position",
    near(s.C.x, 213) && s.C.y === C.BASE_Y);
  check("the two display options start turned on",
    s.names === true && s.hint === true);
  check("a new drawing is not finished", C.result(s) === null);
  equal("the only draggable handle is C", C.legalMoves(s), ["C"]);

  const moved = C.move(s, P(100, 90));
  check("dragging C moves it onto the baseline and marks the drawing explored",
    moved.C.x === 100 && moved.C.y === C.BASE_Y && !s.explored && moved.explored);
  check("an explored drawing is done, with no win or loss", C.result(moved) === "done");
  check("dragging C left of A is stopped by the gap",
    C.move(s, P(-500, 0)).C.x === C.A.x + C.GAP);
  check("dragging C right of B is stopped by the gap",
    C.move(s, P(9999, 0)).C.x === C.B.x - C.GAP);
  check("an unknown handle changes nothing", C.move(s, "Z") === s);
  check("a non-finite drag changes nothing", C.move(s, P(NaN, 1)) === s);
  check("a drag that stays put changes nothing", C.move(s, P(213, C.BASE_Y)) === s || near(C.move(s, P(s.C.x, s.C.y)).C.x, s.C.x) && C.move(s, P(s.C.x, s.C.y)) === s);
  check("project keeps the dragged point's x and puts it on the baseline",
    C.project(P(150, 12)).x === 150 && C.project(P(150, 12)).y === C.BASE_Y);

  const toggled = C.setOption(s, "names", false);
  check("toggling names leaves the old state alone", !toggled.names && s.names);
  check("toggling the hint leaves the old state alone",
    !C.setOption(s, "hint", false).hint && s.hint);
  check("an unknown option changes nothing", C.setOption(s, "guides", true) === s);
  check("Reset restores C and the options, and makes the drawing unfinished",
    near(C.reset(toggled).C.x, 213) && !C.reset(toggled).names && C.result(C.reset(toggled)) === null);

  check("the construction refuses C at an endpoint",
    C.construct(P(0, 10), P(100, 10), P(0, 10)) === null &&
    C.construct(P(0, 10), P(100, 10), P(100, 10)) === null);
  check("the construction refuses C off the line or outside the segment",
    C.construct(P(0, 10), P(100, 10), P(50, 11)) === null &&
    C.construct(P(0, 10), P(100, 10), P(-5, 10)) === null &&
    C.construct(P(0, 10), P(100, 10), P(105, 10)) === null);
}

/* ------------------------ the applet's method, transcribed from the bytecode */

/*
 * ApolloniusCircle's static state, exactly as SetCircles fills it. Circles
 * here are {x, y, r} with the centre in x/y, as in DoubCircle (a point with
 * a radius). Compute's first root uses (+disc), its second (-disc); the
 * radius stored is |t| while the centre uses the signed t.
 */
const applet = {
  Ci: [], A1: 0, A2: 0, B1: 0, B2: 0, D1: 0, D2: 0, K: 0, G: 0, I: 0, o: 0,
};
const appletInfo = (c) => c.x * c.x + c.y * c.y - c.r * c.r;

function appletSetCircles(c0, c1, c2) {
  applet.Ci[0] = c0; applet.Ci[1] = c1; applet.Ci[2] = c2;
  applet.A1 = 2.0 * (c1.x - c0.x);
  applet.A2 = 2.0 * (c2.x - c0.x);
  applet.B1 = 2.0 * (c1.y - c0.y);
  applet.B2 = 2.0 * (c2.y - c0.y);
  applet.o = appletInfo(c0);
  applet.D1 = applet.o - appletInfo(c1);
  applet.D2 = applet.o - appletInfo(c2);
  applet.K = applet.A1 * applet.B2 - applet.A2 * applet.B1;
  applet.G = (applet.B1 * applet.D2 - applet.B2 * applet.D1) / applet.K;
  applet.I = -(applet.A1 * applet.D2 - applet.A2 * applet.D1) / applet.K;
}

/* TreatZeroDeterminant returns null in both of its branches. */
function appletTreatZeroDeterminant() {
  if (applet.A1 * applet.A1 + applet.B1 * applet.B1 < 0.1) return null;
  return null;
}

function appletCompute(s0, s1, s2) {
  if (Math.abs(applet.K) < 0.01) return appletTreatZeroDeterminant(s0, s1, s2);
  const c0 = applet.Ci[0];
  const L3 = 2.0 * (s0 * c0.r - s1 * applet.Ci[1].r);
  const L5 = 2.0 * (s0 * c0.r - s2 * applet.Ci[2].r);
  const v = (applet.B1 * L5 - applet.B2 * L3) / applet.K;
  const w = -(applet.A1 * L5 - applet.A2 * L3) / applet.K;
  const L = v * v + w * w - 1.0;
  if (Math.abs(L) < 0.001) return null;
  const coef = 2.0 * (v * applet.G + w * applet.I - v * c0.x - w * c0.y + s0 * c0.r);
  const q = applet.G * applet.G + applet.I * applet.I -
    2.0 * applet.G * c0.x - 2.0 * applet.I * c0.y + applet.o;
  let disc = coef * coef - 4.0 * L * q;
  if (disc < 0.0) return null;
  disc = Math.sqrt(disc);
  const circle = (t) => ({ x: v * t + applet.G, y: w * t + applet.I, r: Math.abs(t) });
  return [circle((-coef + disc) / 2.0 / L), circle((-coef - disc) / 2.0 / L)];
}

/* GeoSDoub.Intersect(DoubPoint x4): Cramer's rule, NaN if |denominator| < 1. */
function appletIntersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
}

/** Extend(p, q, d): the point at distance d from p on the ray p -> q. */
function appletExtend(p, q, d) {
  const t = d / dist(p, q);
  return P(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
}

/* Signature(i,j,k): how many of the three signs are negative. */
function appletSignature(i, j, k) {
  let n = 0;
  if (i < 0) n++; if (j < 0) n++; if (k < 0) n++;
  return n;
}

/*
 * ComputeSmallCircles + ComputeOneCircle + Compute, literally: the line L
 * is stood in for by a circle of radius a million centred one unit above
 * or below C (in screen coordinates, at C.y - 1) and a million units to
 * the left (for the left twin) or right (for the right twin). The left
 * twin is computed first into a fresh UsedCircles list, the list is then
 * cleared, and the right twin is computed with signs (1, -1, 1). Each
 * ComputeOneCircle takes the first Apollonius root unless that centre is
 * within 1 unit of a used centre, in which case it takes the second.
 */
function appletConstruction(a, b, c) {
  const K = mid(a, c), G = mid(b, c), H = mid(a, b);
  const big = { x: H.x, y: H.y, r: dist(H, a) };
  const leftCircle = { x: K.x, y: K.y, r: dist(K, c) };
  const rightCircle = { x: G.x, y: G.y, r: dist(G, c) };
  let used = [];

  const computeOne = (s0, s1, s2) => {
    const roots = appletCompute(s0, s1, s2);
    if (!roots) return null;
    void appletSignature(s0, s1, s2);
    const wasUsed = used.some((u) => dist(roots[0], u) < 1);
    const chosen = wasUsed ? roots[1] : roots[0];
    if (chosen) used.push(chosen);
    return chosen;
  };

  const hugeLeft = { x: c.x - 1000000.0, y: c.y - 1, r: 1000000.0 };
  appletSetCircles(hugeLeft, leftCircle, big);
  const leftArchi = computeOne(1, -1, 1);

  const hugeRight = { x: c.x + 1000000.0, y: c.y - 1, r: 1000000.0 };
  used = [];
  appletSetCircles(hugeRight, rightCircle, big);
  const rightArchi = computeOne(1, -1, 1);

  if (!leftArchi || !rightArchi) return null;
  const F = rightArchi;
  const D = appletExtend(G, F, rightCircle.r);
  const L = P(c.x, 0);
  const E = appletIntersect(F, G, c, L);
  const T = appletExtend(H, F, big.r);
  const M = P(F.x, a.y);
  return { leftArchi, rightArchi, F, D, E, T, M, G, H, K };
}

/* --------------------------------- 2. the page's claims, over 1,200 cases */

const cases = [];
for (const [ax, bx, ay] of [[70, 330, 260], [60, 340, 220], [0, 400, 220], [-100, 250, 180], [20, 380, 300]]) {
  for (let i = 0; i < 240; i++) {
    const f = 0.02 + i * 0.96 / 239;
    cases.push({ A: P(ax, ay), B: P(bx, ay), C: P(ax + (bx - ax) * f, ay) });
  }
}

let live = 0, finite = 0, sums = 0, lengths = 0, pythagoras = 0, radius = 0;
let tangencies = 0, onLine = 0, similar = 0, secondRadius = 0, conclusion = 0;
let leftTwin = 0, comparison = 0, agree = 0;
let claimErr = 0, appletErr = 0;
for (const pos of cases) {
  const g = C.construct(pos.A, pos.B, pos.C);
  if (!g) continue;
  live++;
  const e = (x, y) => { claimErr = max(claimErr, Math.abs(x - y)); return near(x, y); };

  const pts = [g.K, g.G, g.H, g.F, g.FLeft, g.M, g.D, g.E, g.T];
  const nums = [g.a, g.b, g.R, g.r, g.w, g.y, g.F.x, g.F.y, g.E.x, g.E.y];
  if (nums.every(Number.isFinite) && pts.every(finitePoint)) finite++;

  if (e(g.a + g.b, g.R)) sums++;

  const CM = dist(pos.C, g.M), HM = dist(g.H, g.M), GM = dist(g.G, g.M);
  const GF = dist(g.G, g.F), FH = dist(g.H, g.F), EG = dist(g.E, g.G), CG = dist(pos.C, g.G);
  if (e(CM, g.r) && e(HM, Math.abs(g.b - g.a - g.r)) && e(GF, g.b + g.r) &&
      e(FH, g.a + g.b - g.r) && e(GM, g.b - g.r) && g.r < g.b && g.r < g.a) lengths++;

  const y = dist(g.F, g.M);
  if (e((g.b + g.r) ** 2, y * y + (g.b - g.r) ** 2) &&
      e((g.a + g.b - g.r) ** 2, y * y + (g.b - g.a - g.r) ** 2)) pythagoras++;

  const formula = g.a * g.b / (g.a + g.b);
  if (e(g.r, formula) && e(y, 2 * Math.sqrt(g.b * g.r))) radius++;

  if (e(dist(g.G, g.D), g.b) && e(dist(g.F, g.D), g.r) &&
      e(dist(g.H, g.T), g.R) && e(dist(g.F, g.T), g.r)) tangencies++;

  // E is on L, and D, F sit on the segment from G to E, in that order.
  const collinear = Math.abs(cross(g.G, g.F, g.E)) < 1e-7 * max(1, EG) &&
    Math.abs(cross(g.G, g.D, g.E)) < 1e-7 * max(1, EG);
  if (e(g.E.x, pos.C.x) && collinear && e(EG, g.b + g.w) &&
      e(dist(g.F, g.E), g.w - g.r)) onLine++;

  if (e(GF / GM, EG / CG) && e(EG / CG, (g.b + g.w) / g.b) &&
      e(GF / GM, (g.b + g.r) / (g.b - g.r))) similar++;

  if (e(g.r, g.b * g.w / (2 * g.b + g.w))) secondRadius++;
  if (e(g.w, 2 * g.a) && e(g.w, dist(pos.A, pos.C))) conclusion++;

  // The left twin: same radius, tangent to L, the AC circle and the big one.
  const yLeft = dist(g.FLeft, P(g.FLeft.x, pos.A.y));
  if (e(Math.abs(g.FLeft.x - pos.C.x), g.r) &&
      e(dist(g.FLeft, g.K), g.a + g.r) && e(dist(g.FLeft, g.H), g.R - g.r) &&
      e(yLeft, 2 * Math.sqrt(g.a * g.r))) leftTwin++;

  /* The applet's own circles, through its million-radius stand-in for L. */
  const x = appletConstruction(pos.A, pos.B, pos.C);
  if (x) {
    const err = max(
      dist(x.F, g.F), Math.abs(x.rightArchi.r - g.r),
      dist(x.leftArchi, g.FLeft), Math.abs(x.leftArchi.r - g.r),
      dist(x.D, g.D), dist(x.E, g.E), dist(x.T, g.T), dist(x.M, g.M),
      dist(x.G, g.G), dist(x.H, g.H), dist(x.K, g.K),
    );
    appletErr = max(appletErr, err);
    if (err < 1.0) agree++;
    comparison++;
  }
}

{
  check(`all ${cases.length} constructions exist`, live === cases.length, `${live}/${cases.length}`);
  check("every point and length is finite", finite === live, `${finite}/${live}`);
  check("a + b is the big radius R", sums === live, `${sums}/${live}`);
  check("CM = r, HM = |b - a - r|, GF = b + r, FH = a + b - r, GM = b - r (and r < a, r < b)",
    lengths === live, `${lengths}/${live}`);
  check("both Pythagorean equations hold", pythagoras === live, `${pythagoras}/${live}`);
  check("r = a*b/(a+b) and the centre is 2*sqrt(b*r) above AB",
    radius === live, `${radius}/${live}`);
  check("D touches both S and the BC semicircle; T touches both S and the big semicircle",
    tangencies === live, `${tangencies}/${live}`);
  check("E is on L, on the line through G, D and F, with GE = b + w",
    onLine === live, `${onLine}/${live}`);
  check("GF/GM = EG/CG = (b+r)/(b-r) = (b+w)/b",
    similar === live, `${similar}/${live}`);
  check("r = b*w/(2*b+w), the second expression for the radius",
    secondRadius === live, `${secondRadius}/${live}`);
  check("DE = 2*a = AC, at every position", conclusion === live, `${conclusion}/${live}`);
  check("the left twin has the same radius, tangent to L, AC and the big circle",
    leftTwin === live, `${leftTwin}/${live}`);
  check(`all page claims hold to ${claimErr.toExponential(1)}`, claimErr < 1e-6);
  check(`the applet's method agrees with the core on all ${comparison} cases to under a unit`,
    agree === comparison && comparison === live, `${agree}/${comparison}`);
  check(`the applet's million-radius stand-in moves points by at most ${appletErr.toFixed(3)} units`,
    appletErr < 1.0, appletErr.toFixed(3));
}

/*
 * "Largest": scan candidate circles in the right-hand lobe for a few
 * arbeloses. Use local coordinates with C at the origin and AB as the
 * x-axis, heights positive upwards. A circle of radius rho fits in the
 * lobe only if its centre is at least rho to the right of L, at least rho
 * above AB, at least b + rho from G (outside the BC disk) and at most
 * R - rho from H (inside the big disk). No scanned circle with
 * rho > r may satisfy all four, while S itself does, touching all three.
 */
{
  let scanned = 0, largerFit = 0, twinFits = 0;
  for (const f of [0.15, 0.35, 0.5, 0.65, 0.85]) {
    const pos = { A: P(70, 260), B: P(330, 260), C: P(70 + 260 * f, 260) };
    const g = C.construct(pos.A, pos.B, pos.C);
    const gx = g.b, hx = g.b - g.a; // G and H relative to C
    // S itself, in local coordinates:
    const fits = (u, v, rho) =>
      u >= rho - 1e-9 && v >= rho - 1e-9 &&
      Math.hypot(u - gx, v) >= g.b + rho - 1e-9 &&
      Math.hypot(u - hx, v) <= g.R - rho + 1e-9;
    if (fits(g.r, g.y, g.r)) twinFits++;
    for (let rho = g.r + 0.5; rho <= g.R * 0.9; rho += 0.5) {
      for (let u = 0; u <= g.R; u += 2) {
        for (let v = 0; v <= g.R; v += 2) {
          scanned++;
          if (fits(u, v, rho)) largerFit++;
        }
      }
    }
  }
  check("the twin circle itself fits, touching L, AB and the BC arc", twinFits === 5, `${twinFits}/5`);
  check("no larger scanned circle fits in the right-hand lobe",
    largerFit === 0, `${largerFit} of ${scanned} scanned circles`);
}

/* ------------------------------------- 3. status text and a changed drawing */

{
  const s = C.start({});
  check("the status reports AC and DE with the same length",
    /AC is 143 units/.test(C.describe(s)) && /DE is 143 units/.test(C.describe(s)),
    C.describe(s));
  const moved = C.move(s, P(150, 220));
  const g0 = C.geometry(s), g1 = C.geometry(moved);
  check("moving C changes the twin", dist(g0.F, g1.F) > 1 && g0.w !== g1.w);
  check("the moved drawing still satisfies DE = AC",
    near(g1.w, 2 * g1.a) && near(dist(g1.D, g1.E), dist(g1.A, g1.C)));
  check("the status changes with the drawing", C.describe(moved) !== C.describe(s));
}

done("two-segments-in-arbelos");
