#!/usr/bin/env node
"use strict";

/*
 * Logic test for poly-addition/poly-addition-core.js.
 *
 *   node porting/check-poly-addition.mjs
 *
 * What is checked:
 *  1. the opening picture, the 3..9 side ranges, every handle and the moves
 *     the applet ignores (Right handles and the Right scroll in central mode);
 *  2. a second, literal transcription of PolyAdditionCanvas.Reset, Wrap and
 *     Theta and of MakeCentral, compared corner for corner with the core on
 *     all 49 side-count pairs and 3,000 random pictures;
 *  3. the page's claims: every sum is a left vertex plus a right vertex, the
 *     label is left index then right index, only 3..9 sides are allowed, and
 *     moving O translates the sum in the opposite direction without changing
 *     its shape. The check also measures the applet's own Wrap quirk: its
 *     sloping-angle approximation skips corners, so Central symmetry's
 *     red outline need not be the full Minkowski boundary.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("poly-addition/poly-addition-core.js", "PolyAdditionCore");
const W = C.WIDTH, H = C.HEIGHT, EDGE = C.EDGE, R = C.RADIUS;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const near = (a, b, tol = 1e-9) =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPoint = (a, b, tol = 1e-9) => near(a.x, b.x, tol) && near(a.y, b.y, tol);
const nearList = (p, q, tol = 1e-9) =>
  p.length === q.length && p.every((v, i) => nearPoint(v, q[i], tol));

/* ------------------- the applet's own methods, transcribed a second time */

/** PolyAdditionCanvas.Reset(): Math.round(cx + r*cos(2*pi*i/n)), same for y. */
function appletPolygon(cx, cy, n, radius) {
  const step = 6.283185307179586 / n;
  const points = [];
  for (let i = 0; i < n; i++) {
    points.push({
      x: Math.round(cx + radius * Math.cos(step * i)),
      y: Math.round(cy + radius * Math.sin(step * i)),
    });
  }
  return points;
}

/** PolyAdditionCanvas.Theta(p,q), instruction for instruction. */
function appletTheta(p, q) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  let t = dx === 0 && dy === 0 ? 0 : ay / (ax + ay);
  if (dx < 0) t = 2 - t;
  else if (dy < 0) t = 4 + t;
  return 90 * t;
}

/** PolyAdditionCanvas.Wrap(): fill Sum[0..nL*nR-1], then gift-wrap. */
function appletWrap(left, right, origin) {
  const nL = left.length, nR = right.length;
  const count = nL * nR;
  const Sum = new Array(count + 1);
  for (let i = 0; i < nL; i++) {
    for (let j = 0; j < nR; j++) {
      const p = left[i], q = right[j];
      const k = i * nR + j;
      Sum[k] = {
        x: p.x + q.x - origin.x,
        y: p.y + q.y - origin.y,
        label: "" + i + j,
      };
    }
  }
  let lowestAt = 0;
  for (let k = 1; k < count; k++) {
    const yk = Sum[k].y, ylow = Sum[lowestAt].y;
    if (yk < ylow || (yk === ylow && Sum[k].x > Sum[lowestAt].x)) lowestAt = k;
  }
  Sum[count] = Sum[lowestAt];
  let top = -1;
  let lowAngle = 0;
  let chosen;
  do {
    top++;
    const tmp = Sum[top];
    Sum[top] = Sum[lowestAt];
    Sum[lowestAt] = tmp;
    lowestAt = count;
    const lastAngle = lowAngle;
    lowAngle = 360;
    for (let j = top + 1; j <= count; j++) {
      const angle = appletTheta(Sum[top], Sum[j]);
      if (angle > lastAngle || (top > 0 && angle !== appletTheta(Sum[top - 1], Sum[top]))) {
        if (angle < lowAngle) {
          lowestAt = j;
          lowAngle = angle;
        }
      }
    }
    chosen = lowestAt;
  } while (chosen !== count && top < count);
  return Sum.slice(0, top + 1);
}

/** MakeCentral(): Poly2[i] = (2*O.x - x, 2*O.y - y). */
function appletMirror(points, o) {
  return points.map((p) => ({ x: 2 * o.x - p.x, y: 2 * o.y - p.y }));
}

