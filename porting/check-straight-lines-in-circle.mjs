#!/usr/bin/env node
"use strict";

/*
 * Logic test for straight-lines-in-circle/straight-lines-in-circle-core.js.
 *
 *   node porting/check-straight-lines-in-circle.mjs
 *
 * The page's claims, tested numerically over thousands of random drags:
 *   - the third vertex P stays on one straight line through O (and on the
 *     circumcircle of AOB), whatever A and B do, even when A or B crosses O;
 *   - angle APB is supplementary to AOB (equal to it when P is on O's side);
 *   - angle PAB equals angle POB (inscribed angles on one arc);
 *   - the triangle APB never changes size (|AB| is fixed), while AOB grows
 *     and shrinks;
 *   - AOB = APB = 90 and the 120 degree equilateral case.
 * Then the core is compared with a second, literal transcription of the
 * applet's UpgradeA / UpgradeB / UpgradeX / UpgradeY / UpgradePFromAngles /
 * UpgradeAngles (GeoSDoub.Rotate with its signs, ComputeAngle by the law of
 * cosines, Intersect of lines), which shares no code with the core.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("straight-lines-in-circle/straight-lines-in-circle-core.js", "StraightLinesInCircleCore");
const R = rng(20240607);
const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
const nearP = (a, b, eps = 1e-6) => dist(a, b) < eps;
const deg = (t) => (t * 180) / Math.PI;

/* --------------------------------------- the applet's own methods, again */

// GeoSDoub.ComputeAngle(p, q, r): the angle at p, by the law of cosines.
function computeAngle(p, q, r) {
  const num = dist(p, q) ** 2 + dist(p, r) ** 2 - dist(q, r) ** 2;
  return Math.acos(Math.max(-1, Math.min(1, num / (2 * dist(p, q) * dist(p, r)))));
}
// GeoSDoub.Rotate(center, point, t, sign) in screen coordinates.
function rotatePoint(c, p, t, sg) {
  const co = Math.cos(t), si = Math.sin(t);
  return P(c.x + co * (p.x - c.x) - sg * si * (p.y - c.y),
           c.y + sg * si * (p.x - c.x) + co * (p.y - c.y));
}
// GeoSDoub.Intersect(line, line) through two points each.
function intersect(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const k = cross(sub(c, a), s) / cross(r, s);
  return P(a.x + r.x * k, a.y + r.y * k);
}
// UpgradePFromAngles: B-ray from the rotated A, A-ray from the rotated B.
function upgradeP(A, B, angB, angA) {
  const l1 = rotatePoint(B, A, angB, -1);
  const l2 = rotatePoint(A, B, angA, 1);
  return intersect(B, l1, A, l2);
}
// DoubCircle(center, len) meets the line through o and v: solve the quadratic.
function circleMeetsLine(center, len, o, v) {
  const dx = v.x - o.x, dy = v.y - o.y;
  const fx = o.x - center.x, fy = o.y - center.y;
  const a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - len * len;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  return [-b + sq, -b - sq].map((t) => P(o.x + t * dx / (2 * a), o.y + t * dy / (2 * a)));
}
// UpgradeA / UpgradeB: the first of the two points when it is nearer.
function pick(pts, cur) {
  return dist(pts[0], cur) < dist(pts[1], cur) ? pts[0] : pts[1];
}
function foot(p, o, v) {
  const t = ((p.x - o.x) * (v.x - o.x) + (p.y - o.y) * (v.y - o.y)) / ((v.x - o.x) ** 2 + (v.y - o.y) ** 2);
  return P(o.x + t * (v.x - o.x), o.y + t * (v.y - o.y));
}
// The angle XOY as the applet adds it: unsigned, then signed by orientation.
function xoy(O, X, Y) {
  const t = computeAngle(O, X, Y);
  return cross(sub(X, O), sub(Y, O)) < 0 ? -t : t;
}
const wrap = (t) => Math.atan2(Math.sin(t), Math.cos(t));

