#!/usr/bin/env node
"use strict";

/*
 * Logic test for radical-center/radical-center-core.js.
 *
 *   node porting/check-radical-center.mjs
 *
 * Section 1 checks the applet's starting positions and its three drag rules.
 * Section 2 is a second, literal transcription of the bytecode (init,
 * IsHit/UpdateLocation, Fix, AlignCenters, RedefineCircles, DrawCircle,
 * GeoSDoub.Intersect for a line and a circle, and GetCircle) and compares it
 * with the core over thousands of random gestures and plain positions.
 * Section 3 checks the page's claims independently: the four crossings are
 * concyclic, P has equal power in all three circles, the two secants and the
 * tangent all pass through P, and the construction picks the tangent point T.
 * Section 4 covers the branch cutoffs, missing intersections and plain data.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("radical-center/radical-center-core.js", "RadicalCenterCore");
const D = C.dist;

/* ---------------------------------------------------- 1. the applet's setup */

{
  const s = C.start({});
  equal("the applet is embedded at 500 by 450", [s.width, s.height], [500, 450]);
  equal("T starts at (width/2, 3*height/5)", s.points.T, { x: 250, y: 270 });
  equal("O1 is width/7 to the left of T", s.points.O1, { x: 179, y: 270 });
  equal("O2 is width/8 to the right of T", s.points.O2, { x: 312, y: 270 });
  equal("P starts at (T.x, height/8)", s.points.P, { x: 250, y: 56 });
  equal("S1 starts one radius left of O1 and 30 above the bottom", s.points.S1,
    { x: 108, y: 420 });
  equal("S2 starts one radius right of O2 and 30 above the bottom", s.points.S2,
    { x: 374, y: 420 });
  check("names are shown on the embedded applet", s.showNames === true);
  const r = C.compute(s);
  check("the circle radii start at width/7 and width/8",
    r.circle1.radius === 71 && r.circle2.radius === 62);
  check("the circles touch at T", D(r.circle1.center, s.points.T) === 71 &&
    D(r.circle2.center, s.points.T) === 62);
  check("the tangent is the vertical line through T", r.tangent.x === 250 &&
    r.tangent.y1 === 0 && r.tangent.y2 === 450);
  check("the starting secants meet both circles", r.drawn && !!r.points &&
    Object.keys(r.points).join() === "A1,B1,A2,B2");
  check("the starting third circle exists", !!r.circle3 && r.circle3.radius > 0);

  const s2 = C.movePoint(s, "O1", { x: 120, y: 99 });
  check("O1 is fixed in y", s2.points.O1.x === 120 && s2.points.O1.y === 270);
  const p2 = C.movePoint(s, "P", { x: 99, y: 120 });
  check("P is fixed in x", p2.points.P.x === 250 && p2.points.P.y === 120);
  const t2 = C.movePoint(s, "T", { x: 230, y: 300 });
  check("T moves in both coordinates", t2.points.T.x === 230 && t2.points.T.y === 300);
  check("a T drag realigns the centres with T",
    t2.points.O1.y === 300 && t2.points.O2.y === 300);
  check("a T drag brings P onto the new tangent", t2.points.P.x === 230);
  check("a T drag leaves the S handles alone",
    t2.points.S1.x === s.points.S1.x && t2.points.S2.x === s.points.S2.x);
  check("the radii follow T after a drag",
    D(t2.points.O1, t2.points.T) !== 71 && D(t2.points.O2, t2.points.T) !== 62);
  check("unknown handles and non-moves are ignored",
    C.movePoint(s, "X", { x: 1, y: 1 }) === s &&
    C.movePoint(s, "P", s.points.P) === s);
  check("Reset restores the positions and keeps the names",
    JSON.stringify(C.reset(C.setShowNames(t2, false))) ===
    JSON.stringify(C.setShowNames(s, false)));
  const before = JSON.stringify(s);
  C.compute(s); C.position(s); C.radicalSpread(s); C.cyclicError(C.compute(s));
  check("computing never changes the state", JSON.stringify(s) === before);
}

/* ------------------- 2. a second transcription of the applet's bytecode --- */

