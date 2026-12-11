/*
 * run_game_logic actions and saved-position reader for Integer Fractal.
 *
 * Everything is computed with the game's real core
 * (integer-fractal/integer-fractal-core.js, copied into src/generated/cores/
 * at build time as cores["integer-fractal"]). The board is a square array of
 * dots; the dot at column x and row y takes a number from one of ten
 * operations: x OR y, x AND y, x XOR y, x MOD y, x*y OR x+y, x*y AND x+y,
 * x*y XOR x+y, x*y MOD x+y, x+y and x+y MOD x*y. In modulus mode the shade is
 * that number mod the colour count; in binary mode zero stays shade 0 and
 * every other number becomes the last shade; reverse colours counts the
 * shades backwards. The square shape mirrors each dot across the diagonal, so
 * its upper half shows the operation with the arguments swapped (only x MOD y
 * and the product-and-sum operations change), while the triangle shape draws
 * only x <= y. With x AND y in binary mode the dark dots are Pascal's triangle
 * mod 2: along the anti-diagonal x + y = n, binom(n, k) is odd exactly when
 * k AND (n-k) = 0 (Lucas's theorem), so the picture is the Sierpinski gasket.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Op {
  id: string;
  label: string;
  apply: (x: number, y: number) => number;
}

interface Options {
  shape: "square" | "triangle";
  rows: number;
  colors: number;
  op: number;
  modulo: boolean;
  reverse: boolean;
}

interface Limits {
  rows: readonly [number, number];
  colors: readonly [number, number];
}

interface IntegerFractalCoreType {
  OPS: readonly Op[];
  LIMITS: Limits;
  DEFAULTS: Options;
  clamp(n: number, lo: number, hi: number): number;
  start(options?: Partial<Options>): Options;
  raw(op: number, x: number, y: number): number;
  shade(op: number, x: number, y: number, options: Options): number;
  cell(x: number, y: number, options: Options): number | null;
  grid(options: Options): (number | null)[][];
  gray(i: number, colors: number): number;
  result(): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): IntegerFractalCoreType => {
  const entry = (cores as unknown as Record<string, { IntegerFractalCore: IntegerFractalCoreType } | undefined>)["integer-fractal"];
  if (!entry?.IntegerFractalCore) {
    throw new Error(
      'the generated cores have no "integer-fractal" entry yet: add ' +
      '"integer-fractal/integer-fractal-core.js": ["IntegerFractalCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.IntegerFractalCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const ones = (n: number): number => {
  let count = 0;
  for (; n; n &= n - 1) count++;
  return count;
};

/** A whole-number argument in [lo, hi], or the fallback when it is absent. */
function whole(args: Json, key: string, lo: number, hi: number, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = num(args, key);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function choice<T extends string>(args: Json, key: string, allowed: readonly T[], fallback: T): T {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string" || !allowed.includes(v as T)) {
    throw new Error(`argument "${key}" must be one of ${allowed.map((a) => JSON.stringify(a)).join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as T;
}

/** The operation's index in the core's OPS, from its id ("or", "and", ...). */
function opIndex(C: IntegerFractalCoreType, args: Json): number {
  const id = choice(args, "op", C.OPS.map((o) => o.id), C.OPS[0].id);
  return C.OPS.findIndex((o) => o.id === id);
}

/** The six options, read from arguments with the core's own defaults and limits. */
function optionsFrom(C: IntegerFractalCoreType, args: Json, rows: number, colors: number): Options {
  return C.start({
    shape: choice(args, "shape", ["square", "triangle"] as const, "square"),
    rows: whole(args, "rows", C.LIMITS.rows[0], C.LIMITS.rows[1], rows),
    colors: whole(args, "colors", C.LIMITS.colors[0], C.LIMITS.colors[1], colors),
    op: opIndex(C, args),
    modulo: flag(args, "modulo", C.DEFAULTS.modulo),
    reverse: flag(args, "reverse", C.DEFAULTS.reverse),
  });
}

interface Summary {
  drawnDots: number;
  undrawnDots: number;
  shadesUsed: number;
  shadesMissing: number;
  darkestShadeDots: number;
  lightestShadeDots: number;
  mostCommonShades: { shade: number; dots: number }[];
  darkDotsPerRow: number[];
  mirroredCellsDiffer: number | null;
}

/** Counts over the whole picture, never the picture itself. */
function summarise(C: IntegerFractalCoreType, o: Options): Summary {
  const grid = C.grid(o);
  const counts = new Map<number, number>();
  let drawnDots = 0;
  let undrawnDots = 0;
  let mirroredCellsDiffer = 0;
  for (let y = 0; y < o.rows; y++) {
    for (let x = 0; x < o.rows; x++) {
      const v = grid[y][x];
      if (v === null) {
        undrawnDots++;
        continue;
      }
      drawnDots++;
      counts.set(v, (counts.get(v) ?? 0) + 1);
      if (o.shape === "square" && grid[x][y] !== v) mirroredCellsDiffer++;
    }
  }
  const mostCommonShades = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 3)
    .map(([shade, dots]) => ({ shade, dots }));
  const darkDotsPerRow: number[] = [];
  for (let y = 0; y < o.rows; y++) darkDotsPerRow.push(grid[y].filter((v) => v === 0).length);
  return {
    drawnDots,
    undrawnDots,
    shadesUsed: counts.size,
    shadesMissing: o.colors - counts.size,
    darkestShadeDots: counts.get(0) ?? 0,
    lightestShadeDots: counts.get(o.colors - 1) ?? 0,
    mostCommonShades,
    darkDotsPerRow,
    mirroredCellsDiffer: o.shape === "square" ? mirroredCellsDiffer : null,
  };
}

/** Dark dots on the complete anti-diagonals x + y = n, n = 0 .. rows - 1. */
function antiDiagonalDarkCounts(grid: (number | null)[][], rows: number): number[] {
  const out: number[] = [];
  for (let n = 0; n < rows; n++) {
    let count = 0;
    for (let x = 0; x <= n; x++) if (grid[n - x][x] === 0) count++;
    out.push(count);
  }
  return out;
}

/** The options as saved, plus what the core says about the picture. */
function figure(C: IntegerFractalCoreType, o: Options) {
  const op = C.OPS[o.op];
  return {
    shape: o.shape,
    rows: o.rows,
    colours: o.colors,
    operation: op.label,
    operationId: op.id,
    mode: o.modulo ? `modulus ${o.colors}` : "binary",
    modulo: o.modulo,
    reverse: o.reverse,
    ...summarise(C, o),
  };
}

export function actions(): GameActions {
  return {
    shade_at: {
      describe:
        "The shade the applet paints at column `x`, row `y` for one operation (`op` is its id: \"or\", \"and\", \"xor\", \"mod\", \"por\", \"pand\", \"pxor\", \"pmod\", \"sum\" or \"psum\"), with `colors` shades, modulus or binary mode, reversed colours or not and either shape. Returns the operation's raw number, the shade index, its grey value, the mirrored cell in the square shape, and a null shade where the triangle draws nothing.",
      args: '{ "op": "and", "x": 5, "y": 3, "colors": 2, "modulo": false }',
      run: (args) => {
        const C = core();
        const o = optionsFrom(C, args, C.DEFAULTS.rows, C.DEFAULTS.colors);
        const x = whole(args, "x", 0, o.rows - 1);
        const y = whole(args, "y", 0, o.rows - 1);
        const shade = C.cell(x, y, o);
        return {
          operation: C.OPS[o.op].label,
          at: { x, y },
          raw: C.raw(o.op, x, y),
          shade,
          grey: shade === null ? null : C.gray(shade, o.colors),
          mirrored: o.shape === "square"
            ? { x: y, y: x, raw: C.raw(o.op, y, x), shade: C.cell(y, x, o) }
            : null,
          note:
            "In the square shape the applet walks the lower triangle and mirrors each dot, so the upper half shows the operation with x and y swapped; only x MOD y and the product-and-sum operations change under that swap. In the triangle shape x > y is not drawn, so shade is null there.",
        };
      },
    },

    picture_summary: {
      describe:
        "Draws the whole picture for one operation and summarises it: dots drawn and left undrawn, shades used and missing, the dot counts of the darkest and lightest shades, the three commonest shades, and the dark (shade 0) dots in each row. With `op` \"and\", binary mode and the square shape the dark dots are Pascal's triangle mod 2: the n-th anti-diagonal x + y = n has 2 to the number of 1 bits of n dark dots, the number of odd binomial coefficients in row n (Lucas's theorem), so the picture is the Sierpinski gasket.",
      args: '{ "op": "and", "rows": 16, "colors": 2, "modulo": false }',
      run: (args) => {
        const C = core();
        const o = optionsFrom(C, args, 16, C.DEFAULTS.colors);
        const isAndBinarySquare = C.OPS[o.op].id === "and" && !o.modulo && o.shape === "square";
        const pascalCounts = isAndBinarySquare ? antiDiagonalDarkCounts(C.grid(o), o.rows) : null;
        return {
          ...figure(C, o),
          pascalAntiDiagonalDarkDots: pascalCounts,
          pascalMod2Holds: pascalCounts
            ? pascalCounts.every((n, k) => n === 2 ** ones(k))
            : null,
          note:
            "Shades are the applet's grey levels: shade 0 is black and the last shade white, so in binary mode every non-zero number becomes the last shade. pascalAntiDiagonalDarkDots and pascalMod2Holds are given only for x AND y in binary mode on the square; they are null otherwise.",
        };
      },
    },
  };
}

/** Rebuild the options the page saved, refusing anything the core could not have made. */
function savedOptions(C: IntegerFractalCoreType, state: Json): Options {
  const bad = (why: string): never => {
    throw new Error(`saved Integer Fractal position: ${why}`);
  };
  const shapeValue = state.shape;
  if (shapeValue !== "square" && shapeValue !== "triangle") {
    bad(`"shape" must be "square" or "triangle", got ${JSON.stringify(shapeValue)}`);
  }
  const opValue = state.op;
  if (typeof opValue !== "string" || !C.OPS.some((o) => o.id === opValue)) {
    bad(`"op" must be one of ${C.OPS.map((o) => o.id).join(", ")}, got ${JSON.stringify(opValue)}`);
  }
  const wholeField = (key: string, lo: number, hi: number): number => {
    const v = state[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
      bad(`"${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
    }
    return v as number;
  };
  const flagField = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };
  return C.start({
    shape: shapeValue as "square" | "triangle",
    rows: wholeField("rows", C.LIMITS.rows[0], C.LIMITS.rows[1]),
    colors: wholeField("colors", C.LIMITS.colors[0], C.LIMITS.colors[1]),
    op: C.OPS.findIndex((o) => o.id === (opValue as string)),
    modulo: flagField("modulo"),
    reverse: flagField("reverse"),
  });
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Integer Fractal state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Integer Fractal position must be an object with shape, rows, colors, op, modulo and reverse");
  }
  const C = core();
  const o = savedOptions(C, state);
  const last = o.rows - 1;
  const corner = C.cell(last, last, o);
  return {
    valid: true,
    ...figure(C, o),
    sample: {
      x: last,
      y: last,
      raw: C.raw(o.op, last, last),
      shade: corner,
      grey: corner === null ? null : C.gray(corner, o.colors),
    },
    result: C.result(),
    finished: null,
    note:
      "This is a demo with nothing to win or lose. The page marks a visit done once the picture is changed, but the saved position keeps only the six options, not that flag, so finished is null (unknown), not false. Every dot is a function of (x, y) alone: in the square shape the upper half mirrors the lower with the arguments swapped, and mirroredCellsDiffer counts the cells that differ.",
  };
}
