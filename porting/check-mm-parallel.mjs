#!/usr/bin/env node
"use strict";

/*
 * Logic test for mm-parallel/mm-parallel-core.js.
 *
 *   node porting/check-mm-parallel.mjs
 *
 * Three things are checked:
 *
 * 1. The start picture, the six drag rules (including the "Keep ABCD
 *    parallelogram" adjustment) and the two checkboxes are the applet's.
 * 2. The page's claims are tested independently: on every rectangle in a
 *    4x4x4x4 grid with E and F at seven positions each, HK || AB; on three
 *    thousand random parallelograms the same; on four thousand general
 *    quadrilaterals AB, CD and HK pass through one point (Pappus), and when
 *    AB || CD, HK || AB too.
 * 3. The whole geometry and every drag are transcribed a second time straight
 *    from MMParallelCanvas.init/Compute/AdjustPoints/KeepParallel and the
 *    GeoSDoub.Intersect/NearestPoint/GetParallelTo bytecode, and compared with
 *    the core over thousands of random positions in both checkbox modes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mm-parallel/mm-parallel-core.js", "MmParallelCore");

const P = (x, y) => ({ x: x, y: y });
const W = 400, H = 320;
const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const len = (p, q) => Math.sqrt(sq(p, q));
const cr = (p, q) => p.x * q.y - p.y * q.x;
const dif = (p, q) => P(p.x - q.x, p.y - q.y);
const same = (a, b) => !!a && !!b && Object.is(a.x, b.x) && Object.is(a.y, b.y);
const samePair = (a, b) => !!a && !!b && same(a[0], b[0]) && same(a[1], b[1]);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const scaleOf = (s) => Math.max(1, len(s.A, s.B), len(s.C, s.D), len(s.A, s.D), len(s.B, s.C));
const distToLine = (p, a, b) => Math.abs(cr(dif(p, a), dif(b, a))) / Math.max(1, len(a, b));

/* ------------------------------------------------- the applet, transcribed */

/* MMParallelCanvas.init(): locals from the bytecode with W=400, H=H.
 * C.y intentionally uses W ("L1"), not H — the applet's own quirk. */
function appletInit(w, h) {
  const A = P(w / 6, h / 3);
  const D = P(w / 3, A.y);
  const Cc = P(D.x, w - D.y);
  const B = P(A.x, Cc.y);
  const E = P(2 * D.x - A.x, A.y);
  const F = P(2.5 * Cc.x - B.x, B.y);
  return { A, B, C: Cc, D, E, F };
}

/* GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint):
 * a=y1-y2, b=x2-x1, c=x1*y2-y1*x2, det=a1*b2-a2*b1;
 * NaN when |det| < 1 (the applet's threshold, not zero). */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* GeoSDoub.NearestPoint(p,a,b): SqDist(a,p) < 0.1 returns p, otherwise the
 * perpendicular foot on the infinite line. */
function appletNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) * (a.x - p.x) + (a.y - p.y) * (a.y - p.y) < 0.1) return P(p.x, p.y);
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return P(a.x + t * dx, a.y + t * dy);
}

/* GeoSDoub.GetParallelTo(k,a,b) = k + 100*(a-b), and Dist via sqrt(SqDist). */
function appletParallel(k, a, b) {
  return P(k.x + 100.0 * (a.x - b.x), k.y + 100.0 * (a.y - b.y));
}
function appletDist(p, q) {
  return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
}
function appletClamp(p) {
  return P(Math.max(C.PAD, Math.min(W - C.PAD, p.x)),
    Math.max(C.PAD, Math.min(H - C.PAD, p.y)));
}

/* MMParallelCanvas.AdjustPoints() after Mover.UpdateLocation has moved the
 * selected point: the new position of that point is already in `s`. */
