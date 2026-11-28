/*
 * run_game_logic actions and saved-position reader for Parallelogram Illusion.
 *
 * The real core is parallelogram-illusion/parallelogram-illusion-core.js,
 * copied into src/generated/cores/ at build time. It is a line-by-line port of
 * the applet's ComputePoints, GetParallelTo and Intersect: three scrollbars
 * (Shift, Width, Height) set dx, side and drop in a 500 x 350 board, B and C
 * sit at the same height, E sits above the midpoint of BC, and F comes from a
 * 100-fold parallel and an intersection with a |det| < 1 NaN guard. Every
 * number below is measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Slider = "shift" | "width" | "height";
const SLIDERS: Slider[] = ["shift", "width", "height"];

type State = {
  shift: number;
  width: number;
  height: number;
  showLine: boolean;
  showHint: boolean;
  explored: boolean;
};
type Range = { min: number; max: number; initial: number; scale: number; label: string };
type Geometry = {
  A: Point; B: Point; C: Point; D: Point; E: Point; F: Point;
  far: Point; foot: Point; mid: Point;
  x0: number; y0: number; maxW: number; maxH: number;
  dx: number; side: number; drop: number;
  branch: boolean; fOnBC: boolean;
  be: number; ce: number; redDiff: number; equal: boolean;
  paraABCD: boolean; paraABFE: boolean;
  areaABCD: number; areaABFE: number;
  hintPerp: boolean; hintAtMid: boolean; finiteAll: boolean;
};
type Segment = { kind: "frame" | "hint" | "red"; from: Point; to: Point };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  PARALLEL_STEP: number;
  INTERSECT_EPS: number;
  RANGES: Record<Slider, Range>;
  start(options?: Json): State;
  compute(s: State): Geometry;
  drawList(s: State, g: Geometry): Segment[];
  describe(s: State): string;
  result(s: State): string | null;
  scaled(name: Slider, value: number): number;
  rawValue(name: Slider, value: unknown): number | null;
  dist(a: Point, b: Point): number;
};

const core = (): Core => cores["parallelogram-illusion"].ParallelogramIllusionCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const point = (p: Point): { x: number; y: number } => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: Point, b: Point, tol = 1e-6): boolean =>
  Number.isFinite(a.x) && Number.isFinite(a.y) &&
  Number.isFinite(b.x) && Number.isFinite(b.y) &&
  Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;
const sameXY = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;

const EQUAL_NOTE =
  "BE and CE really are equal: E is placed at (B.x + C.x)/2 and at the top line's height, so with s = BC and h = the drop from the top line to BC, BE² = (s/2)² + h² = CE². E is therefore on the perpendicular bisector of BC, which the pink hint from E to the midpoint makes visible; the core checks both the perpendicular and the midpoint. The lengths are a measurement, the apparent difference is an optical illusion.";
const PARA_NOTE =
  "Both four-corner figures are parallelograms by construction: ABCD and ABFE share the side AB. Unticking Show line hides EF without changing either figure, and F lies on BC until Shift pushes it past C; in the E.x > D.x drawing branch the applet's conditional and unconditional F-E strokes coincide, so with Show line ticked it draws that segment twice — a harmless bytecode quirk that this core keeps in its segment list.";
const QUIRK_NOTE =
  "The three scrollbars feed dx = 0.7*W*(Shift/1000), side = 0.7*W*(Width/500) and drop = 0.8*H*(Height/100), and ComputePoints keeps side at least dx. Past Shift/2 > Width, side is clamped up to dx and F moves beyond C; with Shift and Width both at maximum, C lands 12.5 board units past the right edge and the SVG clips it. The scrollbars' rawValue clamps out-of-range integers and returns null for values that are not numbers.";
const POSITION_NOTE =
  "Track.state saves the three scrollbar integers, the two checkbox flags, the six board points A..F, both red lengths and the drawing branch. The core rebuilds the picture from just the three scrollbar values (the page's dots are shortcuts for those numbers), then re-measures the red lengths, the two parallelograms, the hint and the drawn segments, so agreement reports whether the saved picture still matches the current core.";

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A real core state; omitted scrollbars and checkboxes keep the applet's opening values. */
function readSetting(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a plain object");
  const initial = C.start();
  const values: Record<Slider, number> = { shift: 0, width: 0, height: 0 };
  for (const key of SLIDERS) {
    const range = C.RANGES[key];
    const v = num(args, key, range.initial);
    if (!Number.isInteger(v) || v < range.min || v > range.max) {
      throw new Error(`argument "${key}" must be an integer between ${range.min} and ${range.max}, got ${v}`);
    }
    values[key] = v;
  }
  return C.start({
    ...values,
    showLine: readBool(args, "showLine", initial.showLine),
    showHint: readBool(args, "showHint", initial.showHint),
  });
}

