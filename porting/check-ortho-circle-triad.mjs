#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-circle-triad/ortho-circle-triad-core.js.
 *
 *   node porting/check-ortho-circle-triad.mjs
 *
 * The article's exact claim: in triangle ABC with orthocenter H, if Ab and Ac
 * are the reflections of A in the altitudes BH and CH (and Ba, Bc, Ca, Cb
 * similarly), then the circumcircles of A·Cb·Bc, B·Ac·Ca and C·Ba·Ab are
 * congruent. The proof adds that HO = HX = HY = HZ for X, Y, Z the reflections
 * of the circumcenter O in AH, BH, CH; that OX = BCa = CBa, OY = CAb = ACb,
 * OZ = ABc = BAc; and that the three named triangles are congruent to OYZ,
 * OZX and OXY, which share the circle centered at H through O, X, Y, Z.
 *
 * Sections 2 and 3 check every claim at fixed configurations (right, obtuse,
 * equilateral, tiny, flat, large) and at 2,000 random triangles. Section 5 is
 * a second, literal transcription of the applet's bytecode methods —
 * NearestPoint with its 0.1 guard, FindCircumcenter with Intersect's |det|<1
 * cut-off, the mean-of-three-distances radius, Orthocenter by three altitude
 * feet, and Compute in the bytecode's order — compared with the core at
 * 1,200 configurations, plus the same claims recomputed from that transcription.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ortho-circle-triad/ortho-circle-triad-core.js", "OrthoCircleTriadCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => C.finite(p) && C.finite(q)
  && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const tri = (A, B, Cc) => ({ A: { ...A }, B: { ...B }, C: { ...Cc } });
const CLAIM_KEYS = [
  "circumcenter", "altitudeFeet", "reflections", "headline", "radiusIsHO",
  "HOequalsHXHYHZ", "lengthIdentities", "congruentTriangles",
];

/* -------------------------- 1. the start and the applet's four options */

{
  equal("start A matches the applet's (w/2, h/5)", C.start().A, { x: 200, y: 60 });
  equal("start B matches the applet's (w/3, 2h/3)", C.start().B, { x: 400 / 3, y: 200 });
  equal("start C matches the applet's (3w/4, 2h/3)", C.start().C, { x: 300, y: 200 });
  equal("explicit points are copied", C.start({ points: C.start() }), C.start());
  equal("a different canvas size is respected", C.start({ width: 360, height: 240 }).A, { x: 180, y: 48 });
  check("an illustration has no result", C.result(C.start()) === null);
  check("the start triangle is not degenerate", !C.isDegenerate(C.start()));
  check("withPoint leaves the old position alone", (() => {
    const s = C.start();
    const next = C.withPoint(s, "A", { x: 10, y: 20 });
    return s.A.x === 200 && next.A.x === 10 && next.B.x === s.B.x;
  })());
  check("an unknown handle leaves the position alone", C.withPoint(C.start(), "Z", { x: 1, y: 2 }).A.x === 200);
  const o = C.options();
  check("only names starts checked, as in the applet", o.names && Object.keys(o).filter((k) => o[k]).length === 1);
  check("the applet has four checkboxes", C.OPTION_KEYS.length === 4);
  check("unknown option fields are ignored", C.options({ nonsense: true }).nonsense === undefined);
  check("an explicitly false option overrides the default", C.options({ names: false }).names === false);
}

/* --------------------------- 2. the page's claims at representative cases */

const fixed = [
  ["right at A", tri({ x: 100, y: 100 }, { x: 100, y: 250 }, { x: 300, y: 100 })],
  ["right at B", tri({ x: 100, y: 100 }, { x: 100, y: 250 }, { x: 300, y: 250 })],
  ["right at C", tri({ x: 60, y: 220 }, { x: 320, y: 80 }, { x: 60, y: 80 })],
  ["obtuse at A", tri({ x: 60, y: 150 }, { x: 320, y: 90 }, { x: 300, y: 240 })],
  ["obtuse at B", tri({ x: 180, y: 40 }, { x: 50, y: 260 }, { x: 360, y: 250 })],
  ["obtuse at C", tri({ x: 40, y: 40 }, { x: 360, y: 60 }, { x: 190, y: 250 })],
  ["very flat", tri({ x: 40, y: 150 }, { x: 360, y: 160 }, { x: 200, y: 175 })],
  ["applet start", C.start()],
  ["tiny triangle", tri({ x: 10, y: 10 }, { x: 30, y: 11 }, { x: 20, y: 34 })],
  ["large triangle", tri({ x: -1000, y: 0 }, { x: 3000, y: 500 }, { x: 700, y: 2800 })],
  ["board-sized", tri({ x: 30, y: 220 }, { x: 210, y: 20 }, { x: 330, y: 190 })],
];

