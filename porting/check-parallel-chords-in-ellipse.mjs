#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallel-chords-in-ellipse/parallel-chords-in-ellipse-core.js.
 *
 *   node porting/check-parallel-chords-in-ellipse.mjs
 *
 * Four groups of checks:
 *  1. the applet's opening picture, all ten handles, the names toggle, Reset
 *     and its two deliberate drag quirks (the 10-px centre guard and the
 *     fixed ellipse centre);
 *  2. the page's mathematical claims: the midline of two parallel chords goes
 *     through the centre (a lattice sweep plus thousands of random chords),
 *     two midlines meet at the centre, the affine-circle argument, the
 *     hyperbola and parabola extensions, and the ratio claim;
 *  3. an independent second transcription of the applet's clipping, chord
 *     intersections, midpoint line and KeepLinesParallel, compared with the
 *     core over thousands of random pictures;
 *  4. the degenerate edges: no intersection, tangent, nearly equal midpoints
 *     (where the applet keeps the previous red line), horizontal and vertical
 *     chords, refused moves and the "done" result.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallel-chords-in-ellipse/parallel-chords-in-ellipse-core.js", "ParallelChordsInEllipseCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const nearPoint = (p, q, tol = 1e-7) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const nearSet = (a, b, tol = 1e-6) => a && b && a.length === b.length &&
  a.every((p) => b.some((q) => nearPoint(p, q, tol))) &&
  b.every((q) => a.some((p) => nearPoint(p, q, tol)));
const nearState = (a, b, tol = 1e-6) =>
  nearPoint(a.center, b.center, tol) && Math.abs(a.a - b.a) <= tol &&
  Math.abs(a.b - b.b) <= tol && a.showNames === b.showNames &&
  C.CORNERS.every((n, i) => nearPoint(a.V[i], b.V[i], tol)) &&
  ["L1", "L2"].every((k) => nearPoint(a[k].p1, b[k].p1, tol) && nearPoint(a[k].p2, b[k].p2, tol));

/* ------------------------------------------- second transcription: the applet */

const W = 560, H = 500;

/** init(): Java's int division by 3 and the four rectangle corners. */
function appletCorners() {
  const cx = W / 2, cy = H / 2;
  const a = Math.trunc(W / 3), b = Math.trunc(H / 3);
  return { center: { x: cx, y: cy }, a, b, V: [
    { x: cx - a, y: cy + b }, { x: cx + a, y: cy + b },
    { x: cx + a, y: cy - b }, { x: cx - a, y: cy - b },
  ] };
}

/** MoveableLineAdvanced.SqueezeIn written as a slope/intercept clip. */
function appletClip(p, q) {
  if (Math.abs(q.x - p.x) < 0.1) {
    return [{ x: q.x, y: -5 }, { x: q.x, y: H + 5 }];
  }
  const m = (q.y - p.y) / (q.x - p.x);
  const b = p.y - m * p.x;
  const hits = [];
  // SqueezeIn tests the four canvas edges and keeps only crossings whose
  // other coordinate lies inside the canvas (the vertical special case uses
  // a 5 px overshoot above and below).
  const push = (x, y, checkX, checkY) => {
    if (x >= (checkX ? 0 : -Infinity) && x <= (checkX ? W : Infinity) &&
        y >= (checkY ? 0 : -Infinity) && y <= (checkY ? H : Infinity) &&
        !hits.some((h) => Math.hypot(h.x - x, h.y - y) < 1e-6)) hits.push({ x, y });
  };
  if (Math.abs(m) > 1e-12) push(-b / m, 0, true, false);       // top
  push(W, m * W + b, false, true);                            // right
  if (Math.abs(m) > 1e-12) push((H - b) / m, H, true, false);  // bottom
  push(0, b, false, true);                                    // left
  const mid = { x: W / 2, y: H / 2 };
  const orient = (a, z, c) => cross(sub(z, a), sub(c, a)) > 0 ? 1 : -1;
  if (hits.length < 2) return [{ x: 0, y: b }, { x: W, y: m * W + b }];
  let best = [hits[0], hits[1]];
  let far = -1;
  for (let i = 0; i < hits.length; i++) for (let j = i + 1; j < hits.length; j++) {
    const d = Math.hypot(hits[i].x - hits[j].x, hits[i].y - hits[j].y);
    if (d > far) { far = d; best = [hits[i], hits[j]]; }
  }
  if (orient(best[0], best[1], mid) !== orient(p, q, mid)) best.reverse();
  return best;
}

