/*
 * run_game_logic actions and saved-position reader for Triangular Numbers as Half a Rectangle.
 *
 * The real core is triangle/triangle-core.js (global TriangleCore), copied into
 * src/generated/cores/ at build time. Every count reported here is taken from
 * the core's own dots() and describe(), never recomputed. See _shared.ts for
 * the module shape.
 *
 * The page saves {n, mode, step}: N rows of N + 1 dots, a view ("none",
 * "greeks", "gauss") and the applet's animation step. In the Gauss view the
 * step names the lit row; elsewhere it counts down from -1.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type State = { n: number; mode: string; step: number };
type Dot = { col: number; row: number; part: "upper" | "lower"; lit: boolean };
type Core = {
  MIN_N: number;
  MAX_N: number;
  MODES: string[];
  start(options?: { n?: number; mode?: string }): State;
  tick(state: State): State;
  stepN(state: State, delta: number): State;
  enterN(state: State, text: string): { state: State; text: string; valid: boolean };
  setMode(state: State, mode: string): State;
  dots(state: State): Dot[];
  describe(state: State): Record<string, number | string>;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TriangleCore: Core }>)["triangle"].TriangleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function nValue(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < C.MIN_N || value > C.MAX_N) {
    throw new Error(`${label} must be an integer in ${C.MIN_N}..${C.MAX_N}`);
  }
  return value;
}

/** Only positions the page can reach: Gauss steps are rows 0..n-1, the other views count down from -1. */
function readState(C: Core, source: unknown): State {
  if (!isPlain(source)) throw new Error("state must be an object");
  exactFields(source, ["n", "mode", "step"], "state");
  const n = nValue(C, source.n, "state n");
  const mode = source.mode;
  if (typeof mode !== "string" || !C.MODES.includes(mode)) {
    throw new Error(`state mode must be one of ${C.MODES.join(", ")}`);
  }
  const step = source.step;
  if (typeof step !== "number" || !Number.isSafeInteger(step)) throw new Error("state step must be an integer");
  if (mode === "gauss" ? step < 0 || step >= n : step > -1) {
    throw new Error(mode === "gauss" ? `state step must be a row 0..${n - 1}` : "state step must be -1 or lower in this view");
  }
  return { n, mode, step };
}

function argN(C: Core, args: Json, fallback: number): number {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return nValue(C, num(args, "n", fallback), 'argument "n"');
}

function onlyArgs(args: Json, allowed: readonly string[]): void {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
}

/** Counts of a picture, read off the core's dots. */
function counts(C: Core, n: number) {
  const d = C.dots(C.start({ n, mode: "none" }));
  const upper = d.filter((x) => x.part === "upper").length;
  const lower = d.length - upper;
  const rows = C.dots(C.start({ n, mode: "none" })).reduce((m, x) => { m[x.row] = (m[x.row] || 0) + 1; return m; }, {} as Record<number, number>);
  return { dots: d.length, upper, lower, perRow: Object.values(rows) };
}

/** Gauss view of one row: its dots split into the two triangles, from the core. */
function gaussRow(C: Core, n: number, row: number) {
  const s: State = { n, mode: "gauss", step: row };
  const lit = C.dots(s).filter((x) => x.lit);
  const upper = lit.filter((x) => x.part === "upper").length;
  return { row: row + 1, upper, lower: lit.length - upper, together: lit.length };
}

