"use strict";

/*
 * Stereo: single-image stereograms, from Alexander Bogomolny's applet Stereo.
 *
 * A single-image stereogram is one picture of random dots that hides a
 * second picture in depth. Look "through" it, as if at something far behind
 * the page, so that your eyes point almost straight ahead, and the dots
 * seen by the two eyes fuse. A shape then floats out of the dots.
 *
 * The idea the code relies on: a point that lies a distance d behind the
 * page is seen by the left and right eye along two lines that meet the page
 * a distance  s = E * d / (D + d)  apart (E the eye spacing, D the distance
 * from the eyes to the page). So to make the viewer see a point at depth d
 * we only have to put the SAME dot at two places s apart. The applet takes d
 * = (1 - mu z) * D for a depth z between 0 (far) and 1 (near), which gives
 *
 *     s(z) = (1 - mu z) E / (2 - mu z)           (mu = 1/3, E = 2.5 * 72)
 *
 * and nearer parts of the picture get closer pairs. Row by row, every
 * required pair "this dot equals that dot" is recorded in an array `same`
 * (each dot points at a dot to its right that must look like it), the pairs
 * are chased until they meet, and the dots are then filled in from right to
 * left: a dot nobody constrains gets a random colour, every other dot copies
 * the one it points at.
 *
 * This file is the logic and nothing else: no document, no window. It
 * defines one global, StereoCore. The position is plain data
 * { shape, pixelSize, pixelShape, side, seed }; the dots are made from a
 * seeded generator, so the same position always gives the same picture.
 *
 * One deliberate change: the applet drew "28" and "USA" with the browser's
 * Arial and read the pixels back, which differs from machine to machine. Here
 * the letters are strokes drawn by this file, so they are the same everywhere
 * and can be tested.
 */
