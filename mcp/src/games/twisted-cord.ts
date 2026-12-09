/*
 * run_game_logic actions and saved-position reader for Twisted Cord.
 *
 * The real core is twisted-cord/twisted-cord-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it,
 * on the page's fixed logical canvas of 400 x 300 unless width/height say
 * otherwise. The four scrollbar settings are NLines 1..20, NSteps 2..8,
 * StepLen 5..20 and StepW 1..10; cheat and alternate are the applet's two
 * checkboxes, and cheatAt (1..4) is the bob the Cheat random draw fell on.
 *
 * The illusion is all in the positions: inside a bob each next stroke sits
 * one pixel further along and one StepLen further down, so the stroke ends
 * climb a staircase that reads as a twisting rope. Every stroke itself is
 * drawn straight down (x1 == x2), which the core's claims() checks over the
 * whole picture. This is an illustration with no win or loss. See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Settings = {
  NLines: number;
  NSteps: number;
  StepLen: number;
  StepW: number;
  cheat: boolean;
  alternate: boolean;
  cheatAt: number;
};
type Canvas = { width: number; height: number };
type Metrics = {
  width: number;
  height: number;
  stepW: number;
  stripWidth: number;
  total: number;
  gap: number;
  left: number;
  spacing: number;
  interval: number;
  stepY: number;
};
type Strip = {
  cord: number;
  x: number;
  y: number;
  width: number;
  height: number;
  phase: number;
  alternate: boolean;
};
type Line = {
  cord: number;
  bob: number;
  cheat: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
type Claims = {
  linesParallel: boolean;
  evenlySpaced: boolean;
  phasesMatch: boolean;
  covered: boolean;
  centered: boolean;
  cheatLines: number;
  cheatBobs: number;
  stripCount: number;
  lineCount: number;
};
type Core = {
  LIMITS: Record<string, [number, number]>;
  DEFAULTS: Settings;
  start(options?: Partial<Settings>): Settings;
  withSetting(state: Settings, name: string, value: unknown): Settings;
  metrics(state: Settings, canvas: Canvas): Metrics;
  layout(state: Settings, canvas: Canvas): Metrics & { strips: Strip[]; lines: Line[] };
  claims(state: Settings, canvas: Canvas): Claims;
  result(state: Settings): null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwistedCordCore: Core }>)["twisted-cord"].TwistedCordCore;

/** The page's fixed logical canvas (twisted-cord.js). */
const CANVAS: Canvas = { width: 400, height: 300 };
const NO_GAME =
  "This is an illustration, not a game, so there is no win or loss; the tracker records exploration.";
const NUM_KEYS = ["NLines", "NSteps", "StepLen", "StepW", "cheatAt"] as const;
const BOOL_KEYS = ["cheat", "alternate"] as const;

