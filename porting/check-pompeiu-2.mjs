#!/usr/bin/env node
"use strict";

/*
 * Logic test for pompeiu-2/pompeiu-2-core.js.
 *
 *   node porting/check-pompeiu-2.mjs
 *
 * What is checked:
 *  1. the applet's opening equilateral triangle and draggable P, the five
 *     checkboxes, the reset and a second transcription of Compute,
 *     ParallelToIntersectionWith, GetParallelTo, Intersect, FindCircumcenter
 *     and GetCircumcircle, compared over thousands of positions;
 *  2. every claim on the cut-the-knot page: the two Pompeiu triangles really
 *     have sides PA, PB, PC, are congruent and differ by a 60-degree turn;
 *     the propeller midpoints are the midpoints of PA, PB, PC; a Pompeiu
 *     triangle exists off the circumcircle and is flat on it; Shutrick's
 *     angle identity holds for P inside the triangle (and is qualified
 *     outside, where the page's unrestricted wording fails);
 *  3. the rules' edges: clamping, rejected moves, toggles, reset and "done".
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pompeiu-2/pompeiu-2-core.js", "Pompeiu2Core");

const W = C.WIDTH, H = C.HEIGHT;
const nearPoint = (p, q, tol = 1e-8) =>
  Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const onLine = (p, a, b, scale) => Math.abs(cross(sub(b, a), sub(p, a))) / (dist(a, b) * scale) < 1e-7;

/* ------------------------------- a second transcription of the applet's code */

/** Pompeiu2Canvas.init(): the three vertices and P, straight from the bytecode. */
function appletStart() {
  const rect = { x: 0, y: 0, width: W, height: H };
  const cx = rect.width / 2.0;
  const cy = rect.height / 2.0 - 20.0;
  const rad = Math.min(rect.width, rect.height) / 4;
  const turn = 2.0943951023931953;
  const A = { x: cx + rad * Math.cos(0), y: cy + rad * Math.sin(0) };
  const B = { x: cx + rad * Math.cos(turn), y: cy + rad * Math.sin(turn) };
  const Cc = { x: cx + rad * Math.cos(2.0 * turn), y: cy + rad * Math.sin(2.0 * turn) };
  const P = {
    x: (A.x + B.x + Cc.x) / 3.0 + 20.0,
    y: (A.y + B.y + Cc.y) / 3.0,
  };
  return { A, B, C: Cc, P, show: { names: false, first: false, second: false, propeller: false, hint: false } };
}

/** GeoSDoub.Intersect, transcribed literally with the applet's det < 1 test. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.GetParallelTo(p, u, v) returns p + 100*(u - v). */
function appletParallel(p, u, v) {
  return { x: p.x + 100.0 * (u.x - v.x), y: p.y + 100.0 * (u.y - v.y) };
}

/** GeoSDoub.FindCircumcenter: the two perpendicular bisectors, then Intersect. */
function appletCircumcircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2.0, y: (a.y + b.y) / 2.0 };
  const m2 = { x: (b.x + c.x) / 2.0, y: (b.y + c.y) / 2.0 };
  const q1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
  const q2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
  const centre = appletIntersect(m1, q1, m2, q2);
  return { centre, r: (dist(centre, a) + dist(centre, b) + dist(centre, c)) / 3.0 };
}

/** Pompeiu2Canvas.Compute, in the bytecode's exact order. */
function appletCompute(s) {
  const { A, B, C, P } = s;
  const cut = (u, v, l1, l2) =>
    appletIntersect(P, appletParallel(P, u, v), l1, l2);
  const Ap = cut(A, B, B, C);
  const Bp = cut(B, C, C, A);
  const Cc = cut(C, A, A, B);
  const Aq = cut(A, C, B, C);
  const Bq = cut(B, A, C, A);
  const Cq = cut(C, B, A, B);
  return {
    Ap, Bp, Cp: Cc, Aq, Bq, Cq,
    At: mid(Bq, Cc), Bt: mid(Cq, Ap), Ct: mid(Aq, Bp),
    circle: appletCircumcircle(A, B, C),
  };
}