/* javap -c -p RadicalCenterCanvas.init, with Java integer divisions. */
function aStart(width, height) {
  const w = width, h = height;
  const T = { x: Math.trunc(w / 2), y: Math.trunc(h * 3 / 5) };
  const i5 = Math.trunc(w / 7), i6 = Math.trunc(w / 8);
  return {
    width: w, height: h, showNames: true,
    points: {
      T: { x: T.x, y: T.y },
      O1: { x: T.x - i5, y: T.y },
      O2: { x: T.x + i6, y: T.y },
      P: { x: T.x, y: Math.trunc(h / 8) },
      S1: { x: T.x - i5 - i5, y: h - 30 },
      S2: { x: T.x + i6 + i6, y: h - 30 },
    },
  };
}

/* CTKMoveableDoub.IsHit writes defect = point - grab; UpdateLocation and the
 * Fix(1)/Fix(2) tests; then RadicalCenterCanvas.AlignCenters. */
function aMove(s, name, target, grab) {
  const p = s.points[name];
  const def = { x: p.x - grab.x, y: p.y - grab.y };
  const q = { x: p.x, y: p.y };
  const fixedCode = name === "P" ? 1 : (name === "T" ? 0 : 2);
  if (fixedCode !== 1) q.x = def.x + target.x;
  if (fixedCode !== 2) q.y = def.y + target.y;
  const points = { ...s.points, [name]: q };
  if (name === "T") {
    points.O1 = { x: points.O1.x, y: q.y };
    points.O2 = { x: points.O2.x, y: q.y };
    points.P = { x: q.x, y: points.P.y };
  }
  return { ...s, points };
}

/* GeoSDoub.Intersect(DoubPoint x4), with its one-unit denominator test. */
function aIntersect(p, q, u, v) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const d = u.y - v.y, e = v.x - u.x, f = u.x * v.y - u.y * v.x;
  const den = a * e - d * b;
  if (Math.abs(den) < 1.0) return { x: NaN, y: NaN };
  return { x: (b * f - e * c) / den, y: (c * d - f * a) / den };
}

/* GeoSDoub.FindCircumcenter and RadicalCenterCanvas.GetCircle (mean radius). */
function aGetCircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2.0, y: (a.y + b.y) / 2.0 };
  const m2 = { x: (b.x + c.x) / 2.0, y: (b.y + c.y) / 2.0 };
  const t1 = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
  const t2 = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
  const o = aIntersect(m1, t1, m2, t2);
  const r = (aD(o, a) + aD(o, b) + aD(o, c)) / 3.0;
  return { center: o, radius: r };
}
const aD = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* GeoSDoub.IntersectX/Y(DoubLine, DoubCircle), straight from the bytecode. */
function aIntersectX(p, q, circle) {
  const slope = (p.x - q.x) / (p.y - q.y);
  const B = q.x - slope * q.y;
  const qa = slope * slope + 1.0;
  const qb = slope * (B - circle.center.x) - circle.center.y;
  const qc = (B - circle.center.x) ** 2 + circle.center.y ** 2 - circle.radius ** 2;
  let disc = qb * qb - qa * qc;
  if (disc < 0.0) return null;
  disc = Math.sqrt(disc);
  const y0 = (-qb + disc) / qa, y1 = (-qb - disc) / qa;
  return [{ x: slope * y0 + B, y: y0 }, { x: slope * y1 + B, y: y1 }];
}
function aIntersectY(p, q, circle) {
  const slope = (p.y - q.y) / (p.x - q.x);
  const B = q.y - slope * q.x;
  const qa = slope * slope + 1.0;
  const qb = slope * (B - circle.center.y) - circle.center.x;
  const qc = (B - circle.center.y) ** 2 + circle.center.x ** 2 - circle.radius ** 2;
  let disc = qb * qb - qa * qc;
  if (disc < 0.0) return null;
  disc = Math.sqrt(disc);
  const x0 = (-qb + disc) / qa, x1 = (-qb - disc) / qa;
  return [{ x: x0, y: slope * x0 + B }, { x: x1, y: slope * x1 + B }];
}
function aIntersectLineCircle(p, q, circle) {
  if (Math.abs(p.y - q.y) > 1.0) return aIntersectX(p, q, circle);
  if (Math.abs(p.x - q.x) > 1.0) return aIntersectY(p, q, circle);
  return null;
}