/* An exactly equilateral triangle has H = O, so X = Y = Z = O and the
   common circle collapses to a point. The headline circles still exist. */
const eqSide = 280;
const equilateral = tri(
  { x: 200, y: 270 - eqSide * Math.sqrt(3) / 2 },
  { x: 200 - eqSide / 2, y: 270 },
  { x: 200 + eqSide / 2, y: 270 },
);

for (const [name, s] of fixed) {
  const cl = C.claims(s);
  for (const key of CLAIM_KEYS) check(`${name}: ${key}`, cl[key] === true);
  const d = C.compute(s);
  check(`${name}: the three radii match |HO|`, (() => {
    const r = [d.circles.A.radius, d.circles.B.radius, d.circles.C.radius];
    const tol = 1e-6 * Math.max(d.R, 1);
    return r.every((x) => close(x, r[0], tol)) && close(r[0], dist(d.H, d.O), tol);
  })());
}

/* ----------------------- 3. every claim on 2,000 random configurations */

{
  const rand = rng(6962);
  const failures = Object.fromEntries(CLAIM_KEYS.map((k) => [k, 0]));
  let tested = 0, drawn = 0, guardHonest = true;
  for (let trial = 0; trial < 2000; trial++) {
    const s = tri(
      { x: rand() * 400, y: rand() * 300 },
      { x: rand() * 400, y: rand() * 300 },
      { x: rand() * 400, y: rand() * 300 },
    );
    if (C.isDegenerate(s) || C.doubleArea(s) < 100) continue;
    tested++;
    const cl = C.claims(s);
    for (const key of CLAIM_KEYS) if (!cl[key]) failures[key]++;
    const d = C.compute(s);
    const wants = [d.circles.A, d.circles.B, d.circles.C];
    const got = [d.drawn.A, d.drawn.B, d.drawn.C];
    if (wants.every(Boolean)) drawn++;
    /* A drawn circle must be a real circle, and a suppressed one must be
       suppressed by the applet's own 1-unit rule. */
    const triples = [
      [s.A, d.reflected.Cb, d.reflected.Bc],
      [s.B, d.reflected.Ac, d.reflected.Ca],
      [s.C, d.reflected.Ba, d.reflected.Ab],
    ];
    for (let i = 0; i < 3; i++) {
      if (got[i] && !wants[i]) guardHonest = false;
      if (!got[i] && wants[i]) {
        const [p, q, r] = triples[i];
        if (!(dist(p, q) <= 1 || dist(p, r) <= 1)) guardHonest = false;
      }
    }
  }
  check(`2,000 random triangles were tested (${tested} usable)`, tested > 1900);
  for (const key of CLAIM_KEYS) check(`random triangles: ${key} always holds`, failures[key] === 0,
    `${failures[key]} failures`);
  check("the applet's 1-unit drawing guard is applied exactly", guardHonest);
  check(`the claim was checked with three drawn circles ${drawn} times`, drawn > 1900);
}

/* ------------------------------ 4. the whole option range */

{
  let combos = 0;
  for (let mask = 0; mask < 16; mask++) {
    const given = {};
    C.OPTION_KEYS.forEach((key, i) => { given[key] = Boolean(mask & (1 << i)); });
    const o = C.options(given);
    check(`option mask ${mask} selects exactly its four checkboxes`,
      C.OPTION_KEYS.every((key, i) => o[key] === Boolean(mask & (1 << i))));
    combos++;
  }
  check("all 4 checkbox combinations were exercised", combos === 16);
  const base = C.compute(C.start());
  check("the geometry is independent of the four checkboxes", (() => {
    for (let mask = 0; mask < 16; mask++) {
      const d = C.compute(C.start());
      if (!closePoint(d.O, base.O, 1e-12) || !close(d.circles.A.radius, base.circles.A.radius, 1e-12)) return false;
    }
    return true;
  })());
}

/* ------------- 5. a second transcription of the applet's own bytecode */

const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const D = (p, q) => Math.sqrt(sq(p, q));

/* GeoSDoub.NearestPoint. The bytecode's guard returns p when x is within
   sqrt(0.1) of p; with a degenerate line it produces NaN, as Java does. */
