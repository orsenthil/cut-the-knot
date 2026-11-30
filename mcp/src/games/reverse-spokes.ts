/*
 * run_game_logic actions and saved-position reader for Reverse Spokes.
 *
 * The real core is reverse-spokes/reverse-spokes-core.js, copied into
 * src/generated/cores/ at build time. It is the applet's whole drawing model:
 * on frame I the N grey sectors start at round(360*(I+j)/N) degrees and span
 * round(360/N) degrees, while spoke k stays at 2*pi*k/N and its optional dot
 * sits 2R/3 along that same ray. Only the sectors change with I, so the
 * "backwards" turn of the spokes is something the eye supplies, not geometry.
 * Every number below is measured by that core; the page's perception claims
 * and the applet's Pythagorean-Theorem getAppletInfo leftover are reported as
 * caveats, not checked as geometry. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  I: number; N: number; W: number; speed: number;
  showDots: boolean; running: boolean;
  watchSpoke: number; watchDot: number; explored: boolean;
};
type Sector = { j: number; startDeg: number; spanDeg: number; grey: number; path: string };
type Spoke = { k: number; angle: number; end: Pt };
type Dot = { k: number; rect: { x: number; y: number; width: number; height: number } };
type Geometry = {
  width: number; height: number; Cx: number; Cy: number; R: number; N: number;
  circle: { center: Pt; r: number };
  sectors: Sector[]; spokes: Spoke[]; dots: Dot[];
  watchSpoke: Pt; watchDot: Pt; period: number;
};
type Limit = { min: number; max: number; delta: number; initial: number; label: string };
type Core = {
  WIDTH: number; HEIGHT: number; Cx: number; Cy: number; R: number; MAX_SPEED: number;
  DOT_RADIUS: number; DOT_FRACTION: number;
  LIMITS: { W: Limit; N: Limit; speed: Limit };
  LABELS: Record<string, string>; DEFAULTS: State;
  start(options?: Json): State;
  setOption(state: State, key: string, value: unknown): State;
  toggleStart(state: State): State;
  toggleDots(state: State): State;
  tick(state: State): State;
  period(speed: number): number;
  sleepTime(elapsed: number, speed: number): number;
  shade(N: number, j: number): number;
  sectorStartDeg(I: number, j: number, N: number): number;
  sectorSpanDeg(N: number): number;
  spokeAngle(N: number, k: number): number;
  pointOnWheel(radius: number, N: number, k: number): Pt;
  dotCenter(N: number, k: number): Pt;
  dotRect(N: number, k: number): { x: number; y: number; width: number; height: number };
  nearestSpokeIndex(N: number, p: Pt, radius: number): number;
  setWatch(state: State, name: string, index: number): State;
  geometry(state: State): Geometry;
  describe(state: State): string;
  result(state: State): string | null;
  move(state: State, m: Json): State;
  clampOption(key: string, value: unknown): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { ReverseSpokesCore?: unknown }>)["reverse-spokes"].ReverseSpokesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number, min?: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be a whole number, got ${n}`);
  if (min !== undefined && n < min) throw new Error(`argument "${key}" must be at least ${min}, got ${n}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

type ReadState = {
  s: State;
  clamped: { N: boolean; W: boolean; speed: boolean };
  requested: { N: number; W: number; speed: number };
};

/** A real core state; N, W and speed snap exactly as the page's spinners do. */
function readState(C: Core, args: Json): ReadState {
  if (!isPlain(args)) throw new Error("arguments must be an object of wheel options");
  const base = C.start();
  const requested = {
    N: numArg(args, "N", base.N),
    W: numArg(args, "W", base.W),
    speed: numArg(args, "speed", base.speed),
  };
  const started = C.start({
    N: requested.N, W: requested.W, speed: requested.speed,
    showDots: boolArg(args, "showDots", base.showDots),
  });
  const I = intArg(args, "I", base.I, 0);
  if (I >= started.N) throw new Error(`argument "I" must be a frame from 0 to ${started.N - 1}, got ${I}`);
  const watchSpoke = intArg(args, "watchSpoke", base.watchSpoke, 0) % started.N;
  const watchDot = intArg(args, "watchDot", base.watchDot, 0) % started.N;
  return {
    s: {
      ...started,
      I,
      running: boolArg(args, "running", base.running),
      explored: boolArg(args, "explored", base.explored),
      watchSpoke, watchDot,
    },
    clamped: {
      N: started.N !== requested.N,
      W: started.W !== requested.W,
      speed: started.speed !== requested.speed,
    },
    requested,
  };
}

