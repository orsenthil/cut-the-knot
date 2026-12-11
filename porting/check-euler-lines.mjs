#!/usr/bin/env node
"use strict";

/*
 * Logic test for euler-lines/euler-lines-core.js.
 *
 *   node porting/check-euler-lines.mjs
 *
 * Sections: (1) the opening picture and the moves; (2) the core against a
 * second, literal transcription of the applet's own geometry (its line
 * intersection, its feet of altitudes, its circumcenter from two
 * perpendicular bisectors), over every triangle with corners on a 7 by 7
 * lattice and every kind of opening layout; (3) the claims of the applet's
 * page, over thousands of random pictures; (4) the exceptions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("euler-lines/euler-lines-core.js", "EulerLinesCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (p, q, tol) => p && q && dist(p, q) <= tol;

/* --------------------------------------- the applet's geometry, a second time */

const A_ = {
  /* GeoSDoub.Intersect: NaN when the determinant is under 1. */
  intersect(a, b, c, d) {
    const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
    const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
    const nx = B1 * C2 - B2 * C1, ny = C1 * A2 - C2 * A1, den = A1 * B2 - A2 * B1;
    return Math.abs(den) < 1 ? P(NaN, NaN) : P(nx / den, ny / den);
  },
  altitude(a, b, c) {
    return A_.intersect(a, P(a.x + (c.y - b.y), a.y - (c.x - b.x)), b, c);
  },
  circumcenter(a, b, c) {
    const m = P((a.x + b.x) / 2, (a.y + b.y) / 2), n = P((b.x + c.x) / 2, (b.y + c.y) / 2);
    return A_.intersect(m, P(m.x + (b.y - a.y), m.y - (b.x - a.x)),
      n, P(n.x + (c.y - b.y), n.y - (c.x - b.x)));
  },
  bary: (a, b, c) => P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3),
  bad: (p) => Number.isNaN(p.x) || Number.isNaN(p.y),
  orthocenter(a, b, c) {
    const fa = A_.altitude(a, b, c), fb = A_.altitude(b, c, a), fc = A_.altitude(c, a, b);
    if ([fa, fb, fc].some(A_.bad)) return null;
    const x = A_.intersect(a, fa, b, fb), y = A_.intersect(b, fb, c, fc), z = A_.intersect(c, fc, a, fa);
    if ([x, y, z].some(A_.bad)) return null;
    return { H: A_.bary(x, y, z), feet: [fa, fb, fc] };
  },
  /* DrawOnePoly: the Euler line runs through H and O when they are > 1 apart. */
  triangle(a, b, c) {
    const h = A_.orthocenter(a, b, c), o = A_.circumcenter(a, b, c);
    const O = A_.bad(o) ? null : o;
    return { H: h && h.H, feet: h && h.feet, O, G: A_.bary(a, b, c),
      euler: Boolean(h && O && dist(h.H, O) > 1) };
  },
  /* init: where the applet puts its points on a canvas of this size. */
  layout(w, h) {
    const fifth = Math.trunc(w / 5);
    return {
      A: P(2 * fifth, 40),
      p1: P(w - 20, Math.trunc(h / 2)),
      p2: [0, 1, 2].map((i) => P(w - fifth * (i + 1), h - 20)).concat([P(20, h - 20)]),
    };
  },
};

/* The four lines, as init builds them, and DrawAllPoly's three calls. */
function appletTriangles(pts, two) {
  const L = [[pts.A, pts.endD], [pts.A, pts.endC], [pts.A, pts.endB], [pts.baseRight, pts.baseLeft]];
  const x = (i, j) => A_.intersect(L[i][0], L[i][1], L[j][0], L[j][1]);
  const poly = (i, j, k) => [x(i, j), x(j, k), x(k, i)];
  const out = [poly(1, 2, 3)];
  if (!two) out.push(poly(0, 2, 3));
  out.push(poly(0, 1, 3));
  return out;
}

/* --------------------------------------------- 1. the opening and the moves */

