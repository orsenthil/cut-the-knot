#!/usr/bin/env node
"use strict";

/*
 * Logic test for mixtilinear-like/mixtilinear-like-core.js.
 *
 *   node porting/check-mixtilinear-like.mjs
 *
 * Four things are checked:
 *   1. The starting picture matches a second, literal reading of the applet's
 *      init() (Java integer division) on a grid of canvas sizes.
 *   2. Every derived point of Compute matches a second transcription of the
 *      applet's Compute and the GeoSDoub primitives in CTKGeometry.zip, over a
 *      grid of pictures, thousands of random drags and a long random chain.
 *   3. The live page's claims are tested on thousands of geometrically valid
 *      configurations: 1/q = 1/PQ + 1/QR, q = PQ*QR/PR, the intersecting-chords
 *      identity SR^2 = PR(2r-PR), sin(theta) = QR/QT, OM = r-q, MG perpendicular
 *      to QV with MG = q, and the independence of q from r and S.
 *   4. The applet's guards (Q,R under a pixel apart, R outside P..C, swapping
 *      Q and R), the checkboxes, and the demo's "done" result.
 *
 * The live page (verified at
 * https://www.cut-the-knot.org/Curriculum/Geometry/MixtilinearLike.shtml)
 * still publishes the article but its two Java applets require a Sun VM; the
 * mathematics below is read from that page, not inferred from the applet.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mixtilinear-like/mixtilinear-like-core.js", "MixtilinearLikeCore");
const same = (a, b) => Object.is(a, b);
const near = (a, b, eps = 1e-8) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const nearPoint = (a, b, eps = 1e-7) =>
  Boolean(a && b) && ((Number.isNaN(a.x) && Number.isNaN(b.x)) || near(a.x, b.x, eps)) &&
  ((Number.isNaN(a.y) && Number.isNaN(b.y)) || near(a.y, b.y, eps));
/* ------------------------------------------------------- second transcription */

/* GeoSDoub.SqDist / Dist. */
const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const len = (p, q) => Math.sqrt(sq(p, q));

/* InsideTest.IsInside(q,a,b). */
const between = (q, a, b) => (q.x - a.x) * (q.x - b.x) + (q.y - a.y) * (q.y - b.y) <= 0;

/* GeoSDoub.Intersect(a,b,c,d), with its |det| < 1 test. */
function linesX(a, b, c, d) {
  const u = a.y - b.y, v = b.x - a.x, w = a.x * b.y - a.y * b.x;
  const u2 = c.y - d.y, v2 = d.x - c.x, w2 = c.x * d.y - c.y * d.x;
  const det = u * v2 - v * u2;
  if (det < 1 && det > -1) return { x: NaN, y: NaN };
  return { x: (v * w2 - w * v2) / det, y: (w * u2 - w2 * u) / det };
}

/* GeoSDoub.Intersect(DoubLine,DoubCircle) via IntersectX and IntersectY. */
function lineXCircle(p, q, cc) {
  if (Math.abs(p.y - q.y) > 1) {
    const m = (p.x - q.x) / (p.y - q.y);
    const n = q.x - m * q.y;
    const aa = 1 + m * m;
    const bb = m * (n - cc.x) - cc.y;
    const k = cc.y * cc.y + (n - cc.x) * (n - cc.x) - cc.r * cc.r;
    const disc = bb * bb - aa * k;
    if (!(disc >= 0)) return null;
    const rt = Math.sqrt(disc);
    const y1 = (-bb + rt) / aa, y2 = (-bb - rt) / aa;
    return [{ x: m * y1 + n, y: y1 }, { x: m * y2 + n, y: y2 }];
  }
  if (Math.abs(p.x - q.x) > 1) {
    const m = (p.y - q.y) / (p.x - q.x);
    const n = q.y - m * q.x;
    const aa = 1 + m * m;
    const bb = m * (n - cc.y) - cc.x;
    const k = cc.x * cc.x + (n - cc.y) * (n - cc.y) - cc.r * cc.r;
    const disc = bb * bb - aa * k;
    if (!(disc >= 0)) return null;
    const rt = Math.sqrt(disc);
    const x1 = (-bb + rt) / aa, x2 = (-bb - rt) / aa;
    return [{ x: x1, y: m * x1 + n }, { x: x2, y: m * x2 + n }];
  }
  return null;
}