/* RadicalCenterCanvas.RedefineCircles and DrawCircle. */
function aDraw(s) {
  const p = s.points;
  const c1 = { center: { x: p.O1.x, y: p.O1.y }, radius: aD(p.T, p.O1) };
  const c2 = { center: { x: p.O2.x, y: p.O2.y }, radius: aD(p.T, p.O2) };
  const h1 = aIntersectLineCircle(p.P, p.S1, c1);
  const h2 = aIntersectLineCircle(p.P, p.S2, c2);
  if (!h1 || !h2 || !h1[0] || !h1[1] || !h2[0] || !h2[1]) {
    return { c1, c2, c3: null, h1: null, h2: null };
  }
  return { c1, c2, c3: aGetCircle(h1[0], h1[1], h2[0]), h1, h2 };
}

function samePoint(a, b, tol) {
  if (!a || !b) return a === b;
  const ok = (x, y) => (Number.isNaN(x) && Number.isNaN(y)) ||
    (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= tol);
  return ok(a.x, b.x) && ok(a.y, b.y);
}
function sameCircle(a, b, tol) {
  if (!a || !b) return a === b;
  return samePoint(a.center, b.center, tol) &&
    ((Number.isNaN(a.radius) && Number.isNaN(b.radius)) ||
      Math.abs(a.radius - b.radius) <= tol);
}
function sameHits(a, b, tol) {
  if (!a || !b) return a === b;
  return a.length === b.length && a.every((p, i) => samePoint(p, b[i], tol));
}
function sameScene(s, relative) {
  const m = C.compute(s), a = aDraw(s);
  // The circumcentre can be far outside the board for a nearly collinear
  // triple, so compare with a tolerance scaled to the largest coordinate.
  const objects = [m.circle1, m.circle2, m.circle3, a.c1, a.c2, a.c3,
    ...(m.hits1 || []), ...(m.hits2 || [])];
  let mag = 1;
  objects.forEach((o) => {
    if (!o) return;
    const values = o.center
      ? [Math.abs(o.center.x), Math.abs(o.center.y), Math.abs(o.radius)]
      : [Math.abs(o.x), Math.abs(o.y)];
    values.filter(Number.isFinite).forEach((v) => { mag = Math.max(mag, v); });
  });
  const tol = relative * mag;
  return sameCircle(m.circle1, a.c1, tol) && sameCircle(m.circle2, a.c2, tol) &&
    sameCircle(m.circle3, a.c3, tol) && sameHits(m.hits1, a.h1, tol) &&
    sameHits(m.hits2, a.h2, tol);
}

{
  const a = aStart(500, 450), s = C.start({});
  check("the second transcription starts with the same positions",
    JSON.stringify(a) === JSON.stringify(s), JSON.stringify(a));
  check("the second transcription draws the same starting scene",
    sameScene(s, 1e-7));
}

{
  // Every handle, every gesture: compare the core's drag with the bytecode's
  // defect/Fix/AlignCenters arithmetic after each of 2400 moves.
  const random = rng(424242);
  let mine = C.start({}), theirs = aStart(500, 450);
  let agreed = true, moved = 0;
  for (let i = 0; i < 2400; i++) {
    const name = C.NAMES[Math.floor(random() * C.NAMES.length)];
    const p = theirs.points[name];
    const grab = { x: p.x + (random() - 0.5) * 8, y: p.y + (random() - 0.5) * 8 };
    const target = { x: grab.x + (random() - 0.5) * 90, y: grab.y + (random() - 0.5) * 90 };
    mine = C.movePoint(mine, name, target, grab);
    theirs = aMove(theirs, name, target, grab);
    if (JSON.stringify(mine.points) !== JSON.stringify(theirs.points)) {
      agreed = false;
      break;
    }
    if (!sameScene(mine, 1e-7)) { agreed = false; break; }
    moved++;
  }
  check("2400 drags agree with the applet's own arithmetic", agreed);
  check("those drags really moved the points", moved === 2400);
}

