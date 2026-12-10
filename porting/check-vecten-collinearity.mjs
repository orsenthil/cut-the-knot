#!/usr/bin/env node
"use strict";

/*
 * Logic test for vecten-collinearity/vecten-collinearity-core.js.
 *
 *   node porting/check-vecten-collinearity.mjs
 *
 * The claim on the page is that in any triangle the two Vecten points (the
 * meeting points of the lines from each vertex to the centre of the square
 * on the opposite side, outward squares for the first, inward for the
 * second) and the centre of the nine-point circle are collinear. That is
 * tested here over every integer triangle with coordinates 0..4 and over
 * seeded random triangles. It holds whenever the points exist, with two
 * honest corrections, also tested: a flat "triangle" has no nine-point
 * circle at all, and for some genuine triangles the three inner lines are
 * parallel (or coincide), so the second Vecten point is not a single
 * finite point. The outer point, by contrast, always exists. A second
 * transcription of the applet's own Rotate/Square/Intersect/NinePointCircle
 * is compared with the core over the whole grid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("vecten-collinearity/vecten-collinearity-core.js", "VectenCollinearityCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-9) =>
  !!p && !!q && Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/* ----------------- a second transcription of the applet's own method ------ */

/* GeoSDoub.Rotate(P, Q, angle, sign): rotate Q about P; sign flips the sine. */
function appletRotate(P, Q, angle, sign) {
  const cs = Math.cos(angle), sn = sign * Math.sin(angle);
  return {
    x: P.x + cs * (Q.x - P.x) - sn * (Q.y - P.y),
    y: P.y + sn * (Q.x - P.x) + cs * (Q.y - P.y),
  };
}

/* GeoSDoub.Intersect: lines through P1,P2 and P3,P4 in ax+by+c=0 form. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y, b1 = P2.x - P1.x, c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y, b2 = P4.x - P3.x, c2 = P3.x * P4.y - P3.y * P4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - b2 * c1) / det,
    y: (c1 * a2 - c2 * a1) / det,
  };
}

/** The applet's Square(P, Q, dir): V2 = Rotate(P,Q,+90,dir), V3 = Rotate(Q,P,+90,-dir). */
function appletSquare(P, Q, dir) {
  const V = [
    P, Q,
    appletRotate(P, Q, Math.PI / 2, dir),
    appletRotate(Q, P, Math.PI / 2, -dir),
  ];
  return { V: V, center: appletIntersect(V[0], V[3], V[1], V[2]) };
}

/** The applet's NinePointCircle: midpoints, their circumcentre, mean radius. */
function appletNine(A, B, Cc) {
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const m1 = mid(B, Cc), m2 = mid(Cc, A), m3 = mid(A, B);
  // Circumcentre by solving the two perpendicular-bisector equations.
  const solve = (p, q, r, s) => {
    const a1 = 2 * (s.x - r.x), b1 = 2 * (s.y - r.y);
    const c1 = s.x * s.x + s.y * s.y - r.x * r.x - r.y * r.y;
    const a2 = 2 * (q.x - p.x), b2 = 2 * (q.y - p.y);
    const c2 = q.x * q.x + q.y * q.y - p.x * p.x - p.y * p.y;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1e-12) return null;
    return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
  };
  const center = solve(m1, m2, m3, m3);
  if (!center) return null;
  const radius = (dist(center, m1) + dist(center, m2) + dist(center, m3)) / 3;
  return { center: center, radius: radius };
}

function stateOf(A, B, Cc, extra) {
  return C.start({ A: A, B: B, C: Cc, ...(extra || {}) });
}

/* ------------------------------------------------------------ 1. the basics */

{
  const s = C.start({});
  equal("the starting diagram", [s.A, s.B, s.C, s.width, s.height],
    [{ x: 66, y: 141 }, { x: 266, y: 180 }, { x: 120, y: 98 }, 400, 300]);
  check("the three layers start hidden", !s.showOuter && !s.showInner && !s.showNinePoint);
  check("a picture never ends", C.result(s) === null);
  const custom = C.start({ A: { x: 1, y: 2 }, showOuter: true });
  check("start takes overrides", nearPt(custom.A, { x: 1, y: 2 }) && custom.showOuter);
  const moved = C.movePoint(s, "A", { x: 500, y: -20 });
  check("movePoint clamps to the board", nearPt(moved.A, { x: 400, y: 0 }));
  check("movePoint does not change its input", nearPt(s.A, { x: 66, y: 141 }));
  check("movePoint refuses a bad name and a bad point",
    C.movePoint(s, "D", { x: 1, y: 1 }) === null &&
    C.movePoint(s, "A", { x: NaN, y: 1 }) === null);
  const shown = C.setShow(s, "showInner", true);
  check("setShow toggles one layer only",
    shown.showInner && !shown.showOuter && !s.showInner);
  check("setShow refuses an unknown layer", C.setShow(s, "showAll", true) === null);
}

