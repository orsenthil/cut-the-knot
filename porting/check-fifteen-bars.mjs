#!/usr/bin/env node
"use strict";

/*
 * Logic test for fifteen-bars/fifteen-bars-core.js.
 *
 *   node porting/check-fifteen-bars.mjs
 *
 * The applet's own method (parallels drawn through 7 and intersected with
 * the sides; a swivel by Rotate, Scale and two "UpdatePara" steps) is
 * written out a second time here from the bytecode and compared with the
 * core over a grid of triangles and points 7, for every one of the six
 * swivel joints and a full circle of angles, and over long random runs of
 * mixed set-up and swivel drags.
 *
 * The page's claims are tested over the same runs: 15 rods and 10 joints;
 * triangles 127, 347, 567 start similar to ABC and keep shape and size; the
 * parallelograms stay parallelograms; ABC stays similar to what it was, by
 * the spiral similarity S of Honsberger's proof. The maths section's own
 * claims are tested too: ABC is the set-up triangle times u + v + w, the
 * midpoint triangle is ABC halved towards 7, A and B pinned pin C, and
 * from the opening, turning 567 half way round shrinks ABC to a point.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("fifteen-bars/fifteen-bars-core.js", "FifteenBarsCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const same = (p, q, tol = 1e-6) => dist(p, q) <= tol;
const all = (a, b, tol) => C.NAMES.every((n) => same(a[n], b[n], tol));
// The applet loses a corner (NaN) when its parallelogram is exactly flat.
const lost = (s) => C.NAMES.filter((n) => Number.isNaN(s[n].x));
const flatAt = (p, v) => {
  const [a, b] = { A: ["4", "5"], B: ["1", "6"], C: ["2", "3"] }[v];
  const O = p["7"];
  return Math.abs((p[a].x - O.x) * (p[b].y - O.y) - (p[a].y - O.y) * (p[b].x - O.x)) < 1e-3;
};
const agrees = (p, copy, tol) => C.NAMES.every((n) =>
  Number.isNaN(copy[n].x) ? flatAt(p, n) : same(p[n], copy[n], tol));

/* --------------------------------------------- the applet, transcribed again */

// GeoSDoub.GetParallelTo, Intersect, Rotate (with its last argument 1).
const GetParallelTo = (p, a, b) => P(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));
function Intersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x, c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x, c2 = p2.x * p3.y - p2.y * p3.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN); // the applet gives up here
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
const Rotate = (o, p, a) => P(
  o.x + Math.cos(a) * (p.x - o.x) - Math.sin(a) * (p.y - o.y),
  o.y + Math.sin(a) * (p.x - o.x) + Math.cos(a) * (p.y - o.y));
const Scale = (p, o, q) => {
  const k = dist(o, q) / dist(o, p);
  return P(o.x + (p.x - o.x) * k, o.y + (p.y - o.y) * k);
};
const Area = (p, a, b) => ((a.x - p.x) * (b.y - p.y) - (b.x - p.x) * (a.y - p.y)) / 2;

function SetupFrom7(s) {
  const L1 = GetParallelTo(s["7"], s.A, s.B);
  const L2 = GetParallelTo(s["7"], s.B, s.C);
  const L3 = GetParallelTo(s["7"], s.C, s.A);
  s["1"] = Intersect(s["7"], L1, s.B, s.C);
  s["2"] = Intersect(s["7"], L3, s.B, s.C);
  s["3"] = Intersect(s["7"], L2, s.C, s.A);
  s["4"] = Intersect(s["7"], L1, s.C, s.A);
  s["5"] = Intersect(s["7"], L3, s.A, s.B);
  s["6"] = Intersect(s["7"], L2, s.A, s.B);
}
function SetupFromABC(s, TLC) {
  s.angA = C.signedAngle(s.A, s.B, s.C);
  s.angB = C.signedAngle(s.B, s.C, s.A);
  s.angC = C.signedAngle(s.C, s.A, s.B);
  const L = TLC[0] + TLC[1] + TLC[2];
  s["7"] = P(
    (TLC[0] * s.A.x + TLC[1] * s.B.x + TLC[2] * s.C.x) / L,
    (TLC[0] * s.A.y + TLC[1] * s.B.y + TLC[2] * s.C.y) / L);
  SetupFrom7(s);
}
const UpdateTLC = (s) => [Area(s["7"], s.B, s.C), Area(s["7"], s.C, s.A), Area(s["7"], s.A, s.B)];

