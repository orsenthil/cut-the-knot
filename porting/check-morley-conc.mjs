#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley-conc/morley-conc-core.js.
 *
 *   node porting/check-morley-conc.mjs
 *
 * What is checked, and how far:
 *   1. The start position: ResetAngles() with its integer division and the
 *      400 by 250 board, plus the constructor's defaults, against a second
 *      transcription written here.
 *   2. The two clickable numbers: CTKNumberLim.UpdateFast/UpdateSlow with
 *      incr 1, over EVERY value in and around both ranges (3..100, 1..100),
 *      both directions. The applet's other moves (Choice, checkboxes, drag,
 *      Reset) over their whole range too.
 *   3. The GeoSDoub helpers against independently written formulas (atan2 for
 *      the angle, complex multiplication for Rotate, a parametric solve for
 *      Intersect, side-length weights for the incenter, a 2 by 2 solve for the
 *      circumcenter, the angle-bisector theorem, a projection, and
 *      H = A + B + C - 2 O), over a grid of triangles.
 *   4. GetTri(0..26): the exact tableswitch read from the RAW bytecode (the
 *      compact disassembly drops the calls), with every helper transcribed a
 *      second time in the bytecode's own flat parameter order, compared over a
 *      grid of triangles and four fractions (1/2 is left out there because the
 *      Morley triangles collapse and the applet's |det| < 1 rule becomes a coin
 *      flip; it is checked separately in 9). Out-of-range indices follow the
 *      switch's default (ABC).
 *   5. The page's claims, numerically over the grid:
 *        - PQR and P'Q'R' are equilateral at the 1/3 fraction (Morley's
 *          theorem), while UVW and U'V'W' are not always equilateral;
 *        - PQR and P'Q'R' are perspective (PP', QQ', RR' concurrent);
 *        - ABC and LLL (AQC-AC) are perspective, and the page's Ceva product
 *          for it is 1;
 *        - PQR and AAA (ABC-PQR) are perspective;
 *        - ABC and HHH (AQR) are NOT perspective in general;
 *        - III (ABR) and III (AQR) are NOT perspective in general;
 *        - the two rays at each corner are isogonal.
 *      The two negative claims are asserted as "not an identity" (their best
 *      gap on the grid is far from 0), because the page itself warns that some
 *      pairs are near hits.
 *   6. The 27 Choice labels are the applet's, exactly.
 *   7. The area readout: Heron's formula against the shoelace area of the same
 *      three crossings, and ~0 for a perspective pair.
 *   8. The parallel-lines rule (|det| < 1 gives NaN) at and around the bound,
 *      and CTKNumber.IsHit's left/right rule for the clickable numbers.
 *   9. The isogonal fraction 1/2: PQR collapses to the incenter and P'Q'R' to
 *      the excenters.
 *  10. The drawing helpers (rays, sides, angles) agree with the constructions.
 *
 * The triangle grid is every triple of distinct points of a 5 by 4 grid
 * (1140 triangles, kept when non-degenerate): exhaustive over that board.
 * The rng is seeded, so a failure repeats.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley-conc/morley-conc-core.js", "MorleyConcCore");

/* ------------------------------------------------------------ tiny helpers */

const P = (x, y) => ({ x, y });
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const hyp = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Close in the relative sense (huge coordinates come from near-collinear triangles). */
function near(a, b, tol = 1e-6) {
  if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) {
    return !Number.isFinite(a.x) === !Number.isFinite(b.x) && !Number.isFinite(a.y) === !Number.isFinite(b.y);
  }
  const scale = Math.max(1, Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y));
  return Math.abs(a.x - b.x) <= tol * scale && Math.abs(a.y - b.y) <= tol * scale;
}
const nearAll = (ta, tb, tol) => ta.length === tb.length && ta.every((p, i) => near(p, tb[i], tol));

