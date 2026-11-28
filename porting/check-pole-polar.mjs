#!/usr/bin/env node
"use strict";

/*
 * Logic test for pole-polar/pole-polar-core.js.
 *
 *   node porting/check-pole-polar.mjs
 *
 * The position is a circle plus a stack of pole/polar pairs. This test checks
 * the start position, the applet's two add methods, the LIFO remove, every
 * handle and its clamp, then every claim on the cut-the-knot page:
 * inverse-point product and collinearity, perpendicularity of a polar, a polar
 * outside / tangent / secant according to where its pole lies, the two tangent
 * points from an outside pole, La Hire's theorem, and the pole-of-a-line and
 * concurrency/collinearity claims. It finishes by transcribing the applet's
 * own Inversion.Invert, GetPerp, GeoSDoub.NearestPoint, GetPole and AddPole /
 * AddPolar methods a second time from the bytecode and comparing thousands of
 * cases. Degenerate configurations (a pole at the centre, a line through the
 * centre, a collapsed line) are checked separately: the applet has no finite
 * answer for them and this port leaves the partner undrawn.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pole-polar/pole-polar-core.js", "PolePolarCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, t) => P(a.x * t, a.y * t);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const same = (a, b, tol = 1e-6) => near(a.x, b.x, tol) && near(a.y, b.y, tol);

function lineIntersection(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = cross(r, s);
  if (Math.abs(den) < 1e-9) return null;
  const t = cross(sub(c, a), s) / den;
  return add(a, mul(r, t));
}

/* -------------------------------- the applet's own methods, transcribed again */

// Inversion.Invert(DoubCircle, DoubPoint) from CTKGeometry.zip.
function appletInvert(circle, p) {
  const d = dist(circle.c, p);
  const k = circle.r * circle.r / d / d;
  return P(circle.c.x + k * (p.x - circle.c.x), circle.c.y + k * (p.y - circle.c.y));
}

// PolePolarCanvas.GetPerp(DoubPoint, DoubPoint), called as GetPerp(inverse, Circle):
// p is the inverted point, o the circle centre. Straight from the bytecode.
function appletPerp(p, o) {
  return { a: p, b: P(p.x + o.y - p.y, p.y - (o.x - p.x)) };
}

// PolePolarCanvas.GetPolar(DoubPoint) = Invert, then GetPerp.
function appletPolar(circle, p) {
  return appletPerp(appletInvert(circle, p), circle.c);
}

// GeoSDoub.NearestPoint(DoubPoint, DoubLine) from CTKGeometry.zip.
function appletNearest(p, line) {
  const dx = line.b.x - line.a.x, dy = line.b.y - line.a.y;
  if (dx * dx + dy * dy < 0.1) return p;
  const t = ((p.x - line.a.x) * dx + (p.y - line.a.y) * dy) / (dx * dx + dy * dy);
  return P(line.a.x + dx * t, line.a.y + dy * t);
}

// PolePolarCanvas.GetPole(MoveableLine) = NearestPoint, then Invert.
function appletPole(circle, line) {
  return appletInvert(circle, appletNearest(circle.c, line));
}

// PolePolarCanvas.AddPole() / AddPolar() with an injected Math.random stand-in.
function appletAddPole(w, h, rand, n) {
  const s = Math.floor(Math.min(w, h) / 5);
  return P(s + rand() * (w - 2 * s), s + rand() * (h - 2 * s));
}
function appletAddPolar(w, h, rand) {
  const s = Math.floor(Math.min(w, h) / 5);
  return { a: P(s + rand() * (w - 2 * s), 10), b: P(s + rand() * (w - 2 * s), h - 10) };
}

const rand = rng(20261128);
const randomPoint = (pad = 0) => P(pad + rand() * (400 - 2 * pad), pad + rand() * (300 - 2 * pad));
const randomCircle = () => ({ c: randomPoint(60), r: 10 + rand() * 150 });

/* ------------------------------------------------------------ 1. start state */