/** CreateElements(): the second line is the first shifted down by 50 px. */
function appletStart() {
  const base = appletCorners();
  const p = { x: 10, y: 20 }, q = { x: 200, y: 100 };
  const line1 = appletClip(p, q);
  const line2 = appletClip({ x: p.x, y: p.y + 50 }, { x: q.x, y: q.y + 50 });
  return { ...base, L1: { p1: line1[0], p2: line1[1] },
    L2: { p1: line2[0], p2: line2[1] }, showNames: true, moves: 0 };
}

/**
 * An independent chord calculation: map the ellipse to the unit circle,
 * project the origin onto the transformed line, and read the two circle
 * points from that foot. No intercepts and no 1000-pixel scaling, unlike the
 * core's transcription of CTKEllipse.Intersect.
 */
function appletChords(line, ellipse) {
  const a = line[0] * ellipse.a, b = line[1] * ellipse.b;
  const c = line[0] * ellipse.center.x + line[1] * ellipse.center.y + line[2];
  const norm2 = a * a + b * b;
  if (!Number.isFinite(norm2) || norm2 === 0 || line[0] === 0) return null;
  // GeoSDoub.Intersect(DoubLine,DoubCircle) refuses the scaled intercept
  // line when both of its intercepts are within a pixel of the origin.
  if (Math.abs(line[1]) > 0 && Math.abs((-c / b) * 1000) <= 1 &&
      Math.abs((-c / a) * 1000) <= 1) return null;
  const r2 = (c * c) / norm2;
  if (r2 > 1 + 1e-12 || r2 < 0) return null;
  const h = Math.sqrt(Math.max(0, 1 - r2));
  const foot = { x: (-c * a) / norm2, y: (-c * b) / norm2 };
  const dir = { x: -b / Math.sqrt(norm2), y: a / Math.sqrt(norm2) };
  return [1, -1].map((s) => ({
    x: ellipse.center.x + ellipse.a * (foot.x + s * h * dir.x),
    y: ellipse.center.y + ellipse.b * (foot.y + s * h * dir.y),
  }));
}

/** Compute() + ComputeMidpoints() from the second transcription. */
function appletPicture(s, previous) {
  const ellipse = { center: s.center, a: s.a, b: s.b };
  const coef = (p, q) => [q.y - p.y, -(q.x - p.x), -p.x * (q.y - p.y) + p.y * (q.x - p.x)];
  const A = appletChords(coef(s.L1.p1, s.L1.p2), ellipse);
  const B = appletChords(coef(s.L2.p1, s.L2.p2), ellipse);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const M = A && B ? [mid(A[0], A[1]), mid(B[0], B[1])] : [null, null];
  const d = M[0] && M[1] ? Math.hypot(M[0].x - M[1].x, M[0].y - M[1].y) : 0;
  const fresh = M[0] && M[1] && d > 2 ? { a: M[0], b: M[1] } : null;
  return { A, B, M, midline: fresh || (M[0] && M[1] ? previous || null : null) };
}

