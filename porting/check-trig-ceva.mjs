#!/usr/bin/env node
"use strict";

/*
 * Logic test for trig-ceva/trig-ceva-core.js.
 *
 *   node porting/check-trig-ceva.mjs
 *
 * Checked: the classic 18-gon start and the applet's range (10..36 sides);
 * the core's signed angles and Ceva product against two independent
 * transcriptions — atan2 angles for every distinct triple on every N-gon,
 * and the Java-literal GeoSDoub formulas for DiscreteCircle.Align — plus
 * the product against plain line geometry, exhaustively over all
 * distinct-index configurations for n=10 (151,200) and on samples for the
 * other sizes. Page claims: the sin20·sin50·sin70 identity, the classic
 * configuration's six vertex angles, the two Langley-style answers (30°
 * and 70°), and that the classic degrees, snapped to each N-gon, are
 * concurrent only for N=18 and N=36. Coincident points never pass.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("trig-ceva/trig-ceva-core.js", "TrigCevaCore");
const DEG = Math.PI / 180;
const pt = (deg) => ({ x: Math.cos(deg * DEG), y: Math.sin(deg * DEG) });
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

/* ------------------------- independent transcriptions (tests only) */

/* Signed angle by atan2 of cross and dot — a different algorithm from the
 * core's law-of-cosines GeoSDoub transcription. */
function atan2Angle(a, b, c) {
  const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
  return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
}
function atan2Product(p) {
  const fix = (v) => (v === 0 ? 1 : v);
  let a1 = fix(atan2Angle(p[0], p[1], p[4]));
  let a2 = fix(atan2Angle(p[4], p[5], p[2]));
  let a3 = fix(atan2Angle(p[2], p[3], p[0]));
  let v = 1;
  v *= Math.sin(atan2Angle(p[0], p[2], p[1]));
  v /= Math.sin(a1);
  v *= Math.sin(atan2Angle(p[4], p[0], p[5]));
  v /= Math.sin(a2);
  v *= Math.sin(atan2Angle(p[2], p[4], p[3]));
  v /= Math.sin(a3);
  return v;
}

/* GeoSDoub.ComputeSignedAngle written straight from the bytecode again,
 * including its dead guard (it squares b-a with itself, never < 0). */
function javaSq(p, q) { const dx = p.x - q.x, dy = p.y - q.y; return dx * dx + dy * dy; }
function javaSignedAngle(a, b, c) {
  const cos = (javaSq(a, b) + javaSq(a, c) - javaSq(b, c)) / 2 /
    Math.sqrt(javaSq(a, b)) / Math.sqrt(javaSq(a, c));
  const ori = (c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y) > 0 ? 1 : -1;
  const ang = Math.acos(cos);
  if (ang > 0.99) {
    const self = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
    if (self < 0) return Math.PI;
  }
  return ori === 1 ? ang : -ang;
}
/* DiscreteCircle.Align: signed angle at the centre from the east point,
 * normalised to [0, 2pi), then (deg + grade/2)/grade truncated. */
function javaAlign(deg, n) {
  const center = { x: 0, y: 0 };
  const east = { x: 1, y: 0 };
  const p = pt(deg);
  let ang = javaSignedAngle(center, east, p);
  if (ang < 0) ang += 2 * Math.PI;
  const d = (180 * ang) / Math.PI;
  const grade = 360 / n;
  return Math.trunc((d + grade / 2) / grade) % n;
}

/* Plain geometry: where lines (a,b) and (c,d) cross, and the distance
 * from a point to the line through e,f. */
function lineX(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  return { x: a.x + rx * t, y: a.y + ry * t };
}
function resid(p) {
  const q = lineX(p[0], p[1], p[2], p[3]);
  if (!q) return null;
  const a = p[4], b = p[5];
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) / len;
}
function unsignedDeg(u, v, w) {
  const a = { x: u.x - v.x, y: u.y - v.y }, b = { x: w.x - v.x, y: w.y - v.y };
  const cos = (a.x * b.x + a.y * b.y) / Math.hypot(a.x, a.y) / Math.hypot(b.x, b.y);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}
