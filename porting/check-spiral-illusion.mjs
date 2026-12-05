#!/usr/bin/env node
"use strict";

/*
 * Logic test for spiral-illusion/spiral-illusion-core.js.
 *
 *   node porting/check-spiral-illusion.mjs
 *
 * The second transcription below is written from the javap output of
 * SpiralIllusionCanvas.Reset, the Ring constructor, Lacuna and
 * Lacuna$LacunaPathIterator, and java.awt.Scrollbar.setValues. Ring radii and
 * turns are compared with the core for every one of the 810,000 settings; the
 * polygons are compared for every distinct ring shape those settings can draw
 * (five arcs of each, every arc for a sample). The page's statements about
 * what the viewer seems to see cannot be tested; the facts behind them (the
 * rings are concentric circles, the stripes slant opposite ways) are.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("spiral-illusion/spiral-illusion-core.js", "SpiralIllusionCore");
const KEYS = ["pieces", "rings", "width", "bands", "gap"];

/* ------------------------------------------ the applet, transcribed again */

function scrollbar(value, visible, min, max) {
  if (max <= min) max = min + 1;
  visible = Math.max(1, Math.min(visible, max - min));
  return { value: Math.max(min, Math.min(value, max - visible)), min, max: max - visible };
}
const BARS = {
  pieces: scrollbar(15, 5, 1, 30),
  rings: scrollbar(12, 5, 2, 30),
  width: scrollbar(3, 5, 1, 30),
  bands: scrollbar(2, 1, 1, 10),
  gap: scrollbar(2, 1, 0, 6),
};
const CANVAS_W = 640, CANVAS_H = 460 - 72 - 10;

/** Reset(): returns [x, y, Ri, Ro, N, phase] for every slot of Rings. */
function appletReset(N, M, W, S, G) {
  const Rings = new Array(S * M);
  let L3 = Math.round(Math.min(CANVAS_W, CANVAS_H) / 2.5 - 20);
  for (let L4 = 0; L4 < S; L4++) {
    for (let L5 = 0; L5 < M; L5++) {
      Rings[L5 + L4 * M] = [(CANVAS_W / 2) | 0, (CANVAS_H / 2) | 0,
        L3 - L5 * W, L3 - (L5 + 1) * W, N, L5 * 0.92 * (L4 % 2 !== 0 ? -1 : 1)];
    }
    L3 = L3 - (M + G) * W;
  }
  return Rings;
}

/** Ring constructor, one Lacuna: [Ri, Ro, As, Ae, colour]. */
function appletLacuna(ring, i) {
  const [, , Ri, Ro, N, phase] = ring;
  const d = 3.141592653589793 / N;
  const colour = i % 3 === 0 ? "black" : i % 3 === 1 ? "white" : "grey";
  return [Ri, Ro, (phase + i) * d, (phase + i + 1) * d, colour];
}

/**
 * Lacuna$LacunaPathIterator walked as Java2D walks it. Returns the vertices,
 * [] or NaN vertices where nothing shows, or "hang" if isDone() is never true.
 */
function appletPath(x, y, lac) {
  const [Ri, Ro, As, Ae] = lac;
  const N = Math.round(180 * (Ae - As) / 3.141592653589793 * Ro / 400) + 1;
  if (2 * N + 2 < 0) return "hang"; // I counts up from 0, isDone is I == 2N+2
  const out = [];
  for (let I = 0; I !== 2 * N + 2; I++) {
    let t, r;
    if (I < N + 1) { t = As + I * (Ae - As) / N; r = Ro; }
    else { t = Ae - (I - N - 1) * (Ae - As) / N; r = Ri; }
    out.push([Math.fround(x + r * Math.cos(t)), Math.fround(y + r * Math.sin(t))]);
  }
  return out;
}
const visible = (path) => Array.isArray(path) && path.length > 0 &&
  path.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));

