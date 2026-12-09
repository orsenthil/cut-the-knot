/*
 * run_game_logic actions and saved-position reader for Tremas.
 *
 * The real core is tremas/tremas-core.js (global TremasCore), copied into
 * src/generated/cores/ at build time. Every number reported here comes from
 * it. The picture: a square split into a 2^(k-1) by 2^(k-1) grid at step k;
 * the cells removed at each step (the tremas) leave the Sierpinski gasket.
 * Counts, areas and the triangle version are all computed by the core.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Cell = [number, number];
type Tri = { x: number; y: number; s: number };
type State = { step: number; palette: number; round: number };
type Core = {
  PALETTES: number;
  SIZE: number;
  LAST_STEP: number;
  gridSide(step: number): number;
  cellSize(step: number): number;
  tremas(step: number): Cell[];
  standing(step: number): Cell[];
  triangles(m: number): Tri[];
  removedArea(step: number): [number, number];
  hue(state: State, step: number): number;
  next(state: State): State;
};

const core = (): Core => (cores as unknown as Record<string, { TremasCore: Core }>)["tremas"].TremasCore;

const PALETTE_NAMES = ["black on white", "white on black", "colours"];
const MAX_ROUND = 1_000_000;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function intIn(v: unknown, lo: number, hi: number, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${label} must be an integer in ${lo}..${hi}`);
  }
  return v;
}

/** Arguments may be numbers or numeric text, but must still be exact integers. */
function intArg(args: Json, key: string, lo: number, hi: number, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return intIn(n, lo, hi, `argument "${key}"`);
}

function onlyArgs(args: Json, allowed: readonly string[]): void {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
}

/** The page's saved position: exactly step, palette and round. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["step", "palette", "round"], label);
  return {
    step: intIn(source.step, 1, C.LAST_STEP, `${label} step`),
    palette: intIn(source.palette, 0, C.PALETTES - 1, `${label} palette`),
    round: intIn(source.round, 0, MAX_ROUND, `${label} round`),
  };
}

const frac = (a: [number, number]) => ({ numerator: a[0], denominator: a[1], value: a[0] / a[1] });
const key = (c: Cell, n: number) => c[0] * n + c[1];

function stepFacts(C: Core, step: number) {
  const n = C.gridSide(step);
  const removed = C.tremas(step).length;
  const standing = C.standing(step).length;
  const area = C.removedArea(step);
  return {
    step,
    gridSide: n,
    cells: n * n,
    cellPixels: C.cellSize(step),
    removedThisStep: removed,
    standingCells: standing,
    removedAreaTotal: frac(area),
    standingArea: frac([area[1] - area[0], area[1]]),
  };
}

/** Step 2 .. step: every count and area, against the closed forms the page states. */
function countTable(C: Core, upTo: number) {
  const rows = [];
  let allMatch = true;
  let sum = 0;
  for (let k = 1; k <= upTo; k++) {
    const f = stepFacts(C, k);
    const area = C.removedArea(k);
    const countOk = k === 1 ? f.removedThisStep === 0 : f.removedThisStep === 3 ** (k - 2);
    const standOk = f.standingCells === 3 ** (k - 1);
    const areaOk = area[0] === 4 ** (k - 1) - 3 ** (k - 1) && area[1] === 4 ** (k - 1);
    const stepArea = k === 1 ? 0 : f.removedThisStep / 4 ** (k - 1);
    sum += stepArea;
    if (!(countOk && standOk && areaOk)) allMatch = false;
    rows.push({
      step: k,
      removedThisStep: f.removedThisStep,
      standingCells: f.standingCells,
      areaRemovedThisStep: k === 1 ? "0" : `${f.removedThisStep}/${4 ** (k - 1)}`,
      removedAreaTotal: `${area[0]}/${area[1]}`,
      removedFraction: area[0] / area[1],
      standingFraction: (area[1] - area[0]) / area[1],
      matchesPowersOfThree: countOk && standOk,
      matchesOneMinusThreeQuartersPower: areaOk,
    });
  }
  return {
    upTo,
    rows,
    allMatch,
    runningSumOfStepAreas: sum,
    note: "removedThisStep, standingCells and the exact areas come from the core, compared with 3^(k-2), 3^(k-1) and 1 - (3/4)^(k-1). The removed share tends to 1 but no finite step reaches it.",
  };
}

