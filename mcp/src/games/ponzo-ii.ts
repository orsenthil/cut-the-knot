/*
 * run_game_logic actions and saved-position reader for Ponzo II.
 *
 * The real core is ponzo-ii/ponzo-ii-core.js, copied into src/generated/cores/
 * at build time. It is a line-by-line port of PonzoIICanvas.Draw(),
 * DrawFatLine() and the four java.awt.Scrollbars: a row of equal red circles
 * on one horizontal line, with fat V strokes leaning across them. The page
 * saves the core's own plain state with Track.state, so this reader only has
 * to rebuild it with core.start and ask the core to measure the picture again.
 * See _shared.ts for the module shape and docs/contracts.md section 4.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Knob = "N" | "r" | "A" | "E";
type Pt = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
type Range = {
  min: number; max: number; initial: number;
  visible: number; rawMax: number; label: string;
};
type State = { moves: number; explored: boolean } & Record<Knob, number>;
type Circle = {
  i: number; x: number; y: number; radius: number; inner: number;
  outerBox: Box; innerBox: Box;
};
type Segment = { a: Pt; b: Pt };
type VShape = { i: number; j: number; x: number; y: number; left: Segment; right: Segment };
type Compute = {
  w: number; h: number; N: number; r: number; A: number; E: number;
  R: number; x0: number; ymid: number; inner: number; count: number;
  circles: Circle[]; vs: VShape[]; aligned: boolean; equalRadii: boolean;
};

interface Core {
  APPLET_WIDTH: number; APPLET_HEIGHT: number; PANEL_HEIGHT: number; IMPRINT_HEIGHT: number;
  WIDTH: number; HEIGHT: number;
  OPTIONS: Record<Knob, Range>;
  OPTION_NAMES: Knob[];
  idiv(a: number, b: number): number;
  jround(x: number): number;
  clampOption(name: Knob, value: unknown): number | null;
  start(options?: Json): State;
  compute(state: State, size?: { width?: number; height?: number }): Compute;
  fatStrokes(g: Compute): number[][];
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  reset(state: State): State;
  result(state: State): string | null;
  describe(state: State): string;
}

const core = (): Core => cores["ponzo-ii"].PonzoIICore as unknown as Core;

/* The core's drawing numbers are Java ints; only derived ratios get rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const knobs = (s: State) => ({ N: s.N, r: s.r, A: s.A, E: s.E });
const computeAt = (C: Core, s: State, patch: Partial<State>): Compute => C.compute({ ...s, ...patch });
const ptOut = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });

const ALIGN_NOTE =
  "Draw() sets R = Math.round(w / (3N + 1)), x0 = trunc((w - R(3N + 1)) / 2) and paints circle i at x0 + R + 3iR, trunc(h / 2). The y coordinate mentions neither i nor a scrollbar, so every centre is on the same integer line and every circle uses one R and one inner radius. The V lean and thickness only change the surrounding strokes, never the row; whether the row looks aligned is a question about perception, not geometry.";
const SCROLLBAR_NOTE =
  "PonzoIIPanel constructs Scrollbar(0, value, visible, minimum, maximum) as (0,5,1,3,10), (0,10,10,5,110), (0,10,10,0,50) and (0,2,2,1,11). AWT stops the reachable value at maximum minus visible, which is why the ranges end at 9, 100, 40 and 9. clampOption rounds a finite number and clamps it into that range, but returns null for a missing, empty or non-numeric value; move() refuses those nulls and counts every accepted change as one move, while reset() restores the opening values.";
const QUIRK_NOTE =
  "The V loop runs to N when N is odd and to N+1 when N is even, so an even circle count draws one extra V to the right of the last circle. At N = 7 or 9 the rounding of R makes x0 negative, so the leftmost circle hangs slightly off the 500-wide board. Draw() makes two V entries (one above, one below) per i, each with two arms, and DrawFatLine copies each arm at k = 1-E through E-1 twice, giving 4(2E-1) strokes per V entry and a thickening that is not symmetric about the original line.";

/** One optional slider, checked against the applet's own reachable range. */
function sliderArg(C: Core, args: Json, key: Knob): number {
  const range = C.OPTIONS[key];
  const v = num(args, key, range.initial);
  if (!Number.isInteger(v) || v < range.min || v > range.max) {
    throw new Error(`argument "${key}" must be an integer in ${range.min}..${range.max}, got ${v}`);
  }
  return v;
}