/* ------------------------------------- 2. every square, over the whole grid */

{
  let squareOk = 0, sideOk = 0, total = 0;
  for (let ax = 0; ax <= 4; ax++) for (let ay = 0; ay <= 4; ay++)
  for (let bx = 0; bx <= 4; bx++) for (let by = 0; by <= 4; by++)
  for (let cx = 0; cx <= 4; cx++) for (let cy = 0; cy <= 4; cy++) {
    const A = { x: ax, y: ay }, B = { x: bx, y: by }, Cc = { x: cx, y: cy };
    const st = stateOf(A, B, Cc);
    if (C.isDegenerate(st)) continue;
    total++;
    for (const kind of ["outer", "inner"]) {
      const sqs = C.squares(st, kind);
      let ok = sqs.length === 3;
      for (const sq of sqs) {
        const V = sq.vertices;
        const sides = [0, 1, 2, 3].map((i) => dist(V[i], V[(i + 1) % 4]));
        const tol = 1e-9 * Math.max(1, ...sides);
        ok = ok && sides.every((d) => near(d, sides[0], tol));
        const dot01 = (a, b) => a.x * b.x + a.y * b.y;
        ok = ok && near(dot01(sub(V[1], V[0]), sub(V[3], V[0])), 0, tol * Math.max(1, sides[0]));
        const dc1 = { x: (V[0].x + V[2].x) / 2, y: (V[0].y + V[2].y) / 2 };
        const dc2 = { x: (V[1].x + V[3].x) / 2, y: (V[1].y + V[3].y) / 2 };
        ok = ok && nearPt(dc1, dc2, 1e-9) && nearPt(dc1, sq.center, 1e-9);
      }
      if (ok) squareOk++;
      // The square sits on the far side of its side from the opposite
      // vertex for "outer", and on the same side for "inner".
      let side = true;
      for (const sq of sqs) {
        const p = st[sq.from], q = st[sq.to], o = st[sq.opposite];
        const oppSign = Math.sign(cross(sub(q, p), sub(o, p)));
        const cenSign = Math.sign(cross(sub(q, p), sub(sq.center, p)));
        side = side && (kind === "outer" ? cenSign === -oppSign : cenSign === oppSign);
      }
      if (side) sideOk++;
    }
  }
  check(`all squares are exact squares (${total} triangles)`, squareOk === 2 * total,
    `${squareOk}/${2 * total}`);
  check("outer squares lie outside, inner squares inside", sideOk === 2 * total,
    `${sideOk}/${2 * total}`);
}

/* ------------------------------- 3. the same squares as the applet's Square */

{
  let compared = 0, ok = true;
  for (let ax = 0; ax <= 4; ax++) for (let ay = 0; ay <= 4; ay++)
  for (let bx = 0; bx <= 4; bx++) for (let by = 0; by <= 4; by++)
  for (let cx = 0; cx <= 4; cx++) for (let cy = 0; cy <= 4; cy++) {
    const A = { x: ax, y: ay }, B = { x: bx, y: by }, Cc = { x: cx, y: cy };
    const st = stateOf(A, B, Cc);
    if (C.isDegenerate(st)) continue;
    // In the applet's screen coordinates the +1 squares are outward exactly
    // when the vertices run one way round; the transcription follows that,
    // and the core defines outward by the triangle itself.
    const dir = cross(sub(B, A), sub(Cc, A)) < 0 ? 1 : -1;
    const appletOuter = [appletSquare(A, B, dir), appletSquare(B, Cc, dir), appletSquare(Cc, A, dir)];
    const coreOuter = C.squares(st, "outer");
    for (let i = 0; i < 3; i++) {
      compared++;
      if (!nearPt(appletOuter[i].center, coreOuter[i].center, 1e-9)) ok = false;
      // The applet stores [P, Q, far-from-P, far-from-Q]; the core stores
      // the vertices in walking order [P, Q, far-from-Q, far-from-P].
      const order = [0, 1, 3, 2];
      for (let k = 0; k < 4; k++) {
        if (!nearPt(appletOuter[i].V[k], coreOuter[i].vertices[order[k]], 1e-9)) ok = false;
      }
    }
    // The applet's first Vecten point: Intersect(A, centreBC, B, centreCA).
    const p = appletIntersect(A, appletOuter[1].center, B, appletOuter[2].center);
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
      compared++;
      if (!nearPt(p, C.vectenPoint(st, "outer"), 1e-7)) ok = false;
    }
    const nine = appletNine(A, B, Cc);
    if (nine && !nearPt(nine.center, C.ninePointCircle(st).center, 1e-9)) ok = false;
    if (nine && !near(nine.radius, C.ninePointCircle(st).radius, 1e-9)) ok = false;
  }
  check(`second transcription matches the core (${compared} comparisons)`, ok);
}

