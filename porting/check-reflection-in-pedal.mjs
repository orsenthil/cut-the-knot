#!/usr/bin/env node
"use strict";

/*
 * Logic test for reflection-in-pedal/reflection-in-pedal-core.js.
 *
 *    node porting/check-reflection-in-pedal.mjs
 *
 * Sections:
 *  1. the applet's opening picture, its four draggable points, four checkboxes
 *     and Reset, including the 5-pixel hit radius and the 0.1 / 1 pixel guards;
 *  2. a second transcription of ReflectionInPedalCanvas.Compute, GeoSDoub's
 *     NearestPoint / FindCircumcenter / Intersect and GetCircle, compared with
 *     the core over a sweep of P for many triangles, plus seeded random cases;
 *  3. every claim on the cut-the-knot page that can be measured: the three
 *     radii equal OP, X/Y/Z on O(P), the PP_a A_p X rectangles with a midline
 *     through O, (O_a) the mirror of O(P) in the midpoint of AP, and the
 *     incenter/angle-bisector identity quoted on the page;
 *  4. the edge cases: collinear or coincident images, where the applet keeps
 *     its previous circle, and invalid moves.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("reflection-in-pedal/reflection-in-pedal-core.js", "ReflectionInPedalCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (p, q, tol = 1e-7) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const rel = (a, b) => Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));
/** How big a distance that ought to be zero is, relative to the picture. */
const scaled = (v, size) => Math.abs(v) / Math.max(1, size);

/* -------------------- the applet's own methods, transcribed a second time */

// GeoSDoub.NearestPoint(p, a, b), javap lines 0..101.
function javaFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}
function javaIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
function javaCircum(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const u = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
  const v = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
  return javaIntersect(m1, u, m2, v);
}
function javaCircle(a, b, c) {
  const center = javaCircum(a, b, c);
  const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
  return { center, radius, valid: Number.isFinite(center.x) && Number.isFinite(radius) };
}
const javaMid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const javaMirror = (p, c) => ({ x: 2 * c.x - p.x, y: 2 * c.y - p.y });

// ReflectionInPedalCanvas.Compute(), followed in the bytecode's own order.
function javaCompute(A, B, C, P, old) {
  const circle = javaCircle(A, B, C);
  const circleP = { center: { ...circle.center }, radius: dist(circle.center, P) };
  const Pa = javaFoot(P, B, C), Pb = javaFoot(P, C, A), Pc = javaFoot(P, A, B);
  const Ab = javaMirror(A, Pc), Ac = javaMirror(A, Pb);
  const Ba = javaMirror(B, Pc), Bc = javaMirror(B, Pa);
  const Ca = javaMirror(C, Pb), Cb = javaMirror(C, Pa);
  const Am = javaMid(A, P), Bm = javaMid(B, P), Cm = javaMid(C, P);
  const Ma = javaMid(B, C), Mb = javaMid(C, A), Mc = javaMid(A, B);
  const Ap = javaMirror(Pa, Ma), Bp = javaMirror(Pb, Mb), Cp = javaMirror(Pc, Mc);
  const X = { x: P.x + Ap.x - Pa.x, y: P.y + Ap.y - Pa.y };
  const Y = { x: P.x + Bp.x - Pb.x, y: P.y + Bp.y - Pb.y };
  const Z = { x: P.x + Cp.x - Pc.x, y: P.y + Cp.y - Pc.y };
  const tA = dist(A, Ba) > 1 && dist(A, Ca) > 1;
  const tB = dist(B, Ab) > 1 && dist(B, Cb) > 1;
  const tC = dist(C, Ac) > 1 && dist(C, Bc) > 1;
  const cA = tA ? javaCircle(A, Ba, Ca) : null;
  const cB = tB ? javaCircle(B, Cb, Ab) : null;
  const cC = tC ? javaCircle(C, Ac, Bc) : null;
  const keep = (candidate, previous) => candidate && candidate.valid ? candidate : previous || null;
  return {
    circle, circleP, Pa, Pb, Pc, Ab, Ac, Ba, Bc, Ca, Cb,
    Am, Bm, Cm, Ma, Mb, Mc, Ap, Bp, Cp, X, Y, Z,
    CircleA: keep(cA, old && old.CircleA),
    CircleB: keep(cB, old && old.CircleB),
    CircleC: keep(cC, old && old.CircleC),
    made: { A: !!(cA && cA.valid), B: !!(cB && cB.valid), C: !!(cC && cC.valid) },
  };
}

/* -------------------------------------------------- 1. the opening picture */

const opening = C.start();
check("opening A from init(): width/2, height/5",
  near(opening.A, { x: 200, y: 60 }), JSON.stringify(opening.A));
