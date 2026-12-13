/*
 * run_game_logic actions and saved-position reader for Shimmer Illusion.
 *
 * Everything is computed with the game's real core
 * (simmer/simmer-core.js, copied into src/generated/cores/ at build time as
 * cores["simmer"]). The picture is a stack of nested squares, each striped at
 * 45 degrees: a stripe is a band of Thickness lines and then a gap of Spacing,
 * so the pattern repeats every 2*Thickness + 1 + Spacing units (the period).
 * Even squares stripe along one diagonal and odd squares along the other, so
 * each square crosses its neighbour at a right angle. Ticking "Square
 * outlines" adds a thin square outline inside every square: the outlines are
 * exactly horizontal and vertical, but where the 45-degree stripes cross them
 * the eye overestimates the acute angle and the edges look tilted (Zöllner's
 * illusion). The board is the applet's 400 x 300. There is nothing to win:
 * the six settings are the whole position. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface SimmerSettings {
  nLines: number;
  lineWidth: number;
  dist: number;
  nToSkip: number;
  squares: boolean;
  sqWidth: number;
}
interface Range { min: number; max: number; }
interface FillOp { t: "f"; role: string; x: number; y: number; w: number; h: number; }
interface LineOp { t: "l"; role: string; x1: number; y1: number; x2: number; y2: number; }
type Op = FillOp | LineOp;

interface SimmerCoreType {
  DEFAULTS: SimmerSettings;
  RANGES: Record<string, Range>;
  KEYS: readonly string[];
  CANVAS: { width: number; height: number };
  start(overrides?: Partial<SimmerSettings>): SimmerSettings;
  set(params: SimmerSettings, key: string, value: unknown): SimmerSettings;
  stripeGap(params: SimmerSettings): number;
  forEachOp(
    params: SimmerSettings,
    width: number,
    height: number,
    emit: (kind: number, role: string, a: number, b: number, c: number, d: number) => void,
  ): void;
  ops(params: SimmerSettings, width?: number, height?: number): Op[];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): SimmerCoreType => {
  const entry = (cores as unknown as Record<string, { SimmerCore: SimmerCoreType } | undefined>)["simmer"];
  if (!entry?.SimmerCore) {
    throw new Error(
      'the generated cores have no "simmer" entry yet: add ' +
      '"simmer/simmer-core.js": ["SimmerCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.SimmerCore;
};

const SETTING_KEYS = ["nLines", "lineWidth", "dist", "nToSkip", "sqWidth"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const NOTE =
  "Board units: the applet's 400 x 300 canvas. A stripe is a band of Thickness lines and then a gap of Spacing, so the " +
  "period (the distance between two stripes) is 2 x Thickness + 1 + Spacing. Even squares stripe along the main diagonal " +
  "(top-left to bottom-right) and odd squares along the anti-diagonal (top-right to bottom-left), at exactly 45 degrees; " +
  "every line is straight and parallel within its square. The square outlines are exactly horizontal and vertical: any " +
  "tilt you see is Zöllner's illusion, not the drawing.";

interface Box { minX: number; minY: number; maxX: number; maxY: number; }

/** One nested square as the core draws it, read back from its operations. */
interface Square {
  index: number;
  stripesAlong: "main diagonal" | "anti-diagonal";
  x: number;
  y: number;
  side: number;
  stripes: number;
  stripeLines: number;
  outlineLines: number;
  outlineBox: Box | null;
}

/** The squares the core draws, each with its sides, stripe lines and outline. */
function squareTable(C: SimmerCoreType, p: SimmerSettings): Square[] {
  const squares: Square[] = [];
  C.forEachOp(p, C.CANVAS.width, C.CANVAS.height, (kind, role, a, b, c, d) => {
    if (kind === 0) {
      squares.push({
        index: squares.length,
        stripesAlong: squares.length % 2 === 1 ? "anti-diagonal" : "main diagonal",
        x: a,
        y: b,
        side: c,
        stripes: 0,
        stripeLines: 0,
        outlineLines: 0,
        outlineBox: null,
      });
      return;
    }
    const sq = squares[squares.length - 1];
    if (!sq) return;
    if (role === "fg") {
      sq.outlineLines++;
      const box = sq.outlineBox ?? { minX: a, minY: b, maxX: a, maxY: b };
      box.minX = Math.min(box.minX, a, c);
      box.minY = Math.min(box.minY, b, d);
      box.maxX = Math.max(box.maxX, a, c);
      box.maxY = Math.max(box.maxY, b, d);
      sq.outlineBox = box;
    } else {
      sq.stripeLines++;
    }
  });
  // The first 2*Thickness+1 lines of a square are its corner band; every stripe
  // then adds 2 x (2*Thickness+1) lines, one band on each side of the square.
  const border = 2 * p.lineWidth + 1;
  const perStripe = 2 * border;
  for (const sq of squares) sq.stripes = Math.max(0, Math.round((sq.stripeLines - border) / perStripe));
  return squares;
}

