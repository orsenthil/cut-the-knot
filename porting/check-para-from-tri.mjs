#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-from-tri/para-from-tri-core.js.
 *
 *   node porting/check-para-from-tri.mjs
 *
 * Four things are checked:
 *  1. the applet's opening corners and its two checkbox states, every move
 *     (four corners, a drag of the whole quadrilateral, two toggles, reset),
 *     and the moves that must be refused;
 *  2. a second transcription of ParaFromTriCanvas.init, GeoSDoub.Rotate and
 *     AdjustApexes straight from the bytecode, compared with the core on a
 *     lattice of quadrilaterals and on thousands of random ones;
 *  3. the page's claims: the four triangles are equilateral, their
 *     orientations alternate, PQRS is a parallelogram for an arbitrary
 *     quadrilateral (including a self-intersecting one), the rotations
 *     A→B→C→D→A compose to the identity, and the two translation vectors
 *     are opposite;
 *  4. degenerate positions (coincident corners, huge coordinates) stay
 *     finite and the parallelogram residual stays tiny.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-from-tri/para-from-tri-core.js", "ParaFromTriCore");

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-7) => finite(p) && finite(q) && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;

/* --------------------------- a second transcription of the applet's code */

/** GeoSDoub.Rotate(DoubPoint p, DoubPoint q, double a, int sign), raw. */
function appletRotate(p, q, a, sign) {
  const cs = Math.cos(a), sn = Math.sin(a);
  return {
    x: p.x + cs * (q.x - p.x) - sign * sn * (q.y - p.y),
    y: p.y + sign * sn * (q.x - p.x) + cs * (q.y - p.y),
  };
}

/** ParaFromTriCanvas.init(): the four corners at the four literal angles. */
function appletStart(options) {
  const o = options || {};
  const w = o.width === undefined ? 600 : o.width;
  const h = o.height === undefined ? 420 : o.height;
  const x = w / 2.0, y = h / 2.0;
  const r = Math.min(w, h) / 3 | 0; // integer division in Java
  const corners = {};
  const angles = [0.5235987755982988, 2.0943951023931953, 2.9670597283903604, 5.235987755982989];
  ["A", "B", "C", "D"].forEach((name, i) => {
    corners[name] = o[name] && finite(o[name])
      ? { x: o[name].x, y: o[name].y }
      : { x: x + r * Math.cos(angles[i]), y: y + r * Math.sin(angles[i]) };
  });
  const s = Object.assign({}, corners, appletApexes(corners));
  s.showNames = !!o.showNames;
  s.showPara = !!o.showPara;
  s.explored = false;
  s.moves = 0;
  return s;
}

/** ParaFromTriCanvas.AdjustApexes(): sign pattern + - + -. */
function appletApexes(c) {
  const a = 1.0471975511965976;
  return {
    P: appletRotate(c.A, c.B, a, 1),
    Q: appletRotate(c.B, c.C, a, -1),
    R: appletRotate(c.C, c.D, a, 1),
    S: appletRotate(c.D, c.A, a, -1),
  };
}

/** The same move language, transcribed independently of the core. */
function appletMove(s, m) {
  if (!m) return null;
  let next = null;
  if (m.type === "point") {
    if (!["A", "B", "C", "D"].includes(m.name) || !finite(m.point)) return null;
    next = Object.assign({}, s);
    next[m.name] = { x: m.point.x, y: m.point.y };
  } else if (m.type === "translate") {
    if (!finite(m.by)) return null;
    next = Object.assign({}, s);
    for (const name of ["A", "B", "C", "D"]) next[name] = add(s[name], m.by);
  } else if (m.type === "toggle") {
    if (!["names", "para"].includes(m.option)) return null;
    next = Object.assign({}, s);
    const key = m.option === "names" ? "showNames" : "showPara";
    next[key] = !s[key];
  } else if (m.type === "reset") {
    const fresh = appletStart();
    fresh.showNames = s.showNames;
    fresh.showPara = s.showPara;
    next = fresh;
  }
  if (!next) return null;
  Object.assign(next, appletApexes(next));
  next.moves = (s.moves || 0) + 1;
  next.explored = true;
  return next;
}

