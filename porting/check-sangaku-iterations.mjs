#!/usr/bin/env node
"use strict";

/*
 * Logic test for sangaku-iterations/.
 *
 * Applet below is a second transcription of SangakuIterationsCanvas written
 * from the bytecode (CollectIterations, Prorate, ShowIterations, GetPoint,
 * PointIsEligible) and of CTKNumber.IsHit / CTKNumberLim.UpdateFast, with the
 * applet's own mutable fields. The core is compared with it frame by frame.
 * The rest tests every claim on the page and every statement our maths section
 * adds to it.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const Core = loadCore("sangaku-iterations/sangaku-iterations-core.js", "SangakuIterationsCore");
const { WIDTH: W, HEIGHT: H } = Core;

/* ------------------------------------------------------ second transcription */

const jDist = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

class Applet {
  constructor(vertex, rateN, rateD, x, y) {
    this.Vertex = vertex;
    this.RateN = rateN;
    this.RateD = rateD;
    this.Iterates = [{ x, y, Index: 0 }]; // mouseReleased
    this.Which = 0;
    this.Stationary = false;
  }
  Prorate(p1, p2, d) {
    let d5 = p2.x - p1.x, d7 = p2.y - p1.y;
    const d9 = Math.sqrt(d5 * d5 + d7 * d7) / d;
    d5 /= d9;
    d7 /= d9;
    return { x: p1.x + d5, y: p1.y + d7 };
  }
  CollectIterations() {
    let n = this.Iterates.length;
    if (this.Stationary) {
      for (let i = 0; i < 3; i++) {
        if (this.Iterates.length <= 2 * 3) break;
        this.Iterates.splice(0, 1);
      }
    }
    n = this.Iterates.length;
    const v = this.Vertex[this.Which];
    let p;
    if (n < 3 && n > 0) {
      const q = this.Iterates[n - 1];
      p = {
        x: (q.x * this.RateD + v.x * this.RateN) / (this.RateN + this.RateD),
        y: (q.y * this.RateD + v.y * this.RateN) / (this.RateN + this.RateD),
        Index: this.Which,
      };
    } else {
      const a = this.Iterates[n - 3], b = this.Iterates[n - 2], c = this.Iterates[n - 1];
      const s = (jDist(a, b) + jDist(b, c)) / 2.0;
      const r = this.Prorate(c, v, s);
      p = { x: r.x, y: r.y, Index: this.Which };
    }
    if (n > 3 * 10) this.Stationary = true;
    this.Iterates.push(p);
  }
  ShowIterations() {
    this.CollectIterations();
    this.Which = (this.Which + 1) % 3;
  }
}

function jGetPoint(i) {
  const r = (Math.min(460, 300) / 3) | 0;
  return {
    x: ((460 / 2) | 0) + ((r * Math.cos(6.283185307179586 * (i - 1) / 3)) | 0),
    y: ((300 / 2) | 0) + ((r * Math.sin(6.283185307179586 * (i - 1) / 3)) | 0),
  };
}

const jEligible = (x, y) => x > 0 + 2 && y > 0 && x < 460 && y < 300 - 2;

/** CTKNumber.IsHit picks the half; CTKNumberLim.UpdateFast moves by incr = 1. */
function jPress(value, x, border) {
  const up = x > border.x + ((border.width / 2) | 0);
  const min = 1, max = 1000, incr = 1;
  if (up && value < max - incr + 1) return value + incr;
  if (!up && value > min + incr - 1) return value - incr;
  return value;
}

/* ------------------------------------------------------------------ helpers */

const random = rng(2026);
const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
const point = () => ({ x: int(3, W - 1), y: int(1, H - 3) });

function scene(vertices, p0, rateN = 1, rateD = 1) {
  const s = { ...Core.start(), vertices, rateN, rateD };
  return Core.move(s, { type: "seed", point: p0 });
}

/** A fresh random triangle and start that the picture accepts. */
function randomScene(rateN = 1, rateD = 1) {
  for (;;) {
    const s = scene([point(), point(), point()], point(), rateN, rateD);
    if (s) return s;
  }
}

function run(state, frames) {
  let s = state;
  for (let i = 0; i < frames && s && !s.broken; i++) s = Core.step(s);
  return s;
}

/** Walk until it closes (or give up). Returns { state, shape }. */
function settle(state, cap = 600) {
  let s = state;
  for (let i = 0; i < cap && !s.broken; i++) {
    s = Core.step(s);
    const shape = Core.shape(s);
    if (shape) return { state: s, shape };
  }
  return { state: s, shape: null };
}

