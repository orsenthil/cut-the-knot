#!/usr/bin/env node
"use strict";

/*
 * Logic test for lemoine/lemoine-core.js.
 *
 *   node porting/check-lemoine.mjs
 *
 * The applet is an illustration, so there is no win or loss to check. What is
 * checked is every construction it carries, over and over:
 *
 *  - LemoineCanvas.ComputeLemoine, written a second time straight from the
 *    bytecode (FindOrientation, ComputeAngle, Rotate, Intersect,
 *    ReflectPointInLine, FindAngleBisector) and compared with the core on
 *    every non-degenerate triangle of a grid;
 *  - the point it builds is the orthocenter: it lies on all three altitudes
 *    and equals A + B + C - 2O for the circumcenter O;
 *  - it is *not* the Lemoine point (except on an equilateral triangle): in a
 *    right triangle the orthocenter is the right-angle vertex while the
 *    Lemoine point is the midpoint of the altitude to the hypotenuse;
 *  - the angle-bisector foot, the reflection, the intersection and the
 *    projection each agree with their own independent definition;
 *  - the two walks stay on their side lines, contract to a three-point
 *    cycle, and the circle through the last three blue points is a real
 *    circle through them;
 *  - the ClearVector trim, the 0.1 projection guard, the |det| < 1 parallel
 *    guard, and the state transitions.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("lemoine/lemoine-core.js", "LemoineCore");
const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const near = (p, q, tol = 1e-6) =>
  !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;

/* -------------------- a second transcription of the applet's helpers */

const jOrient = (p0, p1, p2) => {
  const v = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + (p0.x * p1.y - p1.x * p0.y);
  return v > 0 ? 1 : -1;
};
const jAngle = (p0, p1, p2) => {
  const a = (p1.x - p0.x) ** 2 + (p1.y - p0.y) ** 2;
  const b = (p2.x - p0.x) ** 2 + (p2.y - p0.y) ** 2;
  const c = (p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2;
  return Math.acos(((a + b - c) / 2) / Math.sqrt(a) / Math.sqrt(b));
};
const jRotate = (p0, p1, angle, orient) => {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return {
    x: p0.x + cos * (p1.x - p0.x) - orient * sin * (p1.y - p0.y),
    y: p0.y + orient * sin * (p1.x - p0.x) + cos * (p1.y - p0.y),
  };
};
const jIntersect = (p, q, a, b) => {
  const D1 = p.y - q.y, D2 = q.x - p.x, D3 = p.x * q.y - p.y * q.x;
  const D4 = a.y - b.y, D5 = b.x - a.x, D6 = a.x * b.y - a.y * b.x;
  const X = D2 * D6 - D5 * D3, Y = D3 * D4 - D6 * D1, D = D1 * D5 - D4 * D2;
  return Math.abs(D) < 1 ? { x: NaN, y: NaN } : { x: X / D, y: Y / D };
};
const jReflect = (p, a, b) => jRotate(b, p, 2 * jAngle(b, p, a), jOrient(b, p, a));
const jBisector = (p, q, r) => {
  const s = jRotate(p, q, jAngle(p, q, r) / 2, jOrient(p, q, r));
  return jIntersect(p, s, q, r);
};
const jMid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const jLemoine = (A, B, C) => {
  const dA = jBisector(A, B, C);
  const dB = jBisector(B, A, C);
  const dC = jBisector(C, B, A);
  const mBC = jMid(B, C), mCA = jMid(A, C), mAB = jMid(B, A);
  const rA = jReflect(A, mBC, dA);
  const rB = jReflect(B, mCA, dB);
  const rC = jReflect(C, mAB, dC);
  const hA = jIntersect(rA, A, B, C);
  const hB = jIntersect(rB, B, A, C);
  jIntersect(rC, C, A, B); // computed by the applet and never used
  return jIntersect(hA, A, hB, B);
};

/* ------------ independent definitions, not the applet's arithmetic */

// Circumcenter by the determinant formula, then H = A + B + C - 2O.
const circumcenterDirect = ([A, B, C]) => {
  const d = 2 * (A.x * (B.y - C.y) + B.x * (C.y - A.y) + C.x * (A.y - B.y));
  const a2 = A.x * A.x + A.y * A.y, b2 = B.x * B.x + B.y * B.y, c2 = C.x * C.x + C.y * C.y;
  return {
    x: (a2 * (B.y - C.y) + b2 * (C.y - A.y) + c2 * (A.y - B.y)) / d,
    y: (a2 * (C.x - B.x) + b2 * (A.x - C.x) + c2 * (B.x - A.x)) / d,
  };
};
const orthocenterDirect = (abc) => {
  const O = circumcenterDirect(abc);
  const [A, B, C] = abc;
  return { x: A.x + B.x + C.x - 2 * O.x, y: A.y + B.y + C.y - 2 * O.y };
};
// The Lemoine (symmedian) point: barycentrics a^2 : b^2 : c^2.
const lemoinePoint = ([A, B, C]) => {
  const a2 = (B.x - C.x) ** 2 + (B.y - C.y) ** 2;
  const b2 = (C.x - A.x) ** 2 + (C.y - A.y) ** 2;
  const c2 = (A.x - B.x) ** 2 + (A.y - B.y) ** 2;
  const s = a2 + b2 + c2;
  return {
    x: (a2 * A.x + b2 * B.x + c2 * C.x) / s,
    y: (a2 * A.y + b2 * B.y + c2 * C.y) / s,
  };
};
const onLine = (p, a, b, tol = 1e-6) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return len > 0 && Math.abs(cross({ x: dx, y: dy }, { x: p.x - a.x, y: p.y - a.y })) / len < tol;
};

