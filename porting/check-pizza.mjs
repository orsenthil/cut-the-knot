#!/usr/bin/env node
"use strict";

/*
 * Logic test for pizza/pizza-core.js.
 *
 *   node porting/check-pizza.mjs
 *
 * 1. A second transcription of the applet: PizzaCanvas.init's three points,
 *    CheckColors' squared-side sort, 3% band and colour scheme, and
 *    DrawSemicircle's signed-angle/180-degree arc. Compared over random
 *    positions, a lattice and the boundary cases.
 * 2. The page's claims: area proportional to r^2 and the acute/obtuse/right
 *    law-of-cosines test (integer sides), r_L <= r_S + r_M under equal area,
 *    the weighted-average ratio claim, and the $20 pizza example.
 * 3. Edges: ties, near-right triangles, clamped drags, degenerate points.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pizza/pizza-core.js", "PizzaCore");
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const hypot = (p, q) => Math.sqrt(sq(p, q));
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-9) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const norm360 = (d) => ((d % 360) + 360) % 360;

/* --------------------- independent transcriptions of the Java bytecode */

/** PizzaCanvas.init(): centre + min(w,h)/5 at angles -1.6, -4.0, -0.2. */
function appletInit(w, h) {
  const cx = w / 2, cy = h / 2, step = Math.min(w, h) / 5;
  const at = (angle) => ({ x: cx + step * Math.cos(angle), y: cy + step * Math.sin(angle) });
  return { A: at(-1.6), B: at(-4.0), C: at(-0.2) };
}

/** Sort.SortIt: ascending insertion sort (the applet uses QuickSort). */
function appletSort(values) {
  const out = values.slice();
  for (let i = 1; i < out.length; i++) {
    const v = out[i];
    let j = i - 1;
    while (j >= 0 && out[j] > v) { out[j + 1] = out[j]; j--; }
    out[j + 1] = v;
  }
  return out;
}

/** PizzaCanvas.CheckColors: symbolic names for its 3x3 ColorScheme table. */
function appletColors(a, b, c) {
  const s = [sq(a, b), sq(b, c), sq(c, a)];
  const sorted = appletSort(s);
  const sum = sorted[0] + sorted[1];
  const eps = sum * 0.03;
  let row = 2;
  if (sum - sorted[2] < 0) row = 0;
  else if (sum > sorted[2] + eps) row = 1;
  const scheme = [
    ["other", "other", "winner"], // blue, blue, red
    ["winner", "winner", "other"], // red, red, blue
    ["same", "same", "same"], // dark green, dark green, dark green
  ];
  return { row, s, sorted, sum, eps, colors: s.map((v) => scheme[row][sorted.indexOf(v)]) };
}

/** GeoSDoub.FindOrientation and ComputeSignedAngle, transcribed separately. */
function appletOrientation(a, b, c) {
  const cross = (c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x);
  return cross > 0 ? 1 : -1;
}
function appletSignedAngle(v, p, q) {
  const d1 = sq(v, p), d2 = sq(v, q), d3 = sq(p, q);
  const cosine = (d1 + d2 - d3) / (2 * Math.sqrt(d1) * Math.sqrt(d2));
  return appletOrientation(v, p, q) > 0 ? Math.acos(cosine) : -Math.acos(cosine);
}

/** Graphics.fillArc arguments from DrawSemicircle, in the same order. */
function appletArc(p, q, away) {
  const radius = Math.sqrt(sq(p, q)) / 2;
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const floating = { x: mid.x + 200, y: mid.y };
  let start = appletSignedAngle(mid, q, floating);
  if (appletOrientation(p, q, away) <= 0) start += Math.PI;
  return {
    x: Math.round(mid.x - radius),
    y: Math.round(mid.y - radius),
    w: Math.round(2 * radius),
    h: Math.round(2 * radius),
    startDeg: Math.round((start * 180) / Math.PI),
    arcDeg: 180,
  };
}