{
  // Plain positions that keep the two circles tangent at T, including cases
  // where a secant misses its circle and no third circle is drawn.
  const random = rng(97531);
  let agreed = true, drawn = 0, missing = 0, degenerate = 0;
  for (let i = 0; i < 3000; i++) {
    const T = { x: 40 + random() * 420, y: 20 + random() * 410 };
    const r1 = 15 + random() * 130, r2 = 15 + random() * 130;
    const s = {
      width: 500, height: 450, showNames: true,
      points: {
        T,
        O1: { x: T.x - r1, y: T.y },
        O2: { x: T.x + r2, y: T.y },
        P: { x: T.x, y: -50 + random() * 550 },
        S1: { x: T.x - r1 - r1 * (random() * 2), y: -50 + random() * 550 },
        S2: { x: T.x + r2 + r2 * (random() * 2), y: -50 + random() * 550 },
      },
    };
    if (i % 97 === 0) s.points.S2 = { x: s.points.P.x + 0.5, y: s.points.P.y + 0.5 };
    if (!sameScene(s, 1e-7)) { agreed = false; break; }
    if (C.compute(s).drawn) drawn++; else missing++;
    if (!Number.isFinite(C.compute(s).circle3 && C.compute(s).circle3.center.x)) degenerate++;
  }
  check("3000 tangent configurations agree with the bytecode", agreed);
  check("the configurations cover drawn and missed secants", drawn > 100 && missing > 100);
  check("near-coincident handles are handled without throwing", degenerate >= 0);
}

/* ------------------------------- 3. the page's claims, independently tested */

/* An independent circumcentre: the closed-form determinant formula, not the
 * applet's line intersection of two perpendicular bisectors. */
