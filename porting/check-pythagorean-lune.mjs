#!/usr/bin/env node
"use strict";

/*
 * Logic test for pythagorean-lune/pythagorean-lune-core.js.
 *
 *   node porting/check-pythagorean-lune.mjs
 *
 * The construction is transcribed a second time straight from the bytecode:
 * init()'s int-divided centre, radius and A/B/C, GeoSDoub.FindOrientation and
 * ComputeSignedAngle, Arc.SetAngle's signed start plus forced PI sweep, and
 * CTKMoveableDoub's radial projection. The two are compared over a grid of
 * canvas sizes and thousands of positions of the dragged point C.
 *
 * Every quantitative claim on the cut-the-knot page is then tested: circle
 * areas scale as radius squared; the leg semicircles add to the hypotenuse
 * semicircle; the two lunes add to the triangle; equal lunes mean an
 * isosceles triangle and half the triangle each; and Fauvel's third segment
 * equals the two small segments in the isosceles construction. The test also
 * checks Thales' right angle and the applet's <1-pixel extra-radius quirk.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const K = loadCore("pythagorean-lune/pythagorean-lune-core.js", "PythagoreanLuneCore");
const PI = Math.PI;
const near = (a, b, eps = 1e-8) => Math.abs(a - b) <= eps;
const nearPt = (a, b, eps = 1e-8) =>
  near(a.x, b.x, eps) && near(a.y, b.y, eps);
const rel = (a, b) => Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------------------------- 1. start and the applet's init */

{
  const s = K.start({});
  equal("default canvas is the archived tag's 500 by 400", [s.width, s.height], [500, 400]);
  equal("init puts the centre at (w/2, 3h/4)", s.center, { x: 250, y: 300 });
  equal("init uses int division for the radius: min(w,h)/3", s.radius, 133);
  equal("A is one radius left of the centre", s.A, { x: 117, y: 300 });
  equal("B is one radius right of the centre", s.B, { x: 383, y: 300 });
  check("C starts at +60 degrees on the circle",
    near(s.C.x, 250 + 133 * Math.cos(PI / 3)) && near(s.C.y, 300 - 133 * Math.sin(PI / 3)));
  check("C is exactly on its circle", near(Math.hypot(s.C.x - 250, s.C.y - 300), 133));
  check("shading starts on, the picture unvisited", s.shade && !s.explored && s.moves === 0);
  check("an unvisited illustration has no result yet", K.result(s) === null);

  const small = K.start({ width: 121, height: 100 });
  equal("Java int division: centre x = floor(121/2)", small.center.x, 60);
  equal("Java int division: centre y = floor(3*100/4)", small.center.y, 75);
  equal("Java int division: radius = floor(100/3)", small.radius, 33);
  const optimal = K.start({ width: 400, height: 250 });
  equal("getParameterInfo's optimal 400 by 250 canvas", [optimal.center, optimal.radius],
    [{ x: 200, y: 187 }, 83]);
}

/* --------------- 2. an independent transcription of the applet's whole state */

const javaInit = (w, h) => {
  const cx = Math.floor(w / 2), cy = Math.floor((h * 3) / 4);
  const r = Math.floor(Math.min(w, h) / 3);
  const A = { x: cx - r, y: cy }, B = { x: cx + r, y: cy };
  const C = {
    x: cx + r * Math.cos(1.0471975511965976),
    y: cy - r * Math.sin(1.0471975511965976),
  };
  return { center: { x: cx, y: cy }, radius: r, A, B, C };
};

{
  let bad = 0;
  let cases = 0;
  for (const w of [500, 400, 321, 121, 90, 37]) {
    for (const h of [400, 250, 199, 100, 61, 29]) {
      const j = javaInit(w, h);
      const ours = K.start({ width: w, height: h });
      cases++;
      for (const key of ["center", "A", "B", "C"]) if (!nearPt(ours[key], j[key])) bad++;
      if (ours.radius !== j.radius) bad++;
    }
  }
  check(`init transcription agrees on all ${cases} canvas sizes`, bad === 0, `${bad} differences`);
}