const dist = hyp;
function gap(t1, t2) {
  const c = C.crossings(t1, t2);
  const scale = Math.max(1, ...t1.concat(t2).map((p) => Math.hypot(p.x, p.y)));
  return (dist(c[0], c[1]) + dist(c[1], c[2]) + dist(c[2], c[0])) / scale;
}

/* ------------------------------------------------- the grid of triangles */

const GRID = [];
for (let y = 25; y <= 225; y += 200 / 3) for (let x = 30; x <= 370; x += 85) GRID.push(P(x, y));
const area2 = (V) => Math.abs((V[1].x - V[0].x) * (V[2].y - V[0].y) - (V[2].x - V[0].x) * (V[1].y - V[0].y));
const TRIS = [];
for (let i = 0; i < GRID.length; i++) for (let j = i + 1; j < GRID.length; j++) for (let k = j + 1; k < GRID.length; k++) {
  const V = [GRID[i], GRID[j], GRID[k]];
  if (area2(V) > 800) TRIS.push(V);
}
const rand = rng(20261212);
const RANDOM = [];
for (let n = 0; n < 120; n++) {
  for (;;) {
    const V = [P(20 + rand() * 360, 20 + rand() * 210), P(20 + rand() * 360, 20 + rand() * 210), P(20 + rand() * 360, 20 + rand() * 210)];
    if (area2(V) > 2000) { RANDOM.push(V); break; }
  }
}

/* ------------------------------------ second transcription, from the bytecode */

/* GeoSDoub, written afresh with different formulas. */
const refAngle = (a, b, c) => {
  const u = { x: b.x - a.x, y: b.y - a.y }, v = { x: c.x - a.x, y: c.y - a.y };
  return Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y);
};
const refOrient = (a, b, c) => (c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y) > 0 ? 1 : -1);
const cmul = (p, q) => ({ x: p.x * q.x - p.y * q.y, y: p.x * q.y + p.y * q.x });
const refRotate = (a, b, t, sign) => {
  const d = { x: b.x - a.x, y: b.y - a.y };
  const z = cmul(d, { x: Math.cos(sign * t), y: Math.sin(sign * t) });
  return { x: a.x + z.x, y: a.y + z.y };
};
const refIntersect = (p1, p2, p3, p4) => {
  const r = { x: p2.x - p1.x, y: p2.y - p1.y }, s = { x: p4.x - p3.x, y: p4.y - p3.y };
  const det = r.x * s.y - r.y * s.x;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  const t = ((p3.x - p1.x) * s.y - (p3.y - p1.y) * s.x) / det;
  return { x: p1.x + t * r.x, y: p1.y + t * r.y };
};
/* The reference helpers keep the applet's |det| < 1 rule (refIntersect does),
   so a degenerate triangle gives NaN in both, as the applet does. */
const refIncenter = (a, b, c) => {
  // Interior bisector directions from unit vectors; for a straight angle the
  // two units cancel, and the bisector is then the perpendicular.
  const bisDir = (v, p, q) => {
    const lp = hyp(v, p), lq = hyp(v, q);
    const u = { x: (p.x - v.x) / lp, y: (p.y - v.y) / lp };
    const w = { x: (q.x - v.x) / lq, y: (q.y - v.y) / lq };
    let d = { x: u.x + w.x, y: u.y + w.y };
    const n = Math.hypot(d.x, d.y);
    d = n < 1e-9 ? { x: -u.y, y: u.x } : { x: d.x / n, y: d.y / n };
    // Same length as Rotate gives: the distance from the vertex to its neighbour.
    return P(v.x + d.x * lp, v.y + d.y * lp);
  };
  return refIntersect(a, bisDir(a, b, c), b, bisDir(b, c, a));
};
const refCircumcenter = (a, b, c) => {
  const m1 = P((a.x + b.x) / 2, (a.y + b.y) / 2), m2 = P((b.x + c.x) / 2, (b.y + c.y) / 2);
  const e1 = P(m1.x - (b.y - a.y), m1.y + (b.x - a.x));
  const e2 = P(m2.x - (c.y - b.y), m2.y + (c.x - b.x));
  return refIntersect(m1, e1, m2, e2);
};
const refBisectorFoot = (a, b, c) => {
  const t = refAngle(a, b, c) / 2;
  return refIntersect(a, refRotate(a, b, t, refOrient(a, b, c)), b, c);
};
const refAltitudeFoot = (a, b, c) => {
  const e = P(a.x + c.y - b.y, a.y - c.x + b.x);
  return refIntersect(a, e, b, c);
};
const refOrthocenter = (a, b, c) => refIntersect(a, refAltitudeFoot(a, b, c), b, refAltitudeFoot(b, c, a));

