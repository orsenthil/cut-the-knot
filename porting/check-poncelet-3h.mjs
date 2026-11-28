#!/usr/bin/env node
"use strict";

/*
 * Logic test for poncelet-3h/poncelet-3h-core.js.
 *
 *   node porting/check-poncelet-3h.mjs
 *
 * Four things are checked:
 *  1. the applet's opening data (500x450, R = 150, IO = 40, scrollbar max
 *     (int)(0.95R) = 142), the one draggable point A, its three checkboxes,
 *     slider clamps, Reset and the small "explored" result;
 *  2. a second transcription of Poncelet3HCanvas.Compute / ComputeTangents and
 *     the GeoSDoub primitives, compared at EVERY integer setting of d (0..142)
 *     for 48 angles of A — 6,864 positions, including the ones where the
 *     applet's one-pixel parallel test leaves H undefined;
 *  3. the cut-the-knot page's claims, checked mathematically and exhaustively
 *     over the whole slider range: the formula 1/(R-d)+1/(R+d)=1/r, the
 *     continuum of triangles ABC, the fixed intouch triangle's circumcentre,
 *     centroid G, orthocentre H, Euler line and nine-point centre;
 *  4. an independent analytic tangent construction, the nine-point circle,
 *     the applet's two numeric quirks, and a correction to the page at d = 0.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poncelet-3h/poncelet-3h-core.js", "Poncelet3HCore");

const TAU = 2 * Math.PI;
const near = (a, b, tol) =>
  (Number.isNaN(a) && Number.isNaN(b)) ||
  (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
const nearPoint = (p, q, tol = 2e-6) =>
  !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const distLine = (p, a, b) => {
  const d = sub(b, a), len = Math.hypot(d.x, d.y);
  return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
};

/* ------------------------------------------------- a second transcription
 * Written straight from the javap output for Poncelet3HCanvas.Compute,
 * ComputeTangents, Other and the GeoSDoub helpers, with different variable
 * names and no calls into the core being tested. */

const J_CX = 500 / 2, J_CY = 450 / 2;
const J_R = Math.trunc(Math.min(500, 450) / 3);
const NAN = () => ({ x: NaN, y: NaN });

