#!/usr/bin/env node
"use strict";

/*
 * Logic test for integer-fractal/integer-fractal-core.js.
 *
 *   node porting/check-integer-fractal.mjs
 *
 * The applet is a picture, not a game, so there is no game tree to walk: the
 * whole state space is the cross product of its ten operations, two shapes,
 * the two colour modes, reversed colours and every pair of coordinates and
 * colours. That is small enough to try cell by cell, which is what this file
 * does:
 *
 *   1. the defaults and the option ranges of the applet's panel;
 *   2. the applet's DrawTriangle loop transcribed a second time, straight
 *      from the bytecode, compared with the core over every operation, every
 *      pair of coordinates up to 63 and a wide set of colour counts;
 *   3. every claim the cut-the-knot page makes, encoded as what is actually
 *      true (the AND/Binary gasket claim is exact along anti-diagonals; the
 *      OR remark is only a resemblance, and the test says what it really is);
 *   4. the edge cases: division by zero in x MOD y, x*y MOD x+y and
 *      x+y MOD x*y, and the grey shade array.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("integer-fractal/integer-fractal-core.js", "IntegerFractalCore");

const COLORS = [...Array.from({ length: 39 }, (_, i) => i + 2), 63, 64, 100, 127, 128, 255, 256];

/* ------------------------------------------------------------ 1. defaults */

{
  const s = C.start({});
  equal("a new picture is the page's display", s, {
    shape: "square",
    rows: 32,
    colors: 31,
    op: 0,
    modulo: true,
    reverse: false,
  });
  check("the operation names match the applet's panel", C.OPS.map((o) => o.label).join("|") ===
    "x OR y|x AND y|x XOR y|x MOD y|x*y OR x+y|x*y AND x+y|x*y XOR x+y|x*y MOD x+y|x+y|x+y MOD x*y");
  equal("row limits come from the # Rows spin", C.LIMITS.rows, [2, 64]);
  equal("colour limits come from the # Colors spin", C.LIMITS.colors, [2, 256]);
  const clamped = C.start({ rows: 1, colors: 9999, op: 99, shape: "hexagon" });
  check("out-of-range options are clamped", clamped.rows === 2 && clamped.colors === 256 &&
    clamped.op === 9 && clamped.shape === "square", JSON.stringify(clamped));
}

/* --------------------- 2. the applet's own method, transcribed again ------ */

/*
 * DrawTriangle (IntegerFractalCanvas), as literally as the bytecode allows:
 * L2 is the row, L3 the column, L4 the value, L5 the divisor of the last
 * operation, NColors the number of colours.
 */
function appletShade(op, L2, L3, NColors, Modulo, ReverseColors) {
  let L4 = 0;
  let L5;
  switch (op) {
    case 0: L4 = L2 | L3; break;
    case 1: L4 = L2 & L3; break;
    case 2: L4 = L2 ^ L3; break;
    case 3:
      if (L2 === 0) L4 = L2;
      else L4 = L3 % L2;
      break;
    case 4: L4 = (L2 * L3) | (L2 + L3); break;
    case 5: L4 = (L2 * L3) & (L2 + L3); break;
    case 6: L4 = (L2 * L3) ^ (L2 + L3); break;
    case 7:
      if (L2 + L3 === 0) L4 = L2 * L3;
      else L4 = (L2 * L3) % (L2 + L3);
      break;
    case 8: L4 = L2 + L3; break;
    case 9:
      L5 = L2 * L3 === 0 ? 1 : L2 * L3;
      L4 = (L2 + L3) % L5;
      break;
  }
  if (Modulo) L4 = L4 % NColors;
  else if (L4 !== 0) L4 = NColors - 1;
  if (ReverseColors) L4 = NColors - L4 - 1;
  return L4;
}

/*
 * The drawing loop itself: for every row L2, every column L3 <= L2, paint the
 * value at (L3, L2) and, in the square, mirror it to (L2, L3).
 */
function appletGrid(options) {
  const n = options.rows;
  const g = Array.from({ length: n }, () => Array(n).fill(null));
  for (let L2 = 0; L2 < n; L2++) {
    for (let L3 = 0; L3 <= L2; L3++) {
      const v = appletShade(options.op, L2, L3, options.colors, options.modulo, options.reverse);
      g[L2][L3] = v;
      if (options.shape === "square" && L2 !== L3) g[L3][L2] = v;
    }
  }
  return g;
}

{
  let mismatch = null;
  let compared = 0;
  outer:
  for (let op = 0; op < C.OPS.length; op++) {
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        for (const colors of COLORS) {
          for (const modulo of [true, false]) {
            for (const reverse of [false, true]) {
              const options = { shape: "square", rows: 64, colors, op, modulo, reverse };
              const mine = C.shade(op, x, y, options);
              const theirs = appletShade(op, y, x, colors, modulo, reverse);
              if (mine !== theirs) {
                mismatch = { op, x, y, colors, modulo, reverse, mine, theirs };
                break outer;
              }
              compared++;
            }
          }
        }
      }
    }
  }
  check("the core's shade is the applet's, cell by cell over the whole range", mismatch === null,
    mismatch ? JSON.stringify(mismatch) : `${compared} comparisons`);
}