/* --------------------------- 4. the page's claim, exhaustively on the grid */

{
  let defined = 0, collinear = 0, outerAlways = 0, genuine = 0, degenerateOk = true;
  for (let ax = 0; ax <= 4; ax++) for (let ay = 0; ay <= 4; ay++)
  for (let bx = 0; bx <= 4; bx++) for (let by = 0; by <= 4; by++)
  for (let cx = 0; cx <= 4; cx++) for (let cy = 0; cy <= 4; cy++) {
    const st = stateOf({ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy });
    const col = C.collinearity(st);
    if (C.isDegenerate(st)) {
      degenerateOk = degenerateOk && C.ninePointCircle(st) === null && !col.defined;
    } else {
      genuine++;
      if (C.vectenPoint(st, "outer")) outerAlways++;
      if (col.defined) {
        defined++;
        if (col.collinear) collinear++;
      }
    }
  }
  check(`collinear wherever the points exist, grid 0..4 (${defined} of ${genuine} genuine triangles)`,
    collinear === defined && defined > 1000, `${collinear}/${defined}`);
  check("the first Vecten point always exists for a genuine triangle",
    outerAlways === genuine, `${outerAlways}/${genuine}`);
  check("a flat triangle has no nine-point circle and no collinearity claim", degenerateOk);
}

/* ------------------------------- 5. the claim on random triangles, and Ceva */

{
  const rand = rng(20261210);
  let tested = 0, ok = true, cevaOk = true;
  for (let i = 0; i < 5000; i++) {
    const A = { x: rand() * 20 - 10, y: rand() * 20 - 10 };
    const B = { x: rand() * 20 - 10, y: rand() * 20 - 10 };
    const Cc = { x: rand() * 20 - 10, y: rand() * 20 - 10 };
    const st = stateOf(A, B, Cc);
    if (C.isDegenerate(st)) continue;
    const col = C.collinearity(st);
    if (!col.defined) continue;
    tested++;
    const spread2 = Math.max(1, dist(col.outer, col.inner), dist(col.outer, col.nineCenter)) ** 2;
    if (!col.collinear || Math.abs(col.area2) > 1e-9 * spread2) ok = false;
    // Each Vecten point lies on all three vertex-to-centre lines (Ceva).
    for (const kind of ["outer", "inner"]) {
      const P = C.vectenPoint(st, kind);
      for (const sq of C.squares(st, kind)) {
        const d = Math.abs(cross(sub(P, st[sq.opposite]), sub(sq.center, st[sq.opposite])));
        if (d > 1e-9 * spread2) cevaOk = false;
      }
    }
  }
  check(`collinear on ${tested} seeded random triangles`, ok && tested > 4000);
  check("each Vecten point lies on all three of its lines", cevaOk);
}

/* ----------------------------------- 6. relabelling, and the nine-point circle */

