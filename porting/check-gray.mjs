#!/usr/bin/env node
"use strict";

/*
 * Logic test for gray/gray-core.js.
 *
 *   node porting/check-gray.mjs
 *
 * (1) the option range and the position changes; (2) the core against a second,
 * literal transcription of GrayCanvas.GetGrayCodesRecursive, BaseSys(2) and
 * the cell loop in GrayCanvas.update, over every digit count 2..15 and many
 * grid sizes; (3) the definition of a Gray code (consecutive strings differ
 * in one bit), checked for all 2^N codes at every N; (4) the claims on the
 * cut-the-knot applet page and its linked article, checked exhaustively where
 * the sizes allow: 2^N strings, the 7/8 example, the n=2 concatenation, the
 * shortest string containing every n-bit string, the number of de Bruijn
 * cycles, and the tail of zeros. The article's "00 occurs twice" is true:
 * the two 00 windows in 00011110 overlap at the run of three zeros.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("gray/gray-core.js", "GrayCore");

/* --------------------------------------------------- a second transcription */

/* StringBuffer, as used by GrayCanvas.GetGrayCodesRecursive. */
class StringBuffer {
  constructor(s = "") { this.s = s; }
  append(s) { this.s += s; return this; }
  toString() { return this.s; }
}

/* GrayCanvas.GetGrayCodes(N, cells) + GetGrayCodesRecursive, from the bytecode. */
class AppletGray {
  constructor(n, cells) {
    this.N = n;
    this.cells = cells;
    const codes = [new StringBuffer("0"), new StringBuffer("1")];
    this.codes = this.Recursive(codes, n, cells).map((b) => b.toString());
  }
  Recursive(a, n, max) {
    const M = a.length;
    if (a[0].toString().length >= n) return a;
    const next = new Array(2 * M);
    for (let i = 0; i < M; i++) next[i] = new StringBuffer("0");
    for (let i = 0; i < M; i++) next[i + M] = new StringBuffer("1");
    let done = false;
    let i = 0;
    while (i < M && !done) {
      next[i].append(a[i].toString());
      if (i > max) done = true;       // bytecode: if (i > max) goto done
      i++;
    }
    done = false;
    i = 0;
    while (i < M && !done) {
      next[i + M].append(a[M - 1 - i].toString());
      if (i + M > max) done = true;
      i++;
    }
    return this.Recursive(next, n, max);
  }
  /* BaseSys(2).ConvertNum(i), then GrayCanvas.PrependZeros(s, N). */
  base2(i, n) {
    let v = i, s = "";
    do { s = String(v % 2) + s; v = Math.floor(v / 2); } while (v > 0);
    while (s.length < n) s = "0" + s;
    return s;
  }
  /* One cell of GrayCanvas.update's three-column drawing. The last cell reads
     "etc." when rows*cols <= 2^N (bytecode: if_icmpgt skips when cells > size),
     and is blank otherwise. */
  cell(i, n, cells) {
    const size = 2 ** n;
    if (i < size && i !== cells - 1) return this.codes[i];
    if (cells <= size && i === cells - 1) return "etc.";
    return "";
  }
}

/* ------------------------------------------------------------- 1. the rules */

{
  equal("applet option range and defaults",
    [C.MIN_DIGITS, C.MAX_DIGITS, C.DEFAULT_DIGITS, C.PAGE_DIGITS, C.ROWS],
    [2, 15, 5, 2, 14]);
  const s = C.start();
  equal("the page's starting position", [s.digits, s.highlight, s.explored, C.result(s)],
    [2, false, false, null]);
  equal("out-of-range option values clamp like PVNumeric",
    [C.clampDigits(1), C.clampDigits(0), C.clampDigits(16), C.clampDigits(99), C.clampDigits(7.9)],
    [2, 2, 15, 15, 7]);
  equal("start can take an explicit digit count", C.start({ digits: 9 }).digits, 9);
  equal("the spinner cannot go below 2", C.step(s, -1).digits, 2);
  equal("the spinner cannot go above 15", C.step(C.start({ digits: 15 }), 1).digits, 15);
  check("changing an option explores the demo", C.step(s, 1).explored === true && C.result(C.step(s, 1)) === "done");
  const t = C.toggleHighlight(s);
  check("the bit-change toggle flips and is plain data",
    t.highlight === true && s.highlight === false && C.toggleHighlight(t).highlight === false);
  equal("reset returns to the page's instance", C.reset(), C.start());
}

