#!/usr/bin/env node
"use strict";

/*
 * Logic test for star-and-circle/star-and-circle-core.js.
 *
 *   node porting/check-star-and-circle.mjs
 *
 * A second transcription of the applet's Draw() (with the GeoSDoub methods it
 * calls, straight from the bytecode) is compared with the core over thousands
 * of random pentagons, convex and not. Every claim of the page is then tested:
 * the five triangles, the extended pentagon, the two common points of
 * neighbouring circles, the circle through the five other points, Miquel's
 * point of each four-line, Clifford's circle and the argument that reduces the
 * statement to it. Degenerate figures are swept exhaustively on a small grid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("star-and-circle/star-and-circle-core.js", "StarAndCircleCore");
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mod = (i) => ((i % 5) + 5) % 5;
const state = (points) => ({ points, explored: false });

/* --------------------------------------------- the applet, a second time */

function intersectLines(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const nx = b1 * c2 - b2 * c1, ny = c1 * a2 - c2 * a1, det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: nx / det, y: ny / det };
}
function circumcenter(a, b, c) {
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const n = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const m2 = { x: m.x + (b.y - a.y), y: m.y - (b.x - a.x) };
  const n2 = { x: n.x + (c.y - b.y), y: n.y - (c.x - b.x) };
  return intersectLines(m, m2, n, n2);
}
function getCircle(a, b, c) {
  const o = circumcenter(a, b, c);
  return { x: o.x, y: o.y, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
}
/* IntersectCirclesX; IntersectCirclesY is the same with x and y exchanged. */
function circlesX(p, q) {
  const m = -(p.y - q.y) / (p.x - q.x);
  const k = (p.x * p.x - q.x * q.x + p.y * p.y - q.y * q.y - p.r * p.r + q.r * q.r) / 2 / (p.x - q.x);
  const e = k - p.x;
  const A = m * m + 1, B = m * e - p.y, Cc = e * e + p.y * p.y - p.r * p.r;
  const D = B * B - A * Cc;
  if (D < 0) return null;
  const y1 = (-B + Math.sqrt(D)) / A, y2 = (-B - Math.sqrt(D)) / A;
  return [{ x: m * y1 + k, y: y1 }, { x: m * y2 + k, y: y2 }];
}
const swap = (c) => ({ x: c.y, y: c.x, r: c.r });
function circles(p, q) {
  if (Math.abs(p.x - q.x) > 1) return circlesX(p, q);
  if (Math.abs(p.y - q.y) > 1) {
    const out = circlesX(swap(p), swap(q));
    return out && out.map((s) => ({ x: s.y, y: s.x }));
  }
  return [{ x: p.x, y: p.y }, { x: p.x, y: p.y }];
}
function applet(P) {
  const circle = [], corner = [], X = [];
  for (let i = 0; i < 5; i++) {
    const l6 = (i - 1 + 5) % 5, l7 = (i + 1) % 5, l8 = (i - 2 + 5) % 5, l9 = (i + 2) % 5;
    const u = intersectLines(P[l6], P[l7], P[i], P[l8]);
    corner[i] = intersectLines(P[l6], P[l7], P[i], P[l9]);
    circle[i] = getCircle(P[i], u, corner[i]);
  }
  for (let i = 0; i < 5; i++) {
    const both = circles(circle[i], circle[(i + 1) % 5]);
    X[i] = both ? (dist(both[0], corner[i]) < 1 ? both[1] : both[0]) : null;
  }
  const six = X[0] && X[1] && X[3] ? getCircle(X[0], X[1], X[3]) : null;
  return { circle, corner, X, six };
}

/* ----------------------------------------------------------- generators */

const random = rng(20261205);
const anywhere = () => ({ x: 10 + random() * 460, y: 10 + random() * 420 });
const nearRegular = (wobble) => C.initialPoints().map((p) =>
  C.clampPoint({ x: p.x + (random() - 0.5) * wobble, y: p.y + (random() - 0.5) * wobble }));

/** Far from every degeneracy, so that floating comparisons mean something. */
function healthy(P) {
  const g = C.geometry(state(P));
  if (g.six.kind !== "circle" || g.six.circle.r > 2000) return false;
  if (g.circles.some((c) => !c || c.r < 4 || c.r > 3000)) return false;
  for (let i = 0; i < 5; i++) {
    if (dist(g.others[i], g.inner[i]) < 4) return false;
    if (dist(g.inner[i], g.inner[mod(i + 1)]) < 4) return false;
    if (dist(g.circles[i].c, g.circles[mod(i + 1)].c) < 3) return false;
  }
  // the applet gives up on a sixth circle through three almost equal points
  const [a, b, c] = [g.others[0], g.others[1], g.others[3]];
  return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) > 4;
}

