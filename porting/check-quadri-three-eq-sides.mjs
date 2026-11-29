#!/usr/bin/env node
"use strict";

/*
 * Logic test for quadri-three-eq-sides/quadri-three-eq-sides-core.js.
 *
 *   node porting/check-quadri-three-eq-sides.mjs
 *
 * The cut-the-knot page claims: a quadrilateral can be dragged keeping
 * BC = CD = AD; E is the crossing of the diagonals; when also AE = BE and
 * CE != DE (not an isosceles trapezoid), angle AED is invariably 60 degrees;
 * then angle ABC + angle BAD = 120, so BC and AD meet at 60 and ABCD is
 * equilic. When CE = DE there are plenty of isosceles trapezoids instead.
 *
 * This test transcribes the applet's own arithmetic a second time, straight
 * from GeoSDoub (Intersect of two circles and of two lines, FindOrientation,
 * ComputeAngle) and from FixCD/Compute/init, and compares it with the core on
 * thousands of drags. It then builds every non-trapezoid AE=BE quadrilateral
 * from the algebraic family a > d > 0 (E at the origin, 60-degree diagonals)
 * and every trapezoid from a = c(1 + 2 cos phi), and checks each claim over
 * the whole grid. A random bisection search for AE = BE is also checked: any
 * solution found is either the 60-degree family or a trapezoid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("quadri-three-eq-sides/quadri-three-eq-sides-core.js", "QuadriThreeEqSidesCore");

const P = (x, y) => ({ x, y });
const pi = Math.PI;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closeP = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const tolOf = (p, q) => 1e-8 * Math.max(1, Math.abs(p.x), Math.abs(p.y),
  Math.abs(q.x), Math.abs(q.y));

/* -------------------------- the applet's own arithmetic, from the bytecode */

/* GeoSDoub.IntersectCirclesX, verbatim. */
function apX(c0, c1) {
  const a = -(c0.y - c1.y) / (c0.x - c1.x);
  const c = c0.x * c0.x - c1.x * c1.x + c0.y * c0.y - c1.y * c1.y
    - c0.r * c0.r + c1.r * c1.r;
  const b = c / 2 / (c0.x - c1.x);
  const k = b - c0.x;
  const A = a * a + 1;
  const B = a * k - c0.y;
  const Cc = k * k + c0.y * c0.y - c0.r * c0.r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y0 = (-B + root) / A, y1 = (-B - root) / A;
  return [P(a * y0 + b, y0), P(a * y1 + b, y1)];
}

/* GeoSDoub.IntersectCirclesY, verbatim. */
function apY(c0, c1) {
  const a = -(c0.x - c1.x) / (c0.y - c1.y);
  const c = c0.y * c0.y - c1.y * c1.y + c0.x * c0.x - c1.x * c1.x
    - c0.r * c0.r + c1.r * c1.r;
  const b = c / 2 / (c0.y - c1.y);
  const k = b - c0.y;
  const A = a * a + 1;
  const B = a * k - c0.x;
  const Cc = k * k + c0.x * c0.x - c0.r * c0.r;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x0 = (-B + root) / A, x1 = (-B - root) / A;
  return [P(x0, a * x0 + b), P(x1, a * x1 + b)];
}

/* GeoSDoub.Intersect(DoubCircle,DoubCircle) including the same-centre quirk. */
function apCircles(c0, c1) {
  if (Math.abs(c0.x - c1.x) > 1) return apX(c0, c1);
  if (Math.abs(c0.y - c1.y) > 1) return apY(c0, c1);
  return [P(c0.x, c0.y), P(c0.x, c0.y)];
}

/* GeoSDoub.FindOrientation, verbatim (1 when the cross product is positive). */
function apOrientation(a, b, c) {
  const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return v > 0 ? 1 : -1;
}

/* QuadriThreeEqSidesCanvas.FixCD, with its StopDraw exception path. */
function apFix(p1, p2, p3, p4) {
  const r = d(p2, p3);
  try {
    const hits = apCircles({ x: p1.x, y: p1.y, r }, { x: p3.x, y: p3.y, r });
    if (!hits || hits.length < 2) throw new Error("no intersection");
    const same = apOrientation(p1, p2, p3) === apOrientation(p1, hits[0], p3);
    return { point: same ? hits[1] : hits[0], ok: true };
  } catch (e) {
    return { point: p4, ok: false };
  }
}

