#!/usr/bin/env node
"use strict";

/*
 * Logic test for dynamic-of-orthodiagonal-quadrilateral/dynamic-of-orthodiagonal-quadrilateral-core.js.
 *
 *   node porting/check-dynamic-of-orthodiagonal-quadrilateral.mjs
 *
 * 1. A second transcription of the applet's own method (init, SetM and
 *    Distances, the two circle intersections with their X/Y branches and
 *    their same-centre return, FindOrientation, the line intersection with
 *    its |det| < 1 rule, and Compute's hinged rebuild) is compared with the
 *    core over a grid of drags of every corner and over random circle and
 *    line pairs. The one deliberate difference is the same-centre return:
 *    there the core keeps the neighbours still (see the core's header), so
 *    those cases are counted separately instead of compared.
 * 2. Every claim on the page is tested: a quadrilateral with both diagonals
 *    present is orthodiagonal exactly when a^2 + c^2 = b^2 + d^2, checked on
 *    all 65,536 quadrilaterals with corners on a 4x4 lattice, degenerate
 *    ones included; the law-of-cosines proof is checked on every convex one;
 *    the hinged drags preserve the sides and the right angle wherever the
 *    hinge can reach, and fail honestly (neighbours stay) where it cannot;
 *    sliding along the diagonals in lengths mode keeps the diagonal lines
 *    and P fixed while the sides change; a kite satisfies both equalities.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("dynamic-of-orthodiagonal-quadrilateral/dynamic-of-orthodiagonal-quadrilateral-core.js", "DynamicOfOrthodiagonalQuadrilateralCore");
const pt = (x, y) => ({ x, y });
const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const samePt = (p, q, tol = 1e-7) => close(p.x, q.x, tol) && close(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ---------- a second, independent transcription of the applet's method --- */

/* GeoSDoub.FindOrientation, in its own term order. */
function javaOrientation(p, q, r) {
  const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
  return v > 0 ? 1 : -1;
}

/* GeoSDoub.Intersect(a, b, c, d): |det| < 1 gives the NaN point. */
function javaLineIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* GeoSDoub.IntersectCirclesX, from its bytecode: the radical line is read
 * as x = m*y + b, so each root is a y first. Null when it returns null. */
function javaCirclesX(c0, c1) {
  const m = -(c0.y - c1.y) / (c0.x - c1.x);
  const b = (((c0.x * c0.x - c1.x * c1.x) + (c0.y * c0.y - c1.y * c1.y) -
    c0.r * c0.r + c1.r * c1.r) / 2) / (c0.x - c1.x);
  const t = b - c0.x;
  const s = m * m + 1;
  const u = m * t - c0.y;
  const v = t * t + c0.y * c0.y - c0.r * c0.r;
  const disc = u * u - s * v;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const y1 = (-u + sq) / s;
  const y2 = (-u - sq) / s;
  return [pt(m * y1 + b, y1), pt(m * y2 + b, y2)];
}

/* GeoSDoub.IntersectCirclesY: the same with x and y exchanged. */
function javaCirclesY(c0, c1) {
  const m = -(c0.x - c1.x) / (c0.y - c1.y);
  const b = (((c0.x * c0.x - c1.x * c1.x) + (c0.y * c0.y - c1.y * c1.y) -
    c0.r * c0.r + c1.r * c1.r) / 2) / (c0.y - c1.y);
  const t = b - c0.y;
  const s = m * m + 1;
  const u = m * t - c0.x;
  const v = t * t + c0.x * c0.x - c0.r * c0.r;
  const disc = u * u - s * v;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const x1 = (-u + sq) / s;
  const x2 = (-u - sq) / s;
  return [pt(x1, m * x1 + b), pt(x2, m * x2 + b)];
}

/* GeoSDoub.Intersect(DoubCircle, DoubCircle), branch for branch. The
 * same-centre sliver (|dx| <= 1 and |dy| <= 1) returns its centre twice. */
