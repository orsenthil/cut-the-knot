#!/usr/bin/env node
"use strict";

/*
 * Logic test for stereo/stereo-core.js.
 *
 *   node porting/check-stereo.mjs
 *
 * The page makes no claim (it only names the topic), so the checks are on the
 * applet's method: (1) the separation formula against a ray-by-ray drawing of
 * the two eyes; (2) every depth map against a second, literal transcription of
 * StereoCanvas.Create* (Java int division, loops in the applet's order), for
 * every pixel size 1 to 7 and several picture sizes; (3) the whole stereogram
 * against a second transcription of Stereogram.Draw, for every shape and pixel
 * size; (4) the property the method exists for: in every row, every pair of
 * dots that the depth map says must match does match, and the flat background
 * repeats with the period the formula gives.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("stereo/stereo-core.js", "StereoCore");

const idiv = (a, b) => Math.trunc(a / b);
const jround = (x) => Math.floor(x + 0.5);

/* ------------------------------------------------ 1. the separation formula */

{
  equal("eye separation is 2.5 inches at 72 dpi", C.E, 180);
  // Two eyes E apart, the page D away, the point (1 - mu z) D behind the page:
  // the lines of sight cut the page s apart.
  let worst = 0;
  const D = 1000;
  for (let i = 0; i <= 100; i++) {
    const z = i / 100;
    const behind = (1 - C.MU * z) * D;
    const apex = D + behind; // distance of the point from the eyes
    // left eye (-E/2, 0) to (0, apex); where does it cross y = D?
    const xLeft = -C.E / 2 + (C.E / 2) * (D / apex);
    const xRight = C.E / 2 - (C.E / 2) * (D / apex);
    worst = Math.max(worst, Math.abs((xRight - xLeft) - C.separationPx(z)));
  }
  check("s(z) is the gap between the two lines of sight", worst < 1e-9, "worst " + worst);
  equal("far plane: half the eye spacing", C.separationPx(0), 90);
  check("near plane: 0.4 E", Math.abs(C.separationPx(1) - 72) < 1e-9);
  let mono = true;
  for (let i = 0; i < 100; i++) mono = mono && C.separationPx(i / 100) > C.separationPx((i + 1) / 100);
  check("nearer means closer pairs", mono);
}

/* ------------------------------------- 2. depth maps against Create* literal */

function jDepth(shape, size, ps) {
  const n = idiv(size, ps);
  const Pic = Array.from({ length: n }, () => new Array(n).fill(0));
  const k = 12.566370614359172 / n / n;
  if (shape === "circle") {
    const r2 = idiv(n * n, 8);
    for (let i = 0; i < n; i++) {
      const dx = idiv(n, 2) !== undefined ? i - idiv(n, 2) : 0;
      for (let j = 0; j < n; j++) {
        const dy = j - idiv(n, 2);
        Pic[i][j] = dx * dx + dy * dy < r2 ? 1 : 0;
      }
    }
  } else if (shape === "square") {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) Pic[i][j] = Math.max(Math.abs(i - idiv(n, 2)), Math.abs(j - idiv(n, 2))) < idiv(n, 4) ? 1 : 0;
  } else if (shape === "rombus") {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) Pic[i][j] = Math.abs(i - idiv(n, 2)) + Math.abs(j - idiv(n, 2)) < idiv(n, 4) ? 1 : 0;
  } else if (shape === "disks") {
    for (let i = 0; i < n; i++) {
      const a = (i - idiv(n, 2)) * (i - idiv(n, 2));
      for (let j = 0; j < n; j++) {
        const b = (j - idiv(n, 2)) * (j - idiv(n, 2));
        Pic[i][j] = (1 + Math.sin((a + b) * k)) / 2;
      }
    }
  } else if (shape === "shear") {
    const m = idiv(n, 2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) Pic[i][j] = Math.sin(((Math.PI * ((i % m) + (j % m))) / n) / 2);
  } else if (shape === "house") {
    const v = idiv(n, 5), u = idiv(n, 4);
    const door = (x, y) => x < 2 * u && x > idiv(3 * u, 2) && y > idiv(5 * v, 2) && y < 4 * v - 2;
    const win = (x, y) => x < idiv(8 * u, 3) && x > idiv(7 * u, 3) && y > idiv(5 * v, 2) && y < 3 * v;
    const body = (x, y) => !(x >= 3 * u || x <= u || y <= 2 * v || y >= 4 * v || door(x, y) || win(x, y));
    // FindOrientation as the applet computes it, in its own term order
    const orient = (p0, p1, p2) => {
      const d = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + (p0.x * p1.y - p1.x * p0.y);
      return d > 0 ? 1 : -1;
    };
    const attic = (x, y) => {
      const A = { x: idiv(u, 2), y: 2 * v }, B = { x: idiv(7 * u, 2), y: 2 * v }, Cc = { x: 2 * u, y: v }, P = { x, y };
      const a = orient(P, A, B), b = orient(P, B, Cc), c = orient(P, Cc, A);
      return a === b && b === c;
    };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) Pic[i][j] = body(i, j) || attic(i, j) ? 1 : 0;
  }
  return Pic;
}