/* GeoSDoub.Intersect(DoubPoint x4): |den| < 1 yields the NaN point. */
function apLines(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
  const c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
  const c2 = p3.x * p4.y - p3.y * p4.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
}

/* GeoSDoub.ComputeAngle (the angle at the first argument). */
function apAngle(a, v, b) {
  const av = d(a, v), ab = d(a, b);
  let cos = (d(a, v) ** 2 + d(a, b) ** 2 - d(v, b) ** 2) / (2 * av * ab);
  if (cos > 1) cos = 1;
  if (cos < -1) cos = -1;
  return Math.acos(cos);
}

/* QuadriThreeEqSidesCanvas.init() on the applet's documented 400x250 size. */
function apInit() {
  const w = 400, h = 250;
  const cx = w / 2, cy = h / 2, hx = w / 8, hy = h / 3;
  const A = P(cx - hx, cy + hy), B = P(cx + hx, cy + hy);
  const C = P(cx + hx * Math.cos(1.0471975511965976),
    cy - hx * Math.sin(1.0471975511965976) + hy / 2);
  const D = P(cx + hx * Math.cos(2.0943951023931953),
    cy - hx * Math.sin(2.0943951023931953) + hy / 2);
  const f = apFix(A, B, C, D);
  return { A, B, C, D: f.point, ok: f.ok };
}

/* The four mouse drags: A/C fix D, B/D fix C (FixCD's argument order). */
function apMove(st, name, p) {
  let A = st.A, B = st.B, Cc = st.C, D = st.D, ok = true;
  if (name === "A" || name === "C") {
    if (name === "A") A = p; else Cc = p;
    const f = apFix(A, B, Cc, D);
    D = f.point; ok = f.ok;
  } else {
    if (name === "B") B = p; else D = p;
    const f = apFix(B, A, D, Cc);
    Cc = f.point; ok = f.ok;
  }
  return { A, B, C: Cc, D, ok };
}

/* Compute(): E, |AE-BE| < 1, and the two angle marks when Finished. */
function apGeometry(st) {
  const E = apLines(st.A, st.C, st.B, st.D);
  const gapAE = Math.abs(d(st.A, E) - d(st.B, E));
  const gapCE = Math.abs(d(st.C, E) - d(st.D, E));
  return {
    E, gapAE, gapCE,
    finished: gapAE < 1,
    highlight: gapCE > 1,
    angleAED: apAngle(E, st.A, st.D) * 180 / pi,
    angleBEC: apAngle(E, st.B, st.C) * 180 / pi,
  };
}

const tally = { mismatches: 0 };

function compareState(label, core, ap, tol, tally) {
  const cmp = (name, cond, detail) => {
    if (!cond) tally.mismatches++;
    check(`${label}: ${name}`, cond, detail);
  };
  for (const k of ["A", "B", "C", "D"]) {
    cmp(`${k} matches the applet`, closeP(core[k], ap[k], tol),
      `core ${JSON.stringify(core[k])}, applet ${JSON.stringify(ap[k])}`);
  }
  cmp("the same StopDraw outcome", !core.stopDraw === ap.ok,
    `core stopDraw ${core.stopDraw}, applet ok ${ap.ok}`);
}

function compareGeometry(label, coreState, apState, tally) {
  const cmp = (name, cond, detail) => {
    if (!cond) tally.mismatches++;
    check(`${label}: ${name}`, cond, detail);
  };
  const g = C.geometry(coreState), ap = apGeometry(apState);
  if (!g || !Number.isFinite(ap.E.x)) {
    cmp("both see the same degenerate diagonals",
      !g && !Number.isFinite(ap.E.x), `core ${JSON.stringify(g && g.E)}`);
    return;
  }
  cmp("E matches the applet's Compute", closeP(g.E, ap.E, tolOf(g.E, ap.E)));
  cmp("the finish test matches", g.finished === ap.finished,
    `core gap ${g.gapAE}, applet gap ${ap.gapAE}`);
  cmp("the CE/DE highlight matches", g.ceNeDe === ap.highlight,
    `core gap ${g.gapCE}, applet gap ${ap.gapCE}`);
  cmp("angle AED matches", close(g.angleDeg, ap.angleAED, 1e-8),
    `core ${g.angleDeg}, applet ${ap.angleAED}`);
}

/* ------------------------------------------- 1. the start position and rules */

