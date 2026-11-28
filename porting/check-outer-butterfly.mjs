#!/usr/bin/env node
"use strict";

/*
 * Logic test for outer-butterfly/outer-butterfly-core.js.
 *
 *   node porting/check-outer-butterfly.mjs
 *
 * Checked: OuterButterflyCanvas.Reset is transcribed a second time from the
 * bytecode and compared over many seeds; Draw is transcribed a second time
 * (GeoSDoub.IntersectX/IntersectY/Intersect) and compared with the core on
 * hundreds of positions, including moved points, changed radii and tilted
 * classifiers; the page's claim is checked exhaustively over hundreds of
 * aligned drawings (inside and outside the circle); its failure after moving
 * M or sliding the classifier is checked; the complete-quadrangle form (B)
 * from the article the applet links to is checked on two hundred constructed
 * quadrangles with arbitrary classifier directions; and the option/mouse
 * behaviour is checked at the edges.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("outer-butterfly/outer-butterfly-core.js", "OuterButterflyCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => Boolean(p && q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* ------------------------------ the applet's methods, transcribed again ---- */

/** GeoSDoub.Intersect(P1,P2,P3,P4): the ax+by+c form straight from javap. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) <= 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - b2 * c1) / det,
    y: (c1 * a2 - c2 * a1) / det,
  };
}

/** GeoSDoub.IntersectX(DoubLine,DoubCircle): x = k*y + b. */
function appletIntersectX(p, q, c, r) {
  const k = (p.x - q.x) / (p.y - q.y);
  const b = q.x - k * q.y;
  const A = k * k + 1;
  const B = k * (b - c.x) - c.y;
  const Cc = c.y * c.y + (b - c.x) * (b - c.x) - r * r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t1 = (-B + s) / A, t2 = (-B - s) / A;
  return [{ x: k * t1 + b, y: t1 }, { x: k * t2 + b, y: t2 }];
}

/** GeoSDoub.IntersectY(DoubLine,DoubCircle): y = k*x + b. */
function appletIntersectY(p, q, c, r) {
  const k = (p.y - q.y) / (p.x - q.x);
  const b = q.y - k * q.x;
  const A = k * k + 1;
  const B = k * (b - c.y) - c.x;
  const Cc = c.x * c.x + (b - c.y) * (b - c.y) - r * r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t1 = (-B + s) / A, t2 = (-B - s) / A;
  return [{ x: t1, y: k * t1 + b }, { x: t2, y: k * t2 + b }];
}

function appletIntersectLineCircle(p, q, c, r) {
  if (Math.abs(p.y - q.y) > 1) return appletIntersectX(p, q, c, r);
  if (Math.abs(p.x - q.x) > 1) return appletIntersectY(p, q, c, r);
  return null;
}

/** OuterButterflyCanvas.Reset, with Math.random supplied by a sequence. */
function appletReset(seq, width = 400, height = 300) {
  let k = 0;
  const random = () => seq[k++];
  const base = Math.min(width, height) / 4;
  const center = { x: width / 2, y: 2 * height / 5 };
  const P = { x: center.x + base, y: center.y };
  const M = { x: center.x, y: center.y + 7 * base / 5 };
  const angleA = 6 * Math.PI / 5 + random() * Math.PI / 4;
  const angleC = Math.PI / 6 + random() * Math.PI / 4;
  const A = { x: center.x + base * Math.cos(angleA), y: center.y + base * Math.sin(angleA) };
  const C = { x: center.x + base * Math.cos(angleC), y: center.y - base * Math.sin(angleC) };
  return { center, P, M, A, C, line: { p: { x: M.x - 200, y: M.y }, q: { x: M.x + 200, y: M.y } }, used: k };
}

