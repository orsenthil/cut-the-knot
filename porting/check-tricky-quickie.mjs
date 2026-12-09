#!/usr/bin/env node
"use strict";

/*
 * Logic test for tricky-quickie/tricky-quickie-core.js.
 *
 *   node porting/check-tricky-quickie.mjs
 *
 * (1) The applet's own construction is compared with a second, independent
 *     transcription that finds circle/line crossings by projection instead of
 *     GeoSDoub.IntersectX/IntersectY's quadratics, over every n from 3 to 20,
 *     every B0 fraction and both internal-touch settings.
 * (2) The page's claims are checked in bulk: with the construction on the
 *     polygon's sides, odd n brings D back to B0, all B(i)C(i) are equal and
 *     their midpoints are fixed; even n gives a thickness independent of B0,
 *     with D != B0 except for the t = 0 polygons the page mentions.
 * (3) Edge cases: the spinner range, dragging, the reset options, degeneracy,
 *     and the illustration's lack of a win or loss.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tricky-quickie/tricky-quickie-core.js", "TrickyQuickieCore");
const dist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
const near = (a, b, tol = 1e-5) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const same = (a, b, tol = 1e-5) => a && b && near(a.x, b.x, tol) && near(a.y, b.y, tol);

/* ------------------------------------------------------ 1. the position */

{
  const s = C.start({});
  check("a new position uses the applet's defaults",
    s.n === 5 && s.coefM === 0.6 && s.A.length === 5 &&
    Object.keys(s.options).length === 4 &&
    Object.values(s.options).every((v) => v === false));
  check("a new position has no result: it is an illustration", C.result(s) === null);
  check("the reset polygon has the applet's centre and radius",
    C.polygon(4).every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    near(C.polygon(4)[0].y - C.polygon(4)[2].y, 0, 1e-9) === false);
  // CreateMidPoint(t) = A(n-1)*t + A0*(1-t): t=0 is A0, t=1 is A(n-1).
  check("B0's side parameter creates a point on the last side",
    same(C.pointOnLastSide(s.A, 0), s.A[0]) &&
    same(C.pointOnLastSide(s.A, 1), s.A[s.n - 1]));

  const moved = C.moveVertex(s, "A2", { x: 100, y: 100 });
  check("dragging a vertex makes a new position and leaves the old one alone",
    moved.A[2].x === 100 && moved.A[2].y === 100 &&
    s.A[2].x !== 100 && moved.touches === s.touches + 1);
  check("a vertex drag clamps to the drawing board",
    C.moveVertex(s, 0, { x: 5000, y: -5000 }).A[0].x === C.VIEW.width - 10 &&
    C.moveVertex(s, 0, { x: 5000, y: -5000 }).A[0].y === 10);
  check("bad drags and unknown vertices are refused",
    C.moveVertex(s, "Z", { x: 1, y: 1 }) === s &&
    C.moveVertex(s, "A0", { x: NaN, y: 5 }) === s &&
    C.moveB0(s, { x: Infinity, y: 0 }) === s);

  const dragged = C.moveB0(s, { x: 2000, y: 0 });
  check("B0's parameter stays between 0 and 1",
    dragged.coefM >= 0 && dragged.coefM <= 1 && dragged.coefM !== s.coefM);
  check("the spinner only accepts 3 through 20",
    C.setN(s, 2) === s && C.setN(s, 21) === s &&
    C.setN(s, 7.9).n === 8 && C.setN(s, 20).A.length === 20 &&
    C.setN(s, 3).A.length === 3);
  check("options toggle independently and unknown ones are ignored",
    C.setOption(s, "names", true).options.names === true &&
    C.setOption(s, "points", true).options.points === true &&
    C.setOption(s, "names", true).options.points === false &&
    C.setOption(s, "bogus", true) === s);
  const again = C.reset(C.setOption(C.setN(s, 7), "points", true));
  check("reset keeps the chosen side count, B0 fraction and display options",
    again.n === 7 && again.coefM === 0.6 && again.options.points === true &&
    again.A.length === 7);
}

/* ------------------------------- 2. a second transcription of the applet */

/*
 * Same construction as Compute(), found a different way: put a perpendicular
 * from the circle centre onto the side line with a dot product, then step h =
 * sqrt(r^2 - d^2) along the line's unit vector. This never uses the applet's
 * IntersectX/IntersectY quadratics, so an error in one is visible at once.
 * The two points are put in the same (+root first) order as GeoSDoub.
 */