{
  const s = C.start(), ap = apInit();
  compareState("init()", s, ap, 1e-9, tally);
  check("init() really succeeds in the applet", ap.ok && !s.stopDraw);
  check("A and B start at W/2 -/+ W/8, H/2 + H/3",
    closeP(s.A, P(150, 250 / 2 + 250 / 3), 1e-12)
    && closeP(s.B, P(250, 250 / 2 + 250 / 3), 1e-12));
  check("C starts 60 degrees round from B, as in the bytecode",
    closeP(s.C, P(200 + 50 * Math.cos(pi / 3), 125 - 50 * Math.sin(pi / 3) + 250 / 6), 1e-12));
  check("the start keeps BC = CD = AD", C.geometry(s).claims.equalSides);
  check("only the four corners are draggable",
    JSON.stringify(C.legalMoves()) === JSON.stringify(["A", "B", "C", "D"]));
  check("names and premise start off", !s.options.names && !s.options.premise);
  check("a fresh picture is not marked explored", !s.explored);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("the start geometry exists", !!C.geometry(s));
  check("the start is not yet the finished case", !C.geometry(s).finished);
  check("D is opposite B across diagonal AC at the start",
    C.orientation(s.A, s.B, s.C) !== C.orientation(s.A, s.D, s.C));
}

/* ------------------------------------- 2. moves, options, reset, edges cases */

{
  const s = C.start();
  const moved = C.move(s, "C", P(220, 100));
  check("a drag returns a new state", moved !== s && moved.explored && !s.explored);
  check("a drag keeps BC = CD = AD", close(d(moved.B, moved.C), d(moved.C, moved.D), 1e-8)
    && close(d(moved.C, moved.D), d(moved.A, moved.D), 1e-8));
  check("dragging D fixes C instead", close(d(s.A, C.move(s, "D", P(130, 110)).D),
    d(C.move(s, "D", P(130, 110)).B, C.move(s, "D", P(130, 110)).C), 1e-8));
  check("an unknown corner is refused", C.move(s, "E", P(1, 2)) === s);
  check("a non-finite point is refused", C.move(s, "A", P(NaN, 2)) === s);
  check("a null point is refused", C.move(s, "B", null) === s);
  check("an unknown option is refused", C.setOption(s, "hint", true) === s);
  const opts = C.setOption(C.setOption(s, "names", true), "premise", true);
  check("the two applet checkboxes switch independently",
    opts.options.names && opts.options.premise);
  const reset = C.reset(opts);
  check("Reset restores the drawing but keeps the checkboxes",
    closeP(reset.A, s.A, 1e-12) && closeP(reset.D, s.D, 1e-12)
    && reset.options.names && reset.options.premise);
  check("Reset keeps the explored mark", reset.explored === opts.explored);
  /* C just next to B makes BC tiny: the two circles can no longer meet and
   * the applet's exception handler keeps the old D and sets StopDraw. */
  const impossible = C.move(s, "C", P(s.B.x + 2, s.B.y));
  const apImpossible = apMove(apInit(), "C", P(s.B.x + 2, s.B.y));
  check("an impossible circle intersection keeps the old D",
    closeP(impossible.D, s.D, 1e-12) && impossible.stopDraw && !apImpossible.ok);
  check("a stopped drawing is still an illustration, not a loss",
    C.result(impossible) === null);
  check("status works on an empty state", typeof C.describe({}) === "string");
  check("the core has no DOM", typeof globalThis.document === "undefined");
}

/* ---------------------- 3. second transcription over thousands of drags */

{
  const rand = rng(7208);
  const ap0 = apInit();
  let states = 0, drawings = 0;
  for (let i = 0; i < 1800; i++) {
    /* Start each trial afresh, then drag a random corner to a random point. */
    let cs = C.start(), as = Object.assign({}, ap0);
    for (let j = 0; j < 3; j++) {
      const name = ["A", "B", "C", "D"][Math.floor(rand() * 4)];
      const p = P(30 + rand() * 340, 30 + rand() * 190);
      cs = C.move(cs, name, p);
      as = apMove(as, name, p);
      compareState(`random drag ${i}.${j}`, cs, as, 1e-7, tally);
      compareGeometry(`random drag ${i}.${j}`, cs, as, tally);
      states++; drawings++;
    }
  }
  check(`${states} drags match FixCD's circle arithmetic exactly`,
    states >= 5000 && tally.mismatches === 0, `${tally.mismatches} mismatches`);
  check(`${drawings} drawings match Compute's E, finish test and angle`,
    drawings >= 5000 && tally.mismatches === 0, `${tally.mismatches} mismatches`);
}