function rayHit(o, dirv, q, qdir) {
  return lineX(o, { x: o.x + dirv.x, y: o.y + dirv.y }, q, { x: q.x + qdir.x, y: q.y + qdir.y });
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("default is the classic 18-gon", s, { n: 18, idx: [14, 9, 6, 12, 2, 11] });
  equal("classic indices are the applet degrees / 20", s.idx,
    C.CLASSIC_DEGREES.map((d) => (d / 20) % 18));
  check("the classic configuration passes Ceva's test", C.concurrent(s));
  check("its product is 1 to a hair", close(C.cevaProduct(s), 1, 1e-12),
    `product=${C.cevaProduct(s)}`);
  equal('result is "done" for the classic start', C.result(s), "done");
  const moved = C.withIndex(s, 1, s.idx[1] + 1);
  equal("moving one cevian end breaks the concurrency", C.result(moved), null);
  check("withIndex does not change the old position",
    s.idx[1] === 9 && moved.idx[1] === 10 && moved.idx[0] === s.idx[0]);
  equal("withIndex wraps marks modulo n", C.withIndex(s, 0, -1).idx[0], 17);
  equal("withIndex wraps past the top too", C.withIndex(s, 0, 18).idx[0], 0);
  equal("an unknown point leaves the position alone", C.withIndex(s, 9, 3).idx, s.idx);
  equal("n is clamped below at 10", C.start({ n: 3 }).n, 10);
  equal("n is clamped above at 36", C.start({ n: 400 }).n, 36);
  equal("a non-numeric n falls back to 18", C.start({ n: "x" }).n, 18);
  const seq = [0, 0.5, 0.999, 0.1, 0.2, 0.3];
  let i = 0;
  equal("other sizes start from random marks (stubbed)",
    C.start({ n: 10, rand: () => seq[i++] }).idx, [0, 5, 9, 1, 2, 3]);
  equal("explicit indices are canonicalised",
    C.start({ n: 12, indices: [0, 13, -1, 24, 5, 6] }).idx, [0, 1, 11, 0, 5, 6]);
  check("unitPoints puts six points on the unit circle",
    C.unitPoints(s).every((p) => close(Math.hypot(p.x, p.y), 1, 1e-12)));
}

/* ----------------------------------- 2. signed angles, core vs atan2 */
/* Every distinct triple on every N-gon, 10..36. */

{
  let compared = 0;
  let bad = "";
  for (let n = 10; n <= 36 && !bad; n++) {
    const st = { n, idx: Array.from({ length: n }, (_, k) => k) };
    const P = C.unitPoints(st);
    for (let a = 0; a < n && !bad; a++) {
      for (let b = 0; b < n && !bad; b++) {
        if (b === a) continue;
        for (let c = 0; c < n; c++) {
          if (c === a || c === b) continue;
          const core = C.signedAngle(P[a], P[b], P[c]);
          const alt = atan2Angle(P[a], P[b], P[c]);
          compared++;
          if (!close(Math.sin(core), Math.sin(alt), 1e-9) ||
              !close(Math.abs(core), Math.abs(alt), 1e-9)) {
            bad = `n=${n} triple=${a},${b},${c} core=${core} atan2=${alt}`;
          }
        }
      }
    }
  }
  check(`core signed angles match atan2 on ${compared} triples`, compared > 200000 && !bad, bad);
}

/* ------------------------- 3. products and line geometry, exhaustively */
/* All distinct-index configurations for n=10, then samples for 11..36. */

{
  let compared = 0;
  let geometric = 0;
  let bad = "";
  const n = 10;
  for (let a = 0; a < n && !bad; a++)
  for (let b = 0; b < n && !bad; b++) { if (b === a) continue;
  for (let c = 0; c < n && !bad; c++) { if (c === a || c === b) continue;
  for (let d = 0; d < n && !bad; d++) { if ([a, b, c].includes(d)) continue;
  for (let e = 0; e < n && !bad; e++) { if ([a, b, c, d].includes(e)) continue;
  for (let f = 0; f < n; f++) { if ([a, b, c, d, e].includes(f)) continue;
    const st = { n, idx: [a, b, c, d, e, f] };
    const p = C.unitPoints(st);
    const core = C.cevaProduct(st);
    const alt = atan2Product(p);
    compared++;
    if (!close(core, alt, 1e-9)) { bad = `idx=${st.idx} core=${core} atan2=${alt}`; break; }
    if (C.concurrent(st) !== (Math.abs(alt - 1) < C.TOL)) {
      bad = `idx=${st.idx} verdict disagrees core=${core} atan2=${alt}`; break;
    }
    const r = resid(p);
    if (r !== null && r < 1e-7) {
      geometric++;
      if (!C.concurrent(st)) { bad = `idx=${st.idx} lines meet (resid ${r}) but core product=${core}`; break; }
    }
  }}}}}
  check(`exhaustive n=10: core product matches atan2 on ${compared} configurations`,
    compared === 151200 && !bad, bad);
  check(`exhaustive n=10: ${geometric} geometrically concurrent configs all pass the core`,
    geometric > 100);

  const rand = rng(7645);
  let sampled = 0;
  let sampleBad = "";
  for (let nn = 11; nn <= 36 && !sampleBad; nn++) {
    for (let t = 0; t < 400; t++) {
      const pool = Array.from({ length: nn }, (_, k) => k);
      const idx = [];
      for (let j = 0; j < 6; j++) idx.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
      const st = { n: nn, idx };
      const p = C.unitPoints(st);
      const core = C.cevaProduct(st);
      const alt = atan2Product(p);
      sampled++;
      if (!close(core, alt, 1e-8 * Math.max(1, Math.abs(core)))) {
        sampleBad = `n=${nn} idx=${idx} core=${core} atan2=${alt}`; break;
      }
      const r = resid(p);
      if (r !== null && r < 1e-7 && !C.concurrent(st)) {
        sampleBad = `n=${nn} idx=${idx} lines meet but product=${core}`; break;
      }
    }
  }
  check(`samples for n=11..36: products match atan2 (${sampled} configs)`,
    sampled === 26 * 400 && !sampleBad, sampleBad);
}

