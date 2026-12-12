#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-for-quadri/para-for-quadri-core.js.
 *
 *   node porting/check-para-for-quadri.mjs
 *
 * The applet ParaForQuadri draws four lines, three through A and one
 * crossing them at D, C, B, and the centers H, O, G of the triangles ABC,
 * ACD and ABD.  The cut-the-knot page "Siamese Triangles II" claims that,
 * for each center, the parallel through that center of ABC (parallel to
 * AD) and the parallel through the same center of ACD (parallel to AB)
 * meet on the base line BD.  This test checks that claim numerically over
 * a systematic grid of the whole essential parameter space (the four line
 * directions and the offset of the fourth line from A), on fixed special
 * cases from the page (C the midpoint of BD, C the foot of the altitude
 * from A), and on the applet's start position.  It also checks that the
 * third triangle ABD's parallel goes through the same point, that H, O, G
 * of each triangle are collinear, and that O is the circumcenter.
 *
 * Finally the applet's own arithmetic is transcribed a second time,
 * literally from its bytecode (GeoSDoub.Intersect / FindAltitude /
 * FindCircumcenter / GetParallelTo, the canvas's Barycenter and the
 * DrawOnePoly sequence), and compared with the core over the same grid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-for-quadri/para-for-quadri-core.js", "ParaForQuadriCore");

const P = (x, y) => ({ x, y });
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const TOL = 1e-7;

/* --------------------------------- the applet's own arithmetic, from bytecode */

/* GeoSDoub.Intersect(P1,P2,P3,P4): lines ax+by+c=0, NaN when |det| < 1. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* GeoSDoub.Intersect(DoubLine,DoubLine): through the lines' two points. */
function appletLineIntersect(l, m) {
  return appletIntersect(l.p, l.q, m.p, m.q);
}

/* GeoSDoub.FindAltitude(P1,P2,P3): the foot of the altitude from P1 to P2P3,
 * built as the intersection of the altitude through P1 with the side. */
function appletFindAltitude(P1, P2, P3) {
  const P4 = P(P1.x + (P3.y - P2.y), P1.y - (P3.x - P2.x));
  return appletIntersect(P1, P4, P2, P3);
}

/* GeoSDoub.FindCircumcenter(P1,P2,P3): two perpendicular bisectors. */
function appletFindCircumcenter(P1, P2, P3) {
  const m12 = P((P1.x + P2.x) / 2, (P1.y + P2.y) / 2);
  const m23 = P((P2.x + P3.x) / 2, (P2.y + P3.y) / 2);
  const q12 = P(m12.x + (P2.y - P1.y), m12.y - (P2.x - P1.x));
  const q23 = P(m23.x + (P3.y - P2.y), m23.y - (P3.x - P2.x));
  return appletIntersect(m12, q12, m23, q23);
}

/* ParaForQuadriCanvas.Barycenter(P1,P2,P3). */
function appletBarycenter(P1, P2, P3) {
  return P((P1.x + P2.x + P3.x) / 3, (P1.y + P2.y + P3.y) / 3);
}

/* GeoSDoub.GetParallelTo(P,P1,P2): P + 100*(P1 - P2). */
function appletParallelPoint(Pt, P1, P2) {
  return P(Pt.x + 100 * (P1.x - P2.x), Pt.y + 100 * (P1.y - P2.y));
}

/* ParaForQuadriCanvas.DrawOrthocenter: the three altitude lines, then the
 * pairwise intersections and their barycenter. */
