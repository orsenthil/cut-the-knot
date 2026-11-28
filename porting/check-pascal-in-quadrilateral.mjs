#!/usr/bin/env node
"use strict";

/*
 * Logic test for pascal-in-quadrilateral/pascal-in-quadrilateral-core.js.
 *
 *   node porting/check-pascal-in-quadrilateral.mjs
 *
 * The first transcription is the page's script; the one below is written
 * independently from the bytecode formulas (vector cross products for line
 * intersections, a linear solve for the circumcentre and a parametric
 * line/circle intersection). They are compared on thousands of positions.
 * Then every claim on the cut-the-knot page is measured on those positions:
 * O,E,F,X collinear, O the midpoint of EF, the parallelogram centre,
 * antipodes and Pascal's line for hexagon ABD'DCA'. Degenerate and near
 * parallel cases are checked separately.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pascal-in-quadrilateral/pascal-in-quadrilateral-core.js", "PascalInQuadrilateralCore");

/* ------------------------------------------------- independent transcription */

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (a) => Math.hypot(a.x, a.y);
const dist = (a, b) => len(sub(a, b));
const mid = (a, b) => mul(add(a, b), 0.5);
const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** Solve a+t*r = b+u*s. The applet rejects |cross| < 1 with NaN. */
function inter(a, r, b, s, cutoff = 1) {
  const den = cross(r, s);
  if (!Number.isFinite(den) || Math.abs(den) < cutoff) return { x: NaN, y: NaN };
  const t = cross(sub(b, a), s) / den;
  return add(a, mul(r, t));
}
const lineInter = (p, q, r, s, cutoff = 1) => inter(p, sub(q, p), r, sub(s, r), cutoff);

/** Perpendicular to q-p, rotated clockwise, starting at p. */
const perp = (p, q) => add(p, { x: (q.y - p.y), y: -(q.x - p.x) });

/** Circumcentre by two perpendicular-bisector equations, not the applet's lines. */
function circle(A, B, Cpt) {
  const r1 = sub(B, A), r2 = sub(Cpt, A);
  const k1 = (dot(B, B) - dot(A, A)) / 2;
  const k2 = (dot(Cpt, Cpt) - dot(A, A)) / 2;
  // Solve the 2x2 system directly, not with the applet's line intersection.
  const det = r1.x * r2.y - r1.y * r2.x;
  const x = (k1 * r2.y - k2 * r1.y) / det;
  const y = (r1.x * k2 - r2.x * k1) / det;
  return { x, y, r: (dist({ x, y }, A) + dist({ x, y }, B) + dist({ x, y }, Cpt)) / 3 };
}

/** Parametric line/circle crossing, root nearest C first (Other()'s rule). */
function crossCircle(p, q, c) {
  const d = sub(q, p);
  const L = len(d);
  if (!Number.isFinite(L) || L === 0) return null;
  const u = mul(d, 1 / L);
  const fo = sub(c, p);
  const t = dot(fo, u);
  const foot = add(p, mul(u, t));
  const h2 = c.r * c.r - dist(foot, c) ** 2;
  if (!(h2 >= 0)) return null;
  const h = Math.sqrt(h2);
  return [add(foot, mul(u, h)), add(foot, mul(u, -h))];
}

function snapD(c, C, oldD) {
  const pair = crossCircle(C, oldD, c);
  if (!pair) return { x: oldD.x, y: oldD.y };
  return dist(pair[0], C) < 1 ? pair[1] : pair[0];
}
const project = (p, c) => {
  const d = dist(p, c);
  if (!d) return null;
  return add(c, mul(sub(p, c), c.r / d));
};
const dev = (p, a, b) => {
  const r = sub(b, a);
  return !ok(p) || !ok(a) || !ok(b) || !len(r) ? Infinity : Math.abs(cross(r, sub(p, a))) / len(r);
};
const close = (p, q, eps = 1e-4) => ok(p) && ok(q) && dist(p, q) <= eps;
/** Two NaN intersection points agree too: both mean "parallel" here. */
const same = (p, q, eps = 1e-4) => (!ok(p) && !ok(q)) || close(p, q, eps);
const stateOf = (A, B, D, Cp) => ({ width: 600, height: 550, A, B, C: Cp, D, names: true, statement: false, hint: false, moves: 0, explored: false });