const StereoCore = (() => {
  const DPI = 72;
  const E = Math.round(2.5 * DPI); // eye separation in screen pixels: 180
  const MU = 1 / 3;
  const SHAPES = ["circle", "square", "rombus", "disks", "shear", "house", "28", "USA"];
  const LABELS = ["Circle", "Square", "Rombus", "Disks", "Shear", "House", "28", "USA"];
  const MIN_PIXEL = 1;
  const MAX_PIXEL = 7;
  const DEFAULT_SIDE = 300;

  /** Java's int division: truncates towards zero. */
  const idiv = (a, b) => Math.trunc(a / b);

  /** The position a new game starts from: a circle, pixels of size 3, round dots. */
  function start(options = {}) {
    return {
      shape: SHAPES.includes(options.shape) ? options.shape : "circle",
      pixelSize: clampSize(options.pixelSize === undefined ? 3 : options.pixelSize),
      pixelShape: options.pixelShape === "square" ? "square" : "circle",
      side: options.side || DEFAULT_SIDE,
      seed: options.seed === undefined ? 1 : options.seed >>> 0,
      explored: false,
    };
  }

  function clampSize(k) {
    k = Math.round(Number(k));
    return Math.max(MIN_PIXEL, Math.min(MAX_PIXEL, Number.isFinite(k) ? k : 3));
  }

  const setShape = (s, shape) => (SHAPES.includes(shape) ? { ...s, shape, explored: true } : null);
  const setPixelSize = (s, k) => ({ ...s, pixelSize: clampSize(k), explored: true });
  const setPixelShape = (s, p) => (p === "square" || p === "circle" ? { ...s, pixelShape: p, explored: true } : null);
  /** The same picture with a fresh scatter of random dots. */
  const newDots = (s) => ({ ...s, seed: (s.seed + 1) >>> 0, explored: true });

  /** How many cells a row of the hidden picture has. */
  const gridSize = (s) => idiv(s.side, s.pixelSize);

  /** The distance, in screen pixels, between the two copies of a dot at depth z. */
  function separationPx(z) {
    return ((1 - MU * z) * E) / (2 - MU * z);
  }
  /** The same, in cells of size ps, as the applet's `separation` before rounding. */
  function separation(z, ps) {
    return separationPx(z) / ps;
  }

  /* ------------------------------------------------------- the depth maps */

  function grid(n, fill) {
    return Array.from({ length: n }, () => new Array(n).fill(fill));
  }

  /** Depth maps Pic[x][y], one per applet shape; 1 is near, 0 is far. */
  function depthMap(shape, n) {
    const pic = grid(n, 0);
    const h = idiv(n, 2);
    switch (shape) {
      case "circle": {
        const r2 = idiv(n * n, 8);
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) pic[x][y] = (x - h) * (x - h) + (y - h) * (y - h) < r2 ? 1 : 0;
        break;
      }
      case "square": {
        const q = idiv(n, 4);
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) pic[x][y] = Math.max(Math.abs(x - h), Math.abs(y - h)) < q ? 1 : 0;
        break;
      }
      case "rombus": {
        const q = idiv(n, 4);
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) pic[x][y] = Math.abs(x - h) + Math.abs(y - h) < q ? 1 : 0;
        break;
      }
      case "disks": {
        const k = (4 * Math.PI) / n / n;
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) {
            const d = (x - h) * (x - h) + (y - h) * (y - h);
            pic[x][y] = (1 + Math.sin(d * k)) / 2;
          }
        break;
      }
      case "shear": {
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) pic[x][y] = Math.sin((Math.PI * ((x % h) + (y % h))) / n / 2);
        break;
      }
      case "house": {
        const u = idiv(n, 4), v = idiv(n, 5);
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) pic[x][y] = inHouse(x, y, u, v) || inAttic(x, y, u, v) ? 1 : 0;
        break;
      }
      case "28": return strokePicture(["2", "8"], n, 0.6);
      case "USA": return strokePicture(["U", "S", "A"], n, 0.3);
      default: throw new Error("unknown shape " + shape);
    }
    return pic;
  }

  function inDoor(x, y, u, v) {
    return x < 2 * u && x > idiv(3 * u, 2) && y > idiv(5 * v, 2) && y < 4 * v - 2;
  }
  function inWindow(x, y, u, v) {
    return x < idiv(8 * u, 3) && x > idiv(7 * u, 3) && y > idiv(5 * v, 2) && y < 3 * v;
  }
  function inHouse(x, y, u, v) {
    return x < 3 * u && x > u && y > 2 * v && y < 4 * v && !inDoor(x, y, u, v) && !inWindow(x, y, u, v);
  }
  /** GeoSDoub.FindOrientation: +1 if c is left of a->b, otherwise -1 (collinear counts as -1). */
  function orientation(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0 ? 1 : -1;
  }
  function inAttic(x, y, u, v) {
    const a = { x: idiv(u, 2), y: 2 * v };
    const b = { x: idiv(7 * u, 2), y: 2 * v };
    const c = { x: 2 * u, y: v };
    const p = { x, y };
    const o1 = orientation(p, a, b), o2 = orientation(p, b, c), o3 = orientation(p, c, a);
    return o1 === o2 && o2 === o3;
  }

  /* Letters as strokes in a box 0.6 wide and 1 high, y downwards. */
  const GLYPHS = {
    "2": [[[0, 0.25], [0.1, 0.08], [0.3, 0], [0.5, 0.08], [0.6, 0.25], [0.5, 0.45], [0, 1], [0.6, 1]]],
    "8": [ring(0.3, 0.26, 0.26, 0.24), ring(0.3, 0.74, 0.3, 0.26)],
    "U": [[[0, 0], [0, 0.72], [0.1, 0.92], [0.3, 1], [0.5, 0.92], [0.6, 0.72], [0.6, 0]]],
    "S": [[[0.6, 0.15], [0.5, 0.05], [0.3, 0], [0.1, 0.05], [0, 0.22], [0.1, 0.4], [0.3, 0.5], [0.5, 0.6], [0.6, 0.78], [0.5, 0.95], [0.3, 1], [0.1, 0.95], [0, 0.85]]],
    "A": [[[0, 1], [0.3, 0], [0.6, 1]], [[0.12, 0.65], [0.48, 0.65]]],
  };
  function ring(cx, cy, rx, ry) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = (2 * Math.PI * i) / 24;
      pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]);
    }
    return pts;
  }
  function segDist(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
  }
  /** The letters, centred in the n by n picture, `frac * n` high, as 1 where there is ink. */
  function strokePicture(letters, n, frac) {
    const pic = grid(n, 0);
    const H = frac * n; // letter height in cells
    const W = 0.6 * H; // letter width
    const gap = 0.25 * H;
    const total = letters.length * W + (letters.length - 1) * gap;
    const left = (n - total) / 2, top = (n - H) / 2;
    const half = 0.07 * H; // half the stroke width
    for (let i = 0; i < letters.length; i++) {
      const ox = left + i * (W + gap);
      const strokes = GLYPHS[letters[i]];
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
          // the centre of the cell, in the letter's own units (height 1)
          const gx = (x + 0.5 - ox) / H, gy = (y + 0.5 - top) / H;
          if (gx < -0.2 || gx > 0.8 || gy < -0.2 || gy > 1.2) continue;
          for (const s of strokes) {
            let hit = false;
            for (let k = 0; k + 1 < s.length && !hit; k++) hit = segDist(gx, gy, s[k], s[k + 1]) * H <= half;
            if (hit) { pic[x][y] = 1; break; }
          }
        }
    }
    return pic;
  }

  /* ------------------------------------------------------- the stereogram */

  /** A small seeded generator (mulberry32): numbers in [0, 1). */
  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Java's Math.round for the values here: floor(x + 0.5). */
  const jround = (x) => Math.floor(x + 0.5);

  /**
   * One row of the hidden picture to the array `same`: same[i] is the dot to
   * the right of i that must look like it (i itself if none). `depth(x)` is
   * the depth z at column x.
   */
  function linkRow(n, ps, depth) {
    const same = new Array(n);
    for (let i = 0; i < n; i++) same[i] = i;
    for (let x = 0; x < n; x++) {
      const s = jround(separation(depth(x), ps));
      let left = x - idiv(s, 2);
      let right = left + s;
      if (left >= 0 && right < n) {
        let k = same[left];
        while (k !== left && k !== right) {
          if (k < right) left = k;
          else { left = right; right = k; }
          k = same[left];
        }
        same[left] = right;
      }
    }
    return same;
  }

  /** Fills a row from right to left: free dots are random, linked dots copy. */
  function fillRow(same, rand) {
    const n = same.length;
    const pix = new Array(n);
    for (let x = n - 1; x >= 0; x--) pix[x] = same[x] === x ? (rand() > 0.5 ? 1 : 0) : pix[same[x]];
    return pix;
  }

  /** The whole picture: rows[y][x] is 1 where a dot is drawn. */
  function picture(state) {
    const n = gridSize(state);
    const ps = state.pixelSize;
    const pic = depthMap(state.shape, n);
    const rand = prng(state.seed);
    const rows = [];
    for (let y = 0; y < n; y++) {
      const same = linkRow(n, ps, (x) => pic[x][y]);
      rows.push(fillRow(same, rand));
    }
    return rows;
  }

  /** "done" once the player has changed something; a picture cannot be won or lost. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  function describe(state) {
    const label = LABELS[SHAPES.indexOf(state.shape)];
    const sep = Math.round(separationPx(0));
    return `Hidden shape: ${label}. Pixels of size ${state.pixelSize}, drawn as ${state.pixelShape === "square" ? "squares" : "circles"}. ` +
      `The far background repeats about every ${sep} pixels; the shape's dots, about every ${Math.round(separationPx(1))}.`;
  }

  return {
    DPI, E, MU, SHAPES, LABELS, MIN_PIXEL, MAX_PIXEL, DEFAULT_SIDE,
    start, setShape, setPixelSize, setPixelShape, newDots, gridSize,
    separationPx, separation, depthMap, linkRow, fillRow, prng, picture, result, describe,
  };
})();
