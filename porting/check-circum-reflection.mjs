#!/usr/bin/env node
"use strict";

/*
 * Logic test for circum-reflection/circum-reflection-core.js.
 *
 *   node porting/check-circum-reflection.mjs
 *
 * Section 2 transcribes the applet's own GeoSDoub methods a second time,
 * straight from the bytecode: Intersect, FindCircumcenter, GetCircle (with
 * its averaged radius), NearestPoint, ComputeAngle, FindOrientation,
 * Rotate, ReflectPointInLine and the circle Other() choice. Every result is
 * compared with the core on a grid over the whole board plus thousands of
 * seeded random positions.
 *
 * Section 3 checks the page's claim: the circumcircles of ABC, A K_b K_c,
 * B K_c K_a and C K_a K_b pass through one point Q. It also pins down the
 * cases where the claim needs a qualification: a right angle at a corner
 * makes that corner's reflection circle undefined (its three points are
 * collinear), and P at the orthocenter makes all four circles coincide.
 * A further property that fell out of the sweep is checked too: reflecting
 * P in the orthocenter leaves Q unchanged.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("circum-reflection/circum-reflection-core.js", "CircumReflectionCore");
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/* ------------------- a second, independent transcription of the bytecode */

function jIntersect(a, b, c, e) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - e.y, b2 = e.x - c.x, c2 = c.x * e.y - c.y * e.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

function jMid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }

function jCircumcenter(a, b, c) {
  const m1 = jMid(a, b), m2 = jMid(b, c);
  const p = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
  const q = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
  return jIntersect(m1, p, m2, q);
}

function jCircle(a, b, c) {
  const o = jCircumcenter(a, b, c);
  return { center: o, radius: (d(o, a) + d(o, b) + d(o, c)) / 3 };
}

function jSq(p, q) { return (p.x - q.x) ** 2 + (p.y - q.y) ** 2; }

/** GeoSDoub.NearestPoint(p,a,b): p itself within 0.1 of a, else the foot. */
function jFoot(p, a, b) {
  if (jSq(a, p) < 0.1) return { x: p.x, y: p.y };
  const t = ((b.x - a.x) * (p.x - a.x) + (b.y - a.y) * (p.y - a.y)) / jSq(a, b);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function jAngle(v, p, q) {
  const top = (jSq(v, p) + jSq(v, q) - jSq(p, q)) / 2;
  return Math.acos(top / (Math.sqrt(jSq(v, p)) * Math.sqrt(jSq(v, q))));
}

function jOrientation(p0, p1, p2) {
  const det = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x)
    + p0.x * p1.y - p1.x * p0.y;
  return det > 0 ? 1 : -1;
}

function jRotate(centre, p, angle, sign) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: centre.x + co * (p.x - centre.x) - sign * si * (p.y - centre.y),
    y: centre.y + sign * si * (p.x - centre.x) + co * (p.y - centre.y),
  };
}

/** GeoSDoub.ReflectPointInLine(p,a,b): rotate p about b by twice the angle. */
function jReflect(p, a, b) {
  return jRotate(b, p, 2 * jAngle(b, p, a), jOrientation(b, p, a));
}

/** The applet's Other(a, points): points[1] when points[0] is within 2 of a. */
function jOther(a, pts) {
  return d(a, pts[0]) < 2 ? pts[1] : pts[0];
}

/** Circle intersections from scratch, for the transcription's Q. */
function jCirclePoints(c1, c2) {
  const dx = c2.center.x - c1.center.x, dy = c2.center.y - c1.center.y;
  const dd = Math.hypot(dx, dy);
  if (!(dd > 1e-12) || dd > c1.radius + c2.radius || dd < Math.abs(c1.radius - c2.radius)) return [];
  const a = (c1.radius ** 2 - c2.radius ** 2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, c1.radius ** 2 - a * a));
  const mx = c1.center.x + (a * dx) / dd, my = c1.center.y + (a * dy) / dd;
  if (h < 1e-12) return [{ x: mx, y: my }];
  return [
    { x: mx - (dy * h) / dd, y: my + (dx * h) / dd },
    { x: mx + (dy * h) / dd, y: my - (dx * h) / dd },
  ];
}

