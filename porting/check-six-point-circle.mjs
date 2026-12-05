#!/usr/bin/env node
"use strict";

/*
 * Logic test for six-point-circle/six-point-circle-core.js.
 *
 *   node porting/check-six-point-circle.mjs
 *
 * (1) The applet's Compute(), DrawFat() and DrawThin() are transcribed a second
 * time, literally from the bytecode (GeoSDoub.Intersect with its "determinant
 * below 1 gives NaN" rule, FindAltitude, FindCircumcenter), and compared with
 * the core over every triangle with corners on a coarse grid of the board and
 * over thousands of random ones. (2) The radio group of SixPointCirclePanel is
 * transcribed and compared over every sequence of four clicks. (3) Every claim
 * on the cut-the-knot page is tested over the same triangles, including right,
 * isosceles, equilateral, obtuse, tangent-altitude, sliver and flat ones.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("six-point-circle/six-point-circle-core.js", "SixPointCircleCore");

const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const close = (p, q, tol) => d(p, q) <= tol;
/** Cosine of the angle between two directions; 0 when either has no length. */
const cosine = (u, v) => {
  const s = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  return s < 1e-9 ? 0 : dot(u, v) / s;
};
const state = (A, B, Cc, view = "ABCH") => ({ points: [A, B, Cc], view, names: false });
const P = (x, y) => ({ x, y });

/* ------------------------------------------- the applet, a second time */

function Intersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const nx = b1 * c2 - b2 * c1, ny = c1 * a2 - c2 * a1, det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1.0) return P(NaN, NaN);
  return P(nx / det, ny / det);
}
const FindAltitude = (a, b, c) => Intersect(a, P(a.x + c.y - b.y, a.y - (c.x - b.x)), b, c);
function FindCircumcenter(a, b, c) {
  const m = mid(a, b), n = mid(b, c);
  const p = P(m.x + b.y - a.y, m.y - (b.x - a.x));
  const q = P(n.x + c.y - b.y, n.y - (c.x - b.x));
  return Intersect(m, p, n, q);
}
function appletCompute(A, B, Cc) {
  const H_A = FindAltitude(A, B, Cc), H_B = FindAltitude(B, Cc, A), H_C = FindAltitude(Cc, A, B);
  const H = Intersect(A, H_A, B, H_B);
  const M_A = mid(B, Cc), M_B = mid(Cc, A), M_C = mid(A, B);
  const A_H = mid(H, A), B_H = mid(H, B), C_H = mid(H, Cc);
  const N = FindCircumcenter(M_A, M_B, M_C);
  const r = (d(N, M_A) + d(N, M_B) + d(N, M_C)) / 3.0;
  return { H_A, H_B, H_C, H, M_A, M_B, M_C, A_H, B_H, C_H, N, r };
}

/* ------------------------------------------------------------- triangles */

const triangles = [];
{
  const xs = [20, 120, 220, 320, 420], ys = [20, 120, 220, 320];
  const grid = [];
  for (const x of xs) for (const y of ys) grid.push(P(x, y));
  for (let i = 0; i < grid.length; i++)
    for (let j = 0; j < grid.length; j++)
      for (let k = 0; k < grid.length; k++)
        if (i !== j && j !== k && i !== k) triangles.push([grid[i], grid[j], grid[k]]);
  const random = rng(7367);
  const any = () => P(10 + Math.floor(random() * 481), 10 + Math.floor(random() * 331));
  for (let i = 0; i < 5000; i++) triangles.push([any(), any(), any()]);
}
const proper = triangles.filter((t) => !C.construct(state(...t)).flat);

/* ------------------------------------------- 1. against the applet's method */

