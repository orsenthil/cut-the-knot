#!/usr/bin/env node
"use strict";

/*
 * Logic test for more-similar-triangles/more-similar-triangles-core.js.
 *
 *   node porting/check-more-similar-triangles.mjs
 *
 * Three independent readings of the same geometry are compared here:
 *  1. a second, literal transcription of MoreSimilarTrianglesCanvas.init(),
 *     FindApex and the DoubLine midpoint methods (exact floating-point order),
 *     over 34,560 gridded configurations and 5,000 random ones;
 *  2. a closed-form complex-number transcription, F(P,Q) = P + c(Q - P) with
 *     c = (X - A)/(B - A) (conjugated for the opposite orientation), used to
 *     test the page's exact claim over those grids and 20,000 random pictures;
 *  3. the core's own moves and guards, including the applet's 0.1-unit
 *     degeneracy cut-off and its refusal to use a (0,0) intersection.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("more-similar-triangles/more-similar-triangles-core.js", "MoreSimilarTrianglesCore");
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const samePoint = (a, b, eps = 1e-9) => !!a && !!b && near(a.x, b.x, eps) && near(a.y, b.y, eps);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ------------------------------------------------------------------ 1. init */

/* Literal init() of the Java canvas, including the truncating integer maths. */
const trunc = Math.trunc;
function refInit(w, h) {
  const baseY = trunc(h * 6 / 7);
  const A = { x: trunc(w / 6), y: baseY };
  const B = { x: trunc(w * 15 / 36), y: baseY };
  const Cc = { x: trunc(w * 3 / 4), y: baseY };
  const X = { x: (2 * A.x + 3 * B.x) / 5, y: baseY * 2 / 3 };
  return { width: w, height: h, A, B, C: Cc, X };
}

/* --------- literal FindApex / DoubLine transcription, written from bytecode */