/** The points themselves, no trimming, for the page's formulas. */
function trace(state, frames) {
  const all = [state.iterates[0]];
  let s = state;
  for (let i = 0; i < frames; i++) {
    s = Core.step(s);
    if (!s || s.broken) break;
    all.push(s.iterates[s.iterates.length - 1]);
  }
  return all;
}

const lineDistance = (p, a, b) =>
  Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / jDist(a, b);

function properCrossings(poly) {
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const n = poly.length;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = poly[i], b = poly[(i + 1) % n], c = poly[j], d = poly[(j + 1) % n];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) count++;
    }
  }
  return count;
}

/* --------------------------------------------------- 1. against the applet */

const opening = Core.start();
equal("GetPoint: opening corners", opening.vertices, [0, 1, 2].map(jGetPoint));
equal("opening corners pinned", opening.vertices,
  [{ x: 181, y: 64 }, { x: 330, y: 150 }, { x: 181, y: 236 }]);
check("opens with Rn = Rd = 1, no walk",
  opening.rateN === 1 && opening.rateD === 1 && opening.iterates.length === 0 && !opening.running);
equal("one frame every 500/3 ms", Core.FRAME_MS, 166);

{
  let frames = 0, bad = 0, brokenAgree = 0;
  const rates = [1, 2, 3, 7, 50, 999, 1000];
  for (let t = 0; t < 1500; t++) {
    const rn = rates[int(0, rates.length - 1)], rd = rates[int(0, rates.length - 1)];
    let s = t % 3 === 0 ? null : randomScene(rn, rd);
    while (!s) s = scene(opening.vertices, point(), rn, rd);
    const j = new Applet(s.vertices, rn, rd, s.iterates[0].x, s.iterates[0].y);
    for (let f = 0; f < 90; f++) {
      s = Core.step(s);
      j.ShowIterations();
      frames++;
      if (s.broken) {
        const last = j.Iterates[j.Iterates.length - 1];
        if (Number.isNaN(last.x) || Number.isNaN(last.y)) brokenAgree++;
        else bad++;
        break;
      }
      const same = s.which === j.Which && s.stationary === j.Stationary &&
        s.iterates.length === j.Iterates.length &&
        s.iterates.every((p, i) => Object.is(p.x, j.Iterates[i].x) &&
          Object.is(p.y, j.Iterates[i].y) && p.index === j.Iterates[i].Index);
      if (!same) { bad++; break; }
    }
  }
  check("core equals the applet transcription frame by frame, bit for bit", bad === 0,
    `${bad} walks differ in ${frames} frames (${brokenAgree} broke in both)`);
}

{
  let s = scene(opening.vertices, { x: 50, y: 50 });
  const sizes = [];
  for (let f = 0; f < 50; f++) { s = Core.step(s); sizes.push(s.iterates.length); }
  equal("points held: grows to 32, then drops three a frame down to 7",
    sizes.slice(28),
    [30, 31, 32, 30, 28, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 7, 7, 7, 7, 7, 7, 7]);
}

{
  let bad = 0;
  for (let x = -20; x <= 480; x++) {
    for (let y = -20; y <= 320; y++) if (Core.eligible({ x, y }) !== jEligible(x, y)) bad++;
  }
  check("PointIsEligible agrees on every pixel", bad === 0, `${bad} differ`);
}

{
  let bad = 0;
  const border = { x: 60, width: 25 };
  for (const name of ["rateN", "rateD"]) {
    for (let v = 1; v <= 1000; v++) {
      for (let x = border.x + 1; x < border.x + border.width; x++) {
        const delta = x > border.x + 12 ? 1 : -1;
        const next = Core.move({ ...opening, [name]: v }, { type: "rate", name, delta });
        if (next[name] !== jPress(v, x, border)) bad++;
      }
    }
  }
  check("Rn and Rd: every value and every pixel of both halves", bad === 0, `${bad} differ`);
  equal("typed values are held to 1..1000",
    [-5, 0, 1, 1000, 1001, 2.6].map((value) =>
      Core.move(opening, { type: "rate", name: "rateN", value }).rateN),
    [1, 1, 1, 1000, 1000, 3]);
}

/* ----------------------------------------------------- 2. moves and rules */

