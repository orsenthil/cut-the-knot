#!/usr/bin/env node
"use strict";

/*
 * Logic test for average-in-square/average-in-square-core.js.
 *
 *   node porting/check-average-in-square.mjs
 *
 * Section 1 pins the applet's own behaviour: defaults and option ranges,
 * the random fill (0 up to one less than the maximum, never the maximum
 * itself), pressing a square up or down by one with no floor or ceiling,
 * and Reset. Section 2 compares the core with a second, literal
 * transcription of the applet's GetAverage loops and rational formatting
 * over every grid size, mode and cell. Section 3 checks the claims the
 * maths section makes, exhaustively where the grids are small: how many
 * squares each kind of average counts, that an average always lies
 * between the smallest and largest counted squares, that a constant
 * grid averages to itself, and what changing one square does to the
 * averages around it.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("average-in-square/average-in-square-core.js", "AverageInSquareCore");

/* ------------------------------------------- a second transcription */

/** GetAverage, loop for loop: the 3-by-3 block, or centre plus cross. */
function appletSumCount(values, rows, cols, eight, included, y, x) {
  let sum = 0;
  let count = 0;
  if (eight) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (y + dy < 0 || x + dx < 0 || y + dy >= rows || x + dx >= cols) continue;
        if (!included && dy === 0 && dx === 0) continue;
        sum += values[y + dy][x + dx];
        count++;
      }
    }
  } else {
    if (included) {
      sum += values[y][x];
      count++;
    }
    for (let d = -1; d <= 1; d += 2) {
      if (y + d >= 0 && y + d < rows) {
        sum += values[y + d][x];
        count++;
      }
      if (x + d >= 0 && x + d < cols) {
        sum += values[y][x + d];
        count++;
      }
    }
  }
  return { sum: sum, count: count };
}

/** CTKRational.toString, with its recursive gcd and sign flip. */
function appletGcd(a, b) {
  return b === 0 ? a : appletGcd(b, a % b);
}
function appletRational(n, d) {
  if (d < 0) { n = -n; d = -d; }
  let g = appletGcd(n, d);
  if (g < 0) g = -g;
  if (g === 0) return "0";
  if (g === d) return String(n / d);
  return (n / g) + "/" + (d / g);
}

/** A stub random source handing out the given fractions in turn. */
function stubRng(fracs) {
  let i = 0;
  return () => fracs[i++ % fracs.length];
}

/** A deterministic grid of small numbers, negatives included. */
function patterned(rows, cols, fn) {
  const grid = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push(fn(y, x));
    grid.push(row);
  }
  return grid;
}

const MODES = [
  { eight: true, included: true },
  { eight: true, included: false },
  { eight: false, included: true },
  { eight: false, included: false },
];

/* ------------------------------------------------------------ 1. the applet */

{
  const s = C.start({ rng: stubRng([0, 0.05, 0.5, 0.999999]) });
  equal("defaults are 3 rows, 5 columns, max 20, 8 neighbours, self in",
    [s.rows, s.cols, s.max, s.eight, s.included], [3, 5, 20, true, true]);
  // trunc(r * 20): 0, 1, 10, 19, then the cycle repeats.
  equal("the fill is trunc(random * max)", s.values[0], [0, 1, 10, 19, 0]);
  check("a new game is not over", C.result(s) === null);
}

{
  // The maximum itself is never dealt: random is below 1, so trunc
  // stays at most max - 1, for every fraction a thousandth at a time.
  let ok = true;
  for (const max of [10, 20, 100]) {
    for (let k = 0; k < 1000; k++) {
      const v = Math.trunc((k / 1000) * max);
      if (v < 0 || v > max - 1) ok = false;
    }
    const s = C.start({ max: max, rng: stubRng([0.999999999]) });
    if (s.values.some((row) => row.some((v) => v !== max - 1))) ok = false;
  }
  check("dealt numbers run from 0 to max - 1, never max", ok);
}

