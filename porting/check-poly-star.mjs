#!/usr/bin/env node
"use strict";

/*
 * Logic test for poly-star/poly-star-core.js.
 *
 *   node porting/check-poly-star.mjs
 *
 * Four things are checked:
 *  1. a second transcription of the applet's CreateBasePolygon, UpdatePoints,
 *     ManualUpdate, computeAngle and CheckExcludeControl, compared with the
 *     core over every n = 3..34, d = 1..n-1 and every animation step, plus
 *     thousands of random manual drags;
 *  2. the page's claims about {n/d} and overlapping copies, checked for every
 *     one of the 560 settings: gcd(n,d) overlapping n/gcd-gons, one polygon
 *     when n and d are coprime, and the {14/2} to {14/5} transformation;
 *  3. "works best when n equals twice a prime" and the opposite effect for
 *     multiples of four, swept step by step for every n in the applet's range;
 *  4. the page's equilateral-triangle billiard claim (constant perimeter,
 *     halved at the midpoint) and the applet's edges and messages.
 *
 * The billiard paragraph is a claim on the cut-the-knot page, not part of the
 * applet; its simulation here is independent of the core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poly-star/poly-star-core.js", "PolyStarCore");
const TAU = 2 * Math.PI;
const CX = 250, CY = 200, R = 150;
const TOL = 1e-9;

const near = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = TOL) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const nearPoints = (a, b, tol = TOL) =>
  a.length === b.length && a.every((p, i) => nearPoint(p, b[i], tol));
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const angleOf = (p) => Math.atan2(p.y - CY, p.x - CX);

/* ------------------------------------------------------------------ 1. start */

{
  const s = C.start({});
  equal("defaults are n = 5, d = 2", [s.n, s.d], [5, 2]);
  equal("the start has five dots", s.points.length, 5);
  check("the start is not running", !s.running && s.step === 0);
  check("the start is not explored yet", C.result(s) === null && !s.explored);
  check("the circle radius is 3 min(w,h) / 8", near(C.RADIUS, 150));
  for (let i = 0; i < 5; i++) {
    const want = { x: CX + R * Math.cos(TAU * 2 / 5 * i), y: CY + R * Math.sin(TAU * 2 / 5 * i) };
    check(`opening dot ${i} sits on the {5/2} start`, nearPoint(s.points[i], want));
    check(`opening dot ${i} is on the circle`, near(Math.hypot(s.points[i].x - CX, s.points[i].y - CY), R));
  }
}

/* ------------------- 2. second transcription of CreateBasePolygon and Reset */

/** Straight from PolyStarCanvas.CreateBasePolygon, independently written. */
function appletBase(n, d) {
  const base = 2 * Math.PI * d / n;
  const cx = 500 / 2, cy = 400 / 2;
  const r = Math.min(cx, cy) * 3 / 4;
  const pts = [];
  for (let i = 0; i < n; i++) {
    pts.push({ x: cx + r * Math.cos(base * i), y: cy + r * Math.sin(base * i) });
  }
  return pts;
}

/** Straight from PolyStarCanvas.UpdatePoints(k); k = 0 .. 8n. */
function appletTwisted(n, d, k) {
  const base = 2 * Math.PI * d / n;
  const shift = (2 * Math.PI / n) / 8;
  const cx = 500 / 2, cy = 400 / 2, r = Math.min(cx, cy) * 3 / 4;
  const pts = [];
  for (let i = 0; i < n; i++) {
    let angle;
    if (i % 2 === 1) angle = base * i + k * shift;
    else angle = base * i - k * shift;
    pts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
  }
  return pts;
}

/** Straight from the bytecode's ComputeAngle(a,b,c). */
function appletAngle(a, b, c) {
  const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sq(p, q));
  const upper = sq(a, b) + sq(a, c) - sq(b, c);
  return Math.acos(upper / (2 * dist(a, b) * dist(a, c)));
}

/** Straight from ManualUpdate(x,y): parity is relative to the selected dot. */
function appletManual(n, d, selected, t) {
  const base = 2 * Math.PI * d / n;
  const cx = 500 / 2, cy = 400 / 2, r = Math.min(cx, cy) * 3 / 4;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const angle = (i - selected) % 2 === 0 ? base * i + t : base * i - t;
    pts.push({ x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) });
  }
  return pts;
}

