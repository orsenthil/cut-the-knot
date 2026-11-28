#!/usr/bin/env node
"use strict";

/*
 * Logic test for missed-bottema/missed-bottema-core.js.
 *
 *   node porting/check-missed-bottema.mjs
 *
 * Checked: the starting diagram against MissedBottemaCanvas.init at several
 * canvas sizes; the applet's two checkboxes and its immutability; the exact
 * NoDraw threshold from Compute; a second, literal transcription of
 * GeoSDoub.Rotate, GeoSDoub.NearestPoint, GeoSDoub.Intersect and
 * MissedBottemaCanvas.Compute compared with the core over a grid of 224
 * positions and 1,200 random ones; and every claim on the article's page
 * (A'M' = B'M', angle A'M'B' = 120, the two 60-degree rotations whose product
 * fixes M', three equilateral flanks, the third one facing the other way and
 * M' being the centre of ABC') on all of them, with the equal arms and the
 * 120-degree angle also computed directly from the transcription's points.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("missed-bottema/missed-bottema-core.js", "MissedBottemaCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => Boolean(p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol));
/* The angle written straight from the dot product, not through the core. */
function angleDeg(vertex, p, q) {
  const u = { x: p.x - vertex.x, y: p.y - vertex.y };
  const v = { x: q.x - vertex.x, y: q.y - vertex.y };
  const ratio = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
  return Math.acos(Math.max(-1, Math.min(1, ratio))) * 180 / Math.PI;
}
const pos = (A, B, Cc, opts) =>
  C.start({ points: { A, B, C: Cc }, ...(opts || {}) });

/* ------------------ the bytecode transcribed again, independently of the core */

/* GeoSDoub.Rotate(P, Q, angle, orientation): Q turns around P. */
function javaRotate(P0, Q, angle, orientation) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: P0.x + cs * (Q.x - P0.x) - orientation * sn * (Q.y - P0.y),
    y: P0.y + orientation * sn * (Q.x - P0.x) + cs * (Q.y - P0.y),
  };
}

/* GeoSDoub.SqDist and GeoSDoub.NearestPoint(P, Q, R). */
function javaNearestPoint(P0, Q, R) {
  const dx = R.x - Q.x, dy = R.y - Q.y;
  if ((Q.x - P0.x) ** 2 + (Q.y - P0.y) ** 2 < 0.1) return { x: P0.x, y: P0.y };
  const t = ((P0.x - Q.x) * dx + (P0.y - Q.y) * dy) / (dx * dx + dy * dy);
  return { x: Q.x + t * dx, y: Q.y + t * dy };
}

