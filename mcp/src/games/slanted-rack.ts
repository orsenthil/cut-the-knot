/*
 * Actions and saved-position reader for Slanted Rack. Every pile is built and
 * judged by the page's core (copied into src/generated at build time). See
 * _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { n: number; angle: number; size: number; balls: number[]; statement: boolean; radii: boolean };
type Pile = { rows: P[][]; layers: number; complete: boolean; stopped: { row: number; k: number } | null };
type Seen = {
  holds: boolean; brokenAt: number | null; overlaps: number; through: number;
  topSpread: number | null; midTilt: number | null; midBend: number | null;
};
type Core = {
  N_MIN: number; N_MAX: number; ANGLE_MIN: number; ANGLE_MAX: number; ANGLE_STEP: number;
  SIZE_MIN: number; SIZE_MAX: number; DEFAULTS: { n: number; angle: number; size: number };
  frame(s: S): { radius: number; floor: number; up: P; cornerL: P; cornerR: P };
  start(o: Partial<S>): S; bottom(s: S): P[]; limits(s: S, i: number): [number, number];
  moveBall(s: S, i: number, x: number): S | null; build(s: S): Pile; inspect(s: S, p?: Pile): Seen;
  result(s: S): string | null;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SlantedRackCore: Core }>)["slanted-rack"].SlantedRackCore;

/* Room for the rounding the core's pushing of neighbours leaves behind. */
const SLACK = 1e-6;
const round = (v: number) => Math.round(v * 1e6) / 1e6 + 0;

/** The options, refused unless the page's controls can set them. */
function options(c: Core, o: Json): { n: number; angle: number; size: number } {
  const whole = (key: string, v: unknown, lo: number, hi: number, step: number): number => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi || !Number.isInteger(v / step)) {
      throw new Error(`"${key}" must be a number from ${lo} to ${hi} in steps of ${step}`);
    }
    return v;
  };
  return {
    n: whole("n", o.n, c.N_MIN, c.N_MAX, 1),
    angle: whole("angle", o.angle, c.ANGLE_MIN, c.ANGLE_MAX, c.ANGLE_STEP),
    size: whole("size", o.size, c.SIZE_MIN, c.SIZE_MAX, 1),
  };
}

/** The draggable floor bottles: in order, on the floor, none overlapping. */
function floorBalls(c: Core, s: S, v: unknown): number[] {
  if (!Array.isArray(v) || v.length !== s.n - 2) {
    throw new Error(`"balls" must list the x of the ${s.n - 2} draggable floor bottle(s), left to right`);
  }
  const xs: number[] = Array.from(v, (x: unknown) => {
    if (typeof x !== "number" || !Number.isFinite(x)) throw new Error("every entry of balls must be a finite number");
    return x;
  });
  const f = c.frame(s);
  const row = [f.cornerL.x, ...xs, f.cornerR.x];
  for (let i = 1; i < row.length; i++) {
    if (row[i] - row[i - 1] < 2 * f.radius - SLACK) {
      throw new Error(`floor bottles ${i} and ${i + 1} would overlap or be out of order; the page cannot reach this`);
    }
  }
  return xs;
}

/** A rack from action arguments: omitted options take the page's opening ones. */
function rack(c: Core, args: Json): S {
  const o = options(c, {
    n: num(args, "n", c.DEFAULTS.n), angle: num(args, "angle", c.DEFAULTS.angle), size: num(args, "size", c.DEFAULTS.size),
  });
  const s = c.start(o);
  if (args.balls !== undefined && args.balls !== null) s.balls = floorBalls(c, s, args.balls);
  return s;
}

function floorReport(c: Core, s: S) {
  const f = c.frame(s);
  const row = c.bottom(s);
  const width = 2 * f.radius;
  return {
    bottleRadius: round(f.radius),
    bottleX: row.map((p) => round(p.x)),
    gapsInBottleWidths: row.slice(1).map((p, i) => round((p.x - row[i].x - width) / width)),
    draggable: s.balls.map((x, i) => {
      const [lo, hi] = c.limits(s, i + 1);
      return { bottle: i + 2, x: round(x), canGoFrom: round(lo), canGoTo: round(Math.max(lo, hi)) };
    }),
  };
}