/** The picture the core computes from a position, in numbers. */
function summary(C: SimmerCoreType, p: SimmerSettings): Json {
  const squares = squareTable(C, p);
  const outer = squares[0];
  return {
    period: C.stripeGap(p),
    side: outer ? outer.side : 0,
    squaresDrawn: squares.length,
    stripeCount: squares.reduce((n, s) => n + s.stripes, 0),
    stripeLines: squares.reduce((n, s) => n + s.stripeLines, 0),
    outlinesAdded: squares.reduce((n, s) => n + s.outlineLines, 0),
  };
}

/** The settings given as arguments (validated), on top of the defaults or `force`. */
function settingsFrom(C: SimmerCoreType, args: Json, force?: Partial<SimmerSettings>): SimmerSettings {
  const overrides: Partial<SimmerSettings> = {};
  for (const key of SETTING_KEYS) {
    if (args[key] === undefined || args[key] === null) continue;
    const v = num(args, key);
    const range = C.RANGES[key];
    if (!Number.isInteger(v)) throw new Error(`argument "${key}" must be a whole number, got ${v}`);
    if (range && (v < range.min || v > range.max)) {
      throw new Error(`argument "${key}" must be between ${range.min} and ${range.max}, got ${v}`);
    }
    overrides[key] = v;
  }
  const squares = args["squares"];
  if (squares !== undefined && squares !== null) {
    if (typeof squares !== "boolean") throw new Error(`argument "squares" must be true or false, got ${JSON.stringify(squares)}`);
    overrides.squares = squares;
  }
  return C.start({ ...overrides, ...force });
}

export function actions(): GameActions {
  return {
    stripes: {
      describe:
        "Draw the 45-degree stripe pattern for the given settings with the core and list every nested square it draws: its side, the stripes across it, which diagonal it stripes along and how many stripe lines it makes. Omitted settings keep the applet's defaults; the period is the distance between two stripes.",
      args: '{ "nLines": 13, "lineWidth": 5, "dist": 10, "nToSkip": 2 }',
      run: (args) => {
        const C = core();
        const p = settingsFrom(C, args);
        return {
          settings: p,
          ...summary(C, p),
          squares: squareTable(C, p),
          canvas: C.CANVAS,
          note: NOTE,
        };
      },
    },

    outlines: {
      describe:
        'Turn the "Square outlines" overlay on and report the thin square drawn inside each nested square: the inner rectangle, how many outlines there are and how many lines each side is thickened with. The outlines are exactly horizontal and vertical; the tilt you see where the 45-degree stripes cross them is Zöllner\'s illusion.',
      args: '{ "nLines": 8, "lineWidth": 3, "dist": 6, "nToSkip": 1, "sqWidth": 2 }',
      run: (args) => {
        const C = core();
        const p = settingsFrom(C, args, { squares: true });
        const squares = squareTable(C, p);
        const thick = p.sqWidth;
        return {
          settings: p,
          period: C.stripeGap(p),
          linesPerSide: 2 * thick + 1,
          squaresOutlined: squares.filter((s) => s.outlineBox !== null).length,
          outlineLines: squares.reduce((n, s) => n + s.outlineLines, 0),
          squares: squares.map((s) => ({
            index: s.index,
            side: s.side,
            outlined: s.outlineBox !== null,
            innerRect:
              s.outlineBox === null
                ? null
                : {
                    x: s.outlineBox.minX + thick,
                    y: s.outlineBox.minY + thick,
                    side: s.outlineBox.maxX - s.outlineBox.minX - 2 * thick,
                  },
            outlineLines: s.outlineLines,
          })),
          note: NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Shimmer Illusion state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Shimmer Illusion position must be an object");
  const C = core();
  function bad(why: string): never {
    throw new Error(`saved Shimmer Illusion position: ${why}`);
  }
  const overrides: Partial<SimmerSettings> = {};
  for (const key of SETTING_KEYS) {
    const v = state[key];
    if (typeof v !== "number" || !Number.isFinite(v)) bad(`"${key}" must be a finite number, got ${JSON.stringify(v)}`);
    if (!Number.isInteger(v)) bad(`"${key}" must be a whole number, got ${v}`);
    const range = C.RANGES[key];
    if (range && (v < range.min || v > range.max)) bad(`"${key}" must be between ${range.min} and ${range.max}, got ${v}`);
    overrides[key] = v;
  }
  const squares = state.squares;
  if (typeof squares !== "boolean") bad(`"squares" must be true or false, got ${JSON.stringify(squares)}`);
  overrides.squares = squares;
  const p = C.start(overrides);
  return {
    valid: true,
    settings: p,
    ...summary(C, p),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: the six settings are the whole position. period is the distance between two " +
      "stripes, side the outermost square's side, stripeCount the stripes across all squares and outlinesAdded the lines " +
      "of the square outlines. " +
      NOTE,
  };
}
