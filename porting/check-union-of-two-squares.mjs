#!/usr/bin/env node
"use strict";

/*
 * Logic test for union-of-two-squares/union-of-two-squares-core.js.
 *
 *   node porting/check-union-of-two-squares.mjs
 *
 * Checked:
 *  - the opening position and moves (drag M with clamping, the two show
 *    toggles, same-size, reset), including the degenerate M = O;
 *  - MNOP as a square, and the core's corners against a second, literal
 *    transcription of the applet's Compute(): Rotate(M, O, ±45°) and
 *    Rotate(O, M, ∓45°) intersected in pairs, over a grid of M positions;
 *  - every claim made for the puzzle, exhaustively over direction and size:
 *    with the squares congruent (side 10) the overlap is 25 and the union
 *    175 in every direction; with side a > half the diagonal of ABCD the
 *    overlap is 25 and the union 100 + a^2 - 25 in every direction; the
 *    overlap is a quarter piece exactly when MNOP reaches a corner of
 *    ABCD; the lines ON and OP cut ABCD into four equal pieces; moving M
 *    along a fixed line through O does not move those lines; and the extra
 *    1:2 side ratio changes nothing. Small MNOP is also checked to fail the
 *    quarter claim, so the "big enough" condition is shown to be needed.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("union-of-two-squares/union-of-two-squares-core.js", "UnionOfTwoSquaresCore");

const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const fmtErr = (bad) => (bad ? `first failure ${JSON.stringify(bad)}` : "");

/* ------------------------------------------- the applet's own construction */

/* GeoSDoub.Rotate(centre, point, angle, dir), from its bytecode. */
function appletRotate(centre, point, angle, dir) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: centre.x + cs * (point.x - centre.x) - dir * sn * (point.y - centre.y),
    y: centre.y + dir * sn * (point.x - centre.x) + cs * (point.y - centre.y),
  };
}

/* GeoSDoub.Intersect(P1, P2, P3, P4): |det| < 1 gives NaN (NaN, NaN). */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* UnionOfTwoSquaresCanvas.Compute(), with O at the origin. */
function appletCorners(M) {
  const O = { x: 0, y: 0 };
  const q = Math.PI / 4;
  const N = appletIntersect(M, appletRotate(M, O, q, 1), O, appletRotate(O, M, q, -1));
  const P = appletIntersect(M, appletRotate(M, O, q, -1), O, appletRotate(O, M, q, 1));
  return { N, P };
}

/* M opposite O for a square MNOP of side a, turned by phi from the x-axis. */
function mFor(a, phi) {
  const e1 = { x: Math.cos(phi), y: Math.sin(phi) };
  const e2 = { x: -Math.sin(phi), y: Math.cos(phi) };
  return { x: a * (e1.x + e2.x), y: a * (e1.y + e2.y) };
}

const measureM = (M) => C.measurements({ M: { x: M.x, y: M.y }, showNames: true, showHint: false, moves: 1, explored: true });

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start({});
  check("start: M is (12.5, 10)", closePt(s.M, { x: 12.5, y: 10 }, 0));
  check("start: names on, hint off, nothing explored yet", s.showNames === true && s.showHint === false && s.explored === false && C.result(s) === null && s.moves === 0);
  const cs = C.cornersFor(s.M);
  // The applet at 400x250: L = 250/6 = 41 px = half the side, so in these
  // units (side 10) L is 5, A = O + (-L, +L), ..., M = O + (2.5L, 2L).
  check("start: ABCD corners are (±5, ±5) in applet order A B C D",
    closePt(cs.A, { x: -5, y: 5 }, 0) && closePt(cs.B, { x: 5, y: 5 }, 0) &&
    closePt(cs.C, { x: 5, y: -5 }, 0) && closePt(cs.D, { x: -5, y: -5 }, 0));
  check("start: Compute() gives N (11.25, -1.25) and P (1.25, 11.25)",
    closePt(cs.N, { x: 11.25, y: -1.25 }, 1e-12) && closePt(cs.P, { x: 1.25, y: 11.25 }, 1e-12));
  const m = C.measurements(s);
  check("start: side of MNOP is |OM|/sqrt(2), areaMNOP = side^2",
    close(m.side, Math.hypot(12.5, 10) / Math.SQRT2, 1e-12) && close(m.areaMNOP, 128.125, 1e-9));
  check("start: overlap is a quarter (25) and union is 203.125",
    close(m.intersectionArea, 25, 1e-9) && close(m.unionArea, 203.125, 1e-9) && m.coversQuarter);
  check("start: describe() invites a drag and reports no result class", C.result(s) === null && /Drag M/.test(C.describe(s)));
}