{
  let mismatch = null;
  const cases = [];
  for (const rows of [2, 3, 5, 8, 12]) {
    for (let op = 0; op < C.OPS.length; op++) {
      for (const colors of [2, 3, 5, 16, 31, 64, 256]) {
        for (const modulo of [true, false]) {
          for (const reverse of [false, true]) {
            for (const shape of ["square", "triangle"]) {
              const options = { shape, rows, colors, op, modulo, reverse };
              cases.push(options);
              const mine = JSON.stringify(C.grid(options));
              const theirs = JSON.stringify(appletGrid(options));
              if (mine !== theirs && mismatch === null) mismatch = { options, mine: mine.slice(0, 120), theirs: theirs.slice(0, 120) };
            }
          }
        }
      }
    }
  }
  check("the whole drawing loop agrees with the core (every op, both shapes, both modes)", mismatch === null,
    mismatch ? JSON.stringify(mismatch) : `${cases.length} grids`);

  const big = C.grid({ shape: "square", rows: 64, colors: 31, op: 0, modulo: true, reverse: false });
  check("a 64-row square is 64 rows of 64 cells", big.length === 64 && big.every((r) => r.length === 64));
  const tri = C.grid({ shape: "triangle", rows: 64, colors: 31, op: 0, modulo: true, reverse: false });
  check("a 64-row triangle draws exactly the lower half", tri.every((r, y) => r.every((v, x) => (x <= y ? v !== null : v === null))));
}

/* --------------------------- 3. the page's claims, as what is true -------- */

// "The triangular array is just a sheared version of the lower left half of
// the square."
{
  let ok = true;
  for (let op = 0; op < C.OPS.length; op++) {
    for (const colors of [2, 5, 31, 256]) {
      for (const modulo of [true, false]) {
        for (const reverse of [false, true]) {
          const base = { rows: 12, colors, op, modulo, reverse };
          const square = C.grid({ ...base, shape: "square" });
          const triangle = C.grid({ ...base, shape: "triangle" });
          for (let y = 0; y < 12; y++) {
            for (let x = 0; x <= y; x++) if (square[y][x] !== triangle[y][x]) ok = false;
          }
        }
      }
    }
  }
  check("the triangle is the lower left half of the square, shade for shade", ok);
}

// The square's upper half mirrors the operation with its arguments swapped:
// only MOD can tell, and there the mirrored dot shows y MOD x, not x MOD y.
{
  let ok = true;
  let differs = false;
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 16; y++) {
      if (x <= y) continue;
      const opts = { shape: "square", rows: 16, colors: 64, op: 3, modulo: true, reverse: false };
      if (C.cell(x, y, opts) !== C.shade(3, y, x, opts)) ok = false;
      if (C.shade(3, x, y, opts) !== C.shade(3, y, x, opts)) differs = true;
    }
  }
  check("the mirrored half of the square shows the swapped operation", ok && differs);
}

// "The result is taken Modulo the number of colors."
{
  let ok = true;
  for (let op = 0; op < C.OPS.length; op++) {
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        for (const colors of [2, 3, 7, 31, 256]) {
          const opts = { shape: "square", rows: 32, colors, op, modulo: true, reverse: false };
          if (C.shade(op, x, y, opts) !== C.raw(op, x, y) % colors) ok = false;
          const rev = { ...opts, reverse: true };
          if (C.shade(op, x, y, rev) !== colors - 1 - (C.raw(op, x, y) % colors)) ok = false;
        }
      }
    }
  }
  check("modulo mode really is the remainder of the value by the colour count", ok);
}

// "In the Binary mode all non-zero results are made to correspond to a single
// quantity." The shade can only be the first or the last colour.
{
  let ok = true;
  let bothSeen = false;
  for (let op = 0; op < C.OPS.length; op++) {
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        const opts = { shape: "square", rows: 24, colors: 16, op, modulo: false, reverse: false };
        const v = C.shade(op, x, y, opts);
        if (v !== 0 && v !== 15) ok = false;
        if (op === 2) bothSeen = true;
      }
    }
  }
  check("binary mode uses only the first and last colour", ok && bothSeen);
}

// "The finite result becomes an index into an array of gray shades." The
// applet's array: round(i * 255 / (n - 1)), black to white.
{
  let ok = true;
  for (let colors = 2; colors <= 256; colors++) {
    if (C.gray(0, colors) !== 0 || C.gray(colors - 1, colors) !== 255) ok = false;
    for (let i = 1; i < colors; i++) if (!(C.gray(i - 1, colors) < C.gray(i, colors))) ok = false;
  }
  check("the grey shades run from black to white and never repeat (2..256 colours)", ok);
  check("one colour is the applet's rounded NaN: black", C.gray(0, 1) === 0);
}