const sameState = (a, b, tol = 1e-7) =>
  ["A", "B", "C", "D", "P", "Q", "R", "S"].every((n) => nearPt(a[n], b[n], tol)) &&
  a.showNames === b.showNames && a.showPara === b.showPara &&
  a.moves === b.moves && a.explored === b.explored;

/* ------------------------------------------------------- 1. the opening */

{
  const s = C.start();
  const a = appletStart();
  check("start matches the applet's four literal angles", sameState(s, a));
  check("opening radius is floor(min(w,h)/3)", near(C.openingCorners({}).A.x, 300 + 140 * Math.cos(Math.PI / 6), 1e-9));
  check("the opening quadrilateral is convex", C.BASE.every((n, i) => {
    const prev = C.BASE[(i + 3) % 4], next = C.BASE[(i + 1) % 4];
    return Math.sign(cross(sub(s[next], s[n]), sub(s[prev], s[n]))) === 1;
  }));
  check("both checkboxes start off", s.showNames === false && s.showPara === false);
  check("a fresh picture is not yet explored", C.result(s) === null && s.moves === 0);
  const custom = C.start({ width: 300, height: 900, A: { x: 12, y: 34 }, showNames: true, showPara: true });
  check("start accepts a canvas size, corner overrides and both options",
    nearPt(custom.A, { x: 12, y: 34 }) && custom.showNames && custom.showPara && nearPt(custom.P, appletApexes(custom).P));
  check("the custom opening matches the second transcription",
    sameState(custom, appletStart({ width: 300, height: 900, A: { x: 12, y: 34 }, showNames: true, showPara: true })));
}

/* ----------------------------------------------- 2. moves and refusals */