/* ------------------------------------------------------ 0. the start state */

{
  const s = C.start({ width: 480, height: 360 });
  const [A, B, C3] = s.ABC;
  const r = 120;
  check("the start has three corners and no walk", s.ABC.length === 3 && s.walks === null);
  check("A is up-left, B right, C down-left (GetPoint's i - 1 angles)",
    near(A, { x: 240 + r * Math.cos(-2 * Math.PI / 3), y: 180 + r * Math.sin(-2 * Math.PI / 3) }) &&
    near(B, { x: 360, y: 180 }) &&
    near(C3, { x: 240 + r * Math.cos(2 * Math.PI / 3), y: 180 + r * Math.sin(2 * Math.PI / 3) }));
  const side = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  check("the start triangle is equilateral on the radius-min/3 circle",
    close(side(A, B), side(B, C3)) && close(side(B, C3), side(C3, A)) &&
    close(Math.hypot(A.x - 240, A.y - 180), r));
  check("the start point P is inside the triangle", s.point.x > A.x && s.point.y > A.y);
  check("the applet's defaults: red on, blue off, hints off",
    s.show.red === true && s.show.blue === false &&
    s.show.pointCircle === false && s.show.reflection === false);
}

/* ------------------------------------ 1. every triangle of a grid, compared */

const grid = [];
for (const x of [40, 120, 200, 280, 360]) for (const y of [40, 110, 180, 250, 320]) grid.push({ x, y });
const triangles = [];
for (let i = 0; i < grid.length; i++) {
  for (let j = i + 1; j < grid.length; j++) {
    for (let k = j + 1; k < grid.length; k++) {
      const abc = [grid[i], grid[j], grid[k]];
      const area = cross({ x: grid[j].x - grid[i].x, y: grid[j].y - grid[i].y },
        { x: grid[k].x - grid[i].x, y: grid[k].y - grid[i].y });
      if (Math.abs(area) > 1e-9) triangles.push(abc);
    }
  }
}