/** PointIsEligible and the only drag the applet allows: P. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") return { ...appletStart(), moves: s.moves + 1 };
  if (m.type === "toggle") {
    return m.name && Object.hasOwn(s.show, m.name) && typeof m.value === "boolean"
      ? { ...s, show: { ...s.show, [m.name]: m.value }, moves: s.moves + 1 }
      : null;
  }
  if (m.type !== "point" || m.name !== "P" || !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  if (!(m.point.x > 2 && m.point.y > 0 && m.point.x < W && m.point.y < H - 2)) return null;
  return { ...s, P: { ...m.point }, moves: s.moves + 1 };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const turn60 = Math.PI / 3;

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  const a = appletStart();
  equal("the opening picture matches the applet's init()",
    [s.A, s.B, s.C, s.P], [a.A, a.B, a.C, a.P]);
  check("the opening triangle is equilateral on the applet's circumcircle",
    near(dist(s.A, s.B), dist(s.B, s.C), 1e-9) &&
    near(dist(s.A, s.C), dist(s.B, s.C), 1e-9) &&
    near(C.dist(s.P, C.CENTRE), 20, 1e-9));
  const appletCircle = appletCircumcircle(a.A, a.B, a.C);
  check("the applet's circumcircle has the centre and mean radius",
    nearPoint(appletCircle.centre, C.CENTRE) && near(appletCircle.r, C.RADIUS, 1e-9));
  check("a fresh picture has no result yet",
    C.result(s) === null && s.moves === 0 &&
    C.OPTIONS.every((k) => s.show[k] === false));
  equal("one draggable point, five checkboxes and a reset are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:P", "toggle:names", "toggle:first", "toggle:second",
      "toggle:propeller", "toggle:hint", "reset"]);
  check("unknown handles, toggles and non-finite points are refused",
    C.move(s, { type: "point", name: "A", point: s.P }) === null &&
    C.move(s, { type: "toggle", name: "spin" }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 1 } }) === null);
  const dragged = C.move(s, { type: "point", name: "P", point: { x: 240, y: 130 } });
  check("dragging P moves only P and marks the picture explored",
    dragged && nearPoint(dragged.P, { x: 240, y: 130 }) &&
    nearPoint(dragged.A, s.A) && nearPoint(dragged.B, s.B) && nearPoint(dragged.C, s.C) &&
    C.result(dragged) === "done" && dragged.moves === 1);
  const outside = C.move(s, { type: "point", name: "P", point: { x: 9999, y: -9999 } });
  check("PointIsEligible clamps a drag inside the canvas",
    nearPoint(outside.P, { x: W - C.EDGE, y: C.EDGE }, 1e-12));
  const toggled = C.move(dragged, { type: "toggle", name: "second", value: true });
  const reset = C.move(toggled, { type: "reset" });
  check("the five checkboxes toggle and a reset keeps their states",
    toggled.show.second === true && toggled.show.first === false &&
    reset && reset.show.second === true && nearPoint(reset.P, s.P) && reset.moves === 3);
}

/* --------------------------- 2. the core against a second bytecode transcription */

