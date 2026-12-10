#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-quadris/two-quadris-core.js.
 *
 *   node porting/check-two-quadris.mjs
 *
 * The picture: A, B, C, D on a circle, tangents at them meeting in the
 * circumscribed quadrilateral A'B'C'D'. Checked, over every set of angles on
 * a 15-degree grid (A fixed by rotation) plus seeded random angles:
 *
 *   - M = AB x CD lies on B'D' and K = AD x BC lies on A'C' (Theorem 1);
 *   - the diagonals of ABCD and of A'B'C'D' cross at one point;
 *   - M, K and the two outer opposite-side intersections are collinear;
 *   - the two tangent lengths from each outer corner are equal, and the
 *     signed Menelaus products (1) and (3) and their reductions (2) and (4)
 *     and the equality (5) all hold;
 *   - if AB is parallel to B'D' then so is CD (the symmetric family below);
 *   - the converse (Theorem 2) for a general outer quadrilateral with the
 *     matching correspondence A on D'A', B on A'B', C on B'C', D on C'D':
 *     the first meeting lies on B'D' exactly when the second lies on A'C'.
 *     Shifting every inner vertex one side along breaks this, which is
 *     asserted with a concrete counterexample found by solving for D.
 *
 * Parallel and coincident cases are counted, not silently dropped: they are
 * the cases where a corner or a meeting point is at infinity (null).
 * Finally the whole construction is transcribed a second time with implicit
 * line equations and determinants (a different algebra from the core's
 * parametric intersections) and compared over the same grid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-quadris/two-quadris-core.js", "TwoQuadrisCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

function unitState(angles) {
  return {
    O: P(0, 0), radius: 1, radiusAngle: 0,
    angles: { A: angles[0], B: angles[1], C: angles[2], D: angles[3] },
    options: { names: true, extendLines: true, diagonals: true },
    explored: false,
  };
}
const onUnit = (a) => P(Math.cos(a), Math.sin(a));

/* Signed ratio PX/XQ for a point X on the line PQ (directed segments). */
function signedRatio(Pt, X, Q) {
  const vx = Q.x - Pt.x, vy = Q.y - Pt.y;
  const t = ((X.x - Pt.x) * vx + (X.y - Pt.y) * vy) / (vx * vx + vy * vy);
  return t / (1 - t);
}
function cross2(u, v) { return u.x * v.y - u.y * v.x; }
function dirCross(a, b, c, d) { return cross2({ x: b.x - a.x, y: b.y - a.y }, { x: d.x - c.x, y: d.y - c.y }); }

/* ------------------------------------------- second transcription */