/* GeoSDoub.Intersect(P,Q,R,S); Java's NaN point becomes null here. */
function javaIntersect(P0, Q, R, S) {
  const a1 = P0.y - Q.y, b1 = Q.x - P0.x, c1 = P0.x * Q.y - P0.y * Q.x;
  const a2 = R.y - S.y, b2 = S.x - R.x, c2 = R.x * S.y - R.y * S.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return null;
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* MissedBottemaCanvas.Compute, statement for statement. */
function appletCompute(A, B, Cc) {
  const noDraw = dist(Cc, A) < 2 || dist(Cc, B) < 2 || dist(A, B) < 2;
  if (noDraw) return { noDraw: true };
  try {
    const angle = 1.0471975511965976;
    const Ap = javaRotate(B, Cc, angle, 1);
    const Bp = javaRotate(Cc, A, angle, 1);
    const Cp = javaRotate(B, A, angle, 1);
    const footA = javaNearestPoint(A, B, Cc);
    const footB = javaNearestPoint(B, Cc, A);
    const M = javaIntersect(A, footA, B, footB);
    const footA3 = javaNearestPoint(A, B, Cp);
    const footB3 = javaNearestPoint(B, Cp, A);
    const Mp = javaIntersect(A, footA3, B, footB3);
    if (!M || !Mp || !Number.isFinite(M.x) || !Number.isFinite(Mp.x)) return { noDraw: true };
    return { noDraw: false, Ap, Bp, Cp, M, Mp };
  } catch (e) {
    return { noDraw: true };
  }
}

/* -------------------------------------------- 1. the start and the checkboxes */

{
  const s = C.start({});
  equal("start is MissedBottemaCanvas.init on the preferred 400x250 canvas", s, {
    A: P(155, 187.5), B: P(255, 187.5), C: P(200, 75),
    showNames: false, showHint: false,
  });
  equal("a narrow canvas uses its height for dx", C.start({ width: 200, height: 400 }), {
    A: P(64, 300), B: P(144, 300), C: P(100, 120),
    showNames: false, showHint: false,
  });
  equal("a wide canvas uses its height for dx", C.start({ width: 800, height: 250 }), {
    A: P(355, 187.5), B: P(455, 187.5), C: P(400, 75),
    showNames: false, showHint: false,
  });
  check("ShowNames=1 turns names on", C.start({ showNames: true }).showNames === true);
  check("the hint checkbox starts off even with names on",
    C.start({ showNames: true }).showHint === false);
  check("the two checkboxes are independent", (() => {
    const on = C.withOption(C.withOption(s, "showNames", true), "showHint", true);
    return on.showNames && on.showHint &&
      C.withOption(on, "showNames", false).showHint === true &&
      C.withOption(on, "showHint", false).showNames === true;
  })());
  check("an illustration has no result", C.result(s) === null);
  check("moving a point does not change the old position", (() => {
    const next = C.withPoint(s, "C", P(10, 20));
    return s.C.y === 75 && next.C.y === 20 && next.A.x === s.A.x && next.B.x === s.B.x;
  })());
  check("an unknown handle changes nothing",
    closePoint(C.withPoint(s, "Z", P(1, 2)).C, s.C, 0));
  check("checkbox changes do not change the points",
    closePoint(C.withOption(s, "showHint", true).C, s.C, 0));
  check("the hint is drawn only from the diagram", (() => {
    const h = C.hint(s);
    return h.length === 8 && h[0].n === 3 && h[1].n === 3 &&
      h.slice(2, 5).every((x) => x.n === 1) && h.slice(5).every((x) => x.n === 2);
  })());
}

/* --------------------------------- 2. the NoDraw threshold, exactly as in Compute */

{
  const base = pos(P(100, 180), P(300, 180), P(200, 40));
  check("a side of 1.99 draws nothing", C.figure(pos(P(100, 180), P(101.99, 180), P(101, 182))).noDraw);
  check("a side of 2.01 draws the diagram", !C.figure(pos(P(100, 180), P(102.01, 180), P(101, 182))).noDraw);
  check("CA below 2 draws nothing", C.figure(pos(P(100, 180), P(300, 180), P(101.99, 180))).noDraw);
  check("CB below 2 draws nothing", C.figure(pos(P(100, 180), P(300, 180), P(298.01, 180))).noDraw);
  check("a blank figure has no points and no claims",
    C.figure(base).noDraw === false &&
    Object.values(C.claims(pos(P(0, 0), P(1, 0), P(0, 1)))).every((v) => v === false));
}

/* ------------------- 3. fixed configurations, against the second transcription */

const fixed = [
  ["the applet's start", C.start()],
  ["C straight above the base", pos(P(50, 180), P(300, 180), P(180, 40))],
  ["C below the base", pos(P(50, 40), P(300, 40), P(180, 180))],
  ["C to the left", pos(P(180, 180), P(280, 180), P(40, 120))],
  ["C on the line AB", pos(P(100, 150), P(300, 150), P(180, 150))],
  ["a tall thin triangle", pos(P(190, 230), P(210, 230), P(200, 10))],
  ["a steep scalene triangle", pos(P(30, 220), P(370, 30), P(95, 45))],
];

for (const [name, s] of fixed) {
  const f = C.figure(s);
  const theirs = appletCompute(s.A, s.B, s.C);
  const tol = 1e-7 * Math.max(1, dist(s.A, s.B));
  check(`${name}: NoDraw agrees with Compute`, f.noDraw === theirs.noDraw);
  if (!f.noDraw) {
    for (const key of ["Ap", "Bp", "Cp", "M", "Mp"]) {
      check(`${name}: ${key} matches the applet bytecode`,
        closePoint(f[key], theirs[key], tol),
        `core ${JSON.stringify(f[key])}, applet ${JSON.stringify(theirs[key])}`);
    }
    for (const [claim, value] of Object.entries(C.claims(s))) {
      check(`${name}: ${claim} holds`, value);
    }
  }
}

/* ---------------- 4. a grid: every position of C with A and B held still */

{
  const A = P(50, 190), B = P(350, 190);
  let drawn = 0, blanks = 0, failures = 0, claimFailures = 0;
  for (let gx = 0; gx < 16; gx++) {
    for (let gy = 0; gy < 14; gy++) {
      const Cc = P(12.5 + gx * 25, 10 + gy * 17.5);
      const s = pos(A, B, Cc);
      const f = C.figure(s);
      const theirs = appletCompute(A, B, Cc);
      if (f.noDraw !== theirs.noDraw ||
          (!f.noDraw && ["Ap", "Bp", "Cp", "M", "Mp"].some(
            (k) => !closePoint(f[k], theirs[k], 1e-6 * dist(A, B))))) {
        failures++;
        if (failures < 3) console.error(`  grid C=${JSON.stringify(Cc)}: ${JSON.stringify(f)}`);
      }
      if (f.noDraw) blanks++;
      else {
        const cl = C.claims(s);
        const directArms = [dist(theirs.Ap, theirs.Mp), dist(theirs.Bp, theirs.Mp)];
        if (Object.values(cl).some((v) => !v) ||
            !close(directArms[0], directArms[1], 1e-6 * dist(A, B)) ||
            !close(angleDeg(theirs.Mp, theirs.Ap, theirs.Bp), 120, 1e-5)) {
          claimFailures++;
          if (claimFailures < 3) console.error(`  grid claims C=${JSON.stringify(Cc)}: ${JSON.stringify(cl)}`);
        }
        drawn++;
      }
    }
  }
  check(`all 224 grid figures match Compute (${drawn} drawn, ${blanks} blank)`, failures === 0);
  check(`every claim holds on all ${drawn} drawn grid positions`, claimFailures === 0);
  check("the grid really draws the diagram in most positions", drawn > 200);
}

/* -------------------------- 5. random triangles, both orientations, many sizes */

{
  const rand = rng(6442);
  let drawn = 0, failures = 0, claimFailures = 0;
  for (let trial = 0; trial < 1200; trial++) {
    const scale = 0.4 + rand() * 2.2;
    const A = P(rand() * 400, rand() * 250);
    const B = P(rand() * 400, rand() * 250);
    const Cc = P(rand() * 400, rand() * 250);
    const s = pos(
      P(A.x * scale, A.y * scale),
      P(B.x * scale, B.y * scale),
      P(Cc.x * scale, Cc.y * scale),
    );
    const f = C.figure(s);
    const theirs = appletCompute(s.A, s.B, s.C);
    const tol = 1e-6 * Math.max(1, dist(s.A, s.B), dist(s.B, s.C), dist(s.C, s.A));
    if (f.noDraw !== theirs.noDraw ||
        (!f.noDraw && ["Ap", "Bp", "Cp", "M", "Mp"].some(
          (k) => !closePoint(f[k], theirs[k], tol)))) {
      failures++;
      if (failures < 3) console.error(`  random ${trial}: ${JSON.stringify(s)}`);
    }
    if (!f.noDraw) {
      const cl = C.claims(s);
      const directArms = [dist(theirs.Ap, theirs.Mp), dist(theirs.Bp, theirs.Mp)];
      if (Object.values(cl).some((v) => !v) ||
          !close(directArms[0], directArms[1], tol) ||
          !close(angleDeg(theirs.Mp, theirs.Ap, theirs.Bp), 120, 1e-5)) {
        claimFailures++;
        if (claimFailures < 3) console.error(`  random claims ${trial}: ${JSON.stringify(cl)}`);
      }
      drawn++;
    }
  }
  check(`all 1200 random figures match Compute (${drawn} drawn)`, failures === 0);
  check(`every claim holds on all ${drawn} drawn random positions`, claimFailures === 0);
  check("the random sample covers enough drawn diagrams", drawn > 1100);
}

/* --------------------------- 6. the page's rotation proof, in closed form too */

{
  const s = C.start();
  const f = C.figure(s);
  const a = C.ANGLE;
  check("the applet rotates by exactly 60 degrees", close(a * 180 / Math.PI, 60, 1e-12));
  check("turning B' about A by 60 degrees lands on C",
    closePoint(C.rotate(s.A, f.Bp, a, 1), s.C, 1e-9));
  check("turning C about B by 60 degrees lands on A'",
    closePoint(C.rotate(s.B, s.C, a, 1), f.Ap, 1e-9));
  check("the composite turn fixes M'",
    closePoint(C.rotate(f.Mp, f.Bp, 2 * a, 1), f.Ap, 1e-8));
  check("the composite turn is 120 degrees, not 60",
    close(C.angleAt(f.Mp, f.Bp, f.Ap), 120, 1e-8) &&
    !close(C.angleAt(f.Mp, f.Bp, f.Ap), 60, 1e-8));
  check("M' is the centroid of the equilateral triangle on AB", (() => {
    const g = P((s.A.x + s.B.x + f.Cp.x) / 3, (s.A.y + s.B.y + f.Cp.y) / 3);
    return closePoint(g, f.Mp, 1e-9);
  })());
  check("the equal arms also hold on a scalene triangle", (() => {
    const sc = pos(P(30, 220), P(370, 30), P(95, 45));
    const g = C.figure(sc);
    const cl = C.claims(sc);
    return !g.noDraw && cl.equalArms &&
      close(dist(g.Ap, g.Mp), dist(g.Bp, g.Mp), 1e-7 * dist(sc.A, sc.B));
  })());
  check("the hint marks are finite segments", C.hint(s).every(
    (m) => [m.p.x, m.p.y, m.q.x, m.q.y].every(Number.isFinite) && m.n > 0));
}

done("missed-bottema");