/* ------------------------------------------------------------ 1. start */

{
  const P = C.initialPoints();
  equal("radius is min(width, height) / 3 in whole units", C.RADIUS, 146);
  check("tip 0 points right, as in the applet", Math.abs(P[0].x - 386) < 1e-9 && Math.abs(P[0].y - 220) < 1e-9);
  check("five tips on one circle", P.every((p) => Math.abs(dist(p, { x: 240, y: 220 }) - 146) < 1e-9));
  check("tips go round in fifths", P.every((p, i) => Math.abs(dist(p, P[mod(i + 1)]) - 2 * 146 * Math.sin(Math.PI / 5)) < 1e-9));
  const s = C.start();
  check("a new picture is not finished", C.result(s) === null);
  check("moving a tip finishes the exploration", C.result(C.movePoint(s, 0, { x: 300, y: 200 })) === "done");
  check("a move that moves nothing does not", C.result(C.movePoint(s, 0, s.points[0])) === null);
  check("bad moves are refused", [-1, 5, 1.5].every((i) => C.movePoint(s, i, { x: 1, y: 1 }) === null)
    && C.movePoint(s, 0, { x: NaN, y: 1 }) === null);
  const c = C.movePoint(s, 2, { x: -100, y: 9000 }).points[2];
  equal("tips stay on the board", c, { x: 10, y: 430 });
  check("moving does not change the old position", dist(s.points[2], P[2]) === 0);
  check("the start is a common star", C.geometry(s).common);
  equal("start status", C.describe(s), "All five new points lie on one circle.");
}

/* --------------------------------------- 2. the core against the applet */

{
  let cases = 0, bad = 0, worst = 0, missing = 0, nonCommon = 0;
  for (let n = 0; n < 60000; n++) {
    const P = n % 2 ? nearRegular(20 + random() * 160) : Array.from({ length: 5 }, anywhere);
    if (!healthy(P)) continue;
    const g = C.geometry(state(P)), a = applet(P);
    if (a.X.some((x) => !x || !Number.isFinite(x.x)) || !a.six) { missing++; continue; }
    cases++;
    if (!g.common) nonCommon++;
    let err = 0;
    for (let i = 0; i < 5; i++) {
      err = Math.max(err, dist(g.inner[i], a.corner[i]), dist(g.others[i], a.X[i]),
        dist(g.circles[i].c, a.circle[i]), Math.abs(g.circles[i].r - a.circle[i].r));
    }
    err = Math.max(err, dist(g.six.circle.c, a.six), Math.abs(g.six.circle.r - a.six.r));
    worst = Math.max(worst, err);
    if (err > 1e-3) bad++;
  }
  check("thousands of figures compared", cases > 8000, String(cases));
  check("non-convex figures among them", nonCommon > 1000, String(nonCommon));
  check("corners, circles, new points and sixth circle all agree", bad === 0, `${bad} of ${cases}, worst ${worst}`);
  check("the applet found every point the core did", missing === 0, String(missing));
}

/* --------------------------------- tip triangle i has sides on lines i-1, i, i+1 */

{
  const P = C.initialPoints(), g = C.geometry(state(P));
  const on = (p, k) => {
    const a = P[mod(k - 1)], b = P[mod(k + 1)];
    return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) < 1e-6;
  };
  check("tip triangles and star lines are numbered as assumed", [0, 1, 2, 3, 4].every((i) => {
    const u = g.inner[mod(i - 1)], v = g.inner[i];
    return on(u, i) && on(v, i) && on(P[i], i - 1) && on(u, i - 1) && on(P[i], i + 1) && on(v, i + 1);
  }));
}

/* The applet's own limit: its line intersection gives up when the
 * determinant is under 1, so a small sliver loses its circle there. */
{
  const u = { x: 225.17, y: 280.30 }, v = { x: 225.20, y: 280.31 }, p = { x: 237.16, y: 279.72 };
  check("applet loses a sliver's circle", Number.isNaN(getCircle(p, u, v).x));
  check("the core still draws it", C.circumcircle(p, u, v) !== null);
}