function jSqDist(p, q) {
  return (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
}

function jNearest(p, a, b) {
  if (jSqDist(a, p) < 0.1) return { x: p.x, y: p.y };
  const ux = b.x - a.x, uy = b.y - a.y;
  const t = ((p.x - a.x) * ux + (p.y - a.y) * uy) / (ux * ux + uy * uy);
  return { x: a.x + ux * t, y: a.y + uy * t };
}

function jIntersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return NAN();
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

function jCircleCircle(c, cr, i, ir) {
  // GeoSDoub.Intersect: |x1-x2| > 1 uses the x branch, else the y branch.
  if (Math.abs(c.x - i.x) > 1) {
    const m = -(c.y - i.y) / (c.x - i.x);
    const bb = (c.x * c.x - i.x * i.x + c.y * c.y - i.y * i.y - cr * cr + ir * ir)
      / (2 * (c.x - i.x));
    const dx = bb - c.x;
    const aa = m * m + 1, q = m * dx - c.y;
    const cc = dx * dx + c.y * c.y - cr * cr;
    const disc = q * q - aa * cc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y0 = (-q + root) / aa, y1 = (-q - root) / aa;
    return [{ x: m * y0 + bb, y: y0 }, { x: m * y1 + bb, y: y1 }];
  }
  if (Math.abs(c.y - i.y) > 1) {
    const m = -(c.x - i.x) / (c.y - i.y);
    const bb = (c.y * c.y - i.y * i.y + c.x * c.x - i.x * i.x - cr * cr + ir * ir)
      / (2 * (c.y - i.y));
    const dy = bb - c.y;
    const aa = m * m + 1, q = m * dy - c.x;
    const cc = dy * dy + c.x * c.x - cr * cr;
    const disc = q * q - aa * cc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x0 = (-q + root) / aa, x1 = (-q - root) / aa;
    return [{ x: x0, y: m * x0 + bb }, { x: x1, y: m * x1 + bb }];
  }
  return [{ x: c.x, y: c.y }, { x: c.x, y: c.y }];
}

function jLineCircle(a, b, o, radius) {
  const circle = { x: o.x, y: o.y, r: radius };
  if (Math.abs(a.y - b.y) > 1) {
    const m = (a.x - b.x) / (a.y - b.y);
    const bb = b.x - m * b.y;
    const aa = m * m + 1;
    const q = m * (bb - circle.x) - circle.y;
    const cc = (bb - circle.x) ** 2 + circle.y ** 2 - radius ** 2;
    const disc = q * q - aa * cc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y0 = (-q + root) / aa, y1 = (-q - root) / aa;
    return [{ x: m * y0 + bb, y: y0 }, { x: m * y1 + bb, y: y1 }];
  }
  if (Math.abs(a.x - b.x) > 1) {
    const m = (a.y - b.y) / (a.x - b.x);
    const bb = b.y - m * b.x;
    const aa = m * m + 1;
    const q = m * (bb - circle.y) - circle.x;
    const cc = (bb - circle.y) ** 2 + circle.x ** 2 - radius ** 2;
    const disc = q * q - aa * cc;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x0 = (-q + root) / aa, x1 = (-q - root) / aa;
    return [{ x: x0, y: m * x0 + bb }, { x: x1, y: m * x1 + bb }];
  }
  return null;
}

function jOther(hits, a) {
  if (!hits) return NAN();
  return Math.sqrt(jSqDist(hits[0], a)) >= 1 ? hits[0] : hits[1];
}

function jAverage(p, q, r) {
  return { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
}

function jCompute(angle, d) {
  const O = { x: J_CX, y: J_CY };
  const A = { x: J_CX + J_R * Math.cos(angle), y: J_CY + J_R * Math.sin(angle) };
  const r = (J_R * J_R - d * d) / (2 * J_R);
  const I = { x: J_CX + d, y: J_CY };
  const tangent = Math.sqrt(jSqDist(A, I) - r * r);
  const hits = jCircleCircle(A, tangent, I, r);
  let B = NAN(), C = NAN(), T = [NAN(), NAN()];
  if (hits) {
    // ComputeTangents keeps the upper point of the pair for the line to B.
    T = hits[0].y < hits[1].y ? [hits[0], hits[1]] : [hits[1], hits[0]];
    B = jOther(jLineCircle(A, T[0], O, J_R), A);
    C = jOther(jLineCircle(A, T[1], O, J_R), A);
  }
  const K = jNearest(I, B, C), L = jNearest(I, C, A), M = jNearest(I, A, B);
  const Hk = jNearest(K, L, M), Hl = jNearest(L, M, K), Hm = jNearest(M, K, L);
  const p1 = jIntersect(K, Hk, L, Hl);
  const p2 = jIntersect(L, Hl, M, Hm);
  const p3 = jIntersect(M, Hm, K, Hk);
  return {
    A, B, C, I, r, K, L, M, Hk, Hl, Hm,
    H: jAverage(p1, p2, p3), G: jAverage(K, L, M),
    Mk: mid(L, M), Ml: mid(M, K), Mm: mid(K, L),
    nine: mid(I, jAverage(p1, p2, p3)),
  };
}

/* ------------------------- an independent, analytic construction of ABC
 * Tangent points from A to I, then the far crossing of each tangent with O.
 * This one uses vector algebra, not the applet's line/circle branches. */

function analytic(angle, d) {
  const O = { x: J_CX, y: J_CY };
  const A = { x: J_CX + J_R * Math.cos(angle), y: J_CY + J_R * Math.sin(angle) };
  const r = (J_R * J_R - d * d) / (2 * J_R);
  const I = { x: J_CX + d, y: J_CY };
  const v = sub(I, A), len = Math.hypot(v.x, v.y);
  const t2 = len * len - r * r;
  const footPt = add(A, mul(v, t2 / (len * len)));
  const perp = mul({ x: -v.y / len, y: v.x / len }, Math.sqrt(t2) * r / len);
  const tangents = [add(footPt, perp), sub(footPt, perp)].sort((p, q) => p.y - q.y);
  const far = (T) => {
    const dir = sub(T, A);
    return add(A, mul(dir, -2 * dot(sub(A, O), dir) / dot(dir, dir)));
  };
  return { A, B: far(tangents[0]), C: far(tangents[1]), tangents, I, r, O };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start({});
  equal("the applet's board and circle", [C.WIDTH, C.HEIGHT, C.CX, C.CY, C.R],
    [500, 450, 250, 225, 150]);
  equal("the scrollbar starts at 40 and stops at (int)(0.95R)",
    [C.D_START, C.D_MIN, C.D_MAX], [40, 0, 142]);
  check("A starts on the outer circle", Math.abs(dist(s.A, { x: C.CX, y: C.CY }) - C.R) < 1e-9);
  check("the three checkboxes start unchecked",
    s.names === false && s.altitudes === false && s.medians === false);
  check("a fresh illustration has no result yet", C.result(s) === null && s.moves === 0);
  check("the one move of the handle, 143 slider values, three toggles, reset and check",
    C.legalMoves(s).length === 1 + (C.D_MAX + 1) + 3 + 2);
  check("the first slider value is 0 and the last is 142",
    C.legalMoves(s).find((m) => m.type === "d").value === 0 &&
    C.legalMoves(s).filter((m) => m.type === "d").at(-1).value === 142);
  equal("unknown moves are refused",
    [C.move(s, null), C.move(s, { type: "point", name: "B", point: s.A }),
      C.move(s, { type: "toggle", flag: "size", value: true }),
      C.move(s, { type: "jump" })], [null, null, null, null]);
  check("non-finite and centre-of-circle drags are refused",
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: C.CX, y: C.CY } }) === null);
  const outside = C.move(s, { type: "point", name: "A", point: { x: 9999, y: -4000 } });
  check("CTKMoveableDoub projects a dragged A back onto O(R)",
    outside && Math.abs(dist(outside.A, { x: C.CX, y: C.CY }) - C.R) < 1e-9 &&
    Math.abs((outside.A.x - C.CX) * (-4000 - C.CY)
      - (outside.A.y - C.CY) * (9999 - C.CX)) < 1e-6);
  check("a changed picture is finished, with no win or loss",
    C.result(outside) === "done" && outside.moves === 1);
  const toggled = C.move(outside, { type: "toggle", flag: "medians", value: true });
  const back = C.move(toggled, { type: "toggle", flag: "medians", value: false });
  check("checkboxes switch both ways and keep the picture",
    toggled.medians === true && back.medians === false &&
    nearPoint(back.A, outside.A) && back.moves === 3);
  const reset = C.move(back, { type: "reset" });
  check("Reset restores the opening d and A but keeps the player's view choices",
    reset.d === C.D_START && nearPoint(reset.A, s.A) &&
    reset.medians === false && reset.moves === 4);
  check("the slider itself marks the picture explored",
    C.result(C.move(s, { type: "d", value: 41 })) === "done");
  const before = JSON.stringify(s);
  C.move(s, { type: "d", value: 100 });
  check("moves do not mutate the position they are given", JSON.stringify(s) === before);
  for (const value of [-50, -1, 0, 39, 40, 71.9, 142, 143, 1e6, NaN, Infinity]) {
    const expected = Number.isFinite(value)
      ? Math.max(0, Math.min(142, Math.trunc(value))) : 40;
    check(`slider clamps ${value} to the applet's range`,
      C.move(s, { type: "d", value }).d === expected);
  }
}

