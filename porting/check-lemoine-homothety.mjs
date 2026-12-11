#!/usr/bin/env node
"use strict";

/*
 * Logic test for lemoine-homothety/lemoine-homothety-core.js.
 *
 *   node porting/check-lemoine-homothety.mjs
 *
 * The core is a transcription of the LemoineHomothety applet's arithmetic
 * (GeoSDoub in CTKGeometry). This test transcribes the same constructions a
 * second time, in a different style - homogeneous line coordinates, the
 * angle-bisector theorem, a linear solve for the circumcentre - and compares
 * the two over a grid of triangles and a spread of T values. It then checks
 * the claims of the cut-the-knot pages:
 *
 *   - K is the Lemoine point (symmedian point) of ABC and of A'B'C';
 *   - the six crossings of the side lines lie on one circle for every T;
 *   - the applet's two half-circles are the same circle;
 *   - its centre is the midpoint of the two triangles' circumcentres;
 *   - the hexagon's sides alternate parallels and equal antiparallels;
 *   - the other hexagon has parallel opposite sides and equal diagonals;
 *   - the "Base Triangle" box draws the pedal triangle of K stretched by 2T,
 *     not the base triangle itself as the page says.
 *
 * Points that the applet's own guards make undefined (two nearly parallel
 * lines, determinant under 1) are counted and skipped, never compared.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("lemoine-homothety/lemoine-homothety-core.js", "LemoineHomothetyCore");

const close = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
const near = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  close(p.x, q.x, tol) && close(p.y, q.y, tol);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const relClose = (a, b, rel = 1e-7) =>
  Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------- a second transcription of the applet's maths */

/* Lines as homogeneous triples: a x + b y + c = 0. */
const lineThrough = (p, q) => {
  const a = p.y - q.y;
  const b = q.x - p.x;
  return [a, b, -(a * p.x + b * p.y)];
};
const parallelThrough = (p, u, v) => {
  const a = v.y - u.y;                 // the direction (v - u) turned into
  const b = u.x - v.x;                 // the normal (a, b)
  return [a, b, -(a * p.x + b * p.y)];
};
const meet = (l1, l2) => {
  const x = l1[1] * l2[2] - l1[2] * l2[1];
  const y = l1[2] * l2[0] - l1[0] * l2[2];
  const w = l1[0] * l2[1] - l1[1] * l2[0];
  return { x: x / w, y: y / w };        // w = 0 gives the applet's NaN
};
const onLine = (p, l, rel = 1e-9) =>
  finite(p) && Math.abs(l[0] * p.x + l[1] * p.y + l[2]) <=
    rel * Math.max(1, Math.hypot(l[0], l[1])) * Math.max(1, Math.abs(p.x), Math.abs(p.y));

/* The angle bisector at a meets bc at the point dividing bc in ab : ac. */
const bisectorFoot = (a, b, c) => {
  const ab = Math.hypot(a.x - b.x, a.y - b.y);
  const ac = Math.hypot(a.x - c.x, a.y - c.y);
  const t = ab / (ab + ac);
  return { x: b.x + t * (c.x - b.x), y: b.y + t * (c.y - b.y) };
};

/* Textbook reflection of p in the line through a and b. */
const reflectStd = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  const foot = { x: a.x + dx * t, y: a.y + dy * t };
  return { x: 2 * foot.x - p.x, y: 2 * foot.y - p.y };
};

/* The Lemoine point as the meet of two symmedians, each a mirrored median. */
const symmedianConstruction = (a, b, c) => {
  const ma = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const mb = { x: (c.x + a.x) / 2, y: (c.y + a.y) / 2 };
  const ba = bisectorFoot(a, b, c);
  const bb = bisectorFoot(b, c, a);
  const ra = reflectStd(ma, a, ba);
  const rb = reflectStd(mb, b, bb);
  const fa = meet(lineThrough(ra, a), lineThrough(b, c));
  const fb = meet(lineThrough(rb, b), lineThrough(c, a));
  return meet(lineThrough(fa, a), lineThrough(fb, b));
};

/* Circumcentre by solving two perpendicular-bisector equations. */
const circumcenterStd = (a, b, c) => {
  const rows = [[a, b], [b, c]].map(([p, q]) => [
    2 * (q.x - p.x), 2 * (q.y - p.y),
    q.x * q.x + q.y * q.y - p.x * p.x - p.y * p.y,
  ]);
  const det = rows[0][0] * rows[1][1] - rows[0][1] * rows[1][0];
  return {
    x: (rows[0][2] * rows[1][1] - rows[0][1] * rows[1][2]) / det,
    y: (rows[0][0] * rows[1][2] - rows[0][2] * rows[1][0]) / det,
  };
};

