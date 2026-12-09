#!/usr/bin/env node
"use strict";

/*
 * Logic test for ttts/ttts-core.js.
 *
 *   node porting/check-ttts.mjs
 *
 * The page states Peter Y. Woo's problem: with PQ a diameter, A and B tangency
 * points from C, and the tangent at Q meeting PA, PB, PC at A', B', C', the
 * point C' is the midpoint of A'B'. It also gives Pfiefer's inversion proof:
 * inversion in P with radius PQ sends the circle to the tangent at Q, sends A
 * and B to A' and B', and sends the orthogonal circle centred at C to the
 * circle centred at the midpoint. Sections 2 and 3 test every one of those
 * statements over a grid and random diagrams, including the cases with A and
 * B on opposite sides of PQ that the stated problem does not cover.
 *
 * Section 4 is a second, literal transcription of the applet's own Compute()
 * path — Inversion.Tangent, Tangents.GetExternalTangents, GeoSDoub.Intersect
 * and its IntersectCirclesX/Y branches — and compares it point by point with
 * the analytic core over the whole grid. Section 5 covers the catch block
 * (C inside the circle), the NaN sentinel and the saved position.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ttts/ttts-core.js", "TttsCore");
const D = C.dist;
const near = (a, b, tol = 1e-7) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const scale = (...values) => Math.max(1, ...values.map((v) => Math.abs(v)));
const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
const dot = (p, q, r) => (q.x - p.x) * (r.x - p.x) + (q.y - p.y) * (r.y - p.y);
const collinear = (p, q, r, tol) =>
  Math.abs(cross(p, q, r)) <= tol * Math.max(1, D(p, q), D(p, r), D(q, r));

const stateOf = (P, Q, Cc, width = 400, height = 300) => ({
  width, height, P: C.point(P.x, P.y), Q: C.point(Q.x, Q.y), C: C.point(Cc.x, Cc.y),
  options: C.initialOptions(), explored: false,
});

/* When a secant is parallel to the tangent at Q, the applet's guarded
 * crossings become (P.x, -10000) and the unguarded one flies far away. Those
 * frames are tested separately in section 4; the theorem is about ordinary
 * crossings, so the claim checks skip the sentinel frames. */
const usable = (g) => g.ok && [g.Ap, g.Bp, g.Cp].every((p) => C.finite(p) &&
  Math.abs(p.x) < 5000 && Math.abs(p.y) < 5000 && Math.abs(p.y + 10000) > 1);

/* ------------------------------------------------------------ 1. the setup */

{
  equal("the applet's suggested board size", [C.VIEW.width, C.VIEW.height], [400, 300]);
  const s = C.start({});
  const P = { x: 400 / 3, y: 150 }, Q = { x: 800 / 3, y: 150 };
  const M = { x: 200, y: 150 }, r = 200 / 3;
  check("P starts at a third of the width on the middle line", nearPoint(s.P, P, 1e-9));
  check("Q starts two thirds across on the middle line", nearPoint(s.Q, Q, 1e-9));
  check("C starts at 1.5 radii and 72 degrees above the midpoint",
    near(s.C.x, M.x + 1.5 * r * Math.cos(1.2566370614359172), 1e-9) &&
    near(s.C.y, M.y - 1.5 * r * Math.sin(1.2566370614359172), 1e-9));
  check("names start on and hint and statement off, as the applet parameters say",
    JSON.stringify(s.options) === JSON.stringify({ names: true, hint: false, statement: false }));
  check("a fresh picture has no win or loss", C.result(s) === null);

  const slideP = C.movePoint(s, "P", { x: 95, y: 40 });
  check("P slides horizontally: its y is fixed like the applet's Fix(1)",
    slideP.P.x === 95 && slideP.P.y === s.P.y && slideP.Q === s.Q);
  const slideQ = C.movePoint(s, "Q", { x: 40, y: 95 });
  check("Q slides vertically: its x is fixed like the applet's Fix(2)",
    slideQ.Q.y === 95 && slideQ.Q.x === s.Q.x && slideQ.P === s.P);
  const slideC = C.movePoint(s, "C", { x: 120, y: 220 });
  check("C is free", nearPoint(slideC.C, { x: 120, y: 220 }, 0));
  check("an unknown handle is ignored", C.movePoint(s, "Z", { x: 1, y: 1 }) === s);
  check("dragging marks the picture explored but does not change the old state",
    slideP.explored && !s.explored && s.P.x === 400 / 3);
  check("the checkboxes change without disturbing any point",
    C.setOption(slideC, "statement", true).options.statement === true &&
    C.setOption(slideC, "hint", true).options.hint === true &&
    C.setOption(slideC, "names", false).options.names === false &&
    nearPoint(C.setOption(slideC, "names", false).C, slideC.C, 0));
  check("an unknown option is ignored", C.setOption(s, "extra", true) === s);
  const again = C.reset(C.setOption(slideP, "hint", true));
  check("Reset restores P and Q and keeps the board and checkbox settings",
    nearPoint(again.P, s.P, 0) && nearPoint(again.Q, s.Q, 0) &&
    again.options.hint === true && again.width === 400);
  check("handles are clamped to the board", C.movePoint(s, "C", { x: -50, y: 900 }).C.x === C.PAD &&
    C.movePoint(s, "C", { x: -50, y: 900 }).C.y === 300 - C.PAD);
  const scaled = C.start({ width: 480, height: 360 });
  check("a different board size scales the opening diagram",
    nearPoint(scaled.P, { x: 160, y: 180 }, 0) &&
    nearPoint(scaled.Q, { x: 320, y: 180 }, 0) && scaled.C.x > scaled.Q.x - 80);
}

