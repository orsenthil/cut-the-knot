/*
 * run_game_logic actions and saved-position reader for Perspective2.
 *
 * The real core is perspective-2/perspective-2-core.js, copied into
 * src/generated/cores/ at build time. It draws a Ponzo-style room on a
 * 360 x 460 board: a small far wall from seven applet sliders, straight
 * spokes to the canvas edges, and geometric-series rays that crowd towards a
 * vanishing point. Two cartoon pictures are draggable inside the room and
 * are never resized, so the far one only *looks* smaller. Every number below
 * is measured by that core, including Java's truncating int division, the
 * geometric step denominators, the duplicated wall spokes and GeoSDoub's
 * |det| < 1 NaN cut-off. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };
type Figure = { x: number; y: number; w: number; h: number };
type Segment = { a: Pt; b: Pt; group: string; kind: string; step: number; nan: boolean };
type State = {
  width: number; height: number;
  NLinesWH: number; NLinesWV: number; NLinesCF: number; NLinesCFA: number;
  XPos: number; YPos: number; RelSize: number;
  near: Pt; far: Pt;
  moves: number; explored: boolean;
};
type Compute = {
  box: Box;
  segments: Segment[];
  counts: { spokes: number; rays: number; nan: number };
  figures: { near: Figure; far: Figure };
};
type Range = { min: number; max: number; value: number };
type Core = {
  WIDTH: number; HEIGHT: number; IMG_W: number; IMG_H: number;
  WALL_RATIO: number; FLOOR_RATIO: number; PARALLEL_EPS: number;
  RANGES: Record<string, Range>;
  OPTIONS: string[];
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  legalMoves(state: State): Json[];
  result(state: State): string | null;
  compute(state: State): Compute;
  farBox(state: State): Box;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  wallDenominator(count: number, side: number): number;
  capDenominator(count: number): number;
  finite(p: Pt | null | undefined): boolean;
  idiv(n: number, d: number): number;
};

const core = (): Core => cores["perspective-2"].Perspective2Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const boxOut = (b: Box) => ({ x: r6(b.x), y: r6(b.y), w: r6(b.w), h: r6(b.h) });
const figOut = (f: Figure) => ({ x: r6(f.x), y: r6(f.y), w: r6(f.w), h: r6(f.h) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const sizeOf = (f: { w: number; h: number }): string => `${f.w}x${f.h}`;

const KNOBS: (keyof State)[] = [
  "NLinesWH", "NLinesWV", "NLinesCF", "NLinesCFA", "XPos", "YPos", "RelSize",
];
const knobs = (s: State): Json => ({
  NLinesWH: s.NLinesWH, NLinesWV: s.NLinesWV, NLinesCF: s.NLinesCF,
  NLinesCFA: s.NLinesCFA, XPos: s.XPos, YPos: s.YPos, RelSize: s.RelSize,
});

const SAME_SIZE_NOTE =
  "Both cartoon pictures are drawn at the core's IMG_W x IMG_H = 109 x 148 board units at every slider setting, including the extremes where the far wall is larger than the canvas. The room's converging lines are what make the far picture look smaller; the page's Ponzo illusion changes only the drawing around the figures, never their size.";
const GEOMETRY_NOTE =
  "The far wall is a Java-int rectangle: w = trunc(width * RelSize / 100), h = trunc(height * RelSize / 100), x = trunc((width - w) * XPos / 100), y = trunc((height - h) * YPos / 100), all done by the core's truncating idiv. Because RelSize reaches 110, the 'far' wall can come out wider and taller than the whole canvas - a faithful quirk of the applet's knobs, not a formula to correct.";
const RAYS_NOTE =
  "Straight spokes are integer divisions from the far wall to the canvas edges; the curved-depth rays come from intersecting those spokes with near-vertical lines whose steps shrink by 0.85 on the walls and 0.9 on the floor and ceiling. wallSide0/wallSide1/floorCeiling are the core's geometric-series denominators at the current bar counts. The two wall methods emit the same integer spokes twice (identical coordinates under the left and right labels), and GeoSDoub.Intersect drops any line whose |det| is below 1 as NaN.";
const CUTOFF_NOTE =
  "Java int / int truncates toward zero, so the core's idiv(46, 11) is 4 and idiv(-46, 11) is -4, never 4.18 or -4.18. GeoSDoub.Intersect returns NaN whenever |det| < 1 (PARALLEL_EPS), so nearly parallel lines are dropped rather than drawn at a point at infinity; a well-crossed pair still gives a finite point.";

/** A finite numeric slider value; out-of-range values are clamped by core.start. */
function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A real core state; omitted knobs and figures keep the applet's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of sliders and figure positions");
  const opts: Json = {};
  for (const name of KNOBS) {
    if (args[name] !== undefined && args[name] !== null) opts[name] = numArg(args, name, 0);
  }
  const s = C.start(opts);
  s.near = pointArg(args, "near", s.near);
  s.far = pointArg(args, "far", s.far);
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** Everything the actions and position() say about one room. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const byGroupKind: Record<string, number> = {};
  for (const seg of g.segments) {
    const key = `${seg.group}/${seg.kind}`;
    byGroupKind[key] = (byGroupKind[key] ?? 0) + 1;
  }
  const coords = (segs: Segment[]): string =>
    segs.map((l) => `${l.a.x},${l.a.y}->${l.b.x},${l.b.y}`).join(";");
  const leftSpokes = g.segments.filter((l) => l.group === "left" && l.kind === "spoke");
  const rightSpokes = g.segments.filter((l) => l.group === "right" && l.kind === "spoke");
  return {
    box: boxOut(g.box),
    figures: {
      near: figOut(g.figures.near),
      far: figOut(g.figures.far),
      sameSize: g.figures.near.w === C.IMG_W && g.figures.near.h === C.IMG_H
        && g.figures.far.w === C.IMG_W && g.figures.far.h === C.IMG_H,
    },
    counts: { ...g.counts, byGroupKind },
    wallSpokesPerSide: leftSpokes.length,
    wallSpokesDoubled: leftSpokes.length === rightSpokes.length
      && coords(leftSpokes) === coords(rightSpokes),
    denominators: {
      wallSide0: r6(C.wallDenominator(s.NLinesWV, 0)),
      wallSide1: r6(C.wallDenominator(s.NLinesWV, 1)),
      floorCeiling: r6(C.capDenominator(s.NLinesCFA)),
    },
    stepRatios: { wall: C.WALL_RATIO, floorCeiling: C.FLOOR_RATIO },
    farWallLargerThanCanvas: g.box.w > s.width || g.box.h > s.height,
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"NLinesWH":10,"NLinesWV":8,"NLinesCF":3,"NLinesCFA":8,' +
  '"XPos":60,"YPos":25,"RelSize":10,' +
  '"near":{"x":14,"y":311},"far":{"x":150,"y":31},"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    same_size_figures: {
      describe:
        "Build the room from the seven applet sliders (NLinesWH, NLinesWV, NLinesCF, NLinesCFA, XPos, YPos, RelSize; values outside a knob's range are clamped as the applet does), with optional near/far positions as {x, y} or [x, y], and check the two cartoon figures at the saved setting and across Wall size 0, 10, 50, 110 with Wall sideways and Wall upwards at 0, 60, 110. The real core reports 109 by 148 board units for both figures at every setting: neither is ever resized, and even a far wall bigger than the canvas leaves their size unchanged. Bad numbers and malformed points are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const base = knobs(s);
        const target = sizeOf({ w: C.IMG_W, h: C.IMG_H });
        const sweep: { RelSize: number; XPos: number; YPos: number; near: string; far: string }[] = [];
        for (const RelSize of [0, 10, 50, 110]) {
          for (const XPos of [0, 60, 110]) {
            for (const YPos of [0, 110]) {
              const t = C.start({ ...base, RelSize, XPos, YPos });
              const f = C.compute(t).figures;
              sweep.push({ RelSize, XPos, YPos, near: sizeOf(f.near), far: sizeOf(f.far) });
            }
          }
        }
        const r = reading(C, s);
        const sizesSeen = [...new Set(sweep.flatMap((x) => [x.near, x.far]))];
        return {
          imgSize: target,
          atSavedPosition: {
            near: sizeOf(r.figures.near), far: sizeOf(r.figures.far),
            sameSize: r.figures.sameSize,
            nearPoint: pt(s.near), farPoint: pt(s.far),
          },
          sweep: {
            settings: sweep.length,
            sizesSeen,
            extremes: [sweep[0], sweep[sweep.length - 1]],
          },
          alwaysSameSize: sweep.every((x) => x.near === target && x.far === target),
          moves: s.moves, explored: s.explored,
          note: SAME_SIZE_NOTE,
        };
      },
    },

    far_wall_geometry: {
      describe:
        "Measure the far-wall rectangle with the real core's Java-style truncating integer division: w = trunc(360 * RelSize / 100), h = trunc(460 * RelSize / 100), x = trunc((360 - w) * XPos / 100), y = trunc((460 - h) * YPos / 100). Takes the same seven slider arguments, shows the exact (untruncated) values beside the core's integers, and also measures the applet's quirk at RelSize 110, XPos 0, YPos 110, where the 'far' wall is drawn larger than the whole canvas.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const box = C.farBox(s);
        const exactW = (s.width * s.RelSize) / 100;
        const exactH = (s.height * s.RelSize) / 100;
        const exact = {
          w: exactW, h: exactH,
          x: ((s.width - exactW) * s.XPos) / 100,
          y: ((s.height - exactH) * s.YPos) / 100,
        };
        const extreme = C.start({ ...knobs(s), RelSize: 110, XPos: 0, YPos: 110 });
        const eb = C.farBox(extreme);
        return {
          knobs: knobs(s),
          box: boxOut(box),
          exact: { w: r6(exact.w), h: r6(exact.h), x: r6(exact.x), y: r6(exact.y) },
          truncated: {
            w: box.w !== exact.w, h: box.h !== exact.h,
            x: box.x !== exact.x, y: box.y !== exact.y,
          },
          largerThanCanvas: box.w > s.width || box.h > s.height,
          extreme: {
            RelSize: 110, XPos: 0, YPos: 110,
            box: boxOut(eb),
            largerThanCanvas: eb.w > extreme.width || eb.h > extreme.height,
            figures: {
              near: figOut(C.compute(extreme).figures.near),
              far: figOut(C.compute(extreme).figures.far),
            },
          },
          note: GEOMETRY_NOTE,
        };
      },
    },

    perspective_rays: {
      describe:
        "Count and measure the room's drawn lines at the current seven slider settings with the real core: integer wall/floor/ceiling spokes, geometric-series step sizes for the wall rays (each step times 0.85) and floor/ceiling rays (times 0.9), and how many rays the |det| < 1 parallel test drops as NaN. It also compares the two wall groups' spoke coordinates, which the applet emits twice, and reports the far-wall box and whether it overgrows the canvas.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: RAYS_NOTE,
        };
      },
    },

    trunc_and_parallel_cutoffs: {
      describe:
        "Two faithful cut-offs from the applet, both run on the real core: Java int division truncates toward zero (idiv(46, 11) is 4 and idiv(-46, 11) is -4, never a rounded or floored answer), and GeoSDoub.Intersect returns NaN when |det| < 1, so near-parallel lines are dropped instead of being drawn at infinity. Worked near-parallel and well-crossed line pairs show both branches with the core's own finite test.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object (none are needed)");
        const C = core();
        const pairs: [number, number][] = [[46, 11], [-46, 11], [360 * 11, 100], [460 * 11, 100]];
        const truncExamples = pairs.map(([n, d]) => ({
          n, d, javaInt: C.idiv(n, d), exact: r6(n / d),
        }));
        const nearParallel = C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1e-6 }, { x: 1, y: 2e-6 });
        const crossing = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }, { x: 0, y: 20 });
        return {
          parallelEpsilon: C.PARALLEL_EPS,
          truncExamples,
          nearParallel: { point: pt(nearParallel), dropped: !C.finite(nearParallel) },
          crossing: { point: pt(crossing), drawn: C.finite(crossing) },
          note: CUTOFF_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that room with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Perspective2 state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // What the page saved: the canvas, the seven knobs and the two figure corners.
    saved: {
      width: s.width, height: s.height,
      ...knobs(s),
      near: pt(s.near), far: pt(s.far),
      moves: s.moves, explored: s.explored,
    },
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the two canvas dimensions, the seven slider values, the two figures' top-left corners and the move/explored flags; the core rebuilds the far-wall rectangle, all spokes and rays and both 109 x 148 figures from them. "
        + `${SAME_SIZE_NOTE} ${GEOMETRY_NOTE} ${RAYS_NOTE}`,
    },
  };
}