let javaDegenerate = 0;
function javaCircleIntersect(c0, c1) {
  if (Math.abs(c0.x - c1.x) > 1) return javaCirclesX(c0, c1);
  if (Math.abs(c0.y - c1.y) > 1) return javaCirclesY(c0, c1);
  javaDegenerate++;
  return [pt(c0.x, c0.y), pt(c0.x, c0.y)];
}

/* SetM orders from mousePressed, and Distances in that order. */
const JAVA_ORDER = {
  A: ["A", "B", "D", "C"], B: ["B", "A", "C", "D"],
  C: ["C", "B", "D", "A"], D: ["D", "A", "C", "B"],
};
function javaDistances(state, order) {
  const d = (p, q) => dist(state[p], state[q]);
  return [d(order[0], order[1]), d(order[0], order[2]), d(order[3], order[1]), d(order[3], order[2])];
}

/* Compute's hinged rebuild for one drag step, distances frozen at the grab:
 * the first neighbour is rebuilt first, and a null first intersection
 * (caught outside) leaves both neighbours where they were. */
function javaHingeStep(state, name, q, frozen) {
  const order = JAVA_ORDER[name];
  const out = { A: pt(state.A.x, state.A.y), B: pt(state.B.x, state.B.y), C: pt(state.C.x, state.C.y), D: pt(state.D.x, state.D.y) };
  out[name] = pt(q.x, q.y);
  const circ = (n, r) => ({ x: out[n].x, y: out[n].y, r: r });
  const first = javaCircleIntersect(circ(order[0], frozen[0]), circ(order[3], frozen[2]));
  if (!first) return out;
  out[order[1]] = javaOrientation(out[order[0]], out[order[3]], first[0]) ===
    javaOrientation(out[order[0]], out[order[3]], state[order[1]]) ? first[0] : first[1];
  const second = javaCircleIntersect(circ(order[0], frozen[1]), circ(order[3], frozen[3]));
  if (!second) return out;
  out[order[2]] = javaOrientation(out[order[0]], out[order[3]], second[0]) ===
    javaOrientation(out[order[0]], out[order[3]], state[order[2]]) ? second[0] : second[1];
  return out;
}

/* RestrictToLine by intersecting the diagonal line with the perpendicular
 * through the dragged-to point: a different route to the same foot. */
function javaFoot(p, a, b) {
  const perp = pt(p.x - (b.y - a.y), p.y + (b.x - a.x));
  return javaLineIntersect(a, b, p, perp);
}

/* ------------------------------------------------------------ 1. controls */

{
  const s0 = C.start();
  equal("the start is the cross at (120,225) (300,393) (400,225) (300,112)",
    [s0.A, s0.B, s0.C, s0.D], [pt(120, 225), pt(300, 393), pt(400, 225), pt(300, 112)]);
  check("the start is orthodiagonal at P=(300,225)",
    samePt(C.config(s0).P, pt(300, 225)) && C.config(s0).orthodiagonal && C.config(s0).convex);
  check("the start is in change-location mode with nothing shown",
    s0.changeLengths === false && C.FLAGS.every((f) => s0[f] === false));
  check("the frozen hinge distances at the start are the four sides",
    C.sidesOf(s0).every((s, i) => close(s, [s0.dist[0], s0.dist[2], s0.dist[3], s0.dist[1]][i])));
  check("a picture that cannot be won or lost never ends", C.result(s0) === null);
  check("withFlag touches only its own checkbox",
    C.withFlag(s0, "showNames", true).showNames === true &&
    C.withFlag(s0, "showNames", true).showPremise === false &&
    C.withFlag(s0, "bogus", true) === s0);
  const moved = C.withPoint(s0, "A", pt(150, 120));
  check("withPoint does not mutate the given position", s0.A.x === 120 && s0.B.y === 393);
  const frozen = C.grab(s0, "B");
  check("grabbing B freezes the hinge on B with D opposite",
    frozen.anchor === "B" && JSON.stringify(frozen.order) === JSON.stringify(JAVA_ORDER.B) &&
    C.withPoint(frozen, "B", pt(200, 300)).D.x === s0.D.x);
}

