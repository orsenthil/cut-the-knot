/*
 * run_game_logic actions and saved-position reader for Perspective Fan
 * (Perspective Illusion).
 *
 * The picture is a fan of N straight lines from the left edge of a canvas to
 * the right edge. The left ends are evenly spaced with gap LSide; the right
 * ends are evenly spaced with gap RSide, which is narrower by Diff, so the
 * lines converge like the rails of a receding road. Over the fan sits one red
 * square, always the same size and in the same place. Every gap and every
 * square coordinate is an integer division (Java's int arithmetic), so the
 * sliders move by 1 but the picture only changes when a division crosses a
 * whole number. The eye reads the fan as depth and sees the square as
 * crooked: that is the Ponzo illusion.
 *
 * Everything is computed with the game's real core
 * (perspective-illusion/perspective-illusion-core.js, copied into
 * src/generated/cores/ at build time as cores["perspective-illusion"]).
 * A position is just the two slider values { N, Diff }; the canvas size is
 * passed in, never stored. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface FanLine { i: number; x1: number; y1: number; x2: number; y2: number; }

interface SquareLine { side: string; i: number; x1: number; y1: number; x2: number; y2: number; }

interface Square { side: number; cx: number; cy: number; lines: SquareLine[]; corners: Pt[]; }

interface Metrics {
  width: number;
  height: number;
  N: number;
  Diff: number;
  half: number;
  LSide: number;
  YL0: number;
  RSide: number;
  YR0: number;
}

interface Layout extends Metrics { fan: FanLine[]; square: Square; }

interface Claims {
  fanStraight: boolean;
  equalLeftGaps: boolean;
  equalRightGaps: boolean;
  neverWiderOnTheRight: boolean;
  parallelWhenDiffZero: boolean;
  squareSidesEqual: boolean;
  squareRightAngles: boolean;
  squareDiagonalsEqual: boolean;
  squareCentred: boolean;
  squareInside: boolean;
}

interface Settings { N: number; Diff: number; }

interface Canvas { width?: number; height?: number; }

interface PerspectiveIllusionCoreType {
  WIDTH: number;
  HEIGHT: number;
  N_MIN: number;
  N_MAX: number;
  N_DEFAULT: number;
  DIFF_MIN: number;
  DIFF_MAX: number;
  DIFF_DEFAULT: number;
  start(options?: Partial<Settings>): Settings;
  withSetting(state: Settings, name: string, value: number): Settings;
  metrics(state: Settings, canvas?: Canvas): Metrics;
  fan(state: Settings, canvas?: Canvas): FanLine[];
  square(state: Settings, canvas?: Canvas): Square;
  layout(state: Settings, canvas?: Canvas): Layout;
  claims(state: Settings, canvas?: Canvas): Claims;
  result(): null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PerspectiveIllusionCoreType => {
  const entry = (cores as unknown as Record<string, { PerspectiveIllusionCore: PerspectiveIllusionCoreType } | undefined>)["perspective-illusion"];
  if (!entry?.PerspectiveIllusionCore) {
    throw new Error(
      'the generated cores have no "perspective-illusion" entry yet: add ' +
      '"perspective-illusion/perspective-illusion-core.js": ["PerspectiveIllusionCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PerspectiveIllusionCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The fan's vanishing point: where the gap between neighbouring lines closes, or null when they are parallel. */
const vanishingPoint = (m: Metrics): number | null =>
  m.LSide === m.RSide ? null : r3((m.width * m.LSide) / (m.LSide - m.RSide));

/** A whole-number slider value, checked against the core's own range. */
const slider = (C: PerspectiveIllusionCoreType, args: Json, key: keyof Settings): number => {
  const [lo, hi] = key === "N" ? [C.N_MIN, C.N_MAX] : [C.DIFF_MIN, C.DIFF_MAX];
  const v = num(args, key);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return v;
};

/** A canvas dimension: positive, and truncated to a whole number of pixels as the core does. */
const dimension = (args: Json, key: "width" | "height", fallback: number): number => {
  const v = Math.trunc(num(args, key, fallback));
  if (v < 1) throw new Error(`argument "${key}" must be at least 1 pixel, got ${JSON.stringify(args[key])}`);
  return v;
};

/**
 * What the core computes for one setting on one canvas: the two gap sizes,
 * where the fan starts on each edge, the square, and the vanishing point.
 */