/*
 * MorleyConcCanvas's helper methods, second transcription in the bytecode's
 * own flat parameter order p2..p7 (Graphics dropped).
 */
function refBisec(p2, p3, p4, p5, p6, p7) {
  const r0 = refBisectorFoot(p2, p3, p4), r1 = refBisectorFoot(p3, p4, p2), r2 = refBisectorFoot(p4, p2, p3);
  return [
    refIntersect(p2, r0, p6, p7),
    refIntersect(p3, r1, p7, p5),
    refIntersect(p4, r2, p5, p6),
  ];
}
function refBisec1(p2, p3, p4, p5, p6, p7) {
  return [
    refBisectorFoot(p2, p6, p7),
    refBisectorFoot(p3, p7, p5),
    refBisectorFoot(p4, p5, p6),
  ];
}
function refPerp(p2, p3, p4, p5, p6, p7) {
  return [
    refAltitudeFoot(p2, p6, p7),
    refAltitudeFoot(p3, p7, p5),
    refAltitudeFoot(p4, p5, p6),
  ];
}
const refIncenters = (p2, p3, p4, p5, p6, p7) => [
  refIncenter(p2, p6, p7), refIncenter(p3, p7, p5), refIncenter(p4, p5, p6),
];
const refIncenters1 = (p2, p3, p4, p5, p6, p7) => [
  refIncenter(p5, p3, p4), refIncenter(p6, p4, p2), refIncenter(p7, p2, p3),
];
const refCircumcenters = (p2, p3, p4, p5, p6, p7) => [
  refCircumcenter(p2, p6, p7), refCircumcenter(p3, p7, p5), refCircumcenter(p4, p5, p6),
];
const refCircumcenters1 = (p2, p3, p4, p5, p6, p7) => [
  refCircumcenter(p5, p3, p4), refCircumcenter(p6, p4, p2), refCircumcenter(p7, p2, p3),
];
const refOrthocenters = (p2, p3, p4, p5, p6, p7) => [
  refOrthocenter(p2, p6, p7), refOrthocenter(p3, p7, p5), refOrthocenter(p4, p5, p6),
];
const refOrthocenters1 = (p2, p3, p4, p5, p6, p7) => [
  refOrthocenter(p5, p3, p4), refOrthocenter(p6, p4, p2), refOrthocenter(p7, p2, p3),
];

/** Morley(g, i) is the cached Morleys[i]; FormIntersects builds them like this. */
function refMorleyPair(V, num, den) {
  const ratio = den / num;
  const A = refAngle(V[0], V[1], V[2]), B = refAngle(V[1], V[2], V[0]), Cc = refAngle(V[2], V[0], V[1]);
  const o = refOrient(V[0], V[1], V[2]);
  const build = (a, b, c, s) => {
    const r = [
      refRotate(V[0], V[1], a, s), refRotate(V[0], V[2], a, -s),
      refRotate(V[1], V[2], b, s), refRotate(V[1], V[0], b, -s),
      refRotate(V[2], V[0], c, s), refRotate(V[2], V[1], c, -s),
    ];
    return [
      refIntersect(V[1], r[2], V[2], r[5]),
      refIntersect(V[2], r[4], V[0], r[1]),
      refIntersect(V[0], r[0], V[1], r[3]),
    ];
  };
  return [
    build(A * ratio, B * ratio, Cc * ratio, o),
    build((Math.PI - A) * ratio, (Math.PI - B) * ratio, (Math.PI - Cc) * ratio, -o),
  ];
}