// "Note how much the low right portion ... resembles the fractal structure of
// the Sierpinski gasket or that of Pascal's triangle in modular arithmetic."
// A resemblance, not an identity: what is exactly true is that with 32 rows
// and 31 colours x OR y is always below 32, so only the value 31 wraps to 0,
// and the OR table repeats itself when the size doubles.
{
  let wrap = true;
  for (let x = 0; x < 32; x++) {
    for (let y = 0; y < 32; y++) {
      const v = x | y;
      if ((v % 31) !== (v === 31 ? 0 : v)) wrap = false;
    }
  }
  check("with 31 colours the OR picture only folds the value 31 to 0", wrap);

  let selfSimilar = true;
  for (let n = 1; n <= 32; n *= 2) {
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        if (((a + n) | b) !== n + (a | b)) selfSimilar = false;
        if ((a | (b + n)) !== n + (a | b)) selfSimilar = false;
        if (((a + n) | (b + n)) !== n + (a | b)) selfSimilar = false;
      }
    }
  }
  check("the OR table is self-similar: the other quarters are the first quarter plus n", selfSimilar);
}

// "Sierpinski gasket comes also through with the Operation x AND y if the
// result ... is split into two classes: zero and non-zero." True, and exactly:
// along the anti-diagonal x + y = n the pairs are (k, n-k), and Lucas's theorem
// says binom(n, k) is odd exactly when k AND (n-k) = 0. So the black dots
// (shade 0 in Binary mode) are Pascal's triangle mod 2.

// Exact binomial parities, computed independently with BigInt arithmetic.
const PASCAL = [[1n]];
for (let n = 1; n <= 126; n++) {
  const prev = PASCAL[n - 1];
  const row = [1n];
  for (let k = 1; k < n; k++) row.push(prev[k - 1] + prev[k]);
  row.push(1n);
  PASCAL.push(row);
}
{
  let ok = true;
  let cells = 0;
  const opts = { shape: "square", rows: 64, colors: 2, op: 1, modulo: false, reverse: false };
  for (let n = 0; n <= 126; n++) {
    for (let k = Math.max(0, n - 63); k <= Math.min(63, n); k++) {
      const black = C.cell(k, n - k, opts) === 0;
      const odd = PASCAL[n][k] % 2n === 1n;
      if (black !== odd) ok = false;
      cells++;
    }
  }
  check("AND in Binary mode reproduces Pascal's triangle mod 2 along anti-diagonals", ok && cells === 64 * 64,
    `${cells} cells`);
}

// The AND/Binary picture is the Sierpinski gasket: at size 2n it is three
// copies of the size-n picture (top left, top right, bottom left).
{
  const black = (x, y) => (x & y) === 0;
  let ok = true;
  for (let n = 1; n <= 32; n *= 2) {
    for (let a = 0; a < n; a++) {
      for (let b = 0; b < n; b++) {
        if (black(a, b) !== black(a, b)) ok = false;
        if (black(n + a, b) !== black(a, b)) ok = false;
        if (black(a, n + b) !== black(a, b)) ok = false;
        if (black(n + a, n + b)) ok = false;
      }
    }
  }
  check("the zero dots of AND form the Sierpinski gasket's three-copy substitution", ok);

  let counts = true;
  for (let y = 0; y < 64; y++) {
    let n = 0;
    for (let x = 0; x < 64; x++) if (black(x, y)) n++;
    const bits = y.toString(2).split("").filter((d) => d === "1").length;
    if (n !== 2 ** (6 - bits)) counts = false;
  }
  check("row y of the 64-row gasket has 2^(6 - bits of y) zero dots", counts);
}

/* ------------------------------------------- 4. the edge cases and the mirrors */

{
  let ok = true;
  for (let x = 0; x < 64; x++) {
    if (C.raw(3, x, 0) !== 0) ok = false; // x MOD 0 is written as 0
    for (const y of [1, 2, 3, 7, 31, 63]) if (C.raw(3, x, y) !== x % y) ok = false;
  }
  check("x MOD y is the remainder, with row 0 all zero", ok);
  check("x*y MOD x+y at the corner does not divide by zero", C.raw(7, 0, 0) === 0);
  check("x+y MOD x*y at the corner divides by one", C.raw(9, 0, 0) === 0);
  let psum = true;
  for (let x = 0; x < 64; x++) {
    if (C.raw(9, x, 0) !== x % 1) psum = false;
    if (C.raw(9, 0, x) !== x % 1) psum = false;
  }
  check("when x*y is zero the last operation divides by one", psum);
}

{
  const opts = { shape: "square", rows: 64, colors: 256, op: 8, modulo: true, reverse: true };
  let inRange = true;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const v = C.shade(8, x, y, opts);
      if (!(v >= 0 && v < 256)) inRange = false;
    }
  }
  check("a shade is always an index into the colour array", inRange);
}

done("integer-fractal");