{
  const s0 = C.start({});
  const s1 = C.move(s0, { type: "M", x: 100, y: -100 });
  check("move M clamps to the board bounds", closePt(s1.M, { x: C.BOUNDS.xMax, y: C.BOUNDS.yMin }, 0));
  check("move M marks the demo explored/done and counts the move", s1.explored === true && C.result(s1) === "done" && s1.moves === 1);
  check("move does not change the state it was given", closePt(s0.M, { x: 12.5, y: 10 }, 0) && s0.moves === 0 && s0.explored === false);
  check("a non-finite M move is refused", C.move(s0, { type: "M", x: NaN, y: 1 }) === null && C.move(s0, { type: "M", x: 1, y: Infinity }) === null);
  check("an unknown move is refused", C.move(s0, { type: "teleport", x: 1, y: 1 }) === null && C.move(s0, null) === null);
}

{
  let s = C.start({});
  s = C.move(s, { type: "showHint", value: true });
  check("showHint on", s.showHint === true && s.showNames === true && C.result(s) === "done");
  s = C.move(s, { type: "showNames", value: false });
  check("showNames off, showHint kept", s.showNames === false && s.showHint === true);
  s = C.move(s, { type: "showNames", value: true });
  s = C.move(s, { type: "showHint", value: false });
  check("both toggles work in both directions", s.showNames === true && s.showHint === false);
  const r = C.move(s, { type: "reset" });
  check("reset restores M and explored, keeps the toggles", closePt(r.M, { x: 12.5, y: 10 }, 0) && r.explored === false && r.showNames === s.showNames && r.showHint === s.showHint);
}

{
  const s = C.move(C.start({}), { type: "sameSize" });
  const m = C.measurements(s);
  check("sameSize: side of MNOP is 10, overlap 25, union 175", close(m.side, 10, 1e-12) && close(m.intersectionArea, 25, 1e-9) && close(m.unionArea, 175, 1e-9));
  check("sameSize: M stays on its ray from O", Math.abs(s.M.x * 10 - s.M.y * 12.5) < 1e-9 && dist(s.M, { x: 0, y: 0 }) > 0);
  const fromO = C.move(C.start({ M: { x: 0, y: 0 } }), { type: "sameSize" });
  check("sameSize from M = O uses the opening direction and gives side 10", close(C.measurements(fromO).side, 10, 1e-12));
}

{
  const s = C.move(C.start({}), { type: "M", x: 0, y: 0 });
  const m = C.measurements(s);
  const cs = C.cornersFor(s.M);
  check("M = O: N and P collapse onto O, side and overlap are 0", closePt(cs.N, cs.O, 0) && closePt(cs.P, cs.O, 0) && m.side === 0 && m.intersectionArea === 0 && m.degenerate);
  check("M = O: union is ABCD alone (100) and describe() says so", close(m.unionArea, 100, 0) && /shrunk to a point/.test(C.describe(s)));
}

/* ------------------------------------- 2. the applet's construction and MNOP */