/* DrawHomothetic's six crossings straight from the bytecode, in homogeneous
 * coordinates (so the tiny-triangle branch is visibly the same six lines). */
const sixFromBytecode = (a, b, c, ap, bp, cp) => {
  const average = (Math.hypot(ap.x - bp.x, ap.y - bp.y) +
    Math.hypot(bp.x - cp.x, bp.y - cp.y) +
    Math.hypot(cp.x - ap.x, cp.y - ap.y)) / 3;
  const small = average < 5;
  const ab = lineThrough(a, b), bc = lineThrough(b, c), ca = lineThrough(c, a);
  const abp = lineThrough(ap, bp), bcp = lineThrough(bp, cp), cap = lineThrough(cp, ap);
  const throughAp = parallelThrough(ap, a, b);
  const throughBp = parallelThrough(bp, b, c);
  const throughCp = parallelThrough(cp, c, a);
  return {
    small,
    P14: meet(small ? throughAp : abp, ca),
    P15: meet(small ? throughCp : cap, bc),
    P16: meet(small ? throughBp : bcp, ab),
    P17: meet(small ? throughAp : abp, bc),
    P18: meet(small ? throughCp : cap, ab),
    P19: meet(small ? throughBp : bcp, ca),
  };
};

/* ------------------------------------------------------------ the shapes */

/* Integer triangles on a grid, plus seeded random ones, non-degenerate. */
const triangles = [];
for (let bx = 20; bx <= 80; bx += 15) {
  for (let cx = 0; cx <= 80; cx += 20) {
    for (let cy = 10; cy <= 80; cy += 14) {
      const A = { x: 0, y: 0 }, B = { x: bx, y: 0 }, Cc = { x: cx, y: cy };
      const area = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
      if (Math.abs(area) > 50) triangles.push([A, B, Cc]);
    }
  }
}
const rand = rng(20261210);
for (let i = 0; i < 120; i++) {
  const t = [0, 1, 2].map(() => ({ x: Math.round(rand() * 160 - 40), y: Math.round(rand() * 160 - 40) }));
  const [A, B, Cc] = t;
  const area = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
  if (Math.abs(area) > 30) triangles.push(t);
}

/* Every scrollbar value for a few triangles; a spread for all of them. */
const allT = [];
for (let v = -500; v <= 500; v++) allT.push(v / 125);
const someT = allT.filter((t, i) => i % 40 === 0 || i === 250);

/* The applet's Intersect treats |det| < 1 as parallel, so a very thin
 * triangle can make a crossing undefined. The circle and hexagon claims are
 * checked on triangles comfortably away from that guard. */
const goodTriangles = triangles.filter(([A, B, Cc]) => {
  const area = Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x)) / 2;
  const longest = Math.max(Math.hypot(B.x - Cc.x, B.y - Cc.y),
    Math.hypot(Cc.x - A.x, Cc.y - A.y), Math.hypot(A.x - B.x, A.y - B.y));
  return 2 * area / longest > 15;
});
const goodSet = new Set(goodTriangles);

/* ------------------------------------------------ 1. the starting picture */

{
  const v = C.defaultTriangle(680, 550);
  const radius = Math.min(Math.trunc(680 / 4), Math.trunc(550 / 4));
  check("GetPoint: the corners sit on a circle of radius min(w,h)/4", radius === 137);
  check("GetPoint: 0, 120 and 240 degrees about the centre", near(v[0], { x: 477, y: 275 }) &&
    near(v[1], { x: 340 - radius / 2, y: 275 + radius * Math.sqrt(3) / 2 }) &&
    near(v[2], { x: 340 - radius / 2, y: 275 - radius * Math.sqrt(3) / 2 }));

  const s = C.start({ width: 680, height: 550 });
  check("the applet starts at T = -0.5", s.T === -0.5);
  check("no box is ticked at the start", Object.values(s.show).every((on) => on === false));
  check("the scrollbar range is -4 to 4", C.T_MIN === -4 && C.T_MAX === 4 && close(C.T_STEP, 1 / 125, 1e-12));
  check("setT clamps to the scrollbar's range", C.setT(s, -99).T === -4 && C.setT(s, 99).T === 4);
  check("an illustration never wins or loses", C.result(s) === null);
  const moved = C.move(s, { type: "vertex", name: "B", point: { x: 12, y: 34 } });
  check("dragging B moves only B", near(moved.ABC[1], { x: 12, y: 34 }) && near(moved.ABC[0], s.ABC[0]));
  const ticked = C.move(s, { type: "toggle", name: "tucker", on: true });
  check("ticking a box keeps the triangle and the stretch",
    ticked.show.tucker === true && near(ticked.ABC[2], s.ABC[2]) && ticked.T === s.T);
  const reset = C.reset(ticked, { width: 680, height: 550 });
  check("reset returns the triangle and T, keeping the boxes",
    near(reset.ABC[0], C.defaultTriangle(680, 550)[0]) && reset.T === -0.5 && reset.show.tucker === true);
}