{
  let pictures = 0, moves = 0, worst = 0;
  for (let k = 0; k < 6000; k++) {
    // Half the samples move P within the board; half use a fresh triangle as
    // well, which exercises FindCircumcenter and the parallel cuts generally.
    const s = C.start({
      A: k % 2 ? undefined : { x: rnd(60, 340), y: rnd(30, 220) },
      B: k % 2 ? undefined : { x: rnd(60, 340), y: rnd(30, 220) },
      C: k % 2 ? undefined : { x: rnd(60, 340), y: rnd(30, 220) },
      P: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      show: { propeller: k % 3 === 0 },
    });
    const g = C.compute(s), h = appletCompute(s);
    for (const name of ["Ap", "Bp", "Cp", "Aq", "Bq", "Cq", "At", "Bt", "Ct"]) {
      worst = Math.max(worst, dist(g.first[name] || g.second[name] || g.mids[name], h[name]));
    }
    worst = Math.max(worst, dist(g.circle.centre, h.circle.centre), Math.abs(g.circle.r - h.circle.r));
    pictures++;
    const target = { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) };
    const got = C.move(s, { type: "point", name: "P", point: target });
    const want = appletMove(s, { type: "point", name: "P", point: target });
    if (!got || !want || !nearPoint(got.P, want.P)) break;
    moves++;
  }
  check("6000 positions match a second transcription of Compute and GetCircumcircle",
    pictures === 6000 && worst < 1e-8, `${pictures} pictures, worst point error ${worst}`);
  check("6000 drags match PointIsEligible and the applet's only movable point",
    moves === 6000, `${moves} matching drags`);
  check("the applet's parallel point uses its 100-pixel construction segment",
    nearPoint(C.parallelTo({ x: 10, y: 20 }, { x: 40, y: 50 }, { x: 30, y: 10 }),
      appletParallel({ x: 10, y: 20 }, { x: 40, y: 50 }, { x: 30, y: 10 })));
}

/* ------------------------------------------------- 3. the page's claims, all P */