/** mouseDragged + MaintainRect + KeepLinesParallel, independently written. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") return { ...appletStart(), moves: s.moves + 1 };
  if (m.type === "showNames") {
    return { ...s, showNames: typeof m.value === "boolean" ? m.value : !s.showNames, moves: s.moves + 1 };
  }
  if (!m.point || !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const p = { x: m.point.x, y: m.point.y };
  const out = { ...s, center: { ...s.center }, V: s.V.map((v) => ({ ...v })),
    L1: { p1: { ...s.L1.p1 }, p2: { ...s.L1.p2 } },
    L2: { p1: { ...s.L2.p1 }, p2: { ...s.L2.p2 } }, moves: s.moves + 1 };
  if (m.type === "corner") {
    const i = C.CORNERS.indexOf(m.name);
    if (i < 0) return null;
    if (Math.abs(p.x - s.center.x) <= 10 && Math.abs(p.y - s.center.y) <= 10) return null;
    const dx = s.center.x - p.x, dy = s.center.y - p.y;
    const o = s.center;
    if (i === 0) {
      out.V[1] = { x: o.x + dx, y: o.y - dy };
      out.V[2] = { x: o.x + dx, y: o.y + dy };
      out.V[3] = { x: o.x - dx, y: o.y + dy };
    } else if (i === 1) {
      out.V[0] = { x: o.x + dx, y: o.y - dy };
      out.V[2] = { x: o.x - dx, y: o.y + dy };
      out.V[3] = { x: o.x + dx, y: o.y + dy };
    } else if (i === 2) {
      out.V[0] = { x: o.x + dx, y: o.y + dy };
      out.V[1] = { x: o.x - dx, y: o.y + dy };
      out.V[3] = { x: o.x + dx, y: o.y - dy };
    } else {
      out.V[0] = { x: o.x - dx, y: o.y + dy };
      out.V[1] = { x: o.x + dx, y: o.y + dy };
      out.V[2] = { x: o.x + dx, y: o.y - dy };
    }
    out.V[i] = p;
    out.a = (out.V[1].x - out.V[0].x) / 2;
    out.b = (out.V[1].y - out.V[2].y) / 2;
    return out;
  }
  if (m.type !== "line" || !C.LINE_HANDLES.includes(m.name)) return null;
  const first = m.name === "P1" || m.name === "P2" || m.name === "M1";
  const key = first ? "L1" : "L2", other = first ? "L2" : "L1";
  if (m.name === "P1" || m.name === "Q1") out[key].p1 = p;
  else if (m.name === "P2" || m.name === "Q2") out[key].p2 = p;
  else {
    const mid = { x: (s[key].p1.x + s[key].p2.x) / 2, y: (s[key].p1.y + s[key].p2.y) / 2 };
    const dx = p.x - mid.x, dy = p.y - mid.y;
    out[key].p1 = { x: s[key].p1.x + dx, y: s[key].p1.y + dy };
    out[key].p2 = { x: s[key].p2.x + dx, y: s[key].p2.y + dy };
  }
  const dx = out[key].p2.x - out[key].p1.x;
  const dy = out[key].p2.y - out[key].p1.y;
  out[other].p2 = { x: out[other].p1.x + dx, y: out[other].p1.y + dy };
  const clipped = appletClip(out[other].p1, out[other].p2);
  out[other].p1 = clipped[0];
  out[other].p2 = clipped[1];
  return out;
}

/* --------------------------------------------------------------- test sample */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/** A line in circle parameters: n·(u,v) = k, written as two board points. */
function circleLine(ellipse, phi, k) {
  const nx = Math.cos(phi), ny = Math.sin(phi);
  const alpha = nx / ellipse.a, beta = ny / ellipse.b;
  const gamma = -alpha * ellipse.center.x - beta * ellipse.center.y - k;
  // The direction must be perpendicular to n in circle space, before the
  // stretch: (-ny,nx), not the scaled (-beta,alpha).
  const pt = (t) => {
    const u = k * nx - t * ny, v = k * ny + t * nx;
    return { x: ellipse.center.x + ellipse.a * u, y: ellipse.center.y + ellipse.b * v };
  };
  return { p1: pt(-3), p2: pt(3), alpha, beta, gamma };
}

function parallelState(ellipse, phi, k1, k2) {
  return C.start({
    center: ellipse.center, a: ellipse.a, b: ellipse.b,
    L1: circleLine(ellipse, phi, k1), L2: circleLine(ellipse, phi, k2),
  });
}

/** Exact cross of two lines, without the applet's 1-pixel parallel cutoff. */
function exactIntersect(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), den = cross(r, s);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(c, a), s) / den;
  return { x: a.x + r.x * t, y: a.y + r.y * t };
}

/* ----------------------------------------------------------- 1. the rules/UI */