/* ------------------------------- 2. K is the Lemoine point, every triangle */

{
  let worst = 0, worstStd = 0, skipped = 0;
  for (const [A, B, Cc] of triangles) {
    const k = C.lemoinePoint(A, B, Cc);
    const k2 = C.symmedianPoint(A, B, Cc);
    const k3 = symmedianConstruction(A, B, Cc);
    if (!finite(k) || !finite(k2) || !finite(k3)) { skipped++; continue; }
    worst = Math.max(worst, Math.hypot(k.x - k2.x, k.y - k2.y));
    worstStd = Math.max(worstStd, Math.hypot(k.x - k3.x, k.y - k3.y));
  }
  check(`K matches the barycentric a²:b²:c² over ${triangles.length - skipped} triangles`,
    worst < 1e-6, `worst gap ${worst}`);
  check("K matches a second symmedian construction (bisector theorem + reflection)",
    worstStd < 1e-6, `worst gap ${worstStd}`);
  check(`only very thin triangles trip the applet's guard (${skipped} skipped)`,
    skipped < triangles.length * 0.1);

  // The foot of the A-symmedian divides BC in AB² : AC².
  let ratioWorst = 0;
  for (const [A, B, Cc] of triangles) {
    const ma = { x: (B.x + Cc.x) / 2, y: (B.y + Cc.y) / 2 };
    const ba = bisectorFoot(A, B, Cc);
    const ra = reflectStd(ma, A, ba);
    const foot = meet(lineThrough(ra, A), lineThrough(B, Cc));
    if (!finite(foot)) continue;
    const bd = Math.hypot(foot.x - B.x, foot.y - B.y);
    const dc = Math.hypot(foot.x - Cc.x, foot.y - Cc.y);
    const want = (Math.hypot(A.x - B.x, A.y - B.y) ** 2) / (Math.hypot(A.x - Cc.x, A.y - Cc.y) ** 2);
    ratioWorst = Math.max(ratioWorst, Math.abs(bd / dc - want));
  }
  check("the A-symmedian's foot splits BC as AB² : AC²", ratioWorst < 1e-6, `worst ${ratioWorst}`);
}

/* --------------------------- 3. the six crossings, the circle, the hexagons */