/** Everything the core can say about one frame, with only printed values rounded. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const next = C.geometry({ ...s, I: (s.I + 1) % s.N });
  const palette = g.sectors.slice(0, s.N / 2).map((sec) => sec.grey);
  const mirrored = g.sectors.every((sec, j) => sec.grey === g.sectors[s.N - j - 1].grey);
  return {
    frame: {
      I: s.I, N: s.N, W: s.W, speed: s.speed,
      width: g.width, height: g.height, center: { x: g.Cx, y: g.Cy }, radius: g.R,
      spanDeg: C.sectorSpanDeg(s.N),
      firstStartDeg: g.sectors[0].startDeg,
      sectorCount: g.sectors.length, spokeCount: g.spokes.length, dotCount: g.dots.length,
      periodMs: g.period,
    },
    greys: {
      palette,
      darkest: Math.min(...palette), brightest: Math.max(...palette),
      mirrored,
      endsDark: g.sectors[0].grey === palette[0] && g.sectors[s.N - 1].grey === palette[0],
    },
    spokes: {
      count: g.spokes.length,
      angleStep: r6(C.spokeAngle(s.N, 1)),
      firstAngle: r6(g.spokes[0].angle),
      endOfSpokeOne: pt(g.spokes[1].end),
      unchangedNextFrame: JSON.stringify(g.spokes) === JSON.stringify(next.spokes),
    },
    dots: {
      shown: s.showDots, count: g.dots.length,
      radiusFraction: C.DOT_FRACTION, radius: r6(C.DOT_FRACTION * g.R),
      firstRect: g.dots[0] ? { ...g.dots[0].rect } : null,
      unchangedNextFrame: JSON.stringify(g.dots) === JSON.stringify(next.dots),
    },
    markers: {
      watchSpoke: s.watchSpoke, spokeEnd: pt(g.watchSpoke),
      watchDot: s.watchDot, dotCentre: pt(g.watchDot),
    },
    status: { description: C.describe(s), result: C.result(s) },
  };
}

const PERCEPTION_NOTE =
  "The core proves only the geometry: sector starts depend on the frame I, spoke angles and dot positions do not. The page's reports that a watched spoke seems to creep back, that other spokes seem to move, and that thick or numerous spokes weaken the illusion are claims about human perception; no amount of pixel checking can verify them.";
const QUIRK_NOTE =
  "The applet's own getAppletInfo string still says 'Pythagorean Theorem, Proof #36', a harmless leftover from a sibling applet, not a claim about this wheel. Each sector start is rounded on its own, so N times round(360/N) need not be 360 and yet the N frames return exactly to the opening orientation; the Speed spinner is disabled while running and a frame is never slept for less than 1 ms.";
const PRESENTATION_NOTE =
  "Presentation additions on this port, none of which change the wheel: the two draggable/focusable watch markers, the Reset button, the spoken status line, the SVG redraw instead of the AWT canvas, and the modern light/dark styling. The Start/Stop button keeps one applet action; the leading spaces of the original labels \"  Start\" and \"  Stop\" are dropped on the page.";
const INVARIANT_NOTE =
  "Each tick adds one to I and wraps after N frames, so every sector start advances by about 360/N degrees while the spoke array (angle 2*pi*k/N) and dot rectangles (2R/3 along that ray) are byte-for-byte the same in every frame. That is the invariant the two watch markers let a player check.";
const RANGES_NOTE =
  "The applet's spinners are Pen width 1..12 step 1, # Spokes 4..60 step 2 (even values only) and Speed 5..200 step 5; out-of-range or off-step values snap to the nearest legal one. Period in milliseconds is 200 - Speed, with a 1 ms sleep floor, so Speed cannot be changed while the wheel runs.";
const NOTE = `${PERCEPTION_NOTE} ${QUIRK_NOTE} ${PRESENTATION_NOTE}`;

export function actions(): GameActions {
  return {
    frame_picture: {
      describe:
        "Rebuild one frame of the wheel with the real core and measure its N grey sectors, fixed spokes and optional dots. Sector j starts at round(360*(I+j)/N) degrees with a span of round(360/N) and a grey of 25 + trunc(400*k/N) mirrored around the wheel, while spoke k stays at 2*pi*k/N and its dot 2R/3 along that ray (R = 110 on the 400x320 board). The reading also compares the next frame so you can see that only the sectors move; I must be a whole frame from 0 to N-1, and W, N and speed snap to the applet's 1-12, even 4-60 and 5-200 ranges. The page's perception claims cannot be verified from pixels, and the getAppletInfo Pythagorean Theorem is a leftover.",
      args: '{"I":0,"N":20,"W":1,"speed":100,"showDots":true}',
      run: (args) => {
        const C = core();
        const { s, clamped } = readState(C, args);
        return { ...reading(C, s), clamped, note: NOTE };
      },
    },

    spokes_invariant: {
      describe:
        "Sweep every frame at a chosen spoke count with the real core and check what moves. The first sector's start advances one rounded slot per tick and wraps exactly after N frames, while the arrays of spoke angles/endpoints and dot rectangles are identical in every one of the N frames: the spokes never move at all. Whether the eye then sees them sliding backwards is a perception claim that geometry cannot settle.",
      args: '{"N":20}',
      run: (args) => {
        const C = core();
        const { s, clamped } = readState(C, args);
        const N = s.N;
        const span = C.sectorSpanDeg(N);
        const base = C.geometry({ ...s, I: 0, showDots: true });
        const starts: number[] = [];
        let spokesStill = true;
        let dotsStill = true;
        for (let I = 0; I < N; I++) {
          const g = C.geometry({ ...s, I, showDots: true });
          starts.push(g.sectors[0].startDeg);
          if (JSON.stringify(g.spokes) !== JSON.stringify(base.spokes)) spokesStill = false;
          if (JSON.stringify(g.dots) !== JSON.stringify(base.dots)) dotsStill = false;
        }
        let advanceByOneSlot = true;
        for (let I = 1; I < N; I++) {
          const delta = ((starts[I] - starts[I - 1]) % 360 + 360) % 360;
          if (Math.abs(delta - span) > 1) advanceByOneSlot = false;
        }
        const wrap = ((starts[0] - starts[N - 1]) % 360 + 360) % 360;
        return {
          N, frames: N, spanDeg: span,
          sectorStartsOfFirstSector: starts,
          advanceByOneSlot,
          wrapsAfterNFrames: Math.abs(wrap - span) <= 1,
          spokesIdenticalEveryFrame: spokesStill,
          dotsIdenticalEveryFrame: dotsStill,
          example: {
            frame0: { startDeg: starts[0], spokeOneEnd: pt(base.spokes[1].end) },
            frame1: { startDeg: starts[1], spokeOneEnd: pt(C.geometry({ ...s, I: 1 }).spokes[1].end) },
          },
          clamped,
          note: `${INVARIANT_NOTE} ${PERCEPTION_NOTE}`,
        };
      },
    },

    grey_sweep: {
      describe:
        "Follow the grey bands past one fixed spoke over a full cycle of N frames. The core builds only N/2 greys, 25 + trunc(400*k/N), and mirrors them around the wheel; the band over the chosen spoke brightens to the lightest grey and then darkens again, returning to the dark one. That full sweep is geometry, but the page's further claim that bright bands make a spoke merely look brighter, or that contrast explains the effect, is about perception and cannot be proved from the drawing.",
      args: '{"N":20,"spoke":0}',
      run: (args) => {
        const C = core();
        const { s, clamped } = readState(C, args);
        const N = s.N;
        const spoke = intArg(args, "spoke", 0, 0);
        if (spoke >= N) throw new Error(`argument "spoke" must be 0..${N - 1}, got ${spoke}`);
        const span = C.sectorSpanDeg(N);
        const palette = Array.from({ length: N / 2 }, (_, k) => C.shade(N, k));
        const sweep: (number | null)[] = [];
        for (let I = 0; I < N; I++) {
          const g = C.geometry({ ...s, I, showDots: false });
          const spokeDeg = (360 * spoke / N) % 360;
          const covering = g.sectors.find((sec) => {
            const a = ((sec.startDeg % 360) + 360) % 360;
            return Math.abs(a - spokeDeg) <= span / 2 || Math.abs(a - spokeDeg) >= 360 - span / 2;
          });
          sweep.push(covering ? covering.grey : null);
        }
        const values = sweep.filter((v): v is number => v !== null);
        const peak = values.indexOf(Math.max(...values));
        const up = values.slice(0, peak + 1).every((v, i, a) => i === 0 || v >= a[i - 1]);
        const down = values.slice(peak).every((v, i, a) => i === 0 || v <= a[i - 1]);
        const mirrored = Array.from({ length: N }, (_, j) => C.shade(N, j))
          .every((grey, j) => grey === C.shade(N, N - j - 1));
        return {
          N, spoke, spanDeg: span,
          palette, mirrored,
          darkest: Math.min(...values), brightest: Math.max(...values),
          sweep, peakFrame: peak,
          risesThenFalls: values.length > 0 && up && down,
          coversWholePalette: Math.min(...values) === palette[0] &&
            Math.max(...values) === palette[palette.length - 1],
          clamped,
          note: `${INVARIANT_NOTE} ${PERCEPTION_NOTE}`,
        };
      },
    },

    option_ranges: {
      describe:
        "Read the applet's three number spinners straight from the core: Pen width 1-12 by 1, # Spokes 4-60 by 2 and Speed 5-200 by 5. Pass out-of-range values to see exactly what they snap to; a frame period is 200 - Speed milliseconds with a 1 ms sleep floor, and the Speed control is locked while the wheel runs. Widening the pen or adding spokes increases what the eye must resolve, but whether that weakens the illusion is a perception claim, not a geometric one.",
      args: '{"W":99,"N":7,"speed":999}',
      run: (args) => {
        const C = core();
        const { s, clamped, requested } = readState(C, args);
        const keys = ["W", "N", "speed"] as const;
        const ranges = Object.fromEntries(keys.map((key) => {
          const lim = C.LIMITS[key];
          return [key, { ...lim, legalCount: (lim.max - lim.min) / lim.delta + 1 }];
        }));
        return {
          requested,
          snapped: { W: s.W, N: s.N, speed: s.speed, changed: clamped },
          ranges,
          labels: { ...C.LABELS },
          period: {
            nowMs: C.period(s.speed),
            slowestMs: C.period(C.LIMITS.speed.min),
            fastestMs: C.period(C.LIMITS.speed.max),
            sleepFloorMs: C.sleepTime(9999, C.LIMITS.speed.max),
          },
          exampleSnaps: {
            W: [C.clampOption("W", 0), C.clampOption("W", 13)],
            N: [C.clampOption("N", 3), C.clampOption("N", 61)],
            speed: [C.clampOption("speed", 4), C.clampOption("speed", 201)],
          },
          note: `${RANGES_NOTE} ${QUIRK_NOTE} ${PERCEPTION_NOTE}`,
        };
      },
    },

    run_loop: {
      describe:
        "Drive the real demo through one cycle of its moves: Start toggles running, each tick while running advances the frame, Show dots toggles the dots, a watch move selects a spoke, and Reset returns to frame 0 while keeping the options. The first exploration sets the demo's result to 'done' (there is no win or loss), and the original button labels were \"  Start\" and \"  Stop\". The two watch markers, Reset and the spoken status are presentation additions that leave the wheel untouched.",
      args: '{"N":20,"ticks":3}',
      run: (args) => {
        const C = core();
        const { s } = readState(C, args);
        const ticks = intArg(args, "ticks", 3, 0);
        if (ticks > 60) throw new Error(`argument "ticks" must be at most 60, got ${ticks}`);
        const started = C.toggleStart(s);
        let run = started;
        for (let i = 0; i < ticks; i++) run = C.tick(run);
        const dotted = C.toggleDots(run);
        const watched = C.setWatch(dotted, "spoke", 7);
        const reset = C.move(watched, { type: "reset" });
        const view = (v: State) => ({
          I: v.I, running: v.running, showDots: v.showDots,
          watchSpoke: v.watchSpoke, watchDot: v.watchDot,
          explored: v.explored, result: C.result(v),
        });
        return {
          labels: { ...C.LABELS },
          opening: view(s),
          afterStart: view(started),
          afterTicks: { ...view(run), ticks },
          afterDots: view(dotted),
          afterWatch: view(watched),
          afterReset: { ...view(reset), N: reset.N, W: reset.W, speed: reset.speed },
          stoppedTickIsIgnored: JSON.stringify(C.move(s, { type: "tick" })) === JSON.stringify(s),
          note: `${PRESENTATION_NOTE} ${QUIRK_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Reverse Spokes state version ${stateVersion}`);
  const C = core();
  const { s, clamped } = readState(C, state);
  return {
    stateVersion,
    // Everything the page saves with Track.state: the frame, the three
    // spinner values, the two switches, the two watch indices and explored.
    I: s.I, N: s.N, W: s.W, speed: s.speed,
    showDots: s.showDots, running: s.running,
    watchSpoke: s.watchSpoke, watchDot: s.watchDot,
    explored: s.explored,
    clamped,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves only the frame, the three spinner values, the two switches, the two watch indices and the explored flag; the core rebuilds all N sectors, spokes and dots from them and re-measures the invariant. "
        + NOTE,
    },
  };
}