function appletOrthocenter(L1, L2, L3) {
  const h1 = appletFindAltitude(L1, L2, L3);
  const h2 = appletFindAltitude(L2, L3, L1);
  const h3 = appletFindAltitude(L3, L1, L2);
  if (![h1, h2, h3].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
  const i1 = appletIntersect(L1, h1, L2, h2);
  const i2 = appletIntersect(L2, h2, L3, h3);
  const i3 = appletIntersect(L3, h3, L1, h1);
  if (![i1, i2, i3].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
  return appletBarycenter(i1, i2, i3);
}

/* ParaForQuadriCanvas.DrawOnePoly(g, L2, L3, L4, L5, active): the triangle of
 * L2,L3,L4 with centers, and the parallels through them to L5. */
function appletDrawOnePoly(L2, L3, L4, L5) {
  const v = [appletLineIntersect(L2, L3), appletLineIntersect(L3, L4), appletLineIntersect(L4, L2)];
  const H = appletOrthocenter(v[0], v[1], v[2]);
  const O = appletFindCircumcenter(v[0], v[1], v[2]);
  const G = appletBarycenter(v[0], v[1], v[2]);
  const parallel = (c) => (c ? { p: c, q: appletParallelPoint(c, L5.p, L5.q) } : null);
  return { vertices: v, H, O, G, parallels: { H: parallel(H), O: parallel(O), G: parallel(G) } };
}

/* ------------------------------------------------- 1. the applet's start */

{
  const s = C.start();
  equal("P1[0] = A starts at (160,40) on a 400x300 canvas", s.points.A, P(160, 40));
  equal("P1[1] starts at (380,150)", s.points.E, P(380, 150));
  equal("P2[0] starts at (320,280)", s.points.Q0, P(320, 280));
  equal("P2[1] starts at (240,280)", s.points.Q1, P(240, 280));
  equal("P2[2] starts at (160,280)", s.points.Q2, P(160, 280));
  equal("P2[3] starts at (20,280)", s.points.Q3, P(20, 280));

  const g = C.compute(s);
  check("the start position has a full picture", !!g);
  check("B is on the vertical line through A (x = 160)", close(g.B.x, 160, 1e-12));
  check("B, C, D lie on the base line", g.claims.baseLine);
  check("C lies between B and D at the start",
    close(C.dist(g.B, g.C) + C.dist(g.C, g.D), C.dist(g.B, g.D), 1e-9));
  check("ABC and ACD share the side AC", g.claims.sharedSide);

  check("every Show box starts off, the names on",
    C.OPTION_NAMES.every((n) => s.options[n] === (n === "names")));
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("a fresh picture is not marked explored", !s.explored);
  check("the status reports the meeting", /meet on the line BD/.test(C.describe(s)));

  const moved = C.move(s, "A", P(9999, -9999));
  check("moving a point clamps it to the board",
    moved.points.A.x === C.VIEW.width - C.PAD && moved.points.A.y === C.PAD);
  check("moving a point leaves the old position alone", s.points.A.x === 160 && moved.points.A.x !== 160);
  check("moving a point marks the picture explored", moved.explored && !s.explored);
  check("an unknown point is ignored", C.move(s, "Z", P(5, 5)) === s);
  check("a non-finite point is ignored", C.move(s, "A", P(NaN, 4)) === s);
  const withOptions = C.setOption(C.setOption(s, "altitudes", true), "parallelsG", true);
  check("options change independently",
    withOptions.options.altitudes && withOptions.options.parallelsG && !withOptions.options.medians);
  check("an unknown option is ignored", C.setOption(s, "nope", true) === s);
  const r = C.reset(withOptions);
  check("Reset restores all six points", r.points.A.x === 160 && r.points.Q3.x === 20);
  check("Reset keeps the Show boxes", r.options.altitudes && r.options.parallelsG);
}

/* --------------------------------- 2. the page's special cases, exactly */

/*
 * The page's argument: for the centroid take C the midpoint of BD (then the
 * lines are midlines of ABD through C); for O and H take C the foot of the
 * altitude from A (ABC and ACD are right, O on AB and AD, H at C).
 */
function stateFromLines(A, dirs, offset, along) {
  // Three lines through A with the given directions, the fourth at a
  // signed distance `offset` from A.
  const [d0, d1, d2, d3] = dirs.map((t) => P(Math.cos(t), Math.sin(t)));
  const n3 = P(-d3.y, d3.x);
  const base = C.add(A, C.mul(n3, offset));
  const at = { A: A, E: C.add(base, C.mul(d3, -along)), Q0: C.add(A, C.mul(d0, 80)), Q1: C.add(A, C.mul(d1, 80)), Q2: C.add(A, C.mul(d2, 80)), Q3: C.add(base, C.mul(d3, along)) };
  let s = C.start();
  for (const n of C.POINT_NAMES) s = C.move(s, n, at[n]);
  return s;
}

{
  // A right-ish triangle ABD: the fourth line is horizontal (offset 80
  // below A), B and D on it, and C placed at the foot of A's altitude.
  const A = P(200, 120);
  const s = stateFromLines(A, [0.35, 1.15, 2.0, 0], 80, 150);
  const g = C.compute(s);
  check("the page's setup has A above the base line", g && g.A.y < g.B.y);
  // C is where line AC = line 1 crosses BD; slide Q1 so that AC is vertical
  // through the foot of the altitude: the foot is (A.x, base).
  let footState = s;
  const baseY = g.B.y;
  footState = C.move(footState, "Q1", P(A.x, baseY + 50));
  const gf = C.compute(footState);
  check("C can be put at the foot of the altitude from A",
    gf && close(gf.C.x, A.x, 1e-9) && close(gf.C.y, baseY, 1e-9));
  if (gf) {
    check("page: with C the altitude foot, H(ABC) = H(ACD) = C",
      closePoint(gf.triangles.ABC.H, gf.C, 1e-9) && closePoint(gf.triangles.ACD.H, gf.C, 1e-9));
    check("page: with C the altitude foot, the O-parallels meet at the midpoint of BD",
      closePoint(gf.meets.O, C.midpoint(gf.B, gf.D), 1e-9));
    check("page: with C the altitude foot, the H-parallels meet at C",
      closePoint(gf.meets.H, gf.C, 1e-9));
  }

  // C the midpoint of BD: set Q1 so line AC goes through the midpoint.
  const mid = C.midpoint(g.B, g.D);
  let midState = s;
  midState = C.move(midState, "Q1", P(mid.x + (mid.x - A.x), mid.y + (mid.y - A.y)));
  const gm = C.compute(midState);
  check("C can be put at the midpoint of BD", gm && closePoint(gm.C, mid, 1e-9));
  if (gm) {
    check("page: with C the midpoint, the G-parallels meet at C",
      closePoint(gm.meets.G, gm.C, 1e-9));
    check("page: with C the midpoint, G(ABC) lies on the midline through C parallel to AD",
      close(C.distanceToLine(gm.triangles.ABC.G, gm.C, C.add(gm.C, C.sub(gm.D, gm.A))), 0, 1e-9));
  }
}

/* -------------------- 2b. the exact formulas the maths section gives */

/*
 * With A = (0, a), B = (b, 0), C = (c, 0), D = (d, 0) the three meeting
 * points are at x = -bcd/a^2 (H), (b+c)/2 + d(bc+a^2)/(2a^2) (O) and
 * (b+c+d)/3 (G).  The board puts the foot of A's altitude at (200, 280).
 */
{
  const foot = P(200, 280);
  const a = 60;
  const at = (x) => P(foot.x + x, foot.y);
  const stateFor = (b, c, d) => {
    let s = C.start();
    s = C.move(s, "A", P(foot.x, foot.y - a));
    s = C.move(s, "Q0", at(d));
    s = C.move(s, "Q1", at(c));
    s = C.move(s, "Q2", at(b));
    s = C.move(s, "E", at(-150));
    s = C.move(s, "Q3", at(150));
    return s;
  };
  const triples = [[-120, -40, 90], [-90, 30, 120], [-60, -10, 20], [40, 100, 160], [-140, 0, 140]];
  let formulaFailures = 0, formulaTested = 0;
  for (const [b, c, d] of triples) {
    const g = C.compute(stateFor(b, c, d));
    if (!g) continue;
    formulaTested++;
    const wantH = foot.x - (b * c * d) / (a * a);
    const wantO = foot.x + (b + c) / 2 + d * (b * c + a * a) / (2 * a * a);
    const wantG = foot.x + (b + c + d) / 3;
    const ok = g.meets.H && g.meets.O && g.meets.G
      && close(g.meets.H.x, wantH, 1e-6) && close(g.meets.O.x, wantO, 1e-6)
      && close(g.meets.G.x, wantG, 1e-6)
      && [g.meets.H, g.meets.O, g.meets.G].every((m) => close(m.y, foot.y, 1e-6));
    if (!ok) {
      formulaFailures++;
      check(`formula b=${b} c=${c} d=${d}`, false, JSON.stringify(g.meets));
    }
  }
  check("the maths section's formulas for H, O and G hold on every triple", formulaFailures === 0 && formulaTested === triples.length);
}

/* --------------------------- 3. every claim over the whole parameter space */

/*
 * Up to a similarity the picture is fixed by the four line directions and
 * the distance of the fourth line from A, so the grid runs over those: the
 * three lines through A take every ordered triple of distinct directions
 * (the first is fixed at 0, since rotating the picture changes nothing),
 * the fourth line every direction left over, at four distances.
 */
{
  const dirs = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5].map((d) => (d * Math.PI) / 180);
  const offsets = [-60, -30, 30, 60];
  /* A configuration is proper when all three centers exist for all three
   * triangles; tiny triangles hit the applet's |det| < 1 give-up. */
  const proper = (g) => ["ABC", "ACD", "ABD"].every((k) =>
    g.triangles[k].H && g.triangles[k].O && g.triangles[k].G);
  let tried = 0, valid = 0, failures = 0, thirdFailures = 0, eulerFailures = 0;
  const rest = dirs.slice(1);
  for (const d1 of rest) for (const d2 of rest) for (const d3 of rest) {
    if (d1 === d2 || d1 === d3 || d2 === d3) continue;
    const used = [0, d1, d2, d3];
    for (const d4 of dirs) {
      if (used.includes(d4)) continue;
      for (const h of offsets) {
        tried++;
        const s = stateFromLines(P(200, 150), [0, d1, d2, d3], h, 70);
        const g = C.compute(s);
        if (!g || !proper(g)) continue;
        valid++;
        const ok = g.claims.baseLine && g.claims.sharedSide
          && g.claims.meetOnBD.H && g.claims.meetOnBD.O && g.claims.meetOnBD.G;
        const third = g.claims.thirdThroughMeet.H && g.claims.thirdThroughMeet.O && g.claims.thirdThroughMeet.G;
        const euler = g.claims.euler.ABC && g.claims.euler.ACD && g.claims.euler.ABD
          && g.claims.equalRadius.ABC && g.claims.equalRadius.ACD && g.claims.equalRadius.ABD;
        if (!ok) { failures++; check(`grid ${tried}: the parallels meet on BD`, false, JSON.stringify(g.measures.onBD)); }
        if (!third) { thirdFailures++; check(`grid ${tried}: ABD's parallels go through the same point`, false, JSON.stringify(g.measures.third)); }
        if (!euler) { eulerFailures++; check(`grid ${tried}: Euler lines and circumcenters`, false, JSON.stringify(g.measures)); }
      }
    }
  }
  check(`the whole grid was tried (${tried} configurations)`, tried === 3360);
  check(`almost every grid configuration is a proper picture (${valid} of ${tried})`, valid > tried * 0.95);
  check(`the page's meeting claim holds on all ${valid} configurations`, failures === 0);
  check(`ABD's parallel goes through the meeting point on all ${valid}`, thirdFailures === 0);
  check(`H, O, G are collinear and O is the circumcenter on all ${valid}`, eulerFailures === 0);
}

/* ---------------------- 4. random positions, through the points themselves */

{
  const rand = rng(7792);
  const proper = (g) => ["ABC", "ACD", "ABD"].every((k) =>
    g.triangles[k].H && g.triangles[k].O && g.triangles[k].G);
  let pictures = 0, tested = 0, failures = 0;
  for (let trial = 0; trial < 1500; trial++) {
    let s = C.start();
    for (const n of C.POINT_NAMES) s = C.move(s, n, P(20 + rand() * 360, 20 + rand() * 260));
    const g = C.compute(s);
    if (!g) continue;
    pictures++;
    if (!proper(g)) continue;
    tested++;
    const ok = g.claims.meetOnBD.H && g.claims.meetOnBD.O && g.claims.meetOnBD.G
      && g.claims.thirdThroughMeet.H && g.claims.thirdThroughMeet.O && g.claims.thirdThroughMeet.G;
    if (!ok) { failures++; check(`random ${trial}: claims`, false, JSON.stringify(g.claims)); }
  }
  check(`${pictures} random positions give a picture`, pictures > 500);
  check(`the claims hold on all ${tested} random positions with all centers`, tested > 100 && failures === 0);
}

/* --------------------------- 5. the same points from the applet's bytecode */

{
  const rand = rng(42);
  const finiteOrNull = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null);
  const relPoint = (p, q, relTol) => {
    p = finiteOrNull(p); q = finiteOrNull(q);
    if (!p || !q) return p === q;
    const scale = Math.max(1, Math.abs(p.x), Math.abs(p.y), Math.abs(q.x), Math.abs(q.y));
    return close(p.x, q.x, relTol * scale) && close(p.y, q.y, relTol * scale);
  };
  let compared = 0, mismatches = 0, skipped = 0;
  const compare = (label, g) => {
    if (!g) return false;
    const L = g.lines;
    const pairs = {
      ABC: appletDrawOnePoly(L[1], L[2], L[3], L[0]),
      ACD: appletDrawOnePoly(L[0], L[1], L[3], L[2]),
      ABD: appletDrawOnePoly(L[0], L[2], L[3], L[1]),
    };
    let ok = true;
    for (const key of ["ABC", "ACD", "ABD"]) {
      const mine = g.triangles[key], theirs = pairs[key];
      const vertices = [g.A, g.B, g.C, g.D];
      // The applet's three vertices are three of A,B,C,D.  It computes even
      // the shared one as a line intersection, which can be NaN for lines
      // that are (nearly) parallel; the core knows A exactly, so skip those.
      if (theirs.vertices.some((v) => !Number.isFinite(v.x) || !Number.isFinite(v.y))) { skipped++; continue; }
      const vOK = theirs.vertices.every((v) => vertices.some((w) => closePoint(v, w, 1e-9)));
      // The applet's center can be null when a side is shorter than a pixel
      // (GeoSDoub.Intersect's |det| < 1 test); the core keeps the exact one.
      const hOK = relPoint(mine.H, theirs.H, 1e-6);
      const oOK = relPoint(mine.O, theirs.O, 1e-6);
      const gOK = relPoint(mine.G, theirs.G, 1e-6);
      const hSkip = mine.H && !finiteOrNull(theirs.H);
      const oSkip = mine.O && !finiteOrNull(theirs.O);
      if (hSkip) skipped++; else if (!hOK) ok = false;
      if (oSkip) skipped++; else if (!oOK) ok = false;
      if (!vOK || !gOK) ok = false;
      if (!ok) {
        check(`${label} ${key}: core matches the applet's DrawOnePoly`, false,
          `H ${JSON.stringify(mine.H)} vs ${JSON.stringify(theirs.H)}, O ${JSON.stringify(mine.O)} vs ${JSON.stringify(theirs.O)}`);
        return false;
      }
      // And the parallel through each center really follows the fourth line.
      for (const c of ["H", "O", "G"]) {
        const par = theirs.parallels[c];
        if (!par || !mine[c]) continue;
        const d = C.distanceToLine(mine[c], par.p, par.q);
        if (!(d < 1e-6 * Math.max(1, Math.hypot(par.q.x - par.p.x, par.q.y - par.p.y)))) {
          check(`${label} ${key} ${c}: the parallel follows the fourth line`, false, `distance ${d}`);
          return false;
        }
      }
    }
    return ok;
  };

  compared += compare("start", C.compute(C.start())) ? 1 : 0;
  const angles = [0, 30, 60, 90, 120].map((d) => (d * Math.PI) / 180);
  for (const t1 of angles) for (const t2 of angles) for (const t3 of angles) for (const t4 of angles) for (const h of [-90, 90]) {
    const g = C.compute(stateFromLines(P(200, 150), [0, t1, t2, t3], h, 70));
    if (compare(`grid ${t1.toFixed(2)} ${t2.toFixed(2)} ${t3.toFixed(2)} ${t4.toFixed(2)} ${h}`, g)) compared++;
    else if (g) mismatches++;
  }
  for (let trial = 0; trial < 1200; trial++) {
    let s = C.start();
    for (const n of C.POINT_NAMES) s = C.move(s, n, P(20 + rand() * 360, 20 + rand() * 260));
    const g = C.compute(s);
    if (compare(`random ${trial}`, g)) compared++;
    else if (g) mismatches++;
  }
  check(`core and the applet's bytecode agree on ${compared} configurations`, compared > 500);
  check(`the applet's transcription never disagreed`, mismatches === 0);
  check(`the skipped (sub-pixel) centers stay rare (${skipped})`, skipped < compared);
}

/* ------------------------------------------------ 6. degenerate input is safe */

{
  const s = C.start();
  const same = C.start();
  for (const n of ["Q0", "Q1", "Q2"]) same.points[n] = same.points.A;
  check("three coincident lines give no picture", C.compute(same) === null);
  check("a degenerate position has a helpful status", /parallel/.test(C.describe(same)));

  let flat = C.start();
  for (const n of C.POINT_NAMES) flat = C.move(flat, n, P(100, 100));
  check("all six points in one place give no picture", C.compute(flat) === null);
  check("a degenerate position still has no result", C.result(flat) === null);
  check("describe works without geometry", typeof C.describe({ points: {} }) === "string");
  check("the core exposes no DOM", typeof globalThis.document === "undefined");
}

done("para-for-quadri");