{
  check("rows clamp to 2..12",
    C.saneOptions({ rows: 1 }).rows === 2 && C.saneOptions({ rows: 99 }).rows === 12 &&
    C.saneOptions({ rows: 2.5 }).rows === C.ROWS_DEFAULT);
  check("columns clamp to 2..12",
    C.saneOptions({ cols: 0 }).cols === 2 && C.saneOptions({ cols: 100 }).cols === 12);
  check("the maximum clamps to 10..100",
    C.saneOptions({ max: 5 }).max === 10 && C.saneOptions({ max: 1000 }).max === 100 &&
    C.saneOptions({ max: 20.5 }).max === C.MAX_DEFAULT);
}

{
  const s = C.makeState(2, 3, [[0, 19, 5], [-3, 7, 2]], {});
  const up = C.nudge(s, 0, 1, 1);
  const down = C.nudge(s, 0, 0, -1);
  check("a press on the right half adds one, past the dealt maximum",
    up !== null && up.values[0][1] === 20);
  check("a press on the left half takes one, below the dealt minimum",
    down !== null && down.values[0][0] === -1 && C.nudge(s, 1, 0, -1).values[1][0] === -4);
  check("pressing a square does not change the position it was pressed in",
    s.values[0][1] === 19 && s.values[0][0] === 0);
  check("only plus or minus one, inside the grid, is a legal press",
    C.nudge(s, 0, 0, 2) === null && C.nudge(s, 0, 0, 0) === null &&
    C.nudge(s, -1, 0, 1) === null && C.nudge(s, 2, 0, 1) === null &&
    C.nudge(s, 0, 3, 1) === null && C.move(s, null) === null &&
    C.move(s, { y: 0, x: 0, delta: 1.5 }) === null);
  const moves = C.legalMoves(s);
  check("every square can go up or down: 2 presses per square",
    moves.length === 2 * s.rows * s.cols &&
    moves.every((m) => C.move(s, m) !== null));
  check("makeState refuses the wrong shape",
    C.makeState(2, 2, [[1, 2]], {}) === null &&
    C.makeState(2, 2, [[1, 2], [3, 4.5]], {}) === null &&
    C.makeState(2, 2, [[1, 2], [3, 4]], {}) !== null);
}

{
  const s = C.makeState(3, 3, [[1, 2, 3], [4, 5, 6], [7, 8, 9]], { eight: true, included: true });
  const other = C.setOptions(s, { eight: false, included: false });
  check("4 neighbours and Self off keep the numbers, change the counting",
    JSON.stringify(other.values) === JSON.stringify(s.values) &&
    other.eight === false && other.included === false);
  const bigger = C.setOptions(s, { rows: 4 }, stubRng([0.5]));
  check("changing the rows deals a fresh 4-row grid from the new size",
    bigger.rows === 4 && bigger.values.length === 4 &&
    bigger.values.every((row) => row.every((v) => v === 10)));
  const reset = C.reset(s, stubRng([0.25]));
  check("Reset deals fresh numbers at the same size and settings",
    reset.rows === 3 && reset.cols === 3 && reset.eight === true &&
    reset.values.every((row) => row.every((v) => v === 5)));
  check("averaged grids are never 'over': a demonstration",
    C.result(s) === null && C.result(other) === null && C.result(bigger) === null);
}

/* ------------------------------------- 2. the same answers as the applet */