{
  const walking = run(scene(opening.vertices, { x: 40, y: 40 }), 12);
  const before = JSON.stringify(walking);
  const grabbed = Core.move(walking, { type: "grab" });
  const moved = Core.move(walking, { type: "vertex", index: 1, point: { x: 400, y: 100 } });
  const rated = Core.move(walking, { type: "rate", name: "rateD", delta: -1 });
  check("pressing a corner, dragging it or pressing a number erases the walk",
    [grabbed, moved, rated].every((s) => s.iterates.length === 0 && !s.running && s.which === 0 &&
      !s.stationary) && rated.rateD === 1);
  check("a corner cannot be dragged off the picture",
    Core.move(walking, { type: "vertex", index: 0, point: { x: 2, y: 40 } }) === null &&
    Core.move(walking, { type: "vertex", index: 0, point: { x: 40, y: 298 } }) === null);
  const reseeded = Core.move(walking, { type: "seed", point: { x: 100.4, y: 99.6 } });
  equal("a release on the picture starts a new walk towards A at a whole pixel",
    [reseeded.iterates, reseeded.which, reseeded.running, reseeded.rateN],
    [[{ x: 100, y: 100, index: 0 }], 0, true, 1]);
  check("a press within 5 of a corner takes the corner, not a new walk",
    Core.move(walking, { type: "seed", point: { x: 184, y: 67 } }) === null &&
    Core.move(walking, { type: "seed", point: { x: 186, y: 64 } }) !== null);
  check("there is no step without a walk", Core.step(opening) === null &&
    Core.move(opening, { type: "running", value: true }) === null);
  check("pause keeps the walk", Core.move(walking, { type: "running", value: false }).iterates.length ===
    walking.iterates.length);
  equal("reset returns the opening picture", Core.move(moved, { type: "reset" }), Core.start());
  check("no function changes what it is given", JSON.stringify(walking) === before);
}

{
  // 1:1 with p0 = 4C - 2B - A puts the second point exactly on C.
  const v = [{ x: 100, y: 100 }, { x: 120, y: 100 }, { x: 110, y: 140 }];
  const s = scene(v, { x: 100, y: 260 });
  const end = run(s, 5);
  const j = new Applet(v, 1, 1, 100, 260);
  for (let i = 0; i < 3; i++) j.ShowIterations();
  check("a point landing on its next corner: applet gets NaN, core stops",
    end.broken && !end.running && end.iterates.length === 3 && Core.step(end) === null &&
    Number.isNaN(j.Iterates[3].x));
}

/* -------------------------------------------------------- 3. page claims */

{
  // p1 = p0 + (v0 - p0) Rn/(Rn+Rd), p2 the same with p1, v1: every Rn, Rd.
  let worst = 0;
  const v = opening.vertices;
  const p0 = { x: 20, y: 280 };
  for (let rn = 1; rn <= 1000; rn += 1) {
    for (let rd = 1; rd <= 1000; rd += 7) {
      const s = run({ ...Core.start(), rateN: rn, rateD: rd,
        iterates: [{ ...p0, index: 0 }], running: true }, 2);
      const k = rn / (rn + rd);
      const p1 = { x: p0.x + (v[0].x - p0.x) * k, y: p0.y + (v[0].y - p0.y) * k };
      const p2 = { x: p1.x + (v[1].x - p1.x) * k, y: p1.y + (v[1].y - p1.y) * k };
      worst = Math.max(worst, jDist(p1, s.iterates[1]), jDist(p2, s.iterates[2]));
    }
  }
  check("page: formulas for p1 and p2", worst < 1e-9, String(worst));
}

{
  // formula (1), with the corners used A, B, C in a loop.
  let worst = 0, off = 0;
  for (let t = 0; t < 1000; t++) {
    const s = randomScene();
    const p = trace(s, 24);
    for (let n = 2; n + 1 < p.length; n++) {
      const v = s.vertices[n % 3];
      const away = jDist(p[n], v);
      if (away < 1e-3) continue;
      const len = (jDist(p[n], p[n - 1]) + jDist(p[n - 1], p[n - 2])) / 2;
      const q = { x: p[n].x + (v.x - p[n].x) / away * len, y: p[n].y + (v.y - p[n].y) / away * len };
      worst = Math.max(worst, jDist(q, p[n + 1]));
      if (p[n + 1].index !== n % 3) off++;
    }
  }
  check("page: formula (1), corners taken in a loop", worst < 1e-6 && off === 0, `${worst} ${off}`);
}