/** What the applet would make of one drag, from the same position. */
function appletDrag(s, name, to) {
  const t = { A: s.A, B: s.B, angA: s.angA, angB: s.angB, X: s.X, Y: s.Y };
  if (name === "A") {
    t.A = foot(to, s.O, s.X);
    const pts = circleMeetsLine(t.A, s.len, s.O, s.Y);
    if (pts) t.B = pick(pts, s.B);
    else { const q = circleMeetsLine(s.B, s.len, s.O, s.X); t.A = pick(q, t.A); }
  } else if (name === "B") {
    t.B = foot(to, s.O, s.Y);
    const pts = circleMeetsLine(t.B, s.len, s.O, s.X);
    if (pts) t.A = pick(pts, s.A);
    else { const q = circleMeetsLine(s.A, s.len, s.O, s.Y); t.B = pick(q, t.B); }
  } else if (name === "P") {
    // The applet restricts P to the circle, then UpgradeAngles from computeAngle.
    const p = to;
    t.angB = computeAngle(s.B, p, s.A) * Math.sign(cross(sub(s.A, s.B), sub(p, s.B))) * -1;
    t.angA = computeAngle(s.A, s.B, p) * Math.sign(cross(sub(s.B, s.A), sub(p, s.A)));
  } else if (name === "X") {
    t.X = to;
    const pts = circleMeetsLine(s.B, s.len, s.O, to);
    if (pts) t.A = pick(pts, s.A);
    t.angA = wrap(-xoy(s.O, to, s.Y) - s.angB);
  } else if (name === "Y") {
    t.Y = to;
    const pts = circleMeetsLine(s.A, s.len, s.O, to);
    if (pts) t.B = pick(pts, s.B);
    t.angB = wrap(-xoy(s.O, s.X, to) - s.angA);
  }
  t.P = upgradeP(t.A, t.B, t.angB, t.angA);
  return t;
}

/* ------------------------------------------------------------- helpers */

function circumRadiusCenter(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  const q = (p) => p.x * p.x + p.y * p.y;
  const cx = (q(a) * (b.y - c.y) + q(b) * (c.y - a.y) + q(c) * (a.y - b.y)) / d;
  const cy = (q(a) * (c.x - b.x) + q(b) * (a.x - c.x) + q(c) * (b.x - a.x)) / d;
  return { c: P(cx, cy), r: dist(P(cx, cy), a) };
}
function onLineThrough(O, p, q, eps = 1e-6) {
  return Math.abs(cross(sub(p, O), sub(q, O))) < eps * Math.max(1, dist(p, O) * dist(q, O));
}
function randomPoint() { return P(5 + R() * 390, 5 + R() * 240); }
/** A random sequence of drags, returning every position reached. */
function walk(steps, names = ["A", "B", "P", "X", "Y", "O"]) {
  let s = C.start();
  const seen = [s];
  for (let i = 0; i < steps; i++) {
    const name = names[Math.floor(R() * names.length)];
    // Mix random targets with small nudges, as a mouse or the arrow keys give.
    const g = C.geometry(s);
    const from = g[name];
    const to = R() < 0.5 ? randomPoint() : P(from.x + (R() - 0.5) * 30, from.y + (R() - 0.5) * 30);
    const n = C.drag(s, name, to);
    s = n;
    seen.push(s);
  }
  return seen;
}

/* --------------------------------------------------------------- checks */

// 1. The opening picture is the applet's: P is on the far side of AB from O.
const s0 = C.start();
const g0 = C.geometry(s0);
check("start: valid and inside the box", C.valid(s0));
check("start: angles at B and A are 30 and 60 degrees", near(s0.angB, Math.PI / 6) && near(s0.angA, Math.PI / 3));
check("start: P and O on opposite sides of AB",
  cross(sub(s0.B, s0.A), sub(s0.O, s0.A)) * cross(sub(s0.B, s0.A), sub(g0.P, s0.A)) < 0);