/** Independent half-plane test: the arc's midpoint vs the third vertex. */
function arcFromAtan(p, q, away) {
  const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const theta = Math.atan2(q.y - mid.y, q.x - mid.x) * 180 / Math.PI;
  const start = theta + (appletOrientation(p, q, away) > 0 ? 0 : 180);
  const radial = { x: mid.x + Math.cos((start + 90) * Math.PI / 180),
                   y: mid.y + Math.sin((start + 90) * Math.PI / 180) };
  return { mid, start, radial };
}

/* ------------------------------------------------------- test positions */

function randomPoints() {
  return {
    A: { x: rnd(20, C.WIDTH - 20), y: rnd(20, C.HEIGHT - 20) },
    B: { x: rnd(20, C.WIDTH - 20), y: rnd(20, C.HEIGHT - 20) },
    C: { x: rnd(20, C.WIDTH - 20), y: rnd(20, C.HEIGHT - 20) },
  };
}
const lattice = [];
for (const x of [40, 120, 250, 380, 460]) {
  for (const y of [30, 150, 225, 330, 420]) {
    lattice.push({ A: { x, y }, B: { x: 500 - x, y: 450 - y }, C: { x: y, y: x / 2 + 30 } });
  }
}

/* ------------------------------------------- 1. the applet's own methods */

{
  const live = C.initialPoints(500, 450);
  equal("init() opening points at the live page's 500x450 size", live, appletInit(500, 450));
  equal("init() at the applet's documented 400x300 default", C.initialPoints(400, 300), appletInit(400, 300));
  let worst = 0, sizes = 0;
  for (let w = 200; w <= 900; w += 37) {
    for (let h = 180; h <= 700; h += 41) {
      const a = C.initialPoints(w, h), b = appletInit(w, h);
      sizes++;
      for (const n of C.HANDLES) worst = Math.max(worst, Math.abs(a[n].x - b[n].x), Math.abs(a[n].y - b[n].y));
    }
  }
  check(`init() matches the applet at ${sizes} canvas sizes`, worst === 0, `worst ${worst}`);
  const s = C.start();
  check("a fresh picture has no explored result and no preset", s.moves === 0 && s.preset === null && C.result(s) === null);
  equal("the three draggable points, three example triangles and reset are legal", C.legalMoves(s), [
    { type: "point", name: "A" }, { type: "point", name: "B" }, { type: "point", name: "C" },
    { type: "preset", name: "acute" }, { type: "preset", name: "right" },
    { type: "preset", name: "obtuse" }, { type: "reset" },
  ]);
}

{
  let mismatches = 0;
  const samples = [...lattice, ...Array.from({ length: 4000 }, randomPoints)];
  for (const s of samples) {
    const core = C.evaluate(s.A, s.B, s.C);
    const java = appletColors(s.A, s.B, s.C);
    if (core.kindIndex !== java.row || core.sorted.join() !== java.sorted.join() ||
        core.colors.join() !== java.colors.join() ||
        core.ranks.join() !== java.s.map((v) => java.sorted.indexOf(v)).join() ||
        !near(core.smallSum, java.sum, 1e-9) || !near(core.tolerance, java.eps, 1e-9)) mismatches++;
  }
  check(`CheckColors matches a second transcription on ${samples.length} positions`, mismatches === 0,
    `${mismatches} mismatches`);
}

{
  let mismatches = 0;
  const samples = [...lattice, ...Array.from({ length: 4000 }, randomPoints)];
  for (const s of samples) {
    for (const side of C.SIDES) {
      const p = s[side.p], q = s[side.q], away = s[side.away];
      if (!sq(p, q)) continue; // Java's acos of 0/0 is NaN on a zero side
      const core = C.arcInfo(p, q, away);
      const java = appletArc(p, q, away);
      if (!nearPt(core.center, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, 1e-9) ||
          !near(core.radius, Math.sqrt(sq(p, q)) / 2, 1e-9) ||
          core.sweepDeg !== java.arcDeg || core.startDeg !== java.startDeg ||
          java.x !== Math.round(core.center.x - core.radius) ||
          java.y !== Math.round(core.center.y - core.radius) ||
          java.w !== Math.round(2 * core.radius) || java.h !== Math.round(2 * core.radius)) mismatches++;
    }
  }
  check("DrawSemicircle's arc angles match the applet on lattice and random sides",
    mismatches === 0, `${mismatches} mismatches`);
}

