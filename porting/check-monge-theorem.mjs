#!/usr/bin/env node
"use strict";

/*
 * Logic test for monge-theorem/monge-theorem-core.js.
 *
 *   node porting/check-monge-theorem.mjs
 *
 * Checked, over thousands of configurations: the six starting dots of the
 * applet's Reset(); the external-tangent construction and the exact tangent
 * chosen by Tangents.SelectTangent(..., 1); the tangent triangle A'B'C' and
 * the intersections X, Y, Z of the tangent pairs; the page's claim that X, Y,
 * Z are collinear (also for intersecting circles, and with two or three equal
 * radii where a centre of similitude goes to infinity); that AA', BB', CC'
 * bisect the angles at A', B', C' and concur at the incenter I'; and the
 * external-centre ratio |XB|/|XC| = rB/rC.
 *
 * The last group is a second transcription of the applet's own bytecode:
 * Tangents.GetExternalTangents (auxiliary circle of radius rBig-rSmall plus
 * Inversion.Tangent), Tangents.SelectTangent with GeoSDoub.FindOrientation,
 * and both GeoSDoub.Intersect overloads (with their one-unit determinant
 * cutoff and X/Y ordering). It is written with a different intersection
 * algebra from the core's quadratic-in-y version, so a shared mistake is
 * unlikely. Equal-radius and nested-circle edge cases are checked separately.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("monge-theorem/monge-theorem-core.js", "MongeTheoremCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, t) => ({ x: p.x * t, y: p.y * t });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const near = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPt = (p, q, tol) => Boolean(p) && Boolean(q) &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol);
const onLine = (p, a, b, tol) => Math.abs(cross(sub(b, a), sub(p, a))) /
  (dist(a, b) || 1) < tol;

function picture(cs) {
  return {
    A: cs[0].center, RA: { x: cs[0].center.x + cs[0].radius, y: cs[0].center.y },
    B: cs[1].center, RB: { x: cs[1].center.x + cs[1].radius, y: cs[1].center.y },
    C: cs[2].center, RC: { x: cs[2].center.x + cs[2].radius, y: cs[2].center.y },
    options: { names: false, line: false, hint: false }, explored: true,
  };
}

/* ------------------------- the applet's code, transcribed a second time */

/* GeoSDoub.Intersect(DoubCircle,DoubCircle) via projection, in the applet's
 * X/Y order: X-case first by descending y, Y-case first by descending x. */
function aCirclePoints(A, B) {
  const dx = B.center.x - A.center.x, dy = B.center.y - A.center.y;
  const d = Math.hypot(dx, dy);
  if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
    return [{ x: A.center.x, y: A.center.y }, { x: A.center.x, y: A.center.y }];
  }
  if (d > A.radius + B.radius || d < Math.abs(A.radius - B.radius)) return null;
  const a = (A.radius ** 2 - B.radius ** 2 + d * d) / (2 * d);
  const h2 = A.radius ** 2 - a * a;
  if (h2 < 0) return null;
  const h = Math.sqrt(h2), ux = dx / d, uy = dy / d;
  const base = { x: A.center.x + ux * a, y: A.center.y + uy * a };
  const pts = [
    { x: base.x - uy * h, y: base.y + ux * h },
    { x: base.x + uy * h, y: base.y - ux * h },
  ];
  return pts.sort((p, q) => Math.abs(dx) > 1 ? (q.y - p.y || q.x - p.x) : (q.x - p.x || q.y - p.y));
}

/* Inversion.Tangent(circle, P). */
function aTangentsFrom(circle, P) {
  const d2 = dot(sub(P, circle.center), sub(P, circle.center)) - circle.radius ** 2;
  if (d2 < 0) return null;
  const pts = aCirclePoints(circle, { center: P, radius: Math.sqrt(d2) });
  if (!pts) return null;
  return [{ m_1: P, m_2: pts[0] }, { m_1: P, m_2: pts[1] }];
}

/* Tangents.GetExternalTangents — big circle first, small centre for the
 * auxiliary tangents, then rescale each contact from the big centre. */
