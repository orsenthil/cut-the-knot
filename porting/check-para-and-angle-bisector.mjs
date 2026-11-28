#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-and-angle-bisector/para-and-angle-bisector-core.js.
 *
 *   node porting/check-para-and-angle-bisector.mjs
 *
 * 1. the applet's opening picture, its five draggable points, the way a
 *    corner mirrors its opposite corner, the coefficient that holds G on
 *    line BC, the names/hint checkboxes and the added Reset;
 * 2. a second transcription of init(), UpdatePoints(), UpdateG(),
 *    UpdateCoefG(), Compute(), GetCircle() and PointOnCircle() from the
 *    bytecode, compared with the core over thousands of positions;
 * 3. the cut-the-knot page's claims: the IMO 2007 conclusion, the stronger
 *    iff (circumcentre on the circle of BCD  <=>  angle bisector), the
 *    p/(p+q) formula for F, the equal-length/equal-angle consequences, the
 *    Simson-line collinearity, and Solution 2's (p+q)^2 = s^2 identity;
 * 4. edge cases: a stale F when AG is parallel to DC, an off-board G drag,
 *    and the applet's one-pixel tolerance.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-and-angle-bisector/para-and-angle-bisector-core.js", "ParaAndAngleBisectorCore");

const near = (a, b, tol = 1e-7) =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-7) =>
  !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
// A nearly flat circumcircle can have a centre tens of thousands of units
// away; compare those numbers relatively, not to an absolute pixel.
const nearRel = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const nearPointRel = (p, q) => !!p && !!q && nearRel(p.x, q.x) && nearRel(p.y, q.y);
const nearState = (a, b, tol = 1e-7) =>
  nearPoint(a.A, b.A, tol) && nearPoint(a.B, b.B, tol) &&
  nearPoint(a.C, b.C, tol) && nearPoint(a.D, b.D, tol) &&
  nearPoint(a.G, b.G, tol) && near(a.coef, b.coef, tol) &&
  nearPoint(a.F, b.F, tol) && a.showNames === b.showNames &&
  a.hintWanted === b.hintWanted;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const perp = (p, a, b) => {
  const d = sub(b, a), len = Math.hypot(d.x, d.y);
  return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
};
const dist = C.dist;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* -------------------------------- a second transcription of the applet code */

const W = 500, H = 400, PAD = 6;

/** ParaAndAngleBisectorCanvas.init(), including the second Centre assignment. */
function appletInit(o) {
  const o1 = o || {};
  const w2 = W / 2, h2 = H / 2;
  const s0 = Math.floor(Math.min(w2, h2) / 2);
  let A = { x: w2 - s0, y: h2 + s0 };
  let B = { x: w2 + Math.round(1.2 * s0), y: h2 + s0 };
  let Cc = { x: w2 + s0, y: h2 - Math.floor(s0 / 4) };
  let D = { x: w2 - Math.round(1.2 * s0), y: h2 - Math.floor(s0 / 4) };
  const corners = { A, B, C: Cc, D };
  for (const n of ["A", "B", "C", "D"]) {
    if (o1[n] && Number.isFinite(o1[n].x) && Number.isFinite(o1[n].y)) {
      const p = {
        x: Math.min(W - PAD, Math.max(PAD, o1[n].x)),
        y: Math.min(H - PAD, Math.max(PAD, o1[n].y)),
      };
      corners[n] = p;
    }
  }
  A = corners.A; B = corners.B; Cc = corners.C; D = corners.D;
  const center = { x: (A.x + Cc.x) / 2, y: (A.y + Cc.y) / 2 };
  const coef = Number.isFinite(o1.coef) ? o1.coef : -0.4;
  const G = { x: coef * B.x + (1 - coef) * Cc.x, y: coef * B.y + (1 - coef) * Cc.y };
  const hit = appletIntersect(A, G, D, Cc);
  return {
    A, B, C: Cc, D, center, coef, G,
    F: Number.isFinite(hit.x) ? hit : null,
    showNames: o1.showNames === undefined ? true : !!o1.showNames,
    hintWanted: !!o1.hintWanted,
  };
}

