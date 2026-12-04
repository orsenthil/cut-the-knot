#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-triangles-same-base/right-triangles-same-base-core.js.
 *
 *   node porting/check-right-triangles-same-base.mjs
 *
 *  1. The core against a second transcription of the applet's bytecode (its
 *     init, its circle glider, Compute with GeoSDoub's mirror-by-rotation,
 *     Intersect, NearestPoint, UpOnCircle and DrawLine) for every placing of
 *     the four handles on a 7.5 degree grid.
 *  2. Every claim of the cut-the-knot page, with its own line geometry
 *     (homogeneous coordinates), over whole degree grids.
 *  3. The applet's half-pixel rule, the degenerate pictures, and the port's
 *     controls.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const Core = loadCore("right-triangles-same-base/right-triangles-same-base-core.js", "RightTrianglesSameBaseCore");
const NAMES = ["C", "D", "U", "V"];

/* ------------------------------------------- 1. the applet, transcribed again */

const W = 500, H = 400 - 10 - 22; // <applet 500x400>, imprint 10 high, checkbox panel 22
const acx = Math.trunc(W / 2), acy = Math.trunc((H * 3) / 4), ar = Math.trunc(Math.min(W, H) / 3);
const P = (x, y) => ({ x, y });
const aA = P(acx - ar, acy), aB = P(acx + ar, acy), centre = P(acx, acy);

const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const Dist = (p, q) => Math.sqrt(sq(p, q));
const ComputeAngle = (v, p, q) => Math.acos((sq(v, p) + sq(v, q) - sq(p, q)) / 2 / Dist(v, p) / Dist(v, q));
const FindOrientation = (a, b, c) =>
  (c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y) > 0 ? 1 : -1);
function Rotate(o, p, angle, dir) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return P(o.x + co * (p.x - o.x) - dir * si * (p.y - o.y), o.y + dir * si * (p.x - o.x) + co * (p.y - o.y));
}
const ReflectPointInLine = (p, a, b) => Rotate(b, p, 2 * ComputeAngle(b, p, a), FindOrientation(b, p, a));
function Intersect(a, b, c, d) {
  const l4 = a.y - b.y, l6 = b.x - a.x, l8 = a.x * b.y - a.y * b.x;
  const l10 = c.y - d.y, l12 = d.x - c.x, l14 = c.x * d.y - c.y * d.x;
  const l16 = l6 * l14 - l12 * l8, l18 = l8 * l10 - l14 * l4, l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1) return P(NaN, NaN);
  return P(l16 / l20, l18 / l20);
}
function NearestPoint(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (sq(a, p) < 0.1) return p;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return P(a.x + dx * t, a.y + dy * t);
}
function UpOnCircle(p) {
  const d = Dist(p, centre);
  return P(p.x, p.y - Math.sqrt(ar * ar - d * d));
}
/* RestrictToCircle, glider type 3: back to the circle along the radius. */
function Glide(p) {
  const d = Dist(p, centre);
  return P((p.x - centre.x) * ar / d + centre.x, (p.y - centre.y) * ar / d + centre.y);
}
/* Compute(), keeping its early returns. */
function Compute(m) {
  const o = {};
  for (const n of NAMES) {
    const refl = ReflectPointInLine(m[n], aA, aB);
    if (refl.y > m[n].y) { o[n] = m[n]; o["swap" + n] = false; } else { o[n] = refl; o["swap" + n] = true; }
  }
  let e = Intersect(aA, o.D, aB, o.C);
  if (Number.isNaN(e.y) || Number.isNaN(e.y)) return o;
  o.Ecd = e; o.Fcd = NearestPoint(e, aA, aB); o.Gcd = UpOnCircle(o.Fcd);
  e = Intersect(aA, o.V, aB, o.U);
  if (Number.isNaN(e.y)) return o;
  o.Euv = e; o.Fuv = NearestPoint(e, aA, aB); o.Guv = UpOnCircle(o.Fuv);
  o.fit = Dist(o.Fcd, o.Fuv) < 0.5;
  if (o.fit) o.X = Intersect(o.C, o.V, o.D, o.U);
  return o;
}
const IsInside = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;
function DrawLine(a, b, c) {
  if (IsInside(b, a, c)) return [a, c];
  if (IsInside(c, a, b)) return [a, b];
  return [b, c];
}

const fin = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (p, q, tol) => fin(p) && fin(q) && Math.hypot(p.x - q.x, p.y - q.y) <= tol;

