#!/usr/bin/env node
"use strict";

/*
 * Logic test for patterns/patterns-core.js.
 *
 *   node porting/check-patterns.mjs
 *
 * Sections, as porting/README.md asks:
 *   1. the core against a second, literal transcription of the applet's
 *      bytecode (PatternsCanvas.FillRow, FillTriangle, Reset, Undo), over the
 *      whole parameter space: modulo 2..10, rows 5..50, both shapes, all three
 *      first rows, and every top dot clicked and taken back;
 *   2. independent mathematics: the triangle is Pascal's C(i,j) mod N
 *      (computed exactly with BigInt), and for a single dot the binary rows
 *      follow Lucas' theorem (2^popcount(n) odd entries);
 *   3. every claim on the cut-the-knot page DotPatterns.shtml, checked
 *      exhaustively: p = q1 + q2 (mod N) for every drawn dot with off-screen
 *      parents read as 0, every top dot clickable and cycling 0..N-1, the
 *      three first rows, "Multiples" as a two-colour picture, the triangle's
 *      single clickable apex, and 50 rows as the maximum;
 *   4. the rules' edge cases: clamping, no-op clicks and undos, which options
 *      regenerate the pattern, "Skip zeros" only on the rectangle, row
 *      numbers only below 21 rows.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("patterns/patterns-core.js", "PatternsCore");

/* ------------------------------------------------------------------ *
 * A second transcription of the applet, straight from the javap.
 * ------------------------------------------------------------------ */

function appletFillRow(chips, i, modulo) {
  const n = chips.length;
  if (i % 2 === 1) {                               // if_icmpne 64
    for (let j = 0; j < n - 1; j++) {               // 9..58
      chips[i][j] = (chips[i - 1][j] + chips[i - 1][j + 1]) % modulo;
    }
  } else {
    chips[i][0] = chips[i - 1][0];                  // 64..81
    for (let j = 1; j < n - 1; j++) {               // 84..133
      chips[i][j] = (chips[i - 1][j - 1] + chips[i - 1][j]) % modulo;
    }
    chips[i][n - 1] = chips[i - 1][n - 2];          // 136..163
  }
}

function appletFillTriangle(chips, i, modulo) {
  chips[i][0] = chips[i - 1][0];
  for (let j = 1; j < i; j++) chips[i][j] = (chips[i - 1][j - 1] + chips[i - 1][j]) % modulo;
  chips[i][i] = chips[i - 1][i - 1];
}

function appletReset(cfg, random) {
  const n = cfg.rows, m = cfg.modulo;
  const chips = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  if (cfg.shape === "triangle") {
    for (let j = 1; j < n; j++) chips[0][j] = 0;
    chips[0][0] = 1;
    for (let i = 1; i < n; i++) appletFillTriangle(chips, i, m);
  } else {
    if (cfg.first === "random") for (let j = 0; j < n; j++) chips[0][j] = Math.trunc(random() * m);
    else if (cfg.first === "single") { for (let j = 0; j < n; j++) chips[0][j] = 0; chips[0][Math.trunc(n / 2)] = 1; }
    else for (let j = 0; j < n; j++) chips[0][j] = 1;
    for (let i = 1; i < n; i++) appletFillRow(chips, i, m);
  }
  return chips;
}

function appletRefill(chips, shape, modulo) {
  for (let i = 1; i < chips.length; i++) {
    if (shape === "triangle") appletFillTriangle(chips, i, modulo);
    else appletFillRow(chips, i, modulo);
  }
}

/* ------------------------------------------------------------------ *
 * Small helpers.
 * ------------------------------------------------------------------ */

const SHAPES = ["rectangle", "triangle"];
const FIRSTS = ["single", "random", "all"];
const MODULI = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const ROWS = [];
for (let n = 5; n <= 50; n++) ROWS.push(n);

function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const label = (cfg) => `mod ${cfg.modulo}, ${cfg.rows} rows, ${cfg.shape}, first ${cfg.first}`;
const trim = (chips) => chips.map((r) => r.slice());

