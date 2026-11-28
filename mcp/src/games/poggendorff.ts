/*
 * run_game_logic actions and saved-position reader for Poggendorff Illusion II.
 *
 * The real core is poggendorff/poggendorff-core.js, copied into
 * src/generated/cores/ at build time. It is a line-by-line port of the applet's
 * init()/Draw()/DrawPara() and its three java.awt.Scrollbars and four checkbox
 * choices: len = round(W*Length/200), hgt = round(W*Thickness/1000),
 * gp = round(W*Gap/1000) and one common slant
 * slope = (H - N*(hgt + gp) - gp) / (W - 2*PAD). Five parallelograms are drawn;
 * choice N (1 green, 2 yellow, 3 red, 4 blue) makes the Nth coloured bar the
 * exact continuation of the white bar's top edge. Rounded corners make the
 * drawn guide drift a little, and Gap sets the vertical margin and spacing,
 * not the horizontal space between the left and right groups. Every number
 * below is measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Slider = "length" | "height" | "gap";
type Range = { min: number; max: number; initial: number; scale: number; label: string };
type State = {
  length: number; height: number; gap: number; n: number;
  showGuide: boolean; explored: boolean;
};
type Bar = {
  name: string; color: string; x: number; y: number; dx: number; dy: number;
  shift: number; points: Pt[];
};
type Geometry = {
  w: number; h: number; len: number; hgt: number; gp: number; slope: number;
  bars: Bar[]; targetX: number; whiteAtTarget: number;
  continuationErrors: number[]; alignedIndex: number;
  chosen: number; chosenBar: Bar; drawnDrift: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; PAD: number;
  RANGES: Record<Slider, Range>;
  N_MIN: number; N_MAX: number; N_INITIAL: number; BARS: number; COLORS: string[];
  jround(x: number): number;
  clamp(v: number, lo: number, hi: number): number;
  pt(x: number, y: number): Pt;
  rawValue(name: Slider, v: unknown): number | null;
  start(options?: Json): State;
  reset(): State;
  setOption(s: State, key: string, value: unknown): State;
  scaled(name: Slider, value: number): number;
  para(name: string, color: string, x: number, y: number, dx: number, dy: number, slope: number): Bar;
  compute(s: State, size?: { width?: number; height?: number }): Geometry;
  describe(s: State): string;
  result(s: State): string | null;
};

const core = (): Core => cores["poggendorff"].PoggendorffCore as unknown as Core;

/* The core keeps full precision; only what is printed is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const point = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const close = (a: Pt, b: Pt, tol = 1e-6): boolean =>
  Number.isFinite(a.x) && Number.isFinite(a.y) &&
  Number.isFinite(b.x) && Number.isFinite(b.y) &&
  Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;

const CONTINUATION_NOTE =
  "The core extends the white bar's top edge as a line of the common slope and compares it with the lower edge of each coloured bar at x = W - PAD - len. Substitution makes the error zero exactly for colour N, and the other three are a whole gap-and-thickness (at least 10 board units) away. The status line names that colour, and Show guide only draws the line; it never moves a bar. That the eye struggles to pick the right one is perception, not a measurement the core can make.";
const DRIFT_NOTE =
  "DrawPara rounds dx*slope to whole pixels, so the drawn white and coloured corners are not quite collinear with the ideal line. The core measures that drift between the drawn white edge's line at the right bars' left end and the chosen bar's drawn lower-left corner. It can be several board units even while the exact continuation error is only floating-point noise; changing N swings the slant and the guide to a different bar.";
const QUIRK_NOTE =
  "The three scrollbars run 10..100 and divide by 200, 1000 and 1000 before Draw() uses them; rawValue and setOption clamp to those ranges and ignore values that are not numbers. The four checkboxes clamp N to 1..4, and any control change marks the illustration explored, which is the only result it has. Gap is the vertical margin above the white bar and the spacing between the right-hand bars; the horizontal space between the groups depends on Length alone. The bytecode defines DrawFatLine() but never calls it, so no separate fat diagonal is drawn: the illusion lives in the five polygons.";
const POSITION_NOTE =
  "Track.state saves the three integer scrollbars, choice N, the guide flag, the core's derived len, hgt, gp and slope, all five four-corner polygons, the chosen bar, the aligned index and the drawn drift. The reader rebuilds the picture from the five control values and re-measures every saved number, so agreement says the saved drawing still matches the current core. The page's claim that the illusion is 'more pronounced' for thin, short bars is about what is seen, not a coordinate.";

function whole(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be an integer between ${lo} and ${hi}, got ${v}`);
  }
  return v;
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A real core state; omitted controls keep the applet's opening values. */
function readSetting(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a plain object");
  const initial = C.start();
  return C.start({
    length: whole(args, "length", initial.length, C.RANGES.length.min, C.RANGES.length.max),
    height: whole(args, "height", initial.height, C.RANGES.height.min, C.RANGES.height.max),
    gap: whole(args, "gap", initial.gap, C.RANGES.gap.min, C.RANGES.gap.max),
    n: whole(args, "n", initial.n, C.N_MIN, C.N_MAX),
    showGuide: readBool(args, "showGuide", initial.showGuide),
  });
}

