#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-touching-circles/two-touching-circles-core.js.
 *
 *   node porting/check-two-touching-circles.mjs
 *
 * The page's claim is that for two circles with centres P and Q touching at
 * A, a line through A meeting the circles again at B and C gives BP || CQ.
 * That is tested over a grid of centre positions, touching-point shares and
 * line directions (every 5 degrees), plus random positions. A second,
 * independent transcription finds B and C the way the applet's Compute does:
 * intersect the line with each circle by solving the quadratic, then take
 * Other() -- the intersection that is not within 1 unit of A. The centre-drag
 * and touch-drag update formulas are transcribed literally too and compared
 * with move() over the whole grid. Degenerate cases (a radius under 1.5, the
 * aiming point on A, coincident centres, A off the line of centres, A beyond
 * the segment PQ) are checked separately: the claim needs A on line PQ, and
 * the triangle proof needs the line to be neither the line of centres nor
 * the common tangent at A, though the conclusion still holds in both.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-touching-circles/two-touching-circles-core.js", "TwoTouchingCirclesCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);

/* ------------------------------------------- second transcription (literal) */

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** Line-circle intersections by the quadratic in the line parameter. */
function lineCircle(p1, p2, centre, r) {
  const d = sub(p2, p1), f = sub(p1, centre);
  const a = dot(d, d), b = 2 * dot(f, d), c = dot(f, f) - r * r;
  if (a < 1e-15) return null;
  const disc = b * b - 4 * a * c;
  if (disc < -1e-9) return [];
  const s = Math.sqrt(Math.max(0, disc));
  return [
    { x: p1.x + d.x * (-b - s) / (2 * a), y: p1.y + d.y * (-b - s) / (2 * a) },
    { x: p1.x + d.x * (-b + s) / (2 * a), y: p1.y + d.y * (-b + s) / (2 * a) },
  ];
}

/** Other(pair, A): the first point unless it is within 1 of A, else the second. */
function other(pair, A) {
  return dist(pair[0], A) < C.OTHER_EPS ? pair[1] : pair[0];
}

/** UpgradePoints, transcribed: centre drag carries A; touch drag sets coefA. */
function appletCentreDrag(state, name, point) {
  const coef = state.coef;
  const P = name === "P" ? point : state.P;
  const Q = name === "Q" ? point : state.Q;
  return {
    x: coef * P.x + (1 - coef) * Q.x,
    y: coef * P.y + (1 - coef) * Q.y,
  };
}
function appletCoefAfterTouchDrag(A, P, Q) {
  const dx = P.x - Q.x, dy = P.y - Q.y;
  return ((A.x - Q.x) * dx + (A.y - Q.y) * dy) / (dx * dx + dy * dy);
}

/* ------------------------------------------------------------ 1. the basics */

{
  const s = C.start();
  equal("the starting centres, aiming point and coefA", [s.P, s.Q, s.aim, s.coef],
    [{ x: 90, y: 200 }, { x: 270, y: 200 }, { x: 430, y: 20 }, 0.7]);
  equal("the starting touching point is 0.7*P + 0.3*Q", s.A, { x: 144, y: 200 });
  check("the starting radii are 54 and 126", (() => {
    const g = C.compute(s);
    return g.r1 === 54 && g.r2 === 126;
  })());
  check("names start shown, statement and hint start hidden",
    s.showNames === true && s.showStatement === false && s.showHint === false);
  check("a new picture is not yet explored", C.result(s) === null && s.moves === 0);
  check("legal moves are 4 point drags, 3 switches and reset", C.legalMoves(s).length === 8);
  check("an unknown handle, a NaN point and a bad switch are refused",
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "option", key: "showNames", value: 1 }) === null &&
    C.move(s, { type: "explode" }) === null);
}