check("start: triangle APB has the stored angles",
  near(computeAngle(s0.A, s0.B, g0.P), s0.angA) && near(computeAngle(s0.B, g0.P, s0.A), s0.angB));
check("start: angle APB is 90 degrees, AOB is 90 degrees", near(g0.angleAPB, Math.PI / 2) && near(g0.angleAOB, Math.PI / 2));

// 2. The claims, over random walks of drags (several thousand positions).
const walks = [walk(1500), walk(1500, ["A", "B"]), walk(1500, ["X", "Y", "A", "B"]), walk(800, ["P", "A", "X"])];
const all = walks.flat();
let concyclic = 0, supp = 0, inscribed = 0, fixedLen = 0, valid = 0, moved = 0;
for (let i = 0; i < all.length; i++) {
  const s = all[i], g = C.geometry(s);
  if (i && all[i] !== all[i - 1]) moved++;
  if (C.valid(s)) valid++;
  if (near(g.lengthAB, s.len, 1e-6)) fixedLen++;
  const cc = circumRadiusCenter(s.A, s.B, g.P);
  if (Math.abs(dist(cc.c, s.O) - cc.r) < 1e-5 * Math.max(1, cc.r)) concyclic++;
  // Angle APB and AOB: supplementary when P and O are on opposite sides of AB.
  const opp = cross(sub(s.B, s.A), sub(s.O, s.A)) * cross(sub(s.B, s.A), sub(g.P, s.A)) < 0;
  const want = opp ? Math.PI - g.angleAOB : g.angleAOB;
  if (near(g.angleAPB, want, 1e-6)) supp++;
  // Inscribed angles on the same arc PB: PAB = POB, as undirected lines.
  const ang = (v, p, q) => Math.abs(Math.atan2(cross(sub(p, v), sub(q, v)), (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y)));
  const a1 = ang(s.A, g.P, s.B), a2 = ang(s.O, g.P, s.B);
  if (near(a1, a2, 1e-6) || near(a1 + a2, Math.PI, 1e-6)) inscribed++;
}
check("every position reached is valid", valid === all.length, `${valid}/${all.length}`);
check("some drags were refused and some moved the picture", moved > 1000 && moved < all.length);
check("|AB| is the same in every position", fixedLen === all.length, `${fixedLen}/${all.length}`);
check("O, A, B and P are concyclic in every position", concyclic === all.length, `${concyclic}/${all.length}`);
check("APB is supplementary to AOB (equal when P is on O's side)", supp === all.length, `${supp}/${all.length}`);
check("PAB equals POB (or its supplement) in every position", inscribed === all.length, `${inscribed}/${all.length}`);

// 3. P traces one straight line through O while A and B slide (any angle).
{
  let bad = 0, crossed = 0, trials = 0;
  for (let k = 0; k < 40; k++) {
    let s = walk(30, ["X", "Y"]).pop();
    const line = C.geometry(s).lineOP;
    for (let i = 0; i < 80; i++) {
      s = C.drag(s, R() < 0.5 ? "A" : "B", randomPoint());
      const g = C.geometry(s);
      const d = Math.abs(Math.sin(g.lineOP - line));
      trials++;
      if (d > 1e-6) bad++;
      if (cross(sub(s.A, s.O), sub(s.X, s.O)) !== 0 && (s.A.x - s.O.x) * (s.X.x - s.O.x) + (s.A.y - s.O.y) * (s.X.y - s.O.y) < 0) crossed++;
    }
  }
  check("P stays on one line through O while A and B slide", bad === 0, `${bad} of ${trials}`);
  check("that includes positions where A is behind O", crossed > 100, `crossed ${crossed}`);
}

