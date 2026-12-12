/*
 * run_game_logic actions and saved-position reader for Odd Sum.
 *
 * Everything is computed with the game's real core
 * (odd-sum/odd-sum-core.js, copied into src/generated/cores/ at build time as
 * cores["odd-sum"]). The picture is an n by n square of dots split into
 * L-shaped layers: layer k, the dots with max(i, j) = k, holds k dots on each
 * arm plus the corner, 2k + 1 in all, so the layers 1, 3, ..., 2n-1 add up to
 * n squared. Pressing picks a cell and its corner k = min(i, j); the red k by k
 * block, the gold corner dot and the blue L then show k^2 + (2k + 1) = (k+1)^2.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface OddSumState { n: number; corner: number; dragging: boolean; }
interface Located { i: number; j: number; corner: number; }
interface Dims { width?: number; height?: number; }
interface Layout {
  width: number;
  height: number;
  a: number;
  margin: number;
  n: number;
  span: number;
  r: number;
  pitch: number;
  total: number;
  marginX: number;
  marginY: number;
}
interface HighlightCounts {
  inner: number;
  corner: number;
  shell: number;
  layer: number;
  bright: number;
}

interface OddSumCoreType {
  VIEW: { width: number; height: number; margin: number; gap: number };
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  start(options?: { n?: number }): OddSumState;
  layout(state: OddSumState, dims?: Dims): Layout;
  centre(L: Layout, i: number, j: number): Pt;
  locate(state: OddSumState, x: number, y: number, dims?: Dims): Located;
  press(state: OddSumState, x: number, y: number, dims?: Dims): OddSumState;
  shellSizes(n: number): number[];
  oddSum(n: number): number;
  highlightCounts(state: OddSumState): HighlightCounts | null;
  describe(state: OddSumState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): OddSumCoreType => {
  const entry = (cores as unknown as Record<string, { OddSumCore: OddSumCoreType } | undefined>)["odd-sum"];
  if (!entry?.OddSumCore) {
    throw new Error(
      'the generated cores have no "odd-sum" entry yet: add ' +
      '"odd-sum/odd-sum-core.js": ["OddSumCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.OddSumCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;

const NOTE =
  "Layer k is the L of dots with max(i, j) = k: k dots on each arm plus the corner, 2k + 1 in all, always odd. " +
  "The layers tile the n by n square, which is the picture behind 1 + 3 + ... + (2n-1) = n squared.";

/** A whole-number argument, defaulted when omitted. */
const whole = (args: Json, key: string, fallback?: number): number => {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v)) throw new Error(`argument "${key}" must be a whole number, got ${v}`);
  return v;
};

/** The side length, held to the page's slider range. */
const sizeArg = (C: OddSumCoreType, args: Json): number => {
  const n = whole(args, "n", C.DEFAULT_N);
  if (n < C.MIN_N || n > C.MAX_N) throw new Error(`argument "n" must be from ${C.MIN_N} to ${C.MAX_N}, got ${n}`);
  return n;
};

/** A corner inside the grid. */
const cornerArg = (C: OddSumCoreType, args: Json, n: number): number => {
  const k = whole(args, "corner");
  if (k < 0 || k >= n) throw new Error(`argument "corner" must be from 0 to ${n - 1}, got ${k}`);
  return k;
};

/** The counts for a pressed corner; the core returns null only outside the grid. */
const countsOf = (C: OddSumCoreType, s: OddSumState): HighlightCounts => {
  const h = C.highlightCounts(s);
  if (!h) throw new Error("the core has no layer to count for this corner");
  return h;
};

export function actions(): GameActions {
  return {
    layer: {
      describe:
        "For an n by n dot square (n from 1 to 12, default 8) and corner k, returns the k-th L-shaped layer's dot count from the real core: layer k holds 2k + 1 dots, always odd, and the layers 1, 3, ..., 2n-1 add up to n squared. Also splits the (k+1) by (k+1) square into the red block k^2, the gold corner dot and the blue L.",
      args: '{ "n": 8, "corner": 3 }',
      run: (args) => {
        const C = core();
        const n = sizeArg(C, args);
        const k = cornerArg(C, args, n);
        const s: OddSumState = { n, corner: k, dragging: true };
        const h = countsOf(C, s);
        const layers = C.shellSizes(n);
        return {
          n,
          corner: k,
          layer: layers[k],
          layers,
          total: C.oddSum(n),
          split: { redBlock: h.inner, goldCorner: h.corner, blueL: h.shell, layer: h.layer, bright: h.bright },
          identityHolds: h.inner + h.layer + h.bright === n * n,
          status: C.describe(s),
          note: NOTE,
        };
      },
    },

    press: {
      describe:
        "Press at board point (x, y) on an n by n dot square, as the page does: the core locates the cell, picks the corner k = min(column, row) and reports the odd layer 2k + 1 with the red block, gold corner and blue L counts. Board units run x to the right and y downwards in the 500 by 350 viewBox.",
      args: '{ "n": 8, "x": 250, "y": 175 }',
      run: (args) => {
        const C = core();
        const n = sizeArg(C, args);
        const x = num(args, "x");
        const y = num(args, "y");
        const start = C.start({ n });
        const at = C.locate(start, x, y);
        const pressed = C.press(start, x, y);
        const dot = C.centre(C.layout(pressed), at.i, at.j);
        const k = pressed.corner;
        const inside = k >= 0 && k < n;
        return {
          n,
          at: { x, y },
          cell: { column: at.i, row: at.j },
          dotCentre: { x: r3(dot.x), y: r3(dot.y) },
          corner: k,
          insideGrid: inside,
          layer: inside ? C.shellSizes(n)[k] : null,
          counts: C.highlightCounts(pressed),
          status: C.describe(pressed),
          note:
            "A press outside the dots can give a negative cell index, as in the core; the gold corner dot plus the blue L are exactly layer k. " +
            NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Odd Sum state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Odd Sum position must be an object with n, corner and dragging");
  const C = core();
  const bad = (why: string): Error => new Error(`saved Odd Sum position: ${why}`);
  const n = state.n;
  const corner = state.corner;
  const dragging = state.dragging;
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.MIN_N) {
    throw bad(`"n" must be a whole number of at least ${C.MIN_N}, got ${JSON.stringify(n)}`);
  }
  if (typeof corner !== "number" || !Number.isInteger(corner) || corner < -1 || corner > n - 1) {
    throw bad(`"corner" must be a whole number from -1 (no corner) to ${n - 1}, got ${JSON.stringify(corner)}`);
  }
  if (typeof dragging !== "boolean") {
    throw bad(`"dragging" must be true or false, got ${JSON.stringify(dragging)}`);
  }
  const s: OddSumState = { n, corner, dragging };
  const layers = C.shellSizes(n);
  return {
    ...state,
    stateVersion,
    valid: true,
    layers,
    layer: corner >= 0 ? layers[corner] : null,
    total: C.oddSum(n),
    highlight: C.highlightCounts(s),
    status: C.describe(s),
    result: null,
    finished: null,
    note:
      "Track.state saved the side length, the corner and whether the pointer is held down. " +
      "Layer k holds 2k + 1 dots and the n layers add to n squared; highlight is the core's count " +
      "for a pressed corner, null when no corner is picked or the pointer is up. " +
      "This is a demonstration with no win or loss, so result and finished are null. " +
      NOTE,
  };
}