{
  const s = C.start();
  const before = JSON.stringify(s);
  const moved = C.move(s, { type: "point", name: "P", point: { x: 120, y: 170 } });
  check("move() does not change its input", JSON.stringify(s) === before);
  check("moving a centre carries A at the same coefA",
    nearPt(moved.A, appletCentreDrag(s, "P", { x: 120, y: 170 }), 1e-12) && moved.coef === s.coef);
  check("a centre drag counts as explored", C.result(moved) === "done" && moved.moves === 1);
  const aimed = C.move(s, { type: "point", name: "aim", point: { x: 200, y: 60 } });
  check("moving the aiming point moves nothing else",
    aimed.aim.x === 200 && aimed.aim.y === 60 &&
    nearPt(aimed.P, s.P, 0) && nearPt(aimed.Q, s.Q, 0) && nearPt(aimed.A, s.A, 0) && aimed.coef === s.coef);
  const same = C.start({ P: s.P, Q: s.Q });
  check("reset restores the opening picture but keeps the switches",
    (() => {
      const t = C.move({ ...s, showHint: true }, { type: "reset" });
      return nearPt(t.P, same.P, 0) && t.showHint === true && t.showNames === true && C.result(t) === "done";
    })());
}

/* ------------------------------------- 2. the claim over a whole grid, and a
 * second transcription of the line-circle intersection compared with it */

{
  let parallel = true, onCircles = true, collinear = true, angles = true;
  let radiiPairs = true, touchSum = true, homothety = true, second = true, compared = 0;
  const centres = [
    [{ x: 90, y: 200 }, { x: 270, y: 200 }],
    [{ x: 60, y: 80 }, { x: 300, y: 260 }],
    [{ x: 320, y: 90 }, { x: 110, y: 300 }],
  ];
  for (const [P, Q] of centres) {
    for (let ci = 1; ci < 50; ci++) {
      const coef = ci / 50;
      for (let ai = 0; ai < 72; ai++) {
        const th = ai * Math.PI / 36;
        const A = C.touchFor(coef, P, Q);
        const aim = { x: A.x + 130 * Math.cos(th), y: A.y + 130 * Math.sin(th) };
        const s = C.start({ P, Q, A, aim });
        const g = C.compute(s);
        if (!g.valid) { parallel = false; continue; }
        const scale = Math.max(1, C.dist(P, g.B) * C.dist(Q, g.C));
        parallel = parallel && Math.abs(g.cross) < 1e-7 * scale && g.parallel === true;
        onCircles = onCircles && near(C.dist(P, g.B), g.r1, 1e-7) && near(C.dist(Q, g.C), g.r2, 1e-7);
        collinear = collinear && C.distanceToLine(g.B, A, g.C) < 1e-7 && C.distanceToLine(g.C, A, g.aim) < 1e-7;
        angles = angles &&
          near(g.angles.BAP, g.angles.CAQ, 1e-7) &&
          near(g.angles.ABP, g.angles.ACQ, 1e-7) &&
          near(g.angles.BPA, g.angles.CQA, 1e-7);
        radiiPairs = radiiPairs && near(C.dist(P, g.B), C.dist(P, A), 1e-9) &&
          near(C.dist(Q, g.C), C.dist(Q, A), 1e-9);
        touchSum = touchSum && g.between && near(C.dist(P, Q), g.r1 + g.r2, 1e-9);
        const k = -g.r2 / g.r1;
        homothety = homothety && nearPt(g.C,
          { x: A.x + k * (g.B.x - A.x), y: A.y + k * (g.B.y - A.y) }, 1e-7);
        // Second transcription, compared wherever Other() is unambiguous:
        // both chords longer than 2, so neither point is within 1 of A.
        if (C.dist(A, g.B) > 2 && C.dist(A, g.C) > 2) {
          compared++;
          const b2 = other(lineCircle(A, s.aim, P, g.r1), A);
          const c2 = other(lineCircle(A, s.aim, Q, g.r2), A);
          second = second && nearPt(g.B, b2, 1e-6) && nearPt(g.C, c2, 1e-6);
        }
      }
    }
  }
  check("BP || CQ over 3 centre pairs x 49 shares x 72 directions", parallel);
  check("B is on the first circle and C on the second", onCircles);
  check("B, A, C and the aiming point are collinear", collinear);
  check("vertical angles BAP = CAQ, base angles ABP = ACQ, apex angles BPA = CQA", angles);
  check("PA = PB and QA = QC (the radii pairs)", radiiPairs);
  check("an interior A gives externally touching circles: PQ = PA + QA", touchSum);
  check("the flip-and-resize about A with ratio -QA/PA sends B to C", homothety);
  check(`the quadratic-intersection transcription matches B and C (${compared} cases)`,
    second && compared > 9000, `compared=${compared}`);
}