/* GeoSDoub.ComputeAngle: the angle at its first argument. */
function ang(p, q, r) {
  const cos = ((sq(p, q) + sq(p, r) - sq(q, r)) / 2) / (len(p, q) * len(p, r));
  return Math.acos(cos);
}

/* GeoSDoub.FindOrientation. */
function sign(p, q, r) {
  const d = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
  return d > 0 ? 1 : -1;
}

/* GeoSDoub.Rotate(p,q,angle,sign). */
function turn(p, q, theta, sgn) {
  const co = Math.cos(theta), si = Math.sin(theta);
  return {
    x: p.x + co * (q.x - p.x) - sgn * si * (q.y - p.y),
    y: p.y + sgn * si * (q.x - p.x) + co * (q.y - p.y),
  };
}

/* GeoSDoub.FindAngleBisector. */
function bisect(p, q, r) {
  const rotated = turn(p, q, ang(p, q, r) / 2, sign(p, q, r));
  return linesX(p, rotated, q, r);
}

/* GeoSDoub.NearestPoint(p,a,b), including its 0.1 guard. */
function foot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (sq(a, p) < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

/* MixtilinearLikeCanvas.Other and Extend. */
function far(pts, p) { return len(pts[0], p) < 1 ? pts[1] : pts[0]; }
function along(a, b, d) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dd = Math.sqrt(dx * dx + dy * dy);
  return { x: a.x + dx * d / dd, y: a.y + dy * d / dd };
}

/* A literal, second reading of MixtilinearLikeCanvas.Compute. */
function javCompute(input) {
  const O = { x: input.O.x, y: input.O.y };
  const P = { x: input.P.x, y: input.P.y };
  let Q = { x: input.Q.x, y: input.Q.y };
  let R = { x: input.R.x, y: input.R.y };
  const radius = len(O, P);
  const circle = { x: O.x, y: O.y, r: radius };
  const C = { x: circle.x, y: circle.y + radius };
  const noDraw = len(Q, R) < 1 || !between(R, P, C);
  if (Q.y > R.y) { const t = Q; Q = R; R = t; }

  const st = lineXCircle(R, { x: R.x + 200, y: R.y }, circle);
  const kn = lineXCircle(Q, { x: Q.x + 200, y: Q.y }, circle);
  if (!st || !kn) return { O, P, Q, R, circle, C, noDraw: true, valid: false };
  const S = st[0].x < st[1].x ? st[0] : st[1];
  const T = st[0].x < st[1].x ? st[1] : st[0];
  const K = kn[0].x < kn[1].x ? kn[0] : kn[1];
  const N = kn[0].x < kn[1].x ? kn[1] : kn[0];
  const sq2 = lineXCircle(S, Q, circle);
  if (!sq2) return { O, P, Q, R, circle, C, S, T, K, N, noDraw: true, valid: false };
  const V = far(sq2, S);
  const U = { x: 2 * O.x - V.x, y: V.y };
  const B = bisect(Q, V, T);
  const theta = ang(Q, V, B);
  const pq = len(P, Q), qr = len(R, Q);
  const q = pq * qr / (pq + qr);
  const M = along(Q, B, q / Math.sin(theta));
  const W = along(O, M, radius);
  const G2 = foot(M, S, V);
  const finite = [S, T, K, N, V, U, B, M, W, G2].every(
    (pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y));
  const valid = !noDraw && finite && Number.isFinite(theta) && Number.isFinite(q);
  return { O, P, Q, R, circle, C, S, T, K, N, V, U, B, theta, q, M, W, G: G2, noDraw, valid };
}