function appletAdjustPoints(s, selected) {
  const t = Object.assign({}, s);
  if (selected === "A") {
    if (s.options.keepParallel) {
      t.D = P(s.A.x + s.C.x - s.B.x, s.A.y);
      t.E = P(s.E.x, s.A.y);
    } else t.E = appletNearest(s.E, s.A, s.D);
  } else if (selected === "D") {
    if (s.options.keepParallel) {
      t.A = P(s.D.x + s.B.x - s.C.x, s.D.y);
      t.E = P(s.E.x, t.A.y);
    } else t.E = appletNearest(s.E, s.A, s.D);
  } else if (selected === "B") {
    if (s.options.keepParallel) {
      t.C = P(s.B.x + s.D.x - s.A.x, s.B.y);
      t.F = P(s.F.x, s.B.y);
    } else t.F = appletNearest(s.F, s.B, s.C);
  } else if (selected === "C") {
    if (s.options.keepParallel) {
      t.B = P(s.C.x + s.A.x - s.D.x, s.C.y);
      t.F = P(s.F.x, t.B.y); // AdjustPoint writes B before the F.y assignment
    } else t.F = appletNearest(s.F, s.B, s.C);
  }
  return t;
}

/* A drag: E and F are restricted to their lines by CTKMoveableDoub.MoveTo. */
function appletMove(s, name, p) {
  if (C.HANDLES.indexOf(name) < 0 || !finite(p)) return s;
  const q = appletClamp(p);
  const t = Object.assign({}, s, { explored: true });
  if (name === "E") { t.E = appletNearest(q, s.A, s.D); return t; }
  if (name === "F") { t.F = appletNearest(q, s.B, s.C); return t; }
  t[name] = q;
  return appletAdjustPoints(t, name);
}

/* MMParallelCanvas.KeepParallel(on): init() when the sides AD and BC differ
 * by at least one pixel in the applet's cross product. */
function appletSetOption(s, name, on) {
  if (name === "keepParallel" && on && !s.options.keepParallel) {
    const cross = Math.abs((s.A.x - s.D.x) * (s.C.y - s.B.y)
      - (s.A.y - s.D.y) * (s.C.x - s.B.x));
    if (cross >= 1) {
      const fresh = Object.assign(appletInit(W, H), {
        options: Object.assign({}, s.options, { keepParallel: true }),
        explored: s.explored,
      });
      return fresh;
    }
  }
  return Object.assign({}, s, {
    options: Object.assign({}, s.options, { [name]: !!on }), explored: true,
  });
}

/* MMParallelCanvas.Compute(): H=BE∩DF, K=AF∩CE, then the drawn KH line. */
function appletCompute(s) {
  const H = appletIntersect(s.B, s.E, s.D, s.F);
  const K = appletIntersect(s.A, s.F, s.C, s.E);
  let KH;
  if (appletDist(K, H) > 1) KH = [K, H];
  else if (s.options.keepParallel) KH = [K, appletParallel(K, s.A, s.B)];
  else KH = [K, appletIntersect(s.A, s.B, s.C, s.D)];
  return { H, K, KH,
    lines: { AD: [s.A, s.D], BC: [s.B, s.C], AB: [s.A, s.B], CD: [s.C, s.D] },
    segments: { BE: [s.B, s.E], AF: [s.A, s.F], CE: [s.C, s.E], DF: [s.D, s.F] } };
}

function sameCompute(g, a) {
  if (!same(g.H, a.H) || !same(g.K, a.K)) return false;
  if (!samePair(g.KH, a.KH)) return false;
  for (const key of Object.keys(a.lines)) if (!samePair(g.lines[key], a.lines[key])) return false;
  for (const key of Object.keys(a.segments)) if (!samePair(g.segments[key], a.segments[key])) return false;
  return true;
}

/* Independent statement of the page: K=AF∩CE, H=BE∩DF. */
function pageIntersections(s) {
  return { K: appletIntersect(s.A, s.F, s.C, s.E), H: appletIntersect(s.B, s.E, s.D, s.F) };
}