/* Implicit lines a*x + b*y = c, intersected by determinants. */
function lineThrough(p, q) {
  return { a: p.y - q.y, b: q.x - p.x, c: p.y * q.x - p.x * q.y };
}
function tangentLine(p) { return { a: p.x, b: p.y, c: 1 }; } // unit circle at origin
function meetLines(l, m) {
  const det = l.a * m.b - m.a * l.b;
  if (Math.abs(det) < 1e-12) return null;
  return P((l.c * m.b - m.c * l.b) / det, (l.a * m.c - m.a * l.c) / det);
}
function secondGeometry(angles) {
  const [A, B, Cc, D] = angles.map(onUnit);
  const tA = tangentLine(A), tB = tangentLine(B), tC = tangentLine(Cc), tD = tangentLine(D);
  const Ap = meetLines(tA, tB), Bp = meetLines(tB, tC);
  const Cp = meetLines(tC, tD), Dp = meetLines(tD, tA);
  const line = lineThrough;
  return {
    A, B, C: Cc, D, Ap, Bp, Cp, Dp,
    M: meetLines(line(A, B), line(Cc, D)),
    K: meetLines(line(A, D), line(B, Cc)),
    P: meetLines(line(A, Cc), line(B, D)),
    U: Ap && Bp && Cp && Dp ? meetLines(line(Ap, Bp), line(Cp, Dp)) : null,
    V: Ap && Bp && Cp && Dp ? meetLines(line(Bp, Cp), line(Dp, Ap)) : null,
  };
}
function closePoint(p, q) {
  if (!p || !q) return p === q || (!p && !q);
  const tol = 1e-7 * (1 + dist(P(0, 0), p) + dist(P(0, 0), q));
  return dist(p, q) <= tol;
}
/* Homogeneous residual: 0 when point m (homogeneous) lies on line l. */
function homLine(p, q) { // [x, y, w]
  return [p.y - q.y, q.x - p.x, p.x * q.y - p.y * q.x];
}
function homMeet(l, m) {
  return [
    l[1] * m[2] - l[2] * m[1],
    l[2] * m[0] - l[0] * m[2],
    l[0] * m[1] - l[1] * m[0],
  ];
}
function homResid(pointH, line) {
  const dotP = pointH[0] * line[0] + pointH[1] * line[1] + pointH[2] * line[2];
  const nP = Math.hypot(pointH[0], pointH[1]) + Math.abs(pointH[2]);
  const nL = Math.hypot(line[0], line[1]);
  return nP && nL ? Math.abs(dotP) / (nP * nL) : Infinity;
}
const lerp = (p, q, t) => P(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y));

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start();
  equal("start angles are the applet's (0, 99, 240, 300 degrees)",
    [s.angles.A, s.angles.B, s.angles.C, s.angles.D],
    [0, 1.727875959474386, 4.1887902047863905, 5.235987755982989]);
  equal("start options all on (names, extend lines, diagonals)",
    s.options, { names: true, extendLines: true, diagonals: true });
  const g = C.geometry(s);
  check("start: outer quadrilateral is valid", g.valid === true);
  check("start: M on B'D', K on A'C', diagonals concurrent",
    g.claims.mToBpDp < 1e-7 && g.claims.kToApCp < 1e-7 && g.claims.diagonalGap < 1e-7,
    JSON.stringify(g.claims));
  check("start: not explored, result null", !s.explored && C.result(s) === null);
}

/* ------------------------------------------------------- 2. dragging rules */

{
  const s = C.start();
  // Dragging A anywhere puts it back on the circle, at that direction.
  const moved = C.move(s, "A", P(s.O.x + 30, s.O.y - 40));
  const g = C.geometry(moved);
  check("drag A projects onto the circle", close(dist(g.A, s.O), s.radius, 1e-9));
  check("drag A does not mutate the old state", dist(C.geometry(s).A, P(s.O.x + s.radius, s.O.y)) < 1e-9);
  check("drag A marks explored / done", moved.explored && C.result(moved) === "done");

  // Dragging O translates the whole picture; angles and radius stay.
  const movedO = C.move(s, "O", P(100, 90));
  const gO = C.geometry(movedO);
  equal("drag O keeps angles and radius", [movedO.angles, movedO.radius], [s.angles, s.radius]);
  check("drag O moves every point with it",
    closePoint(gO.A, P(100 + s.radius, 90)) && closePoint(gO.R, P(100 - s.radius, 90)));

  // Dragging R sets the radius, clamped both ways.
  const big = C.move(s, "R", P(s.O.x + 10000, s.O.y));
  const tiny = C.move(s, "R", P(s.O.x + 1, s.O.y));
  check("drag R clamps radius to [18, 170]",
    big.radius === 170 && tiny.radius === 18, `${big.radius} ${tiny.radius}`);
  const mid = C.move(s, "R", P(s.O.x, s.O.y + 40));
  check("drag R below O gives radius 40 and A still on circle",
    close(mid.radius, 40, 1e-9) && close(dist(C.geometry(mid).A, mid.O), 40, 1e-9));

  // Invalid moves are refused.
  const bad = C.move(s, "A", P(NaN, 0));
  check("non-finite drag is refused", bad.explored === false && bad.angles.A === 0);
  const badName = C.move(s, "Z", P(1, 2));
  check("unknown handle is refused", badName.explored === false);

  // Options toggle without disturbing the geometry.
  const opt = C.setOption(s, "diagonals", false);
  check("setOption flips one flag, keeps points",
    opt.options.diagonals === false && opt.options.names === true
    && closePoint(C.geometry(opt).Bp, C.geometry(s).Bp));
  check("unknown option is refused", C.setOption(s, "bogus", true) === s);

  // Reset restores the start, keeping options and the explored flag.
  const rst = C.reset(opt);
  check("reset restores start angles, keeps options and explored",
    rst.angles.B === s.angles.B && rst.options.diagonals === false && rst.explored === true);
}