{
  let ok = true;
  let detail = "";
  for (let rows = 2; rows <= 12 && ok; rows++) {
    for (let cols = 2; cols <= 12 && ok; cols++) {
      const patterns = [
        patterned(rows, cols, (y, x) => ((y * cols + x) % 9) - 4),
        patterned(rows, cols, (y, x) => (y * 3 + x * 7) % 23),
        patterned(rows, cols, () => -2),
      ];
      for (const mode of MODES) {
        for (const values of patterns) {
          const s = C.makeState(rows, cols, values, mode);
          for (let y = 0; y < rows && ok; y++) {
            for (let x = 0; x < cols; x++) {
              const want = appletSumCount(values, rows, cols, mode.eight, mode.included, y, x);
              const got = C.averageSumCount(s, y, x);
              const text = C.averageText(s, y, x);
              const wantText = appletRational(want.sum, want.count);
              if (got.sum !== want.sum || got.count !== want.count || text !== wantText) {
                ok = false;
                detail = `${rows}x${cols} eight=${mode.eight} inc=${mode.included} at ${y},${x}: ` +
                  `core ${got.sum}/${got.count} "${text}", applet ${want.sum}/${want.count} "${wantText}"`;
                break;
              }
            }
          }
          if (!ok) break;
        }
        if (!ok) break;
      }
    }
  }
  check("core averages match the applet's loops on every size, mode and square", ok, detail);

  // The fraction formatting over the whole reachable range, and beyond.
  ok = true;
  detail = "";
  for (let n = -500; n <= 500 && ok; n++) {
    for (let d = -12; d <= 12; d++) {
      if (C.formatRational(n, d) !== appletRational(n, d)) {
        ok = false;
        detail = `formatRational(${n}, ${d})`;
        break;
      }
    }
  }
  check("fraction text matches the applet's rational for -500..500 over -12..12", ok, detail);
  equal("spot checks: 0, whole numbers and reduced fractions",
    [C.formatRational(0, 7), C.formatRational(6, 3), C.formatRational(29, 3),
     C.formatRational(12, 9), C.formatRational(-6, 3), C.formatRational(0, 0)],
    ["0", "2", "29/3", "4/3", "-2", "0"]);
}

/* ------------------------------------------- 3. the maths claims, in full */

{
  // How many squares a corner, an edge or the middle counts, by mode.
  const TABLE = {
    "true,true": { corner: 4, edge: 6, middle: 9 },
    "true,false": { corner: 3, edge: 5, middle: 8 },
    "false,true": { corner: 3, edge: 4, middle: 5 },
    "false,false": { corner: 2, edge: 3, middle: 4 },
  };
  let ok = true;
  let detail = "";
  for (let rows = 2; rows <= 12 && ok; rows++) {
    for (let cols = 2; cols <= 12 && ok; cols++) {
      const values = patterned(rows, cols, () => 0);
      for (const mode of MODES) {
        const s = C.makeState(rows, cols, values, mode);
        const want = TABLE[mode.eight + "," + mode.included];
        for (let y = 0; y < rows && ok; y++) {
          for (let x = 0; x < cols; x++) {
            const onRowEdge = y === 0 || y === rows - 1;
            const onColEdge = x === 0 || x === cols - 1;
            const kind = onRowEdge && onColEdge ? "corner" : (onRowEdge || onColEdge ? "edge" : "middle");
            const count = C.cellsInAverage(s, y, x).length;
            if (count !== want[kind] || count < 2) {
              ok = false;
              detail = `${rows}x${cols} eight=${mode.eight} inc=${mode.included} ${kind} at ${y},${x}: ${count}, want ${want[kind]}`;
              break;
            }
          }
        }
        if (!ok) break;
      }
    }
  }
  check("corners, edges and middles count 4/6/9, 3/5/8, 3/4/5 or 2/3/4 squares, always at least 2", ok, detail);
}