{
  let worst = 0;
  for (const s of Array.from({ length: 2000 }, randomPoints)) {
    for (const side of C.SIDES) {
      const p = s[side.p], q = s[side.q], away = s[side.away];
      const a = norm360(C.arcInfo(p, q, away).startDeg);
      const b = norm360(arcFromAtan(p, q, away).start);
      let diff = Math.abs(a - b);
      if (diff > 180) diff = 360 - diff;
      worst = Math.max(worst, diff);
    }
  }
  check("the bytecode angle is the atan2 angle, up to Java's degree rounding",
    worst <= 1.001, `worst ${worst} degrees`);
}

/* --------------------------------------- 2. the page's geometric claims */

{
  let tested = 0, triangles = 0, contradictions = 0, ties = 0;
  for (let a = 1; a <= 32; a++) {
    for (let b = a; b <= 32; b++) {
      for (let c = b; c <= 32; c++) {
        if (a + b <= c) continue; // not a triangle
        triangles++;
        const sum = a * a + b * b;
        const exact = sum > c * c ? "pair" : sum < c * c ? "large" : "tie";
        if (exact === "tie") ties++;
        // Put the sides at AB=a, AC=b, BC=c and let the core classify them.
        const A = { x: 0, y: 0 }, B = { x: a, y: 0 };
        const x = (a * a + b * b - c * c) / (2 * a);
        const y2 = b * b - x * x;
        if (y2 <= 0) continue;
        const Cpt = { x, y: Math.sqrt(y2) };
        const e = C.evaluate(A, B, Cpt);
        const largest = Math.max(sq(A, B), sq(B, Cpt), sq(Cpt, A));
        const others = sq(A, B) + sq(B, Cpt) + sq(Cpt, A) - largest;
        const inBand = others >= largest && others <= largest + C.TOLERANCE * others;
        if (!inBand && exact !== e.kind) contradictions++;
        if (inBand && e.kind !== "tie") contradictions++;
        tested++;
      }
    }
  }
  check(`acute/obtuse/right law-of-cosines claim on all ${triangles} integer triangles (${tested} placed)`,
    contradictions === 0 && ties > 0, `${contradictions} contradictions, ${ties} Pythagorean ties`);
}

{
  // 3-4-5 is exactly right; the applet also paints a narrow band of acute
  // triangles green. That is a faithful quirk, not the page's exact claim.
  const right = C.move(C.start(), { type: "preset", name: "right" });
  check("the 3-4-5 preset is exactly right and gets the applet's tie colour",
    C.evaluate(right.A, right.B, right.C).kind === "tie" &&
    C.semicircles(right).every((s) => s.color === "same"));
  for (const [largestSq, want] of [[199, "tie"], [194, "tie"], [193, "pair"]]) {
    const a = 10, b = 10;
    const x = (a * a + b * b - largestSq) / (2 * a);
    const y = Math.sqrt(b * b - x * x);
    const e = C.evaluate({ x: 0, y: 0 }, { x: a, y: 0 }, { x, y });
    check(`squared sides ${a*a}+${b*b} vs ${largestSq} give ${want}`, e.kind === want);
  }
  const e = C.evaluate({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 });
  check("an exact 10-10-10*sqrt(2) triangle is a tie, not an acute case",
    e.squares[1] === 200 && e.smallSum === 200 && e.kind === "tie");
}