/** GeoSDoub.Intersect(a,b,c,d), written straight from the bytecode. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GetCircle(): FindCircumcenter, then the mean of the three arm lengths. */
function appletCircle(p, q, r) {
  // Independent construction: intersect the perpendicular bisectors of pq
  // and pr, then average the three arm lengths as GetCircle() does.
  const m1 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const m2 = { x: (p.x + r.x) / 2, y: (p.y + r.y) / 2 };
  const d1 = { x: q.x - p.x, y: q.y - p.y };
  const d2 = { x: r.x - p.x, y: r.y - p.y };
  const n1 = { x: -d1.y, y: d1.x };
  const n2 = { x: -d2.y, y: d2.x };
  const den = n1.x * n2.y - n1.y * n2.x;
  if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
  const t = ((m2.x - m1.x) * n2.y - (m2.y - m1.y) * n2.x) / den;
  const c = { x: m1.x + t * n1.x, y: m1.y + t * n1.y };
  const radius = (dist(c, p) + dist(c, q) + dist(c, r)) / 3;
  return { c, radius };
}

/** UpdateCoefG() + UpdateG() with the UI's projection and board clamp. */
function appletDrag(s, name, raw) {
  const p = {
    x: Math.min(W - PAD, Math.max(PAD, raw.x)),
    y: Math.min(H - PAD, Math.max(PAD, raw.y)),
  };
  const t = { ...s };
  const mirror = (v) => ({ x: 2 * s.center.x - v.x, y: 2 * s.center.y - v.y });
  if (name === "A") {
    t.A = p; t.C = mirror(p);
    t.B = { x: s.B.x, y: p.y };
    t.D = { x: s.D.x, y: t.C.y };
  } else if (name === "B") {
    t.B = p; t.D = mirror(p);
    t.A = { x: s.A.x, y: p.y };
    t.C = { x: s.C.x, y: t.D.y };
  } else if (name === "C") {
    t.C = p; t.A = mirror(p);
    t.D = { x: s.D.x, y: p.y };
    t.B = { x: s.B.x, y: t.A.y };
  } else if (name === "D") {
    t.D = p; t.B = mirror(p);
    t.C = { x: s.C.x, y: p.y };
    t.A = { x: s.A.x, y: t.B.y };
  } else if (name === "G") {
    const d = sub(s.B, s.C);
    const len2 = C.dot(d, d);
    if (len2) t.coef = C.dot(sub(p, s.C), d) / len2;
  } else return null;
  // Only a drag of G itself projects and clamps it to the canvas; when a
  // corner moves, UpdateG keeps the stored coefficient (G may leave view).
  if (name === "G") {
    const d = sub(t.B, t.C);
    let lo = -Infinity, hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (Math.abs(delta) < 1e-12) return start >= min && start <= max;
      let u = (min - start) / delta, v = (max - start) / delta;
      if (u > v) { const tmp = u; u = v; v = tmp; }
      lo = Math.max(lo, u); hi = Math.min(hi, v);
      return true;
    };
    if (slab(t.C.x, d.x, PAD, W - PAD) && slab(t.C.y, d.y, PAD, H - PAD) && hi >= lo) {
      t.coef = Math.min(hi, Math.max(lo, t.coef));
    }
  }
  t.G = { x: t.coef * t.B.x + (1 - t.coef) * t.C.x,
          y: t.coef * t.B.y + (1 - t.coef) * t.C.y };
  const hit = appletIntersect(t.A, t.G, t.D, t.C);
  if (Number.isFinite(hit.x) && Number.isFinite(hit.y)) t.F = hit;
  return t;
}