/** Independent convex hull of the sums, for measuring the Wrap quirk only. */
function trueHull(points) {
  const pts = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const p of pts) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/* ---------------------------------------------- 1. opening state and moves */

{
  const s = C.start({});
  equal("opening side counts are 3 and 4", [s.nLeft, s.nRight], [3, 4]);
  check("opening Left has three corners", s.left.length === 3);
  check("opening Right has four corners", s.right.length === 4);
  check("opening origin is the board centre", s.origin.x === W / 2 && s.origin.y === H / 2);
  check("opening checkboxes are all off", !s.labels && !s.central && !s.supporting);
  check("opening state has not been explored", C.result(s) === null && s.moves === 0);
  check("supporting lines are not drawn until asked", C.compute(s).support.length === 0);
  const g = C.compute(s);
  check("opening has all 12 pairwise sums", g.sums.length === 12);
  check("a red corner always names one corner of each addend",
    g.hull.every((p) => /^\d\d$/.test(p.label)));
}

{
  check("side counts below 3 clamp to 3", C.sides(2, 4) === 3);
  check("side counts above 9 clamp to 9", C.sides(10, 4) === 9);
  check("side counts round to a whole number", C.sides(5.6, 3) === 6);
  check("a missing side count keeps its default", C.sides(undefined, 7) === 7);
  check("the applet's scrollbar top is 9, not 10",
    C.start({ nLeft: 10, nRight: 12 }).nLeft === 9 && C.start({ nLeft: 10, nRight: 12 }).nRight === 9);
  const s = C.start({ nLeft: 3, nRight: 4 });
  const left = C.move(s, { type: "count", side: "left", n: 9 });
  const right = C.move(s, { type: "count", side: "right", n: 9 });
  check("changing Left rebuilds both polygons at nine sides",
    left.nLeft === 9 && left.left.length === 9 && left.right.length === 4 && left.moves === 1);
  check("changing Right rebuilds both polygons at nine sides",
    right.nRight === 9 && right.right.length === 9 && right.left.length === 3);
  check("the origin survives a Reset", left.origin.x === s.origin.x && left.origin.y === s.origin.y);
  check("Reset is allowed and finishes exploration",
    C.result(C.move(s, { type: "reset" })) === "done");
  check("an unknown move is ignored", C.move(s, { type: "nonsense" }) === null);
  check("a non-finite point is ignored",
    C.move(s, { type: "point", which: "O", point: { x: NaN, y: 3 } }) === null);
  check("a point outside the board is clamped, not lost",
    C.move(s, { type: "point", which: "O", point: { x: -50, y: 999 } }).origin.x === EDGE);
}

{
  const s = C.start({});
  const central = C.move(s, { type: "central", value: true });
  check("central mode replaces Right by the mirror of Left",
    nearList(central.right, C.reflect(central.left, central.origin)));
  check("central mode refuses Right drags and the Right scroll",
    C.move(central, { type: "point", which: "R0", point: { x: 100, y: 100 } }) === null &&
    C.move(central, { type: "count", side: "right", n: 6 }) === null);
  const back = C.move(central, { type: "central", value: false });
  check("switching central mode off restores the saved Right", nearList(back.right, s.right));
  const moved = C.move(central, { type: "point", which: "L0", point: { x: 123, y: 45 } });
  check("dragging Left while central moves its mirror too",
    nearList(moved.right, C.reflect(moved.left, moved.origin)));
  check("turning labels on is a move", C.result(C.move(s, { type: "labels", value: true })) === "done");
  check("turning supporting lines on draws six lines",
    C.compute(C.move(s, { type: "supporting", value: true })).support.length === 6);
  check("support directions are perpendicular to the cursor vector",
    C.compute(C.move(s, { type: "supporting", value: true })).support.every((line) => {
      const n = C.sub(s.origin, s.pointer), d = line.dir;
      return near(n.x * d.x + n.y * d.y, 0);
    }));
}

/* ------------------------------- 2. every case against the bytecode again */