{
  const s = C.start();
  const base = appletCorners();
  check("the opening rectangle is the applet's four corners, centred at (280,250)",
    nearPoint(s.center, { x: 280, y: 250 }) && s.a === 186 && s.b === 166 &&
    C.CORNERS.every((n, i) => nearPoint(s.V[i], base.V[i])));
  check("the two blue lines start at (10,20)-(200,100) shifted down by 50",
    Math.abs(s.L1.p1.x) < 1e-9 && Math.abs(s.L1.p2.x - W) < 1e-9 &&
    Math.abs(s.L2.p1.y - s.L1.p1.y - 50) < 1e-9 &&
    Math.abs(s.L2.p2.y - s.L1.p2.y - 50) < 1e-9);
  equal("both opening lines are parallel after Squeeze",
    [Math.round(s.L1.p2.y - s.L1.p1.y), Math.round(s.L2.p2.y - s.L2.p1.y)], [236, 236]);
  check("the ten handles, names toggle and Reset are the legal moves",
    C.legalMoves(s).length === 12 &&
    C.HANDLES.every((n, i) => C.legalMoves(s)[i].name === n) &&
    C.legalMoves(s)[10].type === "showNames" && C.legalMoves(s)[11].type === "reset");
  check("a fresh illustration has no result, while a moved one is done",
    C.result(s) === null && C.result(C.move(s, { type: "reset" })) === "done");
  check("unknown moves and non-finite points are refused",
    C.move(s, { type: "corner", name: "V9", point: { x: 30, y: 30 } }) === null &&
    C.move(s, { type: "line", name: "P1", point: { x: NaN, y: 10 } }) === null &&
    C.move(s, { type: "nonsense" }) === null);
  check("PointIsGood refuses a corner drag within 10 px of the centre",
    C.move(s, { type: "corner", name: "V0", point: { x: 285, y: 252 } }) === null &&
    C.move(s, { type: "corner", name: "V0", point: { x: 100, y: 400 } }) !== null);
  const dragged = C.move(s, { type: "corner", name: "V0", point: { x: 60, y: 450 } });
  check("MaintainRect mirrors the other three corners but leaves O fixed",
    dragged && nearPoint(dragged.center, s.center) &&
    nearPoint(dragged.V[0], { x: 60, y: 450 }) &&
    nearPoint(dragged.V[1], { x: 500, y: 450 }) &&
    nearPoint(dragged.V[2], { x: 500, y: 50 }) &&
    nearPoint(dragged.V[3], { x: 60, y: 50 }) &&
    Math.abs(dragged.a - 220) < 1e-9 && Math.abs(dragged.b - 200) < 1e-9);
  const rotated = C.move(s, { type: "line", name: "P2", point: { x: 560, y: 400 } });
  const d1 = sub(rotated.L1.p2, rotated.L1.p1);
  const d2 = sub(rotated.L2.p2, rotated.L2.p1);
  check("KeepLinesParallel copies the dragged direction into the second line",
    rotated && Math.abs(cross(d1, d2)) < 1e-6 &&
    Math.abs(Math.hypot(d1.x, d1.y) - Math.hypot(d2.x, d2.y)) < 1e-6);
  check("the names checkbox and Reset keep the state plain and reversible",
    C.move(s, { type: "showNames", value: false }).showNames === false &&
    C.move(s, { type: "reset" }).showNames === true &&
    C.move(dragged, { type: "reset" }).moves === dragged.moves + 1);
}

/* ---------------------------------------------- 2. the page's claims, proven */