/** OuterButterflyCanvas.Draw, in the applet's own order and naming. */
function appletDraw(s) {
  const r = dist(s.center, s.P);
  const u = appletIntersectLineCircle(s.M, s.A, s.center, r);
  const v = appletIntersectLineCircle(s.M, s.C, s.center, r);
  if (!u || !v) return null;
  const AP = u[0].y > u[1].y ? u[0] : u[1], BP = u[0].y > u[1].y ? u[1] : u[0];
  const CP = v[0].y > v[1].y ? v[0] : v[1], DP = v[0].y > v[1].y ? v[1] : v[0];
  const X = appletIntersect(CP, BP, s.line.p, s.line.q);
  const Y = appletIntersect(AP, DP, s.line.p, s.line.q);
  const Z = appletIntersect(s.M, s.A, s.line.p, s.line.q);
  const W = appletIntersect(s.M, s.C, s.line.p, s.line.q);
  if (![X, Y, Z, W].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
  return {
    A: AP, B: BP, C: CP, D: DP, X, Y, Z, W,
    mx: dist(s.M, X), my: dist(s.M, Y),
    ox: dist(s.center, X), oy: dist(s.center, Y),
    oz: dist(s.center, Z), ow: dist(s.center, W),
  };
}

/* ---------------------------------------- 1. Reset against the bytecode --- */

{
  const rand = rng(7072);
  for (let trial = 0; trial < 24; trial++) {
    const seq = Array.from({ length: 8 }, () => rand());
    let k = 0;
    const s = C.start({ seed: 1000 + trial, random: () => seq[k++] });
    const a = appletReset(seq);
    const tol = 1e-12;
    check(`Reset ${trial}: centre`, closePoint(s.center, a.center, tol));
    check(`Reset ${trial}: circle point P`, closePoint(s.P, a.P, tol));
    check(`Reset ${trial}: nexus M outside the circle`,
      closePoint(s.M, a.M, tol) && dist(s.M, s.center) > C.radius(s));
    check(`Reset ${trial}: A and C from the applet's angles`,
      closePoint(s.A, a.A, tol) && closePoint(s.C, a.C, tol));
    check(`Reset ${trial}: horizontal classifier through M`,
      closePoint(s.line.p, a.line.p, tol) && closePoint(s.line.q, a.line.q, tol));
    check(`Reset ${trial}: the random sequence is used exactly twice`, a.used === 2 && k === 2);
  }
  const s = C.start({ seed: 7072 });
  check("M starts 7/5 of a radius below O", close(s.M.y - s.center.y, 7 * C.radius(s) / 5, 1e-12));
  check("the default circle radius is min(w,h)/4", close(C.radius(s), 75, 1e-12));
}

/* ----------------- 2. Draw: compare with the transcribed bytecode --------- */

function secondDrawAgrees(s) {
  const draw = appletDraw(s);
  const m = C.measurements(s);
  if (!draw || !m.defined) return !draw && !m.defined;
  const tol = 1e-7 * Math.max(1, C.radius(s));
  return ["A", "B", "C", "D", "X", "Y", "Z", "W"].every((key) => closePoint(m[key], draw[key], tol)) &&
    ["mx", "my", "ox", "oy", "oz", "ow"].every((key) => close(m[key], draw[key], tol));
}

{
  const rand = rng(4242);
  const cases = [];
  for (let i = 0; i < 100; i++) cases.push(C.start({ seed: 30000 + i }));
  for (let i = 0; i < 100; i++) {
    let s = C.start({ seed: 40000 + i });
    const r = C.radius(s);
    const angleA = rand() * 2 * Math.PI, angleC = rand() * 2 * Math.PI;
    s = C.withPoint(s, "A", {
      x: s.center.x + r * Math.cos(angleA), y: s.center.y + r * Math.sin(angleA),
    });
    s = C.withPoint(s, "C", {
      x: s.center.x + r * Math.cos(angleC), y: s.center.y + r * Math.sin(angleC),
    });
    s = C.withPoint(s, "M", {
      x: s.center.x + (rand() * 2 - 1) * 170, y: s.center.y + (rand() * 2 - 1) * 180,
    });
    s = C.withPoint(s, "P", { x: s.center.x + 30 + rand() * 60, y: s.center.y });
    s = C.withPoint(s, "O", { x: s.center.x, y: 80 + rand() * 80 });
    const mid = { x: s.center.x + (rand() * 2 - 1) * 90, y: s.center.y + (rand() * 2 - 1) * 150 };
    if (rand() < 0.4) {
      /* A tilted classifier is outside the applet's mouse range but is a
         valid line for the theorem and for Draw's intersection formulas. */
      const dir = { x: 100, y: (rand() * 2 - 1) * 90 };
      s = { ...s, line: { p: { x: mid.x - dir.x, y: mid.y - dir.y }, q: { x: mid.x + dir.x, y: mid.y + dir.y } } };
    } else s = C.withLine(s, mid);
    cases.push(s);
  }
  let compared = 0;
  for (let i = 0; i < cases.length; i++) {
    const s = cases[i];
    if (C.measurements(s).defined) compared++;
    if (!secondDrawAgrees(s)) {
      check(`Draw ${i}: the core matches the transcribed bytecode`, false,
        JSON.stringify({ s, m: C.measurements(s), draw: appletDraw(s) }));
    } else check(`Draw ${i}: the core matches the transcribed bytecode`, true);
  }
  check(`Draw was compared on ${compared} defined diagrams`, compared >= 180);
}

/* ------------------- 3. the page's claim, over aligned drawings ----------- */

{
  const rand = rng(7072);
  let aligned = 0, outside = 0, inside = 0, worst = 0;
  for (let trial = 0; trial < 400; trial++) {
    let s = C.start({ seed: 90000 + trial });
    /* Vary the circle and both secant ends, then put M and the classifier
       back in the applet's starting relation: M on the perpendicular to the
       classifier through O, with the classifier passing through M. */
    const r = 40 + rand() * 50;
    s = C.withPoint(s, "P", { x: s.center.x + r, y: s.center.y });
    const angleA = rand() * 2 * Math.PI, angleC = rand() * 2 * Math.PI;
    s = C.withPoint(s, "A", {
      x: s.center.x + r * Math.cos(angleA), y: s.center.y + r * Math.sin(angleA),
    });
    s = C.withPoint(s, "C", {
      x: s.center.x + r * Math.cos(angleC), y: s.center.y + r * Math.sin(angleC),
    });
    const offset = (rand() * 2 - 1) * 170;
    s = C.withPoint(s, "M", { x: s.center.x, y: s.center.y + offset });
    s = C.withLine(s, { x: s.M.x, y: s.M.y });
    const m = C.measurements(s), cl = C.claims(s);
    check(`aligned ${trial}: all four crossings are defined`, m.defined);
    if (!m.defined) continue;
    check(`aligned ${trial}: M is on the perpendicular through the classifier`, m.aligned);
    check(`aligned ${trial}: M is the midpoint of XY`, cl.midpoint,
      `MX=${m.mx}, MY=${m.my}`);
    check(`aligned ${trial}: X and Y are equally far from O`, cl.centreEqual,
      `OX=${m.ox}, OY=${m.oy}`);
    check(`aligned ${trial}: MA*MB = MC*MD = |OM^2-r^2|`, cl.powerOnSpikes);
    check(`aligned ${trial}: the upper/lower naming follows Draw`,
      m.A.y > m.B.y && m.C.y > m.D.y);
    check(`aligned ${trial}: A, B, C, D lie on the circle`,
      [m.A, m.B, m.C, m.D].every((p) => close(dist(p, s.center), r, 1e-7)));
    worst = Math.max(worst, Math.abs(m.mx - m.my));
    if (Math.abs(offset) > r) outside++; else inside++;
    aligned++;
  }
  check(`hundreds of aligned drawings were checked (${aligned})`, aligned >= 380);
  check(`the claim holds both outside (${outside}) and inside (${inside}) the circle`,
    outside > 100 && inside > 100);
  check("the largest midpoint error found is tiny", worst < 1e-7, `worst=${worst}`);
}

/* ------------------- 4. moving M or the classifier breaks the claim ------- */

{
  const s = C.start({ seed: 7072 });
  const m0 = C.measurements(s);
  check("the starting drawing satisfies the claim", C.claims(s).midpoint && m0.aligned);
  for (const dx of [12, 40, -25, -60]) {
    const bad = C.withPoint(s, "M", { x: s.M.x + dx, y: s.M.y });
    const cl = C.claims(bad);
    check(`M shifted by ${dx} is no longer aligned`, !cl.aligned);
    check(`M shifted by ${dx} breaks MX = MY`, !cl.midpoint,
      `MX=${cl.measurements.mx} MY=${cl.measurements.my}`);
  }
  let broken = 0;
  for (let i = 1; i <= 40; i++) {
    const bad = C.withLine(s, { x: s.M.x, y: s.M.y + i });
    const m = bad && C.measurements(bad);
    if (m.defined && !m.aligned && Math.abs(m.mx - m.my) > 1e-4) broken++;
  }
  check(`sliding the classifier away from M breaks the claim (${broken}/40)`, broken >= 38);

  /* Degenerate positions must not throw or produce NaN coordinates. */
  const onCircleM = C.withPoint(s, "M", { ...s.A });
  const deg = C.measurements(onCircleM);
  check("M on the circle gives no butterfly", !deg.defined || !C.claims(onCircleM).midpoint);
  const same = C.withPoint(s, "C", { ...s.A });
  const sameM = C.measurements(same);
  check("identical secants collapse the two wing tips together",
    !sameM.defined || closePoint(sameM.X, sameM.Y, 1e-7));
  const zero = C.withPoint(s, "P", { ...s.center });
  check("a zero-radius drag keeps the radius finite", Number.isFinite(C.radius(zero)) && C.radius(zero) > 0);
}

/* ------------- 5. the article's complete-quadrangle form (B) -------------- */

{
  const rand = rng(12345);
  const O = { x: 200, y: 120 }, r = 75;
  const foot = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    return { x: a.x + t * dx, y: a.y + t * dy };
  };
  const secant = (z, angle) => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const p = { x: z.x, y: z.y }, q = { x: z.x + dx, y: z.y + dy };
    const a = dx * dx + dy * dy;
    const b = 2 * ((p.x - O.x) * dx + (p.y - O.y) * dy);
    const c = (p.x - O.x) ** 2 + (p.y - O.y) ** 2 - r * r;
    const disc = b * b - 4 * a * c;
    if (disc <= 0) return null;
    const s = Math.sqrt(disc);
    return [-1, 1].map((sign) => ({
      x: p.x + (-b + sign * s) / (2 * a) * dx,
      y: p.y + (-b + sign * s) / (2 * a) * dy,
    }));
  };
  let built = 0;
  for (let trial = 0; trial < 320 && built < 200; trial++) {
    const angle = rand() * Math.PI;
    const along = (rand() * 2 - 1) * 100;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const p = { x: O.x - 150 * dir.x, y: O.y - 150 * dir.y };
    const q = { x: O.x + 150 * dir.x, y: O.y + 150 * dir.y };
    const F = foot(O, p, q);
    const Z = { x: F.x + along * dir.x, y: F.y + along * dir.y };
    const W = { x: 2 * F.x - Z.x, y: 2 * F.y - Z.y };
    const ab = secant(Z, rand() * Math.PI), cd = secant(W, rand() * Math.PI);
    if (!ab || !cd) continue;
    const M = C.lineIntersection(ab[0], ab[1], cd[0], cd[1]);
    if (!M) continue;
    const upper = (u, v) => (u.y < v.y ? [u, v] : [v, u]);
    const [A] = upper(ab[0], ab[1]), [Cc] = upper(cd[0], cd[1]);
    const s = { ...C.start({ seed: trial }), center: O, P: { x: O.x + r, y: O.y }, M, A, C: Cc, line: { p, q } };
    const m = C.measurements(s), cl = C.claims(s);
    if (!m.defined) continue;
    built++;
    check(`quadrangle ${built}: AB and CD meet the line equally far from O`, cl.balanced,
      `OZ=${m.oz} OW=${m.ow}`);
    check(`quadrangle ${built}: the other two sides meet it equally far from O`, cl.quadrangle,
      `OX=${m.ox} OY=${m.oy}`);
  }
  check(`formulation (B) was checked on ${built} constructed quadrangles`, built >= 150);
}