{
  let bad = null, compared = 0;
  for (let ix = -18; ix <= 18 && !bad; ix++) {
    for (let iy = -15; iy <= 15 && !bad; iy++) {
      const M = { x: ix + 0.25, y: iy - 0.5 };
      if (dist(M, { x: 0, y: 0 }) < 2) continue; // the applet's |det| < 1 guard lives here
      const a = appletCorners(M);
      if (!Number.isFinite(a.N.x) || !Number.isFinite(a.P.x)) continue;
      compared++;
      const cs = C.cornersFor(M);
      if (!closePt(cs.N, a.N, 1e-9) || !closePt(cs.P, a.P, 1e-9)) bad = { M, core: { N: cs.N, P: cs.P }, applet: a };
    }
  }
  check(`core corners match Compute() (rotate ±45°, intersect) over the grid (${compared} positions compared)`, compared > 1000 && !bad, fmtErr(bad));
}

{
  let bad = null;
  for (let ti = 0; ti < 720 && !bad; ti++) {
    for (const a of [0.5, 3, 7.5, 10, 13]) {
      const phi = (ti * Math.PI) / 360 - Math.PI;
      const cs = C.cornersFor(mFor(a, phi));
      const sides = [dist(cs.M, cs.N), dist(cs.N, cs.O), dist(cs.O, cs.P), dist(cs.P, cs.M)];
      const dotNO = (cs.N.x - cs.O.x) * (cs.P.x - cs.O.x) + (cs.N.y - cs.O.y) * (cs.P.y - cs.O.y);
      const diag = dist(cs.M, cs.O);
      if (!sides.every((v) => close(v, a, 1e-9)) || !close(dotNO, 0, 1e-9) || !close(diag, a * Math.SQRT2, 1e-9)) {
        bad = { phi, a, sides, dotNO, diag };
      }
    }
  }
  check("MNOP is a square of side a with diagonal OM, in every direction", !bad, fmtErr(bad));
}

/* ---------------------------------------------------------- 3. the page's claims */

{
  // Congruent squares: side 10, every direction. Overlap 25, union 175.
  let bad = null;
  for (let ti = 0; ti < 720 && !bad; ti++) {
    const phi = (ti * Math.PI) / 360;
    const m = measureM(mFor(10, phi));
    if (!close(m.intersectionArea, 25, 1e-9) || !close(m.unionArea, 175, 1e-9)) bad = { phiDeg: ti / 2, area: m.intersectionArea, union: m.unionArea };
  }
  check("congruent (a = 10): overlap 25 and union 175 for all 720 directions", !bad, fmtErr(bad));
}

{
  // General a > half the diagonal of ABCD: overlap 25, union 100 + a^2 - 25.
  let bad = null, cases = 0;
  for (const a of [7.08, 7.5, 8, 10, 12, 20]) {
    for (let ti = 0; ti < 360 && !bad; ti++) {
      cases++;
      const phi = (ti * Math.PI) / 180;
      const m = measureM(mFor(a, phi));
      if (!close(m.intersectionArea, 25, 1e-9) || !close(m.unionArea, 100 + a * a - 25, 1e-9)) bad = { a, phiDeg: ti, area: m.intersectionArea, union: m.unionArea };
    }
  }
  check(`a > half diagonal: overlap 25 and union 100 + a^2 - 25 (${cases} cases)`, !bad, fmtErr(bad));
}

{
  // The boundary a = half diagonal itself.
  let bad = null;
  for (let ti = 0; ti < 720 && !bad; ti++) {
    const phi = (ti * Math.PI) / 360;
    const m = measureM(mFor(C.HALF_DIAGONAL, phi));
    if (!close(m.intersectionArea, 25, 1e-9)) bad = { phiDeg: ti / 2, area: m.intersectionArea };
  }
  check("a = half diagonal exactly: overlap is still 25 in every direction", !bad, fmtErr(bad));
}