/** A real core state. Omitted sliders take the applet's opening values. */
function readState(C: Core, args: Json, saved = false): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of slider values");
  const opts: Json = {};
  for (const key of C.OPTION_NAMES) opts[key] = sliderArg(C, args, key);
  if (saved) {
    const moves = num(args, "moves");
    if (!Number.isInteger(moves) || moves < 0) {
      throw new Error(`argument "moves" must be a non-negative integer, got ${moves}`);
    }
    if (typeof args.explored !== "boolean") {
      throw new Error('argument "explored" must be true or false');
    }
    opts.moves = moves;
    opts.explored = args.explored;
  }
  return C.start(opts);
}

export function actions(): GameActions {
  return {
    aligned_equal_circles: {
      describe:
        "Rebuild the row of circles with the real core at the four applet sliders N, r, A and E (all optional; opening values 5, 10, 10, 2) and report every centre, the common radius and the inner spot. Then sweep all 7 x 96 x 41 x 9 = 247,968 reachable slider settings to check the page's claim that the circles are always on one line and always equal; bad sliders are rejected.",
      args: '{"N":5,"r":10,"A":10,"E":2}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const { N, r, A, E } = C.OPTIONS;
        let settings = 0;
        let unaligned = 0;
        let unequal = 0;
        let firstFailure: Json | null = null;
        for (let n = N.min; n <= N.max; n++) {
          for (let ring = r.min; ring <= r.max; ring++) {
            for (let lean = A.min; lean <= A.max; lean++) {
              for (let thickness = E.min; thickness <= E.max; thickness++) {
                const q = C.compute({ ...s, N: n, r: ring, A: lean, E: thickness });
                settings++;
                if (!q.aligned) unaligned++;
                if (!q.equalRadii) unequal++;
                if (!firstFailure && (!q.aligned || !q.equalRadii)) {
                  firstFailure = { N: n, r: ring, A: lean, E: thickness };
                }
              }
            }
          }
        }
        return {
          settings: knobs(s),
          board: { width: g.w, height: g.h },
          geometry: { R: g.R, x0: g.x0, ymid: g.ymid, inner: g.inner },
          circles: g.circles.map((c) => ({
            i: c.i, x: c.x, y: c.y, radius: c.radius, inner: c.inner,
            outerBox: c.outerBox,
          })),
          checks: {
            aligned: g.aligned,
            equalRadii: g.equalRadii,
            distinctCentreYs: Array.from(new Set(g.circles.map((c) => c.y))),
            distinctRadii: Array.from(new Set(g.circles.map((c) => c.radius))),
          },
          sweep: {
            settings, unalignedSettings: unaligned, unequalSettings: unequal,
            alignedEverywhere: unaligned === 0, equalRadiiEverywhere: unequal === 0,
            firstFailure,
          },
          note: ALIGN_NOTE,
        };
      },
    },

    scrollbar_ranges: {
      describe:
        "Report the four applet scrollbars with their raw maxima, visible amounts and reachable integer ranges, then feed the named slider's core clampOption the given values, including low, high, fractional, textual and empty ones. It also shows that move() refuses a non-numeric value but clamps an out-of-range number, and that reset() puts all four sliders back at the opening values.",
      args: '{"name":"r","values":[4,5,10.5,100,101,"42",null,""]}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const name = args.name;
        if (typeof name !== "string" || !C.OPTION_NAMES.includes(name as Knob)) {
          throw new Error(`argument "name" must be one of ${C.OPTION_NAMES.join(", ")}`);
        }
        const key = name as Knob;
        if (!Array.isArray(args.values)) throw new Error('argument "values" must be an array');
        const ranges = C.OPTION_NAMES.map((k) => {
          const range = C.OPTIONS[k];
          return {
            name: k, label: range.label, min: range.min, max: range.max,
            initial: range.initial, visible: range.visible, rawMax: range.rawMax,
            maxIsRawMaxMinusVisible: range.max === range.rawMax - range.visible,
          };
        });
        const clamped = args.values.map((given) => ({ given, clamped: C.clampOption(key, given) }));
        const { min, max } = C.OPTIONS[key];
        const s = C.start({ [key]: Math.floor((min + max) / 2) });
        const moved = C.move(s, { type: "option", name: key, value: max + 50 });
        const refused = C.move(s, { type: "option", name: key, value: "not a number" });
        const reset = moved ? C.reset(moved) : null;
        return {
          ranges,
          clamped,
          move: {
            askedFor: max + 50,
            got: moved ? moved[key] : null,
            moves: moved?.moves ?? null,
            explored: moved?.explored ?? null,
            result: moved ? C.result(moved) : null,
          },
          refusedNonNumeric: refused === null,
          reset: reset ? { ...knobs(reset), moves: reset.moves, explored: reset.explored } : null,
          note: SCROLLBAR_NOTE,
        };
      },
    },

    v_shapes_and_quirks: {
      describe:
        "Count the V shapes the real core draws as N runs through its full range: odd N draws N and even N draws N+1, leaving an extra V to the right of the last circle. It reports the last V's centre and right arm against the 500-wide canvas, the leftmost circle's overhang at N = 7 and 9, and the exact fat-line stroke count at each thickness E.",
      args: '{"r":10,"A":10,"E":2}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const sweep = [];
        for (let n = C.OPTIONS.N.min; n <= C.OPTIONS.N.max; n++) {
          const q = computeAt(C, s, { N: n });
          const last = q.vs[q.vs.length - 1];
          const strokes = C.fatStrokes(q).length;
          sweep.push({
            N: n,
            circles: q.circles.length,
            vCount: q.count,
            oneExtraV: q.count === n + 1,
            leftmostOuterX: q.circles[0].outerBox.x,
            overhangsLeft: q.circles[0].outerBox.x < 0,
            lastVCenterX: last.x,
            lastVRightArmX: last.right.b.x,
            overhangsRight: last.right.b.x > C.WIDTH,
            strokes,
            strokesMatchFormula: strokes === q.vs.length * 4 * (2 * q.E - 1),
          });
        }
        const ks = Array.from({ length: 2 * g.E - 1 }, (_, i) => 1 - g.E + i);
        const sample = C.fatStrokes(g).slice(0, 4).map((p) => p.map((v) => r6(v)));
        return {
          settings: knobs(s),
          board: { width: C.WIDTH, height: C.HEIGHT },
          vCount: g.count,
          lastVCenterX: g.vs[g.vs.length - 1].x,
          lastVRightArmX: g.vs[g.vs.length - 1].right.b.x,
          strokeOffsets: ks,
          firstFatStrokes: sample,
          totalStrokes: C.fatStrokes(g).length,
          sweep,
          note: QUIRK_NOTE,
        };
      },
    },
  };
}