/* ---------------------- 6. options, immutability and the demo result ------ */

{
  const s = C.start({ seed: 7072 });
  check("an illustration can never win or lose", C.result(s) === null);
  const moved = C.withPoint(s, "M", { x: 201, y: 226 });
  check("withPoint leaves the old position alone", s.M.x === 200 && s.M.y === 225 && moved.M.x === 201);
  check("an unknown handle is ignored", C.withPoint(s, "Z", { x: 1, y: 2 }) === s);
  const slid = C.withLine(s, { x: 180, y: 225 });
  check("withLine keeps the line horizontal",
    slid.line.p.y === slid.line.q.y && slid.line.q.x - slid.line.p.x === 400);
  const coloured = C.withOption(s, "colorIt", true);
  const xored = C.withOption(coloured, "xor", true);
  check("XOR needs colour it", !s.flags.xor && !C.withOption(s, "xor", true).flags.xor && xored.flags.xor);
  check("turning colour it off also turns XOR off", !C.withOption(xored, "colorIt", false).flags.xor);
  const fresh = C.reset(s);
  check("Reset changes the seed but keeps the panel's choices", fresh.seed === s.seed + 1 && fresh.flags.xor === s.flags.xor);
  check("Reset leaves the old position alone", s.seed === 7072 && s.A.x !== fresh.A.x);
  const projected = C.onCircle(s, { x: 900, y: 900 });
  check("dragging A or C snaps it to the circle", close(dist(projected, s.center), C.radius(s), 1e-9));
}

done("outer-butterfly");