/** All the measurable facts of one drawn picture, taken from the real core. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  const errors = g.continuationErrors;
  const wrong = errors.filter((_, i) => i !== g.alignedIndex).map(Math.abs);
  return {
    board: { width: g.w, height: g.h, pad: C.PAD },
    sizes: {
      len: g.len, hgt: g.hgt, gp: g.gp, slope: r6(g.slope),
      scaled: {
        length: r6(C.scaled("length", s.length)),
        height: r6(C.scaled("height", s.height)),
        gap: r6(C.scaled("gap", s.gap)),
      },
    },
    bars: g.bars.map((b, i) => ({
      index: i, name: b.name, color: b.color,
      shift: b.shift, x: b.x, y: b.y, dx: b.dx, dy: b.dy,
      points: b.points.map(point),
    })),
    continuation: {
      targetX: g.targetX, whiteAtTarget: r6(g.whiteAtTarget),
      errors: errors.map(r6),
      // alignedIndex is 0..3 over the four coloured bars; bars[0] is white.
      alignedIndex: g.alignedIndex, alignedBar: g.bars[g.alignedIndex + 1].name,
      chosen: g.chosen, chosenBar: g.chosenBar.name,
      exact: Math.abs(errors[g.alignedIndex]) < 1e-9,
      closestWrongBarAtLeast: r6(Math.min(...wrong)),
    },
    drawn: {
      whiteShift: g.bars[0].shift,
      whiteSlope: r6(g.bars[0].shift / g.len),
      drift: r6(g.drawnDrift),
    },
    description: C.describe(s),
  };
}

function savedBars(state: Json): Pt[][] {
  const raw = state.bars;
  if (!Array.isArray(raw) || raw.length !== 5) {
    throw new Error(`state field "bars" must be five four-corner polygons, got ${JSON.stringify(raw)}`);
  }
  return raw.map((corners, i) => {
    if (!Array.isArray(corners) || corners.length !== 4) {
      throw new Error(`state field "bars"[${i}] must have four corners`);
    }
    return corners.map((corner, j) => {
      if (!isPlain(corner)) {
        throw new Error(`state field "bars"[${i}][${j}] must be { x, y }`);
      }
      return { x: num(corner, "x"), y: num(corner, "y") };
    });
  });
}

export function actions(): GameActions {
  return {
    which_bar_continues: {
      describe:
        "For Poggendorff's three scrollbars (Length 10..100 default 50, Thickness/height 10..100 default 30, Gap 10..100 default 30), choice n 1..4 default 2 and optional showGuide, re-draw the five bars with the real core and report which coloured bar is the exact continuation of the white bar's top edge. It lists the four continuation errors, the core's chosen colour and its status line; 1 is green, 2 yellow, 3 red, 4 blue. The eye's difficulty is perception, not a coordinate the core can measure.",
      args: '{"length":52,"height":30,"gap":30,"n":2,"showGuide":true}',
      run: (args) => {
        const C = core();
        const s = readSetting(C, args);
        const m = measure(C, s);
        return {
          settings: { length: s.length, height: s.height, gap: s.gap, n: s.n, showGuide: s.showGuide },
          sizes: m.sizes,
          continuation: m.continuation,
          bars: m.bars.map((b) => ({ name: b.name, y: b.y, points: b.points })),
          description: m.description,
          note: CONTINUATION_NOTE,
        };
      },
    },

    slope_and_drift: {
      describe:
        "Rebuild Draw()'s three rounded sizes and the common slant (H - N*(hgt + gp) - gp)/(W - 2*PAD), then sweep all four choices at the same scrollbars to show how the guide swings to green, yellow, red or blue. For each choice it reports the exact continuation error and the drift between the line through the rounded white corners and the chosen bar's rounded lower-left corner, so the exact geometry can be told apart from the drawn pixels. Out-of-range scrollbars or a non-boolean showGuide are rejected.",
      args: '{"length":50,"height":30,"gap":30,"n":2}',
      run: (args) => {
        const C = core();
        const s = readSetting(C, args);
        const g = C.compute(s);
        const m = measure(C, s);
        const sweep = [1, 2, 3, 4].map((n) => {
          const cs = C.start({ length: s.length, height: s.height, gap: s.gap, n, showGuide: s.showGuide });
          const cg = C.compute(cs);
          return {
            choice: n, bar: cg.chosenBar.name,
            slope: r6(cg.slope),
            exactError: r6(cg.continuationErrors[n - 1]),
            whiteShift: cg.bars[0].shift,
            drawnDrift: r6(cg.drawnDrift),
          };
        });
        return {
          settings: { length: s.length, height: s.height, gap: s.gap, n: s.n, showGuide: s.showGuide },
          formula: {
            expression: "(H - N*(hgt + gp) - gp) / (W - 2*PAD)",
            evaluated: `(${g.h} - ${s.n}*(${g.hgt} + ${g.gp}) - ${g.gp}) / (${g.w} - ${2 * C.PAD}) = ${r6(g.slope)}`,
          },
          sizes: m.sizes,
          drawn: m.drawn,
          sweep,
          note: DRIFT_NOTE,
        };
      },
    },

    controls_and_quirks: {
      describe:
        "Report the applet's three Java scrollbar ranges and scales, the four-choice group, and how rawValue and setOption clamp out-of-range values and ignore non-numbers; a control change is the illustration's only result, 'done'. A Gap sweep shows that it changes the vertical margin and the spacing between the right-hand bars while the horizontal space between the left and right groups stays fixed by Length. The bytecode's unused DrawFatLine() means no separate fat diagonal is drawn — only the five polygons.",
      args: '{"length":10,"height":10,"gap":10,"n":1}',
      run: (args) => {
        const C = core();
        const s = readSetting(C, args);
        const gapSweep = [C.RANGES.gap.min, C.RANGES.gap.max].map((gap) => {
          const gs = C.start({ length: s.length, height: s.height, gap, n: s.n, showGuide: s.showGuide });
          const gg = C.compute(gs);
          return {
            gap,
            verticalMargin: gg.gp,
            spacingBetweenRightBars: gg.gp + gg.hgt,
            horizontalSpaceBetweenGroups: r6(gg.targetX - gg.bars[0].points[3].x),
            rightBarTopYs: gg.bars.slice(1).map((b) => b.y),
            slope: r6(gg.slope),
          };
        });
        const fresh = C.start();
        const changed = C.setOption(fresh, "length", 9999);
        return {
          ranges: C.RANGES,
          choices: { min: C.N_MIN, max: C.N_MAX, initial: C.N_INITIAL, colors: C.COLORS },
          scaled: {
            length: r6(C.scaled("length", s.length)),
            height: r6(C.scaled("height", s.height)),
            gap: r6(C.scaled("gap", s.gap)),
          },
          rawValue: {
            lengthAboveMax: C.rawValue("length", C.RANGES.length.max + 1),
            heightBelowMin: C.rawValue("height", C.RANGES.height.min - 1),
            gapNotANumber: C.rawValue("gap", "abc"),
            lengthMissing: C.rawValue("length", null),
          },
          setOption: {
            lengthAboveMax: changed.length,
            nBelowMin: C.setOption(fresh, "n", 0).n,
            guideToggled: C.setOption(fresh, "showGuide", true).showGuide,
            unknownKeyIsIgnored: C.setOption(fresh, "nonesuch", true) === fresh,
            resultBefore: C.result(fresh),
            resultAfterChange: C.result(changed),
          },
          gapSweep,
          note: QUIRK_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poggendorff state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be a plain object");
  const C = core();
  const s = readSetting(C, state);
  const g = C.compute(s);
  const m = measure(C, s);
  const corners = savedBars(state);
  const rawSlope = num(state, "slope");
  const rawDrift = num(state, "drawnDrift");
  const savedLen = num(state, "len");
  const savedHgt = num(state, "hgt");
  const savedGp = num(state, "gp");
  const savedChosen = num(state, "chosen");
  const savedAligned = num(state, "alignedIndex");
  const pointsMatch = corners.every((row, i) => row.every((p, j) => close(p, g.bars[i].points[j])));
  const allMatch =
    savedLen === g.len && savedHgt === g.hgt && savedGp === g.gp &&
    Math.abs(rawSlope - g.slope) <= 1e-9 && pointsMatch &&
    savedChosen === g.chosen && savedAligned === g.alignedIndex &&
    Math.abs(rawDrift - g.drawnDrift) <= 1e-9;
  return {
    stateVersion,
    // The fields the page's render() handed to Track.state.
    length: s.length, height: s.height, gap: s.gap, n: s.n, showGuide: s.showGuide,
    len: savedLen, hgt: savedHgt, gp: savedGp, slope: r6(rawSlope),
    bars: corners.map((row) => row.map(point)),
    chosen: savedChosen, alignedIndex: savedAligned, drawnDrift: r6(rawDrift),
    agreement: {
      lenMatchesCore: savedLen === g.len,
      hgtMatchesCore: savedHgt === g.hgt,
      gpMatchesCore: savedGp === g.gp,
      slopeMatchesCore: Math.abs(rawSlope - g.slope) <= 1e-9,
      barsMatchCore: pointsMatch,
      chosenMatchesCore: savedChosen === g.chosen,
      alignedIndexMatchesCore: savedAligned === g.alignedIndex,
      drawnDriftMatchesCore: Math.abs(rawDrift - g.drawnDrift) <= 1e-9,
      allMatch,
    },
    reading: { ...m, note: POSITION_NOTE },
  };
}