{
  const keys = ["P14", "P15", "P16", "P17", "P18", "P19"];
  let sixWorst = 0, circleWorst = 0, midWorst = 0, antiparallelWorst = 0;
  let comparisons = 0, circlesCompared = 0, hexagons = 0, undefinedPoints = 0;
  let offLines = 0, parallelSideFails = 0, oppositeFails = 0, diagonalFails = 0;
  let orthicFails = 0, orthicCases = 0;

  for (const tri of triangles) {
    const [A, B, Cc] = tri;
    const wellShaped = goodSet.has(tri);
    const sidesABC = [lineThrough(A, B), lineThrough(B, Cc), lineThrough(Cc, A)];
    for (const T of someT) {
      const pic = C.homotheticScene(A, B, Cc, T);
      const second = sixFromBytecode(A, B, Cc, pic.A2, pic.B2, pic.C2);
      const sidesImg = [lineThrough(pic.A2, pic.B2), lineThrough(pic.B2, pic.C2), lineThrough(pic.C2, pic.A2)];

      for (const key of keys) {
        if (finite(pic.six[key]) && finite(second[key])) {
          sixWorst = Math.max(sixWorst, Math.hypot(pic.six[key].x - second[key].x,
            pic.six[key].y - second[key].y));
          comparisons++;
        } else {
          undefinedPoints++;
        }
        const p = pic.six[key];
        if (finite(p) && !(sidesABC.some((l) => onLine(p, l)) && sidesImg.some((l) => onLine(p, l)))) {
          offLines++;
        }
      }

      // The applet's two circles are one circle, through all six points.
      const r = pic.redCircle, bl = pic.blueCircle;
      if (Number.isFinite(r.radius) && Number.isFinite(bl.radius)) {
        const scale = Math.max(1, Math.abs(r.radius),
          ...keys.filter((k) => finite(pic.six[k]))
            .map((k) => Math.max(Math.abs(pic.six[k].x), Math.abs(pic.six[k].y))));
        circleWorst = Math.max(circleWorst,
          Math.abs(r.center.x - bl.center.x) / scale,
          Math.abs(r.center.y - bl.center.y) / scale,
          Math.abs(r.radius - bl.radius) / scale);
        for (const key of keys) {
          if (finite(pic.six[key])) {
            const gap = Math.abs(Math.hypot(pic.six[key].x - r.center.x,
              pic.six[key].y - r.center.y) - r.radius);
            circleWorst = Math.max(circleWorst, gap / scale);
          }
        }
        circlesCompared++;

        // Its centre is the midpoint of the two triangles' circumcentres.
        const o = circumcenterStd(A, B, Cc);
        const o2 = circumcenterStd(pic.A2, pic.B2, pic.C2);
        midWorst = Math.max(midWorst,
          Math.abs(r.center.x - (o.x + o2.x) / 2) / scale,
          Math.abs(r.center.y - (o.y + o2.y) / 2) / scale);
      }

      // The Tucker hexagon, as a cycle: P15 P18 P14 P17 P16 P19. Its sides
      // 0, 2, 4 lie on the image triangle's sides; 1, 3, 5 are the
      // antiparallels, and they are equal. Checked on well-shaped triangles.
      const cycle = [pic.six.P15, pic.six.P18, pic.six.P14, pic.six.P17, pic.six.P16, pic.six.P19];
      const side = (i) => [cycle[i], cycle[(i + 1) % 6]];
      if (wellShaped) {
        [0, 2, 4].forEach((i) => {
          const [p, q] = side(i);
          const line = sidesImg[[2, 0, 1][i / 2]];
          if (!onLine(p, line) || !onLine(q, line)) parallelSideFails++;
        });
        const lens = [1, 3, 5].map((i) => {
          const [p, q] = side(i);
          return Math.hypot(q.x - p.x, q.y - p.y);
        });
        if (lens.every(Number.isFinite)) {
          const biggest = Math.max(...lens, 1e-9);
          antiparallelWorst = Math.max(antiparallelWorst,
            ...lens.map((len) => Math.abs(len - biggest) / biggest));
        }

        // The page's first sentence: the other three sides are parallel to
        // the sides of the orthic triangle (the feet of the altitudes). A
        // right triangle has a degenerate orthic triangle, so it is skipped.
        const orthic = [
          [C.nearestPoint(A, B, Cc), C.nearestPoint(B, Cc, A)],
          [C.nearestPoint(B, Cc, A), C.nearestPoint(Cc, A, B)],
          [C.nearestPoint(Cc, A, B), C.nearestPoint(A, B, Cc)],
        ];
        const orthicSize = Math.min(...orthic.map(([p, q]) => Math.hypot(q.x - p.x, q.y - p.y)));
        const parallelGap = (u, v) => {
          const d1 = { x: u[1].x - u[0].x, y: u[1].y - u[0].y };
          const d2 = { x: v[1].x - v[0].x, y: v[1].y - v[0].y };
          const sizes = Math.hypot(d1.x, d1.y) * Math.hypot(d2.x, d2.y);
          return sizes > 1e-12 ? Math.abs(d1.x * d2.y - d1.y * d2.x) / sizes : 1;
        };
        if (orthicSize > 1) {
          orthicCases++;
          [1, 3, 5].forEach((i) => {
            const [p, q] = side(i);
            if (Math.min(...orthic.map((v) => parallelGap([p, q], v))) > 1e-7) orthicFails++;
          });
        }
      }

      // The other hexagon: opposite sides parallel, three equal diagonals.
      const h2 = [pic.six.P15, pic.six.P17, pic.six.P14, pic.six.P19, pic.six.P16, pic.six.P18];
      if (h2.every(finite)) {
        hexagons++;
        const dir = (p, q) => ({ x: q.x - p.x, y: q.y - p.y });
        for (let i = 0; i < 3; i++) {
          const d1 = dir(h2[i], h2[(i + 1) % 6]);
          const d2 = dir(h2[(i + 3) % 6], h2[(i + 4) % 6]);
          const sizes = Math.hypot(d1.x, d1.y) * Math.hypot(d2.x, d2.y);
          if (sizes > 1e-12 && Math.abs(d1.x * d2.y - d1.y * d2.x) / sizes > 1e-7) oppositeFails++;
        }
        const diagonals = [0, 1, 2].map((i) =>
          Math.hypot(h2[i].x - h2[(i + 3) % 6].x, h2[i].y - h2[(i + 3) % 6].y));
        if (!relClose(diagonals[0], diagonals[1]) || !relClose(diagonals[1], diagonals[2])) diagonalFails++;
      }
    }
  }

  check(`the six crossings match the bytecode transcription (${comparisons} comparisons)`,
    comparisons > 2000 && sixWorst < 1e-6, `worst ${sixWorst}`);
  check("every defined crossing lies on one side of each triangle", offLines === 0,
    `${offLines} off`);
  check(`the applet's guards leave ${undefinedPoints} crossings undefined (of ${comparisons + undefinedPoints})`,
    undefinedPoints < (comparisons + undefinedPoints) * 0.1);
  check(`the two half-circles are one circle through all six (${circlesCompared} circles)`,
    circlesCompared > 300 && circleWorst < 1e-6, `worst relative ${circleWorst}`);
  check("the Tucker circle's centre is the midpoint of the two circumcentres",
    midWorst < 1e-6, `worst relative ${midWorst}`);
  check("alternate Tucker sides lie on the image triangle's sides", parallelSideFails === 0);
  check("the three antiparallel Tucker sides are equal", antiparallelWorst < 1e-7,
    `worst relative ${antiparallelWorst}`);
  check("and parallel to the sides of the orthic triangle", orthicCases > 500 && orthicFails === 0,
    `${orthicFails} of ${orthicCases}`);
  check("the other hexagon has opposite sides parallel", oppositeFails === 0);
  check("the other hexagon has three equal diagonals", diagonalFails === 0);
  check("the other hexagon was checked on many stretches", hexagons > 300);
}