/** Exact binomial coefficient, for an independent Pascal triangle. */
function choose(n, k) {
  let c = 1n;
  for (let i = 1n; i <= BigInt(k); i++) c = (c * (BigInt(n) - BigInt(k) + i)) / i;
  return c;
}

const popcount = (x) => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };

/* ================================================================== *
 * 1. The whole parameter space against the applet's transcription.
 * ================================================================== */

let configs = 0;
for (const modulo of MODULI) {
  for (const rows of ROWS) {
    for (const shape of SHAPES) {
      for (const first of FIRSTS) {
        const cfg = { modulo, rows, shape, first };
        const seed = seedOf(label(cfg));
        const want = appletReset(cfg, rng(seed));
        const got = C.create(cfg, rng(seed)).chips;
        equal(`applet Reset: ${label(cfg)}`, trim(got), trim(want));
        configs++;
      }
    }
  }
}
check("the whole parameter space was walked", configs === MODULI.length * ROWS.length * SHAPES.length * FIRSTS.length, String(configs));

/* Every top dot, clicked once per residue, then every click taken back. */
let clickConfigs = 0;
for (const modulo of MODULI) {
  for (const shape of SHAPES) {
    for (const first of FIRSTS) {
      for (const rows of [5, 11, 26, 50]) {
        const cfg = { modulo, rows, shape, first };
        const seed = seedOf("clicks " + label(cfg));
        let core = C.create(cfg, rng(seed));
        const chips = appletReset(cfg, rng(seed));
        const limit = shape === "triangle" ? 1 : rows;
        for (let col = 0; col < limit; col++) {
          core = C.click(core, col);
          chips[0][col] = (chips[0][col] + 1) % modulo;
          appletRefill(chips, shape, modulo);
          equal(`applet click ${col}: ${label(cfg)}`, trim(core.chips), trim(chips));
        }
        for (let col = limit - 1; col >= 0; col--) {
          core = C.undo(core);
          chips[0][col] = (chips[0][col] - 1 + modulo) % modulo;
          appletRefill(chips, shape, modulo);
          equal(`applet Undo ${col}: ${label(cfg)}`, trim(core.chips), trim(chips));
        }
        check(`Undo past the bottom is ignored: ${label(cfg)}`,
          JSON.stringify(C.undo(core).chips) === JSON.stringify(core.chips));
        clickConfigs++;
      }
    }
  }
}
check("every click configuration ran", clickConfigs === MODULI.length * SHAPES.length * FIRSTS.length * 4, String(clickConfigs));

/* ================================================================== *
 * 2. Independent mathematics.
 * ================================================================== */

/* The triangle is Pascal's triangle: row i, place j is C(i,j) mod N. */
for (const modulo of MODULI) {
  const s = C.create({ modulo, rows: 50, shape: "triangle" }, rng(1));
  for (let i = 0; i < 50; i++) {
    const want = [];
    for (let j = 0; j <= i; j++) want.push(Number(choose(i, j) % BigInt(modulo)));
    equal(`triangle row ${i} is C(${i},j) mod ${modulo}`, s.chips[i].slice(0, i + 1), want);
  }
}

/* Lucas' theorem, mod 2: row n has 2^popcount(n) odd entries. */
{
  const s = C.create({ modulo: 2, rows: 50, shape: "triangle" }, rng(1));
  for (let n = 0; n < 50; n++) {
    const odd = s.chips[n].slice(0, n + 1).filter((v) => v !== 0).length;
    check(`mod 2, row ${n}: exactly 2^popcount(${n}) = ${2 ** popcount(n)} odd dots (Lucas)`, odd === 2 ** popcount(n), String(odd));
  }
}