{
  for (let n = C.MIN_SIDES; n <= C.MAX_SIDES; n++) {
    check("Reset polynomial " + n + " matches the bytecode",
      nearList(C.polygon(W / 5, H / 2, n, R), appletPolygon(W / 5, H / 2, n, R)) &&
      nearList(C.polygon(4 * W / 5, H / 2, n, R), appletPolygon(4 * W / 5, H / 2, n, R)));
  }
  let combos = 0;
  for (let nl = C.MIN_SIDES; nl <= C.MAX_SIDES; nl++) {
    for (let nr = C.MIN_SIDES; nr <= C.MAX_SIDES; nr++) {
      combos++;
      const s = C.start({ nLeft: nl, nRight: nr });
      const expected = appletWrap(s.left, s.right, s.origin);
      const got = C.compute(s).hull;
      check(`Wrap matches the applet at ${nl}+${nr} sides`,
        got.length === expected.length && got.every((p, i) =>
          nearPoint(p, expected[i]) && p.label === expected[i].label));
      const mirrorState = C.start({ nLeft: nl, nRight: nr, central: true });
      const mirrored = appletWrap(mirrorState.left, appletMirror(mirrorState.left, mirrorState.origin),
        mirrorState.origin);
      const gotMirror = C.compute(mirrorState).hull;
      check(`Central Wrap matches the applet at ${nl}+${nr} sides`,
        gotMirror.length === mirrored.length && gotMirror.every((p, i) =>
          nearPoint(p, mirrored[i]) && p.label === mirrored[i].label));
    }
  }
  check("all 49 side-count pairs were compared", combos === 49);

  let random = 0;
  for (let t = 0; t < 3000; t++) {
    const nl = 3 + Math.floor(next() * 7), nr = 3 + Math.floor(next() * 7);
    const origin = { x: rnd(EDGE, W - EDGE), y: rnd(EDGE, H - EDGE) };
    const left = [];
    const right = [];
    for (let i = 0; i < nl; i++) left.push({ x: rnd(EDGE, W - EDGE), y: rnd(EDGE, H - EDGE) });
    for (let j = 0; j < nr; j++) right.push({ x: rnd(EDGE, W - EDGE), y: rnd(EDGE, H - EDGE) });
    const central = next() < 0.4;
    const s = C.start({ left, right, origin, central });
    const rhs = central ? appletMirror(left, origin) : right;
    const expected = appletWrap(left, rhs, origin);
    const got = C.compute(s).hull;
    if (got.length !== expected.length || got.some((p, i) =>
      !nearPoint(p, expected[i]) || p.label !== expected[i].label)) {
      check("random picture " + t + " matches the applet's Wrap", false,
        JSON.stringify({ nl, nr, central, got: got.map((p) => p.label), expected: expected.map((p) => p.label) }));
      break;
    }
    random++;
  }
  check("3,000 random pictures (including reflections) match the bytecode", random === 3000);
}

/* ------------------------------------------------------ 3. the page's claims */

{
  // "to find the Minkowski sum ... all possible sums of a point from one set
  // and a point from the other" and "each such vertex is always related to
  // one vertex of one polygon and one vertex of the other".
  let corners = 0, pairs = 0;
  for (let nl = 3; nl <= 9; nl++) {
    for (let nr = 3; nr <= 9; nr++) {
      for (const central of [false, true]) {
        const s = C.start({ nLeft: nl, nRight: nr, central });
        const g = C.compute(s);
        const m = g.right.length;               // central mode mirrors Left
        pairs += g.sums.length;
        check(`all ${nl}*${m} sums exist at ${nl}+${nr} (central ${central})`,
          g.sums.length === nl * m &&
          g.sums.every((p, k) => nearPoint(p, {
            x: s.left[Math.floor(k / m)].x + g.right[k % m].x - s.origin.x,
            y: s.left[Math.floor(k / m)].y + g.right[k % m].y - s.origin.y,
          })));
        const labels = new Set(g.hull.map((p) => p.label));
        check(`every drawn corner is a distinct pair at ${nl}+${nr} (central ${central})`,
          labels.size === g.hull.length && g.hull.every((p) => {
            const i = Number(p.label[0]), j = Number(p.label.slice(1));
            return i >= 0 && i < nl && j >= 0 && j < m && nearPoint(p, {
              x: s.left[i].x + g.right[j].x - s.origin.x,
              y: s.left[i].y + g.right[j].y - s.origin.y,
            });
          }));
        corners += g.hull.length;
      }
    }
  }
  const plainSums = 42 * 42, mirrorSums = 7 * (3 * 3 + 4 * 4 + 5 * 5 + 6 * 6 + 7 * 7 + 8 * 8 + 9 * 9);
  check("the pair audit covered thousands of sums", pairs === plainSums + mirrorSums);
  check("labels put the left index first", (() => {
    const s = C.start({ nLeft: 3, nRight: 4 });
    return C.compute(s).sums.every((p, k) => {
      const i = Math.floor(k / 4), j = k % 4;
      return p.label === "" + i + j;
    });
  })());
  check("the pair audit found drawn corners", corners > 0);
}

