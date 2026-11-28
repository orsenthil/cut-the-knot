/*
 * run_game_logic actions and saved-position reader for Peano Complete.
 *
 * The real core is peano-complete/peano-complete-core.js, copied into
 * src/generated/cores/ at build time. It draws polygonal stages of a Peano
 * space-filling curve as a string of four direction digits (0 down, 1 right,
 * 2 up, 3 left): the base walk up,up,right,down,down,right,up (22100122) through
 * a 3 by 3 block, refined by replacing each cell with one of two rotated or
 * reflected copies chosen by nine checkboxes. Every figure below is measured
 * by that core — the eight base walks, the 3/6 reflection at every level, the
 * space-filling walk at all 512 settings, and the corrected curve count.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Selections = number[];
type Point = { x: number; y: number };
type State = {
  canvas: number;
  order: number;
  step: number;
  selections: Selections;
  curve: boolean;
  maze: boolean;
};
type Describe = {
  canvas: number;
  order: number;
  maxOrder: number;
  step: number;
  cellsPerSide: number;
  cells: number;
  segments: number;
  selections: Selections;
  variant: number;
  curve: boolean;
  maze: boolean;
};
type Geometry = {
  canvas: number;
  absMaxStep: number;
  maxOrder: number;
  startStep: number;
  span: number;
  x0: number;
  y0: number;
};
type Core = {
  DEFAULT_CANVAS: number;
  BASE: string[][];
  CONNECTORS: string[];
  start(options?: { canvas?: number; selections?: Selections; curve?: boolean; maze?: boolean }): State;
  next(state: State): State;
  setView(state: State, options: { curve?: boolean; maze?: boolean }): State;
  geometry(canvas: number): Geometry;
  combine(selections: Selections, order: number): string;
  levels(selections: Selections, order: number): string[][];
  drawing(state: State): { str: string; step: number; half: number; x0: number; y0: number; span: number; start: Point };
  trace(state: State): { points: Point[]; walls: { x1: number; y1: number; x2: number; y2: number }[] };
  describe(state: State): Describe;
  reflectInX(s: string): string;
  rotate(k: number, s: string): string;
};

const core = (): Core => cores["peano-complete"].PeanoCompleteCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A strict integer argument in [min, max]; absent means the page's default. */
function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be an integer from ${min} to ${max}, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** The nine checkboxes, as nine 0/1 values or as a bit mask 0..511 (bit i = box i). */
function selectionsArg(args: Json, key: string, fallback: Selections): Selections {
  const v = args[key];
  if (v === undefined || v === null) return fallback.slice();
  if (Array.isArray(v)) {
    if (v.length !== 9) throw new Error(`argument "${key}" must have nine 0/1 entries`);
    return v.map((x, i) => {
      const n = Number(x);
      if (n !== 0 && n !== 1) throw new Error(`${key}[${i}] must be 0 or 1, got ${JSON.stringify(x)}`);
      return n;
    });
  }
  if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 512) {
    const out: Selections = [];
    for (let i = 0; i < 9; i++) out.push((v >> i) & 1 ? 1 : 0);
    return out;
  }
  throw new Error(`argument "${key}" must be nine 0/1 values or a mask from 0 to 511`);
}

/** A real core state at a given order, advanced with the core's own Reset(). */
function makeState(C: Core, selections: Selections, order: number, canvas: number, curve = true): State {
  const maxOrder = C.geometry(canvas).maxOrder;
  if (!Number.isInteger(order) || order < 1 || order > maxOrder) {
    throw new Error(`order must be an integer from 1 to ${maxOrder} for a ${canvas}px canvas, got ${order}`);
  }
  let s = C.start({ canvas, selections, curve, maze: false });
  for (let o = 1; o < order; o++) s = C.next(s);
  return s;
}

const maskOf = (sel: Selections): number => sel.reduce((m, bit, i) => m | (bit ? (1 << i) : 0), 0);
const selectionsOf = (m: number): Selections => {
  const out: Selections = [];
  for (let i = 0; i < 9; i++) out.push((m >> i) & 1 ? 1 : 0);
  return out;
};

/* Direction digits on a cell grid: 0 down, 1 right, 2 up, 3 left. */
const DX = [0, 1, 0, -1];
const DY = [1, 0, -1, 0];