/** Follow one cell of the finest grid through the steps: when is it cut out? */
function cellHistory(C: Core, i: number, j: number) {
  const top = C.LAST_STEP;
  const nTop = C.gridSide(top);
  const history = [];
  let removedAt: number | null = null;
  for (let k = 1; k <= top; k++) {
    const shift = top - k;
    const ci = i >> shift;
    const cj = j >> shift;
    const n = C.gridSide(k);
    const isTrema = C.tremas(k).some((c) => key(c, n) === key([ci, cj], n));
    history.push({ step: k, cell: [ci, cj], iAndJ: ci & cj, removedHere: isTrema });
    if (isTrema && removedAt === null) removedAt = k;
  }
  const stands = C.standing(top).some((c) => key(c, nTop) === key([i, j], nTop));
  return {
    pixel: [i, j],
    gridSide: nTop,
    removedAtStep: removedAt,
    standsAtLastStep: stands,
    iAndJ: i & j,
    iAndJBinary: [i.toString(2), j.toString(2), (i & j).toString(2)],
    history,
    note: "Each cell of the finest grid lies inside exactly one cell at every earlier step (indices shifted right). A pixel is cut at most once; the pixels that never are cut are the standing ones.",
  };
}

/** The triangle way (middle triangles removed) against the squares' way. */
function triangleCompare(C: Core, m: number) {
  const tris = C.triangles(m);
  const n = 2 ** m;
  const standing = C.standing(m + 1);
  const triKeys = new Set(tris.map((t) => t.x * n + t.y));
  const sameCells = standing.length === tris.length && standing.every((c) => triKeys.has(key(c, n)));
  const allUnit = tris.every((t) => t.s === 1);
  return {
    rounds: m,
    triangles: tris.length,
    squareStep: m + 1,
    standingSquares: standing.length,
    sameCellsAsSquares: sameCells,
    allTrianglesUnitSize: allUnit,
    remainingFraction: tris.length / 4 ** m,
    removedFraction: 1 - tris.length / 4 ** m,
    removedAreaSquares: frac(C.removedArea(m + 1)),
    note: "Each round multiplies the number of triangles by 3 and cuts each one's area to a quarter. The core's triangles sit at the corners (x, y) of exactly the cells the squares leave standing; the squares' own picture keeps the whole cell, the triangle only its half below the diagonal.",
  };
}

/** Does the step-k pattern in each remaining quarter repeat the step k-1 pattern at half size? */
function selfSimilarity(C: Core, step: number) {
  const n = C.gridSide(step);
  const h = n / 2;
  const prev = C.tremas(step - 1);
  const prevKeys = new Set(prev.map((c) => key(c, h)));
  const all = C.tremas(step);
  const quarters = [
    { name: "north-west (0,0)", a: 0, b: 0, kept: true },
    { name: "north-east (1,0)", a: 1, b: 0, kept: true },
    { name: "south-west (0,1)", a: 0, b: 1, kept: true },
    { name: "south-east (1,1)", a: 1, b: 1, kept: false },
  ].map((q) => {
    const inside = all.filter((c) => Math.floor(c[0] / h) === q.a && Math.floor(c[1] / h) === q.b);
    const shifted = inside.map((c): Cell => [c[0] - q.a * h, c[1] - q.b * h]);
    const copy = shifted.length === prev.length && shifted.every((c) => prevKeys.has(key(c, h)));
    return { quarter: q.name, tremasInside: inside.length, exactCopyOfPreviousStep: copy, wholeQuarterRemoved: !q.kept && inside.length === 0 };
  });
  return {
    step,
    previousStepTremas: prev.length,
    tremasTotal: all.length,
    quarters,
    note: "Quarters are (column, row) of the 2 by 2 split at step 2. The corner picked out at step 2 is removed whole and holds no further tremas; the three others each hold a copy of the previous step's tremas, so the count triples.",
  };
}