check("opening B from init(): width/3, 2 height/3",
  near(opening.B, { x: 400 / 3, y: 200 }), JSON.stringify(opening.B));
check("opening C from init(): 3 width/4, 2 height/3",
  near(opening.C, { x: 300, y: 200 }), JSON.stringify(opening.C));
check("opening P from init(): barycenter minus (20, 40)",
  near(opening.P, {
    x: (200 + 400 / 3 + 300) / 3 - 20,
    y: (60 + 200 + 200) / 3 - 40,
  }), JSON.stringify(opening.P));
check("panel defaults: only names is checked",
  opening.showNames === true && opening.showMidpoints === false &&
  opening.showCircumcircles === false && opening.showRectangles === false);
check("BetterMover's 5-pixel hit radius is kept",
  C.HIT_RADIUS === 5 && C.HANDLES.join(",") === "A,B,C,P");
check("a fresh picture is not yet marked done", C.result(opening) === null);
equal("legal moves are four drags, four checkboxes and Reset",
  C.legalMoves(opening).map((m) => m.type + (m.name || (m.key ? ":" + m.key : ""))),
  ["pointA", "pointB", "pointC", "pointP", "toggle:names", "toggle:midpoints",
    "toggle:circumcircle", "toggle:rectangles", "reset"]);

const moved = C.move(opening, { type: "point", name: "P", point: { x: 120, y: 90 } });
check("a drag is recorded as explored/done", C.result(moved) === "done" && moved.moves === 1);
check("a drag does not change the other points", near(moved.A, opening.A) && near(moved.B, opening.B) && near(moved.C, opening.C));
check("unknown point names, non-finite points and unknown moves are refused",
  C.move(opening, { type: "point", name: "Q", point: { x: 1, y: 2 } }) === null &&
  C.move(opening, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null &&
  C.move(opening, { type: "toggle", key: "hint" }) === null &&
  C.move(opening, { type: "nonsense" }) === null && C.move(opening, null) === null);
check("drags stay inside the board",
  near(C.move(opening, { type: "point", name: "A", point: { x: 9999, y: -9999 } }).A,
    { x: C.WIDTH - C.PAD, y: C.PAD }));

let toggled = opening;
for (const key of C.OPTION_KEYS) {
  const on = C.move(toggled, { type: "toggle", key });
  const off = C.move(on, { type: "toggle", key });
  const field = { names: "showNames", midpoints: "showMidpoints",
    circumcircle: "showCircumcircles", rectangles: "showRectangles" }[key];
  check(`checkbox ${key} flips on and off`,
    on[field] === !toggled[field] && off[field] === toggled[field]);
  toggled = off;
}
check("checkboxes never change the geometry",
  near(C.geometry(toggled).Pa, C.geometry(opening).Pa) &&
  near(C.geometry(toggled).CircleA.center, C.geometry(opening).CircleA.center));
check("Reset restores the opening points and keeps the checkbox states",
  C.move(toggled, { type: "reset" }).showNames === opening.showNames &&
  near(C.move(toggled, { type: "reset" }).P, opening.P) &&
  C.move(toggled, { type: "reset" }).moves === 0);

/* ---------------- 2. the second transcription against the core, everywhere */

const triangles = [
  [opening.A, opening.B, opening.C],
  [{ x: 180, y: 60 }, { x: 80, y: 240 }, { x: 320, y: 220 }],
  [{ x: 120, y: 40 }, { x: 200, y: 260 }, { x: 360, y: 100 }],
  [{ x: 300, y: 60 }, { x: 60, y: 180 }, { x: 340, y: 260 }],
  [{ x: 60, y: 60 }, { x: 340, y: 60 }, { x: 60, y: 260 }],
];
const pointFields = ["Pa", "Pb", "Pc", "Ab", "Ac", "Ba", "Bc", "Ca", "Cb",
  "Am", "Bm", "Cm", "Ma", "Mb", "Mc", "Ap", "Bp", "Cp", "X", "Y", "Z"];
const circleFields = ["CircleA", "CircleB", "CircleC"];
let cases = 0, worstPoint = 0, worstCircle = 0, pointMismatch = 0, circleMismatch = 0;
let allMade = 0, skipped = 0;

function compare(A, B, C0, P) {
  const state = { ...opening, A, B, C: C0, P };
  const core = C.geometry(state);
  const java = javaCompute(A, B, C0, P,
    state.cache && { CircleA: state.cache.A, CircleB: state.cache.B, CircleC: state.cache.C });
  cases++;
  for (const key of pointFields) {
    const d = Math.max(Math.abs(core[key].x - java[key].x), Math.abs(core[key].y - java[key].y));
    worstPoint = Math.max(worstPoint, d);
    if (d > 1e-8 || !Number.isFinite(d)) pointMismatch++;
  }
  worstPoint = Math.max(worstPoint,
    rel(core.circle.center.x, java.circle.center.x), rel(core.circle.center.y, java.circle.center.y),
    rel(core.circle.radius, java.circle.radius), rel(core.circleP.radius, java.circleP.radius));
  for (const key of circleFields) {
    if (!core[key] && !java[key]) continue;
    if (!core[key] || !java[key] ||
        near(core[key].center, java[key].center, 1e-8) === false ||
        rel(core[key].radius, java[key].radius) > 1e-8) { circleMismatch++; continue; }
  }
  if (core.made.A !== java.made.A || core.made.B !== java.made.B || core.made.C !== java.made.C) circleMismatch++;
  if (core.made.A && core.made.B && core.made.C) allMade++; else skipped++;
  return { core, java };
}

for (const [A, B, C0] of triangles) {
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    compare(A, B, C0, { x: 25 + i * 43, y: 20 + j * 32 });
  }
}
const rand = rng(20261129);
for (let k = 0; k < 400; k++) {
  const A = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const B = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const C0 = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const P = { x: 10 + rand() * 380, y: 10 + rand() * 280 };
  compare(A, B, C0, P);
}
check(`every constructed point matches the second transcription (${cases} positions)`,
  pointMismatch === 0 && worstPoint < 1e-8, `worst ${worstPoint}, mismatches ${pointMismatch}`);