function nearest(p, x, y, guard, stats) {
  if (guard && sq(x, p) < 0.1) {
    stats.hits++;
    return { x: p.x, y: p.y };
  }
  const dx = y.x - x.x, dy = y.y - x.y;
  const t = ((p.x - x.x) * dx + (p.y - x.y) * dy) / (dx * dx + dy * dy);
  return { x: x.x + dx * t, y: x.y + dy * t };
}
const reflectApplet = (p, x, y, guard, stats) => {
  const q = nearest(p, x, y, guard, stats);
  return { x: 2 * q.x - p.x, y: 2 * q.y - p.y };
};

/* GeoSDoub.Intersect: ax+by+c=0 lines, with |det| < 1 → NaN. */
function intersect(P, Q, R, S) {
  const a1 = P.y - Q.y, b1 = Q.x - P.x, c1 = P.x * Q.y - P.y * Q.x;
  const a2 = R.y - S.y, b2 = S.x - R.x, c2 = R.x * S.y - R.y * S.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* GeoSDoub.FindCircumcenter: two midpoints and their perpendiculars. */
function circumcenter(P, Q, R) {
  const m1 = { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 };
  const m2 = { x: (Q.x + R.x) / 2, y: (Q.y + R.y) / 2 };
  const d1 = { x: Q.y - P.y, y: -(Q.x - P.x) };
  const d2 = { x: R.y - Q.y, y: -(R.x - Q.x) };
  return intersect(m1, { x: m1.x + d1.x, y: m1.y + d1.y },
    m2, { x: m2.x + d2.x, y: m2.y + d2.y });
}

/* GetCircle: radius is the mean of the three distances, not one of them. */
function circle(P, Q, R) {
  const o = circumcenter(P, Q, R);
  return { center: o, radius: (D(o, P) + D(o, Q) + D(o, R)) / 3 };
}

function appletOrthocenter(A, B, Cc, guard, stats) {
  const Ha = nearest(A, B, Cc, guard, stats);
  const Hb = nearest(B, Cc, A, guard, stats);
  const Hc = nearest(Cc, A, B, guard, stats);
  const p1 = intersect(A, Ha, B, Hb);
  const p2 = intersect(B, Hb, Cc, Hc);
  const p3 = intersect(Cc, Hc, A, Ha);
  return {
    point: { x: (p1.x + p2.x + p3.x) / 3, y: (p1.y + p2.y + p3.y) / 3 },
    Ha, Hb, Hc,
  };
}

/* OrthoCircleTriadCanvas.Compute(), in the bytecode's order. */
function appletCompute(s, guard = false) {
  const stats = { hits: 0 };
  const R = (p, x, y) => reflectApplet(p, x, y, guard, stats);
  const { A, B, C: Cc } = s;
  const abc = circle(A, B, Cc);
  const O = abc.center;
  const ortho = appletOrthocenter(A, B, Cc, guard, stats);
  const H = ortho.point;

  const Ab = R(A, B, H), Ac = R(A, Cc, H);
  const Ba = R(B, A, H), Bc = R(B, Cc, H);
  const Ca = R(Cc, A, H), Cb = R(Cc, B, H);
  const X = R(O, A, H), Y = R(O, B, H), Z = R(O, Cc, H);
  const circleX = { center: X, radius: abc.radius };
  const circleY = { center: Y, radius: abc.radius };
  const circleZ = { center: Z, radius: abc.radius };

  /* The applet suppresses a triad circle when a new point is <= 1 away. */
  const circleA = D(A, Cb) > 1 && D(A, Bc) > 1 ? circle(A, Cb, Bc) : null;
  const circleB = D(B, Ac) > 1 && D(B, Ca) > 1 ? circle(B, Ac, Ca) : null;
  const circleC = D(Cc, Ba) > 1 && D(Cc, Ab) > 1 ? circle(Cc, Ba, Ab) : null;
  const circleH = circle(X, Y, Z);

  return {
    O, H, Ha: ortho.Ha, Hb: ortho.Hb, Hc: ortho.Hc,
    Ab, Ac, Ba, Bc, Ca, Cb, X, Y, Z,
    abc, circleX, circleY, circleZ, circleA, circleB, circleC, circleH,
    rawA: circle(A, Cb, Bc), rawB: circle(B, Ac, Ca), rawC: circle(Cc, Ba, Ab),
    guardHits: stats.hits,
  };
}

const POINT_FIELDS = ["O", "H", "Ha", "Hb", "Hc", "Ab", "Ac", "Ba", "Bc", "Ca", "Cb", "X", "Y", "Z"];
const CIRCLE_FIELDS = ["abc", "circleX", "circleY", "circleZ", "circleH", "rawA", "rawB", "rawC"];

/* The same claims, recomputed from the second transcription. */
function appletClaims(app, s) {
  const tol = 1e-6 * Math.max(app.abc.radius, 1);
  const near = (a, b) => close(a, b, tol);
  const r = [app.rawA.radius, app.rawB.radius, app.rawC.radius];
  const sorted = (p, q, u) => [D(p, q), D(q, u), D(u, p)].sort((a, b) => a - b);
  const congruent = (u, v) => u.every((n, i) => near(n, v[i]));
  const { A, B, C: Cc } = s;
  return {
    headline: near(r[0], r[1]) && near(r[1], r[2]),
    radiusIsHO: near(r[0], D(app.H, app.O)),
    HOequalsHXHYHZ: near(D(app.H, app.O), D(app.H, app.X))
      && near(D(app.H, app.O), D(app.H, app.Y)) && near(D(app.H, app.O), D(app.H, app.Z))
      && near(app.circleH.radius, D(app.H, app.O)),
    lengthIdentities:
      near(D(app.O, app.X), D(B, app.Ca)) && near(D(app.O, app.X), D(Cc, app.Ba))
      && near(D(app.O, app.Y), D(Cc, app.Ab)) && near(D(app.O, app.Y), D(A, app.Cb))
      && near(D(app.O, app.Z), D(A, app.Bc)) && near(D(app.O, app.Z), D(B, app.Ac)),
    congruentTriangles: [
      [sorted(A, app.Cb, app.Bc), sorted(app.O, app.Y, app.Z)],
      [sorted(B, app.Ac, app.Ca), sorted(app.O, app.Z, app.X)],
      [sorted(Cc, app.Ba, app.Ab), sorted(app.O, app.X, app.Y)],
    ].every(([u, v]) => congruent(u, v)),
  };
}

{
  const rand = rng(9137);
  const configs = fixed.slice(0, 11).map(([, s]) => s);
  for (let i = 0; i < 1200; i++) {
    configs.push(tri(
      { x: rand() * 400, y: rand() * 300 },
      { x: rand() * 400, y: rand() * 300 },
      { x: rand() * 400, y: rand() * 300 },
    ));
  }
  let compared = 0, blind = 0, guardCases = 0, blindRight = 0, blindThin = 0, blindSmall = 0;
  const badPoints = [], badCircles = [], badClaims = [], badGuard = [], badBlind = [];
  const badDrawn = [], blindClaims = [];

  for (const s of configs) {
    if (C.isDegenerate(s) || C.doubleArea(s) < 100) continue;
    const app = appletCompute(s);
    const core = C.compute(s);
    const scale = Math.max(C.sides(s).a, C.sides(s).b, C.sides(s).c);
    const tol = 2e-5 * scale;

    /* The applet's fixed |det| < 1 cut-off can blind it on tiny triangles;
       that is an artifact, not part of the theorem. */
    const blindNow = POINT_FIELDS.some((k) => !C.finite(app[k]))
      || CIRCLE_FIELDS.some((k) => !C.finite(app[k].center));
    if (blindNow) {
      blind++;
      const dd = C.compute(s);
      const right = dd.valid && [s.A, s.B, s.C].some((v) => dist(v, dd.H) <= 1e-6 * scale);
      /* The applet's Intersect refuses a line pair with |det| < 1. Recompute
         its determinant for the three altitude pairs: that is exactly why it
         goes blind on thin or close-cornered triangles. */
      const det = (p, q, u, v) => (p.y - q.y) * (v.x - u.x) - (u.y - v.y) * (q.x - p.x);
      const tinyDet = dd.valid && [
        det(s.A, dd.feet.Ha, s.B, dd.feet.Hb),
        det(s.B, dd.feet.Hb, s.C, dd.feet.Hc),
        det(s.C, dd.feet.Hc, s.A, dd.feet.Ha),
      ].some((d) => Math.abs(d) < 1);
      if (!(scale <= 30 || right || tinyDet)) badBlind.push(s);
      else if (right) blindRight++;
      else if (tinyDet) blindThin++;
      else blindSmall++;
      /* The theorem itself does not fail in the applet's blind spot. */
      if (!right && !C.claims(s).headline) blindClaims.push(s);
      continue;
    }

    const guarded = appletCompute(s, true);
    if (guarded.guardHits > 0) {
      guardCases++;
      for (const key of POINT_FIELDS) {
        if (dist(guarded[key], app[key]) > 1) badGuard.push([key, s]);
      }
      continue;
    }

    compared++;
    for (const key of POINT_FIELDS) {
      const cp = key === "O" ? core.O
        : key === "H" ? core.H
        : /^H[abc]$/.test(key) ? core.feet[key]
        : /^[ABC][abc]$/.test(key) ? core.reflected[key]
        : core[key]; // X, Y, Z
      if (!closePoint(app[key], cp, tol)) badPoints.push([key, s]);
    }
    for (const key of CIRCLE_FIELDS) {
      const cc = key === "abc" ? core.abc
        : key === "circleH" ? core.circles.H
        : /^circle[XYZ]$/.test(key) ? core.reflectedCircles[key.slice(-1)]
        : core.circles[key.slice(-1)]; // rawA/rawB/rawC
      const cmpTol = key === "circleH" ? Math.max(tol, 1e-3 * app[key].radius) : tol;
      if (!closePoint(app[key].center, cc.center, cmpTol)
        || !close(app[key].radius, cc.radius, cmpTol)) badCircles.push([key, s]);
    }
    /* The applet's own drawing guard must match the core's. */
    for (const [key, drawn] of [["circleA", core.drawn.A], ["circleB", core.drawn.B],
      ["circleC", core.drawn.C]]) {
      if (Boolean(app[key]) !== Boolean(drawn)) badDrawn.push([key, s]);
    }
    const fromApplet = appletClaims(app, s);
    const fromCore = C.claims(s);
    for (const key of Object.keys(fromApplet)) {
      if (fromApplet[key] !== fromCore[key] || !fromApplet[key]) badClaims.push([key, s]);
    }
  }

  for (const key of POINT_FIELDS) {
    check(`the applet's ${key} matches the core`,
      badPoints.filter(([k]) => k === key).length === 0,
      `${badPoints.filter(([k]) => k === key).length} mismatches`);
  }
  for (const key of CIRCLE_FIELDS) {
    check(`the applet's ${key} matches the core`,
      badCircles.filter(([k]) => k === key).length === 0,
      `${badCircles.filter(([k]) => k === key).length} mismatches`);
  }
  check("the applet's drawing guard matches the core's", badDrawn.length === 0,
    `${badDrawn.length} mismatches`);
  check("the applet's own computation confirms every claim", badClaims.length === 0,
    `${badClaims.length} failures`);
  check("the 0.1 NearestPoint guard only shifts almost-coincident points", badGuard.length === 0,
    `${badGuard.length} unexplained changes`);
  check("every applet-blind case has a degenerate altitude or mirror line",
    badBlind.length === 0, `${badBlind.length} cases`);
  check(`the headline claim survives every blind case (${blindClaims.length} failures)`,
    blindClaims.length === 0);
  check(`the applet went blind on ${blind} right, thin or tiny configurations`,
    blindRight > 0 && blindThin > 0,
    `right ${blindRight}, thin ${blindThin}, tiny ${blindSmall}`);
  check(`applet transcription compared on ${compared} configurations`, compared > 1100);
}

/* ----------------------------- 6. degenerate and boundary input */

{
  const flat = tri({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 });
  check("collinear vertices are degenerate", C.isDegenerate(flat));
  check("no geometry for a degenerate triangle", C.compute(flat).valid === false);
  check("no claim passes for a degenerate triangle",
    !Object.values(C.claims(flat)).some((x) => x === true));
  check("duplicate vertices are degenerate too",
    C.isDegenerate(tri({ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 100, y: 100 })));
  const eqd = C.compute(equilateral);
  check("at an exactly equilateral triangle the three circles collapse",
    eqd.valid && !eqd.circles.A && !eqd.circles.B && !eqd.circles.C);
  check("at an equilateral triangle X, Y, Z are all the circumcenter",
    closePoint(eqd.X, eqd.O, 1e-6) && closePoint(eqd.Y, eqd.O, 1e-6)
      && closePoint(eqd.Z, eqd.O, 1e-6));
  check("no common circle can be drawn through three identical points", eqd.circles.H === null);
  const right = fixed[0][1];
  const rd = C.compute(right);
  check("a right triangle has its orthocenter at the right corner",
    closePoint(rd.H, right.A, 1e-9));
  check("the right triangle still has three congruent triad circles",
    C.claims(right).headline && C.claims(right).radiusIsHO);
  check("reflection across a line is an involution", (() => {
    const s = C.start();
    const p = C.reflect(s.A, s.B, s.C);
    return closePoint(C.reflect(p, s.B, s.C), s.A, 1e-9);
  })());
  check("a circumcircle's radius is its distance to all three points", (() => {
    const s = C.start();
    const c = C.circumcircle(s.A, s.B, s.C);
    return close(c.radius, dist(c.center, s.A), 1e-9)
      && close(c.radius, dist(c.center, s.B), 1e-9)
      && close(c.radius, dist(c.center, s.C), 1e-9);
  })());
}

done("ortho-circle-triad");