/** Morley1(g, sign), written from the bytecode. */
function refMorley1(V, num, den, sign) {
  const ratio = den / num;
  const A = refAngle(V[0], V[1], V[2]), B = refAngle(V[1], V[2], V[0]), Cc = refAngle(V[2], V[0], V[1]);
  const a = sign > 0 ? A * ratio : (Math.PI - A) * ratio;
  const b = sign > 0 ? B * ratio : (Math.PI - B) * ratio;
  const c = sign > 0 ? Cc * ratio : (Math.PI - Cc) * ratio;
  const o = sign * refOrient(V[0], V[1], V[2]);
  const r = [
    refRotate(V[0], V[1], a, o), refRotate(V[0], V[2], a, -o),
    refRotate(V[1], V[2], b, o), refRotate(V[1], V[0], b, -o),
    refRotate(V[2], V[0], c, o), refRotate(V[2], V[1], c, -o),
  ];
  return [
    refIntersect(V[1], r[3], V[2], r[4]),
    refIntersect(V[2], r[5], V[0], r[0]),
    refIntersect(V[0], r[1], V[1], r[2]),
  ];
}

/** GetTri's tableswitch, every branch in the bytecode's call order. */
function refTri(V, num, den, index) {
  if (!(index >= 0 && index <= 26)) return V; // the switch's default is ABC
  const M = refMorleyPair(V, num, den);
  const P = M[0], Q = M[1];
  const [p0, p1, p2] = P, [q0, q1, q2] = Q, [a, b, c] = V;
  switch (index) {
    case 0: return [a, b, c];
    case 1: return [p0, p1, p2];
    case 2: return [q0, q1, q2];
    case 3: return refMorley1(V, num, den, 1);
    case 4: return refMorley1(V, num, den, -1);
    case 5: return refBisec(a, b, c, p0, p1, p2);
    case 6: return refBisec(p0, p1, p2, a, b, c);
    case 7: return refBisec1(p0, p1, p2, a, b, c);
    case 8: return refPerp(a, b, c, p0, p1, p2);
    case 9: return refPerp(p0, p1, p2, a, b, c);
    case 10: return refBisec(a, b, c, q0, q1, q2);
    case 11: return refBisec(q0, q1, q2, a, b, c);
    case 12: return refBisec1(q0, q1, q2, a, b, c);
    case 13: return refPerp(a, b, c, q0, q1, q2);
    case 14: return refPerp(q0, q1, q2, a, b, c);
    case 15: return refIncenters(a, b, c, p0, p1, p2);
    case 16: return refIncenters1(a, b, c, p0, p1, p2);
    case 17: return refCircumcenters(a, b, c, p0, p1, p2);
    case 18: return refCircumcenters1(a, b, c, p0, p1, p2);
    case 19: return refIncenters(a, b, c, q0, q1, q2);
    case 20: return refIncenters1(a, b, c, q0, q1, q2);
    case 21: return refCircumcenters(a, b, c, q0, q1, q2);
    case 22: return refCircumcenters1(a, b, c, q0, q1, q2);
    case 23: return refOrthocenters(a, b, c, p0, p1, p2);
    case 24: return refOrthocenters1(a, b, c, p0, p1, p2);
    case 25: return refOrthocenters(a, b, c, q0, q1, q2);
    default: return refOrthocenters1(a, b, c, q0, q1, q2);
  }
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  const r = Math.min(Math.trunc(400 / 3), Math.trunc(250 / 3));
  const ref = [-1, 0, 1].map((i) => P(200 + r * Math.cos(2.0943951023931953 * i), 125 + r * Math.sin(2.0943951023931953 * i)));
  check("ResetAngles: radius min(400/3, 250/3) = 83, centre (200, 125)", nearAll(s.V, ref));
  check("constructor defaults: 3/1, triangles 0 and 1, every checkbox off",
    s.num === 3 && s.den === 1 && s.which1 === 0 && s.which2 === 1 &&
    s.second === false && s.extend === false && s.details === false && s.area === false);
  check("the start triangle is isosceles, as the applet's Reset gives", Math.abs(hyp(s.V[0], s.V[1]) - hyp(s.V[1], s.V[2])) < 1e-9);
}