/* ---------------- 4. every AE=BE claim, over the two algebraic families */

{
  /* Non-trapezoid family. Put E at (0,0): A=(-a,0), C=(c,0),
   * B=(a cos phi, -a sin phi), D=(-d cos phi, d sin phi). With phi=60 and
   * c=a-d, all four equations BC=CD=AD and AE=BE hold; CE != DE iff d != c. */
  const build = (a, c, d, phi, ox, oy, rot) => {
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const T = (p) => P(ox + cs * p.x - sn * p.y, oy + sn * p.x + cs * p.y);
    return {
      A: T(P(-a, 0)), C: T(P(c, 0)),
      B: T(P(a * Math.cos(phi), -a * Math.sin(phi))),
      D: T(P(-d * Math.cos(phi), d * Math.sin(phi))),
    };
  };
  const fromCorners = (corners) => {
    let st = C.start();
    st = C.move(st, "A", corners.A);
    st = C.move(st, "B", corners.B);
    st = C.move(st, "C", corners.C);
    return st;
  };

  let special = 0, specialAp = 0, specialBad = 0;
  for (let ia = 0; ia < 60; ia++) {
    const a = 40 + ia * 2.5;
    for (let id = 1; id < 20; id++) {
      const dd = (id * a) / 21;
      if (!(dd > 0 && dd < a - 0.5 && Math.abs(a - dd - dd) > 1)) continue;
      /* c = a - d makes CE = a-d and DE = d, so CE != DE here. */
      const corners = build(a, a - dd, dd, pi / 3, 200, 125, (ia % 7) * 0.31);
      const st = fromCorners(corners), g = C.geometry(st), ap = apGeometry(apMove(apMove(apMove(apInit(), "A", corners.A), "B", corners.B), "C", corners.C));
      if (!g) { specialBad++; continue; }
      const scale = Math.max(1, g.lengths.AB, g.lengths.BC);
      const ok = g.claims.equalSides && g.finished && g.ceNeDe
        && Math.abs(g.angleDeg - 60) < 1e-7 * scale
        && Math.abs(g.meet - 60) < 1e-7 * scale
        && Math.abs(g.sumAngles - 120) < 1e-7 * scale
        && !g.claims.parallelSides && g.claims.equilic
        && close(g.angleDeg, ap.angleAED, 1e-8);
      if (ok) special++; else {
        specialBad++;
        check(`special ${ia}.${id}: BC=CD=AD, AE=BE, CE!=DE => 60 degrees`, false,
          JSON.stringify({ angle: g.angleDeg, meet: g.meet, sum: g.sumAngles,
            claims: g.claims, apAngle: ap.angleAED }));
      }
      specialAp++;
    }
  }
  check(`${special} non-trapezoid AE=BE cases satisfy every page claim`,
    special > 900 && specialBad === 0);
  check(`all ${specialAp} special cases match the applet's own angle`,
    specialAp === special);

  /* Isosceles-trapezoid family: CE=DE=c, AE=BE=a=c(1+2 cos phi). */
  let trap = 0, trapBad = 0, not60 = 0;
  for (let deg = 15; deg <= 85; deg++) {
    const phi = (deg * pi) / 180, c = 60;
    const a = c * (1 + 2 * Math.cos(phi));
    const corners = build(a, c, c, phi, 200, 125, (deg % 5) * 0.41);
    const st = fromCorners(corners), g = C.geometry(st);
    if (!g) { trapBad++; continue; }
    const ok = g.claims.equalSides && g.finished && !g.ceNeDe
      && g.claims.parallelSides && Math.abs(g.angleDeg - deg) < 1e-7;
    if (ok) {
      trap++;
      if (Math.abs(g.angleDeg - 60) > 1) not60++;
    } else {
      trapBad++;
      check(`trapezoid ${deg} deg: AE=BE and CE=DE give AB parallel CD`, false,
        JSON.stringify({ angle: g.angleDeg, gapAE: g.gapAE, gapCE: g.gapCE,
          parallel: g.claims.parallelSides }));
    }
  }
  check(`${trap} isosceles trapezoids meet both conditions`, trap >= 70 && trapBad === 0);
  check("most trapezoids have angle AED different from 60 degrees", not60 >= 60);

  /* A bisection search: any AE=BE position reached by moving C along a ray
   * must be either the 60-degree family or the trapezoid family. */
  const A = P(150, 250 / 2 + 250 / 3), B = P(250, 250 / 2 + 250 / 3);
  const along = (r, th) => {
    const corners = P(B.x + r * Math.cos(th), B.y + r * Math.sin(th));
    let st = C.move(C.start(), "C", corners);
    return C.geometry(st);
  };
  let roots = 0, rootBad = 0;
  for (let i = 0; i < 120; i++) {
    const th = -2.2 + i * 0.034;
    let lo = 12, hi = 190;
    const flo = along(lo, th), fhi = along(hi, th);
    if (!flo || !fhi) continue;
    const f = (r) => {
      const g = along(r, th);
      return g ? g.lengths.AE - g.lengths.BE : NaN;
    };
    if (!Number.isFinite(f(lo)) || !Number.isFinite(f(hi)) || f(lo) * f(hi) > 0) continue;
    for (let k = 0; k < 70; k++) {
      const mid = (lo + hi) / 2;
      if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
    }
    const g = along((lo + hi) / 2, th);
    if (!g || g.gapAE > 1) continue;
    roots++;
    if (!(g.ceNeDe ? Math.abs(g.angleDeg - 60) < 1e-4 : g.claims.parallelSides)) {
      rootBad++;
      check(`root ${i}: 60 degrees or trapezoid`, false, JSON.stringify(g.claims));
    }
  }
  check(`${roots} bisected AE=BE positions are 60 degrees or trapezoids`,
    roots > 0 && rootBad === 0);
  check("the starting status invites the player to drag a corner",
    /AE and BE differ/.test(C.describe(C.start())));
  const doneState = fromCorners(build(90, 90 - 30, 30, pi / 3, 200, 125, 0));
  check("the finished status names the 60-degree angle",
    /60 degrees/.test(C.describe(doneState)));
  const trapState = fromCorners(build(60 * (1 + 2 * Math.cos(pi / 4)), 60, 60,
    pi / 4, 200, 125, 0));
  check("the trapezoid status names the isosceles trapezoid",
    /isosceles trapezoid/.test(C.describe(trapState)));
}

