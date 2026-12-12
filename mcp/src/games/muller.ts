/*
 * run_game_logic actions and saved-position reader for the Müller-Lyer illusion.
 *
 * Everything is computed with the game's real core
 * (muller/muller-core.js, copied into src/generated/cores/ at build time as
 * cores["muller"]). Two bars of exactly the same length are drawn, one above
 * the other; the top bar's end strokes slant outward (arrowheads), the bottom
 * bar's slant inward (tails). Nothing differs but the sign of the slant A, so
 * the bars are equal by construction, yet the bar with the tails looks longer
 * when A > 0 (the top one when A < 0, neither when A = 0). Five options:
 * L half the bar length in percent of the 400-unit canvas, W half the bar
 * thickness, H stroke height, A stroke slant, B stroke thickness.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Range { def: number; min: number; max: number; }
interface Rect { op: "rect"; x: number; y: number; w: number; h: number; }
interface Bars { top: Rect; bottom: Rect; length: number; }
interface MullerState { moved: boolean; L: number; W: number; H: number; A: number; B: number; }

interface MullerCoreType {
  WIDTH: number;
  HEIGHT: number;
  RANGES: Record<string, Range>;
  KEYS: string[];
  start(options?: Record<string, number>): MullerState;
  setOption(state: MullerState, key: string, value: number): MullerState | null;
  drawing(state: MullerState, width?: number, height?: number): { op: string }[];
  bars(state: MullerState, width?: number, height?: number): Bars;
  looksLonger(state: MullerState): "top" | "bottom" | "none";
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MullerCoreType => {
  const entry = (cores as unknown as Record<string, { MullerCore: MullerCoreType } | undefined>)["muller"];
  if (!entry?.MullerCore) {
    throw new Error(
      'the generated cores have no "muller" entry yet: add ' +
      '"muller/muller-core.js": ["MullerCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MullerCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const NOTE =
  "The two bars are the same length by construction: only the sign of the stroke slant A differs between them. " +
  "With A > 0 the bottom bar (tails) looks longer, with A < 0 the top bar (arrowheads) does, and with A = 0 the strokes are upright ticks and neither does. " +
  "L is half the bar length in percent of the 400-unit canvas, W half the bar thickness, H the stroke height, A the slant and B the stroke thickness (all in canvas units).";

/** Options given in args, each clamped to the page's scroll-bar range as the page does; omitted ones keep their defaults. */
function stateFromArgs(C: MullerCoreType, args: Json): { state: MullerState; clamped: string[] } {
  const options: Record<string, number> = {};
  const clamped: string[] = [];
  for (const k of C.KEYS) {
    if (args[k] === undefined || args[k] === null) continue;
    const v = num(args, k);
    options[k] = v;
  }
  const state = C.start(options);
  for (const k of Object.keys(options)) if (state[k as keyof MullerState] !== options[k]) clamped.push(k);
  return { state, clamped };
}

function summary(C: MullerCoreType, s: MullerState): Json {
  const b = C.bars(s);
  const ops = C.drawing(s);
  return {
    options: { L: s.L, W: s.W, H: s.H, A: s.A, B: s.B },
    canvas: { width: C.WIDTH, height: C.HEIGHT },
    barLength: b.length,
    barThickness: b.top.h,
    topBar: { x: b.top.x, y: b.top.y, w: b.top.w, h: b.top.h },
    bottomBar: { x: b.bottom.x, y: b.bottom.y, w: b.bottom.w, h: b.bottom.h },
    barsEqual: b.top.w === b.bottom.w && b.top.h === b.bottom.h,
    looksLonger: C.looksLonger(s),
    drawOperations: ops.length,
    strokeLines: ops.filter((o) => o.op === "line").length,
  };
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Set any of the five options (L, W, H, A, B; each clamped to the page's range as a scroll bar is, omitted ones at the page's defaults) and return what the core draws: both bars' exact sizes (always equal), which bar the strokes make look longer, and how many strokes are drawn.",
      args: '{ "L": 20, "W": 2, "H": 50, "A": 50, "B": 5 }',
      run: (args) => {
        const C = core();
        const { state, clamped } = stateFromArgs(C, args);
        return { ...summary(C, state), clamped, ranges: C.RANGES, note: NOTE };
      },
    },

    slant_effect: {
      describe:
        "Hold every option at its default and change only the slant A (-90 to 80) to see that the bars stay the same length while the bar that looks longer flips with the sign of A.",
      args: '{ "A": -30 }',
      run: (args) => {
        const C = core();
        const a = num(args, "A");
        const before = C.start();
        const after = C.setOption(before, "A", a) ?? before;
        return {
          requestedA: a,
          usedA: after.A,
          clamped: after.A !== Math.round(a),
          before: { A: before.A, barLength: C.bars(before).length, looksLonger: C.looksLonger(before) },
          after: { A: after.A, barLength: C.bars(after).length, looksLonger: C.looksLonger(after) },
          barLengthChanged: C.bars(before).length !== C.bars(after).length,
          note: NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Müller-Lyer state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Müller-Lyer position must be an object with L, W, H, A, B, ruler and explored");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Müller-Lyer position: ${why}`);
  };
  const opts: Record<string, number> = {};
  for (const k of C.KEYS) {
    const v = state[k];
    const r = C.RANGES[k];
    if (typeof v !== "number" || !Number.isInteger(v)) bad(`"${k}" must be a whole number, got ${JSON.stringify(v)}`);
    if ((v as number) < r.min || (v as number) > r.max) bad(`"${k}" must be from ${r.min} to ${r.max}, got ${v}`);
    opts[k] = v as number;
  }
  const flag = (key: string): boolean => {
    const v = state[key];
    if (typeof v === "boolean") return v;
    return bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
  };
  const ruler = flag("ruler");
  const explored = flag("explored");
  const s = C.start(opts);
  return {
    valid: true,
    rulerShown: ruler,
    explored,
    finished: explored,
    ...summary(C, s),
    note:
      "This is an exploration with no win or loss: the page marks a play done once an option has moved or the ruler has been shown, " +
      "which is the saved explored flag, so finished follows it; rulerShown only changes what the page draws. " + NOTE,
  };
}
