/*
 * run_game_logic actions and saved-position reader for Zollner.
 *
 * The real core is zollner/zollner-core.js, copied into src/generated/cores/
 * at build time. It draws one family of long stationary lines (horizontal,
 * vertical or slanted, all with a single direction vector) crossed by short
 * lines that turn through 100 steps, and reports how a movable red test line
 * stands against that family. The page is a demo with no win or loss: the
 * long lines never tilt in the drawing, however much the turning short lines
 * make them look tilted. Every number below comes from that core — layout,
 * turn offsets, family direction and probeReport. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Dir = "horizontal" | "vertical" | "slanted";
type RotDir = "same" | "alternate" | "checker";
type Pt = { x: number; y: number };
type Probe = { a: Pt; b: Pt };
type Seg = { x1: number; y1: number; x2: number; y2: number };
type ShortSeg = Seg & { ix: number; iy: number };
type Canvas = { width: number; height: number };
type State = {
  dir: Dir;
  rotDir: RotDir;
  nx: number;
  ny: number;
  side: number;
  frame: number;
  running: boolean;
  delay: number;
  probe: Probe;
};
type Defaults = Omit<State, "probe">;
type Metrics = Canvas & { nx: number; ny: number; cellW: number; cellH: number; xMargin: number; yMargin: number };
type Layout = Metrics & {
  dir: Dir;
  rotDir: RotDir;
  side: number;
  frame: number;
  angle: number;
  dx: number;
  dy: number;
  stationary: Seg[];
  short: ShortSeg[];
};
type ProbeReport = { angleDeg: number; parallel: boolean; coincident: boolean; length: number };
type Core = {
  DEFAULT_CANVAS: Canvas;
  STEPS: number;
  SIDE_MIN: number;
  SIDE_MAX: number;
  GRID_MIN: number;
  GRID_MAX: number;
  DELAY_MIN: number;
  DELAY_MAX: number;
  DIRS: readonly Dir[];
  ROT_DIRS: readonly RotDir[];
  DEFAULTS: Defaults;
  start(options?: Json): State;
  withSetting(state: State, name: string, value: unknown): State;
  advance(state: State): State;
  result(state: State): null;
  metrics(state: State, canvas: Canvas): Metrics;
  familyDirection(state: State, canvas: Canvas): Pt;
  stationaryLines(state: State, canvas: Canvas): Seg[];
  turnOffsets(state: State): { angle: number; dx: number; dy: number };
  layout(state: State, canvas: Canvas): Layout;
  probeReport(state: State, canvas: Canvas): ProbeReport;
};

const core = (): Core =>
  (cores as unknown as Record<string, { ZollnerCore: Core }>)["zollner"].ZollnerCore;

/* The core works at full precision; only what is printed is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const segKey = (l: Seg): string => `${l.x1},${l.y1},${l.x2},${l.y2}`;

const PROBE_NOTE =
  "Two lines are parallel exactly when the cross product of their direction vectors is 0, so the test line's angle to the long-line family tells the story. Parallel is not the same as lying on a long line: coincident also needs distance 0 from one of them, which the core's probeReport checks against every stationary line. A test line of zero length has no direction and is never parallel, whatever its cross product.";

const TURN_NOTE =
  "The stationary lines depend only on dir, nx, ny and the canvas: changing side, frame or the rotation pattern moves only the short segments, whose half-lengths are dx = round(side*cos(theta)) and dy = round(side*sin(theta)) for theta = frame/100 of a full turn. That is why the long lines can look tilted while every end of them stays put.";

const POSITION_NOTE =
  "Track.state saves the line settings, the current turn step and the two ends of the red test line. The reader rebuilds that picture with the core on the page's 400 by 300 canvas and re-measures the family direction, the turn offsets and the test line's angle, parallelism and coincidence. The tilt is in the looking, not in any coordinate the core draws.";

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
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function readDir(args: Json, C: Core): Dir {
  const v = args.dir;
  if (v === undefined || v === null) return C.DEFAULTS.dir;
  if (typeof v !== "string" || !(C.DIRS as readonly string[]).includes(v)) {
    throw new Error(`argument "dir" must be one of ${C.DIRS.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as Dir;
}

function readRotDir(args: Json, C: Core): RotDir {
  const v = args.rotDir;
  if (v === undefined || v === null) return C.DEFAULTS.rotDir;
  if (typeof v !== "string" || !(C.ROT_DIRS as readonly string[]).includes(v)) {
    throw new Error(`argument "rotDir" must be one of ${C.ROT_DIRS.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as RotDir;
}

function readPoint(v: unknown, label: string, canvas: Canvas): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object { x, y }`);
  const x = num(v, "x");
  const y = num(v, "y");
  if (x < 0 || x > canvas.width || y < 0 || y > canvas.height) {
    throw new Error(`${label} must lie on the ${canvas.width} by ${canvas.height} canvas, got (${x}, ${y})`);
  }
  return { x, y };
}

function readProbe(args: Json, canvas: Canvas): Probe | undefined {
  const v = args.probe;
  if (v === undefined || v === null) return undefined;
  if (!isPlain(v)) throw new Error('argument "probe" must be an object { a: {x,y}, b: {x,y} }');
  return { a: readPoint(v.a, 'probe.a', canvas), b: readPoint(v.b, 'probe.b', canvas) };
}

/** A real core state; omitted controls keep the applet's opening values. */
function readState(args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a plain object");
  const C = core();
  const d = C.DEFAULTS;
  const probe = readProbe(args, C.DEFAULT_CANVAS);
  const options: Json = {
    dir: readDir(args, C),
    rotDir: readRotDir(args, C),
    nx: whole(args, "nx", d.nx, C.GRID_MIN, C.GRID_MAX),
    ny: whole(args, "ny", d.ny, C.GRID_MIN, C.GRID_MAX),
    side: whole(args, "side", d.side, C.SIDE_MIN, C.SIDE_MAX),
    frame: whole(args, "frame", d.frame, 0, C.STEPS - 1),
    running: readBool(args, "running", d.running),
    delay: whole(args, "delay", d.delay, C.DELAY_MIN, C.DELAY_MAX),
  };
  if (probe !== undefined) options.probe = probe;
  return C.start(options);
}