/* ------------------------------ 4. K is the Lemoine point of the image too */

{
  let worst = 0, cases = 0;
  for (const [A, B, Cc] of triangles) {
    for (const T of [-4, -2, -0.5, 0.3, 2, 4]) {
      const pic = C.homotheticScene(A, B, Cc, T);
      const k2 = C.symmedianPoint(pic.A2, pic.B2, pic.C2);
      if (!finite(pic.K) || !finite(k2)) continue;
      cases++;
      worst = Math.max(worst, Math.hypot(pic.K.x - k2.x, pic.K.y - k2.y) /
        Math.max(1, Math.hypot(pic.K.x, pic.K.y), Math.hypot(k2.x, k2.y)));
    }
  }
  check(`K is the Lemoine point of the homothetic triangle as well (${cases} cases)`,
    cases > 1000 && worst < 1e-6, `worst ${worst}`);
}

/* ------------------------ 5. the Base Triangle box, against the page's claim */

{
  let stretchedWorst = 0, medianWorst = 0, equalsBase = 0, cases = 0;
  for (const [A, B, Cc] of triangles) {
    for (const T of [-2, -0.5, 0.3, 1.5]) {
      const pic = C.homotheticScene(A, B, Cc, T);
      if (!finite(pic.K)) continue;
      const ped = C.pedalScene(pic.K, pic.A2, pic.B2, pic.C2);
      const base = [C.nearestPoint(pic.K, B, Cc), C.nearestPoint(pic.K, Cc, A), C.nearestPoint(pic.K, A, B)];
      const expected = base.map((p) => C.homothetic(pic.K, p, 2 * T));
      ped.feet.forEach((p, i) => {
        const scale = Math.max(1, Math.hypot(p.x, p.y), Math.hypot(expected[i].x, expected[i].y));
        stretchedWorst = Math.max(stretchedWorst, Math.hypot(p.x - expected[i].x, p.y - expected[i].y) / scale);
      });
      // Each drawn median goes through K: K is the centroid of its pedal triangle.
      for (const [p, q] of ped.medians) {
        const d = { x: q.x - p.x, y: q.y - p.y };
        const w = { x: pic.K.x - p.x, y: pic.K.y - p.y };
        const scale = Math.hypot(d.x, d.y);
        medianWorst = Math.max(medianWorst, Math.abs(d.x * w.y - d.y * w.x) / (scale * scale));
      }
      cases++;
      const abc = [A, B, Cc];
      if (ped.feet.every((p, i) => near(p, abc[i], 1e-6))) equalsBase++;
    }
  }
  check(`the Base Triangle feet are the pedal triangle of ABC stretched by 2T about K (${cases} cases)`,
    cases > 1000 && stretchedWorst < 1e-6, `worst ${stretchedWorst}`);
  check("its three medians pass through K (K is the centroid of its pedal triangle)",
    medianWorst < 1e-6, `worst ${medianWorst}`);
  check(`the page's claim that the feet are ABC itself fails in every one of ${cases} cases`,
    equalsBase === 0);
}