function savedPoint(state: Json, key: string): Point {
  const v = state[key];
  if (!isPlain(v)) throw new Error(`state field "${key}" must be { x, y }, got ${JSON.stringify(v)}`);
  return { x: num(v, "x"), y: num(v, "y") };
}

/** One picture's measurements, all taken from the core. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  const segments = C.drawList(s, g);
  const feSegments = segments.filter((seg) =>
    seg.kind === "frame" &&
    ((sameXY(seg.from, g.F) && sameXY(seg.to, g.E)) ||
      (sameXY(seg.from, g.E) && sameXY(seg.to, g.F))));
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    points: {
      A: point(g.A), B: point(g.B), C: point(g.C),
      D: point(g.D), E: point(g.E), F: point(g.F),
    },
    lengths: {
      BE: r6(g.be), CE: r6(g.ce), difference: r6(g.redDiff),
      BC: r6(C.dist(g.B, g.C)), AB: r6(C.dist(g.A, g.B)),
    },
    equal: g.equal,
    hint: {
      drawn: s.showHint, perpendicular: g.hintPerp, atMidpoint: g.hintAtMid,
      foot: point(g.foot), midOfBC: point(g.mid),
    },
    parallelograms: {
      ABCD: g.paraABCD, ABFE: g.paraABFE, sharedSide: "AB",
      sharedSideLength: r6(C.dist(g.A, g.B)),
      areaABCD: r6(g.areaABCD), areaABFE: r6(g.areaABFE),
    },
    drawing: {
      branch: g.branch, fOnBC: g.fOnBC, fPastC: g.F.x > g.C.x,
      showLine: s.showLine, showHint: s.showHint,
      feFrameSegments: feSegments.length,
      segments: segments.map((seg) => ({ kind: seg.kind, from: point(seg.from), to: point(seg.to) })),
    },
    sliders: {
      shift: s.shift, width: s.width, height: s.height,
      scaledShift: r6(C.scaled("shift", s.shift)),
      scaledWidth: r6(C.scaled("width", s.width)),
      scaledHeight: r6(C.scaled("height", s.height)),
    },
    description: C.describe(s),
    result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    red_lengths: {
      describe:
        "For the Parallelogram Illusion's three scrollbars (Shift 0..400, Width 40..500, Height 20..100, each a raw integer as on the page; omit any for the applet's opening values), measure the two red segments BE and CE with the real core, their difference, the midpoint and perpendicular of the pink hint, and the line the page prints under the picture. E is above the midpoint of BC, so the lengths agree; the apparent mismatch is an optical illusion, not a measured one.",
      args: '{"shift":291,"width":425,"height":50,"showHint":true}',
      run: (args) => {
        const C = core();
        const m = measure(C, readSetting(C, args));
        return {
          sliders: m.sliders,
          points: { B: m.points.B, C: m.points.C, E: m.points.E },
          lengths: m.lengths,
          equal: m.equal,
          hint: m.hint,
          description: m.description,
          note: EQUAL_NOTE,
        };
      },
    },

    two_parallelograms: {
      describe:
        "Rebuild the picture for the three scrollbar values and check the two parallelograms ABCD and ABFE that share the side AB, their areas and whether F lies on BC; also list the segments the applet's Draw emits. Unticking Show line hides EF but leaves both parallelograms intact, and in the E.x > D.x branch the core keeps the applet's duplicate F-E stroke when Show line is ticked. Out-of-range scrollbars or non-boolean checkboxes are rejected.",
      args: '{"shift":400,"width":100,"height":50,"showLine":false}',
      run: (args) => {
        const C = core();
        const m = measure(C, readSetting(C, args));
        return {
          sliders: m.sliders,
          points: m.points,
          lengths: m.lengths,
          parallelograms: m.parallelograms,
          drawing: m.drawing,
          note: PARA_NOTE,
        };
      },
    },

    slider_quirks: {
      describe:
        "Report how the three scrollbars become the board's dx, side and drop, including ComputePoints' width-at-least-shift clamp, the E.x > D.x drawing branch, whether F passes C, and the right-edge overflow at maximum Shift and Width as measured by the core. It also shows rawValue's behaviour for an out-of-range integer and a non-number; arguments outside the core's ranges are rejected before the core is asked.",
      args: '{"shift":400,"width":500,"height":100}',
      run: (args) => {
        const C = core();
        const s = readSetting(C, args);
        const g = C.compute(s);
        const m = measure(C, s);
        const sideBeforeClamp = g.maxW * C.scaled("width", s.width);
        const corner = C.start({
          shift: C.RANGES.shift.max, width: C.RANGES.width.max, height: s.height,
          showLine: s.showLine, showHint: s.showHint,
        });
        const cg = C.compute(corner);
        return {
          sliders: m.sliders,
          lengths: {
            dx: r6(g.dx), sideBeforeClamp: r6(sideBeforeClamp), side: r6(g.side),
            drop: r6(g.drop), sideClamped: sideBeforeClamp < g.dx,
          },
          drawing: m.drawing,
          maxShiftAndWidth: {
            C: point(cg.C), boardWidth: C.WIDTH, pastRightEdge: r6(cg.C.x - C.WIDTH),
            redsEqual: cg.equal, branch: cg.branch,
          },
          rawValueQuirks: {
            shiftAboveMax: C.rawValue("shift", C.RANGES.shift.max + 1),
            widthBelowMin: C.rawValue("width", C.RANGES.width.min - 1),
            heightNotANumber: C.rawValue("height", "abc"),
          },
          note: QUIRK_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parallelogram Illusion state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved position must be a plain object");
  const C = core();
  const s = readSetting(C, state);
  const saved: Record<"A" | "B" | "C" | "D" | "E" | "F", Point> = {
    A: savedPoint(state, "A"), B: savedPoint(state, "B"), C: savedPoint(state, "C"),
    D: savedPoint(state, "D"), E: savedPoint(state, "E"), F: savedPoint(state, "F"),
  };
  const redBE = num(state, "redBE");
  const redCE = num(state, "redCE");
  if (typeof state.branch !== "boolean") {
    throw new Error(`state field "branch" must be a boolean, got ${JSON.stringify(state.branch)}`);
  }
  const m = measure(C, s);
  const names = Object.keys(saved) as (keyof typeof saved)[];
  const points = Object.fromEntries(names.map((k) => [k, close(saved[k], m.points[k])]));
  return {
    stateVersion,
    // The fields the page's render() handed to Track.state.
    shift: s.shift, width: s.width, height: s.height,
    showLine: s.showLine, showHint: s.showHint,
    A: point(saved.A), B: point(saved.B), C: point(saved.C),
    D: point(saved.D), E: point(saved.E), F: point(saved.F),
    redBE: r6(redBE), redCE: r6(redCE), branch: state.branch,
    agreement: {
      points,
      allPointsMatch: names.every((k) => points[k] === true),
      redBEMatchesCore: Math.abs(redBE - m.lengths.BE) <= 1e-6,
      redCEMatchesCore: Math.abs(redCE - m.lengths.CE) <= 1e-6,
      branchMatchesCore: state.branch === m.drawing.branch,
    },
    reading: { ...m, note: POSITION_NOTE },
  };
}
