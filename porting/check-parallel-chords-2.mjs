#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallel-chords-2/parallel-chords-2-core.js.
 *
 *   node porting/check-parallel-chords-2.mjs
 *
 * Checks four things:
 *  1. the applet's opening construction, four handles, Show names checkbox,
 *     ten-line history and one-pixel quirks;
 *  2. a second transcription of GetCircle / Intersect(circle,line) / Other,
 *     compared with the core over thousands of random positions and a lattice
 *     sweep of D, including the stale-chord guard;
 *  3. every claim on the cut-the-knot page: all chords PQ are parallel, the
 *     slope is that of the tangent at A to the tangential triangle, the angle
 *     with AB equals angle ACB, the power relation, the "same side" warning
 *     and the converse about a parallel MN forcing BCNM cyclic;
 *  4. degenerate edges (collinear B,C,D, sub-pixel sides, clamped drags).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallel-chords-2/parallel-chords-2-core.js", "ParallelChords2Core");

const nearPoint = (p, q, tol = 1e-6) =>
  (Number.isNaN(p?.x) && Number.isNaN(q?.x) && Number.isNaN(p?.y) && Number.isNaN(q?.y)) ||
  (C.finite(p) && C.finite(q) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const sine = (u, v) => {
  const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
  return lu && lv ? Math.abs(C.cross(u, v)) / (lu * lv) : Infinity;
};
const onLine = (p, a, b, tol = 1e-6) => {
  const d = C.sub(b, a);
  return Math.hypot(d.x, d.y) < tol || C.distanceToLine(p, a, b) <= tol;
};

/* ------------------------- a second transcription of the applet's drawing */

const W = 450, H = 400;

/**
 * GeoSDoub.FindCircumcenter as a determinant (the applet intersects two
 * perpendicular bisectors instead). Independent of the core's implementation.
 */
function secondCenter(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (!Number.isFinite(d) || d === 0) return { x: NaN, y: NaN };
  const aa = a.x * a.x + a.y * a.y;
  const bb = b.x * b.x + b.y * b.y;
  const cc = c.x * c.x + c.y * c.y;
  return {
    x: (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / d,
    y: (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / d,
  };
}

/** The line-circle intersection, transcribed from GeoSDoub.IntersectX/Y.
 *  The order of the two roots matters: Other() keeps the first unless it
 *  is within one pixel of the known point. */
function secondHits(O, r, a, b) {
  const dy = a.y - b.y, dx = a.x - b.x;
  if (Math.abs(dy) <= 1 && Math.abs(dx) <= 1) return null;
  const slope = Math.abs(dy) > 1 ? dx / dy : dy / dx;
  if (!Number.isFinite(slope)) return null;
  const vertical = Math.abs(dy) > 1;
  const k = vertical ? b.x - slope * b.y : b.y - slope * b.x;
  const q = vertical
    ? slope * (k - O.x) - O.y
    : slope * (k - O.y) - O.x;
  const aa = slope * slope + 1;
  const bb = vertical
    ? O.y * O.y + (k - O.x) ** 2 - r * r
    : O.x * O.x + (k - O.y) ** 2 - r * r;
  const disc = q * q - aa * bb;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const u0 = (-q + root) / aa, u1 = (-q - root) / aa;
  return vertical
    ? [{ x: slope * u0 + k, y: u0 }, { x: slope * u1 + k, y: u1 }]
    : [{ x: u0, y: slope * u0 + k }, { x: u1, y: slope * u1 + k }];
}

/** ParallelChords2Canvas.Other(): drop the point within one pixel of B/C. */
function secondOther(hits, known) {
  if (!hits) return null;
  const d = Math.hypot(hits[0].x - known.x, hits[0].y - known.y);
  return d <= 1 ? hits[1] : hits[0];
}

/** The whole Compute(), independently written from the bytecode. */
function appletChord(s) {
  const O = secondCenter(s.D, s.B, s.C);
  const r = (Math.hypot(O.x - s.D.x, O.y - s.D.y) +
    Math.hypot(O.x - s.B.x, O.y - s.B.y) +
    Math.hypot(O.x - s.C.x, O.y - s.C.y)) / 3;
  const P = secondOther(secondHits(O, r, s.A, s.B), s.B);
  const Q = secondOther(secondHits(O, r, s.A, s.C), s.C);
  if (!P || !Q) return { P, Q, stale: false, gap: NaN };
  const gap = Math.hypot(P.x - Q.x, P.y - Q.y);
  return { P, Q, stale: gap < 1, gap };
}

/* ----------------------------------------------------------------- sample */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomTriangle = () => {
  const A = { x: rnd(30, 420), y: rnd(30, 370) };
  let B = { x: rnd(30, 420), y: rnd(30, 370) };
  let Cc = { x: rnd(30, 420), y: rnd(30, 370) };
  if (Math.hypot(A.x - B.x, A.y - B.y) < 40) B = { x: A.x + 60, y: A.y + 40 };
  if (Math.hypot(A.x - Cc.x, A.y - Cc.y) < 40) Cc = { x: A.x - 60, y: A.y + 50 };
  return { A, B, C: Cc, D: { x: rnd(30, 420), y: rnd(30, 370) } };
};

/* ----------------------------------------------------- 1. the applet's rules */

{
  const s = C.start();
  const tri = C.initialTriangle();
  const r = Math.min(W, H) / 4;
  check("A, B, C sit on the applet's radius min(w,h)/4 about the canvas centre",
    nearPoint(s.A, tri.A) && nearPoint(s.B, tri.B) && nearPoint(s.C, tri.C) &&
    Math.abs(Math.hypot(s.A.x - W / 2, s.A.y - H / 2) - r) < 1e-9 &&
    Math.abs(Math.hypot(s.B.x - W / 2, s.B.y - H / 2) - r) < 1e-9 &&
    Math.abs(Math.hypot(s.C.x - W / 2, s.C.y - H / 2) - r) < 1e-9);
  check("D starts at (B.x+C.x)/2, B.y+height/4, as in init()",
    nearPoint(s.D, { x: (tri.B.x + tri.C.x) / 2, y: tri.B.y + H / 4 }));
  check("Show names is on by default (the second applet on the page has ShowNames=1)",
    s.showNames === true);
  check("the picture is unplayed at the start",
    C.result(s) === null && s.moves === 0 && s.history.length === 1);
  equal("four draggable dots, a names checkbox and two buttons are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:D", "names", "reset", "clear"]);
  check("the first chord joins the second intersections P and Q, not B and C",
    C.compute(s).chord.a && C.compute(s).chord.b &&
    onLine(C.compute(s).P, s.A, s.B) && onLine(C.compute(s).Q, s.A, s.C) &&
    Math.hypot(C.compute(s).P.x - s.B.x, C.compute(s).P.y - s.B.y) > 1 &&
    Math.hypot(C.compute(s).Q.x - s.C.x, C.compute(s).Q.y - s.C.y) > 1);
  check("GetCircle averages the three centre distances, as the bytecode does",
    Math.abs(C.compute(s).circle.r -
      (C.dist(C.compute(s).circle, s.D) + C.dist(C.compute(s).circle, s.B) +
        C.dist(C.compute(s).circle, s.C)) / 3) < 1e-12);

  const dragged = C.move(s, { type: "point", name: "D", point: { x: 240, y: 330 } });
  check("dragging D appends a chord to the fading history",
    dragged && dragged.D.x === 240 && dragged.D.y === 330 &&
    dragged.history.length === 2 && C.result(dragged) === "done" && dragged.moves === 1);
  let many = s;
  for (let i = 0; i < 15; i++) many = C.move(many, { type: "point", name: "D", point: { x: 210 + i, y: 300 + i } });
  check("the history holds at most ten lines", many.history.length === C.MAX_LINES);
  const vertex = C.move(many, { type: "point", name: "A", point: { x: 200, y: 90 } });
  check("dragging A, B or C clears the old chords before drawing the new one",
    vertex && vertex.history.length === 1 && vertex.A.x === 200 && vertex.A.y === 90);
  const names = C.move(vertex, { type: "names", value: false });
  check("Show names toggles without moving any point",
    names && !names.showNames && C.HANDLES.every((n) => nearPoint(names[n], vertex[n])) &&
    names.history.length === vertex.history.length);
  const cleared = C.move(names, { type: "clear" });
  check("the Clear trails button empties the history but keeps the picture",
    cleared && cleared.history.length === 0 && nearPoint(cleared.A, names.A));
  const reset = C.move(cleared, { type: "reset" });
  check("New picture restores the opening positions and keeps the names choice",
    reset && !reset.showNames && C.HANDLES.every((n) => nearPoint(reset[n], s[n])) &&
    reset.history.length === 1 && reset.moves === 19);
  const outside = C.move(s, { type: "point", name: "D", point: { x: -99, y: 9999 } });
  check("a dragged point is clamped inside the applet canvas",
    outside && outside.D.x === C.MIN_X && outside.D.y === C.MAX_Y);
  check("unknown handles and malformed moves are refused",
    C.move(s, { type: "point", name: "X", point: s.D }) === null &&
    C.move(s, { type: "point", name: "D", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "names", value: "yes" }) === null &&
    C.move(s, { type: "else" }) === null);
}

/* ------------------------------ 2. the second transcription over positions */

{
  let compared = 0, stale = 0, degenerate = 0;
  for (let k = 0; k < 6000; k++) {
    const s = C.start(randomTriangle());
    const g = C.compute(s);
    const a = appletChord(s);
    if (a.stale || g.chord.stale) {
      // Compute() keeps its old line when P and Q are less than a pixel apart.
      stale++;
      check("the one-pixel guard agrees between core and applet", a.stale === g.chord.stale,
        `sample ${k}: ${a.gap} / ${g.gap}`);
      continue;
    }
    if (!a.P || !a.Q || !Number.isFinite(a.gap)) { degenerate++; continue; }
    if (!nearPoint(g.P, a.P, 1e-5) || !nearPoint(g.Q, a.Q, 1e-5) ||
        !nearPoint(g.chord.a, a.P, 1e-5) || !nearPoint(g.chord.b, a.Q, 1e-5)) {
      check("chord matches the second transcription", false,
        `sample ${k}: core ${JSON.stringify(g.chord)} vs ${JSON.stringify(a)}`);
      break;
    }
    compared++;
  }
  check("6000 random circles match a second transcription of the applet",
    compared > 5500 && degenerate < 100,
    `${compared} chords, ${stale} stale, ${degenerate} degenerate`);

  // A lattice of D positions for a fixed triangle: the family of circles.
  const A = { x: 225, y: 90 }, B = { x: 120, y: 250 }, Cc = { x: 330, y: 260 };
  let lattice = 0;
  for (let dx = 60; dx <= 420; dx += 40) {
    for (let dy = 30; dy <= 370; dy += 40) {
      const s = C.start({ A, B, C: Cc, D: { x: dx, y: dy } });
      const g = C.compute(s), a = appletChord(s);
      if (a.stale || !a.P || !a.Q) continue;
      if (!nearPoint(g.P, a.P, 1e-5) || !nearPoint(g.Q, a.Q, 1e-5)) {
        check("lattice chord matches the second transcription", false, `D=${dx},${dy}`);
        break;
      }
      lattice++;
    }
  }
  check("the whole D lattice agrees with the second transcription", lattice > 80,
    `${lattice} positions`);

  // The applet's early return when P and Q land within one pixel.
  const tight = C.start({
    A: { x: 225, y: 100 },
    B: { x: 225 - 100 * Math.sqrt(3) / 2, y: 250 },
    C: { x: 225 + 100 * Math.sqrt(3) / 2, y: 250 },
    D: { x: 230, y: 100 },
  });
  const staleMove = C.move(C.start(), { type: "point", name: "D", point: { x: 230, y: 100 } });
  check("a sub-pixel chord leaves the previous line in place",
    C.compute(tight).chord.stale === true && C.compute(staleMove).chord.stale === true &&
    staleMove.history.length === 1 &&
    nearPoint(staleMove.history[0].a, C.start().history[0].a));
}

/* ------------------------------------------------ 3. every claim on the page */

{
  const triangles = [
    { A: { x: 225, y: 90 }, B: { x: 120, y: 250 }, C: { x: 330, y: 260 } },
    { A: { x: 90, y: 300 }, B: { x: 200, y: 80 }, C: { x: 400, y: 320 } },
    { A: { x: 300, y: 120 }, B: { x: 60, y: 340 }, C: { x: 420, y: 200 } },
    { A: { x: 220, y: 200 }, B: { x: 30, y: 30 }, C: { x: 430, y: 380 } },
  ];
  // "All lines PQ are parallel": sweep D over a lattice for each triangle.
  let families = 0, worstParallel = 0, worstTangent = 0, worstAngle = 0;
  for (const t of triangles) {
    let firstDir = null;
    for (let dx = 40; dx <= 410; dx += 25) {
      for (let dy = 20; dy <= 380; dy += 25) {
        const s = C.start({ ...t, D: { x: dx, y: dy } });
        const r = C.residuals(s);
        if (!r.chord || !Number.isFinite(r.parallel) || !r.P || !r.Q) continue;
        if (!C.finite(r.P) || !C.finite(r.Q)) continue;
        if (Math.hypot(r.P.x - t.B.x, r.P.y - t.B.y) < 1 ||
            Math.hypot(r.Q.x - t.C.x, r.Q.y - t.C.y) < 1) continue;
        if (Math.hypot(r.chord.x, r.chord.y) < 1) continue;
        if (!firstDir) firstDir = r.chord;
        worstParallel = Math.max(worstParallel, sine(firstDir, r.chord));
        worstTangent = Math.max(worstTangent, r.parallel);
        worstAngle = Math.max(worstAngle, r.angle);
        families++;
      }
    }
  }
  check("every chord PQ in a coaxal family is parallel (D lattice)",
    families > 800 && worstParallel < 1e-9,
    `${families} positions, worst sine ${worstParallel}`);
  check("the chords are parallel to the tangential triangle's side through A",
    worstTangent < 1e-9, `worst sine ${worstTangent}`);
  check("the angle PQ makes with AB equals angle ACB, as the page argues",
    worstAngle < 1e-9, `worst difference ${worstAngle}`);

  // Power of A: AB*AP = AC*AQ, with directed parameters.
  let powerWorst = 0, powers = 0;
  for (let k = 0; k < 2500; k++) {
    const s = C.start(randomTriangle());
    const r = C.residuals(s);
    if (!r.P || !r.Q || !C.finite(r.P) || !C.finite(r.Q)) continue;
    const tm = ((r.P.x - s.A.x) * (s.B.x - s.A.x) + (r.P.y - s.A.y) * (s.B.y - s.A.y)) /
      ((s.B.x - s.A.x) ** 2 + (s.B.y - s.A.y) ** 2);
    const tn = ((r.Q.x - s.A.x) * (s.C.x - s.A.x) + (r.Q.y - s.A.y) * (s.C.y - s.A.y)) /
      ((s.C.x - s.A.x) ** 2 + (s.C.y - s.A.y) ** 2);
    const dAB = C.sub(s.B, s.A), dAC = C.sub(s.C, s.A);
    const nAB = dAB.x * dAB.x + dAB.y * dAB.y;
    const nAC = dAC.x * dAC.x + dAC.y * dAC.y;
    if (!Number.isFinite(tm) || !nAB || !nAC) continue;
    powerWorst = Math.max(powerWorst,
      Math.abs(tm * nAB - tn * nAC) / Math.max(1, Math.abs(tm * nAB), Math.abs(tn * nAC)));
    powers++;
  }
  check("A has equal powers AB*AP and AC*AQ on every circle",
    powers > 2000 && powerWorst < 1e-7, `${powers} circles, worst ${powerWorst}`);

  // "The same side from A": tm and tn must share a sign; opposite sides
  // destroy both the parallel direction and the cyclic quadrilateral.
  let sides = 0, opposite = 0, sideWorst = 0;
  for (const t of triangles) {
    const dAB = C.sub(t.B, t.A), dAC = C.sub(t.C, t.A);
    const nAB = dAB.x * dAB.x + dAB.y * dAB.y;
    const nAC = dAC.x * dAC.x + dAC.y * dAC.y;
    for (const tm of [-2, -0.7, 0.2, 0.5, 1.3, 2.1]) {
      const M = { x: t.A.x + tm * dAB.x, y: t.A.y + tm * dAB.y };
      for (const same of [true, false]) {
        const tn = (same ? 1 : -1) * (tm * nAB) / nAC;
        const N = { x: t.A.x + tn * dAC.x, y: t.A.y + tn * dAC.y };
        const cyc = C.cyclicResidual(t, M, N);
        const dir = C.sub(N, M);
        if (same) {
          sides++;
          sideWorst = Math.max(sideWorst, cyc);
        } else {
          opposite++;
          check("points on opposite sides of A are not cyclic/parallel",
            cyc > 1e-3 || !Number.isFinite(cyc), `tm=${tm}, tn=${tn}, residual ${cyc}`);
        }
      }
    }
  }
  check("the page's 'same side from A' condition is exactly the power equality",
    sides > 20 && sideWorst < 1e-12, `${sides} same-side cases, worst ${sideWorst}`);
  check("the opposite-side cases really fail, so the caution is needed", opposite === 24);

  // Converse: MN || PQ (equivalently MN || tangent at A) forces BCNM cyclic.
  // Also check the forward direction: a cyclic BCNM has MN || PQ.
  let converse = 0, forward = 0, converseWorst = 0, forwardWorst = 0;
  for (let k = 0; k < 1200; k++) {
    const s = C.start(randomTriangle());
    const r = C.residuals(s);
    if (!r.tangent || !r.chord || !C.finite(r.P) || !C.finite(r.Q)) continue;
    const tm = rnd(-1.5, 2.5);
    if (Math.abs(tm) < 0.05) continue;
    const M = { x: s.A.x + tm * (s.B.x - s.A.x), y: s.A.y + tm * (s.B.y - s.A.y) };
    // Parallel to the tangent at A: tn is fixed by the power relation.
    const nAB = (s.B.x - s.A.x) ** 2 + (s.B.y - s.A.y) ** 2;
    const nAC = (s.C.x - s.A.x) ** 2 + (s.C.y - s.A.y) ** 2;
    if (!nAB || !nAC) continue;
    const tn = (tm * nAB) / nAC;
    const N = { x: s.A.x + tn * (s.C.x - s.A.x), y: s.A.y + tn * (s.C.y - s.A.y) };
    converse++;
    converseWorst = Math.max(converseWorst, C.cyclicResidual(s, M, N));
    const dir = C.sub(N, M);
    forwardWorst = Math.max(forwardWorst, sine(dir, r.chord));
    forward++;
  }
  check("the converse holds: MN parallel to PQ makes BCNM cyclic",
    converse > 1000 && converseWorst < 1e-9, `${converse} cases, worst ${converseWorst}`);
  check("going forward, a cyclic BCNM has MN parallel to PQ",
    forward > 1000 && forwardWorst < 1e-9, `${forward} cases, worst ${forwardWorst}`);
}

/* ------------------------------------------------------------ 4. degenerate */

{
  const collinear = C.start({
    A: { x: 200, y: 80 }, B: { x: 100, y: 200 }, C: { x: 350, y: 200 },
    D: { x: 220, y: 200 },
  });
  const cg = C.compute(collinear);
  check("collinear B, C, D give a NaN circle; the port hides the chord the applet would draw as NaNs",
    cg.chord.nan && !Number.isFinite(cg.circle.r) && collinear.history.length === 0);
  const shortSide = C.start({
    A: { x: 200, y: 100 }, B: { x: 200, y: 100.2 }, C: { x: 300, y: 200 },
    D: { x: 250, y: 300 },
  });
  const sg = C.compute(shortSide);
  check("a sub-pixel side, where Intersect returns null, is handled without a throw",
    sg.hitsAB === null && sg.chord.nan && Number.isFinite(sg.circle.r));
  const noHistory = C.move(collinear, { type: "point", name: "D", point: { x: 300, y: 200 } });
  check("a degenerate drag never adds a NaN chord to the history",
    noHistory && noHistory.history.length === 0);
  check("distanceToLine measures perpendicular distance in board units",
    Math.abs(C.distanceToLine({ x: 2, y: 3 }, { x: 0, y: 0 }, { x: 4, y: 0 }) - 3) < 1e-12);
  check("a moved point keeps the saved position plain data",
    C.finite(noHistory.A) && C.finite(noHistory.D) &&
    Array.isArray(noHistory.history) && typeof noHistory.showNames === "boolean");
}

done("parallel-chords-2");