{
  const s = C.start();
  equal("the opening corners are init()'s on a 500 x 350 canvas",
    s.points, [P(210, 20), P(20, 310), P(460, 310)]);
  equal("ABCH is ticked and names are off at the start", [s.view, s.names], ["ABCH", false]);
  let sizes = true;
  for (let w = 200; w <= 800; w += 7) {
    for (let h = 150; h <= 600; h += 11) {
      const p = C.start({ width: w, height: h }).points;
      const want = [P(Math.trunc(w / 2.0 - 40.0), 20), P(20, h - 2 * 20), P(w - 2 * 20, h - 2 * 20)];
      if (JSON.stringify(p) !== JSON.stringify(want)) sizes = false;
    }
  }
  check("init() agrees over a sweep of canvas sizes", sizes);

  let compared = 0, worst = 0, lost = 0;
  for (const t of triangles) {
    const a = appletCompute(...t);
    const con = C.construct(state(...t));
    if (con.flat) continue;
    const scale = Math.max(1, con.r);
    if (!Number.isFinite(a.H.x) || !Number.isFinite(a.N.x)) { lost++; continue; }
    compared++;
    for (const name of ["H_A", "H_B", "H_C", "H", "M_A", "M_B", "M_C", "A_H", "B_H", "C_H", "N"]) {
      worst = Math.max(worst, d(a[name], con.points[name]) / scale);
    }
    worst = Math.max(worst, Math.abs(a.r - con.r) / scale);
  }
  check("the applet and the core compared on over 10,000 triangles", compared > 10000, String(compared));
  check("every point, the centre and the radius agree", worst < 1e-6, String(worst));
  console.log(`     applet comparison: ${compared} triangles, ${lost} where the applet gives NaN`);
  const thin = [P(20, 100), P(20, 101), P(480, 100)];
  const ta = appletCompute(...thin), tc = C.construct(state(...thin));
  check("a thin triangle makes the applet lose H or N, and the core keeps both",
    (!Number.isFinite(ta.H.x) || !Number.isFinite(ta.N.x)) && !tc.flat &&
    Number.isFinite(tc.points.H.x) && Number.isFinite(tc.N.x));

  const segs = (v) => C.VIEWS[v].diameters.map((x) => x.join("-"));
  equal("DrawThinABCH", segs("ABCH"), ["M_A-A_H", "M_C-C_H"]);
  equal("DrawThinBCAH", segs("BCAH"), ["M_B-B_H", "M_A-A_H"]);
  equal("DrawThinCABH", segs("CABH"), ["M_C-C_H", "M_B-B_H"]);
  equal("DrawThin with All 3 draws only the first line of each", segs("All3"),
    ["ABCH", "BCAH", "CABH"].map((v) => segs(v)[0]));
  equal("DrawFat outlines", Object.keys(C.VIEWS).map((v) => C.VIEWS[v].outline.join("")),
    ["ABCH", "BCAH", "CABH", "ABC"]);
  equal("DrawAltitudes draws twelve grey lines", C.GREY.length, 12);
}

/* ------------------------------------------------------ 2. the check boxes */

{
  const names = ["ABCH", "BCAH", "CABH", "All3"];
  let ok = true, runs = 0;
  for (let code = 0; code < 256; code++) {
    const flags = { ABCH: true, BCAH: false, CABH: false, All3: false };
    let s = C.start();
    for (let step = 0, c = code; step < 4; step++, c >>= 2) {
      const hit = names[c & 3];
      /* itemStateChanged: the clicked box of the group is on, the rest off. */
      for (const n of names) flags[n] = n === hit;
      s = C.option(s, "view", hit);
      runs++;
      const first = names.find((n) => flags[n]);
      if (first !== s.view) ok = false;
    }
  }
  check("the radio group agrees over every sequence of four clicks", ok && runs === 1024);
  check("an unknown choice is refused", C.option(C.start(), "view", "XYZ").view === "ABCH");
  check("Show Names is independent of the group",
    C.option(C.option(C.start(), "names", true), "view", "CABH").names === true);
  const s = C.start();
  C.setVertex(s, 0, P(1, 1));
  equal("setVertex leaves the old position alone", s.points[0], P(210, 20));
  check("a bad corner or number is refused",
    C.setVertex(s, 3, P(1, 1)) === s && C.setVertex(s, 0, P(NaN, 1)) === s);
}

/* -------------------------------------------------- 3. the page's claims */