/** Compute(): F, K, L, M, both circles and PointOnCircle(Circle, CFG). */
function appletCompute(s) {
  const F = s.F;
  const K = { x: (s.C.x + s.G.x) / 2, y: (s.C.y + s.G.y) / 2 };
  const L = F ? { x: (s.C.x + F.x) / 2, y: (s.C.y + F.y) / 2 } : null;
  const M = { x: (s.B.x + s.D.x) / 2, y: (s.B.y + s.D.y) / 2 };
  const circle = F ? appletCircle(s.B, s.C, s.D) : null;
  const cfg = F ? appletCircle(s.C, F, s.G) : null;
  const E = cfg ? cfg.c : null;
  const finished = !!(circle && E && Math.abs(dist(circle.c, E) - circle.radius) < 1);
  return { F, E, K, L, M, circle, cfg, finished };
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the applet's four opening corners", [s.A, s.B, s.C, s.D],
    [{ x: 150, y: 300 }, { x: 370, y: 300 }, { x: 350, y: 175 }, { x: 130, y: 175 }]);
  check("init replaces the rectangle centre with midpoint(A,C)",
    nearPoint(s.center, { x: 250, y: 237.5 }, 1e-12));
  check("G starts at coefficient -0.4 on line BC, with F inside DC",
    near(s.coef, -0.4, 1e-12) && nearPoint(s.G, { x: 342, y: 125 }) &&
    nearPoint(s.F, { x: 287.142857142857, y: 175 }));
  check("names are shown and the disabled hint starts unchecked",
    s.showNames && !s.hintWanted && !C.compute(s).finished && !C.compute(s).showHint);
  check("a new picture has no result yet", C.result(s) === null && s.moves === 0);
  equal("the five handles, two checkboxes and Reset are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:G", "names", "reset"]);
  check("unknown handles, non-finite points and the disabled hint are refused",
    C.move(s, { type: "point", name: "E", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 20 } }) === null &&
    C.move(s, { type: "hint" }) === null);

  const a = C.move(s, { type: "point", name: "A", point: { x: 120, y: 320 } });
  check("dragging A mirrors C through the fixed centre and levels B with A",
    nearPoint(a.A, { x: 120, y: 320 }) && nearPoint(a.C, { x: 380, y: 155 }) &&
    near(a.B.y, 320) && near(a.D.y, 155) && near(a.B.x, s.B.x) && near(a.D.x, s.D.x) &&
    nearPoint(a.center, s.center));
  const b = C.move(s, { type: "point", name: "B", point: { x: 400, y: 310 } });
  check("dragging B mirrors D and levels A with B",
    nearPoint(b.D, { x: 100, y: 165 }) && near(b.A.y, 310) && near(b.C.y, 165) &&
    near(b.A.x, s.A.x) && near(b.C.x, s.C.x));
  const c = C.move(s, { type: "point", name: "C", point: { x: 380, y: 150 } });
  check("dragging C mirrors A and levels D with C",
    nearPoint(c.A, { x: 120, y: 325 }) && near(c.D.y, 150) && near(c.B.y, 325));
  const d = C.move(s, { type: "point", name: "D", point: { x: 110, y: 190 } });
  check("dragging D mirrors B and levels C with D",
    nearPoint(d.B, { x: 390, y: 285 }) && near(d.C.y, 190) && near(d.A.y, 285));
  const g = C.move(s, { type: "point", name: "G", point: { x: 300, y: 20 } });
  const projected = C.along(s.B, s.C,
    C.segmentParam({ x: 300, y: 20 }, s.C, s.B));
  check("dragging G projects it onto line BC and keeps it on the board",
    Math.abs(C.segmentParam(g.G, s.C, s.B) -
      C.segmentParam(projected, s.C, s.B)) < 1e-9 &&
    Math.abs(cross(sub(g.G, s.C), sub(s.B, s.C))) < 1e-7 &&
    g.G.x >= C.PAD && g.G.x <= C.WIDTH - C.PAD &&
    g.G.y >= C.PAD && g.G.y <= C.HEIGHT - C.PAD);

  const names = C.move(s, { type: "names" });
  check("the names checkbox toggles without moving any point",
    !names.showNames && C.HANDLES.every((n) => nearPoint(names[n], s[n])) &&
    names.explored && C.result(names) === "done");
  const reset = C.move(names, { type: "reset" });
  check("Reset restores the opening picture but keeps the names choice",
    !reset.showNames && C.HANDLES.every((n) => nearPoint(reset[n], C.start()[n])) &&
    reset.center.x === s.center.x && reset.moves === 2);
}