{
  // "Big enough to include a corner": the overlap is the quarter piece
  // exactly when MNOP contains a corner of ABCD (then it is that piece,
  // shape included), and not before.
  let bad = null, cases = 0, reaches = 0;
  for (let ti = 0; ti < 360 && !bad; ti++) {
    const phi = (ti * Math.PI) / 360;
    for (let ai = 0; ai <= 32 && !bad; ai++) {
      const a = 4 + ai * 0.25;
      cases++;
      const m = measureM(mFor(a, phi));
      if (m.includesCorner) reaches++;
      if (m.includesCorner !== m.coversQuarter) bad = { phiDeg: ti / 2, a, includesCorner: m.includesCorner, coversQuarter: m.coversQuarter, area: m.intersectionArea };
      else if (m.includesCorner && !close(m.intersectionArea, 25, 1e-9)) bad = { phiDeg: ti / 2, a, area: m.intersectionArea };
    }
  }
  check(`overlap is the quarter piece iff MNOP reaches a corner of ABCD (${cases} cases, ${reaches} reaching)`, !bad, fmtErr(bad));
}

{
  // Why: covering the quarter piece needs a at least the largest coordinate
  // (along ON or OP) of any point of the piece, and that maximum is exactly
  // what reaching the wedge corner needs.
  let bad = null;
  for (let ti = 0; ti < 720 && !bad; ti++) {
    const phi = (ti * Math.PI) / 360;
    const e1 = { x: Math.cos(phi), y: Math.sin(phi) }, e2 = { x: -Math.sin(phi), y: Math.cos(phi) };
    const m = measureM(mFor(10, phi));
    const cs = m.corners;
    const support = Math.max(...m.quarterPolygon.flatMap((v) => [v.x * e1.x + v.y * e1.y, v.x * e2.x + v.y * e2.y]));
    const abcd = [cs.A, cs.B, cs.C, cs.D];
    const wedgeCorners = abcd.filter((c) => c.x * e1.x + c.y * e1.y >= -1e-9 && c.x * e2.x + c.y * e2.y >= -1e-9);
    const cornerNeed = wedgeCorners.length
      ? Math.max(...wedgeCorners.flatMap((c) => [c.x * e1.x + c.y * e1.y, c.x * e2.x + c.y * e2.y]))
      : NaN;
    if (!close(support, cornerNeed, 1e-9)) bad = { phiDeg: ti / 2, support, cornerNeed };
  }
  check("the support of the quarter piece equals the reach needed for its corner", !bad, fmtErr(bad));
}

{
  // The lines ON and OP extended cut ABCD into four equal pieces.
  let bad = null;
  for (let ti = 0; ti < 360 && !bad; ti++) {
    const phi = (ti * Math.PI) / 360;
    const cs = C.cornersFor(mFor(10, phi));
    const a = 10;
    const e1 = { x: (cs.N.x - cs.O.x) / a, y: (cs.N.y - cs.O.y) / a };
    const e2 = { x: (cs.P.x - cs.O.x) / a, y: (cs.P.y - cs.O.y) / a };
    const abcd = [cs.A, cs.B, cs.C, cs.D];
    const rot90 = (v) => ({ x: -v.y, y: v.x });
    let sum = 0;
    let d1 = e1, d2 = e2;
    for (let k = 0; k < 4; k++) {
      const far = 1000;
      const wedge = [
        { x: 0, y: 0 },
        { x: far * d1.x, y: far * d1.y },
        { x: far * (d1.x + d2.x), y: far * (d1.y + d2.y) },
        { x: far * d2.x, y: far * d2.y },
      ];
      const piece = C.clipConvex(abcd, wedge);
      const area = C.polygonArea(piece);
      sum += area;
      if (!close(area, 25, 1e-9)) { bad = { phiDeg: ti / 2, k, area }; break; }
      d1 = rot90(d1); d2 = rot90(d2);
    }
    if (!bad && !close(sum, 100, 1e-9)) bad = { phiDeg: ti / 2, sum };
  }
  check("lines ON and OP cut ABCD into four pieces of area 25 each", !bad, fmtErr(bad));
}