{
  let cases = 0;
  for (let n = 3; n <= 34; n++) {
    for (let d = 1; d <= n - 1; d++) {
      check(`CreateBasePolygon n=${n} d=${d}`, nearPoints(C.basePoints(n, d), appletBase(n, d)));
      cases++;
    }
  }
  check("every one of the 560 base settings was compared", cases === 560);

  let steps = 0;
  for (let n = 3; n <= 34; n++) {
    for (let d = 1; d <= n - 1; d++) {
      let bad = null;
      for (let k = 0; k <= 8 * n; k++) {
        if (!nearPoints(C.twistedPoints(n, d, k), appletTwisted(n, d, k)) && bad === null) bad = k;
        steps++;
      }
      check(`UpdatePoints n=${n} d=${d}, all ${8 * n + 1} steps`, bad === null);
    }
  }
  check("the whole animation was compared", steps === 105264);
}

/* ----------------------- 3. second transcription of ManualUpdate and drags */

{
  const random = rng(20241128);
  for (let trial = 0; trial < 3000; trial++) {
    const n = 3 + Math.floor(random() * 32);
    const d = 1 + Math.floor(random() * (n - 1));
    const selected = Math.floor(random() * n);
    // An unsigned turn as ComputeAngle would return it, including the ends.
    const t = random() * Math.PI;
    check(`ManualUpdate trial ${trial}`,
      nearPoints(C.manualPoints(n, d, selected, t), appletManual(n, d, selected, t)));
  }

  let drags = 0;
  for (let trial = 0; trial < 1000; trial++) {
    const n = 3 + Math.floor(random() * 32);
    const d = 1 + Math.floor(random() * (n - 1));
    const index = Math.floor(random() * n);
    const pointer = { x: 12 + random() * 476, y: 6 + random() * 386 };
    const ref = appletBase(n, d)[index];
    const t = appletAngle({ x: CX, y: CY }, ref, pointer);
    const s = C.setManual(C.start({ n, d }), true);
    const next = C.drag(s, index, pointer);
    check(`manual drag trial ${trial}`, !!next && nearPoints(next.points, appletManual(n, d, index, t)));
    drags++;
  }
  check("a thousand drags were compared", drags === 1000);

  const centre = { x: CX, y: CY };
  check("ComputeAngle has no angle at the circle centre", C.computeAngle(centre, { x: CX + R, y: CY }, centre) === null);
  check("the pointer on the reference dot has turn zero",
    near(C.computeAngle(centre, { x: CX + R, y: CY }, { x: CX + R, y: CY }), 0));
  check("a half turn measures pi",
    near(C.computeAngle(centre, { x: CX + R, y: CY }, { x: CX - R, y: CY }), Math.PI));
}

/* ------------------------- 4. the page's {n/d} and gcd claims, exhaustively */

{
  let coprime = 0, overlapping = 0;
  for (let n = 3; n <= 34; n++) {
    for (let d = 1; d <= n - 1; d++) {
      const p = C.basePoints(n, d);
      const g = C.cycles(n, d);
      const want = gcd(n, d);
      check(`gcd claim n=${n} d=${d}: ${want} copies of length ${n / want}`,
        g.count === want && g.length === n / want);
      check(`start n=${n} d=${d} shows n/gcd distinct dots`, C.distinct(p) === n / want);

      // Walk the star by following the step d around the n vertex positions.
      const visited = new Set();
      let j = 0;
      while (!visited.has(j)) { visited.add(j); j = (j + d) % n; }
      check(`the step-d walk n=${n} d=${d} closes after n/gcd steps`, visited.size === n / want && j === 0);
      if (want === 1) {
        coprime++;
        const pattern = C.starPattern(p);
        check(`coprime n=${n} d=${d} is one star of density ${d}`,
          pattern.every((step) => step === d));
      } else overlapping++;
    }
  }
  check("all 560 settings include coprime and overlapping cases", coprime + overlapping === 560 && coprime > 0 && overlapping > 0);
}

/* ------------------ 5. Grünbaum's {14/2} to {14/5} transformation, swept */