/* ----------------------------------------------------------- the cases */

const exact = [
  ["opening", C.start()],
  ["equilateral", C.start({
    A: { x: 200, y: 45 }, B: { x: 200 - 72 * Math.sqrt(3), y: 165 },
    C: { x: 200 + 72 * Math.sqrt(3), y: 165 }, P: { x: 210, y: 150 },
  })],
  ["obtuse", C.start({
    A: { x: 45, y: 120 }, B: { x: 355, y: 120 }, C: { x: 180, y: 165 },
    P: { x: 120, y: 60 },
  })],
  ["isosceles", C.start({
    A: { x: 200, y: 35 }, B: { x: 75, y: 215 }, C: { x: 325, y: 215 },
    P: { x: 200, y: 190 },
  })],
  ["P outside", C.start({
    A: { x: 90, y: 180 }, B: { x: 310, y: 190 }, C: { x: 200, y: 60 },
    P: { x: 365, y: 35 },
  })],
  ["P on a sideline", C.start({
    A: { x: 80, y: 170 }, B: { x: 320, y: 170 }, C: { x: 200, y: 55 },
    P: { x: 200, y: 170 },
  })],
];

// Exhaustive grid: every combination of five corner spots and four P spots.
const gridCases = [];
const spots = [
  { x: 70, y: 60 }, { x: 330, y: 60 }, { x: 200, y: 205 },
  { x: 60, y: 200 }, { x: 340, y: 195 },
];
const pSpots = [
  { x: 200, y: 125 }, { x: 110, y: 150 }, { x: 290, y: 90 }, { x: 200, y: 30 },
];
for (const A of spots) for (const B of spots) for (const Cc of spots) {
  if (Math.abs(C.twiceArea(A, B, Cc)) < 4000) continue;
  for (const P of pSpots) gridCases.push(C.start({ A, B, C: Cc, P }));
}

const rand = rng(1958);
const randomCases = [];
for (let i = 0; i < 60000 && randomCases.length < 4000; i++) {
  const mk = () => ({ x: 20 + rand() * 440, y: 20 + rand() * 320 });
  const A = mk(), B = mk(), Cc = mk(), P = mk();
  if (Math.min(d(A, B), d(B, Cc), d(Cc, A)) < 45) continue;
  if (Math.abs(C.twiceArea(A, B, Cc)) < 4000) continue;
  randomCases.push(C.start({ A, B, C: Cc, P }));
}

const sample = [
  ...exact.map(([, s]) => s), ...gridCases, ...randomCases,
];

/* ------------------------------------------- 1. the rules of the demo */