export function actions(): GameActions {
  return {
    count_dots: {
      describe: "For N (1..10): build the N rows of N + 1 dots with the core, count the dots in the upper and lower triangles, and compare them with each other and with the page's caption numbers.",
      args: '{ "n": 6 }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["n"]);
        const n = argN(C, args, 10);
        const c = counts(C, n);
        const d = C.describe(C.start({ n, mode: "none" }));
        return {
          n, rows: n, dotsPerRow: c.perRow.every((v) => v === c.perRow[0]) ? c.perRow[0] : c.perRow,
          totalDots: c.dots, upperTriangle: c.upper, lowerTriangle: c.lower,
          trianglesEqual: c.upper === c.lower, captionTriangle: d.triangle, captionOblong: d.oblong,
          matchesCaption: c.upper === d.triangle && c.lower === d.triangle && c.dots === d.oblong,
        };
      },
    },
    gauss_rows: {
      describe: "For N (1..10): light each row in turn in the Gauss view and report how its dots split between the two triangles, and what each row's two parts add up to.",
      args: '{ "n": 5 }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["n"]);
        const n = argN(C, args, 10);
        const rows = Array.from({ length: n }, (_, j) => gaussRow(C, n, j));
        const totals = new Set(rows.map((r) => r.together));
        return {
          n, rows,
          everyRowTotal: totals.size === 1 ? [...totals][0] : [...totals],
          upperAcrossRows: rows.reduce((a, r) => a + r.upper, 0),
          lowerAcrossRows: rows.reduce((a, r) => a + r.lower, 0),
          allDots: rows.reduce((a, r) => a + r.together, 0),
        };
      },
    },
    sums_table: {
      describe: "For every N from 1 up to maxN (1..10): the dots in one triangle and in the whole oblong, both counted from the core's picture, with the sizes of two consecutive triangles beside the square they might make.",
      args: '{ "maxN": 10 }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["maxN"]);
        const maxN = nValue(C, num(args, "maxN", C.MAX_N), 'argument "maxN"');
        const tri: Record<number, number> = { 0: 0 };
        const table = [];
        for (let n = 1; n <= maxN; n++) {
          const c = counts(C, n);
          tri[n] = c.upper;
          table.push({
            n, triangle: c.upper, oblong: c.dots, twoTriangles: c.upper + c.lower,
            previousTriangle: tri[n - 1], neighboursTogether: tri[n - 1] + tri[n], square: n * n,
            neighboursMakeSquare: tri[n - 1] + tri[n] === n * n,
          });
        }
        return { maxN, table, everySquareMade: table.every((t) => t.neighboursMakeSquare) };
      },
    },
    step_view: {
      describe: "Run the page's once-a-second animation for `ticks` repaints (0..30) from a fresh view (mode none, greeks or gauss) at size n, and list the step and, in the Gauss view, the lit row after each.",
      args: '{ "n": 4, "mode": "gauss", "ticks": 6 }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["n", "mode", "ticks"]);
        const n = argN(C, args, 4);
        const mode = args.mode === undefined ? "gauss" : args.mode;
        if (typeof mode !== "string" || !C.MODES.includes(mode)) throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}`);
        const ticks = num(args, "ticks", 6);
        if (!Number.isInteger(ticks) || ticks < 0 || ticks > 30) throw new Error('argument "ticks" must be an integer in 0..30');
        let s = C.setMode(C.start({ n, mode: "none" }), mode);
        const frames = [{ tick: 0, step: s.step, litRow: mode === "gauss" ? s.step + 1 : null }];
        for (let t = 1; t <= ticks; t++) {
          s = C.tick(s);
          frames.push({ tick: t, step: s.step, litRow: mode === "gauss" ? s.step + 1 : null });
        }
        const lit = frames.map((f) => f.litRow).filter((x): x is number => x !== null);
        return { n, mode, frames, litRowsVisited: [...new Set(lit)].sort((a, b) => a - b) };
      },
    },
    type_n: {
      describe: "What the page does when this text is typed into the N box and Enter is pressed: the core accepts a whole number 1..10 and otherwise keeps the old N.",
      args: '{ "text": "7", "from": 10 }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["text", "from"]);
        if (args.text === undefined || typeof args.text !== "string") throw new Error('argument "text" must be a string');
        const from = argN(C, { n: args.from }, 10);
        const r = C.enterN(C.start({ n: from, mode: "none" }), args.text);
        return { typed: args.text, from, accepted: r.valid, n: r.state.n, boxShows: r.text, describe: C.describe(r.state) };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported stateVersion ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const c = counts(C, s.n);
  const d = C.describe(s);
  const out: Record<string, unknown> = {
    n: s.n,
    view: s.mode === "none" ? "No animation" : s.mode === "greeks" ? "Greeks (two triangles)" : "Gauss (one row at a time)",
    mode: s.mode,
    step: s.step,
    animated: s.mode !== "none",
    dotsInAll: c.dots,
    dotsInEachTriangle: c.upper,
    trianglesEqual: c.upper === c.lower,
    canGoDown: s.n > C.MIN_N,
    canGoUp: s.n < C.MAX_N,
  };
  if (s.mode === "gauss") {
    const row = gaussRow(C, s.n, s.step);
    out.litRow = { ...row, rowOfN: `${row.row} of ${s.n}` };
    out.litRowPartsAddTo = d.rowTotal;
  } else if (s.mode === "greeks") {
    out.trianglesDrawnApart = s.step !== 0;
  }
  out.note =
    `The picture is ${s.n} rows of ${s.n + 1} dots cut by a staircase into two pieces with the same number of dots. ` +
    "Ask what the learner sees about the two pieces and about the dots in one row before saying why the counts agree; " +
    "run_game_logic count_dots, gauss_rows, sums_table, step_view and type_n give real numbers from the core.";
  return out;
}
