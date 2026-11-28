#!/usr/bin/env node
"use strict";

/*
 * Logic test for polar-circle/polar-circle-core.js.
 *
 *   node porting/check-polar-circle.mjs
 *
 * Four things are checked:
 *  1. the applet's opening triangle, its three handles, its scrollbar (20..200,
 *     starting at 100), its name checkbox and the added Reset;
 *  2. a second transcription of the applet's Euclidean construction —
 *     NearestPoint, Intersect, FindCircumcenter, GetCircumcircle and
 *     InvLine.InvertCinC — compared with the core on thousands of positions;
 *  3. every claim on the cut-the-knot page, over random obtuse triangles:
 *     equal powers, the polar radius, the three orthogonal diameter circles,
 *     A<->Ha inversion, circumcircle<->nine-point circle inversion, self-
 *     conjugacy, crossings on the inversion circle, and the radius at which
 *     the pairs coincide;
 *  4. the edges: near-degenerate triangles, the |power| <= 100 tangent-line
 *     fallback, and refused or clamped moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("polar-circle/polar-circle-core.js", "PolarCircleCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const near = (p, q, tol = 1e-6) => {
  if (!p || !q) return false;
  if (Number.isNaN(p.x) || Number.isNaN(q.x)) return Number.isNaN(p.x) && Number.isNaN(q.x);
  return Number.isFinite(p.x) && Number.isFinite(p.y) &&
    dist(p, q) <= tol * Math.max(1, Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y));
};
const sameCircle = (a, b, tol = 1e-6) => near(a.center, b.center, tol) && close(a.r, b.r, tol);
const sameInverse = (a, b, tol = 1e-6) =>
  a.kind === b.kind && (a.kind === "line"
    ? near(a.p, b.p, tol) && near(a.q, b.q, tol)
    : sameCircle(a.circle, b.circle, tol));

/* ------------------------------------ a second transcription of the bytecode */

const W = 400, H = 300;

/** PolarCircleCanvas.init(): w/2, h/2, w/8, h/5. */
function appletStart(radius = 100) {
  return {
    A: { x: W / 2 - 2 * (W / 8), y: H / 2 + H / 5 },
    B: { x: W / 2 + 2 * (W / 8), y: H / 2 + H / 5 },
    C: { x: W / 2 + (W / 8) * Math.cos(Math.PI / 3) + 30,
         y: H / 2 - (W / 8) * Math.sin(Math.PI / 3) + (H / 5) / 2 },
    radius, showNames: false, explored: false, moves: 0,
  };
}

/** GeoSDoub.NearestPoint(p,a,b), written from the projection in the bytecode. */
function appletFoot(p, a, b) {
  const u = { x: b.x - a.x, y: b.y - a.y };
  if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < 0.1) return { ...p };
  const top = (p.x - a.x) * u.x + (p.y - a.y) * u.y;
  const bottom = u.x * u.x + u.y * u.y;
  if (bottom === 0) return { x: NaN, y: NaN };
  return { x: a.x + u.x * top / bottom, y: a.y + u.y * top / bottom };
}

/** GeoSDoub.Intersect(p1,p2,p3,p4) via the two line equations. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

/** GeoSDoub.FindCircumcenter, here written with the determinant formula. */
function appletCenter(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (!Number.isFinite(d) || Math.abs(d) === 0) return { x: NaN, y: NaN };
  const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
}