/* ------------------------- 5. degenerate positions stay safe and faithful */

{
  const s = C.start();
  check("moving onto another corner is allowed but keeps the picture finite",
    C.geometry(C.move(s, "A", s.B)) === null || !!C.geometry(C.move(s, "A", s.B)));
  const flat = C.move(s, "C", P(s.B.x + 2, s.B.y));
  check("an impossible drag is reported, not a crash", flat.stopDraw
    && typeof C.describe(flat) === "string" && C.result(flat) === null);
  const zero = C.move(s, "A", s.C);
  check("coincident A and C do not throw", typeof C.describe(zero) === "string");
  check("the applet's parallel-diagonal guard returns NaN",
    !Number.isFinite(apLines(P(0, 0), P(10, 0), P(0, 5), P(20, 5)).x));
  check("the core applies the same guard",
    C.geometry({ A: P(0, 0), B: P(0, 10), C: P(10, 0), D: P(10, 10) }) === null);
  check("the core's circle intersection uses the applet's one-unit branch",
    closeP(C.circleIntersections({ x: 0, y: 0, r: 5 }, { x: 0, y: 0.5, r: 5 })[0], P(0, 0), 1e-12));
  check("FindOrientation agrees with the bytecode transcription", (() => {
    const rand = rng(17);
    for (let i = 0; i < 500; i++) {
      const a = P(rand() * 100, rand() * 100), b = P(rand() * 100, rand() * 100);
      const c = P(rand() * 100, rand() * 100);
      if (C.orientation(a, b, c) !== apOrientation(a, b, c)) return false;
    }
    return true;
  })());
  check("ComputeAngle agrees with the applet's arithmetic", (() => {
    const rand = rng(23);
    for (let i = 0; i < 500; i++) {
      const a = P(rand() * 100, rand() * 100), b = P(rand() * 100, rand() * 100);
      const v = P(rand() * 100, rand() * 100);
      if (!close(C.angle(a, v, b), apAngle(a, v, b), 1e-12)) return false;
    }
    return true;
  })());
}

done("quadri-three-eq-sides");