{
  // Same for all M on a fixed line through O (either ray, any size big enough).
  let bad = null;
  for (let ti = 0; ti < 360 && !bad; ti++) {
    const phi = (ti * Math.PI) / 360;
    const big1 = measureM(mFor(8, phi));
    const big2 = measureM(mFor(12, phi));
    const opp = measureM(mFor(10, phi + Math.PI));
    if (!C.samePolygon(big1.quarterPolygon, big2.quarterPolygon, 1e-9)) bad = { phiDeg: ti / 2, what: "size changed the piece" };
    else {
      const flipped = opp.quarterPolygon.map((p) => ({ x: -p.x, y: -p.y }));
      if (!C.samePolygon(flipped, big1.quarterPolygon, 1e-9)) bad = { phiDeg: ti / 2, what: "opposite ray is not the opposite piece" };
      else if (!close(opp.intersectionArea, 25, 1e-9)) bad = { phiDeg: ti / 2, what: "opposite ray overlap", area: opp.intersectionArea };
    }
  }
  check("M on a fixed line through O (either ray, big enough): same four pieces, overlap 25", !bad, fmtErr(bad));
}

{
  // Extra condition from Trigg: a side of one square divided 1:2 by the
  // other. The line through O and the point a third of the way along a side
  // of ABCD is one of the two lines; the overlap is still a quarter.
  const third = { x: -5 + 10 / 3, y: 5 }; // on side AB (A to B), 1:2 from A
  const e2 = { x: third.x / Math.hypot(third.x, third.y), y: third.y / Math.hypot(third.x, third.y) };
  const e1 = { x: -e2.y, y: e2.x };
  const a = 10;
  const M = { x: a * (e1.x + e2.x), y: a * (e1.y + e2.y) };
  const m = measureM(M);
  const cs = m.corners;
  // With y growing down, the corner on the O->third ray is N.
  const alongE2 = Math.abs((cs.N.x * e2.x + cs.N.y * e2.y) - a) < 1e-9;
  check("1:2 side division (one line through O and a third-point of a side): union still 175 at a = 10",
    alongE2 && close(m.intersectionArea, 25, 1e-9) && close(m.unionArea, 175, 1e-9));
}

{
  // Below the threshold the quarter claim really does fail: a small MNOP
  // inside ABCD has overlap a^2, and a = 5 already misses 25 somewhere.
  let badSmall = null, minAt5 = Infinity, maxAt5 = -Infinity;
  for (let ti = 0; ti < 360; ti++) {
    const phi = (ti * Math.PI) / 180;
    const m3 = measureM(mFor(3, phi));
    if (!close(m3.intersectionArea, 9, 1e-9) && !badSmall) badSmall = { phiDeg: ti, area: m3.intersectionArea };
    const m5 = measureM(mFor(5, phi));
    minAt5 = Math.min(minAt5, m5.intersectionArea);
    maxAt5 = Math.max(maxAt5, m5.intersectionArea);
  }
  check("a = 3 (MNOP inside ABCD): overlap is a^2 = 9, not 25, in every direction", !badSmall, fmtErr(badSmall));
  check("a = 5: overlap ranges below and up to 25, so size and direction matter below the threshold",
    minAt5 < 24 && maxAt5 <= 25 + 1e-9 && close(maxAt5, 25, 1e-9), `min ${minAt5}, max ${maxAt5}`);
  check("union formula with the measured overlap: 100 + a^2 - overlap, at a = 5, phi = 45°",
    (() => { const m = measureM(mFor(5, Math.PI / 4)); return close(m.unionArea, 100 + 25 - m.intersectionArea, 1e-12) && m.intersectionArea < 25; })());
}

{
  const big = C.move(C.start({}), { type: "sameSize" });
  check("describe() at same size reports overlap 25 and union 175", /overlap is exactly a quarter/.test(C.describe(big)) && /175/.test(C.describe(big)));
  const small = C.move(C.start({}), { type: "M", x: 4, y: 3 });
  check("describe() when too small reports the measured overlap, not 25", /does not reach a corner/.test(C.describe(small)) && !/exactly a quarter/.test(C.describe(small)));
}

done("union-of-two-squares");