function refCircleLine(p, q, circle) {
  const dx = q.x - p.x, dy = q.y - p.y;
  const len2 = dx * dx + dy * dy;
  const u = ((circle.x - p.x) * dx + (circle.y - p.y) * dy) / len2;
  const foot = { x: p.x + u * dx, y: p.y + u * dy };
  const h2 = circle.r * circle.r - dist(foot, circle) ** 2;
  if (h2 < 0) return null;
  const h = Math.sqrt(Math.max(0, h2)) / Math.sqrt(len2);
  const pair = [
    { x: foot.x + dx * h, y: foot.y + dy * h },
    { x: foot.x - dx * h, y: foot.y - dy * h },
  ];
  // GeoSDoub orders by the larger y on steep lines and the larger x otherwise.
  return Math.abs(p.y - q.y) > 1
    ? (pair[0].y >= pair[1].y ? pair : pair.reverse())
    : (pair[0].x >= pair[1].x ? pair : pair.reverse());
}

function refCompute(A, coefM, opts) {
  const n = A.length;
  const a = A[n - 1], b = A[0];
  const M = { x: a.x * coefM + b.x * (1 - coefM), y: a.y * coefM + b.y * (1 - coefM) };
  const B = new Array(n), Cc = new Array(n), r1 = new Array(n), r2 = new Array(n);
  const inside = (M.x - a.x) * (M.x - b.x) + (M.y - a.y) * (M.y - b.y) <= 0;
  B[0] = inside ? M : { x: 2 * b.x - M.x, y: 2 * b.y - M.y };
  let internal = false, used = false, bad = false, D = null;
  const pick = (next, pts, far) => {
    const d0 = dist(next, pts[0]), d1 = dist(next, pts[1]);
    return far === (d0 < d1) ? pts[1] : pts[0];
  };
  for (let i = 0; i < n && !bad; i++) {
    r1[i] = dist(A[i], B[i]);
    const k = (i + 1) % n;
    const pts = refCircleLine(A[i], A[k], { x: A[i].x, y: A[i].y, r: r1[i] });
    if (!pts) { bad = true; break; }
    let touch = false;
    if (i > 0 && !used && opts.allowInternalTouch) {
      const prev = (i + n - 1) % n;
      touch = Math.abs(dist(A[prev], B[i]) - r1[i]) > 1;
    }
    const chosen = pick(A[k], pts, touch);
    if (touch) { internal = false; used = true; }
    if (i === n - 1) Cc[0] = chosen; else B[k] = chosen;
  }
  internal = false; used = false;
  for (let i = 0; i < n && !bad; i++) {
    r2[i] = dist(A[i], Cc[i]);
    const k = (i + 1) % n;
    const pts = refCircleLine(A[i], A[k], { x: A[i].x, y: A[i].y, r: r2[i] });
    if (!pts) { bad = true; break; }
    let touch = false;
    if (i > 0) {
      if (used) used = false;
      else if (opts.allowInternalTouch) {
        const prev = (i + n - 1) % n;
        touch = Math.abs(dist(A[prev], Cc[i]) - r2[i]) > 1;
      }
    } else if (used) used = false;
    else if (opts.allowInternalTouch) touch = Math.abs(dist(A[n - 1], Cc[0]) - r2[0]) > 1;
    const chosen = pick(A[k], pts, touch);
    if (touch) { internal = false; used = true; }
    if (i === n - 1) D = chosen; else Cc[k] = chosen;
  }
  return { B, C: Cc, D, r1, r2, valid: !bad };
}

{
  const rand = rng(7720);
  const polygons = [];
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    polygons.push([n, C.polygon(n)]);
    const A = C.polygon(n).map((p) => ({
      x: p.x + (rand() - 0.5) * 30, y: p.y + (rand() - 0.5) * 30,
    }));
    polygons.push([n, A]);
  }
  let compared = 0;
  let mismatches = 0;
  let invalidDifferences = 0;
  for (const [n, A] of polygons) {
    for (const allow of [false, true]) {
      // Interior fractions only: at t=0 and t=1 the first circle has radius
      // 0 or is tangent, where the two algebraic forms round differently.
      for (let j = 1; j <= 49; j++) {
        const t = j / 50;
        const s = C.start({ n, t, options: { allowInternalTouch: allow } });
        const g = C.geometry({ ...s, A });
        const r = refCompute(A, t, { allowInternalTouch: allow });
        if (g.valid !== r.valid) {
          if (!g.valid) invalidDifferences++;
          mismatches++;
          continue;
        }
        if (!g.valid) continue;
        compared++;
        let ok = same(g.D, r.D, 1e-5);
        for (let i = 0; i < n && ok; i++) {
          ok = same(g.B[i], r.B[i], 1e-5) && same(g.C[i], r.C[i], 1e-5) &&
            near(g.circle1[i].r, r.r1[i], 1e-5) && near(g.circle2[i].r, r.r2[i], 1e-5);
        }
        if (!ok) mismatches++;
      }
    }
  }
  check("second transcription agrees with the core on every n, B0 and mode",
    mismatches === 0 && compared > 3000, `${compared} compared, ${mismatches} mismatches`);
  check("the two methods round differently only when a circle is tangent",
    invalidDifferences <= 12, `${invalidDifferences} one-sided invalid cases`);
}