{
  const s = C.start();
  const o = C.compute(s);
  check("the opening picture has four finite dots", [s.A, s.B, s.C, s.P].every(finite));
  const centre = { x: C.WIDTH / 2, y: C.HEIGHT / 2 };
  const ring = Math.min(C.WIDTH, C.HEIGHT) / 5;
  const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  check("the opening points sit at the applet's angles on one circle",
    ["A", "B", "C"].every((n) => Math.abs(d(s[n], centre) - ring) < 1e-9)
    && angDiff(Math.atan2(s.A.y - centre.y, s.A.x - centre.x), C.OPENING_ANGLES.A) < 1e-12
    && angDiff(Math.atan2(s.B.y - centre.y, s.B.x - centre.x), C.OPENING_ANGLES.B) < 1e-12
    && angDiff(Math.atan2(s.C.y - centre.y, s.C.x - centre.x), C.OPENING_ANGLES.C) < 1e-12);
  const pDist = d(s.P, centre);
  const pAng = Math.atan2(s.P.y - centre.y, s.P.x - centre.x);
  check("P starts inside the opening circle, in the applet's angle range",
    Math.abs(pDist - (ring - C.P_INSET)) < 1e-9
    && pAng >= Math.PI / 4 && pAng <= (3 * Math.PI) / 8);
  equal("the applet's switches start perpendiculars off, circles on, cross points off, names on",
    [s.perpendiculars, s.circles, s.crossPoints, s.names], [false, true, false, true]);
  equal("a fresh illustration is unexplored, with no result", [s.moves, s.explored, C.result(s)], [0, false, null]);
  check("legal moves cover four dots, four switches and reset", C.legalMoves(s).length === 9);
  const moved = C.move(s, { type: "point", name: "P", point: { x: 200, y: 80 } });
  check("dragging P leaves the corners alone",
    moved && moved.P.x === 200 && moved.P.y === 80 && moved.B.x === s.B.x && moved.C.y === s.C.y);
  check("an explored illustration is done, with no win or loss", C.result(moved) === "done");
  const ticked = C.move(s, { type: "option", key: "crossPoints", value: true });
  const unticked = C.move(ticked, { type: "option", key: "crossPoints", value: false });
  check("a switch can be ticked and unticked", ticked.crossPoints && !unticked.crossPoints && unticked.moves === 2);
  check("corners closer than a fingertip are refused",
    C.move(s, { type: "point", name: "C", point: s.B }) === null);
  check("P may be dragged anywhere, corners may not leave the board",
    C.move(s, { type: "point", name: "P", point: s.A }) !== null
    && C.move(s, { type: "point", name: "A", point: { x: -99, y: 999 } }).A.y === C.HEIGHT - C.PAD);
  check("unknown moves, bad switches and non-finite points are refused",
    C.move(s, { type: "point", name: "Q", point: s.A }) === null
    && C.move(s, { type: "option", key: "hint", value: true }) === null
    && C.move(s, { type: "option", key: "names", value: 1 }) === null
    && C.move(s, { type: "point", name: "B", point: { x: NaN, y: 10 } }) === null);
  const back = C.move(C.move(moved, { type: "option", key: "perpendiculars", value: true }), { type: "reset" });
  check("Reset restores the dots and keeps the switches",
    d(back.P, s.P) === 0 && back.perpendiculars && back.circles && back.explored);
  check("a nudge is one arrow-key step",
    d(C.nudge(s, "B", 3, -4).B, { x: s.B.x + 3, y: s.B.y - 4 }) < 1e-9);
  check("a move never changes the position it was given", s.moves === 0 && !s.explored);
  const pos = C.position(moved);
  pos.P.x = -1;
  check("the saved position is a copy, and carries the switches",
    moved.P.x === 200 && pos.perpendiculars === false && pos.circles === true && pos.names === true);
  check("the opening drawing is not degenerate and Q is marked", !o.degenerate && finite(o.Q));
  void o;
}

/* ------------------ 2. the core against the applet's own bytecode */

