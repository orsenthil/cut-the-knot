/*
 * run_game_logic actions and saved-position reader for Ponzo.
 *
 * The real core is ponzo/ponzo-core.js, copied into src/generated/cores/ at
 * build time. It is a line-by-line port of PonzoCanvas.reset()/Draw() and the
 * five java.awt.Scrollbars: a fan of straight guide lines on a 400 x 328
 * board, and two red rectangles painted from the same barW and barH. Every
 * drawing number is a Java int, so division truncates towards zero. The page
 * saves the two rectangles' *centres* (not the core's dx/dy offsets) with
 * Track.state; this reader turns them back into offsets with core.offsetFor
 * before rebuilding the picture. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Offset = { dx: number; dy: number };
type Rect = { x: number; y: number; w: number; h: number };
type Slider = "N" | "Diff" | "W" | "H" | "Gap";
type State = Record<Slider, number> & {
  left: Offset;
  right: Offset;
  moves: number;
  explored: boolean;
};
type Range = { min: number; max: number; initial: number; label: string };
type Bases = Rect & {
  barW: number; gap: number; barH: number; x: number; y: number;
  w: number; h: number; left: Rect; right: Rect;
};
type Compute = Bases & {
  N: number;
  LSide: number; YL0: number; RSide: number; YR0: number;
  rails: { a: Pt; b: Pt }[];
  left: Rect & Offset; right: Rect & Offset;
  leftCenter: Pt; rightCenter: Pt;
  vanish: Pt | null;
  spacingLeft: number; spacingRight: number;
  sameSize: boolean;
  apparentLeft: number; apparentRight: number;
};

interface Core {
  WIDTH: number; HEIGHT: number; PANEL_HEIGHT: number;
  OPTIONS: Record<Slider, Range>;
  OPTION_NAMES: Slider[];
  BLOCKS: string[];
  idiv(a: number, b: number): number;
  clampOption(name: Slider, value: unknown): number | null;
  start(options?: Json): State;
  reset(state: State): State;
  baseRects(state: State): Bases;
  compute(state: State): Compute;
  clampCenter(state: State, name: string, point: Pt): Pt | null;
  offsetFor(state: State, name: string, point: Pt): Offset | null;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  describe(state: State): string;
}

const core = (): Core => cores["ponzo"].PonzoCore as unknown as Core;

/* Only what is printed is rounded; the core keeps the full numbers. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const ptOut = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const rectOut = (r: Rect) => ({ x: r6(r.x), y: r6(r.y), w: r6(r.w), h: r6(r.h) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const knobs = (s: State) => ({
  N: s.N, Diff: s.Diff, W: s.W, H: s.H, Gap: s.Gap,
});

const EQUAL_NOTE =
  "PonzoCanvas.Draw paints both blocks with the same barW and barH: the right rectangle is only shifted by barW + gap. Dragging a block changes its centre and never its size, and Java's truncating division can make barW or barH 0 but cannot make the two rectangles differ. At W = H = Gap = 100 both are 400 by 328 and overhang the board, a faithful quirk of the applet's scrollbar ranges.";
const FAN_NOTE =
  "Guide line i runs from (0, YL0 + LSide*i) to (400, YR0 + RSide*i), with LSide = idiv(idiv(3*328, 2), N-1) and RSide = idiv(idiv(3*328, 2) - Diff, N-1). Where LSide = RSide the fan is parallel and there is no vanishing point; otherwise the outer lines meet at (400*LSide/(LSide-RSide), YL0 + (YR0-YL0)*LSide/(LSide-RSide)). Vertical spacing at column x is LSide + x*(RSide-LSide)/400. The apparent numbers are a simple qualitative depth cue (width divided by spacing), not a claim about any viewer's perception.";
const INT_NOTE =
  "Every drawing quantity in the applet is an int: a/b is Math.trunc(a/b), never floor and never rounded. The scrollbars clamp first to their own integer ranges and refuse non-numbers, so 3.6 on Guide lines becomes 5 and a text value is refused. The block sizes are therefore sometimes a little smaller than the slider's percentage suggests.";

/** A finite point as { x, y } or [x, y]. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = num(v, "x");
    y = num(v, "y");
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** One scrollbar value, checked against the applet's own integer range. */
function sliderArg(C: Core, args: Json, key: Slider, required: boolean): number {
  const v = required ? num(args, key) : num(args, key, C.OPTIONS[key].initial);
  const { min, max } = C.OPTIONS[key];
  if (!Number.isInteger(v) || v < min || v > max) {
    throw new Error(`argument "${key}" must be an integer in ${min}..${max}, got ${v}`);
  }
  return v;
}