{
  let bad = 0, cases = 0;
  for (let s = 0; s <= 40; s++) {
    for (let m = 0; m <= 40; m++) {
      const large = Math.sqrt(s * s + m * m); // equal-area large pizza
      const decision = C.pizzaDecision(s, m, large);
      const circumferenceOK = large <= s + m + 1e-9;
      const strict = s > 0 && m > 0 ? large < s + m : large === s + m;
      cases++;
      if (decision !== "tie" || !circumferenceOK || !strict) bad++;
    }
  }
  check(`equal areas imply r_L <= r_S + r_M on all ${cases} integer radius pairs`, bad === 0, `${bad} failures`);
  let equalCases = 0;
  for (let i = 0; i < 4000; i++) {
    const s = rnd(0.01, 40), m = rnd(0.01, 40), large = Math.hypot(s, m);
    if (large >= s + m - 1e-9) equalCases++;
  }
  check("with two positive radii the circumference inequality is strict", equalCases === 0,
    `${equalCases} spurious equalities`);
}

{
  // (A1+A2)/(P1+P2) is a weighted average of A1/P1 and A2/P2.
  let bad = 0, cases = 0;
  for (let a1 = 1; a1 <= 20; a1++) {
    for (let p1 = 1; p1 <= 20; p1++) {
      for (let a2 = 1; a2 <= 20; a2 += 3) {
        for (let p2 = 1; p2 <= 20; p2 += 3) {
          const r1 = a1 / p1, r2 = a2 / p2, mix = (a1 + a2) / (p1 + p2);
          cases++;
          const want = r1 === r2 ? "equal" : r1 < r2 ? "between" : "between";
          const ok = want === "equal" ? mix === r1
            : Math.min(r1, r2) < mix && mix < Math.max(r1, r2);
          if (!ok) bad++;
        }
      }
    }
  }
  check(`weighted-average ratio claim on ${cases} price/area combinations`, bad === 0, `${bad} failures`);
}

{
  // The page's worked $20 example: 25 in^2 at $4 and 80 in^2 at $12.
  const ways = [];
  for (let small = 0; small <= 10; small++) {
    for (let large = 0; large <= 10; large++) {
      if (4 * small + 12 * large === 20) ways.push({ small, large, area: 25 * small + 80 * large });
    }
  }
  equal("only two ways spend exactly $20", ways, [{ small: 2, large: 1, area: 130 },
    { small: 5, large: 0, area: 125 }]);
  check("the mixed purchase gives 130 in^2 vs 125 in^2 for five small pizzas",
    130 / 20 === 6.5 && 125 / 20 === 6.25 && 130 > 125);
  check("the pure 80/12 ratio beats both but cannot be bought with $20",
    80 / 12 > 6.6 && 80 / 12 > 6.5 && !Number.isInteger(20 / 12));
}

/* ------------------------------- 3. semicircles, moves and edges */

{
  let bad = 0;
  for (const s of Array.from({ length: 3000 }, randomPoints)) {
    for (const side of C.SIDES) {
      const p = s[side.p], q = s[side.q], away = s[side.away];
      const info = C.arcInfo(p, q, away);
      const { mid, start, radial } = arcFromAtan(p, q, away);
      const startPt = { x: mid.x + info.radius * Math.cos(info.startDeg * Math.PI / 180),
                        y: mid.y + info.radius * Math.sin(info.startDeg * Math.PI / 180) };
      const endPt = { x: mid.x + info.radius * Math.cos((info.startDeg + 180) * Math.PI / 180),
                      y: mid.y + info.radius * Math.sin((info.startDeg + 180) * Math.PI / 180) };
      // The swept half-disc must face away from the third corner: the vector
      // from its centre to the radial point points opposite away - mid.
      const dot = (radial.x - mid.x) * (away.x - mid.x) + (radial.y - mid.y) * (away.y - mid.y);
      // Java rounds the angle to whole degrees, so an endpoint wanders by at
      // most about one degree's worth of arc. Depending on the orientation it
      // starts at p or at q; either way the pair of ends is the diameter.
      const tol = Math.max(1e-6, info.radius * Math.PI / 180 * 1.1);
      const endsMatch = (nearPt(startPt, q, tol) && nearPt(endPt, p, tol)) ||
        (nearPt(startPt, p, tol) && nearPt(endPt, q, tol));
      if (!endsMatch || !(dot < 0) || !Number.isFinite(start)) bad++;
    }
  }
  check("every semicircle spans its side and bulges away from the third point", bad === 0,
    `${bad} failures`);
}