/** Follow a base walk on a 3 by 3 grid; null if it leaves the grid or repeats a cell. */
function baseWalk(str: string, sx: number, sy: number): { x: number; y: number; visited: number } | null {
  const seen = new Set<string>();
  let x = sx, y = sy;
  if (x < 0 || x > 2 || y < 0 || y > 2) return null;
  seen.add(`${x},${y}`);
  for (const ch of str) {
    const d = Number(ch);
    if (!Number.isInteger(d) || d < 0 || d > 3) return null;
    x += DX[d];
    y += DY[d];
    if (x < 0 || x > 2 || y < 0 || y > 2 || seen.has(`${x},${y}`)) return null;
    seen.add(`${x},${y}`);
  }
  return { x, y, visited: seen.size };
}

/** A 180-degree turn of the whole picture: each direction digit reverses. */
const halfTurnString = (s: string): string => s.split("").map((c) => String((Number(c) + 2) % 4)).join("");

const SAVED_ARGS = '{"canvas":81,"order":2,"selections":[0,0,0,0,0,0,0,0,0],"curve":true}';

const BASE_NOTE =
  "The core's BASE table has two strings for each of four directed diagonals. Starting each at every corner of the 3 by 3 grid, exactly one corner lets it visit all nine cells without a repeat, and it then ends at the opposite corner — the page's first claim. The eight strings are 22100122/11233211 (bottom-left to top-right), 22300322/33211233 (bottom-right to top-left), 00122100/11033011 (top-left to bottom-right) and 00322300/33011033 (top-right to bottom-left).";
const REFLECTION_NOTE =
  "A refinement replaces each of the nine cells by a rotated or reflected copy of the smaller walk. Comparing the pieces in squares 3 and 6: when their two checkboxes agree the piece in square 3 is reflectInX of the piece in square 6; when they differ it is rotate(-1), a quarter turn. The sweep checks this at every refinement level of every one of the 512 settings, which is the page's 'same mirror at every depth' claim.";
const SPACE_NOTE =
  "Every stage is one unbroken walk that enters the centre of each cell exactly once. With curve on, the core's trace returns one point per cell plus the walk string with cells²−1 direction digits; a setting fails only if a step leaves the grid, repeats a centre or the length is wrong. All 512 checkbox settings pass at orders 1, 2 and 3 of this small board.";
const COUNT_NOTE =
  "The page says 272 = (512−32)/2+32: of the general family's 512 settings, 32 walks are palindromic (central symmetry) and the other 480 pair up under a half-turn. In this applet checkbox 1 also picks the base S shape, so flipping all nine boxes gives the very same string: the 512 settings make only 256 distinct curves, paired by complement. Among the 256 there are 16 palindromes, and the half-turn of every one of them (each direction digit plus 2 modulo 4) is outside the applet's family — so 272 is the general family's count, not this wiring's.";