/** A real core state. Omitted sliders and centres take the applet's own values. */
function readState(C: Core, args: Json, requiredCentres = false): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of sliders and block centres");
  const opts: Json = {};
  for (const key of C.OPTION_NAMES) opts[key] = sliderArg(C, args, key, requiredCentres);
  const s = C.start(opts);
  const g = C.compute(s);
  const left = pointArg(args, "left", requiredCentres ? undefined : g.leftCenter);
  const right = pointArg(args, "right", requiredCentres ? undefined : g.rightCenter);
  const lo = C.offsetFor(s, "left", left);
  const ro = C.offsetFor(s, "right", right);
  if (!lo || !ro) throw new Error("the saved block centres could not be rebuilt as core offsets");
  const moves = requiredCentres ? num(args, "moves") : num(args, "moves", 0);
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${moves}`);
  }
  if (args.explored !== undefined && typeof args.explored !== "boolean") {
    throw new Error('argument "explored" must be true or false');
  }
  return { ...s, left: lo, right: ro, moves, explored: args.explored === true };
}

/** Everything the core can measure about one picture, rounded for printing. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    rails: { count: g.N, LSide: g.LSide, YL0: g.YL0, RSide: g.RSide, YR0: g.YR0 },
    bars: { barW: g.barW, barH: g.barH, gap: g.gap, x: g.x, y: g.y },
    blocks: {
      left: { ...rectOut(g.left), dx: g.left.dx, dy: g.left.dy, center: ptOut(g.leftCenter) },
      right: { ...rectOut(g.right), dx: g.right.dx, dy: g.right.dy, center: ptOut(g.rightCenter) },
      sameSize: g.sameSize,
    },
    vanish: ptOut(g.vanish),
    spacing: { left: r6(g.spacingLeft), right: r6(g.spacingRight) },
    apparent: { left: r6(g.apparentLeft), right: r6(g.apparentRight) },
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"N":25,"Diff":400,"W":2,"H":60,"Gap":30,' +
  '"left":{"x":139,"y":164},"right":{"x":264,"y":164},"moves":1}';

export function actions(): GameActions {
  return {
    equal_blocks: {
      describe:
        "Rebuild the two red blocks at the five applet sliders (N, Diff, W, H, Gap) and optional block centres as {x, y} or [x, y], and report their exact integer sizes and centres. Then sweep W, H and Gap over 0, 1, 2, 25, 50, 99 and 100 at the chosen settings: the real core paints both rectangles with the same barW and barH every time, including the extreme where both blocks overhang the board. Bad sliders or points are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const levels = [0, 1, 2, 25, 50, 99, 100];
        let settings = 0;
        let unequal = 0;
        for (const W of levels) {
          for (const H of levels) {
            for (const Gap of levels) {
              const b = C.baseRects(C.start({ ...knobs(s), W, H, Gap }));
              settings++;
              if (b.left.w !== b.right.w || b.left.h !== b.right.h) unequal++;
            }
          }
        }
        const huge = C.baseRects(C.start({ ...knobs(s), W: 100, H: 100, Gap: 100 }));
        const tiny = C.baseRects(C.start({ ...knobs(s), W: 0, H: 0, Gap: 0 }));
        return {
          settings: knobs(s),
          picture: reading(C, s),
          sweep: {
            widthHeightGapLevels: levels,
            settings,
            unequalPairs: unequal,
            alwaysSameSize: unequal === 0,
          },
          extremes: {
            max: { barW: huge.barW, barH: huge.barH, x: huge.x, y: huge.y, overhangs: huge.left.x < 0 },
            zero: { barW: tiny.barW, barH: tiny.barH, x: tiny.x, y: tiny.y },
          },
          note: EQUAL_NOTE,
        };
      },
    },

    fan_and_vanishing_point: {
      describe:
        "Measure the guide-line fan at the five applet sliders with the real core: the left and right steps (LSide, RSide), the two starting offsets, the vanishing point where the outer lines meet, and the line spacing at each block's centre. It also sweeps every Line spread value to find where the fan is parallel (no vanishing point) and contrasts that with the opening converging fan, including the equal apparent widths at Diff = 0.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const parallel: number[] = [];
        for (let Diff = C.OPTIONS.Diff.min; Diff <= C.OPTIONS.Diff.max; Diff++) {
          const t = C.move(s, { type: "option", name: "Diff", value: Diff });
          if (t && C.compute(t).vanish === null) parallel.push(Diff);
        }
        const flat = C.move(s, { type: "option", name: "Diff", value: 0 });
        const fg = flat ? C.compute(flat) : g;
        return {
          settings: knobs(s),
          rails: { count: g.N, LSide: g.LSide, YL0: g.YL0, RSide: g.RSide, YR0: g.YR0 },
          centers: { left: ptOut(g.leftCenter), right: ptOut(g.rightCenter) },
          vanishingPoint: ptOut(g.vanish),
          spacing: { left: r6(g.spacingLeft), right: r6(g.spacingRight) },
          apparent: { left: r6(g.apparentLeft), right: r6(g.apparentRight) },
          converging: g.vanish !== null,
          parallelLineSpreads: {
            count: parallel.length,
            first: parallel[0] ?? null,
            last: parallel[parallel.length - 1] ?? null,
            values: parallel,
          },
          atDiffZero: {
            LSide: fg.LSide,
            RSide: fg.RSide,
            vanishingPoint: ptOut(fg.vanish),
            spacingLeft: r6(fg.spacingLeft),
            spacingRight: r6(fg.spacingRight),
            apparentLeft: r6(fg.apparentLeft),
            apparentRight: r6(fg.apparentRight),
            equalApparent: fg.apparentLeft === fg.apparentRight,
          },
          status: C.describe(s),
          note: FAN_NOTE,
        };
      },
    },

    integer_division: {
      describe:
        "Show the applet's int arithmetic, step by step, at the chosen sliders: the exact numerator/denominator beside the core's truncating idiv for the rail steps, bar width, gap, bar height and both block positions. Also shows how the five scrollbars clamp and round a dragged value, and a small W = H = Gap = 1 picture where truncation visibly loses fractions. Bad slider values are rejected.",
      args: '{"N":25,"Diff":400,"W":2,"H":60,"Gap":30}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const b = C.baseRects(s);
        const halfHeight = C.idiv(3 * C.HEIGHT, 2);
        const steps: { quantity: string; numerator: number; denominator: number; exact: number; javaInt: number; coreValue: number }[] = [
          { quantity: "LSide", numerator: halfHeight, denominator: s.N - 1, exact: halfHeight / (s.N - 1), javaInt: C.idiv(halfHeight, s.N - 1), coreValue: C.compute(s).LSide },
          { quantity: "RSide", numerator: halfHeight - s.Diff, denominator: s.N - 1, exact: (halfHeight - s.Diff) / (s.N - 1), javaInt: C.idiv(halfHeight - s.Diff, s.N - 1), coreValue: C.compute(s).RSide },
          { quantity: "barW", numerator: C.WIDTH * s.W, denominator: 100, exact: C.WIDTH * s.W / 100, javaInt: C.idiv(C.WIDTH * s.W, 100), coreValue: b.barW },
          { quantity: "gap", numerator: C.WIDTH * s.Gap, denominator: 100, exact: C.WIDTH * s.Gap / 100, javaInt: C.idiv(C.WIDTH * s.Gap, 100), coreValue: b.gap },
          { quantity: "barH", numerator: C.HEIGHT * s.H, denominator: 100, exact: C.HEIGHT * s.H / 100, javaInt: C.idiv(C.HEIGHT * s.H, 100), coreValue: b.barH },
          { quantity: "x", numerator: C.WIDTH - 2 * b.barW - b.gap, denominator: 2, exact: (C.WIDTH - 2 * b.barW - b.gap) / 2, javaInt: C.idiv(C.WIDTH - 2 * b.barW - b.gap, 2), coreValue: b.x },
          { quantity: "y", numerator: C.HEIGHT - b.barH, denominator: 2, exact: (C.HEIGHT - b.barH) / 2, javaInt: C.idiv(C.HEIGHT - b.barH, 2), coreValue: b.y },
        ];
        const clamped = [
          { name: "N", given: 3.6, value: C.clampOption("N", 3.6) },
          { name: "Diff", given: 10000, value: C.clampOption("Diff", 10000) },
          { name: "W", given: -5, value: C.clampOption("W", -5) },
          { name: "H", given: "42", value: C.clampOption("H", "42") },
          { name: "Gap", given: "not a number", value: C.clampOption("Gap", "not a number") },
        ];
        const small = C.baseRects(C.start({ ...knobs(s), W: 1, H: 1, Gap: 1 }));
        return {
          settings: knobs(s),
          steps: steps.map((v) => ({ ...v, exact: r6(v.exact), matchesCore: v.javaInt === v.coreValue })),
          scrollbars: clamped,
          smallPicture: {
            W: 1, H: 1, Gap: 1,
            barW: small.barW, barH: small.barH, gap: small.gap, x: small.x, y: small.y,
            exactBarH: r6(C.HEIGHT / 100),
          },
          note: INT_NOTE,
        };
      },
    },

    move_a_block: {
      describe:
        "Move one of the two red blocks to a wanted centre {x, y} or [x, y] with the real core, after setting the five sliders if wanted. Reports the offset the core chose, the centre it actually used after clamping to the board, the moved count, the finished status and the equal block sizes before and after. Reset then restores the opening sliders and both opening centres.",
      args:
        '{"N":25,"Diff":400,"W":2,"H":60,"Gap":30,' +
        '"left":{"x":139,"y":164},"right":{"x":264,"y":164},' +
        '"handle":"left","to":{"x":200,"y":120}}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const handle = args.handle;
        if (typeof handle !== "string" || !C.BLOCKS.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${C.BLOCKS.join(", ")}`);
        }
        const s = readState(C, args);
        const to = pointArg(args, "to");
        const next = C.move(s, { type: "block", name: handle, point: to });
        if (!next) throw new Error("the core refused that block position");
        const before = C.compute(s);
        const after = C.compute(next);
        const centreKey = handle === "left" ? "leftCenter" : "rightCenter";
        const actual = after[centreKey];
        const reset = C.reset(next);
        const side: "left" | "right" = handle === "left" ? "left" : "right";
        return {
          handle,
          requestedCenter: ptOut(to),
          before: { center: ptOut(before[centreKey]), offset: { ...s[side] }, size: { w: before[side].w, h: before[side].h } },
          after: { center: ptOut(actual), offset: next[side], size: { w: after[side].w, h: after[side].h } },
          clampedToBoard: actual.x !== to.x || actual.y !== to.y,
          moves: next.moves,
          explored: next.explored,
          result: C.result(next),
          sameSize: after.sameSize,
          status: C.describe(next),
          reset: {
            settings: knobs(reset),
            left: ptOut(C.compute(reset).leftCenter),
            right: ptOut(C.compute(reset).rightCenter),
            moves: reset.moves,
            result: C.result(reset),
          },
          note:
            "A drag asks the core for an offset from the applet's own block position; clampCenter keeps the rectangle's centre on the 400 by 328 board. The two fillRect calls still use one barW and one barH, so the moved block keeps its size and the picture is finished after the first change.",
        };
      },
    },
  };
}

