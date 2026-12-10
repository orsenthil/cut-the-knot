/*
 * run_game_logic actions and saved-position reader for the Wundt Illusion.
 *
 * The picture always comes from WundtIllusionCore.layout/claims (the file the
 * page runs, copied into src/generated/cores/ at build time) on the page's
 * 480 by 300 board; only the two settings, n and diff, are read from a saved
 * position, never its derived figures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Key = "n" | "diff";
type S = { n: number; diff: number };
type Range = { min: number; max: number; visible: number; scrollMax: number; start: number };
type Stroke = { kind: string; i?: number; j?: number; k?: number; x1: number; y1: number; x2: number; y2: number };
type Layout = {
  canvas: { width: number; height: number }; center: { x: number; y: number }; cx: number; cy: number;
  step: number; y0: number; n: number; diff: number; calls: Stroke[]; endpoints: number[];
  fanTop: Stroke[]; fanBottom: Stroke[]; top: Stroke[]; bottom: Stroke[];
  counts: { positions: number; fanTop: number; fanBottom: number; fanLines: number; blueEach: number; total: number };
};
type Claims = {
  positions: number; fanLines: number; blueEach: number; bandGap: number; expectedGap: number;
  gapMatchesExpected: boolean; bundlesOverlap: boolean; blueHorizontal: boolean; blueSpacingOne: boolean;
  fanOnMidline: boolean; fanStartsAtApexes: boolean; endpointsOrdered: boolean;
  firstEndpoint: number; lastEndpoint: number; maxEndpointError: number;
  centerIsCanvasMiddle: boolean; everyStrokeIsOneSegment: boolean;
};
type Core = {
  RANGES: Record<Key, Range>; DEFAULTS: S; KEYS: Key[];
  start(o?: Partial<S>): S; withSetting(s: S, key: Key, value: number): S;
  layout(s: S, canvas: { width: number; height: number }): Layout;
  bandHandlePoint(s: S, canvas: { width: number; height: number }): { x: number; y: number };
  fanHandlePoint(s: S, canvas: { width: number; height: number }): { x: number; y: number };
  diffFromY(y: number, canvas: { width: number; height: number }): number;
  fanFromX(x: number, canvas: { width: number; height: number }): number;
  claims(s: S, canvas: { width: number; height: number }): Claims;
  result(s: S): null; jround(x: number): number;
};

const CANVAS = { width: 480, height: 300 }; // the page's board (wundt-illusion.js)
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function core(): Core {
  const entry = (cores as unknown as Record<string, { WundtIllusionCore?: Core } | undefined>)["wundt-illusion"];
  if (!entry?.WundtIllusionCore) {
    throw new Error('the "wundt-illusion" core is not loaded (add it to CORE_GLOBALS and rebuild)');
  }
  return entry.WundtIllusionCore;
}

function whole(v: unknown, label: string, r: Range): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < r.min || v > r.max) {
    throw new Error(`${label} must be a whole number from ${r.min} to ${r.max}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

/** The settings from action arguments; anything not given keeps its opening value. */
function fromArgs(c: Core, args: Json): S {
  const o: Partial<S> = {};
  for (const key of c.KEYS) {
    if (args[key] === undefined || args[key] === null) continue;
    o[key] = whole(num(args, key), `argument "${key}"`, c.RANGES[key]);
  }
  return c.start(o);
}

/** The settings the page saved with Track.state: exactly its two sliders. */
function fromSaved(c: Core, state: Json): S {
  const values = {} as S;
  for (const key of c.KEYS) values[key] = whole(state[key], `saved ${key}`, c.RANGES[key]);
  return c.start(values);
}