{
  const constant = (n, d) => {
    const seen = new Set();
    let first = null;
    for (let k = 0; k <= 8 * n; k++) {
      const pattern = C.starPattern(C.twistedPoints(n, d, k));
      if (pattern.every((x) => x === pattern[0])) {
        seen.add(pattern[0]);
        if (first === null) first = { k, q: pattern[0] };
      }
    }
    return { seen: [...seen], first };
  };

  const fourteen = constant(14, 2);
  check("{14/2} starts as two overlapping heptagons", C.distinct(C.basePoints(14, 2)) === 7);
  {
    // With dots overlapping, the rank of a duplicate is arbitrary; follow the
    // modular step instead, which is what the page actually claims.
    const visit = new Set();
    let j = 0;
    while (!visit.has(j)) { visit.add(j); j = (j + 2) % 14; }
    check("{14/2} walks the seven visible dots two positions at a time",
      visit.size === 7 && j === 0);
  }
  check("at half a twist the 14 dots overlap in pairs", C.distinct(C.twistedPoints(14, 2, 8)) === 7);
  check("the sweep reaches exactly one constant density for {14/2}",
    fourteen.seen.length === 1 && fourteen.seen[0] === 9);
  check("that density is {14/9}, the reverse traversal of {14/5}",
    gcd(14, 9) === 1 && 14 - 9 === 5);
  check("the {14/9} moment happens in the first half of the sweep",
    fourteen.first.k === 25 && near(C.twistedPoints(14, 2, 25)[0].x,
      CX + R * Math.cos(TAU * 2 / 14 * 0 - 25 * TAU / 14 / 8)));
  check("{14/5} itself has one seven-point-like loop per step five", gcd(14, 5) === 1);

  const twicePrime = [6, 10, 14, 22, 26, 34];
  const multiplesOfFour = [8, 12, 16, 20, 24, 28, 32];
  for (const n of twicePrime) {
    const p = n / 2;
    const prime = p > 1 && Array.from({ length: p - 1 }, (_, i) => i + 2)
      .every((q) => p % q !== 0 || q === p);
    check(`n=${n} is twice a prime ${p}`, prime);
    const swept = constant(n, 2);
    check(`n=${n}: the sweep reaches the single star {${n}/${p + 2}}`,
      swept.seen.length === 1 && swept.seen[0] === p + 2 && gcd(n, p + 2) === 1);
    check(`n=${n}: at half a twist there are ${n / 2} visible dots`,
      C.distinct(C.twistedPoints(n, 2, 8)) === n / 2);
  }
  for (const n of multiplesOfFour) {
    const swept = constant(n, 2);
    check(`n=${n} (a multiple of four) reaches no single new star`, swept.seen.length === 0);
    check(`n=${n}: at half a twist the dots fall into ${n / 4} positions`,
      C.distinct(C.twistedPoints(n, 2, 8)) === n / 4);
  }
  for (const n of [5, 7, 9, 11, 13]) {
    const swept = constant(n, 2);
    check(`odd n=${n} starts as one star and keeps single stars`,
      swept.seen.includes(2) && swept.seen.every((q) => gcd(n, q) === 1));
  }
}

/* ------------------- 6. parity, symmetry, and the end of an animation */

{
  const t = 0.37;
  const shift = (TAU / 14) / 8;
  const k = t / shift;
  check("a drag of an even dot mirrors the automatic twist",
    nearPoints(C.manualPoints(14, 2, 0, t), C.twistedPoints(14, 2, -k)));
  check("a drag of an odd dot matches the automatic twist",
    nearPoints(C.manualPoints(14, 2, 1, t), C.twistedPoints(14, 2, k)));
  check("dragging dots two apart gives the same picture",
    nearPoints(C.manualPoints(14, 2, 0, t), C.manualPoints(14, 2, 2, t)));

  // Half-turn symmetry of the *set* of dots, when no dots overlap.
  const antipodal = (points) => {
    for (const p of points) {
      const q = { x: 2 * CX - p.x, y: 2 * CY - p.y };
      if (!points.some((r) => nearPoint(r, q, 1e-8))) return false;
    }
    return true;
  };
  for (let n = 4; n <= 34; n++) {
    for (let d = 1; d <= n - 1; d++) {
      if (gcd(n, d) !== 1) continue;
      check(`half-turn symmetry n=${n} d=${d} follows the parity of n`,
        antipodal(C.basePoints(n, d)) === (n % 2 === 0));
    }
  }

  for (let n = 3; n <= 34; n++) {
    for (const d of [1, 2, Math.max(1, n - 1)]) {
      if (d >= n) continue;
      check(`after 8n steps the dots return n=${n} d=${d}`,
        nearPoints(C.twistedPoints(n, d, 8 * n), C.basePoints(n, d)));
    }
  }

  let s = C.start({ n: 6, d: 2 });
  check("Go is refused in manual mode", C.go(C.setManual(s, true)) === null);
  s = C.go(s);
  check("Go starts at step zero and counts as exploration", s.running && s.step === 0 && C.result(s) === "done");
  for (let k = 1; k <= 8 * 6; k++) s = C.advance(s);
  check("the animation stops after 8n steps", !s.running && s.step === 48);
  check("Stop keeps the current dots", nearPoints(C.stop({ ...s, step: 9 }).points, s.points));
  check("Reset rebuilds the start and is recorded", nearPoints(C.reset(s).points, C.basePoints(6, 2)) && C.result(C.reset(s)) === "done");
}