/** Echo Track.state's fields, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Ponzo state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Ponzo position must be an object");
  const C = core();
  const s = readState(C, state, true); // sliders, both centres and moves are required
  const g = C.compute(s);
  const savedLeft = ptOut(pointArg(state, "left"));
  const savedRight = ptOut(pointArg(state, "right"));
  return {
    stateVersion,
    saved: {
      ...knobs(s),
      left: savedLeft,
      right: savedRight,
      moves: Math.trunc(num(state, "moves")),
    },
    reading: {
      ...reading(C, s),
      offsets: { left: { ...s.left }, right: { ...s.right } },
      rebuiltCenters: { left: ptOut(g.leftCenter), right: ptOut(g.rightCenter) },
      matchesSavedCentres:
        !!savedLeft && !!savedRight &&
        Math.abs(savedLeft.x - g.leftCenter.x) < 1e-6 &&
        Math.abs(savedLeft.y - g.leftCenter.y) < 1e-6 &&
        Math.abs(savedRight.x - g.rightCenter.x) < 1e-6 &&
        Math.abs(savedRight.y - g.rightCenter.y) < 1e-6,
      resultIfExplored: C.result({ ...s, explored: true }),
      status: C.describe(s),
      note:
        "Track.state saved the five slider values, the two blocks' centres and the move count. The page never saves the core's dx/dy offsets or its explored flag, so this reader converts each centre to an offset with the core's offsetFor; rebuilding from those values reproduces the two equal rectangles and the same guide-line fan. " +
        `${EQUAL_NOTE} ${FAN_NOTE}`,
    },
  };
}