/* The article's observations, from the page's companion text. */
{
  const s = C.create({ modulo: 2, rows: 50, shape: "triangle" }, rng(1));
  for (let k = 1; k < 6; k++) {
    const n = 2 ** k;
    if (n >= 50) break;
    const row = s.chips[n].slice(0, n + 1);
    check(`row 2^${k}: only two nonzero dots`, row.filter((v) => v).length === 2);
    check(`row 2^${k}: ${n - 1} zero dots between them`, row.slice(1, n).every((v) => v === 0));
    check(`row 2^${k}-1: one contiguous segment of nonzero dots`, s.chips[n - 1].slice(0, n).every((v) => v !== 0));
    const alt = s.chips[n - 2].slice(0, n - 1);
    check(`row 2^${k}-2: alternating nonzero dots`,
      alt.every((v, j) => (v !== 0) === (j % 2 === 0)));
  }
  for (const p of [2, 3, 5, 7]) {
    const t = C.create({ modulo: p, rows: 50, shape: "triangle" }, rng(1));
    for (let n = p; n < 50; n *= p) {
      check(`prime ${p}: row ${n} = ${p}^k has only two nonzero dots`,
        t.chips[n].slice(0, n + 1).filter((v) => v).length === 2);
    }
  }
}

/* Mod 2: complementing the top row leaves every row below it the same. */
{
  const n = 11;
  let base = C.create({ modulo: 2, rows: n, shape: "rectangle", first: "all" }, rng(1));
  for (const f of [[1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1], [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]]) {
    let a = base, b = base;
    for (let j = 0; j < n; j++) {
      while (a.chips[0][j] !== f[j]) a = C.click(a, j);
      while (b.chips[0][j] !== 1 - f[j]) b = C.click(b, j);
    }
    check("the two top rows really are complementary", a.chips[0].slice(0, n).every((v, j) => v + b.chips[0][j] === 1));
    equal("complemented top row: the same pattern from row 1 down",
      a.chips.slice(1).map((r) => r.slice(0, n)), b.chips.slice(1).map((r) => r.slice(0, n)));
  }
}

/* ================================================================== *
 * 3. The page's claims, exhaustively.
 * ================================================================== */

/*
 * The page: "The value p of a node is defined by values (q1 and q2) of the
 * two nodes immediately above it: p = q1 + q2 (mod N)" and "All omitted
 * nodes are assigned the value of 0."
 *
 * In the rectangle, a dot at (row, x) has parents at (row-1, x-1) and
 * (row-1, x+1); a parent outside the drawn window [0, 2n-2] x [0, n-1] is 0.
 * In the triangle, (i,j) has parents (i-1,j-1) and (i-1,j), with -1 and i
 * omitted.
 */
function parentValue(state, row, x, shape) {
  if (row < 0 || x < 0) return 0;
  let col, count;
  if (shape === "triangle") {
    if (x > row) return 0;
    return state.chips[row][x];
  }
  count = row % 2 === 0 ? state.rows : state.rows - 1;
  col = row % 2 === 0 ? x / 2 : (x - 1) / 2;
  if (!Number.isInteger(col) || col < 0 || col >= count) return 0;
  return state.chips[row][col];
}

/** null, or the first drawn dot whose value is not the sum of its parents. */
function firstBadSum(state) {
  const n = state.rows, m = state.modulo;
  for (const cell of C.cells(state)) {
    if (cell.row === 0) continue;
    let q1, q2;
    if (state.shape === "triangle") {
      q1 = parentValue(state, cell.row - 1, cell.col - 1, "triangle");
      q2 = parentValue(state, cell.row - 1, cell.col, "triangle");
    } else {
      q1 = parentValue(state, cell.row - 1, cell.x - 1, "rectangle");
      q2 = parentValue(state, cell.row - 1, cell.x + 1, "rectangle");
    }
    if (cell.value !== (q1 + q2) % m) {
      return `row ${cell.row}, place ${cell.col}: ${cell.value} != (${q1} + ${q2}) mod ${m}`;
    }
  }
  return null;
}