/* --------------------------------- 3. the grid: claims + second transcription */

{
  const step = Math.PI / 12; // 15 degrees, 24 positions
  let tested = 0, validCount = 0, skippedParallel = 0;
  let thm1 = true, diagonals = true, four = true, tangentsEq = true;
  let menelaus = true, eq5 = true, second = true, independentPts = true;

  function visit(angles) {
    const core = C.geometry(unitState(angles));
    const alt = secondGeometry(angles);
    tested++;
    // The second transcription agrees on every point it and the core define.
    // Degenerate cases (two of A, B, C, D coincident, so two outer corners
    // coincide and a sideline is undefined) are excluded from this
    // comparison only; the claims below still run on them where defined.
    const angDiff = (u, v) => {
      let d = Math.abs(u - v) % (2 * Math.PI);
      return Math.min(d, 2 * Math.PI - d);
    };
    const coincident = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
      .some(([i, j]) => angDiff(angles[i], angles[j]) < 1e-12);
    // U and V are only defined by the core when the outer quadrilateral
    // is valid (its guard against corners at infinity); compare them
    // only then, since the lines through a corner 10^5 units away can
    // still meet at a perfectly ordinary point in the other algebra.
    const secondKeys = coincident || !core.valid
      ? ["Ap", "Bp", "Cp", "Dp", "M", "K", "P"]
      : ["Ap", "Bp", "Cp", "Dp", "M", "K", "P", "U", "V"];
    for (const key of secondKeys) {
      if (!closePoint(core[key], alt[key])) { second = false; }
      if ((core[key] === null) !== (alt[key] === null)) {
        // A near-parallel case may be null in one algebra and huge in the
        // other; only flag it when both are comfortably finite-size.
        if (core[key] && alt[key]) second = false;
        else if (core[key] && Math.hypot(core[key].x, core[key].y) < 100) second = false;
        else if (alt[key] && Math.hypot(alt[key].x, alt[key].y) < 100) second = false;
      }
    }
    if (!core.valid) { skippedParallel++; return; }
    validCount++;
    const { A, B, Cc, D, Ap, Bp, Cp, Dp, M, K } = {
      A: core.A, B: core.B, Cc: core.C, D: core.D,
      Ap: core.Ap, Bp: core.Bp, Cp: core.Cp, Dp: core.Dp, M: core.M, K: core.K,
    };
    const scale = 1 + dist(P(0, 0), core.M || A) + dist(P(0, 0), Bp) + dist(P(0, 0), Dp)
      + dist(P(0, 0), Ap) + dist(P(0, 0), Cp);
    const tol = 1e-7 * scale;
    // Theorem 1 (when the meeting points are finite).
    if (M && dist(M, Bp) > 1e-9 && C.distanceToLine(M, Bp, Dp) > tol) thm1 = false;
    if (K && dist(K, Ap) > 1e-9 && C.distanceToLine(K, Ap, Cp) > tol) thm1 = false;
    // Diagonals concurrent.
    if (core.P && core.outerP && dist(core.P, core.outerP) > tol) diagonals = false;
    // Four opposite-side intersections collinear.
    if (M && K && core.U && core.V && dist(M, K) > 1e-7
      && (C.distanceToLine(core.U, M, K) > tol || C.distanceToLine(core.V, M, K) > tol)) four = false;
    // Tangent lengths from each outer corner are equal.
    if (!(close(dist(Ap, A), dist(Ap, B), tol) && close(dist(Bp, B), dist(Bp, Cc), tol)
      && close(dist(Cp, Cc), dist(Cp, D), tol) && close(dist(Dp, D), dist(Dp, A), tol))) tangentsEq = false;
    // Menelaus (1) and (3), signed, hold for every labelling. The
    // reductions (2) and (4) as written (with unsigned lengths and a
    // minus sign) assume A, B, C, D go round the circle in order with
    // every gap under half a turn, so each touchpoint lies between its
    // two outer corners; they are checked in exactly those cases.
    if (M && !coincident && dist(Ap, Bp) > 1e-9 && dist(Bp, Dp) > 1e-9
      && dist(Dp, Ap) > 1e-9 && dist(M, Bp) > 1e-9 && dist(M, Dp) > 1e-9) {
      const lhs1 = signedRatio(Bp, M, Dp) * signedRatio(Dp, A, Ap) * signedRatio(Ap, B, Bp);
      if (!close(lhs1, -1, 1e-6 * (1 + Math.abs(lhs1)))) menelaus = false;
      const lhs3 = signedRatio(Bp, M, Dp) * signedRatio(Dp, D, Cp) * signedRatio(Cp, Cc, Bp);
      if (!close(lhs3, -1, 1e-6 * (1 + Math.abs(lhs3)))) menelaus = false;
      const a = angles;
      const gaps = [a[1] - a[0], a[2] - a[1], a[3] - a[2], a[0] + 2 * Math.PI - a[3]];
      const inOrder = a[0] === 0 && a[1] > 0 && a[2] > a[1] && a[3] > a[2]
        && gaps.every((g2) => g2 > 0 && g2 < Math.PI);
      if (inOrder) {
        const red2 = -dist(B, Bp) / dist(Dp, A);
        if (!close(signedRatio(Bp, M, Dp), red2, 1e-6 * scale)) menelaus = false;
        const red4 = -dist(Cc, Bp) / dist(Dp, D);
        if (!close(signedRatio(Bp, M, Dp), red4, 1e-6 * scale)) menelaus = false;
      }
    }
    // Equality (5) for the tangent configuration.
    const lhs5 = dist(A, Ap) * dist(B, Bp) / (dist(Ap, B) * dist(Dp, A));
    const rhs5 = dist(Cc, Bp) * dist(D, Cp) / (dist(Cp, Cc) * dist(Dp, D));
    if (!close(lhs5, rhs5, 1e-7 * (1 + Math.abs(lhs5)))) eq5 = false;
    if (!independentPts) thm1 = false;
  }

  for (let ib = 0; ib < 24; ib++) {
    for (let ic = 0; ic < 24; ic++) {
      for (let id = 0; id < 24; id++) {
        visit([0, ib * step, ic * step, id * step]);
      }
    }
  }
  // Seeded random angles too, labels shuffled by the draw itself.
  const rand = rng(20261210);
  for (let i = 0; i < 2000; i++) {
    visit([rand() * 2 * Math.PI, rand() * 2 * Math.PI, rand() * 2 * Math.PI, rand() * 2 * Math.PI]);
  }

  check(`grid exhaustive: ${tested} angle sets tried (A fixed, 15-degree grid + random)`,
    tested === 24 * 24 * 24 + 2000);
  check(`Theorem 1 on every valid grid case (${validCount} valid, ${skippedParallel} at infinity/coincident)`,
    thm1 && validCount > 10000, `valid=${validCount} skipped=${skippedParallel}`);
  check("grid includes parallel/coincident cases that were skipped", skippedParallel > 0);
  check("the two pairs of diagonals meet at one point on the whole grid", diagonals);
  check("M, K and the outer opposite intersections are collinear on the whole grid", four);
  check("tangent lengths from each corner are equal on the whole grid", tangentsEq);
  check("Menelaus (1), (3) and reductions (2), (4) hold on the whole grid", menelaus);
  check("equality (5) holds for the tangent configuration on the whole grid", eq5);
  check("second transcription (implicit lines/determinants) agrees on the whole grid", second);
}