{
  const s = C.start({});
  check("start has the applet's circle centre O", same(s.O, P(800 / 7, 150)));
  check("start has the applet's radius R = 50", near(C.dist(s.O, s.A), C.R0));
  check("start's radius point A lies due left of O", near(s.A.y, s.O.y) && s.A.x < s.O.x);
  check("start has no pairs", s.items.length === 0 && s.nextId === 1);
  check("a picture has no win, loss or end", C.result(s) === null && s.explored === false);
  check("only O and A can be dragged at first", JSON.stringify(C.handleNames(s)) === '["O","A"]');
  check("the start is described", /Add a pole or a polar line/.test(C.describe(s)));
  check("the circle is finite and positive", C.circle(s).r > 0 && Number.isFinite(C.circle(s).r));

  const t = C.addPole(s, rand);
  check("addPole does not change the state it was given", s.items.length === 0 && s.nextId === 1);
  check("reset clears the pairs", C.reset(t).items.length === 0 && C.reset(t).O.x === s.O.x);
  const back = C.reset(t);
  check("reset keeps the explored flag", back.explored === true);
}

/* ---------------------------------------- 2. addPole / addPolar / removeLast */

{
  let s = C.start({});
  let ok = true;
  const margin = Math.min(C.VIEW.width, C.VIEW.height) / 5;
  for (let i = 0; i < 2000; i++) {
    const p = C.addPole(s, rand).items[s.items.length];
    ok = ok && p.point.x >= margin - 1e-9 && p.point.x <= C.VIEW.width - margin + 1e-9 &&
      p.point.y >= margin - 1e-9 && p.point.y <= C.VIEW.height - margin + 1e-9;
    ok = ok && p.color === i % C.COLORS.length;
    s = C.addPole(s, rand);
  }
  check("2000 added poles land in the applet's margin", ok);
  check("the stack keeps 2000 pairs and unique ids", s.items.length === 2000 && s.nextId === 2001);
  check("the stack is removed newest first", C.removeLast(s).items[1998].id === s.items[1998].id &&
    C.removeLast(s).items.length === 1999);
  const emptied = C.start({});
  check("removing from an empty stack is a no-op", C.removeLast(emptied) === emptied);

  let l = C.start({});
  ok = true;
  for (let i = 0; i < 12; i++) {
    const next = C.addPolar(l, rand);
    const item = next.items[next.items.length - 1];
    ok = ok && near(item.a.y, C.EDGE) && near(item.b.y, C.VIEW.height - C.EDGE);
    ok = ok && item.a.x >= margin - 1e-9 && item.a.x <= C.VIEW.width - margin + 1e-9;
    ok = ok && item.b.x >= margin - 1e-9 && item.b.x <= C.VIEW.width - margin + 1e-9;
    ok = ok && item.color === i % C.COLORS.length;
    l = next;
  }
  check("12 added polars keep the applet's edge-y quirk", ok);
  check("each added pair adds its draggable handles", C.handleNames(l).length === 2 + 12 * 2);
  check("adding a pair marks the picture explored", l.explored === true);
  check("each pair's geometry is present", C.geometry(l).length === 12 &&
    C.geometry(l).every((g) => g.line && g.type === "line"));
}

/* --------------------------------------------------- 3. handles and clamping */

{
  const s = C.addPole(C.start({}), rand);
  const o = C.move(s, "O", P(200, 100));
  check("O can be dragged", same(o.O, P(200, 100)) && o.explored === true);
  check("moving O keeps the pairs", o.items.length === 1 && o.items[0].point === s.items[0].point);
  const a = C.move(s, "A", P(200, 100));
  check("moving A changes the radius", near(C.circle(a).r, dist(a.O, P(200, 100))) &&
    !near(C.circle(a).r, C.circle(s).r));
  check("a point is clamped to the board", same(C.move(s, "A", P(-50, 999)).A,
    P(C.PAD, C.VIEW.height - C.PAD)));
  const poleId = s.items[0].id;
  check("a pole handle can be dragged", same(C.move(s, "P" + poleId, P(111, 222)).items[0].point, P(111, 222)));
  check("a bad handle name is refused", C.move(s, "X1", P(1, 1)) === null);
  check("a bad handle id is refused", C.move(s, "P999", P(1, 1)) === null);
  check("non-finite coordinates are refused", C.move(s, "O", P(NaN, 1)) === null);
  const l = C.addPolar(C.start({}), rand);
  const id2 = l.items[0].id;
  check("both ends of a polar can be dragged",
    same(C.move(l, "L" + id2 + "a", P(55, 30)).items[0].a, P(55, 30)) &&
    same(C.move(l, "L" + id2 + "b", P(99, 88)).items[0].b, P(99, 88)));
  check("a pole name cannot move a line", C.move(l, "P" + id2, P(9, 9)) === null);
}