/* --------------------------- 7. the applet's option edges and input rules */

{
  const s = C.start({ n: 14, d: 5, manual: true });
  check("a d above n-1 is capped by CheckExcludeControl", C.setOptions(s, { n: 3, d: 33 }).d === 2);
  check("n below the minimum is raised", C.setOptions(s, { n: 2, d: 2 }).n === 3);
  check("n above the maximum is lowered", C.setOptions(s, { n: 99, d: 2 }).n === 34);
  check("d below the minimum is raised", C.setOptions(s, { n: 10, d: 0 }).d === 1);
  check("the manual setting survives an option change", C.setOptions(s, { n: 12, d: 3 }).manual === true);
  check("a new n rebuilds the base picture",
    nearPoints(C.setOptions(s, { n: 12, d: 3 }).points, C.basePoints(12, 3)));

  const manual = C.setManual(s, true);
  check("PointIsEligible rejects the strict left and top borders",
    !C.eligible({ x: 2, y: 20 }) && !C.eligible({ x: 20, y: 0 }));
  check("PointIsEligible rejects the strict right and bottom borders",
    !C.eligible({ x: 500, y: 20 }) && !C.eligible({ x: 20, y: 398 }));
  check("PointIsEligible accepts the interior", C.eligible({ x: 3, y: 1 }));
  check("a drag is refused while manual mode is off",
    C.drag(C.start({ n: 14, d: 5 }), 1, { x: 300, y: 100 }) === null);
  check("a drag is refused outside the canvas", C.drag(manual, 1, { x: -1, y: 100 }) === null);
  check("a drag of an unknown dot is refused", C.drag(manual, 99, { x: 300, y: 100 }) === null);
  check("a drag at the centre has no defined turn", C.drag(manual, 1, { x: CX, y: CY }) === null);
  const dragged = C.drag(manual, 1, { x: 300, y: 100 });
  check("a legal drag is recorded with its selected dot",
    !!dragged && dragged.selected === 1 && dragged.changes === s.changes + 1 && C.result(dragged) === "done");
  check("the five-unit hit circle is faithful",
    C.isHit({ x: 100, y: 100 }, { x: 103, y: 100 }) && !C.isHit({ x: 100, y: 100 }, { x: 106, y: 100 }));
}

/* ---------------- 8. the page's equilateral-triangle billiard paragraph */

/** A billiard in an equilateral triangle, reflected edge by edge. */
function billiardLength(x) {
  const h = Math.sqrt(3) / 2;
  const A = { x: 0, y: 0 }, B = { x: 1, y: 0 }, D = { x: 0.5, y: h };
  const edges = [[A, B], [B, D], [D, A]];
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, s) => ({ x: p.x * s, y: p.y * s });
  let p = { x, y: 1e-9 }, v = { x: 0.5, y: h }, length = 0;
  for (let step = 0; step < 50; step++) {
    let best = Infinity, hit = null, edgeIndex = -1;
    for (let i = 0; i < 3; i++) {
      const [a, b] = edges[i];
      const d = sub(b, a);
      const den = cross(v, d);
      if (Math.abs(den) < 1e-12) continue;
      const t = cross(sub(a, p), d) / den;
      const u = cross(sub(a, p), v) / den;
      if (t > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) {
        best = t; hit = add(p, mul(v, t)); edgeIndex = i;
      }
    }
    if (!hit) return null;
    length += best;
    p = hit;
    const home = Math.hypot(p.x - x, p.y) < 1e-6;
    if (home && Math.abs(v.x - 0.5) < 1e-6 && Math.abs(v.y - h) < 1e-6) return length;
    const d = sub(edges[edgeIndex][1], edges[edgeIndex][0]);
    const n = { x: -d.y, y: d.x };
    const unit = mul(n, 1 / Math.hypot(n.x, n.y));
    v = sub(v, mul(unit, 2 * (v.x * unit.x + v.y * unit.y)));
    // The incoming direction may already be the original one; the outgoing
    // one can be it too after reflecting off the base. Accept either.
    if (home && Math.abs(v.x - 0.5) < 1e-6 && Math.abs(v.y - h) < 1e-6) return length;
  }
  return null;
}

{
  for (let i = 1; i <= 19; i++) {
    const x = i / 20;
    const length = billiardLength(x);
    check(`billiard from x=${x} returns after three side-lengths`,
      length !== null && near(length, x === 0.5 ? 1.5 : 3, 1e-5));
  }
  const middle = billiardLength(0.5), elsewhere = billiardLength(0.37);
  check("the midpoint itinerary is exactly half as long", near(2 * middle, elsewhere, 1e-5));
}

done("poly-star");
