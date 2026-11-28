#!/usr/bin/env node
"use strict";

/*
 * Logic test for pivot/pivot-core.js.
 *
 *   node porting/check-pivot.mjs
 *
 * Four things are checked:
 *  1. the applet's opening points, its six draggable handles, its two kinds of
 *     drag (vertices keep their side points' parameters; side points project
 *     onto their side and clamp to the segment) and its PointIsEligible band;
 *  2. the cut-the-knot page's claims: one circle through each vertex and its
 *     two side points, and the three circles meeting in a single point —
 *     checked on a lattice sweep, thousands of random pictures and pictures
 *     reached by long sequences of drags, with an exact circumcentre;
 *  3. the degenerate exception the page does not mention: a side point at a
 *     vertex leaves only two distinct points, so there is no unique circle;
 *  4. a second transcription of Reset, UpdateVertices, UpdateMidPoint and
 *     GeoSDoub.FindCircumcenter/Intersect from the bytecode, compared with the
 *     core over thousands of positions and drags, including NaN cases.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pivot/pivot-core.js", "PivotCore");

const nearPoint = (p, q, tol = 1e-8) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const nearState = (a, b, tol = 1e-8) =>
  C.HANDLES.every((n) => nearPoint(a[n], b[n], tol)) &&
  C.SIDE_NAMES.every((n) => Math.abs(a.t[n] - b.t[n]) <= tol);
const along = (p, q, t) => ({ x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const triangleArea = (p, q, r) => Math.abs(cross(sub(q, p), sub(r, p))) / 2;

/* ------------------------ a second transcription straight from the bytecode */

const W = 400, H = 250;

/** PivotCanvas.Reset(): RandomPoint(0..2), then CreateMidPoint() per side. */
function appletReset(random) {
  const A = { x: W / 3, y: H / 4 };
  const B = { x: 2 * W / 3, y: H / 4 };
  const Cc = { x: W / 2, y: 3 * H / 4 };
  const t = { D: random(), E: random(), F: random() };
  return {
    A, B, C: Cc, t,
    D: along(B, Cc, t.D), E: along(A, Cc, t.E), F: along(A, B, t.F),
  };
}

/** PointIsEligible(x, y) with the canvas at (0,0). */
function appletEligible(p) {
  return Number.isFinite(p.x) && Number.isFinite(p.y) &&
    p.x > 2 && p.y > 0 && p.x < W && p.y < H - 2;
}

/**
 * mouseDragged/mouseReleased: UpdateVertices keeps m_T and calls
 * UpdateEndPoints; UpdateMidPoint projects and clamps m_T to [0,1].
 */
function appletMove(s, m) {
  if (!m) return null;
  if (!C.HANDLES.includes(m.name) || !appletEligible(m.point)) return null;
  const p = { x: m.point.x, y: m.point.y };
  const next = { ...s, t: { ...s.t } };
  if (m.name === "A" || m.name === "B" || m.name === "C") {
    next[m.name] = p;
  } else {
    const side = C.SIDES.find((q) => q.name === m.name);
    const first = next[side.first], second = next[side.second];
    const dx = first.x - second.x, dy = first.y - second.y;
    const len2 = dx * dx + dy * dy;
    if (!len2) return null;
    // DoubLine.UpdateMidPoint: -|m1-m2|·(m2-p)/|m1-m2|²
    let t = -(dx * (second.x - p.x) + dy * (second.y - p.y)) / len2;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    next.t[m.name] = t;
  }
  for (const side of C.SIDES) {
    next[side.name] = along(next[side.first], next[side.second], next.t[side.name]);
  }
  return next;
}

/** GeoSDoub.Intersect(a,b,c,d): determinant cut-off of one pixel. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindCircumcenter followed by GetCircle's DoubCircle(center, dist). */
function appletCircle(p, q, r) {
  const m1 = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  const m2 = { x: (q.x + r.x) / 2, y: (q.y + r.y) / 2 };
  const d1 = { x: m1.x + q.y - p.y, y: m1.y - (q.x - p.x) };
  const d2 = { x: m2.x + r.y - q.y, y: m2.y - (r.x - q.x) };
  const center = appletIntersect(m1, d1, m2, d2);
  return { center, radius: Math.hypot(center.x - p.x, center.y - p.y) };
}