/* ----------------------------------------------------- 1. start and rules */

{
  const s = C.start({});
  const a = appletInit(W, H);
  for (const key of ["A", "B", "C", "D", "E", "F"]) {
    check(`start ${key} is the applet's init() point`, same(s[key], a[key]),
      `${JSON.stringify(s[key])} vs ${JSON.stringify(a[key])}`);
  }
  equal("start options are the applet's checkboxes", s.options,
    { showNames: false, keepParallel: true });
  check("C.y uses the applet's width-minus-D.y quirk", s.C.y === W - s.D.y && s.C.y !== H - s.D.y);
  check("the start E and F lie beyond D and C, on their side lines",
    s.E.x > s.D.x && s.F.x > s.C.x
    && distToLine(s.E, s.A, s.D) < 1e-9 && distToLine(s.F, s.B, s.C) < 1e-9);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("a fresh picture is not explored", !s.explored);
  check("the start picture has a construction", !!C.geometry(s));
  check("init() accepts an arbitrary canvas size", (() => {
    const q = appletInit(400, 300);
    return q.A.y === 100 && q.C.y === 300; // width - D.y = 400 - 100
  })());
  check("reset restores the points and keeps both checkboxes", (() => {
    const moved = C.move(C.setOption(s, "showNames", true), "A", P(20, 20));
    const r = C.reset(moved);
    return same(r.A, s.A) && same(r.F, s.F) && r.options.showNames && r.explored;
  })());
  check("an unknown handle is ignored", C.move(s, "G", P(5, 5)) === s);
  check("an unknown option is ignored", C.setOption(s, "nope", true) === s);
  check("a non-finite drag is ignored", C.move(s, "A", P(NaN, 4)) === s);
  check("describe() tells the player what to watch",
    /parallelogram/.test(C.describe(s)) && typeof C.describe({}) === "string");
}

/* ------------------------------------------- 2. the six drags and options */