function sameDerivation(a, b) {
  const names = ["S", "T", "K", "N", "V", "U", "M", "W", "G"];
  return (
    same(a.noDraw, b.noDraw) && same(a.valid, b.valid) &&
    nearPoint(a.C, b.C, 0) && near(a.circle.r, b.circle.r, 0) &&
    (a.bisector ? nearPoint(a.bisector, b.B, 1e-7) : true) &&
    (a.q === undefined || b.q === undefined || near(a.q, b.q, 1e-9)) &&
    names.every((n) => (!a[n] || !b[n] || nearPoint(a[n], b[n], 1e-7)))
  );
}

/* ------------------------------------------------ 1. the applet's starting size */

function javaInit(W, H) {
  const x = Math.trunc(W / 2);
  return {
    O: { x, y: Math.trunc(H * 33 / 52) },
    P: { x, y: Math.trunc(H / 6) },
    Q: { x, y: Math.trunc(H * 13 / 30) },
    R: { x, y: Math.trunc(H * 3 / 4) },
  };
}

{
  const s = C.start({});
  const j = javaInit(500, 400);
  check("the default start is the applet's 500 by 400 picture",
    ["O", "P", "Q", "R"].every((n) => samePoint(s[n], j[n])),
    `${JSON.stringify(s)} vs ${JSON.stringify(j)}`);
}

function samePoint(a, b) { return same(a.x, b.x) && same(a.y, b.y); }

{
  let bad = null;
  let n = 0;
  for (let W = 120; W <= 900; W += 40) {
    for (let H = 100; H <= 700; H += 50) {
      n++;
      const a = C.start({ width: W, height: H });
      const b = javaInit(W, H);
      if (!["O", "P", "Q", "R"].every((k) => samePoint(a[k], b[k]))) {
        bad = { W, H, a, b };
        break;
      }
    }
    if (bad) break;
  }
  check(`init matches the bytecode on ${n} canvas sizes`, bad === null, bad && JSON.stringify(bad));
}

/* ------------------------------- 2. every configuration against the second reading */

{
  let bad = null;
  let n = 0;
  for (let W = 300; W <= 800; W += 100) {
    for (let H = 260; H <= 560; H += 75) {
      const input = {
        O: { x: Math.trunc(W / 2), y: Math.trunc(H * 33 / 52) },
        P: { x: Math.trunc(W / 2), y: Math.trunc(H / 6) },
        Q: { x: Math.trunc(W / 2), y: Math.trunc(H * 13 / 30) },
        R: { x: Math.trunc(W / 2), y: Math.trunc(H * 3 / 4) },
      };
      n++;
      const a = C.compute(input);
      const b = javCompute(input);
      if (!sameDerivation(a, b)) { bad = { W, H, a, b }; break; }
    }
    if (bad) break;
  }
  check(`Compute matches the second transcription on ${n} starting pictures`,
    bad === null, bad && JSON.stringify(bad));
}

{
  const random = rng(6472);
  let state = C.start({});
  let literal = javaInit(500, 400);
  let bad = null;
  let valid = 0;
  for (let i = 0; i < 2400; i++) {
    const name = ["O", "P", "Q", "R"][Math.floor(random() * 4)];
    const p = { x: Math.round(random() * 560 - 30), y: Math.round(random() * 460 - 30) };
    state = C.withPoint(state, name, p);
    literal = { ...literal, [name]: p };
    const a = state.geo;
    const b = javCompute(literal);
    // Compute really exchanges the applet's Q and R fields, so the next drag
    // must be applied to the exchanged points in both readings.
    literal.Q = b.Q;
    literal.R = b.R;
    if (!sameDerivation(a, b)) { bad = { i, name, p, a, b }; break; }
    if (a.valid) valid++;
  }
  check(`a 2400-move random drag chain matches Compute (${valid} drawable states)`,
    bad === null, bad && JSON.stringify(bad));
}