/* ------------------------------------------------- 4. Align, transcribed */

{
  let compared = 0;
  let bad = "";
  for (let n = 10; n <= 36 && !bad; n++) {
    for (let d = 0; d < 360 && !bad; d += 0.41) {
      compared++;
      if (javaAlign(d, n) !== C.alignIndex(d, n)) {
        bad = `n=${n} deg=${d} java=${javaAlign(d, n)} core=${C.alignIndex(d, n)}`;
      }
    }
  }
  check(`alignIndex matches DiscreteCircle.Align on ${compared} angles`, compared > 20000 && !bad, bad);
  equal("align rounds 9.9° down to mark 0 (18-gon)", C.alignIndex(9.9, 18), 0);
  equal("align rounds 10° up to mark 1 (18-gon)", C.alignIndex(10, 18), 1);
  equal("align sends 350° back to mark 0 (18-gon)", C.alignIndex(350, 18), 0);
  equal("align handles negative degrees", C.alignIndex(-10, 18), 0);
  equal("align handles degrees past 360", C.alignIndex(370, 18), 1);
}

/* ------------------------------------------------------- 5. page claims */

{
  const s20 = Math.sin(20 * DEG), s50 = Math.sin(50 * DEG), s70 = Math.sin(70 * DEG);
  const s30 = Math.sin(30 * DEG), s80 = Math.sin(80 * DEG);
  check("page identity sin20·sin50·sin70 = sin30·sin30·sin80",
    close(s20 * s50 * s70, s30 * s30 * s80, 1e-12),
    `${s20 * s50 * s70} vs ${s30 * s30 * s80}`);

  const p = C.unitPoints(C.start());
  const triples = [
    ["BAD", 0, 2, 1, 30], ["DAC", 0, 1, 4, -70],
    ["ACF", 4, 0, 5, -30], ["FCB", 4, 5, 2, -50],
    ["CBE", 2, 4, 3, -80], ["EBA", 2, 3, 0, 20],
  ];
  for (const [name, a, b, c, want] of triples) {
    const got = (C.signedAngle(p[a], p[b], p[c]) * 180) / Math.PI;
    check(`classic signed angle ${name} is ${want}°`, close(got, want, 1e-9), `${got}`);
  }

  /* The classic degrees snapped onto each N-gon: concurrent only at 18, 36. */
  let bad = "";
  for (let n = 10; n <= 36 && !bad; n++) {
    const idx = C.CLASSIC_DEGREES.map((d) => C.alignIndex(d, n));
    const st = { n, idx };
    const want = n === 18 || n === 36;
    if (C.concurrent(st) !== want) bad = `n=${n} idx=${idx} product=${C.cevaProduct(st)}`;
    if (want) {
      const r = resid(C.unitPoints(st));
      if (!(r !== null && r < 1e-9)) bad = `n=${n} should meet geometrically, resid=${r}`;
    }
  }
  check("classic degrees are concurrent only for N=18 and N=36", !bad, bad);

  /* Langley-style problem A: apex B=20°, CAD=60°, ACE=50° → ADE=30°. */
  {
    const A = { x: 0, y: 0 }, Cc = { x: 1, y: 0 };
    const B = { x: 0.5, y: 0.5 * Math.tan(80 * DEG) };
    const Dp = rayHit(A, pt(60), B, { x: Cc.x - B.x, y: Cc.y - B.y });
    const E = rayHit(Cc, { x: -Math.cos(50 * DEG), y: Math.sin(50 * DEG) }, A, { x: B.x - A.x, y: B.y - A.y });
    check("problem A premises: angle B is 20°", close(unsignedDeg(A, B, Cc), 20, 1e-9));
    check("problem A premises: CAD=60° and ACE=50°",
      close(unsignedDeg(Cc, A, Dp), 60, 1e-9) && close(unsignedDeg(A, Cc, E), 50, 1e-9));
    check("problem A answer: angle ADE is 30°", close(unsignedDeg(A, Dp, E), 30, 1e-9),
      `${unsignedDeg(A, Dp, E)}`);
  }

  /* Langley-style problem B: apex B=80°, MAC=30°, MCA=10° → BMC=70°. */
  {
    const A = { x: 0, y: 0 }, Cc = { x: 1, y: 0 };
    const B = { x: 0.5, y: 0.5 * Math.tan(50 * DEG) };
    const M = rayHit(A, pt(30), Cc, { x: -Math.cos(10 * DEG), y: Math.sin(10 * DEG) });
    check("problem B premises: angle B is 80°", close(unsignedDeg(A, B, Cc), 80, 1e-9));
    check("problem B premises: MAC=30° and MCA=10°",
      close(unsignedDeg(M, A, Cc), 30, 1e-9) && close(unsignedDeg(M, Cc, A), 10, 1e-9));
    check("problem B answer: angle BMC is 70°", close(unsignedDeg(B, M, Cc), 70, 1e-9),
      `${unsignedDeg(B, M, Cc)}`);
  }
}