{
  // our addition: the lengths always settle, at (L1 + 2 L2) / 3, in any triangle.
  let worstEnd = 0, worstKept = 0;
  for (let t = 0; t < 1500; t++) {
    const s = randomScene(int(1, 9), int(1, 9));
    const p = trace(s, 70);
    if (p.length < 71) continue;
    const want = (jDist(p[0], p[1]) + 2 * jDist(p[1], p[2])) / 3;
    for (let i = 65; i < 70; i++) worstEnd = Math.max(worstEnd, Math.abs(jDist(p[i], p[i + 1]) - want));
    for (const frames of [2, 3, 10, 45]) {
      worstKept = Math.max(worstKept, Math.abs(Core.targetLength(run(s, frames)) - want));
    }
  }
  check("step lengths always settle on (L1 + 2 L2)/3", worstEnd < 1e-6, String(worstEnd));
  check("targetLength is the same number all through a walk", worstKept < 1e-6, String(worstKept));
  check("no target before two steps", Core.targetLength(run(scene(opening.vertices, { x: 9, y: 9 }), 1)) === null);
}

{
  // page: a = (b+c)/2, b = (c+a)/2, c = (a+b)/2 forces a = b = c.
  let solutions = 0, wrong = 0;
  for (let a = 0; a <= 60; a++) {
    for (let b = 0; b <= 60; b++) {
      for (let c = 0; c <= 60; c++) {
        if (2 * a === b + c && 2 * b === c + a && 2 * c === a + b) {
          solutions++;
          if (a !== b || b !== c) wrong++;
        }
      }
    }
  }
  const det = 2 * (2 * 2 - 1) + 1 * (-1 * 2 - 1) - 1 * (1 + 2);
  check("page: the three equations hold only when a = b = c", solutions === 61 && wrong === 0 && det === 0);
}

{
  // The opening triangle, Rn:Rd = 1:1: every pixel that starts a walk.
  let clicks = 0, notTriangle = 0, badSide = 0, offLine = 0, tooLong = 0;
  const longest = Core.longestSide(opening.vertices);
  for (let x = 3; x < W; x++) {
    for (let y = 1; y < H - 2; y++) {
      const s = scene(opening.vertices, { x, y });
      if (!s) continue;
      clicks++;
      const end = settle(s);
      if (end.shape !== "triangle") { notTriangle++; continue; }
      const p = end.state.iterates.slice(-4);
      const sides = [0, 1, 2].map((i) => jDist(p[i], p[i + 1]));
      const target = Core.targetLength(end.state);
      if (sides.some((l) => Math.abs(l - target) > 0.01 * target)) badSide++;
      if (target > longest) tooLong++;
      for (let i = 0; i < 3; i++) {
        const v = end.state.vertices[p[i + 1].index];
        if (lineDistance(v, p[i], p[i + 1]) > 0.01) offLine++;
      }
    }
  }
  check("opening triangle 1:1: every click closes into a triangle", notTriangle === 0 && clicks > 135000,
    `${notTriangle} of ${clicks}`);
  check("...with three equal sides of the predicted length", badSide === 0, String(badSide));
  check("...and each side line through its corner", offLine === 0, String(offLine));
  check("...never longer than the longest that fits", tooLong === 0, String(tooLong));
}

{
  // longestSide against a sweep over every direction of the three side lines.
  let worst = 0;
  for (let t = 0; t < 120; t++) {
    const v = [point(), point(), point()];
    let best = 0;
    for (let k = 0; k < 3600; k++) {
      const th = (k * Math.PI) / 3600;
      for (const turn of [1, 2]) {
        const lines = [0, 1, 2].map((i) => {
          const a = th + ((i * turn) % 3) * Math.PI / 3;
          return [v[i], { x: v[i].x + Math.cos(a), y: v[i].y + Math.sin(a) }];
        });
        const meet = (p, q) => {
          const rx = p[1].x - p[0].x, ry = p[1].y - p[0].y, sx = q[1].x - q[0].x, sy = q[1].y - q[0].y;
          const u = ((q[0].x - p[0].x) * sy - (q[0].y - p[0].y) * sx) / (rx * sy - ry * sx);
          return { x: p[0].x + rx * u, y: p[0].y + ry * u };
        };
        best = Math.max(best, jDist(meet(lines[0], lines[1]), meet(lines[1], lines[2])));
      }
    }
    const want = Core.longestSide(v);
    worst = Math.max(worst, Math.abs(best - want) / want);
  }
  check("longest equilateral triangle through three points: formula against a sweep", worst < 1e-5, String(worst));
}