{
  let n = 0, circC = 0, circR = 0, refl = 0, feet = 0, cross = 0, qGap = 0, circN = 0;
  for (const s of sample) {
    const g = C.compute(s);
    if (g.degenerate) continue;
    const jKa = jReflect(s.P, s.B, s.C), jKb = jReflect(s.P, s.C, s.A), jKc = jReflect(s.P, s.A, s.B);
    if (![jKa, jKb, jKc, g.K.a, g.K.b, g.K.c].every(finite)) continue;
    const jCircum = jCircle(s.A, s.B, s.C);
    const jA = jCircle(s.A, jKb, jKc), jB = jCircle(s.B, jKc, jKa), jCc = jCircle(s.C, jKa, jKb);
    if (![jCircum, jA, jB, jCc].every((c) => finite(c.center) && Number.isFinite(c.radius))) continue;
    n++;
    const scale = Math.max(1, d(s.A, s.B), d(s.B, s.C), d(s.C, s.A));
    circC = Math.max(circC, d(jCircum.center, g.circles.circum.center),
      d(jA.center, g.circles.a.center), d(jB.center, g.circles.b.center), d(jCc.center, g.circles.c.center));
    circR = Math.max(circR, Math.abs(jCircum.radius - g.circles.circum.radius) / scale,
      Math.abs(jA.radius - g.circles.a.radius) / scale,
      Math.abs(jB.radius - g.circles.b.radius) / scale,
      Math.abs(jCc.radius - g.circles.c.radius) / scale);
    refl = Math.max(refl, d(jKa, g.K.a), d(jKb, g.K.b), d(jKc, g.K.c));
    feet = Math.max(feet, d(jFoot(s.P, s.B, s.C), g.feet.a),
      d(jFoot(s.P, s.C, s.A), g.feet.b), d(jFoot(s.P, s.A, s.B), g.feet.c));
    const jCross = [
      jIntersect(s.P, jKa, s.B, s.A), jIntersect(s.P, jKa, s.A, s.C),
      jIntersect(s.P, jKb, s.A, s.B), jIntersect(s.P, jKb, s.B, s.C),
      jIntersect(s.P, jKc, s.A, s.C), jIntersect(s.P, jKc, s.C, s.B),
    ];
    for (let i = 0; i < 6; i++) {
      if (finite(jCross[i]) && finite(g.cross[i])) cross = Math.max(cross, d(jCross[i], g.cross[i]) / scale);
    }
    const pts = jCirclePoints(jA, jCircum);
    if (pts.length === 2 && g.Q) {
      circN++;
      const jq = pts[0];
      const expected = d(pts[0], s.A) >= d(pts[1], s.A) ? pts[0] : pts[1];
      if (finite(expected)) qGap = Math.max(qGap, d(expected, g.Q) / scale);
      void jq;
    }
  }
  check("the bytecode comparison covered thousands of configurations", n > 3000, `${n}`);
  check("FindCircumcenter finds the same centres for all four circles", circC < 1e-6, `max ${circC}`);
  check("GetCircle's averaged radius matches", circR < 1e-7, `max ${circR}`);
  check("ReflectPointInLine (rotate by twice the angle) gives the same K points", refl < 1e-6, `max ${refl}`);
  check("NearestPoint gives the same three feet", feet < 1e-6, `max ${feet}`);
  check("Intersect gives the same cross points on the sidelines", cross < 1e-6, `max ${cross}`);
  check("the circle intersections were compared thousands of times", circN > 3000, `${circN}`);
  check("the second meeting Q matches the transcription", qGap < 1e-6, `max ${qGap}`);

  const a = { x: 100, y: 100 };
  check("Other() returns the second point when the first is at the corner",
    jOther(a, [{ x: 100.5, y: 100 }, { x: 180, y: 90 }]).x === 180
    && C.otherPoint(a, [{ x: 100.5, y: 100 }, { x: 180, y: 90 }]).x === 180);
  check("Other() returns the first point when the first is far away",
    jOther(a, [{ x: 180, y: 90 }, { x: 100, y: 100 }]).x === 180
    && C.otherPoint(a, [{ x: 180, y: 90 }, { x: 100, y: 100 }]).x === 180);
}

/* ---------------------------------------- 3. every claim on the page */