{
  // "If the origin is translated from O to O', the sum of two sets is
  // translated by the same distance, but in the opposite direction."
  let tested = 0;
  for (let t = 0; t < 400; t++) {
    const s = C.start({ nLeft: 3 + Math.floor(next() * 7), nRight: 3 + Math.floor(next() * 7) });
    const d = { x: rnd(-40, 40), y: rnd(-40, 40) };
    const moved = C.move(s, { type: "point", which: "O", point: {
      x: s.origin.x + d.x, y: s.origin.y + d.y,
    } });
    const before = C.compute(s), after = C.compute(moved);
    check(`origin shift ${t} moves every sum by -d, keeping its shape`,
      before.sums.length === after.sums.length && before.sums.every((p, k) =>
        nearPoint(after.sums[k], { x: p.x - d.x, y: p.y - d.y }, 1e-8)) &&
      before.hull.length === after.hull.length && before.hull.every((p, k) =>
        nearPoint(after.hull[k], { x: p.x - d.x, y: p.y - d.y }, 1e-8)) &&
      after.left.every((p, k) => nearPoint(p, before.left[k])));
    tested++;
  }
  check("the origin claim was tested on 400 shifts", tested === 400);
}

{
  // The Mathematical claim behind Central symmetry: P + (-P) is symmetric
  // about O. The port keeps the applet's Wrap, which only visits part of
  // that boundary; the underlying sums are symmetric nevertheless.
  let symmetricSums = 0;
  for (let n = 3; n <= 9; n++) {
    const s = C.start({ nLeft: n, nRight: n, central: true });
    const sums = C.compute(s).sums;
    const keys = new Set(sums.map((p) => Math.round(p.x) + ":" + Math.round(p.y)));
    check(`P + (-P) is symmetric about O for n=${n}`, sums.every((p) =>
      keys.has(Math.round(2 * s.origin.x - p.x) + ":" + Math.round(2 * s.origin.y - p.y))));
    symmetricSums++;
  }
  check("seven central polygons were measured", symmetricSums === 7);

  // Measured quirk: Theta uses |dy|/(|dx|+|dy|), which puts upper-left and
  // lower-left directions in the same range. The true hull of a convex pair
  // has nL+nR corners; Wrap can draw fewer, so the red outline is not always
  // the whole Minkowski boundary. The test asserts the quirk exists and that
  // the port reproduces it, rather than silently "fixing" the applet.
  let short = 0, examples = 0;
  for (let nl = 3; nl <= 9; nl++) {
    for (let nr = 3; nr <= 9; nr++) {
      const s = C.start({ nLeft: nl, nRight: nr });
      const g = C.compute(s);
      const allSums = g.sums.map((p) => ({ x: p.x, y: p.y }));
      const exact = trueHull(allSums).length;
      if (g.hull.length < exact) short++;
      if (g.hull.length === exact) examples++;
    }
  }
  check("the applet's Wrap can skip corners (quirk confirmed)", short > 0 && examples > 0,
    `${short} of 49 pairs skipped corners`);
  const sample = C.start({ nLeft: 3, nRight: 4 });
  check("the default 3+4 outline also shows the quirk",
    C.compute(sample).hull.length < trueHull(C.compute(sample).sums).length);
}

done("poly-addition");