equal("the board is the applet's canvas, circle and base",
  [Core.WIDTH, Core.HEIGHT, Core.CX, Core.CY, Core.RADIUS, Core.A, Core.B],
  [W, H, acx, acy, ar, aA, aB]);

{
  const STEPS = 48; // every 7.5 degrees of the whole circle, A and B included
  const at = [];
  for (let i = 0; i < STEPS; i++) at.push(Core.pointAt((i * 2 * Math.PI) / STEPS));
  let total = 0, compared = 0, bad = 0, badX = 0, mirroredB = 0, offEnd = 0, first = "";
  // F can round to just outside AB; UpOnCircle then takes the root of a negative.
  const sameG = (got, want, F) => {
    if (!Number.isNaN(want.y)) return near(got, want, 1e-2);
    offEnd++;
    return Math.abs(Math.abs(F.x - acx) - ar) < 1e-6 && near(got, F, 1e-2);
  };
  for (let c = 0; c < STEPS; c++) for (let d = 0; d < STEPS; d++)
    for (let u = 0; u < STEPS; u++) for (let v = 0; v < STEPS; v++) {
      total++;
      // A handle exactly on B: the applet's mirror divides by zero there.
      if (c === 0 || d === 0 || u === 0 || v === 0) { mirroredB++; continue; }
      const m = { C: at[c], D: at[d], U: at[u], V: at[v] };
      const want = Compute(m);
      const got = Core.compute({ Cm: m.C, Dm: m.D, Um: m.U, Vm: m.V });
      let ok = NAMES.every((n) => near(got[n], want[n], 1e-4));
      // On the base the two images are one point, so the flag is only a drawing matter.
      ok = ok && NAMES.every((n) => Math.abs(m[n].y - acy) < 1e-6 || got["swap" + n] === want["swap" + n]);
      if (want.Ecd) {
        ok = ok && near(got.Ecd, want.Ecd, 1e-3) && near(got.Fcd, want.Fcd, 1e-3) && sameG(got.Gcd, want.Gcd, got.Fcd);
        if (want.Euv) {
          compared++;
          ok = ok && near(got.Euv, want.Euv, 1e-3) && near(got.Fuv, want.Fuv, 1e-3) &&
            sameG(got.Guv, want.Guv, got.Fuv) && got.fit === want.fit;
          if (!!(want.X && fin(want.X)) !== !!got.X || (got.X && !near(got.X, want.X, 1e-2))) badX++;
        } else ok = ok && got.Euv === null;
      } else ok = ok && got.Ecd === null && got.X === null; // the applet stops here
      if (!ok) { bad++; if (!first) first = [c, d, u, v].join(","); }
    }
  check(`${total - mirroredB} handle placings: the core agrees with Compute()`, bad === 0, `${bad}, first ${first}`);
  check(`${compared} full pictures: Fit and X agree with the applet`, badX === 0 && compared > 4000000, `${badX}`);
  check("the applet's G is not a number only where F has rounded past A or B", offEnd > 0 && offEnd < total / 10, `${offEnd}`);
  const glitch = ReflectPointInLine(aB, aA, aB);
  check("the one place left out: the applet's mirror of B itself is not a number, the core's is B",
    Number.isNaN(glitch.x) && near(Core.reflect(Core.B), Core.B, 0));
}

{
  const random = rng(11);
  let bad = 0, spanBad = 0;
  for (let i = 0; i < 50000; i++) {
    const p = P(random() * 700 - 100, random() * 600 - 100);
    const s = Core.start({ rng: random });
    const next = Core.move(s, { type: "point", name: "U", point: p });
    if (!near(next.Um, Glide(p), 1e-9) || next.Cm !== s.Cm) bad++;
    const t = [random() * 400 - 200, random() * 400 - 200, random() * 400 - 200]
      .map((k) => P(100 + k, 50 + 0.4 * k));
    const [g1, g2] = Core.span(...t), [w1, w2] = DrawLine(...t);
    if (g1 !== w1 || g2 !== w2) spanBad++;
  }
  check("50000 drags: a handle glides on the whole circle as the applet's does", bad === 0, `${bad}`);
  check("50000 triples: the drawn stretch of a line is DrawLine's", spanBad === 0, `${spanBad}`);
  check("a drag to the centre has no direction and is refused",
    Core.move(Core.start(), { type: "point", name: "C", point: centre }) === null);
}