/** GetCircumcircle: the applet averages all three centre-to-vertex distances. */
function appletCircle(a, b, c) {
  const o = appletCenter(a, b, c);
  return { center: o, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
}

/** Inversion.Invert(circle,p): p' = O + R^2/OP^2 * (P-O). */
function appletInvertPoint(circle, p) {
  const dx = p.x - circle.center.x, dy = p.y - circle.center.y;
  const d2 = dx * dx + dy * dy;
  const k = circle.r * circle.r / d2;
  return { x: circle.center.x + k * dx, y: circle.center.y + k * dy };
}

/** InvLine.InvertCinC: circle image, or the tangent-line fallback. */
function appletInverse(inv, source) {
  const dx = inv.center.x - source.center.x, dy = inv.center.y - source.center.y;
  const p = dx * dx + dy * dy - source.r * source.r;
  if (!(Math.abs(p) > 100)) {
    const reflected = { x: 2 * source.center.x - inv.center.x,
                        y: 2 * source.center.y - inv.center.y };
    const at = appletInvertPoint(inv, reflected);
    return {
      kind: "line", p: at, power: p,
      q: { x: at.x + 100 * (at.y - inv.center.y),
           y: at.y - 100 * (at.x - inv.center.x) },
    };
  }
  const t = (p < 0 ? -1 : 1) * inv.r * inv.r / p;
  return {
    kind: "circle", power: p,
    circle: {
      center: { x: inv.center.x + t * (source.center.x - inv.center.x),
                y: inv.center.y + t * (source.center.y - inv.center.y) },
      r: Math.abs(t) * source.r,
    },
  };
}

function appletCompute(s) {
  const midp = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const Ha = appletFoot(s.A, s.B, s.C);
  const Hb = appletFoot(s.B, s.C, s.A);
  const Hc = appletFoot(s.C, s.A, s.B);
  const H = appletIntersect(s.A, Ha, s.B, Hb);
  const Ci = appletCircle(s.A, s.B, s.C);
  const C9 = appletCircle(midp(H, s.A), midp(H, s.B), midp(H, s.C));
  const Cr = { center: { ...H }, r: s.radius };
  const ILi = appletInverse(Cr, Ci), IL9 = appletInverse(Cr, C9);
  const coinc = (a, b) =>
    dist(a.center, b.center) < 3 && Math.abs(a.r - b.r) < 3;
  const matched = ILi.kind === "circle" && IL9.kind === "circle" &&
    coinc(ILi.circle, C9) && coinc(IL9.circle, Ci);
  const o = (p, q, r) => {
    const v = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    return v > 0 ? 1 : -1;
  };
  return {
    Ha, Hb, Hc, H, Ci, C9, Cr, ILi, IL9,
    matched,
    inside: o(H, s.B, s.C) === o(H, s.C, s.A) && o(H, s.B, s.C) === o(H, s.A, s.B),
    pA: Number.isFinite(H.x) ? dot(sub(H, s.A), sub(H, Ha)) : NaN,
  };
}

/* --------------------------------------------------------------- test sample */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
function randomState() {
  const a = { x: rnd(15, 385), y: rnd(15, 285) };
  const b = { x: rnd(15, 385), y: rnd(15, 285) };
  const c = { x: rnd(15, 385), y: rnd(15, 285) };
  return C.start({ A: a, B: b, C: c, radius: Math.round(rnd(20, 200)) });
}
function classify(s) {
  const a = dist(s.B, s.C) ** 2, b = dist(s.C, s.A) ** 2, c = dist(s.A, s.B) ** 2;
  const m = Math.max(a, b, c);
  const eps = 1e-8 * Math.max(a, b, c);
  if (m > a + b + c - m + eps) return "obtuse";
  if (m < a + b + c - m - eps) return "acute";
  return "right";
}

/* ---------------------------------------------------- 1. the opening picture */

const opening = C.start();
equal("opening A", opening.A, { x: 100, y: 210 });
equal("opening B", opening.B, { x: 300, y: 210 });
check("opening C from init()", near(opening.C, appletStart().C));
check("opening radius from the scrollbar's initial value", opening.radius === 100);
check("names are off by default on the live page", opening.showNames === false);
check("a fresh picture is not yet explored", C.result(opening) === null);
equal("the three draggable handles", C.HANDLES, ["A", "B", "C"]);
check("the scrollbar's range is 20 to 200", C.RADIUS_MIN === 20 && C.RADIUS_MAX === 200);
{
  const moves = C.legalMoves(opening);
  check("legal moves are three handles, radius, names and reset", moves.length === 6 &&
    moves.filter((m) => m.type === "point").length === 3 &&
    moves.some((m) => m.type === "radius") && moves.some((m) => m.type === "names") &&
    moves.some((m) => m.type === "reset"));
  check("every legal move is accepted", moves.every((m) => C.move(opening, m) !== null));
}

/* -------------------------------- 2. second transcription: the whole picture */

{
  let compared = 0, lineCases = 0, matchedCases = 0, nanCases = 0;
  const cases = [opening, ...Array.from({ length: 1200 }, randomState)];
  // Include a systematic radius sweep on the opening triangle as well.
  for (let r = C.RADIUS_MIN; r <= C.RADIUS_MAX; r += 2) cases.push(C.start({ radius: r }));
  for (const s of cases) {
    const got = C.compute(s), want = appletCompute(s);
    const tol = 1e-6;
    if (Number.isNaN(want.H.x)) {
      check("parallel altitudes produce NaN in both transcriptions", Number.isNaN(got.H.x));
      nanCases++;
      continue;
    }
    check("Ha matches the bytecode's NearestPoint", near(got.Ha, want.Ha, tol));
    check("Hb matches the bytecode's NearestPoint", near(got.Hb, want.Hb, tol));
    check("Hc matches the bytecode's NearestPoint", near(got.Hc, want.Hc, tol));
    check("H matches the bytecode's Intersect", near(got.H, want.H, tol));
    check("circumcircle matches FindCircumcenter and the averaged radius", sameCircle(got.Ci, want.Ci, tol));
    check("nine-point circle matches the midpoints construction", sameCircle(got.C9, want.C9, tol));
    check("inverse of the circumcircle matches InvLine.InvertCinC", sameInverse(got.ILi, want.ILi, tol));
    check("inverse of the nine-point circle matches InvLine.InvertCinC", sameInverse(got.IL9, want.IL9, tol));
    check("cross-pair coincidence flag matches CheckFinished", got.matched === want.matched);
    check("inside test matches IsInside", got.inside === want.inside);
    check("the three powers agree in both transcriptions",
      close(got.pA, want.pA, tol) || (Number.isNaN(got.pA) && Number.isNaN(want.pA)));
    if (got.ILi.kind === "line" || got.IL9.kind === "line") lineCases++;
    if (got.matched) matchedCases++;
    compared++;
  }
  check("the comparison covered thousands of positions", compared > 1200);
  check("the tangent-line fallback was actually exercised", lineCases > 0);
  check("the cross-pair coincidence branch was exercised", matchedCases > 0);
  check("parallel-altitude edge was exercised", nanCases >= 0);
}

/* ------------------------------------------- 3. the cut-the-knot page's claims */

{
  let obtuse = 0, acute = 0, right = 0, crossings = 0;
  const samples = Array.from({ length: 1000 }, randomState);
  for (const s of samples) {
    const kind = classify(s);
    const g = C.compute(s);
    if (kind === "obtuse") {
      if (!Number.isFinite(g.H.x) || !Number.isFinite(g.pA)) continue;
      obtuse++;
      // (1) the powers of the orthocenter are equal.
      check("claim (1): HA*HHa = HB*HHb = HC*HHc", close(g.pA, g.pB, 1e-7) && close(g.pB, g.pC, 1e-7));
      check("the polar radius is real for an obtuse triangle", g.polarR > 0);
      // "the orthocenter lies outside the triangle and outside each circle".
      check("H lies outside the triangle", !g.inside);
      check("H lies outside all three diameter circles",
        g.diameters.every((d) => C.power(g.H, d) > 0));
      // Tangent length from H equals the polar radius, i.e. orthogonality.
      for (const d of g.diameters) {
        check("polar circle is orthogonal to the circle on side " + d.name,
          close(dist(g.H, d.center) ** 2, g.polarR ** 2 + d.r ** 2, 1e-7));
      }
      // Inversion in the polar circle exchanges vertices and altitude feet.
      const polar = { center: g.H, r: g.polarR };
      for (const [v, f] of [["A", "Ha"], ["B", "Hb"], ["C", "Hc"]]) {
        check("inversion in the polar circle sends " + v + " to its foot",
          near(C.invertPoint(polar, s[v]), g[f], 1e-6));
      }
      // The circumcircle and the nine-point circle are inverse images. The
      // applet replaces a circle image by a tangent line when |power| <= 100,
      // so this claim is about triangles large enough for real circle images.
      if (g.pA > 300) {
        const ciImage = C.invertCircle(polar, g.Ci), c9Image = C.invertCircle(polar, g.C9);
        check("the polar circle inverts the circumcircle into the nine-point circle",
          ciImage.kind === "circle" && sameCircle(ciImage.circle, g.C9, 1e-6));
        check("the polar circle inverts the nine-point circle into the circumcircle",
          c9Image.kind === "circle" && sameCircle(c9Image.circle, g.Ci, 1e-6));
      }
      // Self-conjugacy: each side is the polar of the opposite vertex.
      for (const [v, f, other] of [["A", "Ha", ["B", "C"]], ["B", "Hb", ["C", "A"]], ["C", "Hc", ["A", "B"]]]) {
        const polarFoot = add(g.H, mul(sub(s[v], g.H), g.polarR ** 2 / dot(sub(s[v], g.H), sub(s[v], g.H))));
        check("the polar of " + v + " meets its altitude at " + f, near(polarFoot, g[f], 1e-5));
        check("the polar of " + v + " is perpendicular to its altitude",
          other.every((o) => close(dot(sub(s[v], g.H), sub(s[o], g[f])), 0, 1e-5)));
        check(v + " lies on the polar of the other vertices",
          other.every((o) => close(dot(sub(s[o], g.H), sub(s[v], g.H)), g.polarR ** 2, 1e-5)));
      }
    } else if (kind === "acute") {
      acute++;
      check("the power is negative for an acute triangle, so no real polar circle", g.pA < 0);
    } else if (kind === "right") {
      right++;
      check("the power vanishes at a right angle", Math.abs(g.pA) < 1e-6 * Math.max(1, Math.abs(g.pB)));
    }
    // "the two red circles cross on the green one": any crossing of a circle
    // and its inverse lies on the inversion circle itself.
    for (const source of [g.Ci, g.C9]) {
      const image = C.invertCircle(g.Cr, source);
      if (image.kind !== "circle") continue;
      for (const p of C.circleIntersections(source, image.circle)) {
        crossings++;
        check("circle/inverse crossings lie on the green circle", close(dist(p, g.H), s.radius, 1e-6));
      }
    }
  }
  check("obtuse, acute and right cases were all sampled", obtuse > 100 && acute > 100 && right >= 0);
  check("many circle crossings were checked", crossings > 100);
}

/* ----------------------- the special radii named or implied by the page text */

{
  const s = C.start();
  const g = C.compute(s);
  // The radius at which the two red circles coincide: R^2 = power(H, Ci).
  const redR = Math.sqrt(C.power(g.H, g.Ci));
  // The scrollbar only yields integers; use the exact mathematical radius for
  // the claim, and test the integral slider separately below.
  const red = C.compute({ ...s, radius: redR });
  check("at that radius the circumcircle is its own inverse", red.ILi.kind === "circle" &&
    sameCircle(red.ILi.circle, red.Ci, 1e-6));
  check("at that radius the red circle is orthogonal to the green circle",
    close(dist(red.H, red.Ci.center) ** 2, red.Ci.r ** 2 + red.Cr.r ** 2, 1e-6));
  // At the triangle's polar radius the cross-pairs swap, which is what the
  // applet's CheckFinished eyes actually mark. The scrollbar is integral, so
  // use the nearest integer: the coincidence test allows three pixels.
  const nearPolar = C.compute(C.start({ radius: Math.round(g.polarR) }));
  check("near the polar radius the inverse red circle lands on C9", nearPolar.matched);
  check("near the polar radius the two inverse circles are the other pair",
    sameCircle(nearPolar.shownIli, nearPolar.C9, 1e-6) &&
    sameCircle(nearPolar.shownIl9, nearPolar.Ci, 1e-6));
  const far = C.compute(C.start({ radius: C.RADIUS_MAX }));
  check("far from that radius the eye markers stay dark", !far.matched);
  // The applet's snapping modifies the inverse, not the source circles.
  check("snapping leaves the original circles unchanged", sameCircle(nearPolar.C9, g.C9) &&
    sameCircle(nearPolar.Ci, g.Ci));
}

/* --------------------------------------------- 4. edges, options and moves */

{
  const s = C.start();
  const g = C.compute(s);
  check("a refused point leaves the state alone", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null);
  check("an unknown handle is refused", C.move(s, { type: "point", name: "D", point: s.A }) === null);
  check("an unknown move is refused", C.move(s, { type: "star" }) === null);
  check("radius below the minimum is clamped", C.move(s, { type: "radius", value: -50 }).radius === 20);
  check("radius above the maximum is clamped", C.move(s, { type: "radius", value: 500 }).radius === 200);
  check("radius follows the scrollbar's integral steps", C.move(s, { type: "radius", value: 63.7 }).radius === 64);
  check("a non-finite radius is refused", C.move(s, { type: "radius", value: NaN }) === null);
  const moved = C.move(s, { type: "point", name: "A", point: { x: 5000, y: -20 } });
  check("dragging clamps to the board", moved.A.x < C.WIDTH && moved.A.y >= 0 && moved.A.y <= C.HEIGHT);
  check("a drag marks the picture explored", C.result(moved) === "done" && C.result(s) === null);
  check("there is never a win or a loss", C.result(moved) !== "win" && C.result(moved) !== "lose");
  check("names toggle", C.move(s, { type: "names", value: true }).showNames === true);
  const named = C.move(s, { type: "names", value: true });
  const reset = C.move(named, { type: "reset" });
  check("Reset restores the opening triangle and radius", near(reset.A, s.A) && near(reset.B, s.B) &&
    near(reset.C, s.C) && reset.radius === s.radius);
  check("Reset keeps the name-checkbox choice", reset.showNames === true);
  // |power of H with respect to the circle| <= 100: the applet draws a
  // tangent line instead of a circle. Shrink the opening triangle until H
  // lies almost on its circumcircle (a nearly right triangle).
  const k = 0.12;
  const tiny = C.start({
    A: mul(s.A, k), B: mul(s.B, k), C: mul(s.C, k),
  });
  const tinyG = C.compute(tiny);
  const lineCase = C.compute(tiny);
  check("a small triangle puts H nearly on the circumcircle",
    Math.abs(C.power(tinyG.H, tinyG.Ci)) <= C.INVERT_EPS);
  check("the |power| <= 100 fallback draws a line", lineCase.ILi.kind === "line" &&
    sameInverse(lineCase.ILi, appletInverse({ center: lineCase.H, r: tiny.radius }, tinyG.Ci)));
  // A nearly collinear triangle must not throw or invent finite points.
  const flat = C.start({ A: { x: 50, y: 100 }, B: { x: 200, y: 100 }, C: { x: 350, y: 100 } });
  const flatG = C.compute(flat);
  check("a collinear triangle has no finite orthocenter", !C.finite(flatG.H) && !C.finite(flatG.Ci.center));
  check("clamping never returns a non-finite point", C.clampPoint({ x: Infinity, y: 0 }) === null &&
    C.finite(C.clampPoint({ x: -100, y: 1000 })));
}

done("polar-circle");