{
  const s = C.start();
  const a = A_.layout(C.WIDTH, C.HEIGHT);
  equal("A as the applet places it", s.points.A, a.A);
  equal("base line as the applet places it", [s.points.baseRight, s.points.baseLeft], [a.p1, a.p2[3]]);
  equal("line ends as the applet places them", [s.points.endD, s.points.endC, s.points.endB], a.p2.slice(0, 3));
  equal("opening options: only ABC, ACD (and names, switched on here)", Object.entries(s.options)
    .filter(([, v]) => v).map(([k]) => k).sort(), ["names", "two"]);
  const x = C.crossings(s);
  check("B, C, D run left to right", x.B.x < x.C.x && x.C.x < x.D.x);
  equal("two triangles", C.triangles(s).map((t) => t.name), ["ABC", "ACD"]);
  const three = C.setOption(s, "two", false);
  equal("three triangles, in the applet's drawing order", C.triangles(three).map((t) => t.name), ["ABC", "ABD", "ACD"]);
  check("a new picture is not finished", C.result(s) === null);
  const moved = C.movePoint(C.setOption(s, "euler", true), "endC", P(250, 300));
  check("finished once explored with Euler lines on", C.result(moved) === "done");
  check("a move does not change the old position", s.points.endC.x === 240);
  equal("points stay on the board", C.movePoint(s, "A", P(-50, 900)).points.A,
    P(C.MARGIN, C.HEIGHT - C.MARGIN));
  check("unknown point, line or box is refused",
    C.movePoint(s, "B", P(1, 1)) === null && C.moveLine(s, "BC", 1, 1) === null && C.setOption(s, "x", true) === null);
  for (const [name, [p, q]] of Object.entries(C.LINES)) {
    const t = C.moveLine(s, name, -7, 5);
    const ok = C.POINTS.every((k) => {
      const d = k === p || k === q ? P(-7, 5) : P(0, 0);
      return t.points[k].x === s.points[k].x + d.x && t.points[k].y === s.points[k].y + d.y;
    });
    check(`dragging line ${name} slides its two points only`, ok);
  }
}

/* ---------------------------------------- 2. the same answers as the applet */

{
  const lattice = [];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) lattice.push(P(20 + 53 * i, 15 + 47 * j));
  let tested = 0, flat = 0, bad = 0, lines = 0, slivers = 0;
  for (let i = 0; i < 49; i++) for (let j = i + 1; j < 49; j++) for (let k = j + 1; k < 49; k++) {
    const [a, b, c] = [lattice[i], lattice[j], lattice[k]];
    const mine = C.centres(a, b, c), theirs = A_.triangle(a, b, c);
    if (!mine) { flat++; if (theirs.euler && theirs.H) bad++; continue; }
    tested++;
    /* On a thin sliver two altitudes are short and nearly parallel, and the
       applet's "determinant under 1" test gives up on the orthocenter. The
       core still finds it. */
    if (!theirs.H) {
      slivers++;
      const len = [a, b, c].map((v, n) => dist(v, mine.feet[n]));
      const least = Math.min(len[0] * len[1], len[1] * len[2], len[2] * len[0]);
      if (!(least < 60) || !near(mine.O, theirs.O, 1e-6)) bad++;
      continue;
    }
    if (!near(mine.G, theirs.G, 1e-7) || !near(mine.O, theirs.O, 1e-6) || !near(mine.H, theirs.H, 1e-6) ||
        mine.euler !== theirs.euler || !mine.feet.every((f, n) => near(f, theirs.feet[n], 1e-6))) bad++;
    if (mine.euler) lines++;
  }
  check("every lattice triangle: same H, O, G, feet and Euler line", bad === 0, `${bad} differ`);
  check("the applet gives up only on a few slivers", slivers < 0.002 * tested, `${slivers}`);
  check("that was every triple", tested + flat === (49 * 48 * 47) / 6, `${tested}+${flat}`);
  check("nearly all have an Euler line", lines > 0.99 * tested);
}

{
  const rand = rng(7);
  const pick = () => P(6 + rand() * 388, 6 + rand() * 348);
  let compared = 0, bad = 0;
  for (let n = 0; n < 5000; n++) {
    let s = C.setOption(C.start(), "two", n % 2 === 0);
    for (const k of C.POINTS) s = C.movePoint(s, k, pick());
    const mine = C.triangles(s), theirs = appletTriangles(s.points, s.options.two);
    if (mine.length !== theirs.length) { bad++; continue; }
    mine.forEach((t, i) => {
      if (theirs[i].some(A_.bad) || !t.centres || t.corners.some((p) => Math.hypot(p.x, p.y) > 5000)) return;
      compared++;
      /* The same three corners, in any order. */
      if (!t.corners.every((p) => theirs[i].some((q) => near(p, q, 1e-5)))) bad++;
    });
  }
  check("random pictures: the same triangles in the same order", bad === 0 && compared > 9000, `${bad} of ${compared}`);
}

/* ------------------------------------------------ 3. the claims of the page */

/* A picture with base line through `o` at angle t, B, C, D at b, c, d along
   it and A at height h over the point a. */
