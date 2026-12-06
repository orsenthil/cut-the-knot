#!/usr/bin/env node
"use strict";

/*
 * Logic test for square-in-quadrilateral/square-in-quadrilateral-core.js.
 *
 *   node porting/check-square-in-quadrilateral.mjs
 *
 * 1. The core is compared with a second transcription of the applet's bytecode
 *    (init, GetPerp, GetVertex, Compute, GeoSDoub.Intersect, LineID.Mark,
 *    ShowNames) over every quadrilateral with corners on a lattice and over
 *    thousands of random ones.
 * 2. Every claim on the page is tested with exact integer arithmetic over all
 *    quadrilaterals of a 5 x 5 lattice (390625, repeated corners included).
 * 3. The extra facts the maths section states, and the port's moves and edges.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("square-in-quadrilateral/square-in-quadrilateral-core.js",
  "SquareInQuadrilateralCore");

/* ------------------------------------------------- the applet, a second time */

const pt = (x, y) => [x, y];
const mid = (a, b) => pt((a[0] + b[0]) / 2.0, (a[1] + b[1]) / 2.0);
// GetPerp(L1, L2, k): (L1.x + (L2.y - L1.y) k, L1.y - (L2.x - L1.x) k)
const getPerp = (l1, l2, k) => pt(l1[0] + (l2[1] - l1[1]) * k, l1[1] - (l2[0] - l1[0]) * k);
const getVertex = (l1, l2, k) => getPerp(mid(l1, l2), l1, k);
const sqDist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const Dist = (a, b) => Math.sqrt(sqDist(a, b));

function geoIntersect(p0, p1, p2, p3) {
  const l4 = p0[1] - p1[1];
  const l6 = p1[0] - p0[0];
  const l8 = p0[0] * p1[1] - p0[1] * p1[0];
  const l10 = p2[1] - p3[1];
  const l12 = p3[0] - p2[0];
  const l14 = p2[0] * p3[1] - p2[1] * p3[0];
  const l16 = l6 * l14 - l12 * l8;
  const l18 = l8 * l10 - l14 * l4;
  const l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1) return pt(NaN, NaN);
  return pt(l16 / l20, l18 / l20);
}

function lineID(n, a, b) {
  const dw = 4, dh = 4;
  const d = Dist(a, b);
  const l6 = (a[1] - b[1]) / d, l8 = (b[0] - a[0]) / d;
  const l10 = (a[0] - b[0]) / d, l12 = (a[1] - b[1]) / d;
  let x = (a[0] + b[0]) / 2.0, y = (a[1] + b[1]) / 2.0;
  x -= dw * Math.trunc(n / 2) * l10;
  y -= dw * Math.trunc(n / 2) * l12;
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push([pt(x + l6 * dh, y + l8 * dh), pt(x - l6 * dh, y - l8 * dh)]);
    x += l10 * dw;
    y += l12 * dw;
  }
  return out;
}

function appletCompute(A, B, Cc, D) {
  const P = getVertex(A, B, 1), Q = getVertex(B, Cc, 1);
  const R = getVertex(Cc, D, 1), S = getVertex(D, A, 1);
  return {
    P, Q, R, S,
    T: geoIntersect(P, R, Q, S),
    K: mid(P, Q), L: mid(Q, R), M: mid(R, S), N: mid(S, P),
    namePR: Dist(P, R) < 1, nameQS: Dist(Q, S) < 1,
  };
}

const toState = (q) => ({
  A: { x: q[0][0], y: q[0][1] }, B: { x: q[1][0], y: q[1][1] },
  C: { x: q[2][0], y: q[2][1] }, D: { x: q[3][0], y: q[3][1] },
});
const close = (p, a, eps = 1e-9) => Math.abs(p.x - a[0]) < eps && Math.abs(p.y - a[1]) < eps;
const allFinite = (v) =>
  typeof v === "number" ? Number.isFinite(v)
    : v && typeof v === "object" ? Object.values(v).every(allFinite) : true;