function picture(C: PerspectiveIllusionCoreType, s: Settings, canvas: Canvas): Json {
  const m = C.metrics(s, canvas);
  const sq = C.square(s, canvas);
  const vp = vanishingPoint(m);
  const f = C.fan(s, canvas);
  return {
    lines: m.N,
    convergence: m.Diff,
    canvas: { width: m.width, height: m.height },
    leftGap: m.LSide,
    rightGap: m.RSide,
    narrowerOnTheRightBy: m.LSide - m.RSide,
    firstLine: { leftY: m.YL0, rightY: m.YR0 },
    lastLine: { leftY: f[f.length - 1].y1, rightY: f[f.length - 1].y2 },
    square: { side: sq.side, topLeft: { x: sq.cx, y: sq.cy } },
    vanishingPointX: vp,
    vanishingPointInsideCanvas: vp !== null && vp >= 0 && vp <= m.width,
    parallel: m.LSide === m.RSide,
    claims: C.claims(s, canvas),
    result: C.result(),
    finished: null,
    note:
      "The fan is straight lines with equal gaps on each edge; the red square is exactly square and never moves. " +
      "Gaps are integer divisions, so moving a slider by 1 often changes nothing. " +
      "The vanishing point is where neighbouring lines would meet (width * leftGap / (leftGap - rightGap)), or null when the lines are parallel (Diff = 0).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Draw the Perspective Fan for `N` lines (5 to 30) and convergence `Diff` (0 to 400) on a `width` by `height` canvas (default 400 by 300). Returns the left and right gap sizes, where the first and last lines start on each edge, the red square's side and top-left corner, the fan's vanishing point, and whether the square really is a square.",
      args: '{ "N": 24, "Diff": 400, "width": 400, "height": 300 }',
      run: (args) => {
        const C = core();
        const s = C.start({ N: slider(C, args, "N"), Diff: slider(C, args, "Diff") });
        return picture(C, s, { width: dimension(args, "width", C.WIDTH), height: dimension(args, "height", C.HEIGHT) });
      },
    },

    gap_steps: {
      describe:
        "For `N` lines on the default 400 by 300 canvas, list every distinct right-edge gap the integer arithmetic can produce as Convergence goes from 0 to 400, with the smallest Diff that gives it. Shows that the sliders move smoothly but the picture changes only when a division crosses a whole number.",
      args: '{ "N": 25 }',
      run: (args) => {
        const C = core();
        const n = slider(C, args, "N");
        const canvas = { width: C.WIDTH, height: C.HEIGHT };
        const steps: Json[] = [];
        let previous: number | null = null;
        for (let diff = C.DIFF_MIN; diff <= C.DIFF_MAX; diff++) {
          const m = C.metrics({ N: n, Diff: diff }, canvas);
          if (m.RSide !== previous) {
            steps.push({
              diffFrom: diff,
              rightGap: m.RSide,
              vanishingPointX: vanishingPoint(m),
            });
            previous = m.RSide;
          }
        }
        const base = C.metrics({ N: n, Diff: 0 }, canvas);
        return {
          lines: n,
          leftGap: base.LSide,
          steps,
          note: "Each entry holds until the next one. With Diff = 0 the lines are parallel and there is no vanishing point.",
        };
      },
    },
  };
}

/** What the core says about the position the page saved: { N, Diff } sliders. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Perspective Fan state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Perspective Fan position must be an object");
  const C = core();
  const whole = (key: keyof Settings, lo: number, hi: number): number => {
    const v = state[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
      throw new Error(`saved Perspective Fan position: "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
    }
    return v;
  };
  const s: Settings = {
    N: whole("N", C.N_MIN, C.N_MAX),
    Diff: whole("Diff", C.DIFF_MIN, C.DIFF_MAX),
  };
  const m = C.metrics(s, { width: C.WIDTH, height: C.HEIGHT });
  const sq = C.square(s, { width: C.WIDTH, height: C.HEIGHT });
  const vp = vanishingPoint(m);
  return {
    valid: true,
    saved: { N: s.N, Diff: s.Diff },
    lines: m.N,
    convergence: m.Diff,
    leftGap: m.LSide,
    rightGap: m.RSide,
    firstLine: { leftY: m.YL0, rightY: m.YR0 },
    square: { side: sq.side, topLeft: { x: sq.cx, y: sq.cy } },
    vanishingPointX: vp,
    vanishingPointInsideCanvas: vp !== null && vp >= 0 && vp <= m.width,
    parallel: m.LSide === m.RSide,
    claims: C.claims(s, { width: C.WIDTH, height: C.HEIGHT }),
    result: null,
    finished: null,
    note:
      "An illustration with no win or loss: only the two sliders were saved. " +
      "The square is the same size and place at every setting; only the fan behind it changes.",
  };
}