for (const modulo of MODULI) {
  for (const shape of SHAPES) {
    for (const first of FIRSTS) {
      for (const rows of [5, 9, 16, 27, 40, 50]) {
        const cfg = { modulo, rows, shape, first };
        const state = C.create(cfg, rng(seedOf("sum " + label(cfg))));
        const bad = firstBadSum(state);
        check(`page: every dot is the sum of the two above it (${label(cfg)})`, bad === null, bad || "");
      }
    }
  }
}

/* "Every dot in the upper row is clickable. With every click the digit ...
 * cycles through the sequence of residues 0, 1, 2, ..., N-1." */
for (const modulo of MODULI) {
  for (const shape of SHAPES) {
    for (const rows of [5, 11, 50]) {
      const cfg = { modulo, rows, shape, first: "single" };
      const start = C.create(cfg, rng(seedOf(label(cfg))));
      const count = C.topCount(start);
      check(`${label(cfg)}: ${count} clickable top dots`, count === (shape === "triangle" ? 1 : rows), String(count));
      for (let col = 0; col < count; col++) {
        const v0 = start.chips[0][col];
        let s = start;
        const seen = [];
        for (let k = 1; k <= modulo; k++) {
          s = C.click(s, col);
          seen.push(s.chips[0][col]);
        }
        equal(`top dot ${col} cycles through every residue and back (${label(cfg)})`,
          seen, Array.from({ length: modulo }, (_, k) => (v0 + k + 1) % modulo));
        equal(`top dot ${col}: N clicks leave the whole pattern as it was (${label(cfg)})`,
          trim(s.chips), trim(start.chips));
      }
    }
  }
}

/* The three first rows: "single nonzero digit", "random pattern", "the whole
 * upper row carrying the same digit (1)". */
for (const modulo of MODULI) {
  for (const rows of ROWS) {
    const single = C.create({ modulo, rows, shape: "rectangle", first: "single" }, rng(seedOf("s" + rows)));
    check(`single first row, ${rows} rows mod ${modulo}: exactly one nonzero dot, a 1 at the middle`,
      single.chips[0].slice(0, rows).filter((v) => v !== 0).length === 1 &&
      single.chips[0][Math.floor(rows / 2)] === 1);
    const all = C.create({ modulo, rows, shape: "rectangle", first: "all" }, rng(seedOf("a" + rows)));
    check(`all-same first row, ${rows} rows mod ${modulo}: every dot is 1`, all.chips[0].slice(0, rows).every((v) => v === 1));
    const random = C.create({ modulo, rows, shape: "rectangle", first: "random" }, rng(seedOf("r" + rows + modulo)));
    check(`random first row, ${rows} rows mod ${modulo}: residues 0..${modulo - 1}`,
      random.chips[0].slice(0, rows).every((v) => Number.isInteger(v) && v >= 0 && v < modulo));
  }
}

/* "By checking 'Multiplies' you request to associate all nonzero digits with
 * a single color ... the pattern consists of two colors only with 0 using the
 * foreground color." (The applet spells it "Multiples".) */
{
  let twoColours = true, zeroForeground = true, nonzeroBackground = true;
  for (const modulo of MODULI) {
    for (const v of Array.from({ length: modulo }, (_, k) => k)) {
      const d = C.display({ digits: false, multiples: true }, v);
      if (v === 0 && (d.fill !== "zero" || d.colour !== 0)) zeroForeground = false;
      if (v !== 0 && (d.fill !== "none" || d.colour !== null)) nonzeroBackground = false;
      if (d.fill !== "zero" && d.fill !== "none") twoColours = false;
    }
  }
  check("Multiples: 0 is drawn in the foreground colour", zeroForeground);
  check("Multiples: every nonzero dot is left the background", nonzeroBackground);
  check("Multiples: only two kinds of dot", twoColours);

  let digitsMatch = true, colourByValue = true;
  for (const modulo of MODULI) {
    for (const multiples of [false, true]) {
      for (let v = 0; v < modulo; v++) {
        const d = C.display({ digits: true, multiples }, v);
        if (d.text !== (multiples ? (v ? "1" : "0") : String(v))) digitsMatch = false;
        if (d.colour !== v) colourByValue = false;
      }
    }
  }
  check("Digits: the digit shown is the residue (or 1/0 under Multiples)", digitsMatch);
  check("Digits: a digit keeps its residue's colour, as the applet draws it", colourByValue);

  let dotsMatch = true;
  for (const modulo of MODULI) {
    for (let v = 0; v < modulo; v++) {
      const d = C.display({ digits: false, multiples: false }, v);
      if (v === 0 ? d.fill !== "none" : (d.fill !== "colour" || d.colour !== v)) dotsMatch = false;
    }
  }
  check("Dots: zero is left empty, every other residue is filled with its colour", dotsMatch);
}