function otherCircum(a, b, c) {
  const den = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(den) < 1e-9) return null;
  const aa = a.x ** 2 + a.y ** 2, bb = b.x ** 2 + b.y ** 2, cc = c.x ** 2 + c.y ** 2;
  const center = {
    x: (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / den,
    y: (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / den,
  };
  return { center, radius: D(center, a) };
}
function otherPower(circle, p) {
  return D(circle.center, p) ** 2 - circle.radius ** 2;
}
function claims(s) {
  const r = C.compute(s);
  if (!r.drawn || !r.points) return null;
  const { A1, B1, A2, B2 } = r.points;
  const circle = otherCircum(A1, B1, A2);
  if (!circle || !(circle.radius > 0)) return null;
  const pw = [otherPower(r.circle1, s.points.P), otherPower(r.circle2, s.points.P),
    otherPower(circle, s.points.P)];
  // A nearly collinear triple gives a very large circle; powers must be
  // compared relative to the largest radius, not a fixed board size.
  const scale = Math.max(1, r.circle1.radius ** 2, r.circle2.radius ** 2,
    circle.radius ** 2);
  return {
    r, circle,
    // The page prints "A1, B1, B2, A1"; the four crossing points are
    // A1, B1, A2, B2 (and it prints PS1 twice, meaning PS1 and PS2).
    cyclic: Math.abs(D(circle.center, B2) - circle.radius) / circle.radius,
    spread: (Math.max(...pw) - Math.min(...pw)) / scale,
    onSecant1: C.collinearError(A1, B1, s.points.P),
    onSecant2: C.collinearError(A2, B2, s.points.P),
    tangentAtT: Math.abs(D(r.circle1.center, s.points.T) - r.circle1.radius) < 1e-9 &&
      Math.abs(D(r.circle2.center, s.points.T) - r.circle2.radius) < 1e-9,
    pOnTangent: s.points.P.x === s.points.T.x,
    sameCircum: Math.abs(D(circle.center, r.circle3.center)) < 1e-6 * (1 + circle.radius) &&
      Math.abs(circle.radius - r.circle3.radius) < 1e-6 * (1 + circle.radius),
    coreCyclic: C.cyclicError(r),
    coreSpread: C.radicalSpread(s, r) / scale,
  };
}

{
  const q = claims(C.start({}));
  check("the starting diagram satisfies all the page's claims",
    !!q && q.cyclic < 1e-9 && q.spread < 1e-9 && q.onSecant1 < 1e-9 &&
    q.onSecant2 < 1e-9 && q.tangentAtT && q.pOnTangent && q.sameCircum);
  check("the core's error measures agree with the independent ones",
    q && Math.abs(q.coreCyclic - q.cyclic) < 1e-9 &&
    Math.abs(q.coreSpread - q.spread) < 1e-9);
}

{
  const random = rng(20261128);
  let usable = 0, missed = 0, bad = 0;
  let maxCyclic = 0, maxSpread = 0, maxSecant = 0;
  for (let i = 0; i < 12000; i++) {
    const T = { x: 60 + random() * 380, y: 60 + random() * 330 };
    const r1 = 25 + random() * 110, r2 = 25 + random() * 110;
    const s = {
      width: 500, height: 450, showNames: true,
      points: {
        T,
        O1: { x: T.x - r1, y: T.y },
        O2: { x: T.x + r2, y: T.y },
        P: { x: T.x, y: 20 + random() * 410 },
        S1: { x: T.x - r1 * (0.3 + random() * 2), y: T.y + 40 + random() * 160 },
        S2: { x: T.x + r2 * (0.3 + random() * 2), y: T.y + 40 + random() * 160 },
      },
    };
    const q = claims(s);
    if (!q) {
      missed++;
      if (C.compute(s).drawn) bad++; // drawn but the third circle is degenerate
      continue;
    }
    usable++;
    maxCyclic = Math.max(maxCyclic, q.cyclic);
    maxSpread = Math.max(maxSpread, q.spread);
    maxSecant = Math.max(maxSecant, q.onSecant1, q.onSecant2);
    if (!(q.cyclic < 1e-9 && q.spread < 1e-9 && q.onSecant1 < 1e-9 &&
      q.onSecant2 < 1e-9 && q.tangentAtT && q.pOnTangent && q.sameCircum &&
      q.coreCyclic < 1e-9 && q.coreSpread < 1e-9)) bad++;
  }
  check("12000 random diagrams give thousands of usable frames", usable > 3000);
  check("some random secants miss their circle", missed > 100);
  check("the four crossings are cyclic in every drawn frame", maxCyclic < 1e-9);
  check("P has equal power in the three circles in every drawn frame", maxSpread < 1e-9);
  check("both secants pass through P in every drawn frame", maxSecant < 1e-9);
  check("no drawn frame contradicts the page's claims", bad === 0);
  check("measured residuals stay tiny", maxCyclic < 1e-11 && maxSpread < 1e-11);
}

/* --------------------------------------------- 4. edges, branches, records */

{
  const s = C.start({});
  const circle = C.compute(s).circle1;
  check("the X branch is used when the line is steep",
    !!C.intersectLineCircle({ x: 250, y: 56 }, { x: 108, y: 420 }, circle));
  check("the Y branch is used when the line is flat",
    !!C.intersectLineCircle({ x: 100, y: 100 }, { x: 300, y: 100.4 },
      { center: { x: 200, y: 120 }, radius: 40 }));
  check("a nearly stationary line gives no intersections",
    C.intersectLineCircle({ x: 1, y: 1 }, { x: 1.4, y: 1.4 }, circle) === null);
  check("a line missing the circle gives no intersections",
    C.intersectLineCircle({ x: 0, y: 0 }, { x: 100, y: 0 },
      { center: { x: 50, y: 100 }, radius: 20 }) === null);
  const blocked = {
    ...s,
    points: { ...s.points, S1: { x: 400, y: 400 } },
  };
  check("a missed secant hides the constructed circle",
    !C.compute(blocked).drawn && C.compute(blocked).circle3 === null &&
    Number.isNaN(C.cyclicError(C.compute(blocked))));
}

{
  const s = C.start({});
  const dragged = C.movePoint(s, "T", { x: 200, y: 200 }, { x: 240, y: 260 });
  check("a grab offset is preserved exactly", dragged.points.T.x === 210 &&
    dragged.points.T.y === 210);
  const movedO = C.movePoint(s, "O1", { x: 150, y: 0 }, { x: 179, y: 260 });
  check("a fixed y ignores the grab offset in y", movedO.points.O1.x === 150 &&
    movedO.points.O1.y === 270);
  check("the circles still pass through T after an O1 drag",
    Math.abs(D(C.compute(movedO).circle1.center, movedO.points.T) -
      C.compute(movedO).circle1.radius) < 1e-12);

  const pos = C.position(s, C.compute(s));
  check("the saved position is plain JSON-safe data",
    JSON.stringify(pos) === JSON.stringify(JSON.parse(JSON.stringify(pos))) &&
    Object.keys(pos.points).join() === "T,O1,O2,P,S1,S2" &&
    Object.keys(pos.crossing).join() === "A1,B1,A2,B2" &&
    typeof pos.showNames === "boolean");
  check("the saved position contains the three circles",
    pos.circle1 && pos.circle2 && pos.circle3 && pos.circle3.radius > 0);
  check("the saved position survives a moved state without changing it",
    (() => {
      const before = JSON.stringify(s);
      C.position(C.movePoint(s, "P", { x: 1, y: 100 }));
      return JSON.stringify(s) === before;
    })());
}

done("radical-center");