{
  const random = rng(90210);
  let bad = null;
  let n = 0;
  for (let i = 0; i < 2400; i++) {
    const input = {
      O: { x: 150 + random() * 200, y: 140 + random() * 120 },
      P: { x: 100 + random() * 300, y: 20 + random() * 100 },
      Q: { x: 100 + random() * 300, y: 100 + random() * 150 },
      R: { x: 100 + random() * 300, y: 220 + random() * 160 },
    };
    n++;
    const a = C.compute(input);
    const b = javCompute(input);
    if (!sameDerivation(a, b)) { bad = { i, input, a, b }; break; }
  }
  check(`Compute matches the bytecode on ${n} independent random configurations`,
    bad === null, bad && JSON.stringify(bad));
}

/* --------------------------- 3. the page's claims, on valid sangaku configurations */

/** P at the top of the circle, Q and R on the diameter with Q above R. */
function sangaku(r, a, b, py = 50) {
  return C.recompute({
    width: 500, height: 400,
    O: { x: 250, y: py + r }, P: { x: 250, y: py },
    Q: { x: 250, y: py + a }, R: { x: 250, y: py + r + b },
    showNames: true, showHint: true, checked: false, drags: 0,
  });
}

{
  let bad = null;
  let n = 0;
  let maxResidual = 0;
  for (const r of [90, 120, 160, 200, 240]) {
    for (let a = 5; a <= r - 5; a += 7) {
      for (let b = 5; b <= r - 5; b += 7) {
        n++;
        const s = sangaku(r, a, b);
        const m = C.measure(s);
        const g = s.geo;
        const expected = (a * (r + b - a)) / (r + b);
        const chords = sqDist(g.S, g.R);
        const byChords = g.pr * (2 * r - g.pr);
        const sinTheta = Math.sin(g.theta);
        const qrOverQt = len(g.Q, g.R) / len(g.Q, g.T);
        maxResidual = Math.max(maxResidual, m.residual);
        if (!m.valid || !m.holds || !near(m.q, expected, 1e-9) ||
            !near(m.reciprocal, 1 / expected, 1e-9) ||
            !near(chords, byChords, 1e-6) ||
            !near(sinTheta, qrOverQt, 1e-9)) {
          bad = { r, a, b, m, chords, byChords, sinTheta, qrOverQt };
          break;
        }
      }
      if (bad) break;
    }
    if (bad) break;
  }
  check(`1/q = 1/PQ + 1/QR, SR^2 = PR(2r-PR) and sin(theta) = QR/QT (${n} diagrams)`,
    bad === null, bad && JSON.stringify(bad));
  check(`the reciprocal residual stays below ${maxResidual.toExponential(2)}`,
    maxResidual < 1e-12);
}

{
  let bad = null;
  let n = 0;
  for (const r of [90, 120, 160, 200, 240]) {
    for (let a = 5; a <= r - 5; a += 11) {
      for (let b = 5; b <= r - 5; b += 11) {
        n++;
        const s = sangaku(r, a, b);
        const m = C.measure(s);
        if (!near(m.om, r - m.q, 1e-6) || !near(m.wOnCircle, 0, 1e-6) ||
            !near(m.radiusGap, 0, 1e-6) || !near(m.perpendicularGap, 0, 1e-6)) {
          bad = { r, a, b, m };
          break;
        }
      }
      if (bad) break;
    }
    if (bad) break;
  }
  check(`OM = r-q and MG = q is perpendicular to QV (${n} diagrams)`,
    bad === null, bad && JSON.stringify(bad));
}

function sqDist(p, q) { return sq(p, q); }
function lenDist(p, q) { return len(p, q); }