/** Echo Track.state's fields, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Ponzo II state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Ponzo II position must be an object");
  const C = core();
  const s = readState(C, state, true);
  const g = C.compute(s);
  const last = g.vs[g.vs.length - 1];
  return {
    stateVersion,
    saved: { ...knobs(s), moves: s.moves, explored: s.explored },
    reading: {
      board: { width: g.w, height: g.h },
      circles: {
        count: g.circles.length,
        centers: g.circles.map((c) => ptOut({ x: c.x, y: c.y })),
        radius: g.R,
        innerRadius: g.inner,
        x0: g.x0,
        ymid: g.ymid,
        aligned: g.aligned,
        equalRadii: g.equalRadii,
      },
      vShapes: {
        count: g.count,
        extraVForEvenN: g.count === g.N + 1,
        lastVCenterX: last.x,
        lastVRightArmX: last.right.b.x,
        overhangsLeft: g.circles[0].outerBox.x < 0,
      },
      fatStrokes: C.fatStrokes(g).length,
      status: C.describe(s),
      result: C.result(s),
      note:
        "Track.state saved the four slider values, the move count and the explored flag; the page saves no geometry, so this reader rebuilds the picture with the core's own start() and compute(). " +
        `${ALIGN_NOTE} ${QUIRK_NOTE}`,
    },
  };
}