export function actions(): GameActions {
  return {
    step_facts: {
      describe:
        "Report one step of the square construction from the core: grid side, cell size in pixels, number of cells cut at that step, cells still standing, and the exact removed and standing area fractions. Accepts step (1..9).",
      args: '{ "step": 4 }',
      run: (args) => {
        onlyArgs(args, ["step"]);
        const C = core();
        return stepFacts(C, intArg(args, "step", 1, C.LAST_STEP));
      },
    },
    count_table: {
      describe:
        "Tabulate steps 1..upTo: tremas cut at each step, cells standing, and the exact total removed area, each compared with 3^(k-2), 3^(k-1) and 1 - (3/4)^(k-1). Accepts upTo (1..9, default 9).",
      args: '{ "upTo": 9 }',
      run: (args) => {
        onlyArgs(args, ["upTo"]);
        const C = core();
        return countTable(C, intArg(args, "upTo", 1, C.LAST_STEP, C.LAST_STEP));
      },
    },
    cell_history: {
      describe:
        "Follow one pixel (i, j) of the finest 256 by 256 grid through every step: its enclosing cell, the bitwise AND of its indices, and the step at which it is cut out (null if it stays). Accepts i and j (0..255).",
      args: '{ "i": 5, "j": 3 }',
      run: (args) => {
        onlyArgs(args, ["i", "j"]);
        const C = core();
        const top = C.gridSide(C.LAST_STEP) - 1;
        return cellHistory(C, intArg(args, "i", 0, top), intArg(args, "j", 0, top));
      },
    },
    triangle_compare: {
      describe:
        "Compare the triangle way (m rounds of removing the middle triangle) with the squares' way at step m+1: triangle count, area left, and whether they sit on exactly the same cells. Accepts rounds (0..8).",
      args: '{ "rounds": 3 }',
      run: (args) => {
        onlyArgs(args, ["rounds"]);
        const C = core();
        return triangleCompare(C, intArg(args, "rounds", 0, C.LAST_STEP - 1));
      },
    },
    self_similarity: {
      describe:
        "Split a step into its four quarters and check, from the core, that each remaining quarter holds an exact half-size copy of the previous step's tremas while the corner cut at step 2 holds none. Accepts step (3..9).",
      args: '{ "step": 5 }',
      run: (args) => {
        onlyArgs(args, ["step"]);
        const C = core();
        return selfSimilarity(C, intArg(args, "step", 3, C.LAST_STEP));
      },
    },
  };
}

/** Strictly validate the page's saved position, then describe it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tremas state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Tremas position");
  const f = stepFacts(C, s.step);
  const hue = s.palette === 2 ? C.hue(s, s.step) : null;
  const n = C.next(s);
  return {
    stateVersion,
    kind: "demo",
    lastStep: C.LAST_STEP,
    atLastStep: s.step === C.LAST_STEP,
    palette: s.palette,
    paletteName: PALETTE_NAMES[s.palette],
    round: s.round,
    newestTremaHue: hue,
    ...f,
    percentRemoved: Math.round((f.removedAreaTotal.value * 1e4)) / 100,
    nextClick: { step: n.step, palette: PALETTE_NAMES[n.palette], wrapsToStepOne: n.step === 1 },
    summary:
      `Step ${s.step} of ${C.LAST_STEP}, ${PALETTE_NAMES[s.palette]}: a ${f.gridSide} by ${f.gridSide} grid, ${f.removedThisStep} squares cut at this step and ${f.standingCells} cells still standing.`,
    note:
      "A demo with no win or loss: the learner clicks or drags the slider through the steps. Ask what they notice about how many squares are cut at each step and where, and what share of the area is left, before naming the count or the sum; let them predict the next step, then use count_table or cell_history to check.",
  };
}