function samePolygon(ring, applet, i) {
  const lac = appletLacuna(applet, i);
  const path = appletPath(applet[0], applet[1], lac);
  const mine = C.arcPolygon(ring, i);
  if (C.colourOf(i) !== lac[4]) return false;
  if (!visible(path)) return mine === null;
  return !!mine && mine.length === path.length &&
    mine.every((p, j) => p.x === path[j][0] && p.y === path[j][1]);
}

/* ------------------------------------------------------ 1. canvas, options */

equal("canvas and radius", [C.WIDTH, C.HEIGHT, C.CX, C.CY, C.RADIUS], [640, 378, 320, 189, 131]);
for (const key of KEYS) {
  equal(`scrollbar range of ${key}`, [C.OPTIONS[key].min, C.OPTIONS[key].max], [BARS[key].min, BARS[key].max]);
}
// The canvas constructor sets N=45 M=12 W=4 S=2 G=2.
equal("opening picture", KEYS.map((k) => C.start()[k]), [45 / 3, 12, 4, 2, 2]);
equal("the width scrollbar disagrees with the opening width", [BARS.width.value, C.start().width], [3, 4]);
for (const k of ["pieces", "rings", "bands", "gap"]) equal(`bar value of ${k}`, BARS[k].value, C.start()[k]);

/* ---------------------------------------------------------- 2. the moves */