{
  const quads = ["ABCH", "BCAH", "CABH"];
  let perp = 0, nine = 0, eight = 0, feet = 0, six = 0, diam = 0, half = 0, euler = 0;
  let orthic = 0, orthicTried = 0, system = 0, systemTried = 0, triples = 0;
  for (const t of proper) {
    const con = C.construct(state(...t));
    const p = con.points, tol = 1e-6 * Math.max(1, con.r);
    const on = (q) => Math.abs(d(q, con.N) - con.r) <= tol;
    if (C.NINE.some((n) => !on(p[n]))) nine++;
    for (const v of quads) {
      const q = C.VIEWS[v].outline.map((n) => p[n]);
      if (Math.abs(cosine(sub(q[2], q[0]), sub(q[3], q[1]))) > 1e-6) perp++;
      /* the eight points: four side midpoints and the four feet from them */
      for (let i = 0; i < 4; i++) {
        const m = mid(q[i], q[(i + 1) % 4]);
        let u = q[(i + 2) % 4], w = q[(i + 3) % 4];
        if (d(u, w) < 1e-6) continue; /* a side of no length: right angle at H */
        const f = C.foot(m, u, w);
        if (!on(m) || !on(f)) eight++;
        if (!C.VIEWS[v].on.some((n) => close(p[n], m, tol))) six++;
        if (!C.VIEWS[v].on.some((n) => close(p[n], f, tol))) feet++;
      }
    }
    for (const k of ["A", "B", "C"]) {
      const a = p["M_" + k], b = p[k + "_H"];
      if (!close(mid(a, b), con.N, tol) || Math.abs(d(a, b) - 2 * con.r) > tol) diam++;
    }
    const O = C.circumcentre(p.A, p.B, p.C);
    if (Math.abs(d(O, p.A) / 2 - con.r) > tol) half++;
    if (!close(mid(O, p.H), con.N, tol)) euler++;
    const right = C.rightAngleAt(state(...t));
    if (!right) {
      /* orthic triangle: its circumcircle is the same circle */
      if (C.thinness(p.H_A, p.H_B, p.H_C) > 0.5 && C.thinness(...t) > 5) {
        orthicTried++;
        const c = C.circumcentre(p.H_A, p.H_B, p.H_C);
        if (!close(c, con.N, 1e-5 * Math.max(1, con.r))) orthic++;
      }
      /* orthocentric system: each point is the orthocentre of the other three */
      if (C.thinness(...t) > 5 && d(p.H, p.A) > 5 && d(p.H, p.B) > 5 && d(p.H, p.C) > 5) {
        const four = [p.A, p.B, p.C, p.H];
        const feetOf = (c) => C.NINE.slice(3, 6).map((n) => c.points[n]);
        for (let skip = 0; skip < 3; skip++) {
          const three = four.filter((_, i) => i !== skip);
          const other = C.construct(state(...three));
          if (other.flat) continue;
          systemTried++;
          const wide = 1e-5 * Math.max(1, con.r);
          if (!close(other.points.H, four[skip], wide) || !close(other.N, con.N, wide) ||
              Math.abs(other.r - con.r) > wide ||
              feetOf(other).some((f) => !feetOf(con).some((g) => close(f, g, wide)))) system++;
        }
      }
    }
    for (const k of ["A", "B", "C"]) {
      const tri = [p[k + "_H"], p["M_" + k], p["H_" + k]];
      if (d(tri[0], tri[2]) < 1e-7 || d(tri[1], tri[2]) < 1e-7) triples++;
    }
  }
  check("claim: ABCH, BCAH and CABH have perpendicular diagonals", perp === 0, String(perp));
  check("claim: the nine points lie on one circle", nine === 0, String(nine));
  check("claim: each quadrilateral's eight points lie on that circle", eight === 0, String(eight));
  check("claim: ABCH's side midpoints are among its six points", six === 0, String(six));
  check("claim: the four perpendicular feet fall among the same six", feet === 0, String(feet));
  check("claim: A_H M_A, B_H M_B, C_H M_C are diameters through one centre", diam === 0, String(diam));
  check("claim: the radius is half the circumradius", half === 0, String(half));
  check("claim: the centre is midway between H and the circumcentre", euler === 0, String(euler));
  check("claim: the circle is the orthic triangle's circumcircle", orthic === 0 && orthicTried > 5000,
    `${orthic} of ${orthicTried}`);
  check("claim: four orthocentric points share orthocentres, feet and circle",
    system === 0 && systemTried > 5000, `${system} of ${systemTried}`);
  check("correction: some triples are only two points", triples > 0, String(triples));

  /* The table's six points, as the page prints it. */
  const table = {
    ABCH: ["A_H", "M_A", "H_A", "C_H", "M_C", "H_C"],
    BCAH: ["B_H", "M_B", "H_B", "A_H", "M_A", "H_A"],
    CABH: ["C_H", "M_C", "H_C", "B_H", "M_B", "H_B"],
  };
  for (const v of quads) equal(`claim: the table's row for ${v}`, C.VIEWS[v].on, table[v]);

  /* Medial and Euler triangles have this circle as their circumcircle. */
  let named = 0;
  for (const t of proper) {
    if (C.thinness(...t) < 5) continue;
    const con = C.construct(state(...t)), p = con.points;
    for (const tri of [[p.M_A, p.M_B, p.M_C], [p.A_H, p.B_H, p.C_H]]) {
      if (!close(C.circumcentre(...tri), con.N, 1e-6 * Math.max(1, con.r))) named++;
    }
  }
  check("claim: it circumscribes the medial and Euler triangles", named === 0, String(named));

  /* Incentre and excentres. */
  let inex = 0, tried = 0;
  for (const t of proper) {
    if (C.thinness(...t) < 15) continue;
    const [A, B, Cc] = t;
    const a = d(B, Cc), b = d(Cc, A), c = d(A, B);
    const centre = (u, v, w) => P((u * A.x + v * B.x + w * Cc.x) / (u + v + w),
      (u * A.y + v * B.y + w * Cc.y) / (u + v + w));
    const four = [centre(a, b, c), centre(-a, b, c), centre(a, -b, c), centre(a, b, -c)];
    tried++;
    for (let skip = 0; skip < 4; skip++) {
      const con = C.construct(state(...four.filter((_, i) => i !== skip)));
      const size = Math.max(1, ...four.map((q) => Math.abs(q.x) + Math.abs(q.y)));
      if (con.flat || !close(con.points.H, four[skip], 1e-6 * size)) inex++;
    }
    const excentral = C.construct(state(four[1], four[2], four[3]));
    const O = C.circumcentre(A, B, Cc);
    if (!close(excentral.N, O, 1e-6 * Math.max(1, excentral.r)) ||
        Math.abs(excentral.r - d(O, A)) > 1e-6 * excentral.r) inex++;
  }
  check("claim: incentre and excentres form an orthocentric system", inex === 0 && tried > 5000,
    `${inex} in ${tried}`);
}