/* --------------------------- 2. every code, against the bytecode transcription */

{
  let codeMismatch = 0, lenMismatch = 0, binaryMismatch = 0, cellMismatch = 0;
  const cellSizes = [1, 2, 3, 4, 5, 8, 15, 16, 17, 31, 32, 33, 64];
  for (let n = 2; n <= 15; n++) {
    for (const cells of cellSizes) {
      const applet = new AppletGray(n, cells);
      const core = C.grayCodes(n, cells);
      const size = 2 ** n;
      if (core.length !== size || applet.codes.length !== size) lenMismatch++;
      for (let i = 0; i < Math.min(size, cells + 2); i++) {
        if (core[i] !== applet.codes[i]) codeMismatch++;
      }
      if (cells <= 64) {
        const ourRows = C.rows({ digits: n, rows: cells, highlight: false, explored: false });
        for (let i = 0; i < cells; i++) {
          if (ourRows[i].gray !== applet.cell(i, n, cells)) cellMismatch++;
        }
      }
    }
    for (let i = 0; i < 2 ** n; i++) {
      if (C.binary(i, n) !== appletOf(n).base2(i, n)) binaryMismatch++;
    }
  }
  /* One shared object keeps the second transcription out of the hot loops. */
  function appletOf(n) {
    if (!appletOf.cache) appletOf.cache = new Map();
    if (!appletOf.cache.has(n)) appletOf.cache.set(n, new AppletGray(n, 1));
    return appletOf.cache.get(n);
  }
  equal("the reflected recursion matches the applet at every N and grid size", codeMismatch, 0);
  equal("both transcriptions make exactly 2^N codes", lenMismatch, 0);
  equal("base-2 strings match BaseSys(2) and PrependZeros", binaryMismatch, 0);
  equal("the drawn cells match GrayCanvas.update, including its last-cell quirk", cellMismatch, 0);
}

/* ----------------------------------------- 3. the definition of a Gray code */

{
  let badLength = 0, badAlphabet = 0, badStep = 0, badFormula = 0;
  let badLast = 0, badCycle = 0, duplicate = 0;
  for (let n = 2; n <= 15; n++) {
    const codes = C.grayCodes(n, 2 ** n);
    const seen = new Set(codes);
    if (seen.size !== codes.length) duplicate++;
    for (let i = 0; i < codes.length; i++) {
      const s = codes[i];
      if (s.length !== n) badLength++;
      if (!/^[01]+$/.test(s)) badAlphabet++;
      if (s !== (i ^ (i >> 1)).toString(2).padStart(n, "0")) badFormula++;
      if (i > 0 && C.changedBit(codes[i - 1], s) < 0) badStep++;
    }
    const first = codes[0], last = codes[codes.length - 1];
    if (first !== "0".repeat(n)) badLength++;
    if (last !== "1" + "0".repeat(n - 1)) badLast++;
    if (C.changedBit(last, first) !== 0) badCycle++;
    if (C.total(n) !== codes.length) badLength++;
  }
  equal("every code has exactly N bits and the list has 2^N entries", badLength, 0);
  equal("only 0 and 1 are used, and every code is distinct", badAlphabet + duplicate, 0);
  equal("consecutive codes differ in exactly one bit", badStep, 0);
  equal("the reflected list is i XOR (i >> 1)", badFormula, 0);
  equal("the last code is 100...0 and wraps to 000...0 in one bit", badLast + badCycle, 0);
}

/* ------------------------------------------------ 4. the page's own claims */