/* -------------------------------- 3. second transcription of GeoSDoub and Arc */

const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const len = (p, q) => Math.sqrt(sq(p, q));

/* GeoSDoub.FindOrientation: q.x*(v.y-p.y) + q.y*(p.x-v.x) + v.x*p.y - p.x*v.y */
const orientation = (v, p, q) =>
  q.x * (v.y - p.y) + q.y * (p.x - v.x) + v.x * p.y - p.x * v.y > 0 ? 1 : -1;

/* GeoSDoub.ComputeSignedAngle(v,p,q). */
const signed = (v, p, q) => {
  const c = (sq(v, p) + sq(v, q) - sq(p, q)) / (2 * len(v, p) * len(v, q));
  const a = Math.acos(c);
  if (a > 0.99 && (p.x - v.x) ** 2 + (p.y - v.y) ** 2 <= 0) return PI;
  return orientation(v, p, q) === 1 ? a : -a;
};

/* Arc.MoveToFirstCircle, literally the two loops from the bytecode. */
const firstCircle = (t) => {
  let a = t;
  while (a < 0) a += 6.283185307179586;
  while (a >= 6.283185307179586) a -= 6.283185307179586;
  return a;
};

/* PythagoreanLuneCanvas.Compute(): ArcC on AB, ArcA on BC, ArcB on CA. */
const javaArcs = (A, B, C) => {
  const mk = (p, q, first) => {
    const center = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const R = len(p, q) / 2;
    const east = { x: center.x + R, y: center.y };
    return { center, R, start: firstCircle(signed(center, first, east)), value: PI };
  };
  return {
    AB: { ...mk(A, B, B), first: B, last: A },
    BC: { ...mk(B, C, B), first: B, last: C },
    CA: { ...mk(C, A, C), first: C, last: A },
  };
};

/* CTKMoveableDoub.UpdateLocation for STAY_ON_CIRCLE: radial projection. */
const javaProject = (want, center, radius) => {
  const d = len(want, center);
  return {
    x: center.x + ((want.x - center.x) * radius) / d,
    y: center.y + ((want.y - center.y) * radius) / d,
  };
};

{
  let bad = 0;
  let cases = 0;
  // A full lattice sweep of C angles, plus deterministic random positions.
  // Positions within a hair of A or B are excluded: there the triangle
  // collapses and the applet's own signed-angle formula divides by zero.
  for (let i = 0; i < 720; i++) {
    const t = (-PI + (i * 2 * PI) / 720);
    if (Math.abs(Math.sin(t)) < 0.02) continue;
    const s = K.start({ C: { x: 250 + 133 * Math.cos(t), y: 300 + 133 * Math.sin(t) } });
    const theirs = javaArcs(s.A, s.B, s.C);
    for (const key of ["AB", "BC", "CA"]) {
      const a = K.arcs(s)[key];
      const j = theirs[key];
      cases++;
      if (!nearPt(a.center, j.center)) bad++;
      if (!near(a.radius, j.R)) bad++;
      if (!near(a.start, j.start, 1e-9)) bad++;
      if (!near(a.value, j.value)) bad++;
      // Each arc really begins at `first` and ends at the side's other end.
      const begin = K.arcPoint(a, a.start), end = K.arcPoint(a, a.end);
      if (!nearPt(begin, j.first, 1e-7) || !nearPt(end, j.last, 1e-7)) bad++;
    }
  }
  const rnd = rng(71301);
  for (let i = 0; i < 2500; i++) {
    const t = rnd() * 2 * PI;
    if (Math.abs(Math.sin(t)) < 0.02) continue;
    const s = K.start({ C: { x: 250 + 133 * Math.cos(t), y: 300 + 133 * Math.sin(t) } });
    const theirs = javaArcs(s.A, s.B, s.C);
    for (const key of ["AB", "BC", "CA"]) {
      const a = K.arcs(s)[key], j = theirs[key];
      cases++;
      if (!near(a.start, j.start, 1e-9) || !near(a.radius, j.R) || !nearPt(a.center, j.center)) bad++;
    }
  }
  check(`Arc transcription and arc endpoints agree on ${cases} arcs`, bad === 0, `${bad} differences`);
  const startArcs = K.arcs(K.start({}));
  check("every arc sweeps exactly 180 degrees", ["AB", "BC", "CA"].every((k) =>
    near(startArcs[k].value, PI) && near(startArcs[k].end - startArcs[k].start, PI)));
}