{
  // init(): the four random angles, in its order D, C, V, U.
  let bad = 0, fits = 0, wrongOrder = 0;
  const random = rng(5);
  for (let i = 0; i < 20000; i++) {
    const r = [random(), random(), random(), random()];
    let k = 0;
    const s = Core.start({ rng: () => r[k++] });
    const angles = [
      0.7853981633974483 * (1 + r[0] / 2), 2.356194490192345 + (r[1] * Math.PI) / 8,
      0.7853981633974483 * (1 - r[2] / 2), 2.356194490192345 - (r[3] * Math.PI) / 8];
    const want = angles.map((a) => P(acx + ar * Math.cos(a), acy - ar * Math.sin(a)));
    if (!["Dm", "Cm", "Vm", "Um"].every((n, j) => near(s[n], want[j], 1e-9))) bad++;
    const g = Core.compute(s);
    if (g.fit) fits++;
    if (!(g.Fcd.x < g.Fuv.x)) wrongOrder++;
  }
  check("20000 openings follow init()'s random angles", bad === 0, `${bad}`);
  check("the applet never opens with the feet together: F starts left of F'", fits === 0 && wrongOrder === 0,
    `${fits} ${wrongOrder}`);
  const zero = Core.compute(Core.start({ rng: () => 0 }));
  check("except if all four draws were exactly zero: then the pairs are one and there is no X",
    zero.fit && zero.X === null);
}

/* ------------------------------------------------- 2. the page's claims */