{
  const random = rng(20212);
  let ok = true;
  for (let t = 0; t < 600; t++) {
    const P = { x: 20 + random() * 200, y: 20 + random() * 200 };
    const Q = { x: 20 + random() * 380, y: 20 + random() * 340 };
    if (dist(P, Q) < 20) continue;
    const A = C.touchFor(0.05 + random() * 0.9, P, Q);
    const aim = { x: A.x + 200 * (random() - 0.5), y: A.y + 200 * (random() - 0.5) };
    if (dist(A, aim) < 5) continue;
    const g = C.compute(C.start({ P, Q, A, aim }));
    ok = ok && g.valid && g.parallel === true &&
      Math.abs(g.cross) < 1e-7 * Math.max(1, g.r1 * g.r2);
  }
  check("600 random touching configurations all give BP || CQ", ok);
}

/* ------------------------------- 3. drag updates against literal transcriptions */

{
  let centre = true, touch = true, nearest = true;
  const P = { x: 80, y: 190 }, Q = { x: 300, y: 150 };
  for (let ci = 0; ci <= 20; ci++) {
    const coef = ci / 20;
    const s = C.start({ P, Q, coef });
    for (const name of ["P", "Q"]) {
      for (const pt of [{ x: 40, y: 40 }, { x: 400, y: 300 }, { x: 200, y: 200 }]) {
        const moved = C.move(s, { type: "point", name, point: pt });
        centre = centre && nearPt(moved.A, appletCentreDrag(s, name, C.clampPoint(pt)), 1e-12) &&
          moved.coef === coef;
      }
    }
    for (const raw of [{ x: 150, y: 300 }, { x: 350, y: 60 }, { x: 190, y: 170 }, { x: 500, y: -30 }]) {
      const moved = C.move(s, { type: "point", name: "A", point: raw });
      const foot = C.foot(raw, P, Q);
      touch = touch && nearPt(moved.A, foot, 1e-9) &&
        near(moved.coef, appletCoefAfterTouchDrag(foot, P, Q), 1e-12);
      nearest = nearest && moved.coef === appletCoefAfterTouchDrag(moved.A, P, Q);
    }
  }
  check("dragging a centre carries A by coefA*P + (1-coefA)*Q (63 cases)", centre);
  check("dragging A projects it onto line PQ and stores coefA by the dot formula", touch);
  check("the stored coefA always matches the stored A", nearest);

  // GeoSDoub.NearestPoint's quirk: within sqrt(0.1) of P, the point is kept as is.
  const s = C.start();
  const close = { x: s.P.x + 0.2, y: s.P.y + 0.2 }; // squared distance 0.08 < 0.1
  const movedClose = C.move(s, { type: "point", name: "A", point: close });
  check("NearestPoint keeps a point within sqrt(0.1) of P unchanged",
    nearPt(movedClose.A, close, 0));
  check("the foot() projection itself has no such quirk",
    !nearPt(C.foot(close, s.P, s.Q), close, 1e-12));
}

/* --------------------------------------------------- 4. where the claim bends */

{
  // A beyond the segment PQ, still on the line: internally tangent circles,
  // and BP || CQ still holds, but the circles overlap instead of just touching.
  let beyond = true;
  for (const coef of [-0.6, -0.2, 1.3, 1.8]) {
    const P = { x: 100, y: 200 }, Q = { x: 300, y: 200 };
    const A = C.touchFor(coef, P, Q);
    const aim = { x: A.x + 40, y: A.y - 90 };
    const g = C.compute(C.start({ P, Q, A, aim }));
    beyond = beyond && g.valid && g.parallel === true && g.between === false &&
      near(C.dist(P, Q), Math.abs(g.r2 - g.r1), 1e-9);
  }
  check("A outside segment PQ: PQ = |QA - PA| (one circle inside the other), still parallel", beyond);

  // A off the line of centres: the claim can fail. One explicit counterexample:
  const P = { x: 100, y: 200 }, Q = { x: 300, y: 200 }, A = { x: 180, y: 120 };
  const gOff = C.compute(C.start({ P, Q, A, aim: { x: 260, y: 40 } }));
  check("A off line PQ can break the claim (an explicit counterexample)",
    gOff.valid && gOff.onCentreLine === false && gOff.parallel === false);

  // move() can never produce that counterexample: A is projected onto PQ.
  const s = C.start();
  const dragged = C.move(s, { type: "point", name: "A", point: { x: 200, y: 60 } });
  check("dragging A anywhere keeps it on line PQ",
    C.distanceToLine(dragged.A, dragged.P, dragged.Q) < 1e-9);
}