{
  let same = true, onAltitudes = true, equalsDirect = true, differsFromK = 0;
  let compared = 0, degenerate = 0, degenerateRepaired = 0, literalWrong = 0;
  // The applet names a side by its midpoint and the bisector foot; when they
  // coincide (an isosceles triangle) that line has no usable direction.
  const collapses = (abc) => abc.some((v, i) => {
    const m = jMid(abc[(i + 1) % 3], abc[(i + 2) % 3]);
    const d = jBisector(abc[i], abc[(i + 1) % 3], abc[(i + 2) % 3]);
    return Math.hypot(m.x - d.x, m.y - d.y) < 0.1;
  });
  for (const abc of triangles) {
    const H = C.center(abc);
    const J = jLemoine(...abc);
    const direct = orthocenterDirect(abc);
    if (collapses(abc)) {
      // The applet's arithmetic gives NaN or a wild point here; the port
      // falls back to the side itself, so its point must still be H.
      degenerate++;
      if (near(H, direct, 1e-6)) degenerateRepaired++;
      if (!near(J, direct, 1e-3)) literalWrong++;
    } else {
      compared++;
      if (!near(H, J, 1e-6)) same = false;
    }
    const [A, B, C3] = abc;
    // Each altitude is the line through a corner perpendicular to the far side:
    // (H - A) . (C - B) = 0, and the two others by the same test.
    const dot = (u, v) => u.x * v.x + u.y * v.y;
    const hA = { x: H.x - A.x, y: H.y - A.y };
    const hB = { x: H.x - B.x, y: H.y - B.y };
    const hC = { x: H.x - C3.x, y: H.y - C3.y };
    const bc = { x: C3.x - B.x, y: C3.y - B.y };
    const ca = { x: A.x - C3.x, y: A.y - C3.y };
    const ab = { x: B.x - A.x, y: B.y - A.y };
    const tol = (u, v) => 1e-9 * (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) + 1);
    if (Math.abs(dot(hA, bc)) > tol(hA, bc) ||
      Math.abs(dot(hB, ca)) > tol(hB, ca) ||
      Math.abs(dot(hC, ab)) > tol(hC, ab)) onAltitudes = false;
    if (!near(H, direct, 1e-6)) equalsDirect = false;
    if (!near(H, lemoinePoint(abc), 1e-6)) differsFromK++;
  }
  check(`the second transcription of ComputeLemoine matches the core on all ${compared} grid triangles where the applet's method is defined`, same);
  check(`on the ${degenerate} isosceles triangles where the applet's line collapses, the literal method misses the orthocenter on ${literalWrong}`, degenerate > 0 && literalWrong > 0);
  check(`the core's fallback still gives the orthocenter on all ${degenerate} of them`, degenerateRepaired === degenerate);
  check(`the point lies on all three altitudes on all ${triangles.length} triangles`, onAltitudes);
  check(`the point is A + B + C - 2O (O the circumcenter) on all ${triangles.length} triangles`, equalsDirect);
  check(`it differs from the Lemoine point on ${differsFromK} of ${triangles.length} triangles (only an equilateral one agrees)`, differsFromK > triangles.length - 5);
}

/* ---------------------------------- 2. the helpers against their definitions */

{
  let orientOk = true, rotateOk = true, reflectOk = true, bisectOk = true, intersectOk = true;
  for (const abc of triangles) {
    const [A, B, C3] = abc;
    if (C.orientation(A, B, C3) !== Math.sign(cross({ x: B.x - A.x, y: B.y - A.y }, { x: C3.x - A.x, y: C3.y - A.y }))) orientOk = false;
    const R = C.rotate(A, B, 0.7, 1);
    if (!close(Math.hypot(R.x - A.x, R.y - A.y), Math.hypot(B.x - A.x, B.y - A.y)) ||
      !close(((R.x - A.x) * (B.x - A.x) + (R.y - A.y) * (B.y - A.y)) /
        (Math.hypot(R.x - A.x, R.y - A.y) * Math.hypot(B.x - A.x, B.y - A.y)), Math.cos(0.7))) rotateOk = false;
    const M = C.reflectInLine(A, B, C3); // A mirrored in BC
    const mid = { x: (A.x + M.x) / 2, y: (A.y + M.y) / 2 };
    if (!onLine(mid, B, C3) ||
      Math.abs((M.x - A.x) * (C3.x - B.x) + (M.y - A.y) * (C3.y - B.y)) > 1e-6 ||
      !close(Math.hypot(M.x - B.x, M.y - B.y), Math.hypot(A.x - B.x, A.y - B.y)) ||
      !close(Math.hypot(M.x - C3.x, M.y - C3.y), Math.hypot(A.x - C3.x, A.y - C3.y))) reflectOk = false;
    const D = C.angleBisectorFoot(A, B, C3);
    if (!onLine(D, B, C3) ||
      !close(Math.hypot(D.x - B.x, D.y - B.y) / Math.hypot(D.x - C3.x, D.y - C3.y),
        Math.hypot(A.x - B.x, A.y - B.y) / Math.hypot(A.x - C3.x, A.y - C3.y), 1e-6)) bisectOk = false;
    const X = C.intersect(A, B, B, C3);
    if (!near(X, B, 1e-6)) intersectOk = false;
  }
  check("orientation is the sign of the cross product on every grid triangle", orientOk);
  check("rotate turns by the angle and keeps the distance", rotateOk);
  check("reflecting A in BC: midpoint on BC, perpendicular, distances kept", reflectOk);
  check("the bisector foot is on BC and divides it as AB : AC", bisectOk);
  check("intersect of AB and BC is B", intersectOk);
}