check(`every circle and guard matches the second transcription (${cases} positions)`,
  circleMismatch === 0, `mismatches ${circleMismatch}`);
check(`sweep includes both defined and collapsed circles`,
  allMade > 0 && skipped > 0, `defined ${allMade}, collapsed ${skipped}`);

/* ----------------------------- 3. the page's claims, measured exhaustively */

let worstRadius = 0, worstOnCircle = 0, worstRectangle = 0;
let worstMirror = 0, worstMidline = 0, worstReflection = 0, worstFoot = 0;
let claimCases = 0, radiusCases = 0;
const mirrorLine = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  const f = { x: a.x + dx * t, y: a.y + dy * t };
  return { x: 2 * f.x - p.x, y: 2 * f.y - p.y };
};

function claims(A, B, C0, P) {
  const g = C.geometry({ ...opening, A, B, C: C0, P });
  const O = g.O, OP = g.OP;
  claimCases++;
  worstFoot = Math.max(worstFoot,
    Math.abs((g.Pa.x - P.x) * (C0.x - B.x) + (g.Pa.y - P.y) * (C0.y - B.y)) / (dist(B, C0) || 1),
    Math.abs((g.Pb.x - P.x) * (A.x - C0.x) + (g.Pb.y - P.y) * (A.y - C0.y)) / (dist(C0, A) || 1),
    Math.abs((g.Pc.x - P.x) * (B.x - A.x) + (g.Pc.y - P.y) * (B.y - A.y)) / (dist(A, B) || 1));
  // "X, Y, and Z all lie on O(P)"
  worstOnCircle = Math.max(worstOnCircle,
    rel(dist(O, g.X), OP), rel(dist(O, g.Y), OP), rel(dist(O, g.Z), OP));
  // "PP_a A_p X is a rectangle" (and its two siblings).
  for (const [f, r, x] of [[g.Pa, g.Ap, g.X], [g.Pb, g.Bp, g.Y], [g.Pc, g.Cp, g.Z]]) {
    worstRectangle = Math.max(worstRectangle,
      scaled(dist({ x: P.x + r.x, y: P.y + r.y }, { x: f.x + x.x, y: f.y + x.y }), OP),
      scaled((f.x - P.x) * (r.x - f.x) + (f.y - P.y) * (r.y - f.y), OP * OP));
  }
  // "one midline through O": the rectangle's centre line is O-M_a.
  worstMidline = Math.max(worstMidline,
    Math.abs(C.cross(C.sub({ x: (P.x + g.X.x) / 2, y: (P.y + g.X.y) / 2 }, O),
      C.sub({ x: (g.Pa.x + g.Ap.x) / 2, y: (g.Pa.y + g.Ap.y) / 2 }, O))) / (OP * OP));
  // "X is the reflection of P in OM_a": valid whenever O != M_a.
  if (dist(O, g.Ma) > 1e-6) {
    const rx = mirrorLine(P, O, g.Ma), ry = mirrorLine(P, O, g.Mb), rz = mirrorLine(P, O, g.Mc);
    worstReflection = Math.max(worstReflection,
      scaled(dist(g.X, rx), OP), scaled(dist(g.Y, ry), OP), scaled(dist(g.Z, rz), OP));
  }
  // "(O_a) is the reflection of O(P) in A'", with radius OP.
  if (g.made.A && g.made.B && g.made.C) {
    radiusCases++;
    worstRadius = Math.max(worstRadius,
      rel(g.CircleA.radius, OP), rel(g.CircleB.radius, OP), rel(g.CircleC.radius, OP),
      rel(g.CircleA.radius, g.CircleB.radius), rel(g.CircleB.radius, g.CircleC.radius));
    worstMirror = Math.max(worstMirror,
      scaled(dist(g.CircleA.center, { x: A.x + P.x - O.x, y: A.y + P.y - O.y }), OP),
      scaled(dist(g.CircleB.center, { x: B.x + P.x - O.x, y: B.y + P.y - O.y }), OP),
      scaled(dist(g.CircleC.center, { x: C0.x + P.x - O.x, y: C0.y + P.y - O.y }), OP));
  }
}
for (const [A, B, C0] of triangles) for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
  claims(A, B, C0, { x: 25 + i * 43, y: 20 + j * 32 });
}
for (let k = 0; k < 400; k++) {
  const A = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const B = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const C0 = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  claims(A, B, C0, { x: 10 + rand() * 380, y: 10 + rand() * 280 });
}
check(`the pedal feet lie on the sides and are perpendicular (${claimCases} cases)`,
  worstFoot < 1e-8, `worst ${worstFoot}`);