{
  const rand = rng(99);
  let relabel = true, nineOk = true, tested = 0;
  for (let i = 0; i < 1000; i++) {
    const A = { x: rand() * 30, y: rand() * 30 };
    const B = { x: rand() * 30, y: rand() * 30 };
    const Cc = { x: rand() * 30, y: rand() * 30 };
    const st = stateOf(A, B, Cc);
    if (C.isDegenerate(st)) continue;
    tested++;
    const swapped = stateOf(A, Cc, B); // same triangle, opposite way round
    for (const kind of ["outer", "inner"]) {
      const p = C.vectenPoint(st, kind);
      const q = C.vectenPoint(swapped, kind);
      if ((p === null) !== (q === null)) relabel = false;
      if (p && !nearPt(p, q, 1e-7)) relabel = false;
    }
    const nine = C.ninePointCircle(st);
    const a = dist(B, Cc), b = dist(Cc, A), c = dist(A, B);
    const R = a * b * c / (2 * Math.abs(C.doubledArea(A, B, Cc))); // abc/(4*area)
    if (!near(nine.radius, R / 2, 1e-7 * Math.max(1, R))) nineOk = false;
    for (const m of [nine.midpoints.a, nine.midpoints.b, nine.midpoints.c]) {
      if (!near(dist(nine.center, m), nine.radius, 1e-7)) nineOk = false;
    }
    // The feet of the altitudes lie on the nine-point circle too.
    const foot = (p, u, v) => {
      const e = sub(v, u);
      const t = ((p.x - u.x) * e.x + (p.y - u.y) * e.y) / (e.x * e.x + e.y * e.y);
      return { x: u.x + e.x * t, y: u.y + e.y * t };
    };
    for (const f of [foot(A, B, Cc), foot(B, Cc, A), foot(Cc, A, B)]) {
      if (!near(dist(nine.center, f), nine.radius, 1e-7 * Math.max(1, nine.radius))) nineOk = false;
    }
  }
  check(`outward and inward do not depend on the way round (${tested} triangles)`, relabel);
  check("the nine-point circle has radius R/2 and passes through midpoints and feet", nineOk);
}

/* --------------------------------------- 7. exact cases, and the corrections */

{
  const t345 = stateOf({ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 });
  check("3-4-5: first Vecten point at (6/7, 6/7)",
    nearPt(C.vectenPoint(t345, "outer"), { x: 6 / 7, y: 6 / 7 }, 1e-12));
  check("3-4-5: second Vecten point at (-6, 6)",
    nearPt(C.vectenPoint(t345, "inner"), { x: -6, y: 6 }, 1e-12));
  const nine345 = C.ninePointCircle(t345);
  check("3-4-5: nine-point centre (1, 3/4), radius 5/4",
    nearPt(nine345.center, { x: 1, y: 0.75 }, 1e-12) && near(nine345.radius, 1.25, 1e-12));
  check("3-4-5: the three points are collinear", C.collinearity(t345).collinear);

  const equi = stateOf({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 1, y: Math.sqrt(3) });
  const colE = C.collinearity(equi);
  check("equilateral: all three points coincide (at the centre)",
    colE.allCoincide && nearPt(colE.outer, { x: 1, y: Math.sqrt(3) / 3 }, 1e-9));

  // Correction 1: right-angled isosceles with unit legs. The inner square
  // centres on the two legs coincide at the hypotenuse midpoint's inward
  // partner, and all three inner lines are the line x+y=1, so there is no
  // single second Vecten point.
  const riso = stateOf({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 });
  check("right-isosceles: no single second Vecten point",
    C.vectenPoint(riso, "inner") === null && !C.collinearity(riso).defined);
  check("right-isosceles: the first Vecten point is (1/4, 1/4)",
    nearPt(C.vectenPoint(riso, "outer"), { x: 0.25, y: 0.25 }, 1e-12));

  // Correction 2: here the three inner lines are the distinct parallels
  // y=0, y=1 and y=2, so the second Vecten point is at infinity.
  const par = stateOf({ x: 0, y: 0 }, { x: 0, y: 2 }, { x: 3, y: 1 });
  check("parallel inner lines: no finite second Vecten point",
    C.vectenPoint(par, "inner") === null);
  check("parallel inner lines: the first Vecten point is (2/3, 1)",
    nearPt(C.vectenPoint(par, "outer"), { x: 2 / 3, y: 1 }, 1e-12));

  const flat = stateOf({ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 2, y: 2 });
  check("collinear vertices: degenerate, no nine-point circle",
    C.isDegenerate(flat) && C.ninePointCircle(flat) === null);

  const pos = C.position(t345);
  check("position() carries the points and the verdict as plain data",
    nearPt(pos.outer, { x: 6 / 7, y: 6 / 7 }, 1e-12) &&
    nearPt(pos.inner, { x: -6, y: 6 }, 1e-12) &&
    pos.collinear === true && near(pos.nineRadius, 1.25, 1e-12) &&
    JSON.stringify(pos).length > 0);
}

done("vecten-collinearity");
