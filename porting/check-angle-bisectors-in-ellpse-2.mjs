#!/usr/bin/env node
"use strict";

/*
 * Logic test for angle-bisectors-in-ellpse-2/angle-bisectors-in-ellpse-2-core.js.
 *
 *   node porting/check-angle-bisectors-in-ellpse-2.mjs
 *
 * Checked: the starting rectangle and the two starting angles; the confocal
 * outer ellipse through S (same foci, semi-major axis (|SE|+|SF|)/2, S on it);
 * the page's claim angle ASE = angle BSF, together with the other pairing
 * angle ASF = angle BSE, the hint's equal tangent angles, and the reflection
 * of line SA in the outer tangent giving line SB. The claim grid is dense:
 * eight signed ellipse shapes (wide, tall, circular and axis-flipped) with
 * each of A and B at 24 angles, plus 500 seeded random configurations.
 * The last group is a second transcription of the same construction, built
 * from the analytic tangent equation and the literal foci/branch rules, and
 * compared with the core over that whole grid. Degenerate cases (parallel
 * tangents from antipodal points, coincident points, a circle) are checked
 * separately: there the meeting point simply does not exist.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("angle-bisectors-in-ellpse-2/angle-bisectors-in-ellpse-2-core.js", "AngleBisectorsInEllpse2Core");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => finite(p) && finite(q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/** Angle at v between rays to p and q, written independently of the core. */
function angleAt(v, p, q) {
  const ux = p.x - v.x, uy = p.y - v.y, vx = q.x - v.x, vy = q.y - v.y;
  const d = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (!d) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / d)));
}

/** A state with the given signed semi-axes a, b and parametric angles. */
function shapeState(a, b, ta, tb, cx = 200, cy = 150) {
  const V = C.rectCorners(P(cx, cy), a, b);
  const e = C.ellipseFrom(V);
  return C.start({ V, P: [C.pointAt(e, ta), C.pointAt(e, tb)] });
}

/* ------------------------------------- a second transcription of Compute() */

/* Analytic tangent at p: the line (x-cx)(px-cx)/a^2 + (y-cy)(py-cy)/b^2 = 1,
   represented by p and p plus a direction vector along it. */
function analyticTangent(e, p) {
  const dx = p.x - e.center.x, dy = p.y - e.center.y;
  return {
    p: P(p.x, p.y),
    q: P(p.x - e.A * e.A * dy, p.y + e.B * e.B * dx),
  };
}