/* -------------------------------- 3. the applet's guards, kept on purpose */

{
  const p = { x: 0.05, y: 0.05 };
  const a = { x: 0, y: 0 }, b = { x: 10, y: 0 };
  check("a point within 0.1 of the line's first point is returned unchanged",
    C.nearestPoint(p, a, b) === p || near(C.nearestPoint(p, a, b), p, 1e-12));
  const q = { x: 4, y: 3 };
  check("otherwise the projection is the perpendicular foot",
    near(C.nearestPoint(q, a, b), { x: 4, y: 0 }));

  const par = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 1 }, { x: 10, y: 1 });
  check("parallel lines give the applet's NaN point", Number.isNaN(par.x) && Number.isNaN(par.y));
  const nearly = C.intersect({ x: 0, y: 0 }, { x: 1000, y: 0.0005 }, { x: 0, y: 1 }, { x: 1000, y: 1 });
  check("|det| < 1 counts as parallel even when the lines would meet far away",
    Number.isNaN(nearly.x) && Number.isNaN(nearly.y));
  const meets = C.intersect({ x: 0, y: 0 }, { x: 1000, y: 0.5 }, { x: 0, y: 2 }, { x: 1000, y: 2 });
  check("a larger determinant still meets", finite(meets));
}

/* ------------------------------------------------------- 4. the two walks */

{
  const s0 = C.start({ width: 480, height: 360 });
  let s = C.move(s0, { type: "start" });
  check("starting the walks puts one point in each", s.walks.neg.length === 1 && s.walks.pos.length === 1);
  const whiches = [];
  let staysOnLines = true;
  for (let i = 0; i < 60; i++) {
    const which = s.which;
    whiches.push(which);
    s = C.move(s, { type: "step" });
    const negLine = C.SIDES[which];
    const posLine = C.SIDES[which === 1 ? 2 : which === 2 ? 1 : 0];
    const [A, B, C3] = s.ABC;
    const neg = s.walks.neg[s.walks.neg.length - 1];
    const pos = s.walks.pos[s.walks.pos.length - 1];
    if (!onLine(neg, [A, B, C3][negLine[0]], [A, B, C3][negLine[1]], 1e-9)) staysOnLines = false;
    if (!onLine(pos, [A, B, C3][posLine[0]], [A, B, C3][posLine[1]], 1e-9)) staysOnLines = false;
  }
  check("Which cycles 0, 1, 2 for 60 steps", whiches.every((w, i) => w === i % 3));
  check("every new point lies on the side line it was projected onto", staysOnLines);
  check("after 60 steps both walks have settled", C.settled(s));
  const n = s.walks.neg, p = s.walks.pos;
  check("the vectors stay bounded by ClearVector's limit",
    n.length <= 24 && p.length <= 24 && n.length >= 4 && p.length >= 4);
  const before = { neg: n.slice(), pos: p.slice() };
  s = C.move(s, { type: "step" });
  s = C.move(s, { type: "step" });
  s = C.move(s, { type: "step" });
  check("three more steps return to the same three-point cycle",
    near(s.walks.neg[s.walks.neg.length - 1], before.neg[before.neg.length - 1], 1e-3) &&
    near(s.walks.pos[s.walks.pos.length - 1], before.pos[before.pos.length - 1], 1e-3));
  const circle = C.walkCircle(s);
  check("the circle through the last three blue points passes through them",
    circle && circle.radius > 0 &&
    [p[p.length - 1], p[p.length - 2], p[p.length - 3]].every((q) => close(Math.hypot(q.x - circle.center.x, q.y - circle.center.y), circle.radius, 1e-6)));
}