/* Independent geometry on the unit circle, y upwards, homogeneous lines. */
const rad = (deg) => (deg * Math.PI) / 180;
const U3 = (deg) => [Math.cos(rad(deg)), Math.sin(rad(deg)), 1];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.hypot(...a); return n < 1e-9 ? null : a.map((x) => x / n); };
const join = (a, b) => unit(cross(a, b));
const meet = (l, m) => (l && m ? unit(cross(l, m)) : null);
const xy = (h) => P(h[0] / h[2], h[1] / h[2]);
const uA = [-1, 0, 1], uB = [1, 0, 1];
/* The foot of E = AD ∩ BC, and the degree v whose pair with u has that foot. */
const footOf = (c, d) => xy(meet(join(uA, U3(d)), join(uB, U3(c)))).x;
function partner(u, f) { // bisect on the foot itself, no half-angle formula
  let lo = 1e-7, hi = 180 - 1e-7;
  for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (footOf(u, mid) > f) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

{
  // "C and D a pair of reflection about F": the mirror property.
  let angleBad = 0, imageBad = 0, thalesBad = 0, insideBad = 0, n = 0;
  for (let c = 1; c < 180; c++) for (let d = 1; d < 180; d++) {
    n++;
    const C = xy(U3(c)), D = xy(U3(d)), E = xy(meet(join(uA, U3(d)), join(uB, U3(c))));
    const f = E.x;
    const atF = (p, end) => Math.atan2(Math.abs(p.y), (p.x - f) * Math.sign(end - f));
    if (Math.abs(atF(C, -1) - atF(D, 1)) > 1e-7 && Math.abs(atF(C, 1) - atF(D, -1)) > 1e-7) angleBad++;
    if (Math.abs((C.x - f) * -D.y - C.y * (D.x - f)) > 1e-9) imageBad++;
    for (const p of [C, D]) if (Math.abs((p.x + 1) * (p.x - 1) + p.y * p.y) > 1e-12) thalesBad++;
    if (c !== d && (Math.hypot(E.x, E.y) < 1) !== (c > d)) insideBad++;
    if (!(f > -1 && f < 1)) insideBad++;
  }
  check(`${n} pairs: FC and FD make equal angles with AB (Greg's observation)`, angleBad === 0, `${angleBad}`);
  check(`${n} pairs: the mirror image of D in AB lies on line CF`, imageBad === 0, `${imageBad}`);
  check("Thales: AB is seen at a right angle from C and from D (the right triangles)", thalesBad === 0);
  check("F is always between A and B; E is inside the circle exactly when C is left of D", insideBad === 0, `${insideBad}`);
}

{
  // The statement, over every whole-degree C, D, U in steps of 3, V solved for.
  let n = 0, off = 0, offSwap = 0, coreBad = 0, none = 0, noneWrong = 0, tri = 0, triBad = 0, outside = 0;
  let worst = 0;
  for (let c = 3; c < 180; c += 3) for (let d = 3; d < 180; d += 3) {
    const f = footOf(c, d);
    for (let u = 3; u < 180; u += 3) {
      const v = partner(u, f);
      const same = (u === c && Math.abs(v - d) < 1e-5) || (u === d && Math.abs(v - c) < 1e-5);
      const DU = join(U3(d), U3(u)), CV = join(U3(c), U3(v));
      const X = DU && CV ? meet(DU, CV) : null;
      if (same) {
        none++;
        // {U, V} = {C, D}: one of DU, CV is not a line, or both are the same one.
        if (X && Math.hypot(...cross(DU, CV)) > 1e-5) noneWrong++;
        continue;
      }
      n++;
      if (!X) { noneWrong++; continue; }
      // On the line x = f, written homogeneously so a far-away X is no trouble.
      const miss = Math.abs(dot3([1, 0, -f], X));
      worst = Math.max(worst, miss);
      if (miss > 1e-6) off++;
      const DV = join(U3(d), U3(v)), CU = join(U3(c), U3(u));
      const Y = DV && CU ? meet(DV, CU) : null;
      if (Y && Math.abs(dot3([1, 0, -f], Y)) > 1e-6) offSwap++;
      // The core, with the same four points in its pixels.
      const R = Core.RADIUS;
      const state = { Cm: Core.pointAt(rad(c)), Dm: Core.pointAt(rad(d)), Um: Core.pointAt(rad(u)), Vm: Core.pointAt(rad(v)) };
      const g = Core.compute(state);
      if (g.Fcd && g.Fuv) {
        if (!g.fit) coreBad++;
        if (g.X) {
          const p = xy(X);
          if (!near(g.X, P(Core.CX + R * p.x, Core.CY - R * p.y), 0.05 + Math.hypot(p.x, p.y) * 1e-3)) coreBad++;
          if (Math.hypot(p.x, p.y) > 1.0001) outside++;
        }
      }
      // Reformulation: S = AC ∩ BD and T = AU ∩ BV, altitudes SF and TF.
      if (c !== d && u !== v) {
        const S = meet(join(uA, U3(c)), join(uB, U3(d))), T = meet(join(uA, U3(u)), join(uB, U3(v)));
        if (S && T) {
          tri++;
          if (Math.abs(dot3([1, 0, -f], S)) > 1e-6 || Math.abs(dot3([1, 0, -f], T)) > 1e-6) triBad++;
        }
      }
    }
  }
  check(`${n} matched pictures with two different pairs: DU and CV meet on the perpendicular at F`,
    off === 0, `${off}, worst ${worst}`);
  check("... and so do DV and CU: a pair has no first and second member", offSwap === 0, `${offSwap}`);
  check(`${none} pictures where {U,V} is {C,D}: DU and CV give no single point, every other has one`,
    none > 0 && noneWrong === 0, `${noneWrong}`);
  check("the core finds the same F and the same X", coreBad === 0, `${coreBad}`);
  check(`X is on the line through F but ${outside} times outside the circle: "lines", not chords`, outside > 0);
  check(`${tri} pairs of triangles ABS, ABT with one foot F: S and T are on the same altitude line`, triBad === 0, `${triBad}`);
}

{
  // Pascal on ADUBCV, whatever the four points are: E, DU∩CV, E' in one line.
  let n = 0, bad = 0;
  for (let c = 5; c < 180; c += 5) for (let d = 5; d < 180; d += 5)
    for (let u = 5; u < 180; u += 5) for (let v = 5; v < 180; v += 5) {
      const E = meet(join(uA, U3(d)), join(uB, U3(c)));
      const M = meet(join(U3(d), U3(u)), join(U3(c), U3(v)));
      const G = meet(join(U3(u), uB), join(U3(v), uA));
      if (!E || !M || !G) continue;
      n++;
      if (Math.abs(dot3(E, cross(M, G))) > 1e-7) bad++;
    }
  check(`${n} hexagons ADUBCV: the three crossings are collinear, matched or not`, bad === 0, `${bad}`);
}

/* ------------------------------------ 3. the half-pixel rule and the controls */

const at = (c, d, u, v) => ({
  Cm: Core.pointAt(rad(c)), Dm: Core.pointAt(rad(d)), Um: Core.pointAt(rad(u)), Vm: Core.pointAt(rad(v)),
});

{
  let bad = 0, shown = 0, hidden = 0;
  const base = Core.matchFeet(Object.assign(Core.start({ rng: () => 0.5 }), at(145, 55, 120, 30)));
  const a0 = Core.upperAngle(base.Vm);
  for (let k = -200; k <= 200; k++) {
    const g = Core.compute(Object.assign({}, base, { Vm: Core.pointAt(a0 + k * 0.0001) }));
    const gap = Math.abs(g.Fcd.x - g.Fuv.x);
    if (g.fit !== gap < 0.5 || !!g.X !== g.fit) bad++;
    if (g.fit) shown++; else hidden++;
  }
  check("X appears exactly when F and F' are less than half a pixel apart", bad === 0 && shown > 0 && hidden > 0);
  // Quirk: within the tolerance X need not be near the perpendicular.
  const slack = Core.compute(at(140, 50, 140.3, 49.5));
  check("with E and E' close together, Fit can show an X far from the perpendicular",
    slack.fit && slack.X !== null && Math.abs(slack.X.x - slack.Fcd.x) > 10,
    slack.X ? `${slack.X.x - slack.Fcd.x}` : "no X");
}

{
  let tried = 0, made = 0, bad = 0, refusedGood = 0;
  for (let c = 4; c < 360; c += 8) for (let d = 4; d < 360; d += 8) for (let u = 4; u < 360; u += 8) {
    const s = Object.assign(Core.start({ rng: () => 0.5 }), at(c, d, u, c % 16 === 4 ? 77 : 283));
    if (!Core.compute(s).Fcd) continue;
    tried++;
    const next = Core.matchFeet(s);
    if (!next) {
      // Only allowed when the matched pair itself has no crossing.
      const f = (Core.compute(s).Fcd.x - Core.CX) / Core.RADIUS;
      const up = (x) => Math.min(x, 360 - x);
      const v = partner(up(u), f);
      if (Core.compute(at(c, d, u, v)).Euv) refusedGood++;
      continue;
    }
    made++;
    const g = Core.compute(next);
    if (!g.fit || Math.abs(g.Fcd.x - g.Fuv.x) > 1e-6 || (next.Vm.y > Core.CY) !== (s.Vm.y > Core.CY) ||
        next.Cm !== s.Cm || next.Um !== s.Um) bad++;
  }
  check(`"Bring F' to F" lands exactly in ${made} of ${tried} positions and moves only V`,
    bad === 0 && made > 0.9 * tried, `${bad} ${tried - made}`);
  check(`it refuses the other ${tried - made} only because the matched V would leave no crossing E'`, refusedGood === 0, `${refusedGood}`);
  const atB = Object.assign(Core.start({ rng: () => 0.5 }), at(140, 50, 0, 30));
  check("with U at B no V works, and the move is refused", Core.matchFeet(atB) === null);
}

{
  const s = Core.start({ rng: rng(3) });
  check("a fresh picture shows names and is not finished",
    s.showNames === true && s.moves === 0 && Core.result(s) === null);
  const hidden = Core.move(s, { type: "names", value: false });
  check("the names checkbox goes both ways",
    hidden.showNames === false && Core.move(hidden, { type: "names", value: true }).showNames === true);
  const below = Core.move(s, { type: "point", name: "C", point: Core.reflect(s.Cm) });
  const g = Core.compute(below), g0 = Core.compute(s);
  check("a handle below AB stands for its mirror image: same C, same E",
    below.Cm.y > Core.CY && near(g.C, g0.C, 1e-9) && g.swapC && !g0.swapC && near(g.Ecd, g0.Ecd, 1e-9));
  const matched = Core.move(below, { type: "match" });
  check("bringing the feet together finishes the demo", Core.result(matched) === "done" && Core.compute(matched).X !== null);
  const reset = Core.move(matched, { type: "reset" });
  check("Reset returns the four handles to this picture's opening",
    NAMES.every((n) => near(reset[n + "m"], s[n + "m"], 0)) && Core.result(reset) === null);
  check("bad moves are refused",
    Core.move(s, { type: "point", name: "E", point: s.Cm }) === null &&
    Core.move(s, { type: "point", name: "C", point: P(NaN, 0) }) === null &&
    Core.move(s, { type: "names" }) === null && Core.move(s, { type: "x" }) === null &&
    Core.compute(null) === null);
  check("the position is plain data and small",
    JSON.stringify(JSON.parse(JSON.stringify(matched))) === JSON.stringify(matched) && JSON.stringify(matched).length < 1000);
}

done("right-triangles-same-base");