/* Line intersection by Cramer's rule, with the |det| < 1 guard. */
function analyticIntersect(l, m) {
  const a1 = l.p.y - l.q.y, b1 = l.q.x - l.p.x, c1 = l.p.x * l.q.y - l.q.x * l.p.y;
  const a2 = m.p.y - m.q.y, b2 = m.q.x - m.p.x, c2 = m.p.x * m.q.y - m.q.x * m.p.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* CTKEllipse.Foci, literal: absolute axes, major/minor, flag picks the axis. */
function literalFoci(e) {
  const aa = Math.abs(e.A), bb = Math.abs(e.B);
  const major = aa > bb ? aa : bb;
  const minor = aa > bb ? bb : aa;
  const alongX = aa > bb ? 1 : 0;
  const c = Math.sqrt(major * major - minor * minor);
  if (alongX) return [P(e.center.x - c, e.center.y), P(e.center.x + c, e.center.y)];
  return [P(e.center.x, e.center.y - c), P(e.center.x, e.center.y + c)];
}

/* Compute(), second time: analytic tangents, literal foci, literal branch
   for the outer semi-axes and the focus swap, W corners, outer tangent. */
function literalCompute(state) {
  const e = C.ellipseFrom(state.V);
  const A = state.P[0], B = state.P[1];
  const TA = analyticTangent(e, A), TB = analyticTangent(e, B);
  const S = analyticIntersect(TA, TB);
  let f = literalFoci(e);
  const fociRaw = [P(f[0].x, f[0].y), P(f[1].x, f[1].y)];
  let E = f[0], F = f[1], swapped = false, s = NaN, outerA = NaN, outerB = NaN;
  if (finite(S)) {
    s = (dist(S, f[0]) + dist(S, f[1])) / 2;
    if (e.A > e.B) {
      outerB = Math.sqrt(s * s - e.A * e.A + e.B * e.B);
      outerA = s;
    } else {
      outerA = Math.sqrt(s * s + e.A * e.A - e.B * e.B);
      outerB = s;
      const tmp = E; E = F; F = tmp;
      swapped = true;
    }
  }
  let tangentOuter = null;
  if (finite(S) && Number.isFinite(outerA) && Number.isFinite(outerB)) {
    const outer = C.ellipseFrom(C.rectCorners(e.center, outerA, outerB));
    tangentOuter = analyticTangent(outer, S);
  }
  return { e, A, B, S, fociRaw, E, F, swapped, s, outerA, outerB, tangentOuter };
}

/* GeoSDoub.ComputeSignedAngle, literal (no cosine clamp). */
function literalSignedAngle(a, b, c) {
  const sq = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2;
  const orientS = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  const v = (sq(a, b) + sq(a, c) - sq(b, c)) / (2 * Math.sqrt(sq(a, b)) * Math.sqrt(sq(a, c)));
  return orientS > 0 ? Math.acos(v) : -Math.acos(v);
}

function literalKeepOnEllipse(e, p) {
  const u = P((p.x - e.center.x) / e.A, (p.y - e.center.y) / e.B);
  const theta = literalSignedAngle(e.center, e.inf, P(e.center.x + u.x, e.center.y + u.y));
  return P(e.center.x + e.A * Math.cos(theta), e.center.y + e.B * Math.sin(theta));
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start({});
  check("start uses the 400x300 board", s.view.width === 400 && s.view.height === 300);
  check("start rectangle corners are (120,210) (280,210) (280,90) (120,90)",
    closePoint(s.V[0], P(120, 210), 1e-9) && closePoint(s.V[1], P(280, 210), 1e-9) &&
    closePoint(s.V[2], P(280, 90), 1e-9) && closePoint(s.V[3], P(120, 90), 1e-9));
  equal("the two starting angles", C.START_ANGLES, [-2.356194490192345, -1.4279966607226333]);
  const e = C.ellipseFrom(s.V);
  check("start centre and semi-axes are (200,150), 80 and 60",
    closePoint(e.center, P(200, 150), 1e-9) && close(e.A, 80, 1e-9) && close(e.B, 60, 1e-9));
  check("start points A and B are EllipseAt of the starting angles",
    s.P.every((p, i) => closePoint(p, C.pointAt(e, C.START_ANGLES[i]), 1e-9)));
  check("start flags: names on, statement and hint off, not yet checked",
    s.names === true && s.statement === false && s.hint === false && s.explored === false);
  check("an illustration cannot be won or lost", C.result(s) === null);
  const g = C.compute(s);
  check("start foci are 53-ish either side on the horizontal axis",
    closePoint(g.fociRaw[0], P(200 - Math.sqrt(2800), 150), 1e-9) &&
    closePoint(g.fociRaw[1], P(200 + Math.sqrt(2800), 150), 1e-9) && g.swapped === false);
}

/* ----------------------------------- 2. the grid: claims over every case */

const SHAPES = [[80, 60], [60, 80], [100, 100], [120, 40], [40, 120], [-80, 60], [80, -60], [-60, -110]];
{
  let valid = 0, invalid = 0, statementBad = 0, swappedBad = 0, hintBad = 0;
  let outerBad = 0, confocalBad = 0, majorBad = 0, tangentBad = 0, reflectBad = 0;
  let radicandBad = 0, touchBad = 0, onBad = 0, flipped = 0, flippedBad = 0;
  for (const [a, b] of SHAPES) {
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 24; j++) {
        const s = shapeState(a, b, (i * Math.PI) / 12, (j * Math.PI) / 12);
        const g = C.compute(s);
        const c = C.claims(s);
        if (!g.S) { invalid++; continue; }
        valid++;
        const S = g.S;
        if (!close(angleAt(S, g.A, g.E), angleAt(S, g.B, g.F), 1e-7)) statementBad++;
        if (!close(angleAt(S, g.A, g.F), angleAt(S, g.B, g.E), 1e-7)) swappedBad++;
        if (!c.tangentsTouch || !c.sOnBothTangents) touchBad++;
        if (!c.onInnerEllipse) onBad++;
        if (g.s * g.s < Math.abs(a * a - b * b) - 1e-6) radicandBad++;
        /* The outer-ellipse branch keys on the signed comparison a > b. It
           agrees with the geometric major axis exactly when that matches
           |a| > |b| — always for the positive axes a corner drag can reach,
           and not for an axis-flipped rectangle, where S is then not on the
           ellipse the branch builds. Those flipped cases are counted here
           instead of being silently skipped. */
        const branchMatches = (a > b) === (Math.abs(a) > Math.abs(b));
        if (!branchMatches) {
          flipped++;
          if (c.outerThroughS || g.tangentOuter) flippedBad++;
          continue;
        }
        if (!c.hintEqual || !c.tangentToTangentsEqual || !c.tangentToFociEqual) hintBad++;
        if (!(g.hintRays && angleAt(S, g.hintRays[0], g.A) <= Math.PI / 2 + 1e-12 &&
              angleAt(S, g.hintRays[1], g.B) <= Math.PI / 2 + 1e-12)) hintBad++;
        if (!c.outerThroughS) outerBad++;
        if (!c.outerConfocal) confocalBad++;
        if (!c.outerSemiMajorIsS) majorBad++;
        /* Reflecting line SA in the outer tangent line gives line SB. */
        if (g.tangentOuter) {
          let tx = g.tangentOuter.q.x - g.tangentOuter.p.x;
          let ty = g.tangentOuter.q.y - g.tangentOuter.p.y;
          const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
          const vx = g.A.x - S.x, vy = g.A.y - S.y;
          const d = vx * tx + vy * ty;
          const rx = 2 * d * tx - vx, ry = 2 * d * ty - vy;
          const wx = g.B.x - S.x, wy = g.B.y - S.y;
          const cosv = Math.abs((rx * wx + ry * wy) / (Math.hypot(rx, ry) * Math.hypot(wx, wy)));
          if (Math.abs(cosv - 1) > 1e-9) reflectBad++;
        } else reflectBad++;
      }
    }
  }
  check(`grid ran over 8 shapes x 24 x 24 angle pairs (${valid} with a meeting point S, ${invalid} without)`,
    valid > 2500 && invalid > 0);
  check("page claim ASE = BSF holds at every grid case with an S", statementBad === 0, `${statementBad} bad`);
  check("the other pairing ASF = BSE also holds everywhere", swappedBad === 0, `${swappedBad} bad`);
  check("hint tangent angles are equal (rays and lines) everywhere", hintBad === 0, `${hintBad} bad`);
  check("S lies on the outer confocal ellipse everywhere", outerBad === 0, `${outerBad} bad`);
  check("the outer ellipse has the same foci as the inner one everywhere", confocalBad === 0, `${confocalBad} bad`);
  check("the outer semi-major axis is (|SE|+|SF|)/2 everywhere", majorBad === 0, `${majorBad} bad`);
  check("both tangents touch the inner ellipse at A and B, and S lies on both", touchBad === 0, `${touchBad} bad`);
  check("A and B lie on the inner ellipse in every grid case", onBad === 0, `${onBad} bad`);
  check("s^2 - c^2 is never negative (the outer minor axis is always real)", radicandBad === 0, `${radicandBad} bad`);
  check("reflecting SA in the outer tangent gives the line SB, everywhere", reflectBad === 0, `${reflectBad} bad`);
  check(`axis-flipped rectangles (signed branch mismatch) lose the outer ellipse (${flipped} cases, all as expected)`,
    flipped > 0 && flippedBad === 0, `${flippedBad} unexpected`);
}