function aExternalTangents(c1, c2) {
  const big = c1.radius > c2.radius ? c1 : c2;
  const small = c1.radius > c2.radius ? c2 : c1;
  const diff = big.radius - small.radius;
  if (diff <= 1e-9) return null;
  const from = aTangentsFrom({ center: big.center, radius: diff }, small.center);
  if (!from) return null;
  return from.map((ln) => {
    const v = sub(ln.m_2, big.center);
    return {
      m_1: add(big.center, mul(v, big.radius / diff)),
      m_2: add(small.center, mul(v, small.radius / diff)),
    };
  });
}

/* Tangents.SelectTangent with GeoSDoub.FindOrientation. */
function aSelectTangent(c1, c2, lines) {
  const mid = { x: (lines[0].m_1.x + lines[0].m_2.x) / 2,
                y: (lines[0].m_1.y + lines[0].m_2.y) / 2 };
  const orientation = (mid.x - c1.center.x) * (c2.center.y - c1.center.y) -
    (mid.y - c1.center.y) * (c2.center.x - c1.center.x) > 0 ? 1 : -1;
  return orientation > 0 ? lines[0] : lines[1];
}

/* GeoSDoub.Intersect(DoubLine,DoubLine), including |det| < 1 -> NaN. */
function aIntersectLines(l1, l2) {
  const s4 = l1.m_1.y - l1.m_2.y, s6 = l1.m_2.x - l1.m_1.x;
  const s8 = l1.m_1.x * l1.m_2.y - l1.m_1.y * l1.m_2.x;
  const s10 = l2.m_1.y - l2.m_2.y, s12 = l2.m_2.x - l2.m_1.x;
  const s14 = l2.m_1.x * l2.m_2.y - l2.m_1.y * l2.m_2.x;
  const det = s4 * s12 - s10 * s6;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (s6 * s14 - s12 * s8) / det, y: (s8 * s10 - s14 * s4) / det };
}

function aGeometry(cs) {
  const pairs = [[0, 1], [1, 2], [2, 0]].map(([i, j]) => {
    const lines = aExternalTangents(cs[i], cs[j]);
    return lines ? { lines, one: aSelectTangent(cs[i], cs[j], lines) } : null;
  });
  if (pairs.some((p) => !p)) return null;
  const [p01, p12, p20] = pairs;
  return {
    pairs: pairs,
    A1: aIntersectLines(p01.one, p20.one),
    B1: aIntersectLines(p01.one, p12.one),
    C1: aIntersectLines(p12.one, p20.one),
    X: aIntersectLines(p12.lines[0], p12.lines[1]),
    Y: aIntersectLines(p20.lines[0], p20.lines[1]),
    Z: aIntersectLines(p01.lines[0], p01.lines[1]),
  };
}

function sameLine(a, b, tol) {
  return nearPt(a.m_1, b.m_1, tol) && nearPt(a.m_2, b.m_2, tol);
}

/* Well-separated random triples: radii differ by at least 6, no pair is
 * close to tangency (so the one-pixel cutoff cannot decide the answer), and
 * the centres are not almost collinear. Some pairs overlap: the page says
 * the theorem also holds for intersecting circles. */
function makeConfigs(count, seed) {
  const random = rng(seed), out = [];
  for (let tries = 0; out.length < count && tries < count * 14; tries++) {
    const centers = [], radii = [];
    for (let k = 0; k < 3; k++) {
      centers.push({ x: 55 + random() * 530, y: 45 + random() * 370 });
      radii.push(16 + random() * 54);
    }
    let ok = true;
    for (let a = 0; a < 3 && ok; a++) {
      for (let b = a + 1; b < 3; b++) {
        const d = dist(centers[a], centers[b]);
        if (Math.abs(radii[a] - radii[b]) < 6 || d < Math.abs(radii[a] - radii[b]) + 8 ||
            Math.abs(d - radii[a] - radii[b]) < 8) ok = false;
      }
    }
    if (Math.abs(cross(sub(centers[1], centers[0]), sub(centers[2], centers[0]))) < 400) ok = false;
    if (ok) out.push({ centers, radii });
  }
  return out;
}