{
  // "Self included" adds exactly the centre square; the 4 cross squares
  // are always among the 8 surrounding squares.
  let ok = true;
  for (let rows = 2; rows <= 12 && ok; rows++) {
    for (let cols = 2; cols <= 12 && ok; cols++) {
      const values = patterned(rows, cols, () => 0);
      for (const eight of [true, false]) {
        const withSelf = C.makeState(rows, cols, values, { eight: eight, included: true });
        const without = C.makeState(rows, cols, values, { eight: eight, included: false });
        for (let y = 0; y < rows && ok; y++) {
          for (let x = 0; x < cols; x++) {
            const key = (list) => list.map((c) => c.join(",")).sort().join(" ");
            const a = C.cellsInAverage(withSelf, y, x);
            const b = C.cellsInAverage(without, y, x);
            const centre = y + "," + x;
            const added = a.filter((c) => !b.some((d) => d[0] === c[0] && d[1] === c[1]));
            if (added.length !== 1 || added[0].join(",") !== centre ||
                key(a) !== key(b.concat([[y, x]]))) { ok = false; break; }
          }
        }
        if (!ok) break;
      }
      if (!ok) break;
    }
  }
  check("Self included adds exactly the square itself, in both neighbourhoods", ok);

  ok = true;
  for (let rows = 2; rows <= 12 && ok; rows++) {
    for (let cols = 2; cols <= 12 && ok; cols++) {
      const values = patterned(rows, cols, () => 0);
      for (const included of [true, false]) {
        const eightS = C.makeState(rows, cols, values, { eight: true, included: included });
        const fourS = C.makeState(rows, cols, values, { eight: false, included: included });
        for (let y = 0; y < rows && ok; y++) {
          for (let x = 0; x < cols; x++) {
            const big = C.cellsInAverage(eightS, y, x);
            const small = C.cellsInAverage(fourS, y, x);
            if (!small.every((c) => big.some((d) => d[0] === c[0] && d[1] === c[1]))) ok = false;
          }
        }
        if (!ok) break;
      }
    }
  }
  check("the 4 up/down/left/right squares are always among the 8", ok);
}

{
  // Every average lies between the smallest and largest counted square,
  // checked with whole numbers: min * count <= sum <= max * count.
  // Every grid of the given sizes over the given values, every mode.
  function grids(rows, cols, choices) {
    const total = Math.pow(choices.length, rows * cols);
    const out = [];
    for (let t = 0; t < total; t++) {
      let rem = t;
      const flat = [];
      for (let i = 0; i < rows * cols; i++) {
        flat.push(choices[rem % choices.length]);
        rem = Math.floor(rem / choices.length);
      }
      const grid = [];
      for (let y = 0; y < rows; y++) grid.push(flat.slice(y * cols, (y + 1) * cols));
      out.push(grid);
    }
    return out;
  }
  let ok = true;
  let seen = 0;
  for (const [rows, cols, choices] of [[2, 2, [0, 1, 2]], [2, 3, [0, 1, 2]], [3, 3, [0, 1]], [3, 3, [-1, 2]]]) {
    for (const values of grids(rows, cols, choices)) {
      seen++;
      for (const mode of MODES) {
        const s = C.makeState(rows, cols, values, mode);
        for (let y = 0; y < rows && ok; y++) {
          for (let x = 0; x < cols; x++) {
            const cells = C.cellsInAverage(s, y, x);
            const nums = cells.map(([cy, cx]) => values[cy][cx]);
            const { sum, count } = C.averageSumCount(s, y, x);
            if (count !== cells.length ||
                sum < Math.min(...nums) * count || sum > Math.max(...nums) * count) ok = false;
          }
        }
        if (!ok) break;
      }
      if (!ok) break;
    }
    if (!ok) break;
  }
  check(`an average lies between its smallest and largest counted squares (${seen} grids, every mode)`, ok);
}