/* ------------------------------- 2. the page's claims over a grid of cases */

{
  const random = rng(1557);
  const cases = [];
  for (const px of [40, 90, 140, 200, 245]) {
    for (const qy of [40, 95, 150, 210, 270]) {
      for (const cx of [40, 120, 200, 280, 360]) {
        for (const cy of [30, 100, 170, 240]) {
          cases.push(stateOf({ x: px, y: 150 }, { x: 800 / 3, y: qy }, { x: cx, y: cy }));
        }
      }
    }
  }
  for (let i = 0; i < 4000; i++) {
    cases.push(stateOf(
      { x: 25 + random() * 225, y: 150 },
      { x: 800 / 3, y: 25 + random() * 250 },
      { x: 20 + random() * 360, y: 15 + random() * 270 },
    ));
  }

  let drawn = 0, tangencies = true, orthogonal = true, onCircle = true;
  let crossings = true, secants = true, inversionOfEnds = true;
  let midpointClaim = true, uniqueCentre = true, invertedCircle = true;
  let oppositeSides = 0, oppositeClaim = true, worstMid = 0;
  for (const s of cases) {
    const g = C.compute(s);
    if (!usable(g)) continue;
    drawn++;
    const P = s.P, Q = s.Q, Cc = s.C;
    const pq2 = C.sqDist(P, Q);
    const tol = 1e-7 * scale(g.radius, D(P, g.Ap), D(P, g.Bp), D(P, Cc));

    onCircle = onCircle &&
      near(D(g.A, g.centre), g.radius, tol) && near(D(g.B, g.centre), g.radius, tol) &&
      near(D(g.A, Cc), D(g.B, Cc), tol);
    tangencies = tangencies &&
      near(dot(g.A, g.centre, Cc), 0, tol) && near(dot(g.B, g.centre, Cc), 0, tol);
    orthogonal = orthogonal &&
      near(C.sqDist(g.centre, Cc), g.radius * g.radius + C.sqDist(Cc, g.A),
        1e-6 * scale(C.sqDist(g.centre, Cc), g.radius * g.radius));
    // All three primed points lie on the tangent at Q: the radius to Q is
    // perpendicular to each Q->point vector.
    const dotTol = 1e-7 * g.radius * Math.max(1, D(Q, g.Ap), D(Q, g.Bp), D(Q, g.Cp));
    crossings = crossings &&
      near(dot(Q, g.centre, g.Ap), 0, dotTol) && near(dot(Q, g.centre, g.Bp), 0, dotTol) &&
      near(dot(Q, g.centre, g.Cp), 0, dotTol);
    secants = secants &&
      collinear(P, g.A, g.Ap, 1e-6) && collinear(P, g.B, g.Bp, 1e-6) &&
      collinear(P, Cc, g.Cp, 1e-6);
    // Inversion in P with radius PQ sends A -> A' and B -> B'.
    inversionOfEnds = inversionOfEnds &&
      near(D(P, g.A) * D(P, g.Ap), pq2, 1e-6 * pq2) &&
      near(D(P, g.B) * D(P, g.Bp), pq2, 1e-6 * pq2) &&
      collinear(P, g.A, g.Ap, 1e-6) && collinear(P, g.B, g.Bp, 1e-6);

    const left = D(g.Ap, g.Cp), right = D(g.Cp, g.Bp);
    const midTol = 1e-6 * scale(left, right, D(g.Ap, g.Bp));
    midpointClaim = midpointClaim && near(left, right, midTol);
    worstMid = Math.max(worstMid, Math.abs(left - right) / scale(left, right));
    // The only circle through A', B' whose centre lies on the tangent has its
    // centre on the perpendicular bisector too, hence at the midpoint.
    uniqueCentre = uniqueCentre &&
      nearPoint(g.Cp, C.midpoint(g.Ap, g.Bp), midTol) &&
      near(D(g.Cp, g.Ap), D(g.Cp, g.Bp), midTol);
    // The circle centred at C through A inverts into the circle centred at C'
    // through A' (and B'): this is the heart of Pfiefer's proof.
    const inv = { c: P, r: Math.sqrt(pq2) };
    const image = C.invertCircle(inv, { c: Cc, r: D(Cc, g.A) });
    invertedCircle = invertedCircle && !!image &&
      near(D(image.c, g.Cp), 0, 1e-5 * scale(g.radius, D(P, Cc), D(g.Cp, g.Ap))) &&
      near(image.r, D(g.Cp, g.Ap),
        1e-5 * scale(image.r, D(g.Cp, g.Ap), g.radius));

    // The problem asks for A and B on the same side of PQ. Test the others too.
    if (cross(P, Q, g.A) * cross(P, Q, g.B) < 0) {
      oppositeSides++;
      oppositeClaim = oppositeClaim && near(left, right, midTol);
    }
  }
  check("the grid and random sample contain thousands of drawn diagrams", drawn > 2500);
  check("A and B always lie on the circle", onCircle);
  check("CA and CB are tangents: radii OA and OB are perpendicular to them", tangencies);
  check("the circle centred at C through A is orthogonal to the given circle", orthogonal);
  check("A', B', C' all lie on the tangent at Q", crossings);
  check("P, A, A' and P, B, B' and P, C, C' are each collinear", secants);
  check("inversion in P with radius PQ sends A and B to A' and B'", inversionOfEnds);
  check("the page's midpoint claim A'C' = B'C' holds in every drawn diagram", midpointClaim);
  check("the midpoint is the unique centre on the tangent through both A' and B'", uniqueCentre);
  check("the orthogonal circle inverts into the circle centred at C' through A'", invertedCircle);
  check("the sample reaches cases with A and B on opposite sides of PQ", oppositeSides > 20);
  check("the midpoint claim also holds when A and B are on opposite sides", oppositeClaim);
  check("the worst relative midpoint error is below 1e-6", worstMid < 1e-6, `${worstMid}`);
}