/* ---------------------------------------------------------- 1. the start */

{
  const s = C.start();
  equal("start A matches MongeTheoremCanvas.Reset at 640x460", s.A, { x: 240, y: 230 });
  equal("start radius dot RA (1.8 * step to the right)", s.RA, { x: 276, y: 230 });
  equal("start B matches Reset (width/2 + 2*step, height/2 + 2*step)", s.B, { x: 360, y: 270 });
  equal("start radius dot RB (1.2 * step)", s.RB, { x: 384, y: 270 });
  equal("start C matches Reset (width/2, height/2 - 2*step)", s.C, { x: 320, y: 190 });
  equal("start radius dot RC (2.6 * step)", s.RC, { x: 372, y: 190 });
  equal("radii are distinct, as the page's main claim asks", C.circles(s).map((c) => c.radius),
    [36, 24, 52]);
  equal("the six draggable dots are the applet's three centres and three radius dots",
    C.legalMoves(s), ["A", "RA", "B", "RB", "C", "RC"]);
  check("all three checkboxes start off, as in the applet's constructor",
    !s.options.names && !s.options.line && !s.options.hint);
  check("an illustration has no win or loss", C.result(s) === null);
  check("the starting dots form the applet's triangle of centres",
    C.dist(s.A, s.B) > 0 && C.dist(s.B, s.C) > 0 && C.dist(s.C, s.A) > 0);
}

/* ------------------------------------------------- 2. state and controls */

{
  const s = C.start();
  const moved = C.withPoint(s, "B", { x: 400, y: 310 });
  check("withPoint moves one dot and marks the picture explored",
    moved.B.x === 400 && moved.B.y === 310 && moved.explored &&
    moved.A.x === s.A.x && s.B.x === 360);
  check("withPoint ignores an unknown dot name", C.withPoint(s, "Q", { x: 1, y: 1 }) === s);
  check("withPoint clamps to the board, as the handles must",
    C.withPoint(s, "C", { x: 9999, y: -9999 }).C.x <= C.VIEW.width &&
    C.withPoint(s, "C", { x: -9999, y: 9999 }).C.y <= C.VIEW.height);
  const toggled = C.setOption(C.setOption(s, "names", true), "line", true);
  check("setOption changes only its own checkbox",
    toggled.options.names && toggled.options.line && !toggled.options.hint && !s.options.names);
  check("setOption ignores an unknown option name", C.setOption(s, "spin", true) === s);
  const reset = C.reset(toggled);
  check("Reset restores the dots but keeps the options and explored flag",
    reset.A.x === 240 && reset.B.x === 360 && reset.C.x === 320 &&
    reset.options.names && reset.options.line && reset.explored);
}

/* ---------------------------------- 3. the page's claims in the start picture */

{
  const s = C.start(), g = C.geometry(s), m = C.claims(s), cs = C.circles(s);
  check("the three tangent pairs exist at the start", g.possible && g.pairs.every((p) => p.lines.length === 2));
  check("each selected tangent touches both circles", m.tangent.every(Boolean));
  check("AA', BB', CC' bisect the three tangent-triangle angles", m.bisect.every(Boolean));
  check("AA', BB', CC' concur at I'", m.concurrence, `I' = ${JSON.stringify(g.I)}`);
  check("I' is equally far from all three tangent lines", m.incenter);
  check("X, Y, Z match the closed form of the external homothety centres",
    m.centerMatches.every(Boolean));
  check("X, Y, Z are the intersections of the matching sides of ABC and A'B'C'",
    onLine(g.X, cs[1].center, cs[2].center, 1e-6) &&
      onLine(g.X, g.pairs[1].one.m_1, g.pairs[1].one.m_2, 1e-6) &&
      onLine(g.Y, cs[2].center, cs[0].center, 1e-6) &&
      onLine(g.Y, g.pairs[2].one.m_1, g.pairs[2].one.m_2, 1e-6) &&
      onLine(g.Z, cs[0].center, cs[1].center, 1e-6) &&
      onLine(g.Z, g.pairs[0].one.m_1, g.pairs[0].one.m_2, 1e-6));
  check("|XB|/|XC| = rB/rC and the two other ratios", m.radiusRatios.every((x) => Math.abs(x - 1) < 1e-9));
  check("Monge's collinearity holds in the starting picture",
    m.collinear && m.collinearityError < 1e-9, `error ${m.collinearityError}`);
  check("the status explains the measured collinearity", /X, Y, Z/.test(C.describe(s)));
}