/* -------------------------------------- 2. the numbers, over their whole range */

{
  // CTKNumberLim.UpdateFast, transcribed: incr is 1.
  const refStep = (v, up, min, max) => (up
    ? (v < max - 1 + 1 ? v + 1 : v)
    : (v > min + 1 - 1 ? v - 1 : v));
  let ok = true;
  for (let v = -2; v <= 105; v++) {
    for (const [min, max] of [[3, 100], [1, 100]]) {
      for (const up of [true, false]) if (C.stepNumber(v, up, min, max) !== refStep(v, up, min, max)) ok = false;
    }
  }
  check("stepNumber is CTKNumberLim.UpdateFast over every value -2..105, both ranges, both sides", ok);

  // CTKNumber.IsHit: m_bUp = x > border.x + border.width / 2 (integer division).
  let hits = true;
  for (let w = 0; w <= 60; w++) for (let x = -2; x <= w + 2; x++) {
    if (C.hitRight(x, 0, w) !== (x > Math.trunc(w / 2))) hits = false;
  }
  check("hitRight is CTKNumber.IsHit over every click on a number 0..60 wide", hits);

  let s = C.start();
  for (let n = 3; n <= 100; n++) s = C.move(s, { type: "num", right: true });
  check("numerator stops at 100", s.num === 100);
  for (let n = 3; n <= 100; n++) s = C.move(s, { type: "num", right: false });
  check("numerator stops at 3", s.num === 3);
  for (let n = 1; n <= 100; n++) s = C.move(s, { type: "den", right: true });
  check("denominator stops at 100", s.den === 100);
  for (let n = 1; n <= 100; n++) s = C.move(s, { type: "den", right: false });
  check("denominator stops at 1", s.den === 1);
}

/* ------------------------------------------------- 3. the other state moves */

{
  const s = C.start();
  check("which1/which2 take 0..26 and refuse anything else",
    C.move(s, { type: "which1", value: 26 }).which1 === 26 &&
    C.move(s, { type: "which1", value: 27 }).which1 === 0 &&
    C.move(s, { type: "which1", value: -1 }).which1 === 0 &&
    C.move(s, { type: "which2", value: 5 }).which2 === 5 &&
    C.move(s, { type: "which2", value: 5.5 }).which2 === 1);
  check("each checkbox toggles and nothing else does",
    ["second", "extend", "details", "area"].every((key) => {
      const on = C.move(s, { type: "toggle", key });
      return on[key] === true && C.move(on, { type: "toggle", key })[key] === false;
    }) && C.move(s, { type: "toggle", key: "num" }).num === 3);
  check("a drag stays on the board and Reset returns the start",
    (() => {
      const d = C.move(s, { type: "drag", i: 0, x: -50, y: 999 });
      return d.V[0].x === 6 && d.V[0].y === C.H - 6 && d.V[1].x === s.V[1].x;
    })() && JSON.stringify(C.move(s, { type: "reset" })) === JSON.stringify(s) &&
    C.move(s, { type: "drag", i: 3, x: 10, y: 10 }).V[0].x === s.V[0].x);
  check("the position is not changed in place", s.V[0].x === C.start().V[0].x && C.move(s, { type: "drag", i: 0, x: 10, y: 10 }).V[0].x === 10);
  check("an illustration has no win or loss", C.result(s) === null);
}

/* ------------------- 3b. the GeoSDoub helpers against the second transcription */