/* ------------------------------------ 3. random configurations, seeded */

{
  const rnd = rng(7708);
  let valid = 0, bad = 0;
  for (let n = 0; n < 500; n++) {
    const a = 30 + rnd() * 110;
    const b = 30 + rnd() * 110;
    const s = shapeState(a, b, rnd() * 2 * Math.PI, rnd() * 2 * Math.PI,
      200 + (rnd() - 0.5) * 40, 150 + (rnd() - 0.5) * 40);
    const g = C.compute(s), c = C.claims(s);
    if (!g.S) continue;
    valid++;
    if (!c.valid || !c.statementEqual || !c.hintEqual || !c.outerThroughS || !c.outerConfocal ||
        !c.tangentToTangentsEqual || !c.tangentToFociEqual) bad++;
  }
  check(`500 seeded random ellipses: every valid case satisfies all claims (${valid} valid)`,
    bad === 0 && valid > 300, `${bad} bad`);
}

/* ----------------------- 4. the core against the second transcription */

{
  let compared = 0, pointBad = 0, fociBad = 0, outerBad = 0, tangentBad = 0, angleBad = 0;
  /* Where the signed branch matches the geometric major axis (every shape a
     corner drag can reach from the start); the flipped shapes are covered
     by the quirk count in section 2. */
  const matchedShapes = SHAPES.filter(([a, b]) => (a > b) === (Math.abs(a) > Math.abs(b)));
  for (const [a, b] of matchedShapes) {
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 24; j++) {
        const s = shapeState(a, b, (i * Math.PI) / 12, (j * Math.PI) / 12);
        const g = C.compute(s);
        const h = literalCompute(s);
        if (!finite(g.S) || !finite(h.S)) {
          if (Boolean(finite(g.S)) !== Boolean(finite(h.S))) pointBad++;
          continue;
        }
        compared++;
        const scale = Math.max(1, Math.hypot(g.S.x - 200, g.S.y - 150));
        if (!closePoint(g.S, h.S, 1e-5 * scale + 1e-6)) pointBad++;
        if (!closePoint(g.E, h.E, 1e-7) || !closePoint(g.F, h.F, 1e-7) ||
            g.swapped !== h.swapped) fociBad++;
        if (!close(g.s, h.s, 1e-7 * scale + 1e-9) ||
            !close(Math.abs(g.outer.A), Math.abs(h.outerA), 1e-5 * scale + 1e-6) ||
            !close(Math.abs(g.outer.B), Math.abs(h.outerB), 1e-5 * scale + 1e-6)) outerBad++;
        if (!g.tangentOuter || !h.tangentOuter) tangentBad++;
        else {
          const lineDir = (l) => {
            const dx = l.q.x - l.p.x, dy = l.q.y - l.p.y, n = Math.hypot(dx, dy);
            return P(dx / n, dy / n);
          };
          const u = lineDir(g.tangentOuter), v = lineDir(h.tangentOuter);
          if (Math.abs(Math.abs(u.x * v.x + u.y * v.y) - 1) > 1e-9) tangentBad++;
        }
        if (!close(angleAt(g.S, g.A, g.E), angleAt(h.S, h.A, h.E), 1e-7) ||
            !close(angleAt(g.S, g.B, g.F), angleAt(h.S, h.B, h.F), 1e-7)) angleBad++;
      }
    }
  }
  check(`second transcription agrees on S over the whole grid (${compared} cases)`, pointBad === 0, `${pointBad} bad`);
  check("second transcription agrees on foci, their order and the swap branch", fociBad === 0, `${fociBad} bad`);
  check("second transcription agrees on s and both outer semi-axes", outerBad === 0, `${outerBad} bad`);
  check("second transcription agrees on the outer tangent direction", tangentBad === 0, `${tangentBad} bad`);
  check("second transcription agrees on ASE and BSF", angleBad === 0, `${angleBad} bad`);
}