/* --------------------------------------- 4. parallels, antipodes, coincidences */

{
  const D2R = Math.PI / 180;
  // Symmetric family: A, B symmetric about the x-axis and C, D symmetric too,
  // so B'D' is vertical, AB is vertical, and the claim says CD is too.
  const g = C.geometry(unitState([-40 * D2R, 40 * D2R, 150 * D2R, -150 * D2R]));
  check("symmetric family: configuration is valid", g.valid);
  check("symmetric family: AB parallel B'D' (the premise)",
    Math.abs(dirCross(g.A, g.B, g.Bp, g.Dp)) < 1e-9);
  check("symmetric family: then CD is parallel B'D' too",
    Math.abs(dirCross(g.C, g.D, g.Bp, g.Dp)) < 1e-9,
    `cross=${dirCross(g.C, g.D, g.Bp, g.Dp)}`);

  // Neighbours opposite each other: tangents parallel, corner at infinity.
  const anti = C.geometry(unitState([0, Math.PI, 2.2, 4.0]));
  check("antipodal neighbours: A' is null and the picture is invalid",
    anti.Ap === null && anti.valid === false);
  check("antipodal neighbours: describe says so",
    /parallel|too far away/.test(C.describe(unitState([0, Math.PI, 2.2, 4.0]))));

  // Coincident points: tangents coincide, corner undefined.
  const coinc = C.geometry(unitState([0.7, 0.7, 2.2, 4.0]));
  check("coincident neighbours: A' is null and invalid",
    coinc.Ap === null && coinc.valid === false);

  // A square: both pairs of opposite inner sides are parallel.
  const sq = C.geometry(unitState([0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]));
  check("square: M and K at infinity, outer square valid",
    sq.M === null && sq.K === null && sq.valid === true);
  check("square: describe reports the parallel case",
    /parallel/.test(C.describe(unitState([0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]))));
}