{
  const s = C.start({});
  for (const name of ["A", "B", "C", "D"]) {
    const target = P(name === "A" || name === "D" ? 55 : 260,
      name === "A" || name === "D" ? 70 : 250);
    const got = C.move(s, name, target);
    const want = appletMove(s, name, target);
    check(`Keep mode: dragging ${name} agrees with AdjustPoints`,
      ["A", "B", "C", "D", "E", "F"].every((k) => same(got[k], want[k])),
      `${name}: ${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
    check(`dragging ${name} leaves old point untouched`, s[name].x !== got[name].x);
    check(`dragging ${name} marks the picture explored`, got.explored && !s.explored);
    const g = C.compute(got);
    check(`after dragging ${name} ABCD is still a parallelogram`,
      g.claims.parallelogram && Math.abs(g.measures.skew) < 1);
    check(`after dragging ${name} E and F stay on their side lines`,
      g.claims.eOnAD && g.claims.fOnBC);
  }
  check("dragging A moves D to A+C-B and E's height with A", (() => {
    const got = C.move(s, "A", P(100, 60));
    return got.D.x === 100 + s.C.x - s.B.x && got.D.y === 60 && got.E.y === 60;
  })());
  check("dragging C moves B to C+A-D and F's height with C", (() => {
    const got = C.move(s, "C", P(300, 240));
    return got.B.x === 300 + s.A.x - s.D.x && got.B.y === 240 && got.F.y === 240;
  })());

  for (const [name, end] of [["E", [s.A, s.D]], ["F", [s.B, s.C]]]) {
    const got = C.move(s, name, P(220, 180));
    const want = appletMove(s, name, P(220, 180));
    check(`dragging ${name} projects it onto its side line`,
      same(got[name], want[name]) && distToLine(got[name], end[0], end[1]) < 1e-9);
    check(`dragging ${name} changes no other point`,
      ["A", "B", "C", "D"].every((k) => same(got[k], s[k])));
  }

  const free = C.setOption(s, "keepParallel", false);
  check("turning Keep off keeps the points", ["A", "B", "C", "D", "E", "F"]
    .every((k) => same(free[k], s[k])));
  const freeA = C.move(free, "A", P(80, 70));
  check("free mode reprojects E onto the new AD", distToLine(freeA.E, freeA.A, freeA.D) < 1e-9);
  const freeC = C.move(free, "C", P(280, 230));
  check("free mode reprojects F onto the new BC", distToLine(freeC.F, freeC.B, freeC.C) < 1e-9);

  const skew = Object.assign({}, free, { D: P(190, 220) });
  const back = C.setOption(skew, "keepParallel", true);
  check("ticking Keep on a skewed shape runs init()", same(back.A, s.A) && same(back.E, s.E));
  const skewedParallelogram = C.move(s, "A", P(100, 60));
  const noReset = C.setOption(C.setOption(skewedParallelogram, "keepParallel", false),
    "keepParallel", true);
  check("ticking Keep on a parallelogram does not reset", same(noReset.A, skewedParallelogram.A));
  check("ticking Keep agrees with the applet's cross-product test", (() => {
    const r = appletSetOption(skew, "keepParallel", true);
    return ["A", "B", "C", "D", "E", "F"].every((k) => same(back[k], r[k]));
  })());
  check("corners are clamped inside the board", (() => {
    const far = C.move(s, "B", P(9999, -9999));
    return far.B.x === W - C.PAD && far.B.y === C.PAD;
  })());
  check("free-mode status explains concurrency",
    /one point/.test(C.describe(freeA)));
  const trapState = {
    A: P(60, 80), B: P(300, 80), C: P(360, 200), D: P(90, 200),
    E: P(66, 104), F: P(330, 140),
    options: { showNames: false, keepParallel: false }, explored: true,
  };
  check("a skewed shape with AB||CD is described as parallel",
    /parallel to them/.test(C.describe(trapState)));
}

/* ------------------------------------------- 3. the page's claims, verified */

{
  // Every rectangle on a grid, with E and F at seven places on the side lines.
  const xs = [40, 80, 120], xe = [200, 260, 320], ys = [30, 70, 110], ye = [190, 240, 290];
  const ts = [-1, 0, 0.25, 0.5, 0.75, 1, 2];
  const lerp = (a, b, t) => P(a.x + t * (b.x - a.x), a.y + t * (b.y - a.y));
  let rects = 0, rectFail = 0, coreFail = 0;
  for (const x0 of xs) for (const x1 of xe) for (const y0 of ys) for (const y1 of ye) {
    const A = P(x0, y0), B = P(x1, y0), Cc = P(x1, y1), D = P(x0, y1);
    for (const t of ts) for (const u of ts) {
      const s = { A, B, C: Cc, D, E: lerp(A, D, t), F: lerp(B, Cc, u),
        options: { showNames: false, keepParallel: true }, explored: false };
      const { H, K } = pageIntersections(s);
      if (!finite(H) || !finite(K)) continue;
      rects++;
      const err = Math.abs(cr(dif(H, K), dif(B, A))) / len(A, B);
      if (err > 1e-8 * scaleOf(s)) rectFail++;
      const g = C.compute(s);
      if (!g.claims.hkParallelAB || !g.claims.eOnAD || !g.claims.fOnBC) coreFail++;
    }
  }
  // The seven t+u=1 pairs per rectangle make BE and DF parallel, so H does
  // not exist; the applet returns NaN there and the test skips them.
  check(`HK || AB on every one of ${rects} rectangle configurations`,
    rects === 81 * 42 && rectFail === 0, `${rectFail} failures`);
  check(`the core agrees with the rectangle claim on all ${rects} cases`, coreFail === 0);

  // Random parallelograms: A, the side vectors, E and F anywhere on the lines.
  const rand = rng(97131);
  let par = 0, parFail = 0;
  for (let i = 0; i < 3000; i++) {
    const A = P(20 + rand() * 340, 20 + rand() * 260);
    const u = P(-220 + rand() * 440, -180 + rand() * 360);
    const v = P(-220 + rand() * 440, -180 + rand() * 360);
    if (Math.abs(cr(u, v)) < 500 || Math.hypot(u.x, u.y) < 40) continue;
    const B = P(A.x + u.x, A.y + u.y), D = P(A.x + v.x, A.y + v.y);
    const Cc = P(B.x + v.x, B.y + v.y);
    const t = -1 + rand() * 3, w = -1 + rand() * 3;
    const s = { A, B, C: Cc, D, E: lerp(A, D, t), F: lerp(B, Cc, w),
      options: { showNames: false, keepParallel: true }, explored: false };
    const { H, K } = pageIntersections(s);
    if (!finite(H) || !finite(K)) continue;
    par++;
    const err = Math.abs(cr(dif(H, K), u)) / len(A, B);
    if (err > 1e-7 * scaleOf(s)) parFail++;
    const g = C.compute(s);
    if (!g.claims.parallelogram || !g.claims.hkParallelAB) parFail++;
  }
  check(`HK || AB on ${par} random parallelograms`, par > 2500 && parFail === 0,
    `${parFail} failures`);

  // General quadrilaterals: the three lines AB, CD and HK concur (Pappus).
  let gen = 0, genFail = 0;
  for (let i = 0; i < 4000; i++) {
    const A = P(10 + rand() * 380, 10 + rand() * 300);
    const B = P(10 + rand() * 380, 10 + rand() * 300);
    const Cc = P(10 + rand() * 380, 10 + rand() * 300);
    const D = P(10 + rand() * 380, 10 + rand() * 300);
    const s = { A, B, C: Cc, D, E: lerp(A, D, -1 + rand() * 3),
      F: lerp(B, Cc, -1 + rand() * 3),
      options: { showNames: false, keepParallel: false }, explored: false };
    const { H, K } = pageIntersections(s);
    const X = appletIntersect(A, B, Cc, D);
    if (!finite(H) || !finite(K) || !finite(X)) continue;
    gen++;
    const err = Math.abs(cr(dif(X, K), dif(H, K))) / Math.max(1, len(K, H));
    if (err > 1e-7 * scaleOf(s)) genFail++;
    const g = C.compute(s);
    if (!g.claims.concurrent) genFail++;
  }
  check(`AB, CD and HK meet at one point on ${gen} quadrilaterals`,
    gen > 3500 && genFail === 0, `${genFail} failures`);

  // AB || CD but the shape is not a parallelogram: HK is parallel to both.
  const traps = [
    [P(60, 80), P(300, 80), P(360, 200), P(90, 200)],
    [P(40, 60), P(260, 60), P(150, 240), P(20, 240)],
  ];
  let trapFail = 0;
  for (const [A, B, Cc, D] of traps) {
    for (const t of [0.2, 0.6, 1.4]) {
      const s = { A, B, C: Cc, D, E: lerp(A, D, t), F: lerp(B, Cc, 1.2 - t),
        options: { showNames: false, keepParallel: false }, explored: false };
      const { H, K } = pageIntersections(s);
      if (!finite(H) || !finite(K)) { trapFail++; continue; }
      const g = C.compute(s);
      if (Math.abs(cr(dif(H, K), dif(B, A))) / len(A, B) > 1e-8 * scaleOf(s)
        || g.claims.hkParallelAB === false) trapFail++;
    }
  }
  check("when AB and CD are parallel, HK is parallel to them too", trapFail === 0);

  // Degenerate crossings: the applet falls back to a parallel or to AB∩CD.
  const base = C.start({});
  const nanK = Object.assign({}, base, { E: base.A, F: base.A });
  const gk = C.compute(nanK), ak = appletCompute(nanK);
  check("NaN intersections select the applet's fallback line in Keep mode",
    !gk.claims.wellDefined && sameCompute(gk, ak) && same(gk.KH[0], gk.K));
  check("NaN intersections select AB∩CD in free mode", (() => {
    const free = Object.assign({}, nanK, { options: { showNames: false, keepParallel: false } });
    const g = C.compute(free), a = appletCompute(free);
    return sameCompute(g, a) && same(g.KH[1], appletIntersect(free.A, free.B, free.C, free.D));
  })());
  check("a picture with coincident points has a helpful status",
    /coincide|away/.test(C.describe(nanK)));
}

/* ------------------------------- 4. the whole drawing against the bytecode */

{
  const rand = rng(20261128);
  const randState = () => ({
    A: P(30 + rand() * 340, 30 + rand() * 260),
    B: P(30 + rand() * 340, 30 + rand() * 260),
    C: P(30 + rand() * 340, 30 + rand() * 260),
    D: P(30 + rand() * 340, 30 + rand() * 260),
    E: P(30 + rand() * 340, 30 + rand() * 260),
    F: P(30 + rand() * 340, 30 + rand() * 260),
    options: { showNames: rand() < 0.5, keepParallel: rand() < 0.5 },
    explored: rand() < 0.5,
  });
  let compared = 0, mismatch = 0;
  for (let i = 0; i < 2500; i++) {
    const s = randState();
    const g = C.compute(s), a = appletCompute(s);
    compared++;
    if (!sameCompute(g, a)) {
      mismatch++;
      if (mismatch < 3) check(`compute case ${i}`, false, JSON.stringify({ g, a }));
    }
  }
  for (const [name, q] of [["A", P(20, 20)], ["D", P(390, 300)],
    ["B", P(0, 0)], ["C", P(400, 320)]]) {
    const s = C.start({});
    if (!sameCompute(C.compute(C.move(s, name, q)), appletCompute(appletMove(s, name, q)))) mismatch++;
    compared++;
  }
  check(`core and applet Compute() agree on ${compared} configurations`,
    compared === 2504 && mismatch === 0, `${mismatch} mismatches`);

  let moves = 0, moveMismatch = 0;
  for (let i = 0; i < 2500; i++) {
    const s = randState();
    const name = C.HANDLES[Math.floor(rand() * C.HANDLES.length)];
    const p = P(-30 + rand() * 460, -30 + rand() * 380);
    const got = C.move(s, name, p), want = appletMove(s, name, p);
    moves++;
    if (!["A", "B", "C", "D", "E", "F"].every((k) => same(got[k], want[k]))
      || got.explored !== want.explored) {
      moveMismatch++;
      if (moveMismatch < 3) check(`move case ${i} (${name})`, false,
        `${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
    }
  }
  check(`core and applet drag rules agree on ${moves} drags`, moveMismatch === 0);

  let toggles = 0, toggleMismatch = 0;
  for (let i = 0; i < 500; i++) {
    const s = randState();
    const name = i % 2 ? "keepParallel" : "showNames";
    const on = i % 3 !== 0;
    const got = C.setOption(s, name, on), want = appletSetOption(s, name, on);
    toggles++;
    if (!["A", "B", "C", "D", "E", "F"].every((k) => same(got[k], want[k]))
      || JSON.stringify(got.options) !== JSON.stringify(want.options)) {
      toggleMismatch++;
      if (toggleMismatch < 3) check(`toggle case ${i} (${name}=${on})`, false,
        `${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
    }
  }
  check(`core and applet checkboxes agree on ${toggles} toggles`, toggleMismatch === 0);

  check("the core exposes no DOM", typeof globalThis.document === "undefined");
  check("the fallback parallel goes the opposite way along AB but keeps direction", (() => {
    const p = C.parallelThrough(P(10, 10), P(5, 7), P(25, 9));
    return p.x === -1990 && p.y === -190;
  })());
}

done("mm-parallel");