/** null, or the first thing in which the core differs from the transcription. */
function differ(q) {
  const s = toState(q);
  const d = C.compute(s);
  const a = appletCompute(...q);
  if (![a.P, a.Q, a.R, a.S].every((v, i) => close(d.apexes[i], v))) return "apexes";
  if (![a.K, a.L, a.M, a.N].every((v, i) => close(d.mids[i], v))) return "midpoints";
  if (d.nearPR !== a.namePR || d.nearQS !== a.nameQS) return "joint names";
  const t = C.intersect(...[a.P, a.R, a.Q, a.S].map((v) => ({ x: v[0], y: v[1] })));
  if ((t === null) !== Number.isNaN(a.T[0])) return "intersection exists";
  if (t && !close(t, a.T, 1e-6)) return "intersection";
  if (d.T) {
    if (!close(d.T, a.T, 1e-6)) return "T";
    const pairs = [[1, a.P, a.K], [1, a.Q, a.K], [2, a.Q, a.L], [2, a.R, a.L],
      [3, a.R, a.M], [3, a.S, a.M], [4, a.S, a.N], [4, a.P, a.N]];
    for (const [n, u, v] of pairs) {
      const mine = C.ticks(n, { x: u[0], y: u[1] }, { x: v[0], y: v[1] });
      if (Dist(u, v) <= C.ZERO) { if (mine.length) return "ticks on nothing"; continue; }
      const theirs = lineID(n, u, v);
      if (mine.length !== n) return "tick count";
      if (!theirs.every((seg, i) => close(mine[i][0], seg[0]) && close(mine[i][1], seg[1]))) {
        return "ticks";
      }
    }
    if (!allFinite(C.cornerMarks(d.T, d.apexes))) return "right-angle marks";
  }
  if (!allFinite(d)) return "a number that is not finite";
  return null;
}

/* ---------------------------------------------------- 1. core against applet */

{
  const W = C.WIDTH, H = C.HEIGHT;
  const r = Math.trunc(Math.min(W, H) / 3), cx = W / 2.0, cy = H / 2.0 + 20.0;
  const angles = { A: 0.1, D: 1.727875959474386, C: 4.1887902047863905, B: 5.235987755982989 };
  const s = C.start();
  check("the opening corners are the applet's", C.NAMES.every((n) =>
    close(s[n], pt(cx + r * Math.cos(angles[n]), cy + r * Math.sin(angles[n])))));
  equal("radius 83 on the 400 x 250 canvas", r, 83);
  equal("hint off, names on, not yet explored", [s.showHint, s.showNames, s.explored, C.result(s)],
    [false, true, false, null]);
  const d = C.compute(s);
  check("opening: triangles outward, everything on the board",
    d.shape === "outward" && !d.cut && !d.collapsed);
  check("opening picture agrees with the applet", differ(C.NAMES.map((n) => [s[n].x, s[n].y])) === null);
}

{
  // Every quadrilateral with corners on a 4 x 4 lattice of step 40.
  const grid = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) grid.push(pt(100 + 40 * i, 60 + 40 * j));
  let bad = null, n = 0;
  for (const a of grid) for (const b of grid) for (const c of grid) for (const e of grid) {
    n++;
    bad = bad || differ([a, b, c, e]);
  }
  check(`core equals the applet on ${n} lattice quadrilaterals`, bad === null, bad);
}

{
  // Tiny lattice: the under-one-unit cases the applet names jointly.
  const grid = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) grid.push(pt(i, j));
  let bad = null, near = 0, nearOnly = 0;
  for (const a of grid) for (const b of grid) for (const c of grid) for (const e of grid) {
    const q = [a, b, c, e];
    bad = bad || differ(q);
    const d = C.compute(toState(q));
    if (d.nearPR) near++;
    if (d.nearPR && !d.collapsed) nearOnly++;
    if (d.nearPR !== d.nearQS) bad = bad || "P, R without Q, S";
  }
  check("core equals the applet on a unit lattice, near misses included", bad === null, bad);
  check("some are exact collapses and some only near misses", near > nearOnly && nearOnly > 0);
}