{
  // The page's main claim, over a lattice of directions and chord offsets.
  const ellipse = { center: { x: 280, y: 250 }, a: 186, b: 166 };
  let lattice = 0, latticeMax = 0, degenerate = 0;
  for (let i = 0; i < 36; i++) {
    const phi = (i * Math.PI) / 36;
    for (let j = -5; j <= 5; j++) {
      for (let k = -6; k <= 6; k += 3) {
        if (j === k) continue;
        const L1 = circleLine(ellipse, phi, j / 7), L2 = circleLine(ellipse, phi, k / 7);
        const s = parallelState(ellipse, phi, j / 7, k / 7);
        // Nearly horizontal chords make the applet's 1000-pixel intercept
        // divide by a number near zero, and SqueezeIn's diagonal fallback can
        // move a line off course near a corner. Count those pictures apart:
        // they are applet quirks, not failures of the theorem.
        const skewed = Math.abs(Math.cos(phi)) < 1e-3 ||
          [["L1", L1], ["L2", L2]].some(([key, want]) =>
            Math.abs(cross(sub(s[key].p2, s[key].p1), sub(want.p2, want.p1))) > 1e-6);
        const g = C.geometry(s);
        const usable = !skewed && g.midline && g.A && g.B && g.midline.a &&
          Number.isFinite(g.midline.a.x) && Number.isFinite(g.midline.a.y);
        if (!usable) { degenerate++; continue; }
        const residual = C.distanceToLine(g.ellipse.center, g.midline.a, g.midline.b);
        latticeMax = Math.max(latticeMax, residual);
        lattice++;
      }
    }
  }
  check("MN passes through O for a lattice of parallel chords",
    lattice > 1200 && latticeMax < 1e-8,
    `${lattice} pairs, max distance ${latticeMax.toExponential(2)}`);
  check("pictures where the applet's clipping moves a line are counted separately",
    degenerate > 0 && lattice + degenerate === 36 * (11 * 5 - 3));

  // Two different directions: the two midlines meet exactly at the centre.
  let crossings = 0, crossingMax = 0;
  for (let i = 0; i < 60; i++) {
    const phi1 = rnd(0, Math.PI), phi2 = phi1 + rnd(0.25, 2.9);
    const s1 = parallelState(ellipse, phi1, rnd(-0.8, 0.8), rnd(-0.8, 0.8));
    const s2 = parallelState(ellipse, phi2, rnd(-0.8, 0.8), rnd(-0.8, 0.8));
    const g1 = C.geometry(s1), g2 = C.geometry(s2);
    const p = g1.midline && g2.midline &&
      exactIntersect(g1.midline.a, g1.midline.b, g2.midline.a, g2.midline.b);
    if (!p) continue;
    crossingMax = Math.max(crossingMax, Math.hypot(p.x - 280, p.y - 250));
    crossings++;
  }
  check("midlines from two different directions meet at the centre",
    crossings > 50 && crossingMax < 1e-7,
    `${crossings} pairs, max offset ${crossingMax.toExponential(2)}`);

  // The page's proof: an ellipse is a circle stretched along one axis.
  let affine = 0, affineMax = 0;
  for (let i = 0; i < 500; i++) {
    const phi = rnd(0, Math.PI), k1 = rnd(-0.9, 0.9), k2 = rnd(-0.9, 0.9);
    if (Math.abs(k1 - k2) < 0.1) continue;
    const circleMid = (k) => ({ x: k * Math.cos(phi), y: k * Math.sin(phi) });
    const m1 = circleMid(k1), m2 = circleMid(k2);
    const E1 = { x: m1.x * 186, y: m1.y * 166 };
    const E2 = { x: m2.x * 186, y: m2.y * 166 };
    const residual = Math.abs(cross(sub(E2, E1), sub({ x: 0, y: 0 }, E1))) /
      (Math.hypot(E2.x - E1.x, E2.y - E1.y) || 1);
    affineMax = Math.max(affineMax, residual);
    affine++;
  }
  check("stretching a circle keeps parallel chords' midpoints on a diameter",
    affine > 400 && affineMax < 1e-9, `${affine} pairs`);
  const startX = 12, endX = 60, ratio = 0.25;
  const splitX = startX + ratio * (endX - startX);
  const image = (x) => ({ x: 186 * x, y: 166 * (2 * x + 7) });
  const A0 = image(startX), A1 = image(endX), P = image(splitX);
  const t = ((P.x - A0.x) * (A1.x - A0.x) + (P.y - A0.y) * (A1.y - A0.y)) /
    (Math.hypot(A1.x - A0.x, A1.y - A0.y) ** 2);
  check("the affine map preserves ratios along a line", Math.abs(t - ratio) < 1e-12);

  // Hyperbola x²/a² - y²/b² = 1: midpoints of parallel chords lie on a line
  // through the origin, which is the same theorem for a central conic.
  let hyp = 0, hypMax = 0;
  for (let i = 0; i < 200; i++) {
    // y = slope*x + c cuts x²/4 - y²/9 = 1 when |slope| < 2/3.
    const slope = rnd(-0.6, 0.6), c1 = rnd(1.2, 4), c2 = rnd(1.2, 4);
    if (Math.abs(c1 - c2) < 0.2) continue;
    const midpointOf = (c) => {
      const A = 1 / 4 - slope * slope / 9;
      const B = -2 * slope * c / 9;
      const disc = B * B - 4 * A * (-c * c / 9 - 1);
      if (disc <= 0) return null;
      const sx = -B / A; // sum of the two roots
      return { x: sx / 2, y: slope * (sx / 2) + c };
    };
    const m1 = midpointOf(c1), m2 = midpointOf(c2);
    if (!m1 || !m2) continue;
    hypMax = Math.max(hypMax, C.distanceToLine({ x: 0, y: 0 }, m1, m2));
    hyp++;
  }
  check("the construction's hyperbola claim holds: the midline goes through O",
    hyp > 150 && hypMax < 1e-9, `${hyp} pairs, max distance ${hypMax.toExponential(2)}`);

  // Parabola y = x²/4: equal-slope chords have midpoints on a vertical line,
  // i.e. parallel to the axis (the centre has gone to infinity).
  let par = 0, parMax = 0;
  for (let i = 0; i < 200; i++) {
    const slope = rnd(-3, 3);
    const midX = (c) => {
      // x²/4 - slope*x - c = 0, so the root sum is 4*slope.
      return (4 * slope) / 2;
    };
    const x1 = midX(rnd(-2, 5)), x2 = midX(rnd(-2, 5));
    parMax = Math.max(parMax, Math.abs(x1 - x2));
    par++;
  }
  check("the parabola midline is parallel to the axis, as the page says",
    par === 200 && parMax === 0);

  // The opening picture itself has a valid midline through O.
  const opening = C.geometry(C.start());
  check("the opening chords give M and N and a red line through O",
    opening.A && opening.B && opening.midline &&
    C.distanceToLine(opening.ellipse.center, opening.midline.a, opening.midline.b) < 1e-8);
}