export function actions(): GameActions {
  return {
    base_s_paths: {
      describe:
        "Walk each of the core's eight base S strings (Strings[direction][variant], such as 22100122 = up, up, right, down, down, right, up) from every corner of a 3 by 3 grid. For each string the action reports the only corner that visits all nine cells without a repeat and ends at the opposite corner, two strings per directed diagonal, checking the page's first claim.",
      args: "{}",
      run: () => {
        const C = core();
        const corners = [[0, 2], [2, 2], [0, 0], [2, 0]];
        const byDirection = [0, 1, 2, 3].map((direction) => {
          const variants = [0, 1].map((variant) => {
            const str = C.BASE[direction][variant];
            const working = corners
              .map(([sx, sy]) => ({ start: [sx, sy], walk: baseWalk(str, sx, sy) }))
              .filter((r) => r.walk !== null && r.walk.visited === 9);
            const only = working.length === 1 ? working[0] : null;
            return {
              variant,
              str,
              validDigits: str.length === 8 && /^[0-3]+$/.test(str),
              startCorner: only ? only.start : null,
              endCorner: only ? [only.walk!.x, only.walk!.y] : null,
              endsOpposite: only ? only.walk!.x === 2 - only.start[0] && only.walk!.y === 2 - only.start[1] : false,
              cornersThatWork: working.length,
            };
          });
          return { direction, variants };
        });
        const paths = byDirection.flatMap((d) => d.variants);
        return {
          byDirection,
          pathsCount: paths.length,
          allVisitAllNine: paths.every((p) => p.startCorner !== null),
          allEndOpposite: paths.every((p) => p.endsOpposite),
          allValidDigits: paths.every((p) => p.validDigits),
          twoStringsPerDirection: byDirection.every((d) => d.variants.length === 2),
          note: BASE_NOTE,
        };
      },
    },

    reflection_at_every_level: {
      describe:
        "At each refinement the core replaces one cell by nine rotated or reflected copies; compare the piece in square 3 with the piece in square 6. With switches 3 and 6 equal the core gives piece3 = reflectInX(piece6) at every level; with them different it gives the quarter turn rotate(-1, piece6). The action also sweeps all 512 checkbox settings to confirm that rule holds at every level; pass selections (nine 0/1 values or a mask) and order (default 3) to inspect one picture.",
      args: '{"selections":[0,0,0,1,0,0,1,0,0],"order":3}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const canvas = intArg(args, "canvas", C.DEFAULT_CANVAS, 9, 2000);
        const order = intArg(args, "order", Math.min(3, C.geometry(canvas).maxOrder), 1, C.geometry(canvas).maxOrder);
        const sel = selectionsArg(args, "selections", [0, 0, 0, 0, 0, 0, 0, 0, 0]);
        const levels = C.levels(sel, order)
          .filter((pieces) => pieces.length === 9)
          .map((pieces, i) => {
            const p3 = pieces[3], p6 = pieces[6];
            const equal = sel[3] === sel[6];
            const expected = equal ? C.reflectInX(p6) : C.rotate(-1, p6);
            return {
              level: i + 1,
              relation: equal ? "reflectInX" : "rotate(-1)",
              holds: p3 === expected,
              piece3: p3,
              piece6: p6,
            };
          });
        let equalChecks = 0, reflectHolds = 0, differentChecks = 0, quarterTurnHolds = 0;
        for (let m = 0; m < 512; m++) {
          const s = selectionsOf(m);
          for (const pieces of C.levels(s, order)) {
            if (pieces.length !== 9) continue;
            if (s[3] === s[6]) {
              equalChecks++;
              if (pieces[3] === C.reflectInX(pieces[6])) reflectHolds++;
            } else {
              differentChecks++;
              if (pieces[3] === C.rotate(-1, pieces[6])) quarterTurnHolds++;
            }
          }
        }
        return {
          order,
          selections: sel,
          switch3: sel[3],
          switch6: sel[6],
          relation: sel[3] === sel[6] ? "reflectInX" : "rotate(-1)",
          levels,
          allLevelsHold: levels.every((l) => l.holds),
          sweep: {
            settings: 512,
            refinementLevelsPerSetting: order - 1,
            equalChecks, reflectHolds,
            differentChecks, quarterTurnHolds,
            universalRuleHolds: equalChecks === reflectHolds && differentChecks === quarterTurnHolds,
          },
          note: REFLECTION_NOTE,
        };
      },
    },

    space_filling_all_settings: {
      describe:
        "Sweep all 512 settings of the nine checkboxes at a chosen order (default 2) and verify each gives one unbroken, self-avoiding walk through the centres of every cell: the string has cells²−1 steps and the traced polyline hits cells² distinct centres. Invalid orders or bad switch values are rejected; this is the space-filling property at every setting.",
      args: '{"order":2}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const canvas = intArg(args, "canvas", C.DEFAULT_CANVAS, 9, 2000);
        const order = intArg(args, "order", Math.min(2, C.geometry(canvas).maxOrder), 1, C.geometry(canvas).maxOrder);
        const cells = 3 ** order;
        let lengthOK = 0, selfAvoiding = 0, visitsEveryCell = 0;
        const failures: number[] = [];
        let sample: Json | null = null;
        for (let m = 0; m < 512; m++) {
          const s = makeState(C, selectionsOf(m), order, canvas);
          const d = C.drawing(s);
          const pts = C.trace(s).points;
          const distinct = new Set(pts.map((p) => `${p.x},${p.y}`)).size;
          const len = d.str.length === cells * cells - 1;
          const uniq = distinct === pts.length;
          const full = pts.length === cells * cells && distinct === cells * cells;
          if (len) lengthOK++;
          if (uniq) selfAvoiding++;
          if (full) visitsEveryCell++;
          if (!len || !uniq || !full) failures.push(m);
          if (sample === null) {
            sample = {
              mask: m,
              selections: selectionsOf(m),
              strLength: d.str.length,
              points: pts.length,
              distinctCentres: distinct,
              first: pts[0],
              last: pts[pts.length - 1],
            };
          }
        }
        return {
          order,
          cellsPerSide: cells,
          cells: cells * cells,
          segments: cells * cells - 1,
          settingsChecked: 512,
          lengthOK, selfAvoiding, visitsEveryCell,
          failures,
          allSettingsFillTheGrid: failures.length === 0,
          sample,
          note: SPACE_NOTE,
        };
      },
    },

    curve_count_256_vs_272: {
      describe:
        "Count essentially different curves by running the core on all 512 checkbox settings: flipping all nine switches draws the same picture, so there are only 256 distinct walks, paired by complement. The action also reproduces the page's 272 = (512−32)/2+32 general-family count (32 palindromic settings), reports the 16 palindromes among the 256, and shows that the half-turn of every applet curve lies outside its family.",
      args: '{"order":2}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const canvas = intArg(args, "canvas", C.DEFAULT_CANVAS, 9, 2000);
        const order = intArg(args, "order", Math.min(2, C.geometry(canvas).maxOrder), 1, C.geometry(canvas).maxOrder);
        const groups = new Map<string, number[]>();
        let palindromicSettings = 0;
        for (let m = 0; m < 512; m++) {
          const str = C.combine(selectionsOf(m), order);
          if (!groups.has(str)) groups.set(str, []);
          groups.get(str)!.push(m);
          if (str === str.split("").reverse().join("")) palindromicSettings++;
        }
        const distinct = [...groups.keys()];
        let complements = 0;
        for (const masks of groups.values()) {
          if (masks.length === 2 && (masks[0] ^ masks[1]) === 511) complements++;
        }
        const family = new Set(distinct);
        let halfTurnInside = 0, halfTurnOutside = 0;
        for (const str of distinct) {
          if (family.has(halfTurnString(str))) halfTurnInside++;
          else halfTurnOutside++;
        }
        return {
          order,
          settingsTried: 512,
          distinctCurves: distinct.length,
          complementPairs: complements,
          allPairsAreAllNineFlipped: complements === distinct.length && distinct.length * 2 === 512,
          palindromicSettings,
          palindromicDistinctCurves: distinct.filter((s) => s === s.split("").reverse().join("")).length,
          generalFamilyCount: Math.round((512 - palindromicSettings) / 2 + palindromicSettings),
          halfTurnInside,
          halfTurnOutside,
          note: COUNT_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Peano Complete state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const C = core();
  const canvas = intArg(state, "canvas", C.DEFAULT_CANVAS, 9, 2000);
  const g = C.geometry(canvas);
  const order = intArg(state, "order", 1, 1, g.maxOrder);
  const selections = selectionsArg(state, "selections", [0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const curve = state.curve === undefined ? true : !!state.curve;
  const maze = state.maze === undefined ? false : !!state.maze;
  const s = makeState(C, selections, order, canvas, curve);
  const saved = C.describe({ ...s, maze });

  // The page saves describe(state); compare each saved summary number to the core.
  const savedNum = (key: string): number | null => {
    const v = state[key];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const compare: Record<string, boolean> = {};
  for (const key of ["order", "maxOrder", "step", "cellsPerSide", "cells", "segments", "variant"]) {
    const v = savedNum(key);
    const expected = saved[key as keyof Describe] as number;
    if (v !== null) compare[key] = v === expected;
  }

  // Measure the walk with curve forced on so the reading does not depend on the view box.
  const traced = C.trace(C.setView(s, { curve: true }));
  const pts = traced.points;
  const distinct = new Set(pts.map((p) => `${p.x},${p.y}`)).size;
  const relation = selections[3] === selections[6] ? "reflectInX" : "rotate(-1)";
  return {
    stateVersion,
    canvas: saved.canvas,
    order: saved.order,
    maxOrder: saved.maxOrder,
    step: saved.step,
    cellsPerSide: saved.cellsPerSide,
    cells: saved.cells,
    segments: saved.segments,
    selections: saved.selections,
    variant: saved.variant,
    curve: saved.curve,
    maze: saved.maze,
    summaryMatchesCore: Object.values(compare).every(Boolean),
    summaryMismatches: Object.entries(compare).filter(([, ok]) => !ok).map(([key]) => key),
    reading: {
      order: saved.order,
      cellsPerSide: saved.cellsPerSide,
      cells: saved.cells,
      segments: saved.segments,
      step: saved.step,
      strLength: C.drawing(s).str.length,
      points: pts.length,
      distinctCentres: distinct,
      visitsEveryCell: pts.length === saved.cells && distinct === saved.cells,
      selfAvoiding: distinct === pts.length,
      switch3: selections[3],
      switch6: selections[6],
      switchRelation: relation,
      walls: traced.walls.length,
      note:
        "Track.state saves the core's describe() summary: canvas, order, maxOrder, step, the 3^order grid sizes, the nine checkbox values, the base-shape variant and the Curve and Maze boxes. The core rebuilds the same stage and re-walks the curve from those fields. "
        + `${SPACE_NOTE} ${REFLECTION_NOTE} ${COUNT_NOTE}`,
    },
  };
}