/* --------------------------------------------------- 5. ClearVector's trim */

{
  const v = Array.from({ length: 25 }, (_, i) => ({ x: i, y: 0 }));
  check("25 points with Which 0 keep the last 4", C.trim(v, 0).length === 4 && C.trim(v, 0)[3].x === 24);
  check("with Which 1 they keep the last 5", C.trim(v, 1).length === 5 && C.trim(v, 1)[0].x === 20);
  check("with Which 2 they keep the last 6", C.trim(v, 2).length === 6 && C.trim(v, 2)[0].x === 19);
  const small = v.slice(0, 24);
  check("24 or fewer are left alone", C.trim(small, 0).length === 24);
}

/* ------------------------------------------------ 6. the state transitions */

{
  const s0 = C.start({ width: 480, height: 360 });
  const s1 = C.move(s0, { type: "start", point: { x: 100, y: 100 } });
  const s2 = C.move(s1, { type: "step" });
  const s3 = C.move(s2, { type: "vertex", index: 0, point: { x: 10, y: 10 } });
  check("a step advances both walks", s2.walks.neg.length === 2 && s2.walks.pos.length === 2 && s2.which === 1);
  check("moving a corner clears the walks, as mousePressed does", s3.walks === null && s3.ABC[0].x === 10);
  const s4 = C.move(s3, { type: "point", point: { x: 50, y: 60 } });
  check("moving P with no walks only moves P", s4.walks === null && s4.point.x === 50);
  const s5 = C.move(C.move(s1, { type: "step" }), { type: "point", point: { x: 70, y: 80 } });
  check("moving P with walks restarts them at P",
    s5.walks.neg.length === 1 && s5.walks.neg[0].x === 70 && s5.which === 0);
  const s6 = C.move(s0, { type: "toggle", name: "blue", on: true });
  check("a toggle changes only that flag", s6.show.blue === true && s6.show.red === true);
  equal("reset returns the start state", C.move(s6, { type: "reset", options: { width: 480, height: 360 } }), s0);
}

/* ---------------------------------- 7. degenerate corners do not crash */

{
  const flat = [{ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 300, y: 150 }];
  const H = C.center(flat);
  check("two corners on the same spot give a NaN point, as Java's Intersect does",
    Number.isNaN(H.x) && Number.isNaN(H.y));
  // B and C on the same spot make the side the first walk projects onto degenerate.
  const doubled = [{ x: 60, y: 60 }, { x: 240, y: 200 }, { x: 240, y: 200 }];
  const s = C.move(C.start({}), { type: "start", point: { x: 150, y: 100 } });
  const s2 = C.move(Object.assign({}, s, { ABC: doubled }), { type: "step" });
  check("a walk on a degenerate side stays NaN instead of throwing",
    Number.isNaN(s2.walks.neg[s2.walks.neg.length - 1].x));
}

/* --------------------------- 8. the right triangle: Lemoine is not Lemoine */

{
  // Right angle at A: the orthocenter is A, by the maths section's claim.
  const A = { x: 0, y: 0 }, B = { x: 4, y: 0 }, C3 = { x: 0, y: 3 };
  const H = C.center([A, B, C3]);
  check("in a right triangle the applet's point is the right-angle vertex", near(H, A, 1e-9));
  const K = lemoinePoint([A, B, C3]);
  const foot = C.nearestPoint(A, B, C3);
  const mid = { x: foot.x / 2, y: foot.y / 2 };
  check("the Lemoine point is the midpoint of the altitude to the hypotenuse", near(K, mid, 1e-9));
  check("so the applet's point is not the Lemoine point", !near(H, K));
}

done("lemoine");