/** A finite number from an action argument; null/undefined counts as omitted. */
function argNum(args: Json, key: string): number | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v === "boolean" || typeof v === "object") {
    throw new Error(`argument "${key}" must be a number, got ${JSON.stringify(v)}`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a number, got ${JSON.stringify(v)}`);
  return n;
}

/** A boolean action argument; null/undefined counts as omitted. */
function argBool(args: Json, key: string): boolean | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** The canvas an action works on: the page's 400 x 300 unless overridden. */
function readCanvas(args: Json): Canvas {
  const width = Math.round(argNum(args, "width") ?? CANVAS.width);
  const height = Math.round(argNum(args, "height") ?? CANVAS.height);
  if (width <= 0 || width > 10000) throw new Error(`argument "width" must be between 1 and 10000, got ${width}`);
  if (height <= 0 || height > 10000) throw new Error(`argument "height" must be between 1 and 10000, got ${height}`);
  return { width, height };
}

/**
 * The page's opening picture with the given settings applied through the
 * core's own start(), which clamps each scrollbar value into the applet's
 * ranges (NLines 1..20, NSteps 2..8, StepLen 5..20, StepW 1..10, cheatAt 1..4).
 */
function buildState(C: Core, args: Json, defaults: Partial<Settings> = {}): Settings {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(
      "arguments must be an object with optional NLines, NSteps, StepLen, StepW, cheat, alternate, cheatAt, width and height",
    );
  }
  const opts: Partial<Settings> = { ...defaults };
  for (const key of NUM_KEYS) {
    const n = argNum(args, key);
    if (n !== undefined) opts[key] = n;
  }
  for (const key of BOOL_KEYS) {
    const b = argBool(args, key);
    if (b !== undefined) opts[key] = b;
  }
  return C.start(opts);
}

/** One cord's strip, with the y its first bob starts at. */
function cordReading(state: Settings, strip: Strip) {
  return {
    cord: strip.cord,
    x: strip.x,
    width: strip.width,
    phase: strip.phase,
    startY: -strip.phase * state.StepLen,
    alternate: strip.alternate,
    direction: strip.alternate ? "walks right-to-left" : "walks left-to-right",
  };
}

/** The first cheat bob's stroke lengths, one per row, in drawing order. */
function cheatLengths(lines: Line[]): number[] {
  const first = lines.find((l) => l.cheat);
  if (!first) return [];
  const lengths: number[] = [];
  for (const l of lines) {
    if (l.cord !== first.cord || l.bob !== first.bob) continue;
    const len = l.y2 - l.y1;
    if (lengths[lengths.length - 1] !== len) lengths.push(len);
  }
  return lengths;
}

/** metrics(), claims() and a summary of layout() for one picture. */
function reading(C: Core, state: Settings, canvas: Canvas) {
  const metrics = C.metrics(state, canvas);
  const claims = C.claims(state, canvas);
  const layout = C.layout(state, canvas);
  const firstCheat = layout.lines.find((l) => l.cheat) ?? null;
  return {
    state: { ...state },
    canvas: { ...canvas },
    metrics,
    claims,
    linesParallel: claims.linesParallel,
    evenlySpaced: claims.evenlySpaced,
    phasesMatch: claims.phasesMatch,
    covered: claims.covered,
    centered: claims.centered,
    stripCount: claims.stripCount,
    lineCount: claims.lineCount,
    cheatLines: claims.cheatLines,
    cheatBobs: claims.cheatBobs,
    ordinaryStrokeLength: state.NSteps * state.StepLen,
    firstStroke: layout.lines[0] ?? null,
    firstCheatStroke: firstCheat,
    cheatStrokeLengthsByRow: cheatLengths(layout.lines),
    cords: layout.strips.map((s) => cordReading(state, s)),
    result: C.result(state),
  };
}

type Reading = ReturnType<typeof reading>;

function verifyNote(r: Reading): string {
  return (
    `Every one of the ${r.lineCount} strokes on the ${r.canvas.width} x ${r.canvas.height} canvas is vertical ` +
    `(x1 == x2): linesParallel=${r.linesParallel}, evenlySpaced=${r.evenlySpaced}, phasesMatch=${r.phasesMatch}, ` +
    `covered=${r.covered}, centered=${r.centered}. Inside a bob each next stroke sits one pixel further along and ` +
    `one StepLen (${r.state.StepLen}px) further down, so the stroke ends climb a staircase your eye reads as a ` +
    `twisting rope, even though no stroke tilts. The strips are ${r.metrics.stripWidth}px wide ` +
    `(${r.state.NSteps} x ${r.state.StepW} - 1), spaced ${r.metrics.spacing}px apart starting at x=${r.metrics.left}. ` +
    `At the largest settings together the strips are wider than the canvas and overlap, but the strokes stay ` +
    `vertical. ${NO_GAME}`
  );
}

function cheatNote(r: Reading): string {
  if (!r.state.cheat) {
    return (
      `Cheat is off, so no stroke is shortened: cheatLines=0 and cheatBobs=0. ${NO_GAME}`
    );
  }
  return (
    `Cheat paints one shortened bob per cord at bob cheatAt=${r.state.cheatAt} (${r.cheatBobs} such bobs and ` +
    `${r.cheatLines} shortened strokes fall inside this ${r.canvas.width} x ${r.canvas.height} canvas). ` +
    `Ordinary strokes are ${r.ordinaryStrokeLength}px long (${r.state.NSteps} x StepLen); the cheat bob's rows are ` +
    `${r.cheatStrokeLengthsByRow.join(", ")}px, shortening by 2·StepLen (${2 * r.state.StepLen}px) on each row, ` +
    `so the twist locally unravels and shows the strokes were straight all along. ${NO_GAME}`
  );
}