// 4. A drag of A is a drag along the line: the angles at A and B never change.
{
  let s = C.start(), ok = true;
  for (let i = 0; i < 300; i++) {
    const n = C.drag(s, R() < 0.5 ? "A" : "B", randomPoint());
    ok = ok && n.angA === s.angA && n.angB === s.angB && n.len === s.len;
    s = n;
  }
  check("sliding A or B leaves the triangle's angles and size alone", ok);
}

// 5. The triangle APB is congruent to itself; AOB grows and shrinks, with its area
//    greatest when OA = OB.
{
  let s = C.start(), seenMax = null, areas = [];
  const sizes = new Set();
  for (let t = 0; t <= 100; t++) {
    const n = C.drag(s, "A", P(100 + 5 + t * 1.5, 190));
    s = n;
    const g = C.geometry(s);
    sizes.add(Math.round(Math.abs(cross(sub(s.B, g.P), sub(s.A, g.P))) * 1e4));
    areas.push({ area: Math.abs(cross(sub(s.A, s.O), sub(s.B, s.O))) / 2, d: Math.abs(dist(s.O, s.A) - dist(s.O, s.B)) });
  }
  check("area of APB is the same in every position", sizes.size === 1, `${sizes.size} values`);
  const best = areas.reduce((m, a) => (a.area > m.area ? a : m));
  const first = areas[0].area, last = areas[areas.length - 1].area;
  check("area of AOB first grows, then shrinks, and is greatest near OA = OB",
    best.area > first + 1 && best.area > last + 1 && best.d < 3, `max at |OA-OB| = ${best.d.toFixed(2)}`);
}

// 6. The two special cases the page names.
{
  // AOB = APB = 90: P is the foot of the bisector, and OP makes 45 degrees with the lines
  // when the triangle is isosceles.
  let s = C.start();
  s = C.drag(s, "P", P(0, 0)); // some P on the circle
  const c = C.circle(s);
  const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
  check("the circle through O, A, B has AB as a diameter when AOB is 90", near(dist(c.c, mid(s.A, s.B)), 0, 1e-6));
  const g = C.geometry(s);
  check("right angle at O gives a right angle at P", near(g.angleAPB, Math.PI / 2, 1e-6));
  // Isosceles: slide A until OA = OB, then put P at the far end of the diameter
  // through O (the middle of arc AB). OP then splits the right angle in two 45s.
  const q = C.drag(C.drag(s, "A", P(s.O.x + s.len / Math.SQRT2, s.O.y)), "A", P(s.O.x + s.len / Math.SQRT2, s.O.y));
  check("A slid so that OA = OB", near(dist(q.O, q.A), dist(q.O, q.B), 1e-6));
  const cq = C.circle(q);
  const t = C.drag(q, "P", P(2 * cq.c.x - q.O.x, 2 * cq.c.y - q.O.y));
  const gt = C.geometry(t);
  const turn = (o, p1, p2) => Math.abs(Math.atan2(cross(sub(p1, o), sub(p2, o)), (p1.x - o.x) * (p2.x - o.x) + (p1.y - o.y) * (p2.y - o.y)));
  check("then PA = PB and OP makes 45 degrees with both lines",
    near(dist(gt.P, t.A), dist(gt.P, t.B), 1e-6) && near(turn(t.O, gt.P, t.A), Math.PI / 4, 1e-6) && near(turn(t.O, gt.P, t.B), Math.PI / 4, 1e-6));
  check("... and the angles of APB at A and B are 45 degrees", near(Math.abs(t.angA), Math.PI / 4, 1e-6) && near(Math.abs(t.angB), Math.PI / 4, 1e-6));
}
{
  // AOB = 120: lines at 120 degrees, angles at A and B both 60 -> APB is equilateral.
  let s = C.start();
  // Turn Y so that the angle from OX to OY is 120 degrees (screen y down: Y above-left).
  const to = P(s.O.x + 140 * Math.cos(-Math.PI * 2 / 3), s.O.y + 140 * Math.sin(-Math.PI * 2 / 3));
  let t = C.drag(s, "Y", to);
  check("Y can be turned to make AOB 120 degrees", near(C.geometry(t).angleLines, 2 * Math.PI / 3, 1e-6));
  // Put P at the apex of the equilateral triangle on AB (the far side from O).
  const mid = P((t.A.x + t.B.x) / 2, (t.A.y + t.B.y) / 2);
  const h = Math.sqrt(3) / 2 * t.len;
  const n = P(-(t.B.y - t.A.y) / t.len, (t.B.x - t.A.x) / t.len);
  const side = cross(sub(t.B, t.A), sub(t.O, t.A)) > 0 ? -1 : 1;
  const apex = P(mid.x + side * n.x * h, mid.y + side * n.y * h);
  const u = C.drag(t, "P", apex);
  const gu = C.geometry(u);
  check("with P there, triangle APB is equilateral",
    near(dist(gu.P, u.A), u.len, 1e-5) && near(dist(gu.P, u.B), u.len, 1e-5) && near(gu.angleAPB, Math.PI / 3, 1e-6));
  check("... and APB (60) is supplementary to AOB (120)", near(gu.angleAPB + gu.angleAOB, Math.PI, 1e-6));
}