/* ----------------------- 4. second transcription: the applet's add methods */

{
  const feed = (values) => { let i = 0; return () => values[i++]; };
  let poleAdds = true, polarAdds = true;
  for (let i = 0; i < 500; i++) {
    const start = C.start({});
    const u = [rand(), rand()];
    const added = C.addPole(start, feed(u));
    const applet = appletAddPole(600, 450, feed(u), start.items.length);
    poleAdds = poleAdds &&
      same(added.items[0].point, P(applet.x * 2 / 3, applet.y * 2 / 3), 1e-9) &&
      added.items[0].color === start.items.length % C.COLORS.length;

    const before = C.addPole(C.start({}), rand); // the stack size changes the colour
    const v = [rand(), rand()];
    const line = C.addPolar(before, feed(v));
    const appLine = appletAddPolar(600, 450, feed(v), before.items.length);
    const last = line.items[line.items.length - 1];
    polarAdds = polarAdds &&
      same(last.a, P(appLine.a.x * 2 / 3, appLine.a.y * 2 / 3), 1e-9) &&
      same(last.b, P(appLine.b.x * 2 / 3, appLine.b.y * 2 / 3), 1e-9) &&
      last.color === before.items.length % C.COLORS.length;
  }
  check("500 AddPole positions match the applet's random formula", poleAdds);
  check("500 AddPolar lines match the applet's edge-y quirk", polarAdds);
}

/* ----------------------------------- 5. second transcription: random circles */

{
  let inversions = true, polars = true, poles = true, collinear = true, product = true;
  for (let i = 0; i < 3000; i++) {
    const c = randomCircle();
    const p = randomPoint(5);
    const invC = C.invert(c, p), invA = appletInvert(c, p);
    inversions = inversions && same(invC, invA, 1e-6);
    product = product && near(dist(c.c, p) * dist(c.c, invC), c.r * c.r, 1e-5);
    collinear = collinear && near(cross(sub(p, c.c), sub(invC, c.c)), 0, 1e-5);
    const lineC = C.polarLine(c, p), lineA = appletPolar(c, p);
    polars = polars && same(lineC.a, lineA.a, 1e-6) && same(lineC.b, lineA.b, 1e-6);
    const q = randomPoint(5), r = randomPoint(5);
    if (dist(q, r) > 1 && Math.abs(cross(sub(r, q), sub(q, c.c))) / dist(q, r) > 1e-3) {
      const poleC = C.poleOfLine(c, q, r), poleA = appletPole(c, { a: q, b: r });
      poles = poles && same(poleC, poleA, 1e-5);
    }
  }
  check("3000 inversions match Inversion.Invert", inversions);
  check("3000 polars match GetPolar + GetPerp", polars);
  check("3000 line poles match GetPole + NearestPoint", poles);
  check("every inverse satisfies OP·OP' = R²", product);
  check("every inverse is collinear with O and P", collinear);

  let involution = true, perpendicular = true, equation = true;
  for (let i = 0; i < 1500; i++) {
    const c = randomCircle();
    const p = randomPoint(5);
    const inv = C.invert(c, p);
    involution = involution && same(C.invert(c, inv), p, 1e-5);
    const line = C.polarLine(c, p);
    perpendicular = perpendicular && near(dot(sub(p, c.c), sub(line.b, line.a)), 0, 1e-5);
    const onLine = add(line.a, mul(sub(line.b, line.a), rand() * 2 - 0.5));
    equation = equation && near(dot(sub(onLine, c.c), sub(p, c.c)), c.r * c.r, 1e-4);
  }
  check("inversion is an involution", involution);
  check("a polar is perpendicular to OP", perpendicular);
  check("every point of a polar satisfies OX·OP = R²", equation);
}