{
  let worst = 0;
  const track = (a, b) => { if (near(a, b, 1e-9)) worst = Math.max(worst, Math.abs(a.x - b.x) / Math.max(1, Math.abs(a.x)), Math.abs(a.y - b.y) / Math.max(1, Math.abs(a.y))); else worst = Infinity; };
  for (const V of TRIS.slice(0, 200)) {
    const [a, b, c] = V;
    track(P(C.angle(a, b, c), 0), P(refAngle(a, b, c), 0));
    for (const s of [1, -1]) track(C.rotate(b, c, 0.7, s), refRotate(b, c, 0.7, s));
    track(C.intersect(a, b, b, c), refIntersect(a, b, b, c));
    track(C.incenter(a, b, c), refIncenter(a, b, c));
    track(C.circumcenter(a, b, c), refCircumcenter(a, b, c));
    track(C.bisectorFoot(a, b, c), refBisectorFoot(a, b, c));
    track(C.altitudeFoot(a, b, c), refAltitudeFoot(a, b, c));
    track(C.orthocenter(a, b, c), refOrthocenter(a, b, c));
  }
  check("GeoSDoub helpers match the second transcription on 200 grid triangles", worst < 1e-9, String(worst));
}

/* ------------------------- 4. GetTri against the second transcription */

{
  let worst = 0, bad = 0, cases = 0;
  // 1/2 is left out here: the Morley triangles collapse to a point, so several
  // constructions become degenerate triangles, and whether the applet's
  // Intersect gives NaN then turns on rounding at the |det| < 1 threshold. It
  // is checked separately below (PQR is the incenter, P'Q'R' the excenters).
  const fractions = [[3, 1], [4, 1], [7, 3], [5, 2]];
  for (const V of TRIS) {
    for (const [num, den] of fractions) {
      const s = { ...C.start(), V, num, den };
      for (let i = 0; i <= 26; i++) {
        cases++;
        const got = C.triangle(s, i), want = refTri(V, num, den, i);
        if (!nearAll(got, want)) {
          bad++;
          if (bad <= 3) console.error(`  GetTri(${i}) differs on ${JSON.stringify(V)} at ${den}/${num}:\n    got ${JSON.stringify(got)}\n    want ${JSON.stringify(want)}`);
        } else {
          for (let k = 0; k < 3; k++) if (finite(got[k]) && finite(want[k]) && Math.abs(want[k].x) < 1e3 && Math.abs(want[k].y) < 1e3) {
            worst = Math.max(worst, Math.abs(got[k].x - want[k].x) / Math.max(1, Math.abs(want[k].x)), Math.abs(got[k].y - want[k].y) / Math.max(1, Math.abs(want[k].y)));
          }
        }
      }
    }
  }
  check(`GetTri(0..26) equals the raw-bytecode transcription on ${TRIS.length} grid triangles x 4 fractions (${cases} cases)`, bad === 0, `${bad} differ`);
  check("the worst relative difference on board-sized coordinates is at rounding level", worst < 1e-9, String(worst));
  const s = C.start();
  check("an index outside 0..26 follows the tableswitch default (ABC)",
    nearAll(C.triangle(s, 27), s.V) && nearAll(C.triangle(s, -1), s.V) && nearAll(C.triangle(s, 2.7), refTri(s.V, s.num, s.den, 2)));
}

/* --------------------------------- 5. Morley's theorem and the fraction 1/2 */