/* --------------------------------------------- 5. Theorem 2, the converse */

{
  const outers = [
    [P(0, 0), P(10, 0), P(11, 7), P(2, 9)],       // A'B'C'D'
    [P(1, 0), P(0, 1), P(-1, 0), P(0, -1)],       // a square
    [P(0, 0), P(12, 1), P(9, 8), P(3, 10)],
  ];
  // Matching correspondence: A on D'A', B on A'B', C on B'C', D on C'D'.
  function predicates(W, X, Y, Z, A, B, Cc, D) {
    const Mh = homMeet(homLine(A, B), homLine(Cc, D));
    const Kh = homMeet(homLine(A, D), homLine(B, Cc));
    return {
      first: homResid(Mh, homLine(X, Z)),
      second: homResid(Kh, homLine(W, Y)),
    };
  }
  const classify = (r) => (r < 1e-9 ? true : (r > 1e-7 ? false : null));

  let combos = 0, compared = 0, mismatches = 0, bothTrue = 0;
  const fracs = [-0.5, 0.25, 0.5, 0.75, 1.5];
  for (const [W, X, Y, Z] of outers) {
    for (const fa of fracs) for (const fb of fracs) for (const fc of fracs) for (const fd of fracs) {
      const A = lerp(Z, W, fa), B = lerp(W, X, fb), Cc = lerp(X, Y, fc), D = lerp(Y, Z, fd);
      const { first, second } = predicates(W, X, Y, Z, A, B, Cc, D);
      const c1 = classify(first), c2 = classify(second);
      combos++;
      if (c1 === null || c2 === null) continue;
      compared++;
      if (c1 !== c2) mismatches++;
      if (c1 && c2) bothTrue++;
    }
  }
  check(`Theorem 2 (matching correspondence): first-on-diagram iff second-on-diagonal (${compared} classified of ${combos})`,
    mismatches === 0 && compared > 1000, `mismatches=${mismatches} bothTrue=${bothTrue}`);

  // Solved cases: choose A, B, C, then D on its side so the first holds.
  let solved = 0, solvedBad = 0;
  for (const [W, X, Y, Z] of outers) {
    for (const fa of [0.2, 0.5, 0.8]) for (const fb of [0.2, 0.5, 0.8]) for (const fc of [0.2, 0.5, 0.8]) {
      const A = lerp(Z, W, fa), B = lerp(W, X, fb), Cc = lerp(X, Y, fc);
      const Mh = homMeet(homLine(A, B), homLine(X, Z));
      // M as a finite point, then D = CM x (YZ side line).
      const M = Math.abs(Mh[2]) < 1e-12 ? null : P(Mh[0] / Mh[2], Mh[1] / Mh[2]);
      if (!M) continue;
      const D = C.intersect(Cc, M, Y, Z);
      if (!D) continue;
      const { first, second } = predicates(W, X, Y, Z, A, B, Cc, D);
      solved++;
      if (!(first < 1e-8 && second < 1e-8)) solvedBad++;
    }
  }
  check(`Theorem 2 solved cases: forcing the first meeting onto B'D' puts the second on A'C' (${solved} cases)`,
    solved > 50 && solvedBad === 0, `bad=${solvedBad}`);

  // Equation (5) for interior points of a general outer quadrilateral:
  // it holds exactly in the solved (first-true) cases above, checked here
  // on the tangent configuration side as well as by the grid in section 3.
  {
    const [W, X, Y, Z] = outers[0];
    const A = lerp(Z, W, 0.4), B = lerp(W, X, 0.3), Cc = lerp(X, Y, 0.6);
    const Mh = homMeet(homLine(A, B), homLine(X, Z));
    const M = P(Mh[0] / Mh[2], Mh[1] / Mh[2]);
    const D = C.intersect(Cc, M, Y, Z);
    const lhs = dist(A, W) * dist(B, X) / (dist(W, B) * dist(Z, A));
    const rhs = dist(Cc, X) * dist(D, Y) / (dist(Y, Cc) * dist(Z, D));
    check("equation (5) holds in a solved Theorem-2 case", close(lhs, rhs, 1e-8 * (1 + Math.abs(lhs))),
      `lhs=${lhs} rhs=${rhs}`);
  }

  // Shifting every inner vertex one side along breaks the stated iff:
  // solve for D (now on ZW) so the first meeting is on B'D', and the second
  // is (in general) not on A'C'. Search the same small grid for a witness.
  let witness = null;
  {
    const [W, X, Y, Z] = outers[0];
    outer:
    for (const fa of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      for (const fb of [0.2, 0.35, 0.5, 0.65, 0.8]) {
        for (const fc of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          const A = lerp(W, X, fa), B = lerp(X, Y, fb), Cc = lerp(Y, Z, fc); // shifted
          const Mh = homMeet(homLine(A, B), homLine(X, Z));
          if (Math.abs(Mh[2]) < 1e-12) continue;
          const M = P(Mh[0] / Mh[2], Mh[1] / Mh[2]);
          const D = C.intersect(Cc, M, Z, W); // D on the remaining side
          if (!D) continue;
          const { first, second } = predicates(W, X, Y, Z, A, B, Cc, D);
          if (first < 1e-8 && second > 1e-4) { witness = { fa, fb, fc, first, second }; break outer; }
        }
      }
    }
  }
  check("shifted correspondence: a solved case where the second meeting misses A'C'",
    witness !== null, witness ? JSON.stringify(witness) : "no witness found");
}

done("two-quadris");