function UpdatePara(s, a, b, c, d) {
  const L5 = GetParallelTo(s[a], s[c], s[b]);
  const L6 = GetParallelTo(s[c], s[b], s[a]);
  s[d] = Intersect(s[a], L5, s[c], L6);
}
function UpdateFrom(s, p, q, v, mate, r, w, angle) {
  UpdatePara(s, p, "7", q, v);
  const turned = Rotate(s["7"], s[p], angle);
  s[mate] = Scale(turned, s["7"], s[mate]);
  UpdatePara(s, mate, "7", r, w);
}
// `fixed` replaces the applet's AngleA in UpdateFrom6 by AngleC.
const UpdateFromK = (s, k, fixed = true) => ({
  1: () => UpdateFrom(s, "1", "6", "B", "2", "3", "C", s.angA),
  2: () => UpdateFrom(s, "2", "3", "C", "1", "6", "B", -s.angA),
  3: () => UpdateFrom(s, "3", "2", "C", "4", "5", "A", s.angB),
  4: () => UpdateFrom(s, "4", "5", "A", "3", "2", "C", -s.angB),
  5: () => UpdateFrom(s, "5", "4", "A", "6", "1", "B", s.angC),
  6: () => UpdateFrom(s, "6", "1", "B", "5", "4", "A", fixed ? -s.angC : -s.angA),
})[k]();

// A drag in the applet: the point follows the mouse, kept on its circle.
function appletDrag(s, mode, name, to) {
  if (mode === "swivel") {
    const O = s["7"];
    const r = dist(O, s[name]);
    const d = dist(O, to);
    s[name] = P(O.x + ((to.x - O.x) * r) / d, O.y + ((to.y - O.y) * r) / d);
    UpdateFromK(s, name);
  } else if (name === "7") {
    s["7"] = { ...to };
    SetupFrom7(s);
  } else {
    const TLC = UpdateTLC(s);
    s[name] = { ...to };
    SetupFromABC(s, TLC);
  }
}
function appletInit(A, B, Cc) {
  const s = { A, B, C: Cc };
  SetupFromABC(s, [1, 2, 3]);
  return s;
}

/* ------------------------------------------------------------ 1. the opening */

const open = C.start();
{
  const mm = C.SIZE / 2, r = Math.floor(C.SIZE / 3);
  const on = (a) => P(mm + r * Math.cos(a), mm + r * Math.sin(a));
  const s = appletInit(on(-1.6), on(-4.0), on(-0.2));
  check("the opening is the applet's", all(open.points, s));
  equal("it opens in Swivel with only the names on",
    [open.mode, open.color, open.colorABC, open.outline, open.names],
    ["swivel", false, false, false, true]);
  equal("swivel drags 1..6", C.draggable(open), ["1", "2", "3", "4", "5", "6"]);
  equal("set up drags A, B, C, 7", C.draggable(C.setMode(open, "setup")), ["A", "B", "C", "7"]);
  equal("15 different bars", new Set(C.BARS.map((b) => [...b].sort().join(""))).size, 15);
  equal("10 joints, all used", [...new Set(C.BARS.flat())].sort(), [...C.NAMES].sort());
  check("a corner cannot be dragged in swivel", C.move(open, "A", P(1, 1)) === null);
  check("a joint cannot be dragged in set up", C.move(C.setMode(open, "setup"), "1", P(1, 1)) === null);
  check("a joint cannot be dragged onto 7", C.move(open, "1", open.points["7"]) === null);
  check("an unknown mode or flag is refused",
    C.setMode(open, "x") === null && C.setFlag(open, "x", true) === null);
}

/* ------------------------------------ the claims, as tests of one position */