/* ---------------------- 2. the second transcription, over the full range */

{
  let worst = 0;
  let worstAt = null;
  let nanAgreement = 0;
  for (let d = C.D_MIN; d <= C.D_MAX; d++) {
    for (let i = 0; i < 48; i++) {
      const angle = (i * TAU) / 48 + 0.0001;
      const core = C.compute(C.start({ d, angle }));
      const java = jCompute(angle, d);
      const names = ["A", "B", "C", "I", "K", "L", "M", "Hk", "Hl", "Hm",
        "H", "G", "Mk", "Ml", "Mm", "ninePoint"];
      let local = 0;
      for (const name of names) {
        const other = name === "ninePoint" ? java.nine : java[name];
        local = Math.max(local, dist(core[name], other));
      }
      local = Math.max(local, Math.abs(core.r - java.r));
      if (!(local <= worst)) { worst = local; worstAt = { d, i }; }
      if (Number.isNaN(core.H.x) === Number.isNaN(java.H.x)) nanAgreement++;
    }
  }
  check("both transcriptions agree at all 6,864 slider/angle positions",
    worst < 1e-6, `worst ${worst.toExponential(2)} at ${JSON.stringify(worstAt)}`);
  check("the one-pixel parallel test agrees about undefined H", nanAgreement === 6864);
  check("the independent tangent construction agrees at thousands of positions",
    (() => {
      let err = 0;
      for (let d = 0; d <= C.D_MAX; d += 2) {
        for (let i = 0; i < 32; i++) {
          const angle = (i * TAU) / 32 + 0.0037;
          const g = C.compute(C.start({ d, angle }));
          const a = analytic(angle, d);
          err = Math.max(err, dist(g.B, a.B), dist(g.C, a.C),
            dist(g.tangents[0], a.tangents[0]), dist(g.tangents[1], a.tangents[1]));
        }
      }
      return err < 2e-6;
    })());
}