function settingsOf(s: State) {
  return {
    dir: s.dir, rotDir: s.rotDir, nx: s.nx, ny: s.ny,
    side: s.side, frame: s.frame, running: s.running, delay: s.delay,
  };
}

/** Pairwise cross products of the core's stationary centre-lines. */
function allParallel(lines: Seg[]): boolean {
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i];
      const b = lines[j];
      if ((a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1) !== 0) return false;
    }
  }
  return true;
}

/** Consecutive gaps: one cell across (y for horizontal, x otherwise). */
function equallySpaced(s: State, lines: Seg[], m: Metrics): boolean {
  const want = s.dir === "horizontal" ? m.cellH : m.cellW;
  for (let i = 1; i < lines.length; i++) {
    const gap = s.dir === "horizontal" ? lines[i].y1 - lines[i - 1].y1 : lines[i].x1 - lines[i - 1].x1;
    if (gap !== want) return false;
  }
  return true;
}

function measure(C: Core, s: State) {
  const canvas: Canvas = { ...C.DEFAULT_CANVAS };
  const L = C.layout(s, canvas);
  const rep = C.probeReport(s, canvas);
  const family = C.familyDirection(s, canvas);
  const vx = s.probe.b.x - s.probe.a.x;
  const vy = s.probe.b.y - s.probe.a.y;
  return {
    canvas,
    layout: L,
    report: rep,
    family,
    probeDirection: { x: vx, y: vy },
    crossWithFamily: vx * family.y - vy * family.x,
    metrics: {
      width: L.width, height: L.height, nx: L.nx, ny: L.ny,
      cellW: L.cellW, cellH: L.cellH, xMargin: L.xMargin, yMargin: L.yMargin,
    },
    allParallel: allParallel(L.stationary),
    equallySpaced: equallySpaced(s, L.stationary, L),
  };
}