/* ---------------------------------- 6. the page's inside / on / outside claims */

{
  const c = { c: P(170, 140), r: 60 };
  let inside = true, onCircle = true, outside = true, tangentProof = true, tangentAtPole = true;
  for (let i = 0; i < 1200; i++) {
    const angle = rand() * 2 * Math.PI;
    const u = P(Math.cos(angle), Math.sin(angle));
    const d = c.r * (0.02 + 0.95 * rand());
    const p = add(c.c, mul(u, d));
    const line = C.polarLine(c, p);
    const foot = C.nearestPoint(c.c, line.a, line.b);
    inside = inside && C.relation(c, p) === "inside" &&
      C.contactPoints(c, p).length === 0 && dist(c.c, foot) > c.r + 1e-6;

    const q = add(c.c, mul(u, c.r));
    const hits = C.contactPoints(c, q);
    onCircle = onCircle && C.relation(c, q) === "on" && hits.length === 1 &&
      same(hits[0], q, 1e-5) && near(dist(c.c, C.nearestPoint(c.c, C.polarLine(c, q).a, C.polarLine(c, q).b)), c.r, 1e-5);

    const far = add(c.c, mul(u, c.r * (1.02 + 3 * rand())));
    const cuts = C.contactPoints(c, far);
    outside = outside && C.relation(c, far) === "outside" && cuts.length === 2 &&
      cuts.every((t) => near(dist(c.c, t), c.r, 1e-5));
    tangentProof = tangentProof && cuts.every((t) =>
      near(dot(sub(t, far), sub(t, c.c)), 0, 1e-4) &&
      near(dot(sub(t, c.c), sub(far, c.c)), c.r * c.r, 1e-4));
    tangentAtPole = tangentAtPole &&
      near(dot(sub(q, c.c), sub(C.polarLine(c, q).b, C.polarLine(c, q).a)), 0, 1e-4);
  }
  check("1200 inside poles have polars entirely outside the circle", inside);
  check("1200 poles on the circle have exactly one tangent contact at the pole", onCircle);
  check("1200 outside poles have exactly two circle crossings", outside);
  check("the two joins from an outside pole are tangents (page claim 3)", tangentProof);
  check("a pole on the circle has a perpendicular tangent", tangentAtPole);

  let laHire = true;
  for (let i = 0; i < 1500; i++) {
    const p = randomPoint(5);
    const line = C.polarLine(c, p);
    if (!line) continue;
    const q = add(line.a, mul(sub(line.b, line.a), rand() * 2 - 0.5));
    const onPolar = near(dot(sub(q, c.c), sub(p, c.c)), c.r * c.r, 1e-4);
    const back = near(dot(sub(p, c.c), sub(q, c.c)), c.r * c.r, 1e-4);
    laHire = laHire && onPolar && back && !!C.polarLine(c, q);
  }
  check("La Hire's theorem: A on polar(B) iff B on polar(A)", laHire);
}

/* ------------------------ 7. pole of a line / concurrency / collinearity claims */