/* ------------------------------------------ 2. helpers against the helpers */

{
  const rand = rng(7728);
  let orientOk = true;
  let lineErr = 0;
  let lineNanOk = true;
  let circleOk = true;
  let circleNullOk = true;
  for (let i = 0; i < 3000; i++) {
    const a = pt(rand() * 600, rand() * 450), b = pt(rand() * 600, rand() * 450);
    const c = pt(rand() * 600, rand() * 450), d = pt(rand() * 600, rand() * 450);
    if (C.orientation(a, b, c) !== javaOrientation(a, b, c)) orientOk = false;
    const mine = C.lineIntersect(a, b, c, d);
    const theirs = javaLineIntersect(a, b, c, d);
    if (Number.isNaN(theirs.x)) { if (!Number.isNaN(mine.x)) lineNanOk = false; }
    else lineErr = Math.max(lineErr, Math.abs(mine.x - theirs.x), Math.abs(mine.y - theirs.y));
    const r1 = 20 + rand() * 300, r2 = 20 + rand() * 300;
    const e = pt(rand() * 600, rand() * 450);
    const java = javaCircleIntersect({ x: a.x, y: a.y, r: r1 }, { x: e.x, y: e.y, r: r2 });
    const mineC = C.circleIntersections(a, r1, e, r2);
    if (!java) { if (mineC.length !== 0) circleNullOk = false; continue; }
    if (mineC.length !== 2) { circleOk = false; continue; }
    const direct = samePt(mineC[0], java[0], 1e-6) && samePt(mineC[1], java[1], 1e-6);
    const swapped = samePt(mineC[0], java[1], 1e-6) && samePt(mineC[1], java[0], 1e-6);
    if (!direct && !swapped) circleOk = false;
  }
  check("FindOrientation matches on 3000 random triples", orientOk);
  check("line intersection matches, NaN for near-parallel included", lineErr < 1e-7 && lineNanOk, `error ${lineErr}`);
  check("circle intersections match the X/Y branches on 3000 random pairs", circleOk && circleNullOk);
}

/* ------------------------------------- 3. hinged drags against the method */