function sampleCases() {
  const random = rng(20261128);
  const cases = [];
  // The live applet's own starting circle, with D swept right round it.
  const s0 = C.start();
  const c0 = circle(s0.A, s0.B, s0.C);
  for (let i = 0; i < 120; i++) {
    const t = (i * 2 * Math.PI) / 120;
    const D = { x: c0.x + c0.r * Math.cos(t), y: c0.y + c0.r * Math.sin(t) };
    cases.push(stateOf(s0.A, s0.B, D, s0.C));
  }
  // Random quadrilaterals on a circle: keep the vertices well separated so
  // that the degenerate cases can be checked on their own below.
  for (let i = 0; i < 1200; i++) {
    const angles = [random() * 2 * Math.PI];
    for (let k = 0; k < 3; k++) {
      let a;
      do { a = random() * 2 * Math.PI; } while (angles.some((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.15));
      angles.push(a);
    }
    const pts = angles.map((t) => ({ x: c0.x + c0.r * Math.cos(t), y: c0.y + c0.r * Math.sin(t) }));
    cases.push(stateOf(pts[0], pts[1], pts[3], pts[2]));
  }
  // Free positions still define their own circle; D is then projected onto
  // it, because the applet never lets D leave the circumcircle of A,B,C.
  let projected = 0;
  for (let i = 0; i < 200; i++) {
    const A = { x: 40 + random() * 500, y: 40 + random() * 430 };
    const B = { x: 40 + random() * 500, y: 40 + random() * 430 };
    const Cp = { x: 40 + random() * 500, y: 40 + random() * 430 };
    const rawD = { x: 40 + random() * 500, y: 40 + random() * 430 };
    const c = circle(A, B, Cp);
    const D = project(rawD, c);
    if (!D || !ok(c)) continue;
    projected++;
    cases.push(stateOf(A, B, D, Cp));
  }
  check("200 free circles have a finite centre and a projected D", projected === 200);
  return cases;
}

const cases = sampleCases();

/* ----------------------------------------------------------- 1. start/options */

{
  const s = C.start();
  const w = 600, h = 550;
  check("initial A is w/2-w/5, h/2-h/5", close(s.A, { x: w / 2 - w / 5, y: h / 2 - h / 5 }, 1e-9));
  check("initial B is w/2, h/2+h/5 (not w/2+w/5)", close(s.B, { x: w / 2, y: h / 2 + h / 5 }, 1e-9));
  check("initial C is w/2+w/5, h/2-h/5", close(s.C, { x: w / 2 + w / 5, y: h / 2 - h / 5 }, 1e-9));
  const rawD = { x: s.A.x, y: s.A.y - Math.floor(h / 6) };
  check("initial raw D is h/6 (integer division) above A", close(rawD, { x: 180, y: 74 }, 1e-9));
  check("initial D is the other circle crossing of raw D and C", close(s.D, snapD(circle(s.A, s.B, s.C), s.C, rawD), 0.02));
  check("names default on, statement and hint off, as in the page's second applet",
    s.names === true && s.statement === false && s.hint === false);
  check("a fresh illustration is not yet explored", C.result(s) === null && s.moves === 0);
  const small = C.start({ width: 400, height: 300, names: false, hint: true });
  check("applet's 400x300 parameter size works and follows the same fractions",
    close(small.A, { x: 120, y: 90 }, 1e-9) && close(small.B, { x: 200, y: 210 }, 1e-9) &&
    close(small.C, { x: 280, y: 90 }, 1e-9) && small.names === false && small.hint === true);
}

/* --------------------------------- 2. E, F, X against the second transcription */

{
  let worstE = 0, worstF = 0, worstX = 0, bad = 0;
  for (const s of cases) {
    const g = C.compute(s);
    const c = circle(s.A, s.B, s.C);
    const P1 = perp(s.B, s.D), P2 = perp(s.C, s.A);
    const P3 = perp(s.A, s.C), P4 = perp(s.D, s.B);
    const refE = lineInter(s.B, P1, s.C, P2);
    const refF = lineInter(s.A, P3, s.D, P4);
    const refX = lineInter(s.A, s.B, s.C, s.D);
    if (!same(g.E, refE)) bad++;
    if (!same(g.F, refF)) bad++;
    if (!same(g.X, refX)) bad++;
    if (ok(g.E) && ok(refE)) worstE = Math.max(worstE, dist(g.E, refE));
    if (ok(g.F) && ok(refF)) worstF = Math.max(worstF, dist(g.F, refF));
    if (ok(g.X) && ok(refX)) worstX = Math.max(worstX, dist(g.X, refX));
    if (!close(g.circle, c, 1e-6)) bad++;
    if (Math.abs(g.circle.r - c.r) > 1e-6) bad++;
  }
  check("E, F, X and the circle match the independent transcription on 1520 positions", bad === 0,
    `${bad} mismatches`);
  check("the largest E/F/X coordinate errors are tiny", Math.max(worstE, worstF, worstX) < 1e-4,
    `${worstE}/${worstF}/${worstX}`);
}

/* --------------------------------------------------- 3. page claims, measured */

{
  let badMid = 0, badCentre = 0, badCollinear = 0, checked = 0, worstMid = 0, worstLine = 0;
  for (const s of cases) {
    const g = C.compute(s);
    if (!ok(g.E) || !ok(g.F) || !ok(g.X)) continue;
    checked++;
    const m = mid(g.E, g.F);
    const dm = dist(m, g.circle);
    worstMid = Math.max(worstMid, dm);
    if (dm > 1e-5) badMid++;
    if (!ok(g.G) || !ok(g.H) || dist(mid(g.G, g.H), g.circle) > 1e-5) badCentre++;
    const scale = Math.max(1, Math.abs(g.circle.x), Math.abs(g.circle.y));
    const d = dev(g.X, g.E, g.F) / scale;
    const dO = dev(g.circle, g.E, g.F) / scale;
    worstLine = Math.max(worstLine, d, dO);
    if (d > 1e-6 || dO > 1e-6) badCollinear++;
  }
  check("the page's O,E,F,X collinearity holds on every finite position", badCollinear === 0 && checked > 1400,
    `${badCollinear} of ${checked} failed, worst ${worstLine}`);
  check("O is the midpoint of EF, as the page says", badMid === 0, `${badMid} failed, worst ${worstMid}`);
  check("the four perpendicular lines form a parallelogram centred at O", badCentre === 0, `${badCentre} failed`);
}

/* ------------------------------------------------------- 4. Pascal's hexagon */

{
  let onLine = 0, equals = 0, tested = 0, skipped = 0, badAnti = 0;
  for (const s of cases) {
    const g = C.compute(s);
    if (!ok(g.E) || !ok(g.F) || !ok(g.X)) continue;
    // If D is B's antipode then D' coincides with B: two hexagon vertices
    // merge and Pascal's hexagon degenerates. The page's claim needs four
    // distinct vertices; count this case apart instead of calling it false.
    if (dist(g.Dp, s.B) < 1e-6 || dist(g.Ap, s.C) < 1e-6) { skipped++; continue; }
    tested++;
    if (Math.abs(dist(g.Ap, g.circle) - g.circle.r) > 1e-6 ||
        Math.abs(dist(g.Dp, g.circle) - g.circle.r) > 1e-6 ||
        !close(mid(s.A, g.Ap), g.circle, 1e-6) || !close(mid(s.D, g.Dp), g.circle, 1e-6)) badAnti++;
    // Pascal for A,B,D',D,C,A': opposite side pairs are (AB,DC),
    // (BD',CA') and (D'D,A'A). The bytecode computes E and F from the
    // perpendiculars; the antipodes turn Pascal's line into the same EF line.
    const hex = [s.A, s.B, g.Dp, s.D, s.C, g.Ap];
    const side = (i) => [hex[i % 6], hex[(i + 1) % 6]];
    const pairs = [[0, 3], [1, 4], [2, 5]];
    const pts = pairs.map(([i, j]) => {
      const [p, q] = side(i), [r, t] = side(j);
      return lineInter(p, q, r, t, 1e-9);
    });
    if (pts.every((p) => ok(p) && dev(p, g.E, g.F) < 1e-4)) onLine++;
    if (close(pts[0], g.X, 1e-4) && (close(pts[1], g.E, 1e-4) || close(pts[1], g.F, 1e-4)) &&
        close(pts[2], g.circle, 1e-4)) equals++;
  }
  check("A' and D' are true antipodes on the circle", badAnti === 0, `${badAnti} failed`);
  check("Pascal's three crossings for ABD'DCA' lie on the EF line", onLine === tested, `${onLine}/${tested}`);
  check("those crossings are X, E (or F) and O, refining the page's wording", equals === tested, `${equals}/${tested}`);
  check("the one hexagon with D' = B is set aside as degenerate", skipped === 1, `${skipped} skipped`);
}

/* ------------------------------------- 5. the applet's own numerical quirks */

{
  const p = { x: 0, y: 0 }, q = { x: 100, y: 100 };
  check("|determinant| just below 1 is NaN, as GeoSDoub.Intersect says",
    !ok(C.intersect(p, q, { x: 0, y: 0.5 }, { x: 100, y: 100.5 })) &&
    !ok(lineInter(p, q, { x: 0, y: 0.5 }, { x: 100, y: 100.5 })));
  check("|determinant| just above 1 is a finite point",
    ok(C.intersect(p, q, { x: 0, y: 1.5 }, { x: 100, y: 101.515 })) &&
    ok(inter(p, q, { x: 0, y: 1.5 }, { x: 100, y: 101.515 })));
  const s = C.start();
  const parallel = {
    ...s,
    A: { x: 240, y: 340 }, B: { x: 360, y: 340 },
    C: { x: 380, y: 140 }, D: { x: 220, y: 140 },
  };
  const g = C.compute(parallel);
  check("AB parallel to CD gives a NaN X, so the SVG hides the dot", g.nan.X === true && !ok(g.X));
  check("NoDraw turns on when B and D are closer than one pixel",
    C.compute({ ...s, D: { x: s.B.x + 0.5, y: s.B.y } }).noDraw === true);
  check("NoDraw turns on when A and C are closer than one pixel",
    C.compute({ ...s, A: { x: s.C.x + 0.5, y: s.C.y } }).noDraw === true);
  check("NoDraw stays off in the ordinary starting picture", C.compute(s).noDraw === false);
}

/* ------------------------------------------------------- 6. moves and limits */

{
  const s = C.start();
  let badSnap = 0, badRestrict = 0, refused = 0;
  const random = rng(77);
  for (let i = 0; i < 600; i++) {
    const target = { x: 5 + random() * 590, y: 5 + random() * 540 };
    const mD = C.move(s, { type: "point", name: "D", point: target });
    const c = circle(s.A, s.B, s.C);
    const wantD = project(target, c);
    if (!wantD || !close(mD.D, wantD, 1e-6)) badRestrict++;
    if (Math.abs(dist(mD.D, c) - c.r) > 1e-6) badRestrict++;

    const name = C.HANDLES[i % 3];
    const moved = C.move(s, { type: "point", name, point: target });
    const next = { ...s, [name]: target };
    const want = snapD(circle(next.A, next.B, next.C), next.C, s.D);
    // The bytecode's slope-based quadratic loses precision when CD is nearly
    // tangent to the new circle; then both roots nearly coincide with C.
    if (!close(moved.D, want, 2)) badSnap++;
    if (Math.abs(dist(moved.D, circle(next.A, next.B, next.C)) - circle(next.A, next.B, next.C).r) > 1e-4) badSnap++;
    if (moved.moves !== 1 || moved.explored !== true) refused++;
  }
  check("dragging D projects it radially onto the circle (600 targets)", badRestrict === 0, `${badRestrict} failed`);
  check("dragging A, B or C re-snaps D along CD to the new circle", badSnap === 0, `${badSnap} failed`);
  check("every accepted move marks the picture explored exactly once", refused === 0, `${refused} failed`);
  check("illegal handles, options and values are refused",
    C.move(s, { type: "point", name: "Z", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 0 } }) === null &&
    C.move(s, { type: "option", name: "names", value: 1 }) === null &&
    C.move(s, { type: "option", name: "mode", value: true }) === null &&
    C.move(null, { type: "reset" }) === null);
  const legal = C.legalMoves(s);
  check("legalMoves lists four handles, three option toggles and a reset", legal.length === 8 &&
    legal.filter((m) => m.type === "point").map((m) => m.name).join("") === "ABCD" &&
    legal.filter((m) => m.type === "option").map((m) => m.name).join(",") === "names,statement,hint" &&
    legal.some((m) => m.type === "reset"));
  let toggled = s;
  for (const name of C.OPTIONS) {
    const first = C.move(toggled, { type: "option", name, value: true });
    const back = C.move(first, { type: "option", name, value: false });
    if (first[name] !== true || back[name] !== false) refused++;
  }
  check("each checkbox can be switched on and then off again", refused === 0);
  const opts = C.move(C.move(C.move(s, { type: "option", name: "names", value: false }),
    { type: "option", name: "hint", value: true }), { type: "reset" });
  check("reset restores the four points but keeps the checkbox choices",
    close(opts.A, C.start().A, 1e-9) && close(opts.D, C.start().D, 1e-9) &&
    opts.names === false && opts.hint === true && opts.statement === false);
  check("reset leaves the picture explored", C.result(opts) === "done");
}

done("pascal-in-quadrilateral");