/* ----------------------------------------------------- 4. special shapes */

{
  const places = (...t) => C.places(C.construct(state(...t))).length;
  equal("the opening triangle has nine different places", places(...C.start().points), 9);

  const rightC = [P(460, 20), P(20, 310), P(460, 310)];
  const rc = C.construct(state(...rightC));
  equal("a right angle is found", C.rightAngleAt(state(...rightC)), "C");
  check("then H is that corner", close(rc.points.H, rightC[2], 1e-9));
  equal("a scalene right triangle fills five places", places(...rightC), 5);
  check("two feet coincide there, so the orthic triangle is only a segment",
    close(rc.points.H_A, rc.points.H_B, 1e-9));
  check("the status says so", /right angle, so H sits on C/.test(C.describe(state(...rightC))) &&
    /only 5 places/.test(C.describe(state(...rightC))));
  equal("an isosceles right triangle fills four places",
    places(P(100, 100), P(100, 300), P(300, 300)), 4);

  const iso = [P(250, 40), P(150, 300), P(350, 300)];
  equal("an isosceles triangle fills eight places", places(...iso), 8);
  check("where M_A = H_A", /M_A = H_A/.test(C.describe(state(...iso))));

  const h = 100 * Math.sqrt(3);
  equal("an equilateral triangle fills six places",
    places(P(200, 40), P(100, 40 + h), P(300, 40 + h)), 6);

  /* Angles B - C = 90 degrees (B = 120, C = 30): the altitude from A only
     touches the circle. */
  const B = P(200, 300);
  const special = [P(150, 300 - 50 * Math.sqrt(3)), B, P(300, 300)];
  const sc = C.construct(state(...special));
  const angle = (v, p, q) => Math.acos(cosine(sub(p, v), sub(q, v))) * 180 / Math.PI;
  check("the test triangle has angles B = 120 and C = 30",
    Math.abs(angle(special[1], special[0], special[2]) - 120) < 1e-9 &&
    Math.abs(angle(special[2], special[0], special[1]) - 30) < 1e-9);
  check("when B - C = 90, A_H falls on H_A", close(sc.points.A_H, sc.points.H_A, 1e-9));
  check("and the status says so", /H_A = A_H/.test(C.describe(state(...special))));

  const flats = [
    [P(10, 10), P(100, 100), P(300, 300)],
    [P(10, 50), P(400, 50), P(200, 50)],
    [P(70, 10), P(70, 300), P(70, 100)],
    [P(100, 100), P(100, 100), P(300, 200)],
    [P(100, 100), P(300, 200), P(300, 200)],
    [P(100, 100), P(100, 100), P(100, 100)],
  ];
  let sound = true;
  for (const t of flats) {
    const con = C.construct(state(...t));
    const values = Object.values(con.points).flatMap((q) => [q.x, q.y]);
    if (!con.flat || con.N || values.some((v) => !Number.isFinite(v))) sound = false;
    if (!/straight line/.test(C.describe(state(...t)))) sound = false;
  }
  check("flat and coincident corners: no circle, no NaN, an honest status", sound);

  let finite = true, slivers = 0;
  const sliverList = [
    [P(10, 10), P(490, 340), P(250, 175)],
    [P(10, 100), P(490, 101), P(250, 100)],
    [P(10, 100), P(490, 100), P(11, 101)],
    [P(10, 10), P(11, 10), P(10, 340)],
    [P(10, 10), P(489, 339), P(490, 340)],
  ];
  const random = rng(41);
  for (let i = 0; i < 4000; i++) {
    const a = P(10 + Math.floor(random() * 400), 10 + Math.floor(random() * 300));
    const u = P(1 + Math.floor(random() * 80), Math.floor(random() * 30));
    const k = 2 + Math.floor(random() * 3);
    sliverList.push([a, P(a.x + u.x, a.y + u.y), P(a.x + k * u.x, a.y + k * u.y + 1)]);
  }
  for (const t of sliverList) {
    const s = state(...t), con = C.construct(s);
    const text = C.describe(s);
    if (/NaN|Infinity|undefined/.test(text)) finite = false;
    if (con.flat) continue;
    slivers++;
    const ring = C.circlePoints(con.N, con.r);
    if (ring.points.some((q) => !Number.isFinite(q.x) || !Number.isFinite(q.y))) finite = false;
    for (const [m, n] of C.GREY) {
      const clip = C.clipSegment(con.points[m], con.points[n]);
      if (clip && clip.some((q) => !(Math.abs(q.x) < 600 && Math.abs(q.y) < 450))) finite = false;
    }
    if (C.NINE.some((n) => Math.abs(d(con.points[n], con.N) - con.r) > 1e-6 * con.r)) finite = false;
  }
  check("slivers: finite drawing, clipped lines, nine points still on the circle",
    finite && slivers > 1000, String(slivers));

  /* The large-circle arc really passes through the points on the board. */
  const wide = C.construct(state(P(10, 100), P(490, 100), P(250, 101)));
  const arc = C.circlePoints(wide.N, wide.r);
  const nearArc = C.NINE.map((n) => wide.points[n])
    .filter((q) => q.x >= 0 && q.x <= 500 && q.y >= 0 && q.y <= 350)
    .every((q) => arc.points.some((a) => d(a, q) < 6));
  check("a huge circle is drawn as an arc that reaches the points on the board",
    !arc.closed && nearArc);

  const obtuse = state(P(100, 260), P(40, 300), P(460, 300));
  check("points off the board are named", /Off the board: H/.test(C.describe(obtuse)),
    C.describe(obtuse));
  /* "A circle in the triangle": the circle crosses at least one side line,
     so part of it is outside, unless the triangle is equilateral. */
  const reach = (t) => {
    const con = C.construct(state(...t));
    return Math.max(...[0, 1, 2].map((k) => {
      const u = t[(k + 1) % 3], w = t[(k + 2) % 3];
      return (con.r - d(con.N, C.foot(con.N, u, w))) / con.r;
    }));
  };
  check("correction: part of the circle is outside every triangle tried",
    proper.every((t) => reach(t) > 1e-9));
  check("except the equilateral one, where it only touches the sides",
    Math.abs(reach([P(200, 40), P(100, 40 + h), P(300, 40 + h)])) < 1e-9);

  const boxes = C.layoutLabels(
    C.NINE.map((n) => ({ text: n, at: P(250, 175), away: P(250, 200) })),
    () => ({ w: 26, h: 18 }), [P(250, 175)]);
  check("labels stay on the board",
    boxes.every((q) => q.x >= 13 && q.x <= 487 && q.y >= 9 && q.y <= 341));
  check("an illustration has no result", C.result(C.start()) === null);
}

done("six-point-circle");