function picture(t, a, h, b, c, d) {
  const u = P(Math.cos(t), Math.sin(t)), o = P(200, 250);
  const at = (s, up = 0) => P(o.x + u.x * s + u.y * up, o.y + u.y * s - u.x * up);
  return { A: at(a, h), B: at(b), C: at(c), D: at(d), at, u };
}
/* Where the line through p in direction (q - r) meets line BD. */
const toBase = (g, p, q, r) => C.meet(p, P(p.x + q.x - r.x, p.y + q.y - r.y), g.B, g.D);

{
  const rand = rng(11);
  let n = 0, centroid = 0, circum = 0, ortho = 0, theorem = 0, converse = 0, meets = 0, formula = 0;
  while (n < 4000) {
    const b = -150 + rand() * 120, d = 30 + rand() * 120, h = 40 + rand() * 160;
    const a = -80 + rand() * 160, c = b + rand() * (d - b);
    const t = rand() * Math.PI * 2;
    const g = picture(t, a, h, b, c, d);
    const acd = C.centres(g.A, g.C, g.D), abc = C.centres(g.A, g.B, g.C);
    if (!acd || !abc || Math.min(c - b, d - c) < 5) continue;
    n++;
    const x = toBase(g, acd.G, g.B, g.A), y = toBase(g, abc.G, g.D, g.A);
    const third = C.meet(g.B, g.D, g.B, g.D) || P((g.B.x + g.C.x + g.D.x) / 3, (g.B.y + g.C.y + g.D.y) / 3);
    if (near(x, y, 1e-6) && near(x, third, 1e-6)) centroid++;
    if (near(toBase(g, acd.O, g.B, g.A), toBase(g, abc.O, g.D, g.A), 1e-4)) circum++;
    if (near(toBase(g, acd.H, g.B, g.A), toBase(g, abc.H, g.D, g.A), 1e-4)) ortho++;

    /* The special C, from the formula: heights measured from A's foot. */
    const bb = b - a, dd = d - a, bottom = h * h + 3 * bb * dd;
    if (Math.abs(bottom) < 0.05 * h * h) { theorem++; converse++; meets++; formula++; continue; }
    const star = a - (h * h * (bb + dd)) / bottom;
    const s = picture(t, a, h, b, star, d);
    const one = C.centres(s.A, s.C, s.D), two = C.centres(s.A, s.B, s.C);
    if (!one || !two || !one.euler || !two.euler || dist(s.C, s.B) < 2 || dist(s.C, s.D) < 2 ||
        dist(s.C, g.at(0)) > 2000) { theorem++; converse++; meets++; formula++; continue; }
    const ang1 = C.lineAngle(P(one.H.x - one.O.x, one.H.y - one.O.y), P(s.B.x - s.A.x, s.B.y - s.A.y));
    const ang2 = C.lineAngle(P(two.H.x - two.O.x, two.H.y - two.O.y), P(s.D.x - s.A.x, s.D.y - s.A.y));
    if (ang1 < 1e-4) formula++;
    if (ang2 < 1e-4) theorem++;
    const X = C.meet(one.O, one.H, two.O, two.H);
    const T = P((s.B.x + s.C.x + s.D.x) / 3, (s.B.y + s.C.y + s.D.y) / 3);
    if (near(X, T, 1e-4)) meets++;
    /* Converse: sliding C, ABC's line is parallel to AD only where ACD's is. */
    let same = true;
    for (const off of [-9, -3, 3, 9]) {
      const w = picture(t, a, h, b, star + off, d);
      const p = C.centres(w.A, w.C, w.D), q = C.centres(w.A, w.B, w.C);
      if (!p || !q || !p.euler || !q.euler) continue;
      const m1 = C.lineAngle(P(p.H.x - p.O.x, p.H.y - p.O.y), P(w.B.x - w.A.x, w.B.y - w.A.y));
      const m2 = C.lineAngle(P(q.H.x - q.O.x, q.H.y - q.O.y), P(w.D.x - w.A.x, w.D.y - w.A.y));
      if (m1 < 1e-5 || m2 < 1e-5) same = false;
    }
    if (same) converse++;
  }
  check("claim: lines through the two centroids meet on BD, at (B+C+D)/3", centroid === n, `${centroid}/${n}`);
  check("claim: the same for the circumcenters", circum === n, `${circum}/${n}`);
  check("and for the orthocenters", ortho === n, `${ortho}/${n}`);
  check("the formula for C makes ACD's Euler line parallel to AB", formula === n, `${formula}/${n}`);
  check("claim: then ABC's Euler line is parallel to AD", theorem === n, `${theorem}/${n}`);
  check("claim: and the two lines meet on BD", meets === n, `${meets}/${n}`);
  check("away from that C neither line is parallel", converse === n, `${converse}/${n}`);
}