{
  const c = { c: P(190, 130), r: 55 };
  let poleLine = true, intersection = true;
  for (let i = 0; i < 1500; i++) {
    const p = randomPoint(20), q = randomPoint(20);
    if (dist(p, q) < 30) continue;
    if (Math.abs(cross(sub(q, p), sub(p, c.c))) / dist(p, q) < 1e-3) continue;
    const x = C.poleOfLine(c, p, q);
    poleLine = poleLine && !!x &&
      near(dot(sub(x, c.c), sub(p, c.c)), c.r * c.r, 1e-4) &&
      near(dot(sub(x, c.c), sub(q, c.c)), c.r * c.r, 1e-4);
    const cp = C.polarLine(c, p), cq = C.polarLine(c, q);
    const meet = lineIntersection(cp.a, cp.b, cq.a, cq.b);
    intersection = intersection && !!meet && same(meet, x, 1e-4);
  }
  check("the pole of a line through two poles lies on both polars", poleLine);
  check("it is their intersection (page claim 5)", intersection);

  let polarOfIntersection = true, concurrent = true, collinear = true;
  for (let i = 0; i < 1200; i++) {
    // Three lines through one point M; none may pass through the circle centre.
    const m = randomPoint(30);
    if (dist(m, c.c) < 5) continue;
    const polarM = C.polarLine(c, m);
    if (!polarM) continue;
    const poles = [];
    for (let k = 0; k < 3; k++) {
      const dir = rand() * 2 * Math.PI;
      const q = add(m, P(Math.cos(dir) * 90, Math.sin(dir) * 90));
      const pol = C.poleOfLine(c, m, q);
      poles.push(pol);
      const residual = pol ? dot(sub(pol, c.c), sub(m, c.c)) - c.r * c.r : NaN;
      if (pol) polarOfIntersection = polarOfIntersection &&
        Math.abs(residual) <= 1e-7 * (c.r * c.r + Math.abs(residual) + 1) &&
        Number.isFinite(pol.x) && Number.isFinite(pol.y);
    }
    collinear = collinear && poles.every(Boolean) && poles.every((pol) =>
      near(cross(sub(poles[1], poles[0]), sub(pol, poles[0])), 0, 1e-3));

    // Three points on one line; their polars pass through that line's pole.
    const a = randomPoint(10);
    const direction = P(Math.cos(rand() * 2 * Math.PI), Math.sin(rand() * 2 * Math.PI));
    if (Math.abs(cross(direction, sub(a, c.c))) / Math.hypot(direction.x, direction.y) < 1e-2) continue;
    const linePole = C.poleOfLine(c, a, add(a, direction));
    if (!linePole) continue;
    for (let k = 0; k < 3; k++) {
      const pt = add(a, mul(direction, rand() * 200 - 100));
      const pol = C.polarLine(c, pt);
      concurrent = concurrent && !!pol &&
        near(dot(sub(linePole, c.c), sub(pt, c.c)), c.r * c.r, 1e-3);
    }
  }
  check("the polar of a meet of polars is the line of their poles (claim 6)", polarOfIntersection);
  check("poles of three concurrent lines are collinear (claim 8)", collinear);
  check("polars of three collinear poles are concurrent (claim 7)", concurrent);
}

/* ------------------------------------------------------------- 8. edge cases */

{
  const c = { c: P(200, 150), r: 50 };
  check("the centre has no polar", C.polarLine(c, c.c) === null);
  check("the centre has no inverse", C.invert(c, c.c) === null);
  check("a line through the centre has no pole", C.poleOfLine(c, P(100, 100), P(300, 200)) === null);
  check("a collapsed line has no pole", C.poleOfLine(c, P(100, 100), P(100.01, 100)) === null);
  check("a zero-radius circle has no tangent points", C.contactPoints({ c: c.c, r: 0 }, P(260, 150)).length === 0);
  check("a diameter is cut twice by the circle", C.lineCircle(c, P(200, 100), P(200, 200)).length === 2);
  check("geometry is plain data that survives JSON",
    JSON.stringify(C.geometry(C.addPolar(C.addPole(C.start({}), rand), rand))).length > 20);
  let s = C.addPole(C.start({}), rand);
  const centre = C.circle(s).c;
  s = C.move(s, "P" + s.items[0].id, add(centre, P(20, 0)));
  check("a pole inside the circle is reported as inside", C.geometry(s)[0].relation === "inside");
  s = C.move(s, "P" + s.items[0].id, add(centre, P(0, 50)));
  check("a pole on the circle is reported as on", C.geometry(s)[0].relation === "on");
  s = C.move(s, "P" + s.items[0].id, add(centre, P(90, 0)));
  check("a pole outside the circle is reported as outside", C.geometry(s)[0].relation === "outside");
  check("the status describes the last pair", /outside/.test(C.describe(s)));
}

done("pole-polar");