/* --------------------- 2. the core against the applet's own bytecode, again */

{
  const s0 = C.start();
  const a0 = appletInit();
  check("the second transcription's opening picture matches the core",
    nearState(s0, { ...a0, hintWanted: false }) && nearPoint(a0.center, s0.center));
  check("the second transcription computes the same starting circles and F",
    nearPoint(appletCompute(a0).E, C.compute(s0).E) &&
    near(appletCompute(a0).circle.radius, C.compute(s0).circleBCD.radius) &&
    nearPoint(appletCompute(a0).F, C.compute(s0).F));

  let moves = 0, geometries = 0, finishedAgree = 0;
  for (let k = 0; k < 9000; k++) {
    // Start from the applet's opening picture and make three arbitrary drags.
    // That reaches every corner position and every coefficient on line BC;
    // comparing each step also checks that the two transcriptions stay in
    // step rather than merely agreeing at the starting spot.
    let s = C.start({ showNames: k % 2 === 0 });
    let a = appletInit({ showNames: k % 2 === 0 });
    for (let j = 0; j < 3; j++) {
      const setupName = C.HANDLES[Math.floor(rnd(0, 5))];
      const setupTarget = { x: rnd(6.1, 493.9), y: rnd(6.1, 393.9) };
      s = C.move(s, { type: "point", name: setupName, point: setupTarget });
      a = appletDrag(a, setupName, setupTarget);
      if (!nearState(s, { ...a, hintWanted: false }) || !nearPoint(s.center, a.center)) {
        check("a setup drag matches the applet's mouseDragged()", false, `sample ${k}`);
        break;
      }
    }
    const name = C.HANDLES[k % C.HANDLES.length];
    const target = { x: rnd(6.1, 493.9), y: rnd(6.1, 393.9) };
    const got = C.move(s, { type: "point", name, point: target });
    const want = appletDrag(a, name, target);
    if (!got || !nearState(got, { ...want, hintWanted: false }) ||
        !nearPoint(got.center, want.center)) {
      check("every drag matches UpdatePoints/UpdateCoefG/UpdateG", false,
        `${name} sample ${k}`);
      break;
    }
    moves++;
    const g = C.compute(got), h = appletCompute(want);
    // A nearly collinear C,F,G makes the circumcentre ill-conditioned: the
    // determinant form and the perpendicular-bisector form then differ in
    // their last digits. Compare the points everywhere, and the two circles
    // only on well-shaped triangles.
    const scale = Math.max(1, ...[got.A, got.B, got.C, got.D, got.G, g.F].filter(C.finite).map((pt) =>
      Math.max(Math.abs(pt.x), Math.abs(pt.y))));
    const shape = g.F ? Math.abs(cross(sub(g.F, got.G), sub(got.C, got.G))) / (scale * scale) : 0;
    const wellShaped = shape >= 1e-6;
    if (!nearPoint(g.F, h.F) || !nearPoint(g.K, h.K) ||
        !nearPoint(g.L, h.L) || !nearPoint(g.M, h.M) ||
        (wellShaped && (!nearPointRel(g.E, h.E) ||
          !nearRel(g.circleBCD.radius, h.circle.radius) ||
          !nearRel(g.circleCFG.radius, h.cfg.radius) || g.finished !== h.finished))) {
      check("Compute matches the applet's circles, midpoints and Finished test", false,
        `sample ${k}: F ${nearPoint(g.F, h.F)} E ${nearPointRel(g.E, h.E)} K ${nearPoint(g.K, h.K)} ` +
        `L ${nearPoint(g.L, h.L)} M ${nearPoint(g.M, h.M)} r ${nearRel(g.circleBCD.radius, h.circle.radius)} ` +
        `rcfg ${nearRel(g.circleCFG.radius, h.cfg.radius)} done ${g.finished}/${h.finished}`);
      break;
    }
    if (!wellShaped) continue;
    geometries++;
    if (g.finished) finishedAgree++;
  }
  check("9000 random starts and drags match the applet's own methods",
    moves === 9000 && geometries > 8500, `${moves} moves, ${geometries} pictures`);
  check("the one-pixel Finish test agrees with the second transcription",
    finishedAgree > 100, `${finishedAgree} finished pictures among them`);

  // With AG parallel to DC, GeoSDoub.Intersect returns NaN and Compute()
  // leaves the old F field in place. Both implementations keep it.
  const parallel = C.move(C.start(), { type: "point", name: "G", point: { x: 370, y: 300 } });
  const parallelApplet = appletDrag(appletInit(), "G", { x: 370, y: 300 });
  check("a parallel AG leaves the previous F in place, as in the applet",
    nearPoint(parallel.F, { x: 287.142857142857, y: 175 }) &&
    nearPoint(appletCompute(parallelApplet).F, parallel.F) &&
    Math.abs(C.segmentParam(parallel.G, parallel.C, parallel.B) - 1) < 1e-9);
  const offBoard = C.move(C.start(), { type: "point", name: "G", point: { x: 1e6, y: -1e6 } });
  check("an off-board G drag is clamped to the canvas and line BC",
    offBoard.G.x >= C.PAD && offBoard.G.x <= C.WIDTH - C.PAD &&
    offBoard.G.y >= C.PAD && offBoard.G.y <= C.HEIGHT - C.PAD &&
    Math.abs(cross(sub(offBoard.G, offBoard.C), sub(offBoard.B, offBoard.C))) < 1e-7);
}