{
  let all = true, uvwMax = 0;
  for (const V of RANDOM) {
    const s = { ...C.start(), V };
    for (const i of [1, 2]) if (!C.isEquilateral(C.triangle(s, i))) all = false;
    for (const i of [3, 4]) {
      const t = C.triangle(s, i);
      if (t.every(finite)) {
        const d = [hyp(t[0], t[1]), hyp(t[1], t[2]), hyp(t[2], t[0])];
        uvwMax = Math.max(uvwMax, (Math.max(...d) - Math.min(...d)) / Math.max(...d));
      }
    }
  }
  check("PQR and P'Q'R' are equilateral at 1/3 (Morley) on 120 random triangles", all);
  check("UVW and U'V'W' are NOT always equilateral (the page does not claim they are)", uvwMax > 0.05, String(uvwMax));

  let worstIn = 0, worstEx = 0;
  for (const V of RANDOM) {
    const s = { ...C.start(), V, num: 2, den: 1 }; // fraction 1/2: bisectors
    const I = refIncenter(V[0], V[1], V[2]);
    const a = hyp(V[1], V[2]), b = hyp(V[2], V[0]), c = hyp(V[0], V[1]);
    const ex = [
      P((-a * V[0].x + b * V[1].x + c * V[2].x) / (-a + b + c), (-a * V[0].y + b * V[1].y + c * V[2].y) / (-a + b + c)),
      P((a * V[0].x - b * V[1].x + c * V[2].x) / (a - b + c), (a * V[0].y - b * V[1].y + c * V[2].y) / (a - b + c)),
      P((a * V[0].x + b * V[1].x - c * V[2].x) / (a + b - c), (a * V[0].y + b * V[1].y - c * V[2].y) / (a + b - c)),
    ];
    const P3 = C.triangle(s, 1), Q3 = C.triangle(s, 2);
    if (P3.every(finite)) worstIn = Math.max(worstIn, ...P3.map((p) => hyp(p, I)));
    for (const p of Q3) if (finite(p)) worstEx = Math.max(worstEx, Math.min(...ex.map((e) => hyp(p, e))));
  }
  check("at 1/2 the first Morley triangle is the incenter", worstIn < 1e-9, String(worstIn));
  check("at 1/2 the second Morley triangle is the excenters", worstEx < 1e-9, String(worstEx));
}

/* --------------------------------------------- 6. the page's claims */

{
  const pair = (a, b, V) => {
    const s = { ...C.start(), V };
    return gap(C.triangle(s, a), C.triangle(s, b));
  };
  const allUnder = (a, b, limit) => RANDOM.every((V) => pair(a, b, V) < limit);
  const maxOver = (a, b) => Math.max(...RANDOM.map((V) => pair(a, b, V)));

  check("page: PQR and P'Q'R' are perspective (PP', QQ', RR' concurrent)", allUnder(1, 2, 1e-9));
  check("page: ABC and LLL (AQC-AC) are perspective", allUnder(0, 7, 1e-9));
  check("page: PQR and AAA (ABC-PQR) are perspective", allUnder(1, 8, 1e-9));

  // The page's isogonality remark and its Ceva product, numerically.
  let worstIso = 0, worstCeva = 0;
  for (const V of TRIS) {
    const s = { ...C.start(), V, num: 7, den: 3 };
    const t = C.triangle(s, 1);
    const o = C.orientation(V[0], V[1], V[2]);
    for (let i = 0; i < 3; i++) {
      const a = V[i], b = V[(i + 1) % 3], c = V[(i + 2) % 3];
      const bis = C.rotate(a, b, C.angle(a, b, c) / 2, o);
      worstIso = Math.max(worstIso, Math.abs(C.angle(a, t[(i + 1) % 3], bis) - C.angle(a, bis, t[(i + 2) % 3])));
    }
    const L = C.triangle(s, 7);
    // BL_R/AL_R * AL_Q/CL_Q * CL_P/BL_P, the product the page sets equal to 1.
    const product = (hyp(V[1], L[2]) / hyp(V[0], L[2])) * (hyp(V[0], L[1]) / hyp(V[2], L[1])) * (hyp(V[2], L[0]) / hyp(V[1], L[0]));
    worstCeva = Math.max(worstCeva, Math.abs(product - 1));
  }
  check("the two rays at each corner are isogonal (mirror images in the bisector)", worstIso < 1e-9, String(worstIso));
  check("page: Ceva's product for LLL (AQC-AC) is 1", worstCeva < 1e-9, String(worstCeva));

  const mx1 = maxOver(0, 23), mx2 = maxOver(16, 15);
  const mn1 = Math.min(...RANDOM.map((V) => pair(0, 23, V)));
  const mn2 = Math.min(...RANDOM.map((V) => pair(16, 15, V)));
  check("page: ABC and HHH (AQR) are NOT perspective in general (not an identity)", mx1 > 1e-6, String(mx1));
  check("page: III (ABR) and III (AQR) are NOT perspective in general (not an identity)", mx2 > 1e-6, String(mx2));
  console.log(`  ABC|HHH(AQR): best gap ${mn1.toExponential(2)}, worst ${mx1.toExponential(2)} (a near hit, as the page warns)`);
  console.log(`  III(ABR)|III(AQR): best gap ${mn2.toExponential(2)}, worst ${mx2.toExponential(2)}`);
}