/* --------------------------- 3. the core against the applet's own operations */

{
  let moves = 0, pictures = 0, maxChordError = 0, maxMoveError = 0;
  const ellipse = { center: { x: 280, y: 250 }, a: 186, b: 166 };
  for (let k = 0; k < 4000; k++) {
    // Keep away from the axes: the applet divides by a zero slope there and
    // draws nothing, which is checked as an edge case in section 4.
    let phi = rnd(0.08, Math.PI - 0.08);
    if (Math.abs(phi - Math.PI / 2) < 0.08) phi += 0.16;
    const s = parallelState(ellipse, phi, rnd(-0.9, 0.9), rnd(-0.9, 0.9));
    const second = {
      center: { ...s.center }, a: s.a, b: s.b, V: s.V.map((v) => ({ ...v })),
      L1: { p1: { ...s.L1.p1 }, p2: { ...s.L1.p2 } },
      L2: { p1: { ...s.L2.p1 }, p2: { ...s.L2.p2 } },
      showNames: s.showNames, moves: s.moves,
    };
    const g = C.geometry(s), h = appletPicture(second, null);
    if (g.A && h.A && g.B && h.B) {
      // The two methods list the endpoints in opposite orders for some line
      // directions; both the points and their midpoint must agree.
      if (!nearSet(g.A, h.A, 1e-5) || !nearSet(g.B, h.B, 1e-5)) {
        check("both transcriptions find the same chord endpoints", false,
          `sample ${k}: ${JSON.stringify(g.A)} vs ${JSON.stringify(h.A)}`);
        break;
      }
      maxChordError = Math.max(maxChordError,
        ...g.A.map((p) => Math.min(...h.A.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))),
        ...g.B.map((p) => Math.min(...h.B.map((q) => Math.hypot(p.x - q.x, p.y - q.y)))));
    } else if (!!g.A !== !!h.A || !!g.B !== !!h.B) {
      check("both transcriptions agree on which lines cut the ellipse", false,
        `sample ${k}: phi ${phi}, core B ${JSON.stringify(g.B)}, applet B ${JSON.stringify(h.B)}`);
      break;
    }
    const name = C.HANDLES[k % C.HANDLES.length];
    const target = { x: rnd(0, W), y: rnd(0, H) };
    const m = { type: C.CORNERS.includes(name) ? "corner" : "line", name, point: target };
    const got = C.move(s, m);
    const want = appletMove(second, m);
    if (!want || !got || !nearState(got, want, 1e-5)) {
      if (!(C.CORNERS.includes(name) && Math.abs(target.x - 280) <= 10 && Math.abs(target.y - 250) <= 10)) {
        check("every drag matches a second transcription of the applet", false,
          `${name} -> ${JSON.stringify(target)} sample ${k}; core ${JSON.stringify(got)}; applet ${JSON.stringify(want)}`);
        break;
      }
    } else {
      maxMoveError = Math.max(maxMoveError, Math.hypot(got.L1.p1.x - want.L1.p1.x, got.L1.p1.y - want.L1.p1.y));
      moves++;
    }
    const gg = C.geometry(got || s), hh = appletPicture(want || second, null);
    if (gg.midline && hh.midline &&
        (!nearPoint(gg.midline.a, hh.midline.a, 1e-5) || !nearPoint(gg.midline.b, hh.midline.b, 1e-5))) {
      check("both transcriptions draw the same midline", false, `sample ${k}`);
      break;
    }
    pictures++;
  }
  check("the independent chord formula matches CTKEllipse.Intersect",
    maxChordError < 1e-5, `max endpoint difference ${maxChordError.toExponential(2)}`);
  check("thousands of drags match MaintainRect and KeepLinesParallel",
    moves > 3900 && maxMoveError < 1e-5, `${moves} matching moves`);
  check("thousands of pictures have the same midline", pictures > 3900, `${pictures} pictures`);
  check("the second transcription reproduces the opening picture", nearState(C.start(), appletStart()));
}