/* ------------------------------------------------ 3. the page's claims */

{
  let n = 0, onTri = 0, two = 0, five = 0, four = 0, quad = 0, reduce = 0, area = 0, inside = 0;
  while (n < 4000) {
    const P = n % 2 ? nearRegular(100) : Array.from({ length: 5 }, anywhere);
    if (!healthy(P)) continue;
    n++;
    const g = C.geometry(state(P));
    // each tip triangle is inscribed in its circle
    if (g.circles.every((c, i) => [P[i], g.inner[mod(i - 1)], g.inner[i]]
      .every((p) => Math.abs(dist(p, c.c) - c.r) < 1e-6 * c.r))) onTri++;
    // neighbours meet at the pentagon corner and exactly one other point
    if (g.others.every((x, i) => dist(x, g.inner[i]) > 1 && [g.circles[i], g.circles[mod(i + 1)]]
      .every((c) => Math.abs(dist(x, c.c) - c.r) < 1e-6 * c.r && Math.abs(dist(g.inner[i], c.c) - c.r) < 1e-6 * c.r))) two++;
    // the five other points lie on one circle
    if (g.six.residual < 1e-6 * g.six.circle.r) five++;
    // four lines: leave out one line of the star and take all four triangles
    let allFour = true, adjacent = true;
    for (let i = 0; i < 5; i++) {
      // line k joins tips k-1 and k+1
      const L = (k) => [P[mod(k - 1)], P[mod(k + 1)]];
      const tri = (k) => new Set([mod(k - 1), mod(k), mod(k + 1)]); // sides of tip triangle k
      const used = new Set([...tri(i), ...tri(i + 1)]);
      if (used.size !== 4) adjacent = false;
      const lines = [...used];
      for (let skip = 0; skip < 4; skip++) {
        const [a, b, c] = lines.filter((_, j) => j !== skip).map(L);
        const v = [C.intersect(...a, ...b), C.intersect(...b, ...c), C.intersect(...c, ...a)];
        if (v.some((p) => !p)) continue;
        const cc = C.circumcircle(...v);
        if (!cc) continue;
        if (Math.abs(dist(g.others[i], cc.c) - cc.r) > 1e-5 * Math.max(cc.r, 1)) allFour = false;
      }
    }
    if (allFour) four++;
    if (adjacent) quad++;
    // the five left-out lines are all different: the five Miquel points of the 5-line
    const omitted = new Set();
    for (let i = 0; i < 5; i++) {
      const tri = (k) => [mod(k - 1), mod(k), mod(k + 1)];
      const used = new Set([...tri(i), ...tri(i + 1)]);
      omitted.add([0, 1, 2, 3, 4].find((k) => !used.has(k)));
    }
    if (omitted.size === 5) reduce++;
    if (g.common) {
      area++;
      // in a common star every corner lies inside both sides that make it
      if (g.inner.every((v, i) => [[mod(i - 1), mod(i + 1)], [i, mod(i + 2)]].every(([a, b]) => {
        const t = ((v.x - P[a].x) * (P[b].x - P[a].x) + (v.y - P[a].y) * (P[b].y - P[a].y)) / dist(P[a], P[b]) ** 2;
        return t > 0 && t < 1;
      })) && C.starLines(state(P), g).every((l) => l.extensions.length === 0)) inside++;
    }
  }
  check("claim: each of the five triangles is inscribed in a circle", onTri === n, `${onTri}/${n}`);
  check("claim: neighbouring circles meet at a corner and one other point", two === n, `${two}/${n}`);
  check("claim: the five other points lie on a circle", five === n, `${five}/${n}`);
  check("claim: two neighbouring tip triangles use exactly four of the five lines", quad === n);
  check("claim: the other point is on all four circles of that four-line (Miquel's point)", four === n, `${four}/${n}`);
  check("claim: the five other points are the Miquel points of the five four-lines", reduce === n);
  check("claim: a common star has five triangles round a pentagon", area > 1000 && inside === area, `${inside}/${area}`);
}