{
  const s = C.start();
  const g = C.compute(s);
  const scale = g.scale;
  check("A', B', C' lie on BC, AC and AB as the page says",
    onLine(g.first.Ap, s.B, s.C, scale) && onLine(g.first.Bp, s.C, s.A, scale) &&
    onLine(g.first.Cp, s.A, s.B, scale));
  check("A'', B'', C'' lie on the same three sides",
    onLine(g.second.Aq, s.B, s.C, scale) && onLine(g.second.Bq, s.C, s.A, scale) &&
    onLine(g.second.Cq, s.A, s.B, scale));
  check("the sides of A'B'C' are PC, PA, PB exactly",
    near(g.firstSides.ApBp, g.lengths.PC, 1e-8) &&
    near(g.firstSides.BpCp, g.lengths.PA, 1e-8) &&
    near(g.firstSides.CpAp, g.lengths.PB, 1e-8));
  check("the sides of A''B''C'' are the same three lengths",
    near(g.secondSides.AqBq, g.lengths.PC, 1e-8) &&
    near(g.secondSides.BqCq, g.lengths.PA, 1e-8) &&
    near(g.secondSides.CqAq, g.lengths.PB, 1e-8));

  let random = 0, congruentMax = 0, turnMax = 0, trapezoidMax = 0, equilateralMax = 0;
  for (let k = 0; k < 5000; k++) {
    const p = { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) };
    const gg = C.compute(C.start({ P: p }));
    const L = [gg.lengths.PA, gg.lengths.PB, gg.lengths.PC];
    const f = [gg.firstSides.ApBp, gg.firstSides.BpCp, gg.firstSides.CpAp];
    const q = [gg.secondSides.AqBq, gg.secondSides.BqCq, gg.secondSides.CqAq];
    trapezoidMax = Math.max(trapezoidMax,
      Math.abs(f[0] - L[2]), Math.abs(f[1] - L[0]), Math.abs(f[2] - L[1]),
      Math.abs(q[0] - L[2]), Math.abs(q[1] - L[0]), Math.abs(q[2] - L[1]));
    congruentMax = Math.max(congruentMax, ...f.map((v, i) => Math.abs(v - q[i])));
    for (const [u, v] of [["Ap", "Aq"], ["Bp", "Bq"], ["Cp", "Cq"]]) {
      const rotated = C.rotate(gg.first[u], gg.P, turn60);
      turnMax = Math.max(turnMax, dist(rotated, gg.second[v]));
      const e = [dist(gg.P, gg.first[u]), dist(gg.P, gg.second[v]),
        dist(gg.first[u], gg.second[v])];
      equilateralMax = Math.max(equilateralMax, Math.abs(e[0] - e[1]), Math.abs(e[1] - e[2]));
    }
    random++;
  }
  check("both triangles have sides PA, PB, PC on 5000 random positions",
    random === 5000 && trapezoidMax < 1e-8, `worst equality error ${trapezoidMax}`);
  check("the two Pompeiu triangles are congruent on every sample",
    congruentMax < 1e-8, `worst side difference ${congruentMax}`);
  check("a 60-degree turn about P carries A'B'C' onto A''B''C''",
    turnMax < 1e-7, `worst rotated-vertex error ${turnMax}`);
  check("PA'A'', PB'B'' and PC'C'' are equilateral",
    equilateralMax < 1e-7, `worst equilateral side error ${equilateralMax}`);

  let propMax = 0, homotheticMax = 0;
  for (let k = 0; k < 2000; k++) {
    const s2 = C.start({ P: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) } });
    const gg = C.compute(s2);
    propMax = Math.max(propMax,
      dist(gg.mids.At, mid(s2.P, s2.A)),
      dist(gg.mids.Bt, mid(s2.P, s2.B)),
      dist(gg.mids.Ct, mid(s2.P, s2.C)));
    // AtBtCt is ABC shrunk by 1/2 about P, so each side is half its parallel.
    homotheticMax = Math.max(homotheticMax,
      Math.abs(dist(gg.mids.At, gg.mids.Bt) - dist(s2.A, s2.B) / 2),
      Math.abs(dist(gg.mids.Bt, gg.mids.Ct) - dist(s2.B, s2.C) / 2),
      Math.abs(dist(gg.mids.Ct, gg.mids.At) - dist(s2.C, s2.A) / 2));
  }
  check("the propeller midpoints are the midpoints of PA, PB and PC",
    propMax < 1e-8, `worst midpoint error ${propMax}`);
  check("AtBtCt is the equilateral image of ABC with centre P and scale 1/2",
    homotheticMax < 1e-8, `worst half-side error ${homotheticMax}`);

  // van Schooten / Pompeiu: a triangle exists exactly off the circumcircle.
  let sweep = 0, worstInequality = -Infinity;
  for (let ix = 0; ix <= 160; ix++) {
    for (let iy = 0; iy <= 100; iy++) {
      const p = { x: 3 + (W - 6) * ix / 160, y: 1 + (H - 3) * iy / 100 };
      const r = C.residuals(C.start({ P: p }));
      worstInequality = Math.max(worstInequality, r.inequality);
      sweep++;
    }
  }
  for (let k = 0; k < 5000; k++) {
    const r = C.residuals(C.start({ P: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) } }));
    worstInequality = Math.max(worstInequality, r.inequality);
    sweep++;
  }
  check("PA, PB, PC satisfy the triangle inequality on the whole board",
    sweep === 21261 && worstInequality < 1e-8,
    `${sweep} positions, worst excess ${worstInequality}`);

  let onCircle = 0, flat = 0, flatMax = 0;
  for (let k = 0; k < 4000; k++) {
    const t = 2 * Math.PI * k / 4000;
    const p = { x: C.CENTRE.x + C.RADIUS * Math.cos(t), y: C.CENTRE.y + C.RADIUS * Math.sin(t) };
    const gg = C.compute(C.start({ P: p }));
    if (p.x <= 2 || p.x >= W || p.y <= 0 || p.y >= H - 2) continue;
    onCircle++;
    flatMax = Math.max(flatMax, Math.abs(gg.longestGap));
    if (gg.degenerate) flat++;
  }
  check("every sampled P on the circumcircle gives a flat Pompeiu triangle",
    onCircle > 3900 && flat === onCircle && flatMax < 1e-8,
    `${flat}/${onCircle} flat, worst gap ${flatMax}`);

  // Shutrick's angle identity. Sample the interior by barycentric coordinates,
  // away from the boundary where the angle is not defined at a vertex.
  let inside = 0, angleMax = 0;
  for (let i = 3; i <= 57; i++) {
    for (let j = 3; j <= 57 - i; j++) {
      const u = i / 60, v = j / 60, w = 1 - u - v;
      if (w < 0.05) continue;
      const s2 = C.start();
      const p = {
        x: u * s2.A.x + v * s2.B.x + w * s2.C.x,
        y: u * s2.A.y + v * s2.B.y + w * s2.C.y,
      };
      const s3 = C.start({ P: p });
      const r = C.residuals(s3);
      if (!r.inside) continue;
      const gg = C.compute(s3);
      angleMax = Math.max(angleMax,
        Math.abs(gg.angleAtA - (gg.angleBPC - turn60)),
        Math.abs(C.angleAt(gg.first.Bp, gg.first.Ap, gg.first.Cp) -
          (C.angleAt(gg.P, gg.C, gg.A) - turn60)),
        Math.abs(C.angleAt(gg.first.Cp, gg.first.Ap, gg.first.Bp) -
          (C.angleAt(gg.P, gg.A, gg.B) - turn60)));
      inside++;
    }
  }
  check("Shutrick's three angle identities hold for every point inside ABC",
    inside > 600 && angleMax < 1e-8,
    `${inside} interior points, worst angle error ${angleMax} radians`);

  const far = C.residuals(C.start({ P: { x: C.CENTRE.x + 2 * C.RADIUS, y: C.CENTRE.y } }));
  check("the page's angle identity is only for points inside: outside it can fail",
    !far.inside && far.angleBPC < turn60 &&
    Math.abs(far.angleGap) > 0.1,
    `outside: angle B'A'C'=${far.angleGap + far.angleBPC - turn60}, BPC=${far.angleBPC}`);

  // The page's inside proof uses PA < BC < PB + PC when PA is the longest.
  let proofPoints = 0, proofBad = 0;
  for (let i = 4; i <= 56; i++) {
    for (let j = 4; j <= 56 - i; j++) {
      const u = i / 60, v = j / 60, w = 1 - u - v;
      if (w < 0.05) continue;
      const s2 = C.start();
      const p = {
        x: u * s2.A.x + v * s2.B.x + w * s2.C.x,
        y: u * s2.A.y + v * s2.B.y + w * s2.C.y,
      };
      const d = C.residuals(C.start({ P: p }));
      const side = C.compute(s2).lengths.side;
      if (!d.inside || !(dist(p, s2.A) >= dist(p, s2.B) && dist(p, s2.A) >= dist(p, s2.C))) continue;
      proofPoints++;
      if (!(d.longest < side + 1e-9 && d.shortestTwo > side - 1e-9)) proofBad++;
    }
  }
  check("for P inside with PA longest, PA < BC < PB + PC",
    proofPoints > 100 && proofBad === 0, `${proofPoints} points, ${proofBad} failures`);
}