export function actions(): GameActions {
  return {
    verify_parallel: {
      describe:
        "Build the picture from the four scrollbar settings (NLines 1..20, NSteps 2..8, StepLen 5..20, StepW 1..10; omitted settings use the page's opening 10, 3, 10, 2, and width/height optionally override the page's 400x300 canvas) and run the real core's layout and claims on it. It reports the derived strip width, gap, left margin and spacing, each strip's position and phase, the stroke counts, and whether every stroke is vertical and the strips are evenly spaced, centred and phase-matched.",
      args: '{"NLines":10,"NSteps":3,"StepLen":10,"StepW":2}',
      run: (args) => {
        const C = core();
        const state = buildState(C, args);
        const canvas = readCanvas(args);
        const r = reading(C, state, canvas);
        return {
          ...r,
          limits: C.LIMITS,
          note: verifyNote(r),
        };
      },
    },

    cheat_bob: {
      describe:
        "With Cheat on (cheatAt 1..4 picks which bob on each cord is shortened, as the applet's random draw did; cheat defaults to true here, and width/height optionally override the 400x300 canvas), report how many shortened cheat strokes and bobs fall inside the canvas and the first cheat bob's stroke lengths row by row against the ordinary length. Cheat shortens each successive row by 2·StepLen, which reveals that the apparently twisting strokes were vertical all along.",
      args: '{"cheat":true,"cheatAt":2}',
      run: (args) => {
        const C = core();
        const state = buildState(C, args, { cheat: true });
        const canvas = readCanvas(args);
        const r = reading(C, state, canvas);
        return {
          state: r.state,
          canvas: r.canvas,
          metrics: r.metrics,
          cheat: r.state.cheat,
          cheatAt: r.state.cheatAt,
          cheatLines: r.cheatLines,
          cheatBobs: r.cheatBobs,
          ordinaryStrokeLength: r.ordinaryStrokeLength,
          firstCheatStroke: r.firstCheatStroke,
          cheatStrokeLengthsByRow: r.cheatStrokeLengthsByRow,
          linesParallel: r.linesParallel,
          claims: r.claims,
          note: cheatNote(r),
        };
      },
    },

    cords_and_phases: {
      describe:
        "For the same settings as verify_parallel, list each cord's strip: its left x, width, phase (2·cord mod (NSteps+1)), starting y, and whether Alternate walks it right-to-left, together with the common spacing and stepY. It shows how the staggered staircases of stroke ends line up into the twisting-rope illusion even though every stroke is vertical.",
      args: '{"NLines":5,"NSteps":3,"StepLen":10,"StepW":2,"alternate":true}',
      run: (args) => {
        const C = core();
        const state = buildState(C, args);
        const canvas = readCanvas(args);
        const r = reading(C, state, canvas);
        return {
          state: r.state,
          canvas: r.canvas,
          metrics: r.metrics,
          cords: r.cords,
          linesParallel: r.linesParallel,
          evenlySpaced: r.evenlySpaced,
          phasesMatch: r.phasesMatch,
          stripCount: r.stripCount,
          lineCount: r.lineCount,
          note:
            `Cord i starts at y = -((2i) mod (${state.NSteps} + 1))·StepLen and the strips sit every ` +
            `${r.metrics.spacing}px, so the staircases march in step and read as one rope. ` +
            `Alternate walks only the even cords right-to-left, starting at the right edge of their strip. ` +
            verifyNote(r),
        };
      },
    },
  };
}

/** A saved numeric field: present fields must be finite numbers, never null/boolean/object. */
function savedNum(state: Json, key: string): number | undefined {
  const v = state[key];
  if (v === undefined) return undefined;
  if (v === null || typeof v === "boolean" || typeof v === "object") {
    throw new Error(`saved Twisted Cord field "${key}" must be a number, got ${JSON.stringify(v)}`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`saved Twisted Cord field "${key}" must be a number, got ${JSON.stringify(v)}`);
  return n;
}

/** A saved boolean field: present fields must be true or false. */
function savedBool(state: Json, key: string): boolean | undefined {
  const v = state[key];
  if (v === undefined) return undefined;
  if (typeof v !== "boolean") throw new Error(`saved Twisted Cord field "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * What the core says about the picture on the player's screen. Track.state
 * saves the core's own settings object; the page's canvas is fixed at
 * 400 x 300, so the picture is rebuilt exactly as the page drew it.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Twisted Cord state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(`saved Twisted Cord state must be an object of settings, got ${JSON.stringify(state)}`);
  }
  const C = core();
  const opts: Partial<Settings> = {};
  let complete = true;
  for (const key of NUM_KEYS) {
    const n = savedNum(state, key);
    if (n === undefined) complete = false;
    else opts[key] = n;
  }
  for (const key of BOOL_KEYS) {
    const b = savedBool(state, key);
    if (b === undefined) complete = false;
    else opts[key] = b;
  }
  const settings = C.start(opts);
  const r = reading(C, settings, CANVAS);
  return {
    ...state,
    stateVersion,
    savedReadable: complete,
    saved: { ...settings },
    settings: { ...settings },
    canvas: { ...CANVAS },
    metrics: r.metrics,
    cords: r.cords,
    claims: r.claims,
    linesParallel: r.linesParallel,
    evenlySpaced: r.evenlySpaced,
    phasesMatch: r.phasesMatch,
    covered: r.covered,
    centered: r.centered,
    stripCount: r.stripCount,
    lineCount: r.lineCount,
    cheatLines: r.cheatLines,
    cheatBobs: r.cheatBobs,
    ordinaryStrokeLength: r.ordinaryStrokeLength,
    firstCheatStroke: r.firstCheatStroke,
    cheatStrokeLengthsByRow: r.cheatStrokeLengthsByRow,
    result: r.result,
    note:
      (!complete
        ? "Some saved settings were missing, so the applet's opening values stand in for them; the reading below is from the settings actually rebuilt. "
        : "Track.state saved the core's settings (NLines, NSteps, StepLen, StepW, cheat, alternate, cheatAt); the page draws on a fixed 400 x 300 canvas. ") +
      verifyNote(r) +
      (settings.cheat ? " " + cheatNote(r) : ""),
  };
}