const sides = (p, [a, b, c]) => [dist(p[a], p[b]), dist(p[b], p[c]), dist(p[c], p[a])];
function claims(state, ref) {
  const p = state.points, O = p["7"], bad = [];
  const tol = 1e-6;
  for (const [a, b] of C.BARS) {
    if (Math.abs(dist(p[a], p[b]) - dist(ref.points[a], ref.points[b])) > tol) bad.push("bar " + a + b);
  }
  for (const t of C.TRIANGLES) {
    const turnNow = C.signedAngle(p[t[0]], p[t[1]], p[t[2]]);
    const turnRef = C.signedAngle(ref.points[t[0]], ref.points[t[1]], ref.points[t[2]]);
    if (Math.abs(turnNow - turnRef) > 1e-6) bad.push("shape " + t.join(""));
  }
  for (const [v, a, b] of [["B", "1", "6"], ["C", "2", "3"], ["A", "4", "5"]]) {
    if (!same(p[v], P(p[a].x + p[b].x - O.x, p[a].y + p[b].y - O.y), tol)) bad.push("parallelogram " + v);
  }
  // ABC similar: S, the turn by angle A with factor AC/AB, takes AB to AC.
  const k = dist(ref.points.A, ref.points.C) / dist(ref.points.A, ref.points.B);
  const S = Rotate(P(0, 0), P(p.B.x - p.A.x, p.B.y - p.A.y), state.angles.A);
  if (!same(P(S.x * k, S.y * k), P(p.C.x - p.A.x, p.C.y - p.A.y), tol)) bad.push("ABC shape");
  return bad;
}

/* ------------------------------------- 2. every joint, over a grid of set ups */

{
  const grid = [];
  for (const x of [60, 150, 260, 340]) for (const y of [70, 190, 330]) grid.push(P(x, y));
  let cases = 0, flat = 0, wrong = 0, broken = 0, midBad = 0, sumBad = 0, grew = 0;
  const base = C.setMode(open, "setup");
  for (let t = 0; t < 40; t++) {
    const A = grid[t % 12], B = grid[(t * 5 + 3) % 12], Cc = grid[(t * 7 + 8) % 12];
    let s = C.move(base, "A", A);
    s = s && C.move(s, "B", B);
    s = s && C.move(s, "C", Cc);
    if (!s) continue;
    for (const w of [[1, 2, 3], [1, 1, 1], [5, 1, 1], [3, 3, -1], [2, -1, 2]]) {
      const n = w[0] + w[1] + w[2];
      const O = P(
        (w[0] * s.points.A.x + w[1] * s.points.B.x + w[2] * s.points.C.x) / n,
        (w[0] * s.points.A.y + w[1] * s.points.B.y + w[2] * s.points.C.y) / n);
      const set = C.setMode(C.move(s, "7", O), "swivel");
      const ap = { ...set.points, angA: set.angles.A, angB: set.angles.B, angC: set.angles.C };
      SetupFrom7(ap);
      if (!all(set.points, ap)) wrong++;
      if (claims(set, set).length) broken++;
      for (const k of C.SWIVEL_POINTS) {
        for (let deg = 0; deg < 360; deg += 15) {
          const now = C.turn(set, k, (deg * Math.PI) / 180);
          const copy = { ...ap };
          appletDrag(copy, "swivel", k, now.points[k]);
          cases++;
          if (lost(copy).length) flat++;
          if (!agrees(now.points, copy, 1e-5)) wrong++;
          if (claims(now, set).length) broken++;
          const m = C.measure(now);
          const O7 = now.points["7"];
          const halves = [now.points.C, now.points.A, now.points.B]
            .map((v) => P((v.x + O7.x) / 2, (v.y + O7.y) / 2));
          if (!m.midpoints.every((q, i) => same(q, halves[i]))) midBad++;
          // ABC = (u + v + w) times the set-up ABC, as complex numbers.
          const weight = w.map((x) => x / n);
          const which = Math.floor((Number(k) - 1) / 2);
          const a = (deg * Math.PI) / 180;
          const re = 1 + weight[which] * (Math.cos(a) - 1), im = weight[which] * Math.sin(a);
          for (const [from, to] of [["A", "B"], ["A", "C"]]) {
            const bx = set.points[to].x - set.points[from].x, by = set.points[to].y - set.points[from].y;
            const want = P(re * bx - im * by, im * bx + re * by);
            if (!same(want, P(now.points[to].x - now.points[from].x,
              now.points[to].y - now.points[from].y))) sumBad++;
          }
          if (weight.every((x) => x >= 0) && m.scale > 1 + 1e-9) grew++;
        }
      }
    }
  }
  check("grid has many swivels", cases > 20000, String(cases));
  equal("core and applet transcription agree on every one", wrong, 0);
  check("the applet only loses a corner in a few exactly flat places", flat > 0 && flat < cases / 20,
    `${flat} of ${cases}`);
  equal("bars, small triangles, parallelograms and ABC's shape always hold", broken, 0);
  equal("midpoints of 23, 45, 61 are halfway from 7 to C, A, B", midBad, 0);
  equal("ABC is the set up times u + v + w", sumBad, 0);
  equal("with 7 inside, ABC never grows by swivelling", grew, 0);
}