/* ----------------------------------- 3. the page's claims, checked exhaustively */

{
  let formulaError = 0;
  let containment = true;
  let monotone = true;
  for (let d = C.D_MIN; d <= C.D_MAX; d++) {
    const r = C.innerRadius(d);
    formulaError = Math.max(formulaError,
      Math.abs(1 / (C.R - d) + 1 / (C.R + d) - 1 / r));
    if (d + r > C.R + 1e-9 || r <= 0) containment = false;
    if (d > 0 && r >= C.innerRadius(d - 1)) monotone = false;
  }
  check("1/(R-d) + 1/(R+d) = 1/r at every slider setting, to 1e-12",
    formulaError < 1e-12, `worst ${formulaError.toExponential(2)}`);
  check("the small circle stays inside the large one and shrinks as d grows",
    containment && monotone);
  check("at d = 0 the two circles are concentric and r = R/2",
    C.innerRadius(0) === C.R / 2);
  equal("Euler's d^2 = R(R-2r), rearranged, gives the same r",
    [C.innerRadius(0), C.innerRadius(60), C.innerRadius(142)],
    [(150 * 150 - 0) / 300, (150 * 150 - 3600) / 300, (150 * 150 - 20164) / 300]);

  let continuum = 0;
  let distinct = 0;
  const ds = [0, 1, 7, 20, 40, 60, 80, 100, 120, 135, 142];
  for (const d of ds) {
    const seen = [];
    for (let i = 0; i < 24; i++) {
      const s = C.start({ d, angle: (i * TAU) / 24 + 0.011 });
      const g = C.compute(s);
      const res = C.residuals(s);
      const err = Math.max(res.onCircleError, res.tangencyError, res.sideError);
      if (err < 1e-7) continuum++;
      // Three different vertices, and three different contact points.
      if (Math.min(dist(g.A, g.B), dist(g.B, g.C), dist(g.C, g.A),
        dist(g.K, g.L), dist(g.L, g.M), dist(g.M, g.K)) > 1) distinct++;
      seen.push(g.A);
    }
    check(`at d = ${d} the 24 choices of A give 24 different triangles`,
      new Set(seen.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`)).size === 24);
  }
  check("a continuum: every sampled ABC is inscribed in O and tangent to I",
    continuum === ds.length * 24, `${continuum} of ${ds.length * 24}`);
  check("the sampled triangles and intouch triangles are non-degenerate",
    distinct === ds.length * 24);

  // I, G, H and the nine-point centre are claimed independent of ABC.
  let maxDrift = 0;
  let maxEuler = 0;
  let maxNine = 0;
  let maxCircle = 0;
  for (const d of ds) {
    const angles = Array.from({ length: 32 }, (_, i) => (i * TAU) / 32 + 0.021);
    const first = C.compute(C.start({ d, angle: angles[0] }));
    for (const angle of angles) {
      const g = C.compute(C.start({ d, angle }));
      if (!Number.isFinite(g.H.x)) continue; // the applet's parallel quirk
      maxDrift = Math.max(maxDrift, dist(g.G, first.G), dist(g.H, first.H),
        dist(g.ninePoint, first.ninePoint), dist(g.I, first.I));
      // H = 3G - 2I, so the Euler line is the same line for every triangle.
      maxEuler = Math.max(maxEuler,
        dist(g.H, add(mul(g.G, 3), mul(g.I, -2))));
      // Nine-point centre is midway between circumcentre I and orthocentre H.
      maxNine = Math.max(maxNine, dist(g.ninePoint, mid(g.I, g.H)));
      const nineRadius = C.R ? C.innerRadius(d) / 2 : 0;
      for (const p of [g.Mk, g.Ml, g.Mm, g.Hk, g.Hl, g.Hm]) {
        maxNine = Math.max(maxNine, Math.abs(dist(p, g.ninePoint) - nineRadius));
      }
      maxCircle = Math.max(maxCircle, Math.abs(dist(g.K, g.I) - g.r),
        Math.abs(dist(g.L, g.I) - g.r), Math.abs(dist(g.M, g.I) - g.r));
    }
  }
  check("G, H, I and the nine-point centre do not move as A slides",
    maxDrift < 1e-6, `drift ${maxDrift.toExponential(2)}`);
  check("H = 3G - 2I on every sampled intouch triangle", maxEuler < 1e-6);
  check("the six nine-point points lie on the fixed nine-point circle",
    maxNine < 1e-6, `error ${maxNine.toExponential(2)}`);
  check("K, L, M stay on the inner circle", maxCircle < 1e-6);

  // A correction to the page: with d = 0 there is no Euler *line* at all.
  let coincident = 0;
  for (let i = 0; i < 16; i++) {
    const g = C.compute(C.start({ d: 0, angle: (i * TAU) / 16 + 0.031 }));
    if (Number.isFinite(g.H.x) && dist(g.H, g.G) < 1e-7 && dist(g.G, g.I) < 1e-7) coincident++;
  }
  check("at d = 0 the centres coincide: the page's Euler line needs d > 0",
    coincident >= 12, `${coincident} of 16 positions`);
}

/* ---------------------------------------- 4. quirks, edges and random drags */

{
  // GeoSDoub.NearestPoint returns its first argument within 0.1 px.
  const p = { x: 12, y: 9 };
  const a = { x: 12.05, y: 9 };
  const b = { x: 30, y: 9 };
  check("NearestPoint's 0.1 px short circuit is kept",
    nearPoint(C.nearestPoint(p, a, b), p, 0) &&
    nearPoint(C.nearestPoint({ x: 12, y: 30 }, a, b), { x: 12, y: 9 }, 1e-9));
  const parallel = C.intersectLines({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 20 }, { x: 100, y: 20 });
  check("the one-pixel parallel test produces NaN exactly as GeoSDoub does",
    Number.isNaN(parallel.x) && Number.isNaN(parallel.y) &&
    Number.isFinite(C.intersectLines({ x: 0, y: 0 }, { x: 100, y: 0 },
      { x: 50, y: 0 }, { x: 50, y: 100 }).y));

  let drags = 0;
  let valid = 0;
  for (let i = 0; i < 600; i++) {
    const d = C.clampD(Math.floor(rnd(-20, C.D_MAX + 20)));
    const angle = rnd(-TAU, 2 * TAU);
    const from = C.atAngle(rnd(0, TAU));
    const to = { x: rnd(-200, 700), y: rnd(-200, 700) };
    const s = C.start({ d, angle, Ax: from.x, Ay: from.y });
    const moved = C.move(s, { type: "point", name: "A", point: to });
    drags++;
    if (!moved) continue;
    const g = C.compute(moved);
    if (Math.abs(dist(moved.A, { x: C.CX, y: C.CY }) - C.R) < 1e-9 &&
      Number.isFinite(g.G.x) && Number.isFinite(g.I.x)) valid++;
  }
  check("600 random drags all land on O(R) with finite centres", drags === valid);

  const s = C.start({ angle: 3.7, d: 91, names: true, altitudes: true, medians: true });
  const g = C.compute(s);
  check("the status text names the four fixed centres",
    /d = 91/.test(C.describe(s)) && /nine-point centre/.test(C.describe(s)) &&
    g.inner.r === C.innerRadius(91));
  check("every drawn point of a normal position is finite", g.ok &&
    [g.A, g.B, g.C, g.K, g.L, g.M, g.Hk, g.Hl, g.Hm, g.H, g.G,
      g.Mk, g.Ml, g.Mm, g.ninePoint].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

done("poncelet-3h");