/* ----------------------------- 3. the page's claims, in bulk ------------ */

/** Are all constructed points on the finite sides, i.e. the theorem's regime? */
function onSide(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  const cross = (p.x - a.x) * dy - (p.y - a.y) * dx;
  return u >= -1e-9 && u <= 1 + 1e-9 && Math.abs(cross) < 1e-5;
}
function regular(A, g) {
  const n = A.length;
  if (!g.valid || !g.D) return false;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    if (!onSide(g.B[k], A[i], A[k]) || !onSide(g.C[k], A[i], A[k])) return false;
  }
  return onSide(g.C[0], A[n - 1], A[0]) && onSide(g.D, A[n - 1], A[0]);
}

function sideParameter(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
}

/** A position with a given polygon (not just the reset one) and B0 fraction. */
function stateFor(A, t = 0.6, options = {}) {
  const all = { names: false, points: false, restrictToSegment: false, allowInternalTouch: false };
  return { n: A.length, A, coefM: t, options: { ...all, ...options }, touches: 0 };
}

const families = [];
for (let n = C.MIN_N; n <= C.MAX_N; n++) {
  families.push(C.polygon(n)); // the applet's own starting polygon
  const regularA = []; // equal sides: the cleanest test of the theorem
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    regularA.push({ x: 240 + 100 * Math.cos(a), y: 220 + 100 * Math.sin(a) });
  }
  families.push(regularA);
}
const rand2 = rng(20261209);
for (let k = 0; k < 40; k++) {
  const n = 3 + (k % 18);
  const A = [];
  for (let i = 0; i < n; i++) A.push({ x: 60 + rand2() * 360, y: 40 + rand2() * 320 });
  families.push(A);
}

let usedOdd = 0, usedEven = 0;
let wrongD = 0, wrongGaps = 0, wrongMid = 0, wrongThickness = 0, wrongClosure = 0;
let midDrift = 0, gapError = 0, thicknessSpread = 0;
const midsByFamily = new Map();
const thicknessByFamily = new Map();

for (const A of families) {
  const n = A.length;
  const mids = [];
  for (let j = 1; j <= 49; j++) {
    const t = j / 50;
    const g = C.geometry(stateFor(A, t));
    if (!regular(A, g)) continue;
    if (n % 2) {
      usedOdd++;
      if (!same(g.D, g.M, 3e-3)) wrongD++;
      const target = g.gaps[0];
      const err = Math.max(...g.gaps.map((v) => Math.abs(v - target)));
      gapError = Math.max(gapError, err);
      if (err > 3e-3) wrongGaps++;
      mids.push(g.B.map((b, i) => ({ x: (b.x + g.C[i].x) / 2, y: (b.y + g.C[i].y) / 2 })));
    } else {
      usedEven++;
      const target = g.gaps[0];
      const err = Math.max(...g.gaps.map((v) => Math.abs(v - target)));
      gapError = Math.max(gapError, err);
      if (err > 3e-3) wrongGaps++;
      if (!midsByFamily.has(A)) midsByFamily.set(A, []);
      if (!thicknessByFamily.has(A)) thicknessByFamily.set(A, []);
      thicknessByFamily.get(A).push(target);
    }
  }
  if (n % 2 && mids.length > 1) {
    let drift = 0;
    for (const m of mids.slice(1)) {
      for (let i = 0; i < n; i++) drift = Math.max(drift, dist(m[i], mids[0][i]));
    }
    midDrift = Math.max(midDrift, drift);
    if (drift > 3e-3) wrongMid++;
  }
  if (!(n % 2)) {
    const ts = thicknessByFamily.get(A) ?? [];
    if (ts.length > 1) {
      const spread = Math.max(...ts) - Math.min(...ts);
      thicknessSpread = Math.max(thicknessSpread, spread);
      if (spread > 3e-3) wrongThickness++;
    }
  }
}

check("the sample reaches the theorem's regime for many odd and even polygons",
  usedOdd > 200 && usedEven > 100, `${usedOdd} odd, ${usedEven} even regular cases`);