/* The button: from random positions of the real board. */
{
  const rand = rng(23);
  let made = 0, right = 0, refused = 0, inside = 0;
  for (let n = 0; n < 4000; n++) {
    let s = C.start();
    s = C.movePoint(s, "A", P(40 + rand() * 320, 10 + rand() * 150));
    s = C.movePoint(s, "endB", P(10 + rand() * 120, 340));
    s = C.movePoint(s, "endD", P(250 + rand() * 140, 340));
    const next = C.makeParallel(s);
    if (!next) { refused++; continue; }
    made++;
    const e = next.points.endC;
    if (e.x >= C.MARGIN - 1e-6 && e.x <= C.WIDTH - C.MARGIN + 1e-6 &&
        e.y >= C.MARGIN - 1e-6 && e.y <= C.HEIGHT - C.MARGIN + 1e-6) inside++;
    const m = C.measure(next);
    if ((m.acd === null || m.acd < 1e-3) && (m.abc === null || m.abc < 1e-3)) right++;
  }
  check("Make them parallel works from nearly any picture", made > 3900, `${made}, refused ${refused}`);
  check("and leaves the line's end on the board", inside === made, `${inside}/${made}`);
  check("and both Euler lines are then parallel", right === made, `${right}/${made}`);
  const opened = C.measure(C.makeParallel(C.start()));
  check("from the opening picture the button gives a visible meeting point", opened.parallel &&
    opened.meet.x > 0 && opened.meet.x < C.WIDTH && opened.meet.y > 0 && opened.meet.y < C.HEIGHT);
}

/* --------------------------------------------------------- 4. the exceptions */

{
  /* ABC equilateral: ACD's line is parallel to AB, but ABC has none. */
  const h = 120, side = (2 * h) / Math.sqrt(3);
  let ok = true;
  for (const d of [60, 130, 220]) {
    const g = picture(0.3, 0, h, -side / 2, side / 2, d);
    const abc = C.centres(g.A, g.B, g.C), acd = C.centres(g.A, g.C, g.D);
    const ang = C.lineAngle(P(acd.H.x - acd.O.x, acd.H.y - acd.O.y), P(g.B.x - g.A.x, g.B.y - g.A.y));
    if (abc.euler || ang > 1e-6) ok = false;
  }
  check("when ABC is equilateral it has no Euler line, though ACD's is parallel to AB", ok);

  /* ABD equilateral: every C works. */
  let all = true;
  for (let c = -side / 2 + 4; c < side / 2 - 3; c += 3.7) {
    const g = picture(-0.2, 0, h, -side / 2, c, side / 2);
    const acd = C.centres(g.A, g.C, g.D), abc = C.centres(g.A, g.B, g.C);
    const a1 = C.lineAngle(P(acd.H.x - acd.O.x, acd.H.y - acd.O.y), P(g.B.x - g.A.x, g.B.y - g.A.y));
    const a2 = C.lineAngle(P(abc.H.x - abc.O.x, abc.H.y - abc.O.y), P(g.D.x - g.A.x, g.D.y - g.A.y));
    if (a1 > 1e-6 || a2 > 1e-6) all = false;
  }
  check("when ABD is equilateral every C works", all);
  let s = C.start();
  s.points = { A: P(200, 40), baseRight: P(380, 240), baseLeft: P(20, 240),
    endB: P(200 - 200 / Math.sqrt(3), 240), endC: P(230, 300), endD: P(200 + 200 / Math.sqrt(3), 240) };
  check("and the core says so", C.parallelC(s).any === true);

  /* A on the base line: every triangle is flat. */
  s = C.start();
  s.points.A = P(200, 260);
  s.points.baseRight = P(380, 260);
  s.points.baseLeft = P(20, 260);
  check("A on the base line: nothing to draw, nothing to find",
    C.triangles(s).every((t) => !t.centres) && C.makeParallel(s) === null);
  /* A line parallel to the base never crosses it. */
  s = C.movePoint(C.start(), "endB", P(250, 40));
  s.points.baseRight = P(380, 200);
  s.points.baseLeft = P(20, 200);
  const x = C.crossings(s);
  check("a line parallel to the base gives no point and no triangle",
    x.B === null && C.triangles(s)[0].centres === null);
  check("an equilateral triangle has no Euler line",
    C.centres(P(0, 0), P(100, 0), P(50, 50 * Math.sqrt(3))).euler === false);
}

done("euler-lines");