{
  const s = C.start();
  const moved = C.move(s, { type: "point", name: "A", point: { x: 4000, y: -4000 } });
  check("a drag is clamped to the board and only moves its own point",
    moved.A.x === C.WIDTH - C.EDGE && moved.A.y === C.EDGE &&
    nearPt(moved.B, s.B) && nearPt(moved.C, s.C) && nearPt(s.A, C.start().A));
  check("non-finite points, unknown handles and unknown presets are refused",
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "point", name: "D", point: { x: 3, y: 3 } }) === null &&
    C.move(s, { type: "preset", name: "sideways" }) === null && C.move(s, null) === null);
  const acute = C.move(s, { type: "preset", name: "acute" });
  const obtuse = C.move(acute, { type: "preset", name: "obtuse" });
  check("the presets really are acute and obtuse in the applet's classification",
    C.evaluate(acute.A, acute.B, acute.C).kind === "pair" &&
    C.evaluate(obtuse.A, obtuse.B, obtuse.C).kind === "large");
  const reset = C.move(obtuse, { type: "reset" });
  check("reset restores the opening points, keeps the explore count and the record's done marker",
    nearPt(reset.A, C.start().A) && nearPt(reset.B, C.start().B) &&
    nearPt(reset.C, C.start().C) && reset.moves === 3 && C.result(reset) === "done");
  check("dragging leaves a preset but keeps A, B and C as plain numbers",
    C.move(acute, { type: "point", name: "B", point: { x: 200, y: 200 } }).preset === null &&
    C.HANDLES.every((n) => Number.isFinite(acute[n].x) && Number.isFinite(acute[n].y)));
}

{
  let ties = 0, bad = 0;
  for (let size = 5; size <= 40; size += 5) {
    for (const [A, B, Cc, row] of [
      [{ x: 0, y: 0 }, { x: size, y: 0 }, { x: size / 2, y: size * 0.9 }, 1],
      [{ x: 10, y: 10 }, { x: 10 + 2 * size, y: 10 + size }, { x: 10 - 2 * size, y: 10 + size }, 0],
      [{ x: 0, y: 0 }, { x: size, y: 0 }, { x: 0, y: size }, 2],
    ]) {
      const e = C.evaluate(A, B, Cc);
      if (e.kindIndex !== row) bad++;
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
        if (e.squares[i] === e.squares[j] && e.colors[i] !== e.colors[j]) bad++;
      }
      ties++;
    }
  }
  check(`equal side lengths share a colour in all ${ties * 3} sides`, bad === 0, `${bad} failures`);
}

{
  const A = { x: 120, y: 200 }, B = { x: 120, y: 200 }, Cc = { x: 300, y: 200 };
  const e = C.evaluate(A, B, Cc);
  const arcs = C.semicircles({ A, B, C: Cc, preset: null, moves: 1 });
  check("coincident points give a zero-radius semicircle and a tie, not NaN",
    arcs.some((s) => s.radius === 0) && e.kind === "tie" && arcs.every((s) => Number.isFinite(s.startDeg)));
  const straight = C.evaluate({ x: 20, y: 20 }, { x: 200, y: 20 }, { x: 380, y: 20 });
  check("a straight line of points is classified without a crash",
    ["large", "pair", "tie"].includes(straight.kind) && Number.isFinite(straight.tolerance));
}

done("pizza");