/* The page: "it could be built starting with a pentagon whose sides are
 * extended". True for some convex pentagons only. */
{
  const meet = (Q) => {
    // for each side k, do the extensions of sides k-1 and k+1 meet beyond it?
    let good = 0;
    for (let k = 0; k < 5; k++) {
      const a = Q[mod(k - 1)], b = Q[k], c = Q[mod(k + 2)], d = Q[mod(k + 1)];
      const p = C.intersect(a, b, c, d);
      if (!p) continue;
      const t = (u, v) => ((p.x - u.x) * (v.x - u.x) + (p.y - u.y) * (v.y - u.y)) / dist(u, v) ** 2;
      if (t(a, b) > 1 && t(c, d) > 1) good++;
    }
    return good;
  };
  const regular = C.initialPoints();
  equal("a regular pentagon's sides extend to a star", meet(regular), 5);
  const nicked = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 80 }, { x: 80, y: 100 }, { x: 0, y: 100 }];
  check("claim needs a condition: a square with a corner nicked off does not", meet(nicked) < 5, String(meet(nicked)));
  let agree = true;
  for (let n = 0; n < 3000; n++) {
    const angles = Array.from({ length: 5 }, () => random() * 2 * Math.PI).sort((x, y) => x - y);
    const Q = angles.map((t) => ({ x: 200 * Math.cos(t), y: 150 * Math.sin(t) }));
    const ext = [0, 1, 2, 3, 4].map((i) => {
      const a = Q[mod(i - 1)], b = Q[i], c = Q[mod(i + 1)];
      return Math.abs(Math.atan2((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x),
        (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)));
    });
    const sums = ext.map((e, i) => e + ext[mod(i + 1)]);
    if (sums.some((s) => Math.abs(s - Math.PI) < 1e-3)) continue;
    if ((meet(Q) === 5) !== sums.every((s) => s < Math.PI)) agree = false;
  }
  check("it works exactly when neighbouring turns add to less than 180 degrees", agree);
}

/* ------------------------------------------------- 4. the special cases */