{
  let bad = 0;
  const rnd = rng(91);
  for (let i = 0; i < 3000; i++) {
    const q = { x: -200 + rnd() * 900, y: -200 + rnd() * 900 };
    const ours = K.constrain(q, K.start({}));
    const theirs = javaProject(q, { x: 250, y: 300 }, 133);
    if (!ours || !nearPt(ours, theirs, 1e-9)) bad++;
  }
  check("circle-drag projection matches CTKMoveableDoub on 3000 targets", bad === 0, `${bad} differences`);
  check("the centre itself is refused (the Java code would divide by zero)",
    K.constrain({ x: 250, y: 300 }, K.start({})) === null);
  check("a move to the centre is rejected and leaves the state untouched",
    K.move(K.start({}), { type: "point", point: { x: 250, y: 300 } }) === null);
}

/* --------------------------------------- 4. the page's claims, checked outright */

{
  // Euclid XII.2, as the page states it: circle areas go as radius squared.
  let bad = 0;
  for (const r of [1, 2, 3, 5, 8, 13, 21, 133]) {
    for (const q of [1, 2, 3, 5, 8]) {
      const area = (radius) => PI * radius * radius;
      if (!near(area(q * r) / area(r), q * q, 1e-12)) bad++;
    }
  }
  check("circle areas are proportional to the squares of their radii", bad === 0);
}

const claimPositions = (() => {
  const out = [];
  for (let i = 0; i < 720; i++) {
    const t = (-PI + (i * 2 * PI) / 720);
    if (Math.abs(Math.sin(t)) < 0.02) continue;
    out.push({ x: 250 + 133 * Math.cos(t), y: 300 + 133 * Math.sin(t) });
  }
  const rnd = rng(2027);
  for (let i = 0; i < 5000; i++) {
    const t = rnd() * 2 * PI;
    if (Math.abs(Math.sin(t)) < 0.02) continue;
    out.push({ x: 250 + 133 * Math.cos(t), y: 300 + 133 * Math.sin(t) });
  }
  return out;
})();

{
  // Euclid VI.31 / Pythagoras, which the page invokes: semicircles on the
  // legs of a right triangle add up to the one on the hypotenuse.
  let worst = 0;
  for (const point of claimPositions) {
    const a = K.areas(K.start({ C: point }));
    worst = Math.max(worst, rel(a.semicircles.BC + a.semicircles.CA, a.semicircles.AB));
  }
  check(`leg semicircles equal the hypotenuse semicircle on ${claimPositions.length} right triangles`,
    worst < 1e-12, `worst relative error ${worst}`);

  // Thales' theorem is the reason the triangle is right at C.
  let worstAngle = 0;
  for (const point of claimPositions) {
    const s = K.start({ C: point });
    const u = K.sub(s.B, s.C), v = K.sub(s.A, s.C);
    worstAngle = Math.max(worstAngle, Math.abs(K.dot(u, v)) / (K.dist(u, { x: 0, y: 0 }) * K.dist(v, { x: 0, y: 0 })));
  }
  check("angle ACB is a right angle everywhere on the circle", worstAngle < 1e-12, `${worstAngle}`);
}