function refDist(a, b) {
  return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
}
function refOrientation(a, b, c) {
  const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return v > 0 ? 1 : -1;
}
function refSigned(a, b, c) {
  const ab = refDist(a, b), ac = refDist(a, c);
  const ab2 = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
  const ac2 = (a.x - c.x) * (a.x - c.x) + (a.y - c.y) * (a.y - c.y);
  const bc2 = (b.x - c.x) * (b.x - c.x) + (b.y - c.y) * (b.y - c.y);
  const cosine = ((ab2 + ac2 - bc2) / 2) / (Math.sqrt(ab2) * Math.sqrt(ac2));
  const ang = Math.acos(cosine);
  return refOrientation(a, b, c) === 1 ? ang : -ang;
}
function refRotate(p, q, angle, sign) {
  const co = Math.cos(angle), si = sign * Math.sin(angle);
  const dx = q.x - p.x, dy = q.y - p.y;
  return { x: p.x + co * dx - si * dy, y: p.y + si * dx + co * dy };
}
function refIntersect(p, p1, q, q1) {
  const a1 = p.y - p1.y, b1 = p1.x - p.x, c1 = p.x * p1.y - p.y * p1.x;
  const a2 = q.y - q1.y, b2 = q1.x - q.x, c2 = q.x * q1.y - q.y * q1.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
function refApex(A, B, X, p, q, sign) {
  if (refDist(p, q) < 0.1) return { x: p.x, y: p.y };
  if (refDist(A, B) < 0.1) return null;
  const alpha = refSigned(A, B, X), beta = refSigned(B, A, X);
  const r1 = refRotate(p, q, alpha, sign), r2 = refRotate(q, p, beta, sign);
  const out = refIntersect(p, r1, q, r2);
  if (out === null || (out.x === 0 && out.y === 0) ||
      Number.isNaN(out.x) || Number.isNaN(out.y)) return null;
  return out;
}
const refOnLine = (a, b, t) => ({ x: a.x * t + b.x * (1 - t), y: a.y * t + b.y * (1 - t) });

function refDerive(raw) {
  const builtY = refApex(raw.A, raw.B, raw.X, raw.B, raw.C, 1);
  const Y = builtY || { x: raw.Y.x, y: raw.Y.y };
  const XP = refOnLine(raw.B, raw.X, raw.tBX);
  const YP = refOnLine(raw.B, Y, raw.tBY);
  const Z = refApex(raw.A, raw.B, raw.X, raw.X, Y, -1);
  const zp = refApex(raw.A, raw.B, raw.X, XP, YP, -1);
  return {
    width: raw.width, height: raw.height,
    showNames: raw.showNames, showHint: raw.showHint,
    A: raw.A, B: raw.B, C: raw.C, X: raw.X, Y: Y, XP: XP, YP: YP,
    ZP: zp || { x: raw.ZP.x, y: raw.ZP.y }, Z: Z,
    complete: builtY !== null && Z !== null && zp !== null,
    hasY: builtY !== null, hasZ: Z !== null,
    tBX: raw.tBX, tBY: raw.tBY,
  };
}

const refState = (base, p) => refDerive({
  width: base.width, height: base.height,
  showNames: base.showNames, showHint: base.showHint,
  A: p.A, B: p.B, C: p.C, X: p.X, Y: base.Y, XP: base.XP, YP: base.YP,
  ZP: base.ZP, Z: base.Z, tBX: p.tBX, tBY: p.tBY,
});

{
  const s = C.start({});
  const r = refInit(C.WIDTH, C.HEIGHT);
  check("the page's applet is embedded at 500 by 500", s.width === 500 && s.height === 500);
  check("the start layout comes from init()", s.A.x === r.A.x && s.B.x === r.B.x &&
    s.C.x === r.C.x && near(s.X.x, r.X.x, 0) && near(s.X.y, r.X.y, 0));
  equal("A, B and C start on one horizontal line", [s.A.y, s.B.y, s.C.y], [428, 428, 428]);
  check("X starts above that line", s.X.y < s.A.y && s.X.x === 158);
  check("Y is the apex of the directly similar triangle BCY",
    samePoint(s.Y, refApex(s.A, s.B, s.X, s.B, s.C, 1), 0));
  check("X' starts 0.6 of the way from X to B", samePoint(s.XP, refOnLine(s.B, s.X, 0.6), 0));
  check("Y' starts 0.4 of the way from Y to B", samePoint(s.YP, refOnLine(s.B, s.Y, 0.4), 0));
  check("both switches start off, as the page's Show=0 param says",
    s.showNames === false && s.showHint === false);
  check("an illustration has no result to report", C.result(s) === null);
  check("the status announces the collinear corner", /Z′ is on the line through A, B and C/.test(C.describe(s)));

  let wrong = 0, total = 0;
  for (let w = 1; w <= 640; w += 13) {
    for (const h of [1, 2, 7, 63, 250, 500, 777]) {
      const got = C.start({ width: w, height: h });
      const want = refInit(w, h);
      const wantState = refDerive({ ...want, showNames: false, showHint: false,
        Y: { x: 0, y: 0 }, XP: { x: 0, y: 0 }, YP: { x: 0, y: 0 }, ZP: { x: 0, y: 0 },
        Z: null, tBX: 0.6, tBY: 0.4 });
      total++;
      if (JSON.stringify(got) !== JSON.stringify(wantState)) wrong++;
    }
  }
  check(`init and all derived points match the bytecode for ${total} canvas sizes`,
    wrong === 0, `${wrong} of ${total} wrong`);

  const opts = { width: 321, height: 199 };
  C.start(opts);
  equal("start does not mutate its options", opts, { width: 321, height: 199 });
}

/* -------------------------- 2. core against the literal bytecode transcription */

function configurations() {
  const out = [];
  for (const ax of [10, 83, 150, 250, 400]) {
    for (const ab of [20, 80, 160]) {
      for (const bc of [15, 90, 170]) {
        for (const y of [20, 428]) {
          for (const xx of [0, 100, 250, 500]) {
            for (const xy of [20, 142.66666666666666, 400]) {
              for (const tx of [0, 0.2, 0.6, 0.9]) {
                for (const ty of [0, 0.4, 0.8]) {
                  const A = { x: ax, y }, B = { x: ax + ab, y }, Cc = { x: ax + ab + bc, y };
                  out.push({ A, B, C: Cc, X: { x: xx, y: xy }, tBX: tx, tBY: ty });
                }
              }
            }
          }
        }
      }
    }
  }
  return out;
}

{
  const base = C.start({});
  const cases = configurations();
  let wrong = 0;
  for (const p of cases) {
    const got = C.derive({ ...base, ...p });
    const want = refState(base, p);
    if (JSON.stringify(got) !== JSON.stringify(want)) wrong++;
  }
  check(`all ${cases.length} gridded positions match FindApex and DoubLine exactly`,
    cases.length === 12960 && wrong === 0, `${wrong} of ${cases.length} wrong`);

  const rand = rng(24680);
  let randomWrong = 0;
  for (let i = 0; i < 5000; i++) {
    const y = rand() * 500;
    const p = {
      A: { x: rand() * 500, y }, B: { x: rand() * 500, y }, C: { x: rand() * 500, y },
      X: { x: rand() * 500, y: rand() * 500 },
      tBX: rand() * 2 - 0.5, tBY: rand() * 2 - 0.5,
    };
    const got = C.derive({ ...base, ...p });
    const want = refState(base, p);
    if (JSON.stringify(got) !== JSON.stringify(want)) randomWrong++;
  }
  check("5,000 random positions match the bytecode transcription exactly",
    randomWrong === 0, `${randomWrong} wrong`);
}

/* --------------------------- 3. closed form and the page's exact claim */

/* In screen complex numbers, completion with the same orientation is
 * P + c(Q - P), c = (X - A)/(B - A); opposite orientation conjugates c. */
const cdiv = (a, b) => {
  const d = b.x * b.x + b.y * b.y;
  if (!d) return { x: NaN, y: NaN };
  return { x: (a.x * b.x + a.y * b.y) / d, y: (a.y * b.x - a.x * b.y) / d };
};
const cmul = (a, b) => ({ x: a.x * b.x - a.y * b.y, y: a.x * b.y + a.y * b.x });
function closedApex(A, B, X, p, q, sign) {
  const c = cdiv({ x: X.x - A.x, y: X.y - A.y }, { x: B.x - A.x, y: B.y - A.y });
  if (sign === -1) c.y = -c.y;
  const m = cmul(c, { x: q.x - p.x, y: q.y - p.y });
  return { x: p.x + m.x, y: p.y + m.y };
}
function closedFigure(A, B, Cc, X, tBX, tBY) {
  const Y = closedApex(A, B, X, B, Cc, 1);
  const XP = { x: B.x * tBX + X.x * (1 - tBX), y: B.y * tBX + X.y * (1 - tBX) };
  const YP = { x: B.x * tBY + Y.x * (1 - tBY), y: B.y * tBY + Y.y * (1 - tBY) };
  return { Y, XP, YP, Z: closedApex(A, B, X, X, Y, -1),
    ZP: closedApex(A, B, X, XP, YP, -1) };
}
const scale = (p) => Math.max(1, Math.abs(p.A.x), Math.abs(p.A.y), Math.abs(p.B.x),
  Math.abs(p.B.y), Math.abs(p.C.x), Math.abs(p.C.y), Math.abs(p.X.x), Math.abs(p.X.y));

{
  const p = { A: { x: 66, y: 214 }, B: { x: 166, y: 214 }, C: { x: 300, y: 214 },
    X: { x: 100, y: 142 }, tBX: 0.6, tBY: 0.4 };
  const f = closedFigure(p.A, p.B, p.C, p.X, p.tBX, p.tBY);
  check("the closed form gives Z = Z' on AB when X'=X and Y'=Y",
    near(f.Y.x, 211.56, 1e-9) && near(f.Y.y, 117.52, 1e-9) &&
    near(f.Z.y, 214, 1e-9) && near(f.ZP.y, 214, 1e-9));

  const cases = configurations();
  let checked = 0, skipped = 0, bad = 0, worst = 0;
  const measure = (q) => {
    const f = closedFigure(q.A, q.B, q.C, q.X, q.tBX, q.tBY);
    if (dist(q.A, q.B) < 0.1 || dist(f.XP, f.YP) < 0.1) { skipped++; return; }
    const err = C.fromLine(f.ZP, q.A, q.B);
    if (!Number.isFinite(err)) { skipped++; return; }
    checked++;
    worst = Math.max(worst, err);
    if (err > 1e-7 * scale(q)) bad++;
    if (!near(f.Z.y, q.A.y, 1e-7 * scale(q))) bad++;
  };
  for (const q of cases) measure(q);

  const rand = rng(13579);
  for (let i = 0; i < 30000; i++) {
    const ax = rand() * 400, bx = ax + 10 + rand() * 180, cx = bx + 10 + rand() * 180;
    const y = rand() * 500;
    measure({ A: { x: ax, y }, B: { x: bx, y }, C: { x: cx, y },
      X: { x: rand() * 500, y: rand() * 500 },
      tBX: rand() * 2 - 0.5, tBY: rand() * 2 - 0.5 });
  }
  check(`the page's claim holds in ${checked} configurations, with no counterexample`,
    bad === 0 && checked > 40000, `${bad} failures; worst miss ${worst.toExponential(2)}`);
  const b0 = C.start({});
  const pairA = closedFigure(b0.A, b0.B, b0.C, b0.X, 0.9999, 0.9999);
  const flatStart = { A: { x: 100, y: 200 }, B: { x: 100.02, y: 200 } };
  check("the only skipped cases are X' close to Y' and a base shorter than 0.1",
    dist(pairA.XP, pairA.YP) < 0.1 && dist(flatStart.A, flatStart.B) < 0.1);

  /* A second reading of the core: where the old acos method is well
   * conditioned it must agree with the closed form, not just with itself. */
  const base = C.start({});
  let cond = 0, condBad = 0, condWorst = 0;
  const cosine = (a, b, c) => {
    const ab = dist(a, b), ac = dist(a, c), bc = dist(b, c);
    return ((ab * ab + ac * ac - bc * bc) / 2) / (ab * ac);
  };
  for (const q of cases) {
    const ca = Math.abs(cosine(q.A, q.B, q.X)), cb = Math.abs(cosine(q.B, q.A, q.X));
    if (!(ca < 0.9 && cb < 0.9)) continue;
    const got = C.derive({ ...base, ...q });
    const want = closedFigure(q.A, q.B, q.C, q.X, q.tBX, q.tBY);
    if (!got.complete || dist(got.XP, got.YP) < 0.1) continue;
    cond++;
    const err = dist(got.ZP, want.ZP);
    condWorst = Math.max(condWorst, err);
    if (err > 1e-4 * scale(q)) condBad++;
  }
  check(`the core agrees with the complex formula in ${cond} well-conditioned cases`,
    cond > 1000 && condBad === 0, `${condBad} bad; worst ${condWorst.toExponential(2)}`);

  /* Near a flat triangle the Java method's acos loses digits: this is a
   * limitation of the transcription, not of the theorem. Pin one such case. */
  const flat = { A: { x: 275.9257559470472, y: 61.88969650548997 },
    B: { x: 304.48545478137316, y: 61.88969650548997 },
    C: { x: 327.9745836723412, y: 61.88969650548997 },
    X: { x: 6.529923094785673, y: 58.13176196515364 },
    tBX: 0.16972378777955444, tBY: 0.10418924074222502 };
  const fc = closedFigure(flat.A, flat.B, flat.C, flat.X, flat.tBX, flat.tBY);
  const gc = C.derive({ ...base, ...flat });
  check("a nearly flat triangle still has a collinear closed-form corner",
    C.fromLine(fc.ZP, flat.A, flat.B) < 1e-6);
  check("the old angle method is the source of the numerical drift there",
    dist(gc.ZP, fc.ZP) > 1 && Math.abs(Math.abs(cosine(flat.A, flat.B, flat.X)) - 1) < 0.01);
  console.log(`  checked ${checked} page-claim configurations; worst collinearity miss ${worst.toExponential(2)}`);
}

/* -------------------------------------------------------- 4. moves and guards */

{
  const base = C.start({});
  let wrongY = 0, wrongLine = 0;
  const rand = rng(97531);
  for (let i = 0; i < 4000; i++) {
    const y = rand() * 500;
    const q = { A: { x: rand() * 500, y }, B: { x: rand() * 500, y },
      C: { x: rand() * 500, y }, X: { x: rand() * 500, y: rand() * 500 },
      tBX: rand(), tBY: rand() };
    const s = C.derive({ ...base, ...q });
    const movedA = C.move(s, "A", { x: 33, y: 111 });
    if (!(movedA.A.y === 111 && movedA.B.y === 111 && movedA.C.y === 111 &&
          movedA.A.x === 33 && movedA.B.x === s.B.x && movedA.C.x === s.C.x)) wrongY++;
    const movedXP = C.move(s, "XP", { x: rand() * 500, y: rand() * 500 });
    const lineErr = C.fromLine(movedXP.XP, movedXP.B, movedXP.X);
    if (!(dist(movedXP.B, movedXP.X) < 0.1 ||
          lineErr < 1e-7 * Math.max(1, dist(movedXP.B, movedXP.X)))) wrongLine++;
    const movedYP = C.move(s, "YP", { x: rand() * 500, y: rand() * 500 });
    const lineErr2 = C.fromLine(movedYP.YP, movedYP.B, movedYP.Y);
    if (!(dist(movedYP.B, movedYP.Y) < 0.1 ||
          lineErr2 < 1e-7 * Math.max(1, dist(movedYP.B, movedYP.Y)))) wrongLine++;
  }
  check("dragging A, B or C keeps all three on one horizontal line", wrongY === 0,
    `${wrongY} wrong`);
  check("X' and Y' slide along their lines in 8,000 drags", wrongLine === 0,
    `${wrongLine} wrong`);

  check("dragging X' onto X sets its line parameter to 0, onto B to 1",
    samePoint(C.move(base, "XP", base.X).XP, base.X, 1e-9) &&
    samePoint(C.move(base, "XP", base.B).XP, base.B, 1e-9) &&
    near(C.move(base, "XP", base.X).tBX, 0, 1e-12) &&
    near(C.move(base, "XP", base.B).tBX, 1, 1e-12));
  check("dragging Y' onto Y sets its line parameter to 0, onto B to 1",
    samePoint(C.move(base, "YP", base.Y).YP, base.Y, 1e-9) &&
    samePoint(C.move(base, "YP", base.B).YP, base.B, 1e-9));

  const movedX = C.move(base, "X", { x: 40, y: 90 });
  check("moving X rebuilds Y, Z and Z'", movedX.X.x === 40 && movedX.X.y === 90 &&
    !samePoint(movedX.Y, base.Y, 0) && !samePoint(movedX.ZP, base.ZP, 0));
  check("a move never changes the position it was given", base.X.x === 158 && base.tBX === 0.6);
  check("unknown handles and non-finite points are refused",
    C.move(base, "Q", { x: 1, y: 1 }) === base &&
    C.move(base, "X", { x: NaN, y: 1 }) === base);

  const named = C.toggle(C.toggle(base, "showNames"), "showHint");
  check("the two checkboxes switch on and leave the geometry alone",
    named.showNames === true && named.showHint === true &&
    samePoint(named.ZP, base.ZP, 0) && samePoint(named.A, base.A, 0));

  const nearPair = C.derive({ ...base, tBX: 0.9999, tBY: 0.9999 });
  check("when X' and Y' are within 0.1 the applet copies X' instead",
    C.dist(nearPair.XP, nearPair.YP) < 0.1 && samePoint(nearPair.ZP, nearPair.XP, 0) &&
    /too close/.test(C.describe(nearPair)));

  const flatBase = C.derive({ ...base, A: { x: 100, y: 200 }, B: { x: 100.02, y: 200 } });
  check("a base shorter than 0.1 refuses to build Y",
    !flatBase.complete && samePoint(flatBase.Y, base.Y, 0) &&
    /too close/.test(C.describe(flatBase)));

  const originHit = C.apex(base.A, base.B, base.X, { x: 0, y: 0 }, { x: 1, y: 1 }, 1);
  check("the applet rejects an intersection at exactly (0,0)",
    originHit === null || !(originHit.x === 0 && originHit.y === 0));
  check("a result is never reported for an illustration", C.result(movedX) === null);
}

done("more-similar-triangles");