{
  // Keep P, Q and R fixed (PQ = 30, QR = 100) while r and S change.
  const expected = (30 * 100) / 130;
  const radii = [80, 90, 100, 110, 120, 125];
  const measures = radii.map((r) => {
    const O = { x: 250, y: 50 + r };
    const qAndR = C.recompute({
      width: 500, height: 400, O, P: { x: 250, y: 50 },
      Q: { x: 250, y: 80 }, R: { x: 250, y: 180 },
    });
    return { r, m: C.measure(qAndR), S: qAndR.geo.S };
  });
  check(`q is independent of r for ${radii.length} circles with the same PQ and QR`,
    measures.every(({ m }) => m.holds && near(m.q, expected, 1e-9) && near(m.pq, 30) && near(m.qr, 100)),
    JSON.stringify(measures.map(({ r, m }) => [r, m.q])));
  check("S really moves when the circle's radius changes",
    new Set(measures.map(({ S }) => S.x.toFixed(6))).size === measures.length);
}

/* ------------------------------------------- 4. guards, options and the demo result */

{
  const s = C.start({});
  const close = C.withPoint(s, "R", { x: s.Q.x, y: s.Q.y + 0.5 });
  check("Q and R less than a pixel apart stop drawing", close.geo.noDraw && !close.geo.valid);
  const outside = C.recompute({
    width: 500, height: 400,
    O: { x: 250, y: 300 }, P: { x: 250, y: 100 },
    Q: { x: 250, y: 150 }, R: { x: 250, y: 650 },
  });
  check("R outside the diameter P..C stops drawing", outside.geo.noDraw);
  const swappedIn = C.recompute({
    width: 500, height: 400,
    O: { x: 250, y: 250 }, P: { x: 250, y: 50 },
    Q: { x: 250, y: 300 }, R: { x: 250, y: 150 },
  });
  check("the applet exchanges Q and R when Q is lower",
    swappedIn.Q.y === 150 && swappedIn.R.y === 300);
  const swappedJav = javCompute({
    O: { x: 250, y: 250 }, P: { x: 250, y: 50 },
    Q: { x: 250, y: 300 }, R: { x: 250, y: 150 },
  });
  check("the second transcription swaps them too",
    swappedJav.Q.y === 150 && swappedJav.R.y === 300);
}

{
  const off = C.start({ show: false });
  const on = C.start({ show: true });
  const mixed = C.start({ show: true, showNames: false });
  check("Show=0 turns both labels and hint off", !off.showNames && !off.showHint);
  check("Show=1 turns both on", on.showNames && on.showHint);
  check("the two checkboxes are independent", !mixed.showNames && mixed.showHint);
  check("a fresh illustration has not been explored", C.result(on) === null);
  const checked = C.checkClaim(on);
  check("a valid diagram can be marked explored",
    checked.checked && C.result(checked) === "done");
  const badCheck = C.checkClaim(C.withPoint(on, "R", { x: on.Q.x, y: on.Q.y + 0.5 }));
  check("an unmeasurable diagram is not marked explored",
    !badCheck.checked && C.result(badCheck) === null);
}

{
  const s = C.start({});
  check("the four applet handles are the legal moves",
    JSON.stringify(C.legalMoves(s)) === JSON.stringify(["O", "P", "Q", "R"]));
  check("an unknown handle refuses the move", C.move(s, { name: "V", point: { x: 1, y: 2 } }) === s);
  check("a drag returns a new state and leaves the old one alone",
    C.withPoint(s, "Q", { x: 111, y: 222 }) !== s && s.Q.x === 250 && s.Q.y === 173);
  const moved = C.move(s, { name: "P", point: { x: 251, y: 80 } });
  check("the page's move form applies a P drag", moved.P.x === 251 && moved.P.y === 80);
  check("every drag counts, even one onto the same spot",
    C.withPoint(s, "O", s.O).drags === s.drags + 1);
}

done("mixtilinear-like");