/* "You can also chose to see a pure triangle with a single node in the upper
 * row. The apex of the triangle is still clickable." */
for (const modulo of MODULI) {
  for (const rows of ROWS) {
    const tri = C.create({ modulo, rows, shape: "triangle", first: "random" }, rng(seedOf("t" + rows)));
    check(`triangle, ${rows} rows mod ${modulo}: row 0 has just the apex, a 1`, tri.chips[0].slice(0, rows).join(",") === "1" + ",0".repeat(rows - 1));
    check(`triangle, ${rows} rows: First row is ignored`, C.configure(tri, { first: "all" }).chips[0][0] === 1);
    let widths = true;
    for (let i = 0; i < rows; i++) if (C.cells(tri).filter((c) => c.row === i).length !== i + 1) widths = false;
    check(`triangle, ${rows} rows: row i has i+1 dots`, widths);
    const clicked = C.click(tri, 0);
    check(`triangle, ${rows} rows: the apex is clickable`, clicked.chips[0][0] === 2 % modulo && clicked.stack.length === 1);
    check(`triangle, ${rows} rows: no other dot is clickable`, C.click(tri, 1) === tri);
  }
}

/* "when the number of rows is close to the maximum of 50": 50 is the maximum. */
{
  check("50 rows are accepted", C.create({ rows: 50 }).rows === 50);
  check("51 rows are cut to 50", C.create({ rows: 51 }).rows === 50);
  check("4 rows are raised to 5", C.create({ rows: 4 }).rows === 5);
  check("the default is 11 rows", C.create({}).rows === 11);
  check("modulo 1 is raised to 2", C.create({ modulo: 1 }).modulo === 2);
  check("modulo 11 is cut to 10", C.create({ modulo: 11 }).modulo === 10);
  check("the default modulo is 2", C.create({}).modulo === 2);
}

/* ================================================================== *
 * 4. Edge cases and the applet's smaller behaviours.
 * ================================================================== */

equal("clamping the modulo", [C.clampModulo(0), C.clampModulo(1), C.clampModulo(2), C.clampModulo(10), C.clampModulo(11), C.clampModulo(NaN), C.clampModulo("7")],
  [2, 2, 2, 10, 10, 2, 7]);
equal("clamping the rows", [C.clampRows(0), C.clampRows(4), C.clampRows(5), C.clampRows(50), C.clampRows(51), C.clampRows(NaN), C.clampRows("17")],
  [5, 5, 5, 50, 50, 11, 17]);