/* ---------------------------------------------- 3. the page's claims, checked */

{
  // A parallelogram with horizontal sides, and G beyond C on line BC. Then
  // F lies inside segment DC whenever CG + CB is shorter than CD; the
  // solution is CG + CB = CD, i.e. coefficient 1 - CD/CB.
  function shape() {
    const cx = rnd(240, 260), cy = rnd(225, 255);
    const u = rnd(60, 115), v = rnd(40, 80), w = rnd(85, 140);
    return {
      A: { x: cx - u, y: cy + v }, C: { x: cx + u, y: cy - v },
      B: { x: cx + w, y: cy + v }, D: { x: cx - w, y: cy - v },
    };
  }
  const insideDC = (s, g) => !g.F ||
    (C.segmentParam(g.F, s.D, s.C) > 0 && C.segmentParam(g.F, s.D, s.C) < 1);

  let solved = 0, cyclic = 0, equalArms = 0, bisected = 0, maxArmErr = 0;
  let simson = 0, feet = 0, congruent = 0, inscribed = 0, bisectorCE = 0;
  let formula = 0, maxFormulaErr = 0;
  for (let k = 0; k < 2400; k++) {
    const sh = shape();
    const q = dist(sh.C, sh.B), sLen = dist(sh.C, sh.D);
    if (!(sLen > q + 2)) continue;
    const coef = 1 - sLen / q;
    const st = C.start({ ...sh, coef });
    const g = C.compute(st);
    if (!g.F || !insideDC(st, g) || !g.E) continue;
    solved++;
    if (g.finished) cyclic++;
    if (g.bisects) bisected++;
    const armErr = Math.max(Math.abs(dist(g.E, g.C) - g.circleCFG.radius),
      Math.abs(dist(g.E, g.F) - g.circleCFG.radius),
      Math.abs(dist(g.E, g.G) - g.circleCFG.radius));
    maxArmErr = Math.max(maxArmErr, armErr);
    if (armErr < 1e-7 * C.WIDTH) equalArms++;

    // The page's equalities in the solution configuration.
    const p = dist(sh.C, st.G);
    if (Math.abs(dist(sh.C, g.F) - p) < 1e-7 && Math.abs(dist(sh.B, st.G) - dist(sh.A, sh.B)) < 1e-7 &&
        Math.abs(dist(sh.C, sh.D) - dist(sh.A, sh.B)) < 1e-7) congruent++;
    const ecf = C.angleDeg(sh.C, g.E, g.F), ecg = C.angleDeg(sh.C, g.E, g.G);
    if (near(ecf, ecg, 1e-6)) bisectorCE++;
    const bcd = C.angleDeg(sh.C, sh.B, sh.D), bed = C.angleDeg(g.E, sh.B, sh.D);
    if (near(bcd, bed, 1e-6)) inscribed++;
    const scale = Math.max(1, ...[sh.A, sh.B, sh.C, sh.D, st.G, g.E].map((pt) =>
      Math.max(Math.abs(pt.x), Math.abs(pt.y))));
    if (g.L && perp(g.L, g.K, g.M) < 1e-7 * scale &&
        perp(g.K, g.L, g.M) < 1e-7 * scale) simson++;
    if (Math.abs(C.dot(sub(g.E, g.K), sub(st.G, sh.C))) < 1e-7 * scale &&
        g.L && Math.abs(C.dot(sub(g.E, g.L), sub(g.F, sh.C))) < 1e-7 * scale &&
        Math.abs(C.dot(sub(g.E, g.M), sub(sh.B, sh.D))) < 1e-7 * scale &&
        nearPoint(C.midpoint(sh.A, sh.C), g.M)) feet++;

    // Solution 2: k = p/(p+q) puts F at k*CA + (1-k)*CG from C.
    const k = p / (p + q);
    const wantF = {
      x: sh.C.x + k * (sh.A.x - sh.C.x) + (1 - k) * (st.G.x - sh.C.x),
      y: sh.C.y + k * (sh.A.y - sh.C.y) + (1 - k) * (st.G.y - sh.C.y),
    };
    const err = dist(wantF, g.F);
    maxFormulaErr = Math.max(maxFormulaErr, err);
    if (err < 1e-7 * scale) formula++;
  }
  check("the IMO conclusion holds on every solved configuration with F inside DC",
    solved > 1500 && solved === cyclic && solved === bisected,
    `${solved} solved, ${cyclic} cyclic, ${bisected} bisected`);
  check("EF = EG = EC, as the page says, at every solved configuration",
    equalArms === solved && maxArmErr < 1e-5, `${equalArms}/${solved}, max ${maxArmErr}`);
  check("BG = AB and CF = CG, as Solution 1 claims", congruent === solved,
    `${congruent}/${solved}`);
  check("CE bisects angle FCF's apex at C, as Solution 1 claims",
    bisectorCE === solved, `${bisectorCE}/${solved}`);
  check("angle BCD = angle BED, the inscribed-angle step of Solution 1",
    inscribed === solved, `${inscribed}/${solved}`);
  check("K, L and M are collinear when E is on the circle (Simson line)",
    simson === solved, `${simson}/${solved}`);
  check("K, L, M are the perpendicular feet and M is the midpoint of AC and BD",
    feet === solved, `${feet}/${solved}`);
  check("Solution 2's k = p/(p+q) reproduces F on every solved picture",
    formula === solved && maxFormulaErr < 1e-5, `${formula}/${solved}, max ${maxFormulaErr}`);

  // The stronger claim is an iff. Sweep the whole G range, keep only the
  // pictures that satisfy the page's hypotheses, and compare with the
  // angles at A rather than assuming the solution coefficient.
  let testedIff = 0, iffOK = 0, outside = 0;
  for (let k = 0; k < 400; k++) {
    const sh = shape();
    const q = dist(sh.C, sh.B), sLen = dist(sh.C, sh.D);
    if (sLen <= q + 2) continue;
    for (let j = 0; j < 60; j++) {
      const coef = -2.4 + (4.8 * j) / 59;
      const st = C.start({ ...sh, coef });
      const g = C.compute(st);
      if (!g.F || !insideDC(st, g) || !g.E) continue;
      const p = dist(sh.C, st.G);
      // Away from the applet's one-pixel tolerance band and away from its
      // degenerate near-G=C branch (where E sits almost on top of C, itself
      // on the circle), the two tests must agree in both directions.
      if (Math.abs(p + q - sLen) < 0.05 * sLen || C.dist(g.E, sh.C) < 25 ||
          g.angleGap < 1e-3 || g.angleGap > 179.9) continue;
      testedIff++;
      if (g.finished === g.bisects) iffOK++;
      // A known leftover: E may land on the circle even outside the stated
      // problem when F is not between D and C. Count those separately.
      if (!insideDC(st, g) && g.finished) outside++;
    }
  }
  check("circumcentre-on-circle iff angle bisector, throughout the G sweep",
    testedIff > 5000 && testedIff === iffOK, `${iffOK}/${testedIff} agreed`);

  // The applet's Finish test is only a one-pixel circle test, so outside the
  // problem's hypotheses it can light up without a bisector. That is a
  // quirk of the drawing, not a counterexample to the proved theorem.
  // A small side CB (q) makes the second circle branch t = 2 reachable on
  // the board: CG = 2*CB puts E on the circle although F lies outside DC.
  const quirk = C.start({
    A: { x: 150, y: 275 }, C: { x: 350, y: 200 },
    B: { x: 354, y: 275 }, D: { x: 146, y: 200 }, coef: 2,
  });
  const qg = C.compute(quirk);
  check("the applet's circle test can fire outside the problem's hypotheses",
    qg.finished && !qg.bisects && C.segmentParam(qg.F, quirk.D, quirk.C) < 0,
    `F parameter ${C.segmentParam(qg.F, quirk.D, quirk.C).toFixed(2)}, angle gap ${qg.angleGap.toFixed(1)}`);

  // Solution 2's own coordinate calculation: p = CG along +x, CB = -q,
  // CD = s at angle phi. Its last line says (p+q)^2 - s^2 = 0.
  let algebraFar = 0, algebraNear = 0, algebraBad = 0;
  for (let k = 0; k < 4000; k++) {
    const p = rnd(20, 220), q = rnd(20, 220);
    // Half the samples sit exactly on the claimed identity p + q = s.
    const sLen = k % 2 ? p + q : rnd(20, 420);
    const phi = rnd(0.05, 0.95) * Math.PI;
    const O0 = { x: 0, y: 0 };
    const G0 = { x: p, y: 0 }, B0 = { x: -q, y: 0 };
    const D0 = { x: sLen * Math.cos(phi), y: sLen * Math.sin(phi) };
    const A0 = { x: B0.x + D0.x, y: B0.y + D0.y };
    const hit = C.intersect(A0, G0, D0, O0);
    const F0 = { x: hit.x, y: hit.y };
    const bc = C.circumcircle(B0, O0, D0), cfg = C.circumcircle(O0, F0, G0);
    if (!bc || !cfg) continue;
    const on = Math.abs(dist(bc.center, cfg.center) - bc.radius) < 1;
    const gap = Math.abs(p + q - sLen);
    // A tiny p puts E almost at C (which is itself on the circle), so the
    // applet's one-pixel test can fire there too; leave that branch aside.
    if (dist(cfg.center, O0) < 25) continue;
    if (gap < 1e-9) { algebraNear++; if (!on) algebraBad++; }
    else if (gap > 0.08 * Math.max(p + q, sLen)) { algebraFar++; if (on) algebraBad++; }
  }
  check("Solution 2's (p+q)^2 = s^2 identity matches the circle test",
    algebraNear > 100 && algebraFar > 1500 && algebraBad === 0,
    `${algebraNear} exact, ${algebraFar} far, ${algebraBad} wrong`);
}

done("para-and-angle-bisector");