/** What the built pile shows, measured on the pile itself. */
function pileReport(c: Core, s: S) {
  const pile = c.build(s);
  const q = c.inspect(s, pile);
  const f = c.frame(s);
  const width = 2 * f.radius;
  const share = (v: number | null) => (v === null ? null : round(v / width));
  const mid = 2 * s.n - 1;
  const top = pile.layers;
  const parts: string[] = [];
  if (q.holds) {
    parts.push(`Every one of the ${top} layers keeps the pattern. Layer ${top} is level and is the floor layer slid parallel to the walls.`);
  } else {
    parts.push(`The pattern first breaks at layer ${q.brokenAt}.`);
    if (!pile.complete && pile.stopped) {
      parts.push(`The drawing stops in layer ${pile.stopped.row + 1} of ${top} because the next bottle has nowhere to go.`);
    } else {
      parts.push(q.topSpread !== null && q.topSpread < 1e-6
        ? `All ${top} layers are drawn and layer ${top} happens to be level.`
        : `All ${top} layers are drawn, but layer ${top} is not level.`);
    }
    if (q.overlaps || q.through) parts.push("Some bottles overlap or cross a wall, so this is not a real stack.");
  }
  if (q.midTilt !== null && q.midBend !== null) {
    if (q.midBend >= 1e-6) parts.push(`Layer ${mid} is not a straight line.`);
    else if (Math.abs(q.midTilt) < 1e-6) parts.push(`Layer ${mid} is a straight, level line.`);
    else parts.push(`Layer ${mid} is a straight line tilted ${round(Math.abs(q.midTilt))} degrees, ${q.midTilt > 0 ? "rising" : "falling"} to the right.`);
  }
  return {
    layersWanted: top,
    layersStarted: pile.rows.length,
    bottlesPerLayer: pile.rows.map((r) => r.length),
    complete: pile.complete,
    stoppedAt: pile.stopped ? { layer: pile.stopped.row + 1, bottle: pile.stopped.k + 1 } : null,
    patternHolds: q.holds,
    breaksAtLayer: q.brokenAt,
    overlappingPairs: q.overlaps,
    bottlesThroughAWall: q.through,
    middleLayer: mid,
    middleLayerTiltDegrees: q.midTilt === null ? null : round(q.midTilt),
    middleLayerBendInBottleWidths: share(q.midBend),
    topLayer: top,
    topLayerHeightSpreadInBottleWidths: share(q.topSpread),
    summary: parts.join(" "),
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    stack: {
      describe: "Build the pile for a rack with the page's own method and report what it shows: whether the layers keep the N, N-1 pattern, where it breaks, the tilt and bend of layer 2N-1 (positive tilt rises to the right) and how far layer 4N-3 is from level. n 3..10, wall angle 60..120 in half degrees, size 0..100; balls (optional) are the x of the n-2 draggable floor bottles, else the opening places.",
      args: '{ "n": 3, "angle": 84, "size": 50 }',
      run: (args) => {
        const s = rack(c, args);
        return { n: s.n, angle: s.angle, size: s.size, floor: floorReport(c, s), pile: pileReport(c, s) };
      },
    },
    move_bottle: {
      describe: "Drag one floor bottle (numbered from 1 at the left; only 2..n-1 move) to canvas x, pushing neighbours as the page does, then rebuild the pile. Takes the same n, angle, size and optional balls as stack.",
      args: '{ "n": 3, "angle": 84, "size": 0, "bottle": 2, "x": 0 }',
      run: (args) => {
        const s = rack(c, args);
        const bottle = num(args, "bottle");
        const next = c.moveBall(s, bottle - 1, num(args, "x"));
        if (!next) throw new Error(`"bottle" must be a whole number from 2 to ${s.n - 1}`);
        return { n: next.n, angle: next.angle, size: next.size, balls: next.balls, floor: floorReport(c, next), pile: pileReport(c, next) };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Slanted Rack state version ${stateVersion}`);
  const c = core();
  const o = options(c, state);
  if (typeof state.statement !== "boolean" || typeof state.radii !== "boolean") {
    throw new Error('saved "statement" and "radii" must be true or false');
  }
  const s = c.start({ ...o, statement: state.statement, radii: state.radii });
  s.balls = floorBalls(c, s, state.balls);
  return {
    stateVersion, n: s.n, angle: s.angle, size: s.size, balls: s.balls,
    walls: s.angle === 90 ? "upright" : "slanted",
    statementShown: s.statement, radiiShown: s.radii,
    claimSeenInASlantedRack: c.result(s) === "done",
    floor: floorReport(c, s),
    pile: pileReport(c, s),
    note: "This is a demonstration with nothing to win. The page records it as done when the statement is shown on a slanted rack whose pile keeps the pattern throughout.",
  };
}