/* ----------------------------------------- 5. dragging, snap and mirrors */

{
  const rnd = rng(4242);
  let snapBad = 0, moveBad = 0;
  for (let n = 0; n < 200; n++) {
    const s = shapeState(40 + rnd() * 90, 35 + rnd() * 80, rnd() * 6.28, rnd() * 6.28);
    const e = C.ellipseFrom(s.V);
    const raw = P(60 + rnd() * 280, 40 + rnd() * 220);
    if (!closePoint(C.keepOnEllipse(e, raw), literalKeepOnEllipse(e, raw), 1e-7)) snapBad++;

    const corner = n % 4;
    const q = P(s.V[corner].x + (rnd() - 0.5) * 40, s.V[corner].y + (rnd() - 0.5) * 40);
    const after = C.move(s, "V" + corner, q);
    const e2 = C.ellipseFrom(after.V);
    const centreOK = closePoint(e2.center, e.center, 1e-9);
    const onOK = after.P.every((p) =>
      Math.abs(((p.x - e2.center.x) / e2.A) ** 2 + ((p.y - e2.center.y) / e2.B) ** 2 - 1) < 1e-9);
    if (!centreOK || !onOK) moveBad++;
  }
  check("KeepOnEllipse matches the signed-angle snap on 200 random drags", snapBad === 0, `${snapBad} bad`);
  check("dragging any corner keeps the centre and both points on the new ellipse", moveBad === 0, `${moveBad} bad`);

  const s = C.start({});
  const moved = C.move(s, "A", P(s.P[0].x + 30, s.P[0].y + 10));
  check("moving A puts it on the ellipse by KeepOnEllipse",
    closePoint(moved.P[0], literalKeepOnEllipse(C.ellipseFrom(s.V), P(s.P[0].x + 30, s.P[0].y + 10)), 1e-7));
  check("a move never changes the position it was given",
    closePoint(s.P[0], C.pointAt(C.ellipseFrom(s.V), C.START_ANGLES[0]), 1e-9) &&
    closePoint(s.V[0], P(120, 210), 1e-9));
}