/* ------------------------------- 6. the degenerate fix-up is the same lines */

{
  let worst = 0, smalls = 0, compared = 0;
  for (const [A, B, Cc] of triangles.slice(0, 80)) {
    for (const T of [-0.01, 0.01, 0.02, -0.03]) {
      const pic = C.homotheticScene(A, B, Cc, T);
      if (!pic.six.small) continue;
      smalls++;
      const direct = {
        P14: meet(lineThrough(pic.A2, pic.B2), lineThrough(A, Cc)),
        P15: meet(lineThrough(pic.A2, pic.C2), lineThrough(B, Cc)),
        P16: meet(lineThrough(pic.B2, pic.C2), lineThrough(A, B)),
        P17: meet(lineThrough(pic.A2, pic.B2), lineThrough(B, Cc)),
        P18: meet(lineThrough(pic.A2, pic.C2), lineThrough(A, B)),
        P19: meet(lineThrough(pic.B2, pic.C2), lineThrough(A, Cc)),
      };
      for (const key of Object.keys(direct)) {
        if (finite(direct[key]) && finite(pic.six[key])) {
          compared++;
          worst = Math.max(worst, Math.hypot(direct[key].x - pic.six[key].x, direct[key].y - pic.six[key].y));
        }
      }
    }
  }
  check(`the tiny-triangle fix-up draws the same six points (${smalls} cases, ${compared} points)`,
    smalls > 20 && worst < 1e-6, `worst ${worst}`);
}

/* ------------------------------------ 7. the applet's own guards, by hand */

{
  // GeoSDoub.Intersect: |det| < 1 is treated as parallel.
  const parallel = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 5 }, { x: 100, y: 5 });
  check("parallel lines give the applet's NaN", !finite(parallel));
  const tilted = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 5 }, { x: 100, y: 5.02 });
  check("a determinant just over 1 is not parallel", finite(tilted));

  // GeoSDoub.NearestPoint: p within sqrt(0.1) of a comes back unchanged.
  const guard = C.nearestPoint({ x: 1, y: 1 }, { x: 1.1, y: 1.1 }, { x: 10, y: 10 });
  check("NearestPoint returns p itself when p is within its guard",
    guard.x === 1 && guard.y === 1);
  const foot = C.nearestPoint({ x: 0, y: 10 }, { x: -10, y: 0 }, { x: 10, y: 0 });
  check("NearestPoint is the perpendicular foot otherwise", near(foot, { x: 0, y: 0 }));

  // The circumcentre is the one thing the drawing trusts twice.
  const tri = [{ x: 0, y: 0 }, { x: 90, y: 20 }, { x: 30, y: 70 }];
  const cc = C.circumcenter(tri[0], tri[1], tri[2]);
  const std = circumcenterStd(tri[0], tri[1], tri[2]);
  check("the circumcentre matches a linear solve", near(cc, std, 1e-6));
  check("and is equidistant from the three points",
    close(C.distance(cc, tri[0]), C.distance(cc, tri[1]), 1e-6) &&
    close(C.distance(cc, tri[1]), C.distance(cc, tri[2]), 1e-6));

  // A degenerate triangle gives the applet's NaN, not a crash.
  const flat = C.lemoinePoint({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 });
  check("a flat triangle gives NaN, as the applet's arithmetic does", !finite(flat));
}

done("lemoine-homothety");