const MATH_SHAPES = ["circle", "square", "rombus", "disks", "shear", "house"];
let depthCases = 0, depthBad = 0;
for (const shape of MATH_SHAPES)
  for (let ps = 1; ps <= 7; ps++)
    for (const side of [120, 200, 300, 301, 413]) {
      const n = idiv(side, ps);
      const mine = C.depthMap(shape, n);
      const lit = jDepth(shape, side, ps);
      depthCases++;
      let same = mine.length === lit.length;
      for (let x = 0; same && x < n; x++)
        for (let y = 0; y < n; y++) if (Math.abs(mine[x][y] - lit[x][y]) > 1e-12) { same = false; break; }
      if (!same) depthBad++;
    }
check("depth maps match the literal transcription (" + depthCases + " maps)", depthBad === 0, depthBad + " differ");

{
  // exact counts for the simple shapes (n = 100 -> q = 25, h = 50)
  const count = (p) => p.reduce((a, c) => a + c.reduce((s, v) => s + v, 0), 0);
  const q = 25;
  equal("square: (2q-1)^2 cells", count(C.depthMap("square", 100)), (2 * q - 1) ** 2);
  equal("rombus: 2q^2-2q+1 cells", count(C.depthMap("rombus", 100)), 2 * q * q - 2 * q + 1);
  const circ = count(C.depthMap("circle", 100));
  check("circle area is about pi n^2/8", Math.abs(circ / (Math.PI * 100 * 100 / 8) - 1) < 0.02, "got " + circ);
  const sh = C.depthMap("shear", 100), di = C.depthMap("disks", 100);
  check("shear and disks depths stay in [0,1]", [sh, di].every((p) => p.every((c) => c.every((v) => v >= 0 && v <= 1))));
  const house = C.depthMap("house", 100);
  equal("door is a hole", house[44][58], 0);
  equal("wall is solid", house[30][65], 1);
  equal("roof tip is solid", house[50][25], 1);
  const t28 = C.depthMap("28", 100), usa = C.depthMap("USA", 100);
  check("letters leave some ink, and not too much", count(t28) > 200 && count(t28) < 3500 && count(usa) > 100 && count(usa) < 1500);
  check("letters are centred left-right", (() => {
    let lo = 100, hi = 0;
    for (let x = 0; x < 100; x++) for (let y = 0; y < 100; y++) if (t28[x][y]) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    return Math.abs(lo - (99 - hi)) <= 2;
  })());
}

/* ----------------------------- 3. the stereogram against a literal Draw() */

function jDraw(Pic, n, ps, rand) {
  const rows = [];
  for (let y = 0; y < n; y++) {
    const pix = new Array(n), same = new Array(n);
    for (let i = 0; i < n; i++) same[i] = i;
    for (let x = 0; x < n; x++) {
      const s = jround(((1 - (1 / 3) * Pic[x][y]) * 180) / (2 - (1 / 3) * Pic[x][y]) / ps);
      let l = x - idiv(s, 2), r = l + s;
      if (0 <= l && r < n) {
        let k = same[l];
        while (k !== l && k !== r) {
          if (k < r) l = k; else { l = r; r = k; }
          k = same[l];
        }
        same[l] = r;
      }
    }
    for (let x = n - 1; x >= 0; x--) {
      if (same[x] === x) pix[x] = rand() > 0.5 ? 1 : 0;
      else pix[x] = pix[same[x]];
    }
    rows.push(pix);
  }
  return rows;
}