{
  const s0 = C.start();
  javaDegenerate = 0;
  let compared = 0;
  let skipped = 0;
  let hingeOk = true;
  let preserved = 0;
  let unreachable = 0;
  const startSides = C.sidesOf(s0);
  for (const name of ["A", "B", "C", "D"]) {
    const frozen = javaDistances(s0, JAVA_ORDER[name]);
    for (let gx = 0; gx <= 600; gx += 50) {
      for (let gy = 0; gy <= 450; gy += 50) {
        const before = javaDegenerate;
        const theirs = javaHingeStep(s0, name, pt(gx, gy), frozen);
        const mine = C.withPoint(s0, name, pt(gx, gy));
        if (javaDegenerate > before) { skipped++; continue; }
        compared++;
        for (const n of ["A", "B", "C", "D"]) {
          if (!samePt(mine[n], theirs[n], 1e-6)) hingeOk = false;
        }
        const keepSides = C.sidesOf(mine).every((s, i) => close(s, startSides[i], 1e-7));
        if (keepSides) {
          preserved++;
          const g = C.config(mine);
          if (!g.orthodiagonal || Math.abs(g.sideSquareDefect) > 1e-6) hingeOk = false;
        } else unreachable++;
      }
    }
  }
  check(`hinged drags of every corner match the method on ${compared} grid targets`, hingeOk);
  check("the hinge preserves the sides and the right angle wherever it reaches",
    preserved > 200, `${preserved} reached, ${unreachable} out of reach`);
  check("some grid targets are out of the hinge's reach and the neighbours stay",
    unreachable > 50, `${unreachable} out of reach`);

  // A continued drag keeps the distances frozen at its grab, even out past
  // the reach and back: the far step changes nothing but the grabbed corner,
  // and coming back restores the exact starting sides.
  let seqCore = s0;
  let seqJava = { A: s0.A, B: s0.B, C: s0.C, D: s0.D };
  const frozenA = javaDistances(s0, JAVA_ORDER.A);
  const path = [pt(180, 180), pt(60, 60), pt(0, 0), pt(140, 260), pt(200, 200)];
  let farNeighboursStay = false;
  for (const q of path) {
    const nextJava = javaHingeStep(seqJava, "A", q, frozenA);
    if (q.x === 0 && q.y === 0) {
      farNeighboursStay = samePt(nextJava.B, seqJava.B) && samePt(nextJava.D, seqJava.D);
    }
    seqJava = nextJava;
    seqCore = C.withPoint(seqCore, "A", q);
  }
  check("a continued drag matches step for step, neighbours staying put out of reach",
    farNeighboursStay && ["A", "B", "C", "D"].every((n) => samePt(seqCore[n], seqJava[n], 1e-6)));
  check("coming back into reach restores the starting side lengths exactly",
    C.sidesOf(seqCore).every((s, i) => close(s, startSides[i], 1e-7)) && C.config(seqCore).orthodiagonal);

  // The neighbours that coincide with the grabbed corner are not rebuilt:
  // dragging A onto C leaves B and D where they were.
  const onto = C.withPoint(s0, "A", s0.C);
  check("dragging a corner onto its opposite leaves the neighbours in place",
    samePt(onto.A, onto.C) && samePt(onto.B, s0.B) && samePt(onto.D, s0.D));
}

/* ------------------------------------ 4. lengths mode: the lines never move */

{
  let s = C.withMode(C.start(), true);
  const P0 = C.config(s).P;
  const rand = rng(41);
  let linesHold = true;
  let sidesChanged = false;
  let footOk = true;
  for (let i = 0; i < 200; i++) {
    const name = ["A", "B", "C", "D"][i % 4];
    const q = pt(rand() * 600, rand() * 450);
    const pair = name === "A" || name === "C" ? ["A", "C"] : ["B", "D"];
    const expect = javaFoot(q, s[pair[0]], s[pair[1]]);
    const before = C.sidesOf(s);
    s = C.withPoint(s, name, q);
    // The intersecting-lines route reports NaN when the diagonal pair has
    // shrunk to under a unit apart; the direct projection still works there.
    if (Number.isFinite(expect.x) && !samePt(s[name], expect, 1e-6)) footOk = false;
    const g = C.config(s);
    if (!samePt(g.P, P0, 1e-6) || !g.orthodiagonal) linesHold = false;
    if (C.sidesOf(s).some((v, j) => Math.abs(v - before[j]) > 1e-6)) sidesChanged = true;
  }
  check("lengths drags project onto the diagonal line, as RestrictToLine does", footOk);
  check("in lengths mode the diagonal lines, P and the right angle never move", linesHold);
  check("in lengths mode the side lengths do change", sidesChanged);

  // Switching back to location after lengths drags does not jump: the hinge
  // distances were refreshed during those drags.
  const beforeSwitch = { A: s.A, B: s.B, C: s.C, D: s.D };
  const back = C.withMode(s, false);
  check("switching lengths -> location rebuilds to the same corners",
    ["A", "B", "C", "D"].every((n) => samePt(back[n], beforeSwitch[n], 1e-6)));
}

/* ------------------------------- 5. the page's claims, on every lattice quad */