{
  const random = rng(7);
  let bad = null;
  for (let i = 0; i < 20000; i++) {
    const q = [0, 1, 2, 3].map(() => pt(random() * 400, random() * 300 - 25));
    if (i % 5 === 1) q[1] = q[0].slice();
    if (i % 5 === 2) q[3] = q[1].slice();
    if (i % 5 === 3) { q[2] = mid(q[0], q[1]); q[3] = mid(q[2], q[1]); }   // collinear
    if (i % 5 === 4) q[3] = pt(q[0][0] + random() * 1e-3, q[0][1]);          // sliver
    bad = bad || differ(q);
  }
  check("core equals the applet on 20000 random and degenerate quadrilaterals", bad === null, bad);
}

/* ----------------------------------------- 2. the page's claims, exactly */

// Corners on 0..4, scaled by 4 so that apexes and midpoints stay integers.
const lattice = [];
for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) lattice.push(pt(4 * i, 4 * j));
const sub = (a, b) => pt(a[0] - b[0], a[1] - b[1]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const quarter = (a) => pt(-a[1], a[0]);              // times i
const eachQuad = (f) => {
  for (const a of lattice) for (const b of lattice) for (const c of lattice) for (const e of lattice) {
    f(a, b, c, e);
  }
};
const strictlyConvex = (q) => {
  const s = [0, 1, 2, 3].map((i) => Math.sign(cross(sub(q[(i + 1) % 4], q[i]),
    sub(q[(i + 2) % 4], q[(i + 1) % 4]))));
  return s[0] !== 0 && s.every((v) => v === s[0]) ? s[0] : 0;
};

{
  const fail = {};
  const mark = (k, ok) => { if (!ok) fail[k] = (fail[k] || 0) + 1; };
  let total = 0, convexOut = 0, convexIn = 0, convexCollapse = 0, otherCollapse = 0;
  let mixedNotSquare = 0;
  eachQuad((A, B, Cc, D) => {
    total++;
    const q = [A, B, Cc, D];
    const { P, Q, R, S, K, L, M, N } = appletCompute(A, B, Cc, D);
    [P, Q, R, S].forEach((v, i) => {
      const u = q[i], w = q[(i + 1) % 4];
      mark("right angle at the apex", dot(sub(u, v), sub(w, v)) === 0);
      mark("apex equidistant", sqDist(u, v) === sqDist(w, v));
      mark("same hand", cross(sub(w, u), sub(v, u)) >= 0);
    });
    const PR = sub(R, P), QS = sub(S, Q);
    mark("Van Aubel: QS is PR turned a quarter", same(QS, quarter(PR)) || same(QS, pt(PR[1], -PR[0])));
    const side = [sub(L, K), sub(M, L), sub(N, M), sub(K, N)];
    for (let i = 0; i < 4; i++) {
      mark("KLMN equal sides", dot(side[i], side[i]) === dot(side[0], side[0]));
      mark("KLMN right angles", dot(side[i], side[(i + 1) % 4]) === 0);
    }
    mark("KL = MN = PR/2, parallel to PR",
      same(pt(2 * side[0][0], 2 * side[0][1]), PR) && same(pt(-2 * side[2][0], -2 * side[2][1]), PR));
    mark("LM = NK = QS/2, parallel to QS",
      same(pt(2 * side[1][0], 2 * side[1][1]), QS) && same(pt(-2 * side[3][0], -2 * side[3][1]), QS));
    // The other order: midpoints of ABCD first, then the triangles on them.
    const E = q.map((v, i) => mid(v, q[(i + 1) % 4]));
    const other = E.map((v, i) => getVertex(v, E[(i + 1) % 4], 1));
    mark("either order gives the same K, L, M, N", [K, L, M, N].every((v, i) => same(v, other[i])));
    mark("the midpoints of ABCD make a parallelogram (Varignon)",
      same(sub(E[1], E[0]), sub(E[2], E[3])));
    // The collapse and the size.
    const u = sub(Cc, A), v = sub(D, B);
    mark("collapse exactly when BD = i AC", same(P, R) === same(v, quarter(u)));
    const twiceArea = [0, 1, 2, 3].reduce((t, i) => t + cross(q[i], q[(i + 1) % 4]), 0);
    mark("PR^2 = (AC^2 + BD^2)/2 - 2 signed area",
      2 * dot(PR, PR) === dot(u, u) + dot(v, v) - 2 * twiceArea);
    const hand = strictlyConvex(q);
    if (hand < 0) {                       // counterclockwise on the screen: outward
      convexOut++;
      if (same(P, R)) convexCollapse++;
      mark("convex, outward: PR^2 = (AC^2 + BD^2)/2 + 2 area",
        2 * dot(PR, PR) === dot(u, u) + dot(v, v) + 2 * Math.abs(twiceArea));
      mark("convex, counterclockwise: apexes outside", [P, Q, R, S].every((w, i) =>
        cross(sub(q[(i + 1) % 4], q[i]), sub(w, q[i])) * hand < 0));
    } else if (hand > 0) {
      convexIn++;
      mark("convex, clockwise: apexes on the inward side", [P, Q, R, S].every((w, i) =>
        cross(sub(q[(i + 1) % 4], q[i]), sub(w, q[i])) * hand > 0));
    } else if (same(P, R)) otherCollapse++;
    // One triangle flipped to the other side: usually no square.
    const P2 = getVertex(A, B, -1);
    const k2 = mid(P2, Q), n2 = mid(S, P2);
    if (dot(sub(L, k2), sub(L, k2)) !== dot(side[1], side[1]) ||
        dot(sub(k2, n2), sub(L, k2)) !== 0) mixedNotSquare++;
  });
  equal("all 390625 lattice quadrilaterals were tried", total, 390625);
  check("each triangle is right isosceles with the right angle at its apex, same hand",
    !fail["right angle at the apex"] && !fail["apex equidistant"] && !fail["same hand"]);
  check("claim: PR and QS are equal and perpendicular", !fail["Van Aubel: QS is PR turned a quarter"]);
  check("claim: KLMN is a square (every quadrilateral, convex or not)",
    !fail["KLMN equal sides"] && !fail["KLMN right angles"]);
  check("claim: KL = MN = PR/2 and LM = NK = QS/2 (midlines)",
    !fail["KL = MN = PR/2, parallel to PR"] && !fail["LM = NK = QS/2, parallel to QS"]);
  check("claim: the order of the two operations does not matter (same points)",
    !fail["either order gives the same K, L, M, N"]);
  check("Varignon: the midpoints of ABCD form a parallelogram",
    !fail["the midpoints of ABCD make a parallelogram (Varignon)"]);
  check("KLMN shrinks to a point exactly when BD is AC turned clockwise on screen",
    !fail["collapse exactly when BD = i AC"]);
  check("size formula for every quadrilateral", !fail["PR^2 = (AC^2 + BD^2)/2 - 2 signed area"]);
  check("convex with outward triangles: apexes outside, size formula",
    convexOut > 0 && !fail["convex, counterclockwise: apexes outside"] &&
    !fail["convex, outward: PR^2 = (AC^2 + BD^2)/2 + 2 area"]);
  check("convex with outward triangles never collapses", convexCollapse === 0);
  check("convex the other way round: same-hand triangles point in",
    convexIn === convexOut && !fail["convex, clockwise: apexes on the inward side"]);
  check("some non-strictly-convex quadrilaterals collapse", otherCollapse > 0);
  check("flipping one triangle usually destroys the square", mixedNotSquare > total / 2,
    String(mixedNotSquare));
}

/* --------------------------------------- 3. the examples and the port's moves */

{
  // A square walked clockwise on screen: all four apexes at its centre.
  const sq = toState([pt(150, 80), pt(250, 80), pt(250, 180), pt(150, 180)]);
  const d = C.compute(sq);
  check("inward on a square: K, L, M, N are one point", d.collapsed && d.side === 0 &&
    d.mids.every((p) => close(p, pt(200, 130))) && d.T === null && d.shape === "inward");
  const rev = toState([pt(150, 80), pt(150, 180), pt(250, 180), pt(250, 80)]);
  const e = C.compute(rev);
  check("outward on a square of side 100: KLMN has side 100",
    Math.abs(e.side - 100) < 1e-9 && e.shape === "outward");
  const off = toState([pt(150, 80), pt(250, 80), pt(250, 180), pt(150, 181)]);
  const f = C.compute(off);
  check("one unit off the collapse: named together, but not a point",
    f.nearPR && f.nearQS && !f.collapsed && f.side > 0.3 && f.side < 0.5 && f.T === null);
  const all = toState([pt(200, 100), pt(200, 100), pt(200, 100), pt(200, 100)]);
  const g = C.compute(all);
  check("four corners together: a flat point, no NaN", g.collapsed && g.shape === "flat" && allFinite(g));
  const line = C.compute(toState([pt(50, 100), pt(150, 100), pt(250, 100), pt(350, 100)]));
  check("four corners in a row: still a square", !line.collapsed && line.shape === "flat" &&
    line.sides.every((v) => Math.abs(v - line.side) < 1e-9));
  const bow = C.compute(toState([pt(100, 50), pt(300, 200), pt(300, 50), pt(100, 200)]));
  check("a crossed quadrilateral is reported as crossed", bow.shape === "crossed");
  const t = { x: 0, y: 0 };
  const marks = C.cornerMarks(t, [t, { x: 0, y: 5 }, { x: 9, y: 0 }, { x: 0, y: -5 }]);
  check("right-angle marks survive a point lying on T", allFinite(marks) && marks.length === 4);
}

{
  const s = C.start();
  const m = C.withPoint(s, "B", { x: 123.4, y: 77.6 });
  equal("a move is rounded to whole units", m.B, { x: 123, y: 78 });
  check("a move marks the picture explored and leaves the old state",
    m.moves === 1 && m.explored && C.result(m) === "done" && !s.explored && s.B.x !== 123);
  equal("corners stay on the board", [C.snap({ x: -999, y: 999 }), C.snap({ x: 999, y: -999 })],
    [{ x: 6, y: 269 }, { x: 394, y: -19 }]);
  check("bad moves are refused", C.withPoint(s, "P", { x: 1, y: 1 }) === null &&
    C.withPoint(s, "A", { x: NaN, y: 1 }) === null && C.withPoint(s, "A", null) === null);
  check("a move to the same place changes nothing", C.withPoint(m, "B", m.B) === m);
  const h = C.withOption(s, "showHint", true);
  check("the hint box", h.showHint && h.explored && C.withOption(h, "showHint", true) === h &&
    C.withOption(s, "moves", true) === null);
  const random = rng(11);
  let st = s, ok = true;
  for (let i = 0; i < 5000; i++) {
    st = C.withPoint(st, C.NAMES[i % 4], { x: random() * 600 - 100, y: random() * 500 - 150 });
    const d = C.compute(st);
    ok = ok && allFinite(d) && d.sides.every((v) => Math.abs(v - d.PR / 2) < 1e-9) &&
      Math.abs(d.PR - d.QS) < 1e-9;
  }
  check("5000 random drags keep a square of side PR/2", ok);
}

done("square-in-quadrilateral");