/* Which changes regenerate the pattern (and clear Undo) and which repaint. */
{
  let s = C.create({ rows: 11, modulo: 3, shape: "rectangle", first: "single" }, rng(1));
  s = C.click(s, 4);
  const before = JSON.stringify(s.chips);
  check("a click adds to Undo", s.stack.length === 1);
  const repaint = C.configure(s, { digits: true });
  check("Digits does not regenerate the pattern", JSON.stringify(repaint.chips) === before && repaint.stack.length === 1);
  const mult = C.configure(s, { multiples: true });
  check("Multiples does not regenerate", JSON.stringify(mult.chips) === before && mult.stack.length === 1);
  const skip = C.configure(s, { skipZeros: true });
  check("Skip zeros does not regenerate", JSON.stringify(skip.chips) === before && skip.stack.length === 1);
  for (const patch of [{ modulo: 4 }, { rows: 17 }, { shape: "triangle" }, { first: "all" }]) {
    const t = C.configure(s, patch);
    check(`${Object.keys(patch)[0]} change clears Undo`, t.stack.length === 0);
  }
  check("an unknown shape is ignored", C.configure(s, { shape: "hexagon" }).shape === "rectangle");
  check("an unknown first row is ignored", C.configure(s, { first: "none" }).first === "single");
  check("clicking past the last top dot does nothing", C.click(s, 11) === s);
  check("clicking a negative dot does nothing", C.click(s, -1) === s);
  check("a non-integer dot does nothing", C.click(s, 1.5) === s);
  check("undo with nothing to undo does nothing", C.undo(C.create({})).stack.length === 0);
}

/* "Skip zeros" hides dots on the rectangle only, and only dot mode: the
 * applet's DrawPattern checks it, DrawTriangle never does. */
for (const rows of [5, 11, 50]) {
  for (const digits of [false, true]) {
    const cfg = { rows, digits, skipZeros: true, first: "single", modulo: 4 };
    const rect = C.create(Object.assign({ shape: "rectangle" }, cfg), rng(3));
    const tri = C.create(Object.assign({ shape: "triangle" }, cfg), rng(3));
    for (const cell of C.cells(rect)) {
      const want = !digits && cell.value === 0;
      if (C.hidden(rect, cell.value) !== want) {
        check(`Skip zeros hides a zero dot (${rows} rows, digits ${digits})`, false, `row ${cell.row} place ${cell.col}`);
        break;
      }
    }
    check(`Skip zeros hides zero dots on the rectangle (${rows} rows, digits ${digits})`,
      C.cells(rect).every((c) => C.hidden(rect, c.value) === (!digits && c.value === 0)));
    check(`Skip zeros never hides a dot on the triangle (${rows} rows, digits ${digits})`,
      C.cells(tri).every((c) => C.hidden(tri, c.value) === false));
  }
}

/* Row numbers: the applet draws them only while m_Num < 21. */
{
  const yes = [], no = [];
  for (const rows of ROWS) (C.rowNumbers(C.create({ rows })) ? yes : no).push(rows);
  equal("row numbers up to 20 rows", yes, ROWS.filter((r) => r < 21));
  equal("no row numbers from 21 rows", no, ROWS.filter((r) => r >= 21));
}

/* The lattice place of every dot: rectangle rows alternate a half step,
 * triangle rows are left-aligned. No two dots share a place. */
for (const shape of SHAPES) {
  for (const rows of [5, 11, 23, 50]) {
    const s = C.create({ rows, shape }, rng(rows));
    const seen = new Set();
    let inside = true;
    const ext = C.extent(s);
    for (const c of C.cells(s)) {
      seen.add(c.x + "," + c.y);
      if (c.x < 0 || c.x >= ext.width || c.y < 0 || c.y >= ext.height) inside = false;
      if (shape === "rectangle" && c.x % 2 !== c.row % 2) inside = false;
    }
    check(`${shape}, ${rows} rows: every dot has its own place`, seen.size === C.cells(s).length);
    check(`${shape}, ${rows} rows: places stay inside ${ext.width} x ${ext.height}`, inside);
  }
}

/* The position saved for the tutor is plain, small data. */
{
  const s = C.click(C.create({ rows: 50, modulo: 7, first: "random" }, rng(9)), 25);
  const p = C.position(s);
  check("the position is plain JSON", JSON.parse(JSON.stringify(p)).rows === 50);
  check("the position keeps the options", p.modulo === 7 && p.shape === "rectangle" && p.first === "random");
  check("the position has the whole top row", p.top.length === 50 && p.top[25] === s.chips[0][25]);
  check("the position counts the clicks that can be undone", p.undo === 1);
  check("the position fits the tutor's 8,000 characters", JSON.stringify(p).length < 8000);
}

done("patterns");