{
  let s = C.start();
  check("a new picture is not done", C.result(s) === null);
  check("an unchanged value is no move", C.move(s, { type: "option", key: "rings", value: 12 }) === null);
  check("an unknown option is refused", C.move(s, { type: "option", key: "zoom", value: 1 }) === null);
  check("an unknown move is refused", C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  for (const key of KEYS) {
    equal(`${key} clamps`, [C.clampOption(key, -99), C.clampOption(key, 999), C.clampOption(key, "x")],
      [C.OPTIONS[key].min, C.OPTIONS[key].max, C.DEFAULTS[key]]);
  }
  const t = C.move(s, { type: "option", key: "bands", value: 9 });
  check("a change is explored, and the old position is untouched", C.result(t) === "done" && s.bands === 2);
  const u = C.move(C.move(t, { type: "edges" }), { type: "reset" });
  check("reset restores the opening picture", KEYS.every((k) => u[k] === C.DEFAULTS[k]) && !u.edges && C.result(u) === "done");
}

/* ------------------------------------------ 3. every setting, every ring */

const shapes = new Map();
{
  let settings = 0, bad = 0, badStatus = 0, farthest = 0, hangs = 0;
  for (let pieces = 1; pieces <= 25; pieces++) {
    for (let m = 2; m <= 25; m++) {
      for (let width = 1; width <= 25; width++) {
        for (let bands = 1; bands <= 9; bands++) {
          for (let gap = 0; gap <= 5; gap++) {
            settings++;
            const s = { pieces, rings: m, width, bands, gap };
            const mine = C.rings(s);
            const theirs = appletReset(3 * pieces, m, width, bands, gap);
            if (mine.length !== theirs.length) { bad++; continue; }
            for (let j = 0; j < mine.length; j++) {
              const a = mine[j], b = theirs[j];
              if (a.outer !== b[2] || a.inner !== b[3] || a.N !== b[4] || a.turn !== b[5]) bad++;
              // Anything far past the middle draws nothing: remember the rest.
              if (a.inner >= -2 * a.N) {
                const key = pieces * 1e7 + width * 1e5 + (a.k * 2 + a.band % 2) * 1e3 + (a.outer + 500);
                if (!shapes.has(key)) shapes.set(key, [a, b]);
              }
            }
            if (settings % 97 === 0) {
              const sum = C.summary(s);
              if (sum.whole + sum.crossing + sum.flipped + sum.leftOut !== sum.total) badStatus++;
              const text = C.status(s);
              if (/NaN|undefined/.test(text) || (sum.whole === sum.total) !== text.includes("All ")) badStatus++;
              if (theirs.some((r) => appletPath(r[0], r[1], appletLacuna(r, 0)) === "hang")) hangs++;
            }
          }
        }
      }
    }
  }
  equal("all settings were tried", settings, 25 * 24 * 25 * 9 * 6);
  equal("radii, counts and turns equal the applet's for every setting", bad, 0);
  equal("status counts add up and never claim too much", badStatus, 0);
  check("some settings freeze the applet's iterator", hangs > 0);

  let wrong = 0, compared = 0;
  const random = rng(7);
  for (const [ring, applet] of shapes.values()) {
    const N = ring.N;
    const full = random() < 0.002;
    const arcs = full ? Array.from({ length: 2 * N }, (_, i) => i) : [0, 1, 2, N, 2 * N - 1];
    for (const i of arcs) {
      compared++;
      if (!samePolygon(ring, applet, i)) wrong++;
      const p = C.arcPolygon(ring, i);
      if (p) {
        for (const q of p) {
          const d = Math.hypot(q.x - C.CX, q.y - C.CY);
          if (!Number.isFinite(d)) wrong++;
          if (d > farthest) farthest = d;
        }
      }
    }
  }
  check(`polygons equal the applet's (${shapes.size} ring shapes, ${compared} arcs)`, wrong === 0, `${wrong} differ`);
  check("nothing drawn reaches beyond the outer radius, even past the middle", farthest <= C.RADIUS + 1e-3, String(farthest));
}

{
  // Every arc of the opening picture and of the page's own screenshot setting.
  for (const width of [4, 3]) {
    const s = C.start({ width });
    const theirs = appletReset(45, 12, width, 2, 2);
    check(`every arc of the picture with width ${width}`,
      C.rings(s).every((ring, j) => Array.from({ length: 90 }, (_, i) => i).every((i) => samePolygon(ring, theirs[j], i))));
  }
}

/* ------------------------------------------- 4. what is behind the claims */

{
  // "Concentric circles": every vertex of every arc is on one of its ring's two circles.
  let off = 0;
  const s = C.start();
  for (const ring of C.rings(s)) {
    for (let i = 0; i < 2 * ring.N; i++) {
      for (const p of C.arcPolygon(ring, i)) {
        const d = Math.hypot(p.x - C.CX, p.y - C.CY);
        if (Math.min(Math.abs(d - ring.inner), Math.abs(d - ring.outer)) > 1e-4) off++;
      }
    }
  }
  equal("the rings are concentric circles, not spirals", off, 0);
  equal("opening radii of the two bands",
    [0, 1].map((b) => { const r = C.rings(s).filter((x) => x.band === b); return [r[0].outer, r.at(-1).inner]; }),
    [[131, 83], [75, 27]]);

  // The colours close up for every N because 2N is a multiple of 3.
  let seam = 0;
  for (let pieces = 1; pieces <= 25; pieces++) if ((2 * 3 * pieces) % 3 !== 0 || (3 * pieces) % 3 !== 0) seam++;
  equal("black, white, grey closes up round every ring", seam, 0);

  // Each ring is turned 0.92 of an arc, opposite ways in neighbouring bands.
  const list = C.rings(C.start({ bands: 4 }));
  let slant = 0;
  for (let j = 1; j < list.length; j++) {
    if (list[j].band !== list[j - 1].band) continue;
    const d = C.arcAngles(list[j], 0)[0] - C.arcAngles(list[j - 1], 0)[0];
    const want = (list[j].band % 2 ? -1 : 1) * 0.92 * Math.PI / list[j].N;
    if (Math.abs(d - want) > 1e-12) slant++;
  }
  equal("ring-to-ring turn is 0.92 of an arc, alternating by band", slant, 0);

  // The arcs of one colour, followed inwards, lie on r = R - W * theta / (0.92 pi / N).
  const band = C.rings(s).filter((r) => r.band === 0);
  check("a stripe is an Archimedean spiral", band.every((ring) => {
    const theta = C.arcAngles(ring, 0)[0];
    return Math.abs(ring.outer - (131 - 4 * theta / (0.92 * Math.PI / 45))) < 1e-9;
  }));

  // A ring flipped through the middle looks like an ordinary ring: arc i with
  // negative radii covers arc i + N with positive ones, in the same colour.
  let flip = 0;
  for (let pieces = 1; pieces <= 25; pieces++) {
    const N = 3 * pieces;
    const neg = { N, inner: -3, outer: -1, turn: 0.92 };
    for (let i = 0; i < N; i++) {
      const t = C.arcAngles(neg, i)[0], u = C.arcAngles(neg, i + N)[0];
      if (Math.hypot(-Math.cos(t) - Math.cos(u), -Math.sin(t) - Math.sin(u)) > 1e-9) flip++;
      if (C.colourOf(i) !== C.colourOf(i + N)) flip++;
    }
  }
  equal("a flipped ring keeps the colour pattern", flip, 0);
}

/* ------------------------------------------------------ 5. the extremes */

{
  const most = C.start({ pieces: 25, rings: 25, width: 25, bands: 9, gap: 5 });
  const sum = C.summary(most);
  equal("largest setting: counts", [sum.total, sum.arcs, sum.whole, sum.hole], [225, 150, 5, 0]);
  check("largest setting: most rings are left out, and the status says so",
    sum.leftOut > 200 && C.status(most).includes("left out"));
  const least = C.start({ pieces: 1, rings: 2, width: 1, bands: 1, gap: 0 });
  equal("smallest setting", [C.summary(least).total, C.summary(least).arcs, C.summary(least).whole], [2, 6, 2]);
  // N = 45 freezes the applet once an inner radius is below about -250.
  const r = appletReset(45, 25, 25, 1, 0).at(-1);
  equal("an example that never finishes", appletPath(r[0], r[1], appletLacuna(r, 0)), "hang");
  check("the core leaves that ring out", C.ringKind(C.rings(C.start({ rings: 25, width: 25, bands: 1 })).at(-1)) === "left-out");
  const first = C.rings(C.start({ width: 11 }));
  check("some rings are drawn flipped", first.some((x) => ["flipped", "crossing"].includes(C.ringKind(x))));
}

{
  // The numbers quoted on the page.
  const slope = (r) => Math.atan(4 * 45 / (0.92 * Math.PI * r)) * 180 / Math.PI;
  equal("stripe slope at radii 131 and 83", [Math.round(slope(131)), Math.round(slope(83))], [25, 37]);

  // Band 2 turns the other way but is not a mirror image: a mirror would swap black and grey.
  const N = 45;
  let swapped = 0;
  for (let i = 0; i < 2 * N; i++) {
    const j = (2 * N - i - 1) % (2 * N);
    const one = { N, turn: 0.92 }, two = { N, turn: -0.92 };
    const mirror = C.arcAngles(one, i).map((t) => -t).reverse();
    const there = C.arcAngles(two, j);
    const same = mirror.every((t, k) => Math.abs(Math.cos(t) - Math.cos(there[k])) < 1e-9 &&
      Math.abs(Math.sin(t) - Math.sin(there[k])) < 1e-9);
    if (same && C.COLOURS.indexOf(C.colourOf(j)) === 2 - (i % 3)) swapped++;
  }
  equal("the mirror image of a band swaps black and grey", swapped, 2 * N);

  // How often the applet's iterator never finishes: some ring has 2n + 2 < 0.
  let frozen = 0, all = 0;
  for (let pieces = 1; pieces <= 25; pieces++) {
    for (let m = 2; m <= 25; m++) {
      for (let width = 1; width <= 25; width++) {
        for (let bands = 1; bands <= 9; bands++) {
          for (let gap = 0; gap <= 5; gap++) {
            all++;
            const r = appletReset(3 * pieces, m, width, bands, gap).at(-1);
            const n = Math.round(180 / r[4] * r[3] / 400) + 1;
            if (r[3] > -2000 && n > -2) continue;
            if (appletPath(r[0], r[1], appletLacuna(r, 0)) === "hang") frozen++;
          }
        }
      }
    }
  }
  equal("share of settings that freeze the applet, in percent", Math.round(100 * frozen / all), 69);
}

done("spiral-illusion");