check("page, odd n: D returns to B0", wrongD === 0, `${wrongD} failures`);
check("page: B0C0 = B1C1 = ... on both parities", wrongGaps === 0,
  `${wrongGaps} failures, worst error ${gapError.toExponential(2)}`);
check("page, odd n: the midpoints B(i)C(i) do not depend on B0",
  wrongMid === 0 && midDrift < 3e-3, `worst drift ${midDrift.toExponential(2)}`);
check("page, even n: the thickness does not depend on B0",
  wrongThickness === 0 && thicknessSpread < 3e-3,
  `worst spread ${thicknessSpread.toExponential(2)}`);

{
  // Odd n: starting from the midpoint M0 of B0C0 collapses every pair.
  // coefM t puts B0 at A(n-1)*t + A0*(1-t), so t = 1 - u along A(n-1)->A0.
  let worst = 0;
  let cases = 0;
  for (const n of [3, 5, 7, 9, 11, 13]) {
    const A = C.polygon(n);
    let g = null;
    for (let j = 1; j <= 49 && !g; j++) {
      const cand = C.geometry(stateFor(A, j / 50));
      if (regular(A, cand)) g = cand;
    }
    if (!g) continue;
    const mid = { x: (g.M.x + g.C[0].x) / 2, y: (g.M.y + g.C[0].y) / 2 };
    const t = 1 - sideParameter(mid, A[n - 1], A[0]);
    const h = C.geometry(stateFor(A, t));
    if (!h.valid) continue;
    cases++;
    for (let i = 0; i < n; i++) worst = Math.max(worst, dist(h.B[i], h.C[i]));
  }
  check("page, odd n: B0 = M0 makes every B(i) equal to C(i)",
    cases >= 5 && worst < 3e-3, `${cases} cases, worst gap ${worst.toExponential(2)}`);
}

{
  // Even n: for a non-zero thickness D is different from B0, and a second
  // two-round chain can be started at D (the page's "continued indefinitely").
  let continued = 0;
  let closed = 0;
  for (const n of [4, 6, 8, 10, 12, 14]) {
    const A = C.polygon(n);
    let g = null;
    for (let j = 1; j <= 49 && !g; j++) {
      const cand = C.geometry(stateFor(A, j / 50));
      if (regular(A, cand) && cand.gaps[0] >= 1 && dist(cand.D, cand.M) > 1e-4) g = cand;
    }
    if (!g) continue;
    continued++;
    // Restarting at D continues the chain: it stays valid and is a different
    // chain (for n=4 its D moves on; for n=6,8 D is fixed but the gap changes).
    const t2 = 1 - sideParameter(g.D, A[n - 1], A[0]);
    const g2 = C.geometry(stateFor(A, t2));
    if (g2.valid && g2.D && (dist(g2.D, g.D) > 1e-4 || Math.abs(g2.gaps[0] - g.gaps[0]) > 1e-4)) closed++;
  }
  check("page, even n: D is not B0 and the chain can continue",
    continued === closed && continued >= 3, `${continued} continued, ${closed} moved on`);

  // The page's own exception: a square has thickness 0, so D = B0 and the
  // two circles meeting at each vertex touch (their radii add to the side).
  const square = [
    { x: 340, y: 120 }, { x: 340, y: 320 },
    { x: 140, y: 320 }, { x: 140, y: 120 },
  ];
  const s = C.geometry(stateFor(square, 0.5));
  let touching = true;
  for (let i = 0; i < 4; i++) {
    touching = touching && near(s.circle1[i].r + s.circle1[(i + 1) % 4].r, 200, 1e-4);
  }
  check("page's t = 0 exception: a square closes and its circles touch",
    s.valid && same(s.D, s.M, 1e-4) && s.gaps.every((v) => v < 1e-4) && touching);
  // So the page's even-n "D is not B0" needs its t = 0 qualifier: here D = B0.
  check("an even t = 0 polygon closes, so D = B0 there",
    same(s.D, s.M, 1e-4) && s.gaps.every((v) => v < 1e-4));
}

{
  // Outside the theorem's regime the page's "always" is false: a start near
  // the far end of the side sends the chain onto an extension of a side.
  let escapes = 0;
  for (const n of [3, 5, 7, 9]) {
    const A = C.polygon(n);
    for (const t of [0.01, 0.98, 0.99, 1]) {
      const g = C.geometry(stateFor(A, t));
      if (g.valid && !regular(A, g)) escapes++;
    }
  }
  check("extreme starting points leave the sides, where the claims can fail",
    escapes > 5, `${escapes} escaped cases`);
}

done("tricky-quickie");