check(`X, Y, Z lie on O(P) (${claimCases} cases)`,
  worstOnCircle < 1e-8, `worst ${worstOnCircle}`);
check(`PP_a A_p X and its siblings are rectangles (${claimCases} cases)`,
  worstRectangle < 1e-8, `worst ${worstRectangle}`);
check(`a midline of each rectangle passes through the circumcenter O (${claimCases} cases)`,
  worstMidline < 1e-8, `worst ${worstMidline}`);
check(`X, Y, Z reflect P in OM_a, OM_b, OM_c (${claimCases} cases)`,
  worstReflection < 1e-8, `worst ${worstReflection}`);
check(`all three circles have radius OP (${radiusCases} non-degenerate cases)`,
  radiusCases > 100 && worstRadius < 1e-8, `worst ${worstRadius}`);
check(`each circle mirrors O(P) in the midpoint of its vertex and P (${radiusCases} cases)`,
  worstMirror < 1e-8, `worst ${worstMirror}`);

// The page's angle-bisector remark: for the incenter I with pedal point Ic,
// reflecting B in IC and then in IA equals reflecting B in line I Ic.
const incenter = (A, B, C0) => {
  const a = dist(B, C0), b = dist(C0, A), c = dist(A, B), s = a + b + c;
  return { x: (a * A.x + b * B.x + c * C0.x) / s, y: (a * A.y + b * B.y + c * C0.y) / s };
};
let bisectorCases = 0, worstBisector = 0;
for (let k = 0; k < 250; k++) {
  const A = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const B = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const C0 = { x: 60 + rand() * 280, y: 40 + rand() * 220 };
  const I = incenter(A, B, C0);
  const Ic = javaFoot(I, A, B);
  const twice = mirrorLine(mirrorLine(B, I, C0), I, A);
  const once = mirrorLine(B, I, Ic);
  if (Number.isFinite(twice.x) && Number.isFinite(once.x)) {
    bisectorCases++;
    worstBisector = Math.max(worstBisector, scaled(dist(twice, once), dist(A, B)));
  }
}
check(`the incenter/angle-bisector identity from the page (${bisectorCases} triangles)`,
  bisectorCases > 200 && worstBisector < 1e-8, `worst ${worstBisector}`);

/* --------------------------------------------- 4. degenerate picture edges */

const collapsed = { ...opening,
  A: { x: 180, y: 60 }, B: { x: 80, y: 240 }, C: { x: 320, y: 220 },
  P: { x: 130, y: 245 },
};
const collapsedG = C.geometry(collapsed);
check(`the applet's >1 pixel guard skips a circle when Ca coincides with A`,
  collapsedG.made.A === false && near(collapsedG.Ca, collapsedG.A));
const stale = { ...collapsed, cache: { A: { center: { x: 7, y: 11 }, radius: 13 } } };
check(`a skipped circle keeps its previous value, as Compute does`,
  near(C.geometry(stale).CircleA.center, { x: 7, y: 11 }) &&
  C.geometry(stale).CircleA.radius === 13);
check("the opening picture draws all three circles",
  C.geometry(opening).made.A && C.geometry(opening).made.B && C.geometry(opening).made.C);
check("the circle centred at O through P has radius OP",
  rel(C.geometry(opening).circleP.radius,
    dist(C.geometry(opening).O, opening.P)) < 1e-12);

done("reflection-in-pedal");