/** What the core's picture holds for one pair of settings, in plain figures. */
function picture(c: Core, s: S) {
  const L = c.layout(s, CANVAS);
  const cl = c.claims(s, CANVAS);
  const gapNote = cl.bundlesOverlap
    ? " diff is 0, so the two bundles lie exactly on top of each other on the middle line."
    : cl.bandGap !== s.diff
      ? ` The middle lines are ${cl.bandGap} units apart, not ${s.diff}: halving ${CANVAS.height} - diff to a whole number leaves a remainder of 1, which the gap inherits.`
      : ` The middle lines are exactly diff = ${s.diff} units apart.`;
  return {
    n: s.n,
    diff: s.diff,
    atOpeningSettings: s.n === c.DEFAULTS.n && s.diff === c.DEFAULTS.diff,
    canvas: { width: L.canvas.width, height: L.canvas.height },
    center: { x: L.cx, y: L.cy },
    apexes: {
      top: { x: L.cx, y: 0 },
      bottom: { x: L.cx, y: L.canvas.height },
    },
    spokePositions: L.counts.positions,
    fanLines: L.counts.fanLines,
    fanLinesEachSide: L.counts.fanTop,
    blueLinesEachBundle: L.counts.blueEach,
    totalStraightStrokes: L.counts.total,
    spokeSpacing: r4(L.step),
    endpoints: [...L.endpoints],
    firstEndpoint: cl.firstEndpoint,
    lastEndpoint: cl.lastEndpoint,
    maxEndpointError: r4(cl.maxEndpointError),
    blueBandRows: { top: L.top.map((b) => b.y1), bottom: L.bottom.map((b) => b.y1) },
    bandGap: cl.bandGap,
    expectedGap: cl.expectedGap,
    gapMatchesExpected: cl.gapMatchesExpected,
    bundlesOverlap: cl.bundlesOverlap,
    handles: { band: c.bandHandlePoint(s, CANVAS), fan: c.fanHandlePoint(s, CANVAS) },
    claims: {
      blueHorizontal: cl.blueHorizontal,
      blueSpacingOne: cl.blueSpacingOne,
      fanOnMidline: cl.fanOnMidline,
      fanStartsAtApexes: cl.fanStartsAtApexes,
      endpointsOrdered: cl.endpointsOrdered,
      centerIsCanvasMiddle: cl.centerIsCanvasMiddle,
      everyStrokeIsOneSegment: cl.everyStrokeIsOneSegment,
    },
    result: c.result(s),
    note:
      `All ${L.counts.total} strokes are single straight segments: ${L.counts.positions} spoke positions ` +
      `(n + 1, each drawn three times from each apex, so ${L.counts.fanLines} fan segments) and ` +
      `${L.counts.blueEach} horizontal blue lines in each bundle, one unit apart.${gapNote} ` +
      `The blue lines only look bowed where the spokes cross them; the bend is in seeing, not in the drawing.`,
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the Wundt picture for a spoke setting n (5..49) and a band-gap setting diff (0..195), omitting either to keep its opening value (n = 25, diff = 80): how many spoke positions and straight fan segments that draws, the spoke spacing and middle-line endpoints, the blue bundles' rows and their true gap, the two handle positions, and the core's straightness claims on the page's 480 by 300 board.",
      args: '{ "n": 25, "diff": 80 }',
      run: (args) => {
        const c = core();
        return picture(c, fromArgs(c, args));
      },
    },
    drag_handles: {
      describe:
        "Read the page's two draggable dots backwards: a blue-band dot at height bandY sets diff = 300 - 2*bandY and a fan dot at fanX sets n = round(480 / (fanX + 1)), each clamped by the core to its slider range, then return the picture those settings make; the fan reading is only approximate, because several n share a rounded endpoint. The opening picture is bandY = 110, fanX = 18.",
      args: '{ "bandY": 110, "fanX": 18 }',
      run: (args) => {
        const c = core();
        const bandY = num(args, "bandY");
        const fanX = num(args, "fanX");
        const s = c.start({ n: c.fanFromX(fanX, CANVAS), diff: c.diffFromY(bandY, CANVAS) });
        const pic = picture(c, s);
        return {
          asked: { bandY, fanX },
          settings: { n: s.n, diff: s.diff },
          handlesOnScreen: pic.handles,
          picture: pic,
          note:
            `Dragging the band dot to y = ${Math.trunc(bandY)} gives diff = ${s.diff} (the dot for that diff sits at y = ${pic.handles.band.y}); ` +
            `dragging the fan dot to x = ${Math.trunc(fanX)} gives n = ${s.n}, whose dot sits at x = ${pic.handles.fan.x}. ` +
            "Readings past the ends are clamped to the sliders' ranges, and an odd diff comes back from its own band dot as diff + 1, because the gap is rounded by halving.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Wundt Illusion state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Wundt Illusion position must be an object");
  const c = core();
  const s = fromSaved(c, state);
  return { stateVersion, ...picture(c, s) };
}