{
  let n = 0, qCircum = 0, qA = 0, qB = 0, qC = 0;
  let vertex = 0, mids = 0, doubling = 0, doublingN = 0, hN = 0, hGap = 0;
  for (const s of sample) {
    const g = C.compute(s);
    if (g.degenerate || g.invalidCircles.length || !g.Q || g.qState !== "ok") continue;
    const r = C.residuals(s, g);
    if (!r || !Number.isFinite(r.concur)) continue;
    n++;
    qCircum = Math.max(qCircum, r.qOn.circum);
    qA = Math.max(qA, r.qOn.a);
    qB = Math.max(qB, r.qOn.b);
    qC = Math.max(qC, r.qOn.c);
    vertex = Math.max(vertex, r.vertexDistances);
    mids = Math.max(mids, r.midpoints);

    // The angle at a corner doubles in its two reflections.
    for (const [V, X, Y, K1, K2] of [
      [s.A, s.B, s.C, g.K.b, g.K.c],
      [s.B, s.C, s.A, g.K.c, g.K.a],
      [s.C, s.A, s.B, g.K.a, g.K.b],
    ]) {
      if (d(V, K1) < 1 || d(V, K2) < 1 || d(V, s.P) < 1) continue;
      const theta = C.angleAt(V, X, Y);
      const got = C.angleAt(V, K1, K2);
      const expected = Math.min(Math.PI, Math.min(2 * theta, 2 * Math.PI - 2 * theta));
      if (Number.isFinite(got)) { doubling = Math.max(doubling, Math.abs(got - expected)); doublingN++; }
    }

    // Reflecting P in the orthocenter leaves Q where it was.
    if (g.H) {
      const Pp = { x: 2 * g.H.x - s.P.x, y: 2 * g.H.y - s.P.y };
      if (Pp.x >= C.PAD && Pp.x <= C.WIDTH - C.PAD && Pp.y >= C.PAD && Pp.y <= C.HEIGHT - C.PAD) {
        const g2 = C.compute({ ...s, P: Pp });
        if (g2.Q && g2.qState === "ok" && !g2.invalidCircles.length) {
          hN++;
          hGap = Math.max(hGap, d(g.Q, g2.Q));
        }
      }
    }
  }
  check("the page's claim was checked on thousands of drawings", n > 3000, `${n}`);
  check("Q lies on the triangle's circumcircle", qCircum < 1e-7, `max ${qCircum}`);
  check("Q lies on the circle through A, K_b and K_c", qA < 1e-7, `max ${qA}`);
  check("Q lies on the circle through B, K_c and K_a: the page's claim", qB < 1e-7, `max ${qB}`);
  check("Q lies on the circle through C, K_a and K_b: the page's claim", qC < 1e-7, `max ${qC}`);
  check("each corner is as far from a reflection as from P", vertex < 1e-9, `max ${vertex}`);
  check("each foot is the midpoint of P and its reflection", mids < 1e-9, `max ${mids}`);
  check("the reflections at a corner make twice the corner's angle", doublingN > 9000 && doubling < 1e-9,
    `${doublingN} corners, max ${doubling}`);
  check("reflecting P in the orthocenter leaves Q unchanged", hN > 500 && hGap < 1e-6,
    `${hN} pairs, max ${hGap}`);

  // The qualifications the bare statement needs.
  const right = C.start({
    A: { x: 100, y: 80 }, B: { x: 300, y: 80 }, C: { x: 100, y: 200 }, P: { x: 180, y: 130 },
  });
  const gr = C.compute(right);
  check("a right angle at A makes the A-circle's three points collinear, so that circle is not drawn",
    !gr.circles.a.valid && gr.circles.circum.valid && gr.circles.b.valid && gr.circles.c.valid
    && gr.Q === null && gr.qState === "no-circle");
  check("in that case the status line says which circle is missing",
    C.describe(right).includes("A, K_b and K_c"));

  const tri = C.start({
    A: { x: 90, y: 180 }, B: { x: 310, y: 90 }, C: { x: 170, y: 45 }, P: { x: 250, y: 160 },
  });
  const H = C.compute(tri).H;
  const atH = C.compute({ ...tri, P: H });
  check("P at the orthocenter: all four circles coincide and there is no single Q",
    H !== null && atH.qState === "coincident" && atH.Q === null
    && atH.circles.a.valid && atH.circles.b.valid && atH.circles.c.valid
    && d(atH.circles.a.center, atH.circles.circum.center) < 1e-9
    && Math.abs(atH.circles.a.radius - atH.circles.circum.radius) < 1e-9
    && Math.abs(atH.circles.b.radius - atH.circles.circum.radius) < 1e-9
    && Math.abs(atH.circles.c.radius - atH.circles.circum.radius) < 1e-9);

  const atA = C.compute({ ...tri, P: tri.A });
  check("P at a corner: the two reflections at that corner are the corner itself, so its circle is missing",
    !atA.circles.a.valid || d(atA.K.b, atA.A) < 1e-12);

  const collinear = C.start({
    A: { x: 80, y: 125 }, B: { x: 200, y: 125 }, C: { x: 320, y: 125 }, P: { x: 200, y: 60 },
  });
  const gc = C.compute(collinear);
  check("corners on one line have no circumcircle",
    gc.triangleDegenerate && !gc.circles.circum.valid);
  check("the status line handles the opening and the degenerate cases",
    C.describe(C.start()).includes("pass through Q")
    && C.describe(collinear).includes("one line")
    && C.describe({ ...tri, P: H }).includes("orthocenter"));
}

done("circum-reflection");