/* ------------------------------------------------ 6. edge cases and branches */

{
  /* Antipodal points: parallel tangents, no S. */
  const s = C.start({});
  const anti = { ...s, P: [P(s.P[0].x, s.P[0].y), P(400 - s.P[0].x, 300 - s.P[0].y)] };
  check("antipodal A and B give parallel tangents and no meeting point S",
    C.compute(anti).S === null && C.claims(anti).valid === false);
  check("the degenerate status text says the tangents are parallel",
    C.describe(anti).includes("parallel"));

  /* Coincident points: identical tangents, no unique S. */
  const coinc = { ...s, P: [P(s.P[0].x, s.P[0].y), P(s.P[0].x, s.P[0].y)] };
  check("coincident A and B give no meeting point", C.compute(coinc).S === null);

  /* A circle: foci merge at the centre, the outer ellipse is a circle. */
  const circ = shapeState(70, 70, 0.7, 2.4);
  const gc = C.compute(circ);
  check("a circle has both foci at its centre",
    finite(gc.S) && closePoint(gc.E, P(200, 150), 1e-9) && closePoint(gc.F, P(200, 150), 1e-9));
  check("the claim still holds for a circle, and the outer ellipse is a circle through S",
    gc.S && close(gc.outer.A, gc.outer.B, 1e-9) && close(gc.outer.A, dist(gc.S, P(200, 150)), 1e-7) &&
    C.claims(circ).statementEqual);

  /* Tall ellipse: the else branch swaps the foci order. */
  const tall = shapeState(55, 105, 0.4, 2.0);
  const gt = C.compute(tall);
  check("for a tall ellipse the foci names are swapped, as in the branch taken",
    gt.swapped === true && closePoint(gt.E, gt.fociRaw[1], 1e-12) && closePoint(gt.F, gt.fociRaw[0], 1e-12));
  check("for a tall ellipse the outer semi-major axis is vertical",
    gt.outer && close(gt.outer.B, gt.s, 1e-9) && close(gt.outer.A, Math.sqrt(gt.s * gt.s + 55 * 55 - 105 * 105), 1e-7));

  /* Wide ellipse: no swap, semi-major axis horizontal. */
  const wide = shapeState(105, 55, 0.4, 2.0);
  const gw = C.compute(wide);
  check("for a wide ellipse there is no swap and the outer semi-major axis is horizontal",
    gw.swapped === false && close(gw.outer.A, gw.s, 1e-9) &&
    close(gw.outer.B, Math.sqrt(gw.s * gw.s - 105 * 105 + 55 * 55), 1e-7));

  /* Equal signed axes take the else branch (A > B is false). */
  check("equal semi-axes take the tall branch", C.compute(circ).swapped === true);

  /* Corner clamps. */
  const near = C.clampCorner(P(200, 150), s);
  check("clampCorner keeps a corner at least 11 units from each centre line",
    Math.abs(near.x - 200) >= 11 && Math.abs(near.y - 150) >= 11);
  const out = C.clamp(P(-50, 999), s);
  check("clamp keeps handles 6 units inside the board", out.x === 6 && out.y === 294);

  /* Saved position is plain finite board data. */
  const pos = C.position(s);
  check("the saved position carries V, P, S, both foci and the outer ellipse",
    Array.isArray(pos.V) && Array.isArray(pos.P) && finite(pos.S) &&
    finite(pos.E) && finite(pos.F) && pos.outer && finite(pos.ellipse.center));
}

done("angle-bisectors-in-ellpse-2");