/** PivotCanvas.DrawCircles, in its exact order (C's two side points swap). */
function appletCircles(s) {
  return [
    appletCircle(s.A, s.E, s.F),
    appletCircle(s.B, s.D, s.F),
    appletCircle(s.C, s.E, s.D),
  ];
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomPoint = () => ({ x: rnd(3, 397), y: rnd(1, 247) });

/* --------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the three opening vertices are RandomPoint(0..2)",
    [s.A, s.B, s.C],
    [{ x: 400 / 3, y: 250 / 4 }, { x: 800 / 3, y: 250 / 4 }, { x: 200, y: 750 / 4 }]);
  check("the opening side points are the midpoints of the sides",
    nearPoint(s.D, { x: 233.33333333333334, y: 125 }) &&
    nearPoint(s.E, { x: 166.66666666666669, y: 125 }) && nearPoint(s.F, { x: 200, y: 62.5 }));
  check("a new picture has no result yet", C.result(s) === null && s.moves === 0);
  equal("six handles, a fresh picture and a mark toggle are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:E", "point:F", "reset", "marks"]);
  check("unknown handles and moves are refused",
    C.move(s, { type: "point", name: "G", point: s.A }) === null &&
    C.move(s, { type: "jump" }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null);

  const moved = C.move(s, { type: "point", name: "A", point: { x: 120, y: 60 } });
  check("a vertex drag keeps both of its side points at their parameters",
    moved && moved.A.x === 120 && moved.A.y === 60 &&
    nearPoint(moved.D, s.D) &&
    nearPoint(moved.E, { x: 160, y: 123.75 }) &&
    nearPoint(moved.F, { x: 193.33333333333334, y: 61.25 }));
  check("the opposite side point does not move with a vertex",
    moved && nearPoint(moved.D, s.D) && C.result(moved) === "done" && moved.moves === 1);

  const slid = C.move(s, { type: "point", name: "E", point: { x: 260, y: 10 } });
  const dx = s.A.x - s.C.x, dy = s.A.y - s.C.y;
  const wantT = -(dx * (s.C.x - 260) + dy * (s.C.y - 10)) / (dx * dx + dy * dy);
  check("a side drag projects onto its side and changes only its parameter",
    slid && slid.t.E === wantT && slid.t.D === s.t.D && slid.t.F === s.t.F &&
    nearPoint(slid.E, along(s.A, s.C, wantT)) && nearPoint(slid.D, s.D) &&
    nearPoint(slid.F, s.F));
  // DoubLine stores t from its first endpoint towards its second as
  // t*first + (1-t)*second, so t = 0 is at B and t = 1 is at A.
  const beyond = C.move(s, { type: "point", name: "F", point: { x: 390, y: 240 } });
  check("a side drag past an endpoint clamps to that vertex",
    beyond && beyond.t.F === 0 && nearPoint(beyond.F, s.B));

  const edge = C.move(s, { type: "point", name: "B", point: { x: 2, y: 10 } });
  check("PointIsEligible rejects x = 2 and the canvas bottom band",
    edge === null && C.eligible({ x: 2.1, y: 0.1 }) &&
    !C.eligible({ x: 400, y: 100 }) && !C.eligible({ x: 100, y: 248 }));
  const outside = C.move(s, { type: "point", name: "B", point: { x: 1e6, y: -1e6 } });
  check("PointIsEligible ignores a pointer outside the canvas",
    outside === null && C.clampPoint({ x: 1e6, y: -1e6 }).x === C.WIDTH - C.EDGE);

  const marked = C.move(s, { type: "marks" });
  const unmarked = C.move(marked, { type: "marks", value: false });
  check("the mark toggle flips both ways without changing the geometry",
    marked.marks === true && unmarked.marks === false &&
    C.HANDLES.every((n) => nearPoint(unmarked[n], s[n])));
  const fresh = C.move(marked, { type: "reset", random: () => 0.25 });
  check("Reset restores the vertices and re-randomises the side parameters, keeping marks",
    fresh && fresh.t.D === 0.25 && fresh.t.E === 0.25 && fresh.t.F === 0.25 &&
    fresh.marks === true && nearPoint(fresh.A, C.START[0]) && nearPoint(fresh.C, C.START[2]));
}

/* ----------------------------------------------- 2. the page's claims */

{
  const g = C.compute(C.start());
  check("the applet draws three circles, one at each vertex",
    g.circles.length === 3 &&
    g.circles.map((c) => c.name).join(",") === "A,B,C" &&
    g.circles.every((c) => c.finite));
  check("the A circle goes through A, E and F, the B circle through B, D and F",
    g.circles[0].through.join(",") === "A,E,F" &&
    g.circles[1].through.join(",") === "B,D,F" &&
    g.circles[2].through.join(",") === "C,E,D");
  check("the page's six draggable points are three vertices and three side points",
    C.HANDLES.length === 6 && C.SIDES.every((side) => {
      const s = C.start();
      const d = sub(s[side.second], s[side.first]);
      return Math.abs(cross(d, sub(s[side.name], s[side.first]))) < 1e-9;
    }));
  check("the three circles of the opening picture share one extra point",
    g.pivot && g.pivotError < 1e-9 &&
    g.circles.every((c) => Math.abs(dist(g.pivot, c.center) - c.radius) < 1e-9));
}

{
  const lattice = [];
  for (const x of [30, 100, 170, 240, 310, 380]) {
    for (const y of [30, 90, 150, 210]) lattice.push({ x, y });
  }
  const ts = [0.2, 0.5, 0.8];
  let cases = 0, maxError = 0, generic = 0, noCircle = 0, noPivot = 0;
  for (let i = 0; i < lattice.length; i++) {
    for (let j = i + 1; j < lattice.length; j++) {
      for (let k = j + 1; k < lattice.length; k++) {
        if (triangleArea(lattice[i], lattice[j], lattice[k]) < 100) continue;
        for (const tD of ts) for (const tE of ts) for (const tF of ts) {
          cases++;
          const s = C.start({ A: lattice[i], B: lattice[j], C: lattice[k], t: [tD, tE, tF] });
          const r = C.residuals(s);
          if (!r.pivot) { noPivot++; continue; }
          generic++;
          maxError = Math.max(maxError, r.error);
          noCircle += s ? C.compute(s).circles.filter((c) => !c.finite).length : 0;
        }
      }
    }
  }
  check("'there is a single circle through these three points' holds on a lattice sweep",
    cases > 20000 && noCircle === 0 && generic + noPivot === cases,
    `${cases} pictures, ${generic} pivots, ${noCircle} missing circles`);
  check("the three circles meet at one point on the whole lattice sweep",
    generic > 40000 && maxError < 1e-7,
    `${generic} pictures, max relative error ${maxError}`);
}

{
  let random = 0, maxError = 0, pairs = 0, pairMax = 0, missing = 0;
  for (let k = 0; k < 9000; k++) {
    const s = C.start({
      A: randomPoint(), B: randomPoint(), C: randomPoint(),
      t: [rnd(0.01, 0.99), rnd(0.01, 0.99), rnd(0.01, 0.99)],
    });
    if (triangleArea(s.A, s.B, s.C) < 1) continue;
    // A side point dragged almost onto a vertex makes a "circle" through only
    // two distinct points; those are the degenerate cases counted separately.
    if (!C.compute(s).circles.every((c) => c.finite)) { missing++; continue; }
    const r = C.residuals(s);
    if (!r.pivot) { missing++; continue; }
    random++;
    maxError = Math.max(maxError, r.error);
    pairMax = Math.max(pairMax, ...r.pairErrors);
    pairs++;
  }
  check("the three circles meet in one point on thousands of random pictures",
    random > 8900 && maxError < 1e-7 && missing < 100,
    `${random} pictures, max relative error ${maxError}, ${missing} degenerate skipped`);
  check("each pair shares its side point and the same second point (E, F or D and O)",
    pairs > 8900 && pairMax < 1e-7, `${pairs} pictures, max pair error ${pairMax}`);

  // The page's proof erases the B circle: B, D, F and O must be concyclic.
  let proof = 0;
  for (let k = 0; k < 1500; k++) {
    const s = C.start({ A: randomPoint(), B: randomPoint(), C: randomPoint(),
      t: [rnd(0.05, 0.95), rnd(0.05, 0.95), rnd(0.05, 0.95)] });
    const g = C.compute(s);
    if (g.pivot && g.circles.every((c) => c.finite) &&
        g.circles.every((c) => Math.abs(dist(g.pivot, c.center) - c.radius) < 1e-7)) proof++;
  }
  check("the proof's second circle through B, D, F also passes through O",
    proof > 1400, `${proof} pictures verified`);
}

{
  // The page states that there is "a single circle" through the three points.
  // A side point can be dragged onto a vertex; then only two distinct points
  // remain and no circle is determined. The test keeps that honest case.
  // D at C, E at A and F at B leave each circle with only two distinct points.
  const s = C.start({ t: [1, 0, 1] });
  const g = C.compute(s);
  check("a side point at a vertex destroys the 'single circle' claim",
    g.circles.filter((c) => !c.finite).length === 3 && !g.pivot,
    `${g.circles.filter((c) => !c.finite).length} circles undefined`);
  let degenerate = 0;
  for (let k = 0; k < 500; k++) {
    const s2 = C.start({ A: randomPoint(), B: randomPoint(), C: randomPoint(),
      t: [rnd(0, 1) < 0.5 ? 0 : 1, 0.5, 0.5] });
    if (!C.compute(s2).circles.every((c) => c.finite)) degenerate++;
  }
  check("degenerate endpoint cases are detected rather than drawn as bogus circles",
    degenerate === 500, `${degenerate} of 500 detected`);
}

/* --------------------------- 3. the core against the applet's own bytecode */

{
  const seed = rng(4242);
  const random = () => seed();
  const a = appletReset(random);
  const c = C.start({ t: [a.t.D, a.t.E, a.t.F] });
  check("Reset: the second transcription matches the core's fresh side points",
    nearState(a, c) && nearPoint(a.D, c.D) && nearPoint(a.E, c.E) && nearPoint(a.F, c.F));

  let moves = 0, circles = 0, nanCircles = 0, maxCenter = 0, maxRadius = 0;
  for (let k = 0; k < 5000; k++) {
    const p = () => ({ x: rnd(3, 397), y: rnd(1, 247) });
    const ts = [rnd(0, 1), rnd(0, 1), rnd(0, 1)];
    const s = C.start({ A: p(), B: p(), C: p(), t: ts });
    const names = C.HANDLES;
    const name = names[Math.floor(next() * names.length)];
    const target = p();
    const from = { ...s, t: { ...s.t } };
    for (const n of C.SIDE_NAMES) from[n] = along(from[{ D: "B", E: "A", F: "A" }[n]],
      from[{ D: "C", E: "C", F: "B" }[n]], from.t[n]);
    const expected = appletMove(from, { name, point: target });
    const got = C.move(s, { type: "point", name, point: target });
    if (expected === null || got === null) {
      check("a refused drag is refused by both transcriptions", expected === got);
      continue;
    }
    if (!nearState(got, expected) || !C.SIDE_NAMES.every((n) => nearPoint(got[n], expected[n]))) {
      check(`drag ${name} matches the applet's UpdateVertices/UpdateMidPoint`, false,
        `core ${JSON.stringify(got)} applet ${JSON.stringify(expected)}`);
      break;
    }
    moves++;

    const gcircles = C.compute(got).circles;
    const acircles = appletCircles(expected);
    for (let i = 0; i < 3; i++) {
      if (!nearPoint(gcircles[i].center, acircles[i].center) ||
          (Number.isFinite(gcircles[i].radius) &&
            Math.abs(gcircles[i].radius - acircles[i].radius) > 1e-7)) {
        check(`circle ${gcircles[i].name} matches FindCircumcenter`, false,
          `core ${JSON.stringify(gcircles[i].center)} applet ${JSON.stringify(acircles[i].center)}`);
        break;
      }
      if (Number.isNaN(acircles[i].center.x)) nanCircles++;
      if (Number.isFinite(gcircles[i].center)) {
        maxCenter = Math.max(maxCenter, dist(gcircles[i].center, acircles[i].center));
        maxRadius = Math.max(maxRadius, Math.abs(gcircles[i].radius - acircles[i].radius));
      }
      circles++;
    }
  }
  check("5000 random vertex/side drags match the applet's own update methods",
    moves === 5000, `${moves} drags compared`);
  check("15000 drawn circles match GeoSDoub.FindCircumcenter, NaN cases included",
    circles === 15000 && nanCircles >= 0 && maxCenter < 1e-7 && maxRadius < 1e-7,
    `${circles} circles, ${nanCircles} degenerate, max centre error ${maxCenter}`);

  // The applet's Intersect declares a line pair parallel below a determinant
  // of one pixel, even when the lines do meet far away.
  const tiny = C.circumcenterApplet({ x: 10, y: 10 }, { x: 10.2, y: 10 }, { x: 10, y: 10.2 });
  const tinyApplet = appletCircle({ x: 10, y: 10 }, { x: 10.2, y: 10 }, { x: 10, y: 10.2 });
  check("the applet's one-pixel parallel cut-off is preserved",
    Number.isNaN(tiny.x) && Number.isNaN(tinyApplet.center.x) &&
    C.circumcenterExact({ x: 10, y: 10 }, { x: 10.2, y: 10 }, { x: 10, y: 10.2 }) !== null);
}

{
  // Long sequences of drags: the concurrency claim survives exploration.
  let sequences = 0, maxError = 0;
  for (let k = 0; k < 400; k++) {
    let s = C.start();
    for (let j = 0; j < 12; j++) {
      const name = C.HANDLES[Math.floor(next() * C.HANDLES.length)];
      let target;
      if (C.SIDE_NAMES.includes(name)) {
        // Keep a side point on its side and away from the endpoints, as a
        // player dragging along the drawn side would.
        const side = C.SIDES.find((q) => q.name === name);
        target = along(s[side.first], s[side.second], rnd(0.05, 0.95));
      } else {
        target = randomPoint();
      }
      s = C.move(s, { type: "point", name, point: target }) || s;
    }
    const r = C.residuals(s);
    if (r.pivot) { sequences++; maxError = Math.max(maxError, r.error); }
  }
  check("the theorem still holds after long sequences of player drags",
    sequences > 390 && maxError < 1e-7, `${sequences} sequences, max error ${maxError}`);
}

done("pivot");