let drawCases = 0, drawBad = 0;
for (const shape of C.SHAPES)
  for (let ps = 1; ps <= 7; ps++) {
    const st = { ...C.start({ shape, pixelSize: ps, seed: 7 + ps }) };
    const n = C.gridSize(st);
    const mine = C.picture(st);
    const lit = jDraw(C.depthMap(shape, n), n, ps, C.prng(st.seed));
    drawCases++;
    if (JSON.stringify(mine) !== JSON.stringify(lit)) drawBad++;
  }
check("stereograms match the literal Draw (" + drawCases + " pictures)", drawBad === 0, drawBad + " differ");

/* ------------------------------------------- 4. what the method promises */

{
  // every constraint the depth map asks for is honoured in the output
  let pairs = 0, broken = 0;
  for (const shape of C.SHAPES)
    for (const ps of [1, 2, 3, 5, 7]) {
      const st = C.start({ shape, pixelSize: ps, seed: 3 });
      const n = C.gridSize(st), pic = C.depthMap(shape, n), rows = C.picture(st);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const s = jround(C.separation(pic[x][y], ps));
          const l = x - idiv(s, 2), r = l + s;
          if (l >= 0 && r < n) { pairs++; if (rows[y][l] !== rows[y][r]) broken++; }
        }
    }
  check("every wanted pair of dots matches (" + pairs + " pairs)", pairs > 100000 && broken === 0, broken + " broken");
}
{
  // a flat picture repeats with the period that the formula gives for the far plane
  let ok = true;
  for (let ps = 1; ps <= 7; ps++) {
    const n = C.gridSize(C.start({ pixelSize: ps }));
    const flat = C.fillRow(C.linkRow(n, ps, () => 0), C.prng(5 + ps));
    const s = jround(C.separation(0, ps));
    for (let x = 0; x + s < n; x++) if (flat[x] !== flat[x + s]) ok = false;
    // and if the row is shorter than the period, nothing is linked at all
  }
  check("the flat background repeats every round(E/2/ps) cells", ok);
  const tiny = C.linkRow(10, 1, () => 0);
  check("no constraints fit in a row shorter than the separation", tiny.every((v, i) => v === i));
}
{
  // a near square really changes the spacing: the dots inside repeat closer
  const st = C.start({ shape: "square", pixelSize: 3, seed: 11 });
  const n = C.gridSize(st), rows = C.picture(st), y = idiv(n, 2);
  const sNear = jround(C.separation(1, 3)), sFar = jround(C.separation(0, 3));
  check("near spacing differs from far spacing", sNear < sFar, sNear + " vs " + sFar);
  let match = 0, tot = 0;
  for (let x = idiv(n, 2) - 3; x < idiv(n, 2) + 3; x++) {
    tot++;
    const l = x - idiv(sNear, 2);
    if (rows[y][l] === rows[y][l + sNear]) match++;
  }
  equal("inside the square the near spacing holds", match, tot);
}

/* ------------------------------------------------ 5. the position and moves */

{
  const s = C.start();
  equal("start: circle, size 3, round dots", [s.shape, s.pixelSize, s.pixelShape], ["circle", 3, "circle"]);
  check("a new game has nothing finished", C.result(s) === null);
  const a = C.picture(s), b = C.picture(s);
  check("the same position gives the same picture", JSON.stringify(a) === JSON.stringify(b));
  const t = C.newDots(s);
  check("new dots change the dots but not the shape", JSON.stringify(C.picture(t)) !== JSON.stringify(a) && t.shape === s.shape);
  equal("changing something counts as exploring", C.result(t), "done");
  equal("pixel size is limited to 1..7", [C.setPixelSize(s, 0).pixelSize, C.setPixelSize(s, 9).pixelSize, C.setPixelSize(s, 5).pixelSize], [1, 7, 5]);
  equal("an unknown shape is refused", C.setShape(s, "star"), null);
  equal("grid size is side / pixel size", C.gridSize(C.start({ pixelSize: 7 })), 42);
  const before = JSON.stringify(s);
  C.setShape(s, "house"); C.newDots(s);
  equal("moves do not change the position they are given", JSON.stringify(s), before);
  check("describe names the shape", /Circle/.test(C.describe(s)));
}

done("stereo");