/** Tips made by five lines: line k holds tips k-1 and k+1. */
function fromLines(line) {
  return [0, 1, 2, 3, 4].map((i) => {
    const a = line(mod(i - 1)), b = line(mod(i + 1));
    return C.intersect(a[0], a[1], b[0], b[1]);
  });
}
{
  // five tangents to a parabola: every four-line has the focus as Miquel point
  const f = { x: 240, y: 220 }, p = 40;
  const tangent = (t) => [{ x: f.x + 2 * p * t, y: f.y + p - p * t * t }, { x: f.x + 2 * p * t + 100, y: f.y + p - p * t * t - 100 * t }];
  // y = focus + p - (x - fx)^2/(4p): touch at x = 2pt, slope -t
  const slopes = [-1.3, -0.5, 0.2, 0.9, 1.7];
  const P = fromLines((k) => tangent(slopes[k]));
  const g = C.geometry(state(P));
  check("five tangents to one parabola: all five points are its focus",
    g.others.every((x) => x && dist(x, f) < 1e-6), JSON.stringify(g.others));
  equal("and the core calls that a single point", g.six.kind, "point");
  check("status says so", C.describe(state(P)).startsWith("All five new points have landed on one spot"));
}
{
  // the sixth circle can open out into a straight line: find a sign change
  const base = C.initialPoints();
  const at = (s) => C.geometry(state(base.map((q, i) => (i === 0 ? s : q))));
  const bend = (s) => {
    const X = at(s).others;
    if (X.some((x) => !x)) return NaN;
    const [a, b, c] = [X[0], X[1], X[3]];
    return ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  };
  let found = null;
  for (let n = 0; n < 20000 && !found; n++) {
    let lo = anywhere(), hi = anywhere();
    if (!(bend(lo) * bend(hi) < 0)) continue;
    for (let k = 0; k < 80; k++) {
      const mid = { x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2 };
      if (bend(lo) * bend(mid) <= 0) hi = mid; else lo = mid;
    }
    const g = at(lo);
    if (g.six.kind === "line" && g.six.residual < 1e-5) found = { s: lo, g };
  }
  check("some positions put the five points on a straight line", !!found);
  if (found) check("status says line", C.describe(state(base.map((q, i) => (i === 0 ? found.s : q)))).includes("straight line"));
}
{
  // every arrangement of five tips on a 3 x 3 grid: parallels, triples in
  // line, coincident tips, all of it
  const grid = [];
  for (const x of [100, 200, 300]) for (const y of [100, 200, 300]) grid.push({ x, y });
  let total = 0, bad = "", whole = 0, partial = 0, partialCount = 0, off = 0;
  const walk = (obj) => obj === null || typeof obj !== "object" ? typeof obj !== "number" || Number.isFinite(obj)
    : Object.values(obj).every(walk);
  for (let code = 0; code < 9 ** 5; code++) {
    const P = [0, 1, 2, 3, 4].map((i) => grid[Math.floor(code / 9 ** i) % 9]);
    total++;
    const s = state(P), g = C.geometry(s);
    if (!walk(g) || !walk(C.starLines(s, g))) bad = "non-finite " + code;
    const text = C.describe(s);
    if (/NaN|undefined|Infinity/.test(text)) bad = "text " + code;
    if (g.six.kind === "undetermined") {
      partial++;
      if (!text.startsWith("Only ")) bad = "claimed " + code;
      if (g.six.count > 3) partialCount++;
      if (g.six.circle) bad = "drawn " + code;
    } else {
      whole++;
      const scale = g.six.circle ? Math.max(1, g.six.circle.r) : 1;
      if (g.six.residual > 1e-6 * scale) off++;
    }
    if (new Set(P.map((q) => q.x + "," + q.y)).size < 5 && g.six.kind !== "undetermined") bad = "coincident " + code;
  }
  equal("all 59049 grid figures tried", total, 59049);
  check("no NaN anywhere, and status never claims what is missing", bad === "", bad);
  check("both whole and broken figures occur", whole > 100 && partial > 1000, `${whole} ${partial}`);
  check("a broken figure never has more than three new points", partialCount === 0, String(partialCount));
  check("every whole grid figure obeys the theorem", off === 0, String(off));
}
{
  const same = state(Array.from({ length: 5 }, () => ({ x: 50, y: 50 })));
  check("all tips on one spot", C.describe(same).includes("two tips sit on the same spot"));
  const row = state([0, 1, 2, 3, 4].map((i) => ({ x: 30 + 60 * i, y: 200 })));
  check("all tips in a line", C.geometry(row).six.count === 0 && C.describe(row).startsWith("Only none"));
  // a side parallel to the line it should cross
  const par = state([{ x: 300, y: 100 }, { x: 200, y: 50 }, { x: 100, y: 100 }, { x: 150, y: 300 }, { x: 200, y: 200 }]);
  // V0 would be line P4P1 meet line P0P2, which is level: put P4 level with P1
  par.points[4] = { x: 400, y: 50 };
  const g = C.geometry(par);
  check("parallel lines leave a corner missing", g.inner[0] === null && g.six.kind === "undetermined", JSON.stringify(g.inner));
  check("status names the parallels", C.describe(par).includes("parallel"), C.describe(par));
}
{
  // any three tips in a straight line break the figure
  let broke = 0, triples = 0;
  for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) for (let c = b + 1; c < 5; c++) {
    const P = nearRegular(40);
    P[c] = { x: 2 * P[b].x - P[a].x, y: 2 * P[b].y - P[a].y };
    triples++;
    if (C.geometry(state(P)).six.kind === "undetermined") broke++;
  }
  check("claim of this page: every triple of tips in a row loses a circle", triples === 10 && broke === 10, String(broke));
}
{
  // the other point never sits exactly on the corner in a whole figure, but
  // it can come as near as we like: report it
  let seen = false, honest = true;
  for (let n = 0; n < 200000 && !seen; n++) {
    const P = Array.from({ length: 5 }, anywhere);
    const g = C.geometry(state(P));
    if (g.six.kind !== "circle" || !g.touching.some(Boolean)) continue;
    seen = true;
    honest = C.describe(state(P)).includes("all but touch");
  }
  check("a near touch is reported", seen && honest);
  // a figure whose five points bunch within a few units
  const tight = state([{ x: 285.116, y: 358.854 }, { x: 470, y: 10 }, { x: 73.9, y: 307.8 },
    { x: 121.884, y: 134.183 }, { x: 285.116, y: 81.146 }]);
  check("a tiny sixth circle is announced", C.geometry(tight).six.circle.r < 8
    && C.describe(tight).includes("a tiny one"), C.describe(tight));
  const near = C.initialPoints();
  near[0] = { x: near[1].x + 1e-3, y: near[1].y };
  check("tips almost on one spot are announced", C.describe(state(near)).includes("almost on the same spot"),
    C.describe(state(near)));
  const s = C.start();
  check("hiding the sixth circle changes the status", C.describe(s, false).startsWith("The sixth circle is hidden"));
}

done("star-and-circle");