/* ---------------------------------------- 3. long runs of mixed drags */

{
  const random = rng(20261210);
  const anywhere = () => P(20 + random() * 360, 20 + random() * 360);
  let wrong = 0, broken = 0, drags = 0;
  for (let run = 0; run < 400; run++) {
    let s = C.start();
    let ref = s;
    const ap = appletInit(s.points.A, s.points.B, s.points.C);
    for (let i = 0; i < 40; i++) {
      const mode = random() < 0.3 ? "setup" : "swivel";
      s = C.setMode(s, mode);
      const names = C.draggable(s);
      const name = names[Math.floor(random() * names.length)];
      const to = anywhere();
      const next = C.move(s, name, to);
      if (!next) continue; // flat triangle, or a joint with nothing to swing
      // From a nearly flat ABC the core keeps 7 where it is (the applet has
      // no guard there), and far-flung joints only measure rounding.
      if (mode === "setup" && !C.weights(s.points)) break;
      if (C.NAMES.some((n) => Math.hypot(next.points[n].x, next.points[n].y) > 5000)) break;
      appletDrag(ap, mode, name, to);
      s = next;
      if (mode === "setup") ref = s;
      drags++;
      if (!all(s.points, ap, 1e-4)) wrong++;
      if (lost(ap).length) break;
      if (claims(s, ref).length) broken++;
    }
  }
  check("the random runs made many drags", drags > 8000, String(drags));
  equal("mixed set up and swivel drags match the applet", wrong, 0);
  equal("and keep every claim since the last set up", broken, 0);
}

/* ------------------------------------------------ 4. the applet's slip at 6 */

{
  const set = open;
  const ap = { ...set.points, angA: set.angles.A, angB: set.angles.B, angC: set.angles.C };
  const to = Rotate(set.points["7"], set.points["6"], 2);
  ap["6"] = to;
  UpdateFromK(ap, "6", false);
  const angle = (p) => Math.abs(C.signedAngle(p["7"], p["5"], p["6"]));
  check("as written, dragging 6 changes the angle of triangle 567 from C to A",
    Math.abs(angle(ap) - Math.abs(set.angles.A)) < 1e-9 &&
    Math.abs(set.angles.A - set.angles.C) > 0.03);
  const fixed = C.turn(set, "6", 2);
  check("the port keeps it at C", Math.abs(angle(fixed.points) - Math.abs(set.angles.C)) < 1e-9);
  check("and puts 6 where the mouse put it", same(fixed.points["6"], to));
}

/* ------------------------------- 5. the pictures the maths section mentions */

{
  const w = C.weights(open.points);
  check("7 opens with weights 1/6, 2/6, 3/6",
    w.every((x, i) => Math.abs(x - (i + 1) / 6) < 1e-9));
  const half = C.turn(open, "5", Math.PI);
  check("567 turned half way round shrinks ABC to a point",
    same(half.points.A, half.points.B) && same(half.points.B, half.points.C) && C.measure(half).flat);
  equal("every claim still holds there", claims(half, open), []);
  check("a flat ABC cannot be set up from 7",
    C.move(C.setMode(half, "setup"), "7", P(100, 100)) === null);
  const back = C.turn(half, "5", Math.PI);
  check("turning it on brings the opening back", all(back.points, open.points));

  // A and B pinned: any two positions with the same A->B have the same A->C.
  let pinned = 0, bad = 0;
  for (let i = 0; i < 90; i++) {
    const one = C.turn(open, "1", (i * Math.PI) / 45);
    const two = C.turn(one, "3", 1.1);
    const ratio = (p) => {
      const ux = p.B.x - p.A.x, uy = p.B.y - p.A.y, vx = p.C.x - p.A.x, vy = p.C.y - p.A.y;
      const n = ux * ux + uy * uy;
      return P((vx * ux + vy * uy) / n, (vy * ux - vx * uy) / n);
    };
    pinned++;
    if (!same(ratio(two.points), ratio(open.points), 1e-9)) bad++;
  }
  equal("with A and B pinned, C is pinned (C - A is a fixed multiple of B - A)", [pinned, bad], [90, 0]);
}

done("fifteen-bars");