/* ------------------------------------------------------------- 4. edges */

{
  const s = C.start();
  const centre = C.residuals(C.start({ P: { ...C.CENTRE } }));
  check("P at the centre is finite and not flat",
    centre.inequality < 0 && !C.compute(C.start({ P: { ...C.CENTRE } })).degenerate);
  const vertex = C.compute(C.start({ P: { ...s.A } }));
  check("P at vertex A degenerates with PA = 0",
    vertex.degenerate && near(vertex.lengths.PA, 0, 1e-9) &&
    C.FIRST_NAMES.every((n) => C.finite(vertex.first[n])));
  const onSide = C.compute(C.start({ P: mid(s.B, s.C) }));
  check("P on side BC keeps every construction point finite",
    C.FIRST_NAMES.every((n) => C.finite(onSide.first[n])) &&
    C.SECOND_NAMES.every((n) => C.finite(onSide.second[n])));
  check("a refused or repeated move leaves the picture alone",
    C.move(s, { type: "toggle", name: "first", value: "yes" }) === null &&
    C.move(s, { type: "reset" }).explored === true && s.explored === false);
  check("the five checkboxes keep the applet's printed names",
    C.OPTION_LABELS.first === "A'B'C'" && C.OPTION_LABELS.second === "A''B''C''" &&
    C.OPTION_LABELS.propeller === "properller" && C.OPTION_LABELS.hint === "hint");
}

done("pompeiu-2");