{
  /* The linked article says 7 = 0111 and 8 = 1000 differ in all four places. */
  equal("7 and 8 in four-bit binary", [C.binary(7, 4), C.binary(8, 4)], ["0111", "1000"]);
  check("0111 and 1000 differ in four positions", C.changedBit("0111", "1000") === -1);

  /* Its n=2 example: the Gray ordering 00,01,11,10 written as one string. */
  const gray2 = C.grayCodes(2, 4).join("");
  equal("the n=2 Gray codes concatenate to 00011110", gray2, "00011110");
  let zeros = 0, ones = 0, zerosWrapped = 0;
  for (let i = 0; i <= gray2.length - 2; i++) {
    if (gray2.slice(i, i + 2) === "00") zeros++;
    if (gray2.slice(i, i + 2) === "11") ones++;
  }
  if ((gray2[gray2.length - 1] + gray2[0]) === "00") zerosWrapped++;
  equal("in 00011110, 11 occurs three times (article is right)", ones, 3);
  equal("in 00011110, the overlapping 00s occur twice, as the article says", zeros, 2);
  equal("wrapping the string round gives a third 00", zerosWrapped, 1);

  /* The concatenated list of all N-bit codes has length N * 2^N. */
  let badLength = 0;
  for (let n = 2; n <= 15; n++) if (C.grayCodes(n, 2 ** n).join("").length !== n * 2 ** n) badLength++;
  equal("the concatenated Gray list has N * 2^N digits", badLength, 0);
}

/* ------------ 5. de Bruijn claims: minimum length and number of arrangements */

/** BFS over (visited n-bit words, last n-1 bits): shortest covering walk. */
function shortestCoveringLength(n) {
  const nodes = 1 << (n - 1);
  const full = (1 << (1 << n)) - 1;       // every one of the 2^n words seen
  const seen = new Uint8Array((full + 1) * nodes);
  const encode = (mask, node) => mask * nodes + node;
  seen[encode(0, 0)] = 1;
  let frontier = [encode(0, 0)];
  for (let steps = 0; frontier.length; steps++) {
    const next = [];
    for (const state of frontier) {
      const mask = Math.floor(state / nodes), node = state % nodes;
      if (mask === full) return n - 1 + steps;
      for (let bit = 0; bit < 2; bit++) {
        const word = node * 2 + bit;
        const m = mask | (1 << word);
        const q = word % nodes;
        const k = encode(m, q);
        if (!seen[k]) {
          seen[k] = 1;
          next.push(k);
        }
      }
    }
    frontier = next;
  }
  return -1;
}

/** Enumerate every binary string of length 2^n with all n-bit windows distinct. */
function deBruijnCycles(n) {
  const N = 2 ** n;
  const total = 2 ** N;
  let linear = 0;
  const samples = [];
  for (let bits = 0; bits < total; bits++) {
    const s = bits.toString(2).padStart(N, "0");
    const around = s + s;
    const seen = new Set();
    for (let i = 0; i < N; i++) seen.add(around.slice(i, i + n));
    if (seen.size === N) {
      linear++;
      if (samples.length < 64) samples.push(s);
    }
  }
  return { linear, cycles: linear / N, samples };
}

{
  for (let n = 1; n <= 4; n++) {
    const got = shortestCoveringLength(n);
    check(`shortest string containing every ${n}-bit word once is 2^n+n-1`,
      got === 2 ** n + n - 1, `got ${got}`);
  }
  for (let n = 2; n <= 4; n++) {
    const d = deBruijnCycles(n);
    check(`the number of de Bruijn cycles for n=${n} is 2^(2^(n-1)-n)`,
      d.cycles === 2 ** (2 ** (n - 1) - n), `got ${d.cycles}`);
    check(`a de Bruijn cycle for n=${n} has 2^n digits`,
      d.samples.every((s) => s.length === 2 ** n));
    /* Rotate to the unique run of n zeros and append the front's n-1 digits:
       the linear string then ends in n-1 zeros, the "tail" the article means. */
    let tailOK = true, linearOK = true;
    for (const s of d.samples) {
      const around = s + s;
      const at = around.indexOf("0".repeat(n));
      const r = around.slice(at, at + 2 ** n);
      const linear = r + r.slice(0, n - 1);
      if (linear.slice(-(n - 1)) !== "0".repeat(n - 1)) tailOK = false;
      const words = new Set();
      for (let i = 0; i + n <= linear.length; i++) words.add(linear.slice(i, i + n));
      if (words.size !== 2 ** n || linear.length !== 2 ** n + n - 1) linearOK = false;
    }
    check(`the tail has n-1 zeros to match the front for n=${n}`, tailOK);
    check(`the linear form has 2^n+n-1 digits and every word once for n=${n}`, linearOK);
  }
  check("the minimum claim agrees with a de Bruijn cycle's length plus n-1",
    shortestCoveringLength(4) === 16 + 4 - 1);
}

done("gray");