/* --------------- 4. every claim over thousands of varied configurations */

{
  const configs = makeConfigs(1200, 20261128);
  let tested = 0, intersecting = 0;
  const bad = {};
  const first = {};
  const fail = (k, ok, cfg) => {
    if (!ok) {
      bad[k] = (bad[k] || 0) + 1;
      if (!first[k]) first[k] = JSON.stringify(cfg);
    }
  };
  for (const cfg of configs) {
    const s = picture(cfg.circles = cfg.centers.map((c, i) => ({ center: c, radius: cfg.radii[i] })));
    const g = C.geometry(s);
    const m = C.claims(s);
    if (!m.possible) { fail("possible", false, cfg); continue; }
    for (let a = 0; a < 3; a++) {
      for (let b = a + 1; b < 3; b++) {
        if (dist(cfg.centers[a], cfg.centers[b]) < cfg.radii[a] + cfg.radii[b]) intersecting++;
      }
    }
    tested++;
    fail("tangent", m.tangent.every(Boolean), cfg);
    fail("bisect", m.bisect.every(Boolean), cfg);
    fail("concurrence", m.concurrence, cfg);
    fail("incenter", m.incenter, cfg);
    fail("centers", m.centerMatches.every(Boolean), cfg);
    fail("ratios", m.radiusRatios.every((x) => x && Math.abs(x - 1) < 1e-6), cfg);
    fail("collinear", m.collinear && m.collinearityError < 1e-7, cfg);
    fail("apexes", Boolean(g.A1 && g.B1 && g.C1) &&
      [g.A1, g.B1, g.C1].every((p) => C.finitePoint(p)), cfg);
    const cs = cfg.circles;
    fail("desargues-sides",
      onLine(g.X, cs[1].center, cs[2].center, 1e-6) &&
        onLine(g.X, g.pairs[1].one.m_1, g.pairs[1].one.m_2, 1e-6) &&
        onLine(g.Y, cs[2].center, cs[0].center, 1e-6) &&
        onLine(g.Y, g.pairs[2].one.m_1, g.pairs[2].one.m_2, 1e-6) &&
        onLine(g.Z, cs[0].center, cs[1].center, 1e-6) &&
        onLine(g.Z, g.pairs[0].one.m_1, g.pairs[0].one.m_2, 1e-6), cfg);
  }
  check(`${tested} configurations were tested`, tested >= 1100, `only ${tested}`);
  check(`${intersecting} of them have two circles that intersect`, intersecting > 30);
  for (const k of ["tangent", "bisect", "concurrence", "incenter", "centers",
                   "ratios", "collinear", "apexes", "desargues-sides", "possible"]) {
    check(`every configuration passes ${k}`, !bad[k], `${bad[k] || 0} failed; first ${first[k] || "-"}`);
  }
}

/* ---------------- 5. a second transcription of the applet's own methods */