/* ----------------- 3. a literal second transcription of the applet's code */

/* GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint). */
function aIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return C.point(NaN, NaN);
  return C.point((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* GeoSDoub.IntersectCirclesX / Y, with the larger coordinate first. */
function aCirclesX(a, b) {
  const m = -(a.y - b.y) / (a.x - b.x);
  const B = (a.x * a.x - b.x * b.x + a.y * a.y - b.y * b.y - a.r * a.r + b.r * b.r) / 2 / (a.x - b.x);
  const h = B - a.x, qa = m * m + 1, qb = m * h - a.y;
  const qc = h * h + a.y * a.y - a.r * a.r;
  let disc = qb * qb - qa * qc;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const y0 = (-qb + disc) / qa, y1 = (-qb - disc) / qa;
  return [C.point(m * y0 + B, y0), C.point(m * y1 + B, y1)];
}
function aCirclesY(a, b) {
  const m = -(a.x - b.x) / (a.y - b.y);
  const B = (a.y * a.y - b.y * b.y + a.x * a.x - b.x * b.x - a.r * a.r + b.r * b.r) / 2 / (a.y - b.y);
  const h = B - a.y, qa = m * m + 1, qb = m * h - a.x;
  const qc = h * h + a.x * a.x - a.r * a.r;
  let disc = qb * qb - qa * qc;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const x0 = (-qb + disc) / qa, x1 = (-qb - disc) / qa;
  return [C.point(x0, m * x0 + B), C.point(x1, m * x1 + B)];
}
function aCircleIntersect(a, b) {
  if (Math.abs(a.x - b.x) > 1) return aCirclesX(a, b);
  if (Math.abs(a.y - b.y) > 1) return aCirclesY(a, b);
  return [C.point(a.x, a.y), C.point(a.x, a.y)];
}

/* Inversion.Tangent(circle, point): two DoubLines (m_1 = centre, m_2 = foot). */
function aTangent(circle, p) {
  const power = C.sqDist(circle, p) - circle.r * circle.r;
  if (power < 0) return null;
  const pts = aCircleIntersect(circle, { x: p.x, y: p.y, r: Math.sqrt(power) });
  if (!pts) return null;
  return [{ m_1: C.point(circle.x, circle.y), m_2: pts[0] },
    { m_1: C.point(circle.x, circle.y), m_2: pts[1] }];
}

/* Tangents.GetExternalTangents(circle, point-circle), as in the bytecode. */
function aExternalTangents(c1, c2) {
  const r1 = c1.r, r2 = c2.r;
  const big = r1 > r2 ? c1 : c2, small = r1 > r2 ? c2 : c1;
  const aux = { x: big.x, y: big.y, r: r1 - r2 };
  const lines = aTangent(aux, small);
  if (!lines) return null;
  const scaled = (line, radius) => C.point(
    small.x + (line.m_2.x - big.x) * radius / (r1 - r2),
    small.y + (line.m_2.y - big.y) * radius / (r1 - r2),
  );
  return [{ m_1: C.point(big.x + (lines[0].m_2.x - big.x) * r1 / (r1 - r2),
      big.y + (lines[0].m_2.y - big.y) * r1 / (r1 - r2)), m_2: scaled(lines[0], r2) },
    { m_1: C.point(big.x + (lines[1].m_2.x - big.x) * r1 / (r1 - r2),
      big.y + (lines[1].m_2.y - big.y) * r1 / (r1 - r2)), m_2: scaled(lines[1], r2) }];
}

/* DoubPoint.Other(line, C): the end that is not the point-circle. */
function aOther(line, p) {
  return D(line.m_1, p) < 1 ? line.m_2 : line.m_1;
}

function aCompute(s) {
  const P = s.P, Q = s.Q, Cc = s.C;
  const centre = C.midpoint(P, Q), radius = D(P, Q) / 2;
  const L = C.point(Q.x + (P.y - Q.y), Q.y - (P.x - Q.x));
  const circle = { x: centre.x, y: centre.y, r: radius };
  const lines = aExternalTangents(circle, { x: Cc.x, y: Cc.y, r: 0 });
  let A, B, Ap, Bp, Cp;
  if (!lines) {
    A = Cc; B = Cc;
    Ap = aIntersect(P, Cc, Q, L); Bp = Ap; Cp = Ap;
  } else {
    A = aOther(lines[0], Cc); B = aOther(lines[1], Cc);
    Ap = aIntersect(P, A, Q, L);
    if (Number.isNaN(Ap.x) || Number.isNaN(Ap.y)) Ap = C.point(P.x, -10000);
    Bp = aIntersect(P, B, Q, L);
    Cp = aIntersect(P, Cc, Q, L);
    if (Number.isNaN(Cp.x) || Number.isNaN(Cp.y)) Cp = C.point(P.x, -10000);
  }
  return { centre, radius, L, A, B, Ap, Bp, Cp, ok: !!lines };
}

function agrees(mine, theirs, tol) {
  if (mine.ok !== theirs.ok) return false;
  if (!nearPoint(mine.centre, theirs.centre, tol) || !near(mine.radius, theirs.radius, tol) ||
      !nearPoint(mine.L, theirs.L, tol)) return false;
  for (const key of ["A", "B", "Ap", "Bp", "Cp"]) {
    const a = mine[key], b = theirs[key];
    if (!C.finite(a) || !C.finite(b)) {
      if (C.finite(a) !== C.finite(b)) return false;
      continue;
    }
    if (!nearPoint(a, b, tol)) return false;
  }
  return true;
}

{
  let agree = true, cases = 0, attempted = 0, catchCases = 0, orderCases = 0;
  for (const px of [40, 90, 140, 200, 245]) {
    for (const qy of [40, 95, 150, 210, 270]) {
      for (let cx = 20; cx <= 380; cx += 20) {
        for (const cy of [15, 55, 95, 135, 175, 215, 255]) {
          const s = stateOf({ x: px, y: 150 }, { x: 800 / 3, y: qy }, { x: cx, y: cy });
          const mine = C.compute(s), theirs = aCompute(s);
          attempted++;
          if (!mine.ok) catchCases++;
          if (!usable(mine)) continue;
          cases++;
          const tol = 1e-5 * scale(mine.radius, D(s.P, mine.Ap), D(s.P, mine.Bp), D(s.P, s.C));
          agree = agree && agrees(mine, theirs, tol);
          if (mine.ok && !nearPoint(mine.A, mine.B, 1e-9)) orderCases++;
        }
      }
    }
  }
  check("the literal transcription is compared over the whole grid", attempted === 3325 && cases > 2500);
  check("every grid diagram matches the applet's own computation point by point", agree);
  check("the grid exercises nondegenerate tangents and the catch block", orderCases > 1000 && catchCases > 100);

  const random = rng(9991);
  let randomAgree = true;
  for (let i = 0; i < 3000; i++) {
    const s = stateOf(
      { x: 20 + random() * 230, y: 150 },
      { x: 800 / 3, y: 20 + random() * 260 },
      { x: 5 + random() * 390, y: 5 + random() * 290 },
    );
    const mine = C.compute(s), theirs = aCompute(s);
    if (!usable(mine)) continue;
    const tol = 1e-5 * scale(mine.radius, D(s.P, mine.Ap), D(s.P, mine.Bp), D(s.P, s.C));
    randomAgree = randomAgree && agrees(mine, theirs, tol);
  }
  check("3000 random diagrams also match the literal transcription", randomAgree);
}

/* ----------------------------------- 4. the applet's quiet and edge cases */

{
  const s = C.start({});
  const inside = C.movePoint(s, "C", { x: 200, y: 150 });
  const g = C.compute(inside);
  check("C inside the circle takes the applet's catch block", !g.ok);
  check("the catch puts A, B and all three crossings at C",
    nearPoint(g.A, inside.C, 0) && nearPoint(g.B, inside.C, 0) &&
    nearPoint(g.Ap, g.Bp, 0) && nearPoint(g.Bp, g.Cp, 0));
  check("the catch agrees with the literal applet transcription", agrees(g, aCompute(inside), 1e-6));

  const parallel = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 10 }, { x: 100, y: 10 });
  check("GeoSDoub.Intersect returns NaN for parallel lines", Number.isNaN(parallel.x) && Number.isNaN(parallel.y));
  const sentinel = C.guardedIntersect({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 10 }, { x: 100, y: 10 }, { x: 33, y: 77 });
  check("the applet's guarded crossing falls back to (P.x, -10000)",
    sentinel.x === 33 && sentinel.y === -10000);

  const moved = C.movePoint(s, "C", { x: 60, y: 40 });
  const shown = C.compute(moved);
  const saved = C.position(moved, shown);
  check("the saved position is plain data in board units for the tutor",
    saved.width === 400 && saved.height === 300 && saved.P.x === s.P.x &&
    saved.Q.y === s.Q.y && saved.C.x === 60 && saved.radius === shown.radius &&
    saved.ok === shown.ok && typeof saved.explored === "boolean");
  check("saving does not change the state", moved.C.x === 60 && s.C.y < 60);
  check("a disabled crossing is saved as null rather than NaN",
    C.position(stateOf(s.P, s.Q, s.P)).Ap === null);
  check("a picture has no result even after it is explored", C.result(moved) === null);
  check("the status sentence reports both equal halves",
    /A'C' = .*, C'B' = .*: C' is the midpoint\./.test(C.describe(moved)));
  check("a vanished tangency has its own message",
    /tangents have gone/.test(C.describe(inside)));
  check("a parallel secant has its own message instead of a sentinel distance",
    /runs parallel to the tangent/.test(C.describe(stateOf(s.P, s.Q, { x: s.P.x, y: 200 }))));
}

done("ttts");