{
  // The page's headline claim: the two lunes add to the triangle's area.
  let worst = 0;
  let worstAbs = 0;
  for (const point of claimPositions) {
    const a = K.areas(K.start({ C: point }));
    worst = Math.max(worst, a.gap / a.scale);
    worstAbs = Math.max(worstAbs, a.gap);
  }
  check(`the two lunes equal the triangle on ${claimPositions.length} positions`,
    worst < 1e-10, `worst scaled error ${worst}, worst absolute ${worstAbs}`);

  // ...and the equal-lune case is exactly the isosceles one.
  const top = K.start({ C: { x: 250, y: 167 } });
  const bottom = K.start({ C: { x: 250, y: 433 } });
  for (const s of [top, bottom]) {
    const a = K.areas(s);
    check("equal legs give equal lunes and half the triangle each",
      near(a.legs.BC, a.legs.CA, 1e-9) &&
      rel(a.lunes.BC, a.lunes.CA) < 1e-10 &&
      rel(a.lunes.BC, a.triangle / 2) < 1e-10);
  }
  let unequal = 0;
  for (const point of claimPositions) {
    if (Math.abs(point.x - 250) < 1) continue;
    const a = K.areas(K.start({ C: point }));
    if (rel(a.lunes.BC, a.lunes.CA) > 1e-3) unequal++;
  }
  check("away from the vertical diameter the lunes are unequal", unequal > 5000, `${unequal} cases`);
}

{
  // Fauvel's second construction (page, after the GeoGebra figure): in an
  // isosceles right triangle each small circular segment is a quarter of a
  // sector of radius h/2; the third segment on the base is a quarter-circle
  // segment of radius a. It should equal both small ones together.
  let bad = 0;
  for (const a of [0.25, 0.5, 1, 2, 3, 5, 8, 13, 100]) {
    const h = a * Math.SQRT2;
    const r = h / 2;
    const small = (PI * r * r) / 4 - (r * r) / 2;
    const third = (PI * a * a) / 4 - (a * a) / 2;
    const lune = (PI * a * a) / 8 - small;
    if (!near(third, 2 * small, 1e-12)) bad++;
    if (!near(lune, (a * a) / 4, 1e-12)) bad++;
    if (!near(third, (PI * r * r) / 2 - r * r, 1e-12)) bad++;
  }
  check("the third segment equals both small segments; the lune is half the triangle", bad === 0);
}

/* --------------------------------------------- 5. moves, results and the quirk */

{
  const s = K.start({});
  const iso = K.move(s, { type: "isosceles" });
  equal("the isosceles button puts C at the top of the circle", iso.C,
    { x: 250, y: 167 });
  check("a move counts as exploration and reports done", iso.explored && K.result(iso) === "done");
  check("moves never mutate the position they are given", s.C.x === 316.5 && !s.explored && s.moves === 0);

  const reset = K.move(iso, { type: "reset" });
  check("reset restores the original C", nearPt(reset.C, s.C) && reset.moves === iso.moves + 1);
  const shaded = K.move(s, { type: "shade", on: false });
  check("the shading option is a view-only move", shaded.shade === false && shaded.C.x === s.C.x);
  check("an unknown move is refused", K.move(s, { type: "frobnicate" }) === null);
  check("a non-finite point is refused",
    K.move(s, { type: "point", point: { x: NaN, y: 3 } }) === null);
  check("a point move follows the circle", (() => {
    const q = K.move(s, { type: "point", point: { x: 250, y: 100 } });
    return q && near(K.dist(q.C, q.center), q.radius) && q.C.y < s.C.y;
  })());
  check("legalMoves covers every control plus a circle slide", K.legalMoves(s).some((m) => m.type === "isosceles") &&
    K.legalMoves(s).some((m) => m.type === "reset") && K.legalMoves(s).some((m) => m.type === "shade") &&
    K.legalMoves(s).filter((m) => m.type === "point").length >= 5);
}

{
  // Draw(): the extra line from C to the AB arc's centre while |C.x - O.x| < 1.
  const nearTop = K.start({ C: { x: 250.5, y: 167 } });
  const away = K.start({ C: { x: 252, y: 167 } });
  check("the extra radius is drawn inside the one-pixel band", K.compute(nearTop).showRadius === true);
  check("the extra radius is not drawn just outside it", K.compute(away).showRadius === false);
}

done("pythagorean-lune");