{
  const configs = makeConfigs(600, 19620928);
  let compared = 0;
  const bad = {}, first = {};
  const fail = (k, ok, cfg) => {
    if (!ok) { bad[k] = (bad[k] || 0) + 1; if (!first[k]) first[k] = JSON.stringify(cfg); }
  };
  for (const cfg of configs) {
    const cs = cfg.centers.map((c, i) => ({ center: c, radius: cfg.radii[i] }));
    const s = picture(cs);
    const g = C.geometry(s), a = aGeometry(cs);
    if (!a || !g.possible) { fail("possible", false, cfg); continue; }
    const tol = 2e-4;
    for (let k = 0; k < 3; k++) {
      const [i, j] = [[0, 1], [1, 2], [2, 0]][k];
      const mine = g.pairs[k], theirs = a.pairs[k];
      if (!theirs.lines) { fail("lines", false, cfg); continue; }
      fail(`pair ${k} lines`, sameLine(mine.lines[0], theirs.lines[0], tol) &&
        sameLine(mine.lines[1], theirs.lines[1], tol), cfg);
      fail(`pair ${k} selected tangent`, sameLine(mine.one,
        aSelectTangent(cs[i], cs[j], theirs.lines), tol), cfg);
    }
    for (const key of ["X", "Y", "Z", "A1", "B1", "C1"]) {
      fail(key, nearPt(g[key], a[key], tol), cfg);
    }
    compared++;
  }
  check(`${compared} configurations match the applet's tangents and intersections`,
    compared >= 550, `only ${compared}`);
  for (const k of Object.keys(bad)) {
    check(`second transcription agrees on ${k}`, !bad[k], `${bad[k]} failed; first ${first[k]}`);
  }

  // The starting picture, read straight from the old Draw() order.
  const cs = C.circles(C.start()), g = C.geometry(C.start()), a = aGeometry(cs);
  check("applet's Draw picks the same A', B', C' at the start",
    nearPt(g.A1, a.A1, 1e-6) && nearPt(g.B1, a.B1, 1e-6) && nearPt(g.C1, a.C1, 1e-6));
  check("applet's Draw picks the same X, Y, Z at the start",
    nearPt(g.X, a.X, 1e-6) && nearPt(g.Y, a.Y, 1e-6) && nearPt(g.Z, a.Z, 1e-6));
}

/* ------------------------ 6. equal radii and impossible configurations */

{
  const twoEqual = picture([
    { center: { x: 200, y: 230 }, radius: 30 },
    { center: { x: 380, y: 250 }, radius: 30 },
    { center: { x: 300, y: 150 }, radius: 55 },
  ]);
  const g2 = C.geometry(twoEqual), m2 = C.claims(twoEqual);
  check("two equal radii put Z at infinity (parallel external tangents)",
    C.externalCenter(C.circles(twoEqual)[0], C.circles(twoEqual)[1]).infinite && !C.finitePoint(g2.Z));
  check("with one centre at infinity, the other two and its direction stay collinear",
    m2.collinear && m2.collinearityError < 1e-6, `error ${m2.collinearityError}`);
  check("the tangent triangle and the incenter still work with two equal radii",
    m2.tangent.every(Boolean) && m2.bisect.every(Boolean) && m2.concurrence && m2.incenter);
  check("the old applet cannot draw an auxiliary circle of radius zero; this port uses the limit",
    aExternalTangents(C.circles(twoEqual)[0], C.circles(twoEqual)[1]) === null);

  const threeEqual = picture([
    { center: { x: 200, y: 230 }, radius: 30 },
    { center: { x: 380, y: 250 }, radius: 30 },
    { center: { x: 300, y: 150 }, radius: 30 },
  ]);
  const g3 = C.geometry(threeEqual), m3 = C.claims(threeEqual);
  check("three equal radii put all three centres at infinity, i.e. on the line at infinity",
    m3.collinear && [g3.X, g3.Y, g3.Z].every((p) => !C.finitePoint(p)));
  check("even with three equal radii the tangent triangle gives an incenter",
    m3.tangent.every(Boolean) && m3.bisect.every(Boolean) && m3.concurrence && m3.incenter);

  const nested = picture([
    { center: { x: 300, y: 230 }, radius: 80 },
    { center: { x: 310, y: 230 }, radius: 20 },
    { center: { x: 150, y: 120 }, radius: 30 },
  ]);
  check("a circle inside another has no external tangents: the picture says so",
    !C.geometry(nested).possible && /Move the circles apart/.test(C.describe(nested)));

  const coincident = picture([
    { center: { x: 300, y: 230 }, radius: 30 },
    { center: { x: 300, y: 230 }, radius: 40 },
    { center: { x: 150, y: 120 }, radius: 25 },
  ]);
  check("coincident centres are reported as impossible, not as NaN",
    !C.claims(coincident).possible);
}

done("monge-theorem");