export function actions(): GameActions {
  return {
    probe_report: {
      describe:
        "Lay a red test line from probe.a to probe.b over a Zollner picture (dir horizontal, vertical or slanted; short-line pattern same, alternate or checker; grid nx by ny from 0 to 18, half-length side 0 to 35, turn frame 0 to 99) and measure it with the real core. It reports the long lines' direction, the acute angle between the test line and that family, and whether the test line is parallel to them or lying exactly on one — parallel means the direction vectors' cross product is 0, coincident needs distance 0 as well. Omit probe to use the test line the page starts with, laid on a long line.",
      args: '{"dir":"horizontal","rotDir":"same","nx":6,"ny":6,"side":20,"frame":9,"probe":{"a":{"x":18,"y":45},"b":{"x":384,"y":45}}}',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const m = measure(C, s);
        const L = m.layout;
        const rep = m.report;
        return {
          settings: settingsOf(s),
          canvas: m.canvas,
          metrics: m.metrics,
          familyDirection: m.family,
          stationaryCount: L.stationary.length,
          shortCount: L.short.length,
          stationaryLines: L.stationary,
          turn: {
            steps: C.STEPS, frame: s.frame,
            angleRadians: r6(L.angle), angleDegrees: r6((L.angle * 180) / Math.PI),
            dx: L.dx, dy: L.dy,
          },
          probe: s.probe,
          probeDirection: m.probeDirection,
          crossProductWithFamily: r6(m.crossWithFamily),
          testLine: {
            angleDeg: r6(rep.angleDeg), parallel: rep.parallel,
            coincident: rep.coincident, length: r6(rep.length),
          },
          allStationaryParallel: m.allParallel,
          stationaryEquallySpaced: m.equallySpaced,
          result: C.result(s),
          note: PROBE_NOTE,
        };
      },
    },

    turning_does_not_move_long_lines: {
      describe:
        "Sweep the turn frame, the short-line pattern and the half-length through the real core and check that the long stationary lines are identical in every variant, pairwise parallel and equally spaced. Only the short segments move: at frame f of 100 their ends are centre ± (round(side·cos θ), round(side·sin θ)) with θ = f/100 of a full turn, mirrored or swapped according to the pattern, so the apparent tilt has no coordinate behind it. The given settings are validated against the applet's own ranges first.",
      args: '{"dir":"horizontal","rotDir":"alternate","nx":6,"ny":6,"side":20,"frame":0}',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const canvas: Canvas = { ...C.DEFAULT_CANVAS };
        const base = C.layout(s, canvas);
        const baseKey = base.stationary.map(segKey).join("|");
        const unchanged = (variant: State): boolean =>
          C.stationaryLines(variant, canvas).map(segKey).join("|") === baseKey;
        const frames = [...new Set([0, 25, s.frame, 50, 75, 99])].sort((a, b) => a - b);
        const turnSweep = frames.map((frame) => {
          const v = C.withSetting(s, "frame", frame);
          const t = C.turnOffsets(v);
          return {
            frame,
            dx: t.dx,
            dy: t.dy,
            shortLineLength: r6(2 * Math.hypot(t.dx, t.dy)),
            stationaryUnchanged: unchanged(v),
          };
        });
        const patternSweep = C.ROT_DIRS.map((rotDir) => {
          // Frame 12 is diagonal, so mirroring a short line actually shows.
          const v = C.withSetting(C.withSetting(s, "rotDir", rotDir), "frame", 12);
          const l = C.layout(v, canvas);
          return {
            rotDir,
            frame: 12,
            shortCount: l.short.length,
            firstShortLine: l.short[0] ?? null,
            shortLineAtColumn0Row1: l.short.find((seg) => seg.ix === 0 && seg.iy === 1) ?? null,
            stationaryUnchanged: unchanged(v),
          };
        });
        const zeroSide = C.withSetting(s, "side", 0);
        const zeroTurn = C.turnOffsets(zeroSide);
        const m = measure(C, s);
        const allUnchanged =
          turnSweep.every((t) => t.stationaryUnchanged) &&
          patternSweep.every((p) => p.stationaryUnchanged) &&
          unchanged(zeroSide);
        return {
          settings: settingsOf(s),
          canvas,
          metrics: m.metrics,
          familyDirection: m.family,
          stationary: {
            count: base.stationary.length,
            allParallel: m.allParallel,
            equallySpaced: m.equallySpaced,
            firstLine: base.stationary[0] ?? null,
            lastLine: base.stationary[base.stationary.length - 1] ?? null,
          },
          shortCount: base.short.length,
          expectedShortCount: s.nx * s.ny,
          turnSweep,
          patternSweep,
          sideZero: {
            side: 0,
            dx: zeroTurn.dx,
            dy: zeroTurn.dy,
            shortLineLength: r6(2 * Math.hypot(zeroTurn.dx, zeroTurn.dy)),
            stationaryUnchanged: unchanged(zeroSide),
          },
          longLinesUnchangedByTurning: allUnchanged,
          result: C.result(s),
          note: TURN_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Zollner state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be a plain object");
  const C = core();
  const s = readState(state);
  const m = measure(C, s);
  const L = m.layout;
  const rep = m.report;
  return {
    stateVersion,
    // The fields the page's render() handed to Track.state.
    dir: s.dir,
    rotDir: s.rotDir,
    nx: s.nx,
    ny: s.ny,
    side: s.side,
    frame: s.frame,
    running: s.running,
    delay: s.delay,
    probe: s.probe,
    canvas: m.canvas,
    metrics: m.metrics,
    familyDirection: m.family,
    stationaryCount: L.stationary.length,
    shortCount: L.short.length,
    expectedShortCount: s.nx * s.ny,
    turnOffsets: { angle: r6(L.angle), dx: L.dx, dy: L.dy },
    probeAngleDeg: r6(rep.angleDeg),
    probeParallel: rep.parallel,
    probeCoincident: rep.coincident,
    probeLength: r6(rep.length),
    probeReport: {
      angleDeg: r6(rep.angleDeg), parallel: rep.parallel,
      coincident: rep.coincident, length: r6(rep.length),
    },
    allStationaryParallel: m.allParallel,
    stationaryEquallySpaced: m.equallySpaced,
    result: C.result(s),
    note: POSITION_NOTE,
  };
}