{
  // The two flattened lines: the centre line itself and the common tangent.
  const P = { x: 90, y: 200 }, Q = { x: 270, y: 200 }, A = { x: 144, y: 200 };
  const along = C.compute(C.start({ P, Q, A, aim: { x: 420, y: 200 } }));
  check("line = centre line: B and C are the antipodes, BP and CQ on the same line",
    along.valid && along.parallel === true &&
    nearPt(along.B, { x: 2 * P.x - A.x, y: 200 }, 1e-9) &&
    nearPt(along.C, { x: 2 * Q.x - A.x, y: 200 }, 1e-9) &&
    along.angles.BAP === 0 && along.angles.ABP === 0);
  const tangent = C.compute(C.start({ P, Q, A, aim: { x: 144, y: 60 } }));
  check("line = common tangent at A: B = C = A, segments PA and QA still parallel",
    tangent.valid && tangent.parallel === true &&
    nearPt(tangent.B, A, 1e-9) && nearPt(tangent.C, A, 1e-9));
}

{
  // Degenerate positions.
  const tiny = C.start({ coef: 0.995 }); // A is 0.9 from P
  const gTiny = C.compute(tiny);
  check("a radius under 1.5 hides B and C", !gTiny.valid && gTiny.reason === "tiny" && gTiny.B === null);

  const s = C.start();
  const onAim = C.move(s, { type: "point", name: "aim", point: s.A });
  const gAim = C.compute(onAim);
  check("the aiming point on A leaves no line to draw", !gAim.valid && gAim.reason === "aim");

  const coincident = C.start({ P: { x: 150, y: 150 }, Q: { x: 150, y: 150 } });
  const gCoin = C.compute(coincident);
  const draggedCoin = C.move(coincident, { type: "point", name: "A", point: { x: 220, y: 220 } });
  check("coincident centres: no B or C, and dragging A stays finite and unchanged",
    !gCoin.valid && gCoin.reason === "tiny" &&
    Number.isFinite(draggedCoin.A.x) && Number.isFinite(draggedCoin.coef) &&
    nearPt(draggedCoin.A, { x: 150, y: 150 }, 1e-9));
}

{
  // centreSegment: DrawExtraLine's outermost-pair choice, and its acute gap.
  const P = { x: 0, y: 0 }, Q = { x: 10, y: 0 };
  const between = C.centreSegment({ P, Q, A: { x: 4, y: 0 } });
  check("A between the centres: the centre segment is PQ",
    nearPt(between[0], P, 0) && nearPt(between[1], Q, 0));
  const beyondQ = C.centreSegment({ P, Q, A: { x: 14, y: 0 } });
  check("A beyond Q on the line: the centre segment is AP",
    nearPt(beyondQ[0], { x: 14, y: 0 }, 0) && nearPt(beyondQ[1], { x: 0, y: 0 }, 0));
  const beyondP = C.centreSegment({ P, Q, A: { x: -5, y: 0 } });
  check("A beyond P on the line: the centre segment is AQ",
    nearPt(beyondP[0], { x: -5, y: 0 }, 0) && nearPt(beyondP[1], Q, 0));
  check("P, Q, A forming an acute triangle: no centre segment",
    C.centreSegment({ P, Q, A: { x: 5, y: 8 } }) === null);
  check("IsInside is the diameter-circle test (p-a).(p-b) <= 0",
    C.isInside({ x: 5, y: 0 }, P, Q) === true &&
    C.isInside({ x: 15, y: 0 }, P, Q) === false &&
    C.isInside({ x: 5, y: 3 }, P, Q) === true);
}

{
  const pos = C.position(C.start());
  check("the saved position carries the derived points as plain data",
    nearPt(pos.B, C.compute(C.start()).B, 0) && pos.parallel === true &&
    pos.between === true && pos.r1 === 54 && pos.r2 === 126);
}

done("two-touching-circles");