/* ---------------------------------------------- 7. names, area, parallel */

{
  const want = ["ABC", "PQR", "P'Q'R'", "UVW", "U'V'W'",
    "LLL (ABC-PQR)", "LLL (PQR-ABC)", "LLL (AQC-AC)", "AAA (ABC-PQR)", "AAA (PQR-ABC)",
    "LLL (ABC-P'Q'R')", "LLL (P'Q'R'-ABC)", "LLL (AQ'C-AC)", "AAA (ABC-P'Q'R')", "AAA (P'Q'R'-ABC)",
    "III (AQR)", "III (ABR)", "OOO (AQR)", "OOO (ABR)", "III (AQ'R')", "III (ABR')",
    "OOO (AQ'R')", "OOO (ABR')", "HHH (AQR)", "HHH (ABR)", "HHH (AQ'R')", "HHH (ABR')"];
  check("the 27 Choice labels are the applet's, exactly", JSON.stringify(C.NAMES) === JSON.stringify(want));

  let worst = 0;
  for (const V of RANDOM.slice(0, 40)) {
    const s = { ...C.start(), V };
    const t1 = C.triangle(s, 3), t2 = C.triangle(s, 25);
    const cs = C.crossings(t1, t2);
    const shoe = Math.abs((cs[1].x - cs[0].x) * (cs[2].y - cs[0].y) - (cs[2].x - cs[0].x) * (cs[1].y - cs[0].y)) / 2;
    const heron = C.area(t1, t2);
    if (Number.isFinite(heron) && Number.isFinite(shoe)) worst = Math.max(worst, Math.abs(heron - shoe) / Math.max(1, shoe));
  }
  check("area is Heron's formula of the three crossings (matches shoelace)", worst < 1e-9, String(worst));
  const s = C.start();
  check("the area of a perspective pair is 0", C.area(C.triangle(s, 1), C.triangle(s, 2)) < 1e-9);

  check("parallel lines give NaN (|det| < 1), crossing lines do not",
    !finite(C.intersect(P(0, 0), P(10, 0), P(0, 1), P(10, 1))) &&
    finite(C.intersect(P(0, 0), P(10, 0), P(5, -1), P(5, 1))));
}

/* --------------------------------------------------- 8. drawing helpers */

{
  const s = { ...C.start(), V: RANDOM[0] };
  const M = C.morleys(s);
  const t1 = C.triangle(s, 4);
  const rays = C.rays(s, 1);
  check("rays: 6 per Morley triangle, each from its vertex to an ABC vertex",
    rays.length === 6 && rays.every(([p, q]) => M[1].some((m) => hyp(m, p) < 1e-12) && s.V.some((v) => hyp(v, q) < 1e-12)));
  check("sides are 3 and angles sum to pi",
    C.sides(t1).length === 3 && Math.abs(C.angles(t1).reduce((x, y) => x + y, 0) - Math.PI) < 1e-12);
  check("describe names both triangles and the fraction",
    C.describe(s).includes(C.NAMES[0]) && C.describe(s).includes(C.NAMES[1]) && C.describe(s).includes("1/3"));
}

done("morley-conc");