{
  const s = C.start();
  const dragged = C.move(s, { type: "point", name: "C", point: { x: 90, y: 260 } });
  check("dragging a corner moves it and flags exploration",
    nearPt(dragged.C, { x: 90, y: 260 }) && dragged.explored && dragged.moves === 1);
  check("dragging a corner rebuilds all four apexes", ["P", "Q", "R", "S"].every((n) => nearPt(dragged[n], appletApexes(dragged)[n])));
  check("dragging one corner leaves the other three alone",
    ["A", "B", "D"].every((n) => nearPt(dragged[n], s[n])));

  const shifted = C.move(s, { type: "translate", by: { x: -25, y: 17 } });
  check("dragging the interior translates all four corners",
    C.BASE.every((n) => nearPt(shifted[n], add(s[n], { x: -25, y: 17 }))));
  check("a translation also rebuilds the apexes",
    ["P", "Q", "R", "S"].every((n) => nearPt(shifted[n], appletApexes(shifted)[n])));

  const named = C.move(s, { type: "toggle", option: "names" });
  const para = C.move(named, { type: "toggle", option: "para" });
  check("both checkboxes toggle independently", named.showNames && !named.showPara && para.showNames && para.showPara);
  const reset = C.move(para, { type: "reset" });
  check("reset restores the opening corners but keeps the checkboxes",
    C.BASE.every((n) => nearPt(reset[n], s[n])) && reset.showNames && reset.showPara);
  check("exploration finishes the picture", C.result(dragged) === "done" && C.result(reset) === "done");

  check("an unknown corner is refused", C.move(s, { type: "point", name: "P", point: { x: 1, y: 2 } }) === null);
  check("a non-finite point is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null);
  check("an unknown option and a non-finite translation are refused",
    C.move(s, { type: "toggle", option: "size" }) === null && C.move(s, { type: "translate", by: { x: 0, y: Infinity } }) === null);
  check("an unknown move type is refused", C.move(s, { type: "fly" }) === null);
  check("legalMoves covers four corners, a slide, two toggles and a reset", C.legalMoves(s).length === 8);
}

/* ------------------- 3. the page's claims, on a lattice and at random */

function checkClaims(state) {
  const r = C.residuals(state);
  if (r.centreErrorScaled > 1e-9) return "PQRS is not a parallelogram";
  if (r.chainErrorScaled > 1e-9) return "the four rotations do not carry A to A";
  for (const t of r.triangles) {
    if (t.sideError > 1e-9) return `triangle ${t.name} is not equilateral`;
  }
  // A triangle with a zero-length side has no orientation: the lattice
  // sweep deliberately includes coincident corners. The other three must
  // keep the applet's +, -, +, - pattern in screen coordinates.
  const signs = r.triangles.map((t) => t.orientation);
  for (let i = 0; i < signs.length; i++) {
    if (signs[i] !== 0 && signs[i] !== (i % 2 === 0 ? 1 : -1)) {
      return "the triangle orientations do not alternate";
    }
  }
  return null;
}

{
  let lattice = 0, bad = 0;
  let firstBad = null;
  const grid = [-240, -60, 80, 200, 360];
  for (const ax of grid) for (const ay of grid)
    for (const bx of grid) for (const by of grid)
      for (const cx of grid) for (const cy of grid)
        for (const dx of grid) for (const dy of grid) {
          lattice++;
          const s = C.start({ A: { x: ax, y: ay }, B: { x: bx, y: by }, C: { x: cx, y: cy }, D: { x: dx, y: dy } });
          const why = checkClaims(s);
          if (why) { bad++; firstBad = firstBad || { s, why }; }
        }
  check(`the page's claims hold on all ${lattice} lattice quadrilaterals`, bad === 0, firstBad && firstBad.why);
}

{
  const rnd = rng(20261128);
  let bad = 0, crossing = 0, firstBad = null;
  const cross2 = (a, b, c, d) => cross(sub(b, a), sub(c, a)) * cross(sub(b, a), sub(d, a)) < 0 &&
    cross(sub(d, c), sub(a, c)) * cross(sub(d, c), sub(b, c)) < 0;
  for (let i = 0; i < 6000; i++) {
    const s = C.start({
      A: { x: (rnd() - 0.5) * 1200, y: (rnd() - 0.5) * 900 },
      B: { x: (rnd() - 0.5) * 1200, y: (rnd() - 0.5) * 900 },
      C: { x: (rnd() - 0.5) * 1200, y: (rnd() - 0.5) * 900 },
      D: { x: (rnd() - 0.5) * 1200, y: (rnd() - 0.5) * 900 },
    });
    if (cross2(s.A, s.B, s.C, s.D) || cross2(s.B, s.C, s.D, s.A)) crossing++;
    const why = checkClaims(s);
    if (why) { bad++; firstBad = firstBad || why; }
  }
  check(`the page's claims hold on 6000 random quadrilaterals (${crossing} self-intersecting)`, bad === 0, firstBad || "");
  check("the random sweep really contains self-intersecting quadrilaterals", crossing > 100);

  // The page's picture of the two translations: PQP' and RSR' are
  // equilateral, and PP' and RR' are opposite vectors.
  let transBad = 0;
  for (let i = 0; i < 2000; i++) {
    const s = C.start({
      A: { x: (rnd() - 0.5) * 800, y: (rnd() - 0.5) * 800 },
      B: { x: (rnd() - 0.5) * 800, y: (rnd() - 0.5) * 800 },
      C: { x: (rnd() - 0.5) * 800, y: (rnd() - 0.5) * 800 },
      D: { x: (rnd() - 0.5) * 800, y: (rnd() - 0.5) * 800 },
    });
    const ap = apex(s);
    const Pp = C.rotate(ap.Q, ap.P, C.ALPHA, -1);
    const Rp = C.rotate(ap.S, ap.R, C.ALPHA, -1);
    const triP = [dist(ap.P, ap.Q), dist(ap.Q, Pp), dist(Pp, ap.P)];
    const triR = [dist(ap.R, ap.S), dist(ap.S, Rp), dist(Rp, ap.R)];
    const scale = Math.max(1, ...triP, ...triR);
    const dP = sub(Pp, ap.P), dR = sub(Rp, ap.R);
    if ((Math.max(...triP) - Math.min(...triP)) / scale > 1e-9 ||
        (Math.max(...triR) - Math.min(...triR)) / scale > 1e-9 ||
        dist(add(dP, dR), { x: 0, y: 0 }) / scale > 1e-9) transBad++;
  }
  check("PQP' and RSR' are equilateral and the two translations cancel", transBad === 0);
}

function apex(s) { return C.apexes(s); }

// The composition of the four rotations has zero net angle; since it fixes
// A it must fix every point (the page's "identical transformation").
{
  const s = C.start();
  const points = [{ x: 0, y: 0 }, { x: 17, y: -31 }, { x: -200, y: 75 }, { x: 421, y: 388 }];
  let worst = 0;
  for (const p0 of points) {
    let p = p0;
    p = C.rotate(apex(s).P, p, C.ALPHA, 1);
    p = C.rotate(apex(s).Q, p, C.ALPHA, -1);
    p = C.rotate(apex(s).R, p, C.ALPHA, 1);
    p = C.rotate(apex(s).S, p, C.ALPHA, -1);
    worst = Math.max(worst, dist(p, p0));
  }
  check("the four rotations compose to the identity on four sample points", worst < 1e-7);
}

/* ---------------------- 4. compare with the applet's own method */

{
  const rnd = rng(7114);
  let worst = 0, bad = 0;
  for (let i = 0; i < 5000; i++) {
    const s = C.start({
      A: { x: (rnd() - 0.5) * 1000, y: (rnd() - 0.5) * 1000 },
      B: { x: (rnd() - 0.5) * 1000, y: (rnd() - 0.5) * 1000 },
      C: { x: (rnd() - 0.5) * 1000, y: (rnd() - 0.5) * 1000 },
      D: { x: (rnd() - 0.5) * 1000, y: (rnd() - 0.5) * 1000 },
    });
    const a = appletStart({ A: s.A, B: s.B, C: s.C, D: s.D });
    if (!sameState(s, a)) bad++;
    for (const n of ["P", "Q", "R", "S"]) worst = Math.max(worst, dist(s[n], a[n]));
    const m = { type: "point", name: C.BASE[i % 4], point: { x: rnd() * 600 - 100, y: rnd() * 420 - 100 } };
    const coreNext = C.move(s, m);
    const appletNext = appletMove(a, m);
    if (!sameState(coreNext, appletNext)) bad++;
  }
  check("5000 random positions agree with the bytecode transcription", bad === 0);
  check("the largest apex difference is below 1e-9", worst < 1e-9);

  // Every move type against the second transcription, in both directions.
  const s0 = C.start();
  let moveBad = 0;
  for (const m of [
    { type: "point", name: "A", point: { x: -5, y: 900 } },
    { type: "point", name: "B", point: { x: 0, y: -400 } },
    { type: "point", name: "C", point: { x: 1000, y: 250 } },
    { type: "point", name: "D", point: { x: 200, y: 700 } },
    { type: "translate", by: { x: 37, y: -91 } },
    { type: "translate", by: { x: -37, y: 91 } },
    { type: "toggle", option: "names" },
    { type: "toggle", option: "names" },
    { type: "toggle", option: "para" },
    { type: "toggle", option: "para" },
    { type: "reset" },
  ]) {
    if (!sameState(C.move(s0, m), appletMove(appletStart(), m))) moveBad++;
  }
  check("every move type agrees with the applet's own method", moveBad === 0);
}

/* --------------------------------------------------- 5. degenerate cases */

{
  const same = { x: 123, y: -45 };
  const s = C.start({ A: same, B: same, C: same, D: same });
  const r = C.residuals(s);
  check("coincident corners give finite coincident apexes",
    ["P", "Q", "R", "S"].every((n) => finite(s[n]) && dist(s[n], same) < 1e-9));
  check("a degenerate quadrilateral keeps a zero parallelogram residual", r.centreError === 0);
  const huge = C.start({
    A: { x: -1e8, y: 1e8 }, B: { x: 1e8, y: 1e8 },
    C: { x: 1e8, y: -1e8 }, D: { x: -1e8, y: -1e8 },
  });
  check("huge coordinates stay finite", ["P", "Q", "R", "S"].every((n) => finite(huge[n])));
  check("the huge square's parallelogram residual is scaled, not absolute",
    C.residuals(huge).centreErrorScaled < 1e-9);
  const g = C.compute(s0Example());
  check("Draw's eight triangle sides and optional four parallelogram sides are enumerated",
    g.sides.length === 8 && g.parallelogram.length === 4);
  check("the four triangles are named as on the page",
    JSON.stringify(g.triangles.map((t) => t.name)) === JSON.stringify(["ABP", "BCQ", "CDR", "DAS"]));
}

function s0Example() { return C.start(); }

done("para-from-tri");