// 7. The core against the applet's own methods (the transcription above).
{
  let compared = 0, mismatch = 0;
  for (const name of ["A", "B", "X", "Y", "P"]) {
    for (let i = 0; i < 400; i++) {
      const s = walk(R() * 20 | 0).pop();
      const g = C.geometry(s);
      const to = R() < 0.5 ? randomPoint() : P(g[name].x + (R() - 0.5) * 40, g[name].y + (R() - 0.5) * 40);
      const n = C.drag(s, name, to);
      if (n === s) continue;
      let want;
      if (name === "P") {
        // the applet clamps P to the circle first
        const c = C.circle(s), v = sub(to, c.c), k = c.r / Math.hypot(v.x, v.y);
        want = appletDrag(s, "P", P(c.c.x + v.x * k, c.c.y + v.y * k));
      } else want = appletDrag(s, name, to);
      const gn = C.geometry(n);
      compared++;
      const same = nearP(n.A, want.A) && nearP(n.B, want.B) && nearP(gn.P, want.P, 1e-5) &&
        near(wrap(n.angA - want.angA), 0, 1e-6) && near(wrap(n.angB - want.angB), 0, 1e-6);
      if (!same) mismatch++;
    }
  }
  check("core and the applet's transcription agree on every accepted drag", mismatch === 0 && compared > 500, `${mismatch} of ${compared}`);
}

// 8. Rules at the edges.
{
  const s = C.start();
  check("refuses to put A where |AB| cannot be kept", (() => {
    // B at 140, len 83.6: A at x = 100 + 1000 is impossible; the dragged point is pulled back.
    const n = C.drag(s, "A", P(390, 190));
    return n === s || near(dist(n.A, n.B), s.len, 1e-9);
  })());
  check("refuses to turn X onto Y", C.drag(s, "X", P(100, 60)) === s);
  check("refuses to bring X inside 30 of O", C.drag(s, "X", P(110, 190)) === s);
  check("refuses a drag that would push a point off the board", C.drag(s, "O", P(-50, 190)) === s);
  const moved = C.drag(s, "O", P(150, 170));
  check("dragging O carries the whole picture along",
    nearP(moved.A, { x: s.A.x + 50, y: s.A.y - 20 }) && nearP(moved.B, { x: s.B.x + 50, y: s.B.y - 20 }) &&
    nearP(C.geometry(moved).P, { x: C.geometry(s).P.x + 50, y: C.geometry(s).P.y - 20 }, 1e-9));
  check("options toggle without touching the geometry",
    C.setOption(s, "trace", true).options.trace === true && C.setOption(s, "trace", true).A === s.A && s.options.trace === false);
  check("the start position is plain data", JSON.stringify(s) === JSON.stringify(JSON.parse(JSON.stringify(s))));
}

done("straight-lines-in-circle");