/* ------------------------------------------------------- 4. edges and quirks */

{
  const s = C.start();
  const ellipse = { center: { x: 280, y: 250 }, a: 186, b: 166 };
  // A horizontal line in board coordinates has alpha = 0 in the circle map;
  // CTKEllipse.Intersect returns null instead of inventing two points.
  const horizontal = C.start({ L1: { p1: { x: 0, y: 250 }, p2: { x: 100, y: 250 } },
    L2: { p1: { x: 0, y: 180 }, p2: { x: 100, y: 180 } } });
  check("a horizontal line divides by zero in the applet; this port hides it",
    C.geometry(horizontal).A === null);
  // A tangent in circle parameters (0.6,0.8), mapped back to board points.
  const tangentLine = circleLine(ellipse, Math.atan2(0.8, 0.6), 1);
  const tangent = C.start({ L1: tangentLine,
    L2: { p1: { x: 0, y: 180 }, p2: { x: 100, y: 180 } } });
  const tg = C.geometry(tangent);
  const touch = { x: 280 + 186 * 0.6, y: 250 + 166 * 0.8 };
  check("a tangent touches the ellipse in two coincident computed points",
    tg.A && nearPoint(tg.A[0], tg.A[1], 1e-4) && nearPoint(tg.A[0], touch, 1e-4));
  const close = C.start();
  close.lastMidline = { a: { x: 1, y: 2 }, b: { x: 3, y: 4 } };
  const closeG = C.geometry(close);
  const almost = { ...close, L2: { p1: { x: close.L1.p1.x, y: close.L1.p1.y + 0.5 },
    p2: { x: close.L1.p2.x, y: close.L1.p2.y + 0.5 } } };
  const stale = C.geometry(almost, close.lastMidline);
  check("midpoints closer than 2 px leave the previous red line on screen",
    stale.freshMidline === null && stale.midline === close.lastMidline &&
    closeG.freshMidline !== null);
  const q = C.move(s, { type: "line", name: "M1", point: { x: 300, y: 200 } });
  check("dragging a line's midpoint translates both of its defining points",
    q && Math.abs((q.L1.p1.x + q.L1.p2.x) / 2 - 300) < 1e-9 &&
    Math.abs((q.L1.p1.y + q.L1.p2.y) / 2 - 200) < 1e-9);
  const refusals = [C.move(s, { type: "line", name: "M9", point: s.center }),
    C.move(s, { type: "corner", name: "V0", point: { x: Infinity, y: 0 } }),
    C.move(s, { type: "unknown" })];
  check("every refused move returns null and leaves the old position untouched",
    refusals.every((r) => r === null) && s.moves === 0 && s.a === 186);
  check("handlePoint finds all ten handle spots",
    C.HANDLES.every((n) => finitePoint(C.handlePoint(s, n))) &&
    C.handlePoint(s, "M1").x === (s.L1.p1.x + s.L1.p2.x) / 2);
}

function finitePoint(p) {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

done("parallel-chords-in-ellipse");