{
  // page: works for triangles not isosceles; obtuse may give a self-crossing
  // equilateral hexagon.
  const count = {};
  let crossingFree = 0, uneven = 0, triangleTooLong = 0, offLine = 0, scalene = 0;
  for (let t = 0; t < 4000; t++) {
    const s = randomScene();
    const sides = [0, 1, 2].map((i) => jDist(s.vertices[i], s.vertices[(i + 1) % 3]));
    const widest = Math.max(...Core.angles(s.vertices));
    const kind = widest < 90 ? "acute" : "obtuse";
    const end = settle(s, 1500);
    const key = `${kind} ${end.shape}`;
    count[key] = (count[key] || 0) + 1;
    if (!end.shape) continue;
    const p = end.state.iterates.slice(-7);
    const target = Core.targetLength(end.state);
    if (p.slice(1).some((q, i) => Math.abs(jDist(p[i], q) - target) > 0.01 * target)) uneven++;
    if (end.shape === "hexagon" && properCrossings(p.slice(1)) === 0) crossingFree++;
    if (end.shape === "triangle") {
      if (target > Core.longestSide(s.vertices) * 1.001) triangleTooLong++;
      if (Math.min(...sides.map((a, i) => Math.abs(a - sides[(i + 1) % 3]))) > 5) scalene++;
      for (let i = 3; i < 6; i++) {
        if (lineDistance(s.vertices[p[i + 1].index], p[i], p[i + 1]) > 0.01 * target) offLine++;
      }
    }
  }
  check("page: it works for many triangles that are not isosceles", scalene > 500 && offLine === 0,
    `${scalene} ${offLine}`);
  check("page: obtuse triangles can end in a hexagon", count["obtuse hexagon"] > 100, JSON.stringify(count));
  check("...every hexagon found has six equal sides", uneven === 0, String(uneven));
  check("...and crosses itself", crossingFree === 0, String(crossingFree));
  check("no closed triangle is longer than the longest that fits", triangleTooLong === 0, String(triangleTooLong));
  check("the page's obtuse-only warning is incomplete: acute triangles reach hexagons too",
    count["acute hexagon"] > 0, JSON.stringify(count));
  check("obtuse triangles can also close into a triangle", count["obtuse triangle"] > 100);
}

{
  // The examples quoted in the maths section and used by the play scenario.
  const thin = [{ x: 210, y: 142 }, { x: 65, y: 36 }, { x: 196, y: 160 }];
  const a = settle(scene(thin, { x: 426, y: 27 }), 3000);
  let sharp = 0, met = 0;
  for (let t = 0; t < 12000; t++) {
    const s = randomScene();
    if (Math.max(...Core.angles(s.vertices)) >= 90) continue;
    if (settle(s, 300).shape !== "hexagon") continue;
    met++;
    if (Math.min(...Core.angles(s.vertices)) < 30) sharp++;
  }
  check("acute triangles that reach a hexagon are long and thin", met > 10 && sharp === met, `${sharp}/${met}`);

  check("example: an acute thin triangle ends in a hexagon",
    Math.max(...Core.angles(thin)) < 90 && a.shape === "hexagon", `${a.shape}`);
  const blunt = [{ x: 80, y: 200 }, { x: 380, y: 200 }, { x: 230, y: 170 }];
  const b = settle(scene(blunt, { x: 230, y: 60 }), 3000);
  check("example: a very blunt triangle ends in a hexagon",
    Math.max(...Core.angles(blunt)) > 120 && b.shape === "hexagon", `${b.shape}`);

  // Neither: a tiny equilateral triangle and a far start asks for sides too long.
  const tiny = [{ x: 224, y: 140 }, { x: 242, y: 150 }, { x: 224, y: 161 }];
  const s = scene(tiny, { x: 450, y: 290 });
  const late = settle(s, 20000);
  check("neither triangle nor hexagon: a small, nearly equilateral triangle and a far start",
    Math.max(...Core.angles(tiny)) < 70 && late.shape === null &&
    Core.targetLength(run(s, 5)) > 1.5 * Core.longestSide(tiny), `${late.shape}`);
}

{
  let s = scene(opening.vertices, { x: 457, y: 295 }, 1000, 999);
  let longest = 0;
  for (let i = 0; i < 80; i++) { s = Core.step(s); longest = Math.max(longest, JSON.stringify(s).length); }
  check("the saved position stays far below 8000 characters", longest < 4000, String(longest));
  const closed = settle(scene(opening.vertices, { x: 60, y: 60 })).state;
  check("done only once the walk has closed",
    Core.result(opening) === null && Core.result(closed) === "done" &&
    Core.shape(run(scene(opening.vertices, { x: 60, y: 60 }), 5)) === null);
}

done("sangaku-iterations");