{
  const lattice = [];
  for (let x = 0; x <= 3; x++) for (let y = 0; y <= 3; y++) lattice.push(pt(x, y));
  let total = 0;
  let iffFails = 0;
  let parallelSeen = 0;
  let parallelEquality = 0;
  let convexSeen = 0;
  let lawFails = 0;
  for (const A of lattice) for (const B of lattice) for (const Cc of lattice) for (const D of lattice) {
    total++;
    const g = C.config({ A, B, C: Cc, D });
    const equalSides = close(g.sides[0] ** 2 + g.sides[2] ** 2, g.sides[1] ** 2 + g.sides[3] ** 2, 1e-9);
    const bothDiagonals = dist(A, Cc) > 0 && dist(B, D) > 0;
    const cross = (Cc.x - A.x) * (D.y - B.y) - (Cc.y - A.y) * (D.x - B.x);
    const perpendicular = bothDiagonals && g.diagonalDot === 0;
    if (bothDiagonals) {
      if (equalSides !== perpendicular) iffFails++;
      if (cross === 0) { parallelSeen++; if (equalSides) parallelEquality++; }
    }
    if (g.convex) {
      convexSeen++;
      const x = dist(A, g.P), y = dist(B, g.P), z = dist(Cc, g.P), w = dist(D, g.P);
      const cosA = ((A.x - g.P.x) * (B.x - g.P.x) + (A.y - g.P.y) * (B.y - g.P.y)) / (x * y);
      const law = [x * x + y * y - 2 * x * y * cosA, y * y + z * z + 2 * y * z * cosA,
        z * z + w * w - 2 * z * w * cosA, w * w + x * x + 2 * w * x * cosA];
      for (let i = 0; i < 4; i++) if (!close(law[i], g.sides[i] ** 2, 1e-9)) lawFails++;
      const defect = (g.sides[0] ** 2 + g.sides[2] ** 2) - (g.sides[1] ** 2 + g.sides[3] ** 2);
      if (!close(defect, -2 * (x + z) * (y + w) * cosA, 1e-9)) lawFails++;
    }
  }
  check(`every one of ${total} lattice quadrilaterals: a^2+c^2 = b^2+d^2 exactly when the diagonals are perpendicular (both present)`,
    iffFails === 0, `${iffFails} counterexamples`);
  check("parallel diagonals never satisfy the equality either", parallelSeen > 0 && parallelEquality === 0);
  check(`the law-of-cosines proof holds on all ${convexSeen} convex lattice quadrilaterals`,
    convexSeen > 1000 && lawFails === 0, `${lawFails} failures`);

  // A collapsed diagonal breaks the claim: A = C at the origin with B and D
  // on the same ray gives sides 1, 1, 2, 2 and 1^2 + 2^2 = 1^2 + 2^2, with
  // no diagonal AC to be perpendicular to anything.
  const collapsed = C.config({ A: pt(0, 0), B: pt(0, 1), C: pt(0, 0), D: pt(0, 2) });
  check("with A = C the equality can hold with no diagonal AC at all (sides 1,1,2,2)",
    close(collapsed.sideSquareDefect, 0) && collapsed.diagonalLengths[0] === 0);

  // A kite is both kinds at once: adjacent sides equal in pairs, the
  // diagonals perpendicular, and a + c = b + d.
  const kite = C.config({ A: pt(200, 225), B: pt(300, 400), C: pt(310, 225), D: pt(300, 110) });
  const kite2 = C.config({ A: pt(190, 225), B: pt(300, 400), C: pt(410, 225), D: pt(300, 110) });
  check("a symmetric kite has perpendicular diagonals, equal neighbouring sides, a + c = b + d",
    kite2.orthodiagonal && close(kite2.sides[0], kite2.sides[1]) && close(kite2.sides[2], kite2.sides[3]) &&
    close(kite2.sides[0] + kite2.sides[2], kite2.sides[1] + kite2.sides[3]));
  check("an orthodiagonal quadrilateral off the axes has a^2 + c^2 = b^2 + d^2",
    kite.orthodiagonal && close(kite.sideSquareDefect, 0));
}

done("dynamic-of-orthodiagonal-quadrilateral");