{
  // A grid where every square is k averages to k everywhere, in every
  // mode, at every size. And a single press moves exactly the averages
  // of the squares that count the pressed square, each by 1/count.
  let ok = true;
  for (let k = -3; k <= 5 && ok; k++) {
    for (let rows = 2; rows <= 12 && ok; rows++) {
      for (let cols = 2; cols <= 12 && ok; cols++) {
        const values = patterned(rows, cols, () => k);
        for (const mode of MODES) {
          const s = C.makeState(rows, cols, values, mode);
          if (!C.averages(s).every((row) => row.every((t) => t === String(k)))) { ok = false; break; }
        }
        if (!ok) break;
      }
    }
  }
  check("a constant grid averages to that constant everywhere, every size and mode", ok);

  ok = true;
  let detail = "";
  const sizes = [[2, 2], [2, 3], [3, 3], [3, 4], [4, 5]];
  for (const [rows, cols] of sizes) {
    const base = patterned(rows, cols, (y, x) => ((y * cols + x) % 5) - 2);
    for (const mode of MODES) {
      const s = C.makeState(rows, cols, base, mode);
      for (let py = 0; py < rows && ok; py++) {
        for (let px = 0; px < cols && ok; px++) {
          const bumped = C.nudge(s, py, px, 1);
          for (let y = 0; y < rows && ok; y++) {
            for (let x = 0; x < cols; x++) {
              const before = C.averageSumCount(s, y, x);
              const after = C.averageSumCount(bumped, y, x);
              const counts = C.cellsInAverage(s, y, x).some(([cy, cx]) => cy === py && cx === px);
              const wantRise = counts ? 1 : 0;
              if (after.count !== before.count || after.sum - before.sum !== wantRise) {
                ok = false;
                detail = `${rows}x${cols} mode=${mode.eight}/${mode.included} press ${py},${px} affects ${y},${x}`;
                break;
              }
            }
          }
        }
      }
      if (!ok) break;
    }
    if (!ok) break;
  }
  check("one press raises exactly the averages that count that square, by one", ok, detail);
}

{
  // Symmetry: a square is counted by just as many averages as its own
  // average counts squares (in the middle of a big grid: 9, 8, 5 or 4
  // depending on the mode), so the total of all the sums is the total
  // of the squares each weighted by its own count-by-kind.
  let ok = true;
  let detail = "";
  for (const [rows, cols] of [[2, 2], [2, 4], [3, 3], [4, 6], [5, 5]]) {
    const values = patterned(rows, cols, (y, x) => ((y * 7 + x * 3) % 11) - 5);
    for (const mode of MODES) {
      const s = C.makeState(rows, cols, values, mode);
      let totalSums = 0;
      const weights = patterned(rows, cols, () => 0);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          totalSums += C.averageSumCount(s, y, x).sum;
          for (const [cy, cx] of C.cellsInAverage(s, y, x)) weights[cy][cx]++;
        }
      }
      let weighted = 0;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) weighted += values[y][x] * weights[y][x];
      }
      // And the weights themselves match the count-by-kind table.
      const TABLE = {
        "true,true": { corner: 4, edge: 6, middle: 9 },
        "true,false": { corner: 3, edge: 5, middle: 8 },
        "false,true": { corner: 3, edge: 4, middle: 5 },
        "false,false": { corner: 2, edge: 3, middle: 4 },
      }[mode.eight + "," + mode.included];
      for (let y = 0; y < rows && ok; y++) {
        for (let x = 0; x < cols; x++) {
          const onRowEdge = y === 0 || y === rows - 1;
          const onColEdge = x === 0 || x === cols - 1;
          const kind = onRowEdge && onColEdge ? "corner" : (onRowEdge || onColEdge ? "edge" : "middle");
          if (weights[y][x] !== TABLE[kind]) {
            ok = false;
            detail = `weight at ${y},${x} is ${weights[y][x]}, table says ${TABLE[kind]}`;
          }
        }
      }
      if (totalSums !== weighted) {
        ok = false;
        detail = `total of sums ${totalSums} != weighted total ${weighted}`;
      }
      if (!ok) break;
    }
    if (!ok) break;
  }
  check("each square carries as much weight in all the averages as its own average counts squares", ok, detail);

  // Random dealing is reproducible and in range, seed by seed.
  const a = C.start({ rng: rng(42) });
  const b = C.start({ rng: rng(42) });
  check("the same random seed deals the same grid, all squares in range",
    JSON.stringify(a.values) === JSON.stringify(b.values) &&
    a.values.every((row) => row.every((v) => v >= 0 && v < a.max)));
}

done("average-in-square");
