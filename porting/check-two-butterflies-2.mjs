#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-butterflies-2/two-butterflies-2-core.js.
 *
 *   node porting/check-two-butterflies-2.mjs
 *
 * Checked: the applet's init() (angles, the east/west B' points, the rebuilt
 * red circle) against a second, literal transcription of the bytecode over
 * many random sequences; every dot against a parametric line intersection
 * (a different formula from the core's a*x+b*y+c form); the drag rules
 * (rim points stay on their circle, B' rebuilds only its own circle, A and B
 * rebuild both); the page's claim that the butterflies need not share a
 * circle as long as both circles pass through A and B — a partner butterfly
 * through the other colour's four dots is built with an independent
 * quadratic solver and the fourth dot is checked to coincide; the porism
 * claim, by closing the chain from dozens of starting points; the necessity
 * of passing through A and B, by perturbing a circle off A and B; and the
 * applet's Finished() quirk (the first three blue dots matching any distinct
 * red dots, in any order, turns the eyes full without the fourth matching).
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-butterflies-2/two-butterflies-2-core.js", "TwoButterflies2Core");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const SIDES = [[0, 1], [1, 3], [3, 2], [2, 0]];

/* ------------------------- independent transcriptions ---------------------- */

/** Parametric line intersection: a + t(b-a) = c + u(d-c). */
function paramIntersect(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const det = rx * sy - ry * sx;
  if (Math.abs(det) < 1e-12) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

function paramDots(s, points) {
  return SIDES.map(([i, j]) => paramIntersect(points[i], points[j], s.A, s.B));
}

/** Circumcentre as the meeting of two perpendicular bisectors. */
function independentCircumcircle(a, b, c) {
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const perp = (p, q) => { const m = mid(p, q); return [m, { x: m.x - (q.y - p.y), y: m.y + (q.x - p.x) }]; };
  const [p1, p2] = perp(a, b);
  const [p3, p4] = perp(a, c);
  const centre = paramIntersect(p1, p2, p3, p4);
  if (!centre) return null;
  return { x: centre.x, y: centre.y, r: dist(centre, a) };
}

function independentPlace(p, circle) {
  const d = dist(p, circle);
  if (d < 0.1) return { x: p.x, y: p.y };
  return { x: circle.x + circle.r * (p.x - circle.x) / d, y: circle.y + circle.r * (p.y - circle.y) / d };
}

/** The other circle crossing, by the general quadratic in t. */
function independentSecond(circle, onPt, throughPt) {
  const dx = throughPt.x - onPt.x, dy = throughPt.y - onPt.y;
  const fx = onPt.x - circle.x, fy = onPt.y - circle.y;
  const A = dx * dx + dy * dy;
  if (A < 1e-18) return null;
  const B = 2 * (fx * dx + fy * dy);
  const Cc = fx * fx + fy * fy - circle.r * circle.r;
  const disc = B * B - 4 * A * Cc;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const roots = [(-B + sq) / (2 * A), (-B - sq) / (2 * A)].filter((t) => Math.abs(t) > 1e-9);
  if (roots.length !== 1) return null;
  return { x: onPt.x + roots[0] * dx, y: onPt.y + roots[0] * dy };
}

/** init() transcribed again, with its own circumcentre and radial slide. */
function appletStart(seq, width = 400, height = 300) {
  let k = 0;
  const random = () => seq[k++];
  const cx = width / 2, cy = height / 2;
  const radius = Math.trunc(Math.min(width, height) / 3);
  const circleP = { x: cx, y: cy, r: radius };
  const on = (circle, ang) => ({ x: circle.x + circle.r * Math.cos(ang), y: circle.y + circle.r * Math.sin(ang) });
  const P = [];
  for (let i = 0; i < 4; i++) P.push(on(circleP, (Math.PI / 2) * (i + random())));
  let circleQ = { x: cx, y: cy, r: radius };
  let Q = [];
  for (let i = 0; i < 4; i++) Q.push(on(circleQ, (Math.PI / 2) * (i + random())));
  const A = on(circleP, (Math.PI / 4) * random() + 1.1780972450961724);
  const B = on(circleP, (Math.PI / 4) * random() + 4.319689898685965);
  const BP = { x: cx + radius, y: cy };
  const BQ = { x: cx - radius + 30, y: cy };
  const rebuilt = independentCircumcircle(A, B, BQ);
  if (rebuilt) {
    circleQ = rebuilt;
    Q = Q.map((q) => independentPlace(q, circleQ));
  }
  return { A, B, BP, BQ, P, Q, circleP, circleQ };
}

/** Finished(): first three blue dots, any distinct red dot within 1.3. */
function independentFinished(dotsP, dotsQ) {
  if (!dotsP[0]) return false;
  const pool = dotsQ.slice();
  for (let i = 0; i < 3; i++) {
    const k = pool.findIndex((q) => q && dotsP[i] && dist(dotsP[i], q) < 1.3);
    if (k < 0) return false;
    pool.splice(k, 1);
  }
  return true;
}

/** A butterfly on `circle` whose sides run through dots[0..2] from startPt. */
function chainThrough(circle, startPt, dots) {
  const r0 = { x: startPt.x, y: startPt.y };
  const r1 = independentSecond(circle, r0, dots[0]);
  if (!r1) return null;
  const r3 = independentSecond(circle, r1, dots[1]);
  if (!r3) return null;
  const r2 = independentSecond(circle, r3, dots[2]);
  if (!r2) return null;
  return [r0, r1, r2, r3];
}

/* ------------------------------- 1. init() --------------------------------- */

{
  const rand = rng(7653);
  for (let trial = 0; trial < 40; trial++) {
    const seq = Array.from({ length: 12 }, () => rand());
    let k = 0;
    const s = C.start({ random: () => seq[k++] });
    const applet = appletStart(seq);
    const tol = 1e-9;
    const same =
      closePoint(s.A, applet.A, tol) && closePoint(s.B, applet.B, tol) &&
      closePoint(s.BP, applet.BP, tol) && closePoint(s.BQ, applet.BQ, tol) &&
      close(s.circleP.x, applet.circleP.x, tol) && close(s.circleP.y, applet.circleP.y, tol) &&
      close(s.circleP.r, applet.circleP.r, tol) &&
      close(s.circleQ.x, applet.circleQ.x, 1e-7) && close(s.circleQ.y, applet.circleQ.y, 1e-7) &&
      close(s.circleQ.r, applet.circleQ.r, 1e-7) &&
      s.P.every((p, i) => closePoint(p, applet.P[i], tol)) &&
      s.Q.every((p, i) => closePoint(p, applet.Q[i], 1e-7));
    check(`init trial=${trial}: start matches a second transcription of init()`, same);
    check(`init trial=${trial}: both circles pass through A and B`,
      C.claims(s).throughAB && C.claims(s).inscribed);
  }
  const t = C.start({ seed: 42 });
  check("start: the seeded start is repeatable",
    JSON.stringify(C.start({ seed: 42 }).P) === JSON.stringify(t.P));
  check("start: radius is int(min(400,300)/3) = 100 about (200,150)",
    t.circleP.r === 100 && t.circleP.x === 200 && t.circleP.y === 150);
  check("start: BP is the east point and BQ sits 30 units east of the west point",
    closePoint(t.BP, { x: 300, y: 150 }, 1e-12) && closePoint(t.BQ, { x: 130, y: 150 }, 1e-12));
}

/* --------------------- 2. dots against a second formula -------------------- */

{
  const rand = rng(19205);
  let compared = 0;
  for (let trial = 0; trial < 120; trial++) {
    let s = C.start({ seed: 3000 + trial, random: rand });
    /* A few drags, so the circles are no longer concentric. */
    s = C.withPoint(s, "A", { x: 120 + rand() * 160, y: 60 + rand() * 180 });
    s = C.withPoint(s, "BQ", { x: 60 + rand() * 280, y: 40 + rand() * 220 });
    s = C.withPoint(s, "P2", { x: rand() * 400, y: rand() * 300 });
    const m = C.measurements(s);
    const dotsP = paramDots(s, s.P);
    const dotsQ = paramDots(s, s.Q);
    const tol = 1e-6;
    /* The core keeps GeoSDoub's |det| <= 1 "parallel" test, so a side that is
     * nearly parallel to AB is null there while the parametric formula still
     * returns a (wild) point. Accept a null exactly when |det| <= 1. */
    const appletDet = (a, b, c, d) => {
      const a1 = a.y - b.y, b1 = b.x - a.x, a2 = c.y - d.y, b2 = d.x - c.x;
      return a1 * b2 - a2 * b1;
    };
    const detNull = (points, i) => {
      const [u, v] = SIDES[i];
      return Math.abs(appletDet(points[u], points[v], s.A, s.B)) <= 1;
    };
    let same = true;
    for (let i = 0; i < 4; i++) {
      same = same &&
        ((m.dotsP[i] === null && detNull(s.P, i)) || closePoint(m.dotsP[i], dotsP[i], tol)) &&
        ((m.dotsQ[i] === null && detNull(s.Q, i)) || closePoint(m.dotsQ[i], dotsQ[i], tol));
    }
    same = same && m.finished === independentFinished(m.dotsP, m.dotsQ);
    if (!same) check(`dots trial=${trial}: core dots match the parametric formula`, false);
    const cl = C.claims(s);
    check(`dots trial=${trial}: circles still pass through A and B after drags`,
      cl.throughAB && cl.inscribed);
    compared++;
  }
  check(`dots were compared on ${compared} dragged diagrams`, compared >= 120);
}

/* ------------------------------- 3. drag rules ----------------------------- */

{
  const s = C.start({ seed: 77 });
  const p1 = C.withPoint(s, "P0", { x: 390, y: 20 });
  check("dragging P0 keeps it on the blue circle",
    close(dist(p1.P[0], p1.circleP), p1.circleP.r, 1e-9));
  check("dragging P0 leaves the circles and the red points alone",
    JSON.stringify(p1.circleP) === JSON.stringify(s.circleP) &&
    JSON.stringify(p1.circleQ) === JSON.stringify(s.circleQ) &&
    JSON.stringify(p1.Q) === JSON.stringify(s.Q));
  const q3 = C.withPoint(s, "Q3", { x: 5, y: 290 });
  check("dragging Q3 keeps it on the red circle",
    close(dist(q3.Q[3], q3.circleQ), q3.circleQ.r, 1e-9) &&
    JSON.stringify(q3.circleP) === JSON.stringify(s.circleP));
  const bp = C.withPoint(s, "BP", { x: 340, y: 90 });
  check("dragging BP rebuilds only the blue circle, through A, B and BP",
    JSON.stringify(bp.circleQ) === JSON.stringify(s.circleQ) &&
    JSON.stringify(bp.Q) === JSON.stringify(s.Q) &&
    close(dist(bp.circleP, bp.A), bp.circleP.r, 1e-7) &&
    close(dist(bp.circleP, bp.BP), bp.circleP.r, 1e-7) &&
    bp.P.every((p) => close(dist(bp.circleP, p), bp.circleP.r, 1e-7)));
  const bq = C.withPoint(s, "BQ", { x: 40, y: 210 });
  check("dragging BQ rebuilds only the red circle, through A, B and BQ",
    JSON.stringify(bq.circleP) === JSON.stringify(s.circleP) &&
    JSON.stringify(bq.P) === JSON.stringify(s.P) &&
    close(dist(bq.circleQ, bq.A), bq.circleQ.r, 1e-7) &&
    close(dist(bq.circleQ, bq.BQ), bq.circleQ.r, 1e-7));
  const a = C.withPoint(s, "A", { x: 150, y: 70 });
  check("dragging A rebuilds both circles, both still through A and B",
    C.claims(a).throughAB && C.claims(a).inscribed &&
    close(dist(a.circleP, a.BP), a.circleP.r, 1e-7) &&
    close(dist(a.circleQ, a.BQ), a.circleQ.r, 1e-7));
  const b = C.withPoint(s, "B", { x: 280, y: 230 });
  check("dragging B rebuilds both circles, both still through A and B",
    C.claims(b).throughAB && C.claims(b).inscribed);
  check("an unknown handle is ignored", C.withPoint(s, "Z9", { x: 1, y: 2 }) === s);
  check("dragging does not change the original position",
    JSON.stringify(s) === JSON.stringify(C.start({ seed: 77 })));
}

/* -------------------- 4. the theorem: three force the fourth --------------- */

{
  const rand = rng(525);
  let built = 0;
  for (let trial = 0; trial < 150; trial++) {
    let s = C.start({ seed: 5000 + trial, random: rand });
    if (trial % 3 === 1) s = C.withPoint(s, "BP", { x: 80 + rand() * 240, y: 40 + rand() * 220 });
    if (trial % 3 === 2) s = C.withPoint(s, "A", { x: 100 + rand() * 200, y: 60 + rand() * 180 });
    const dots = paramDots(s, s.P);
    if (!dots.every(Boolean)) continue;
    const Q = chainThrough(s.circleQ, s.Q[0], dots);
    if (!Q) continue;
    const partner = { ...s, Q };
    const m = C.measurements(partner);
    check(`theorem trial=${trial}: a red butterfly through the blue dots matches all four`,
      m.defined && m.gaps.every((g) => g < 1e-6), `gaps=${m.gaps}`);
    check(`theorem trial=${trial}: the core's own partner builder agrees`,
      C.partnerGap(s) < 1e-6 && C.withPartner(partner).Q.every((p, i) => closePoint(p, Q[i], 1e-6)));
    if (s.circleP.x !== s.circleQ.x || s.circleP.r !== s.circleQ.r) built++;
    /* The converse direction: a blue butterfly through the red dots. */
    const rdots = paramDots(s, s.Q);
    const P = rdots.every(Boolean) ? chainThrough(s.circleP, s.P[0], rdots) : null;
    if (P) {
      const back = C.measurements({ ...s, P });
      check(`theorem trial=${trial}: a blue butterfly through the red dots matches all four`,
        back.defined && back.gaps.every((g) => g < 1e-6));
    }
  }
  check(`the partner construction was checked with the circles genuinely different (${built} times)`,
    built >= 50);
}

/* --------------------------- 5. the porism claim --------------------------- */

{
  const s = C.withPoint(C.start({ seed: 9 }), "A", { x: 170, y: 90 });
  const dots = paramDots(s, s.P);
  let ok = 0;
  for (let k = 0; k < 72; k++) {
    const startPt = C.pointOnCircle(s.circleQ, 0.31 + k * 0.087);
    const Q = chainThrough(s.circleQ, startPt, dots);
    if (!Q) continue;
    const fourth = paramIntersect(Q[2], Q[0], s.A, s.B);
    if (fourth && dots[3] && dist(fourth, dots[3]) < 1e-6) ok++;
  }
  check(`porism: chains through the same four dots close from ${ok} starting points`, ok >= 60);
}

/* ---------------- 6. both circles must pass through A and B ---------------- */

{
  let s = C.withPoint(C.start({ seed: 3 }), "A", { x: 150, y: 80 });
  const perturbed = {
    ...s,
    circleQ: { x: s.circleQ.x + 17, y: s.circleQ.y + 9, r: s.circleQ.r },
  };
  perturbed.Q = s.Q.map((q) => independentPlace(q, perturbed.circleQ));
  check("perturbing the red circle off A and B breaks throughAB", !C.claims(perturbed).throughAB);
  check("with a circle off A and B, three matching dots no longer force the fourth",
    C.partnerGap(perturbed) > 0.5, `fourth gap=${C.partnerGap(perturbed)}`);
  check("passing through A and B, the fourth gap closes", C.partnerGap(s) < 1e-6);
}

/* --------------------- 7. the applet's Finished() quirk -------------------- */

{
  const s = C.start({ seed: 21 });
  const dots = paramDots(s, s.P);
  /* A red butterfly through the blue dots in the order 1,0,2 instead of 0,1,2. */
  const permuted = chainThrough(s.circleQ, s.Q[0], [dots[1], dots[0], dots[2]]);
  check("quirk fixture: the permuted chain could be built", Boolean(permuted));
  if (permuted) {
    const t = { ...s, Q: permuted };
    const m = C.measurements(t);
    const cl = C.claims(t);
    check("the applet's condition fires on a permuted match of three dots", m.finished);
    check("...even though the corresponding first three do not match", !cl.firstThreeMatch);
    check("...and the fourth corresponding dots are far apart", cl.fourthGap > 1);
  }
  const matched = C.withPartner(s);
  check("a true corresponding match also satisfies the applet's condition",
    C.measurements(matched).finished && C.claims(matched).firstThreeMatch);
  check("a fresh start does not satisfy it", !C.measurements(s).finished);
}

/* --------------------------- 8. degenerate drags --------------------------- */

{
  const s = C.start({ seed: 31 });
  /* BP exactly on the line AB: no circumcircle of A, B, BP exists. */
  const onLine = { x: (s.A.x + s.B.x) / 2, y: (s.A.y + s.B.y) / 2 };
  const t = C.withPoint(s, "BP", onLine);
  check("collinear A, B, BP keeps the old blue circle (no NaNs)",
    JSON.stringify(t.circleP) === JSON.stringify(s.circleP) &&
    t.P.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  const u = C.withPoint(s, "A", { x: s.B.x, y: s.B.y });
  check("A dragged onto B keeps both old circles (no NaNs)",
    JSON.stringify(u.circleP) === JSON.stringify(s.circleP) &&
    JSON.stringify(u.circleQ) === JSON.stringify(s.circleQ));
}

/* ------------------------------ 9. the result ------------------------------ */

{
  const s = C.start({ seed: 5 });
  check("a fresh picture has no result", C.result(s) === null);
  check("the matched picture ends as done, never win or lose",
    C.result(C.withPartner(s)) === "done");
  check("the partner of a matched picture is the picture itself",
    C.measurements(C.withPartner(C.withPartner(s))).gaps.every((g) => g < 1e-6));
}

done("two-butterflies-2");