/* ------------------------------------------------------- 6. edge cases */

{
  const rand = rng(99);
  let bad = "";
  let tried = 0;
  let lucky = 0;
  for (let t = 0; t < 20000 && !bad; t++) {
    const n = 10 + Math.floor(rand() * 27);
    const idx = Array.from({ length: 6 }, () => Math.floor(rand() * n));
    /* A vertex (0, 2 or 4) sharing its mark makes an angle undefined. */
    const vertexHit = [0, 2, 4].some((v) => idx.some((k, j) => j !== v && k === idx[v]));
    if (!vertexHit) continue;
    tried++;
    const st = { n, idx };
    if (C.concurrent(st)) {
      /* Rare and always degenerate, faithful to the applet: either a
       * denominator angle is exactly 0 (CevaCheck replaces it with
       * 1 radian and the product lands in tolerance by luck), or a
       * numerator angle is ~0 because two chord lines have collapsed
       * onto one another. A vertex collision always forces one of the
       * six angles to be zero or a hair from it. */
      lucky++;
      const p = C.unitPoints(st);
      const six = [[0, 2, 1], [0, 1, 4], [4, 0, 5], [4, 5, 2], [2, 4, 3], [2, 3, 0]]
        .map(([a, b, c]) => C.signedAngle(p[a], p[b], p[c]));
      const dens = [six[1], six[3], six[5]];
      const degenerate = dens.some((v) => v === 0) ||
        [six[0], six[2], six[4]].some((v) => Math.abs(Math.sin(v)) < 1e-6);
      if (!degenerate) {
        bad = `n=${n} idx=${idx} passed a vertex collision with no degenerate angle`;
      }
    }
  }
  check(`vertex collisions pass only via the zero-angle fix (${lucky} of ${tried} sampled)`,
    tried > 500 && !bad, bad);

  /* But if the three cevian ends share one mark, the lines really do
   * meet at that mark, and the product is honestly 1. */
  let sharedBad = "";
  for (let n = 10; n <= 36 && !sharedBad; n++) {
    const st = { n, idx: [0, 3 % n, 1, 3 % n, 2, 3 % n] };
    if (!C.concurrent(st)) sharedBad = `n=${n} product=${C.cevaProduct(st)}`;
  }
  check("three cevian ends on one mark meet there and pass", !sharedBad, sharedBad);

  const s = C.start();
  const ip = C.intersectionPoint(s);
  const pp = C.unitPoints(s);
  const onLine = (q, a, b) =>
    Math.abs((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) /
    Math.hypot(b.x - a.x, b.y - a.y);
  check("the core's intersection lies on all three cevians",
    Boolean(ip) && onLine(ip, pp[0], pp[1]) < 1e-9 &&
    onLine(ip, pp[2], pp[3]) < 1e-9 && onLine(ip, pp[4], pp[5]) < 1e-9);
}

done("trig-ceva");
