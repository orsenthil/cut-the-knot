/*
 * run_game_logic actions and saved-position reader for Fill Cardioid.
 *
 * Everything is computed with the game's real core
 * (fill-cardioid/fill-cardioid-core.js, copied into src/generated/cores/ at
 * build time as cores["fill-cardioid"]). A black circle of radius R has a
 * fixed point A on it; each painted circle is centred on a dot of the black
 * circle and passes through A, and together they fill a cardioid with its
 * cusp at A. Angles are degrees anticlockwise from A about the black circle's
 * centre. Board coordinates are the page's: x to the right, y downwards.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Disc { x: number; y: number; r: number; }

interface FillState {
  dots: number[][];
  dot: Pt;
  angle: number;
  seen: number;
  fresh: boolean;
}

interface FillCoreType {
  R: number; CENTER: Pt; A: Pt; SECTORS: number;
  start(): FillState;
  radiusAt(x: number, y: number): number;
  angleOf(x: number, y: number): number;
  turn(state: FillState, degrees: number): FillState;
  circles(state: FillState): Disc[];
  eighths(state: FillState): number;
  result(state: FillState): string | null;
  cardioidPoint(f: number): Pt;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): FillCoreType => {
  const entry = (cores as unknown as Record<string, { FillCardioidCore: FillCoreType } | undefined>)["fill-cardioid"];
  if (!entry?.FillCardioidCore) {
    throw new Error(
      'the generated cores have no "fill-cardioid" entry yet: add ' +
      '"fill-cardioid/fill-cardioid-core.js": ["FillCardioidCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.FillCardioidCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000;
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const rad = (deg: number): number => (deg * Math.PI) / 180;

/** The circle at a dot, and the ideal point where the exact circle at that angle touches the cardioid. */
function circleOut(C: FillCoreType, d: Pt, angle: number) {
  const touch = C.cardioidPoint(rad(angle));
  return {
    centre: { x: d.x, y: d.y },
    angle,
    radius: C.radiusAt(d.x, d.y),
    distanceCentreToA: r3(Math.hypot(d.x - C.A.x, d.y - C.A.y)),
    touchesIdealHeartNear: pt(touch),
    centreToTouchPoint: r3(Math.hypot(touch.x - d.x, touch.y - d.y)),
  };
}

/** The farthest any painted circle gets from A along the ray at `deg`, or 0 if none reaches that way. */
function reach(C: FillCoreType, discs: Disc[], deg: number): number {
  const ux = Math.cos(rad(deg));
  const uy = -Math.sin(rad(deg));
  let best = 0;
  for (const c of discs) {
    const dx = c.x - C.A.x;
    const dy = c.y - C.A.y;
    const along = dx * ux + dy * uy;
    const disc = along * along - (dx * dx + dy * dy) + c.r * c.r;
    if (disc >= 0) best = Math.max(best, along + Math.sqrt(disc));
  }
  return best;
}

function reachTable(C: FillCoreType, discs: Disc[]) {
  return [45, 90, 135, 180, 225, 270, 315].map((direction) => {
    const p = C.cardioidPoint(rad(direction));
    const ideal = Math.hypot(p.x - C.A.x, p.y - C.A.y);
    const painted = reach(C, discs, direction);
    return { direction, painted: r3(painted), idealHeart: r3(ideal), shortfall: r3(ideal - painted) };
  });
}

/** The eighths of the black circle, split by the saved bit mask. */
function eighthRanges(C: FillCoreType, seen: number) {
  const visited: string[] = [];
  const missing: string[] = [];
  const width = 360 / C.SECTORS;
  for (let i = 0; i < C.SECTORS; i++) {
    (seen & (1 << i) ? visited : missing).push(`${i * width} to ${(i + 1) * width} degrees`);
  }
  return { visited, missing };
}

export function actions(): GameActions {
  return {
    paint_circle: {
      describe:
        "Paint one circle on a fresh board with the dot at `angle` degrees (anticlockwise from A), using the core. Returns the circle's whole-unit centre and radius, and the point of the ideal cardioid (seen from A in the direction `angle`) where the exact circle at that angle touches it.",
      args: '{ "angle": 90 }',
      run: (args) => {
        const C = core();
        const angle = num(args, "angle");
        const s = C.turn(C.start(), angle);
        return {
          blackCircle: { centre: C.CENTER, radius: C.R },
          A: C.A,
          circle: circleOut(C, s.dot, r3(s.angle)),
          note:
            "The painted radius is the distance from the dot to A cut to a whole number, so the circle misses A by less than one unit. The touch point is computed for the exact circle, the mirror image of A in the tangent at the exact point of the black circle; because the board uses whole units, centreToTouchPoint can differ a little from the radius.",
        };
      },
    },

    paint_round: {
      describe:
        "Paint circles every `step` degrees (a whole number, 1 to 180) all the way round with the core, starting at angle 0, and compare how far from A the painted circles reach in seven directions with the ideal cardioid r = 2R(1 - cos f). A large step shows what a few circles leave short; step 1 fills the heart closely.",
      args: '{ "step": 45 }',
      run: (args) => {
        const C = core();
        const step = num(args, "step");
        if (!Number.isInteger(step) || step < 1 || step > 180) {
          throw new Error(`argument "step" must be a whole number from 1 to 180, got ${JSON.stringify(args.step)}`);
        }
        let s = C.start();
        for (let a = 0; a < 360; a += step) s = C.turn(s, a - s.angle);
        const discs = C.circles(s);
        return {
          step,
          circlesPainted: discs.length,
          eighthsVisited: C.eighths(s),
          result: C.result(s),
          reachFromA: reachTable(C, discs),
          note:
            "Directions are degrees measured from the ray that runs from the black circle's centre out through A. `painted` is the farthest point of any painted circle on that ray; a negative shortfall means the whole-unit circles stick slightly past the ideal curve. The circle at angle 0 is centred on A and has radius 0.",
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: FillCoreType, state: Json): FillState {
  const bad = (why: string): never => {
    throw new Error(`saved Fill Cardioid position: ${why}`);
  };
  const { dots, dot, angle, seen, fresh } = state;
  if (!Array.isArray(dots)) bad(`"dots" must be an array of [x, y] pairs, got ${JSON.stringify(dots)}`);
  const list = (dots as unknown[]).map((d, i) => {
    if (!Array.isArray(d) || d.length !== 2 || !d.every((v) => Number.isInteger(v))) {
      bad(`"dots"[${i}] must be a pair of whole numbers, got ${JSON.stringify(d)}`);
    }
    const [x, y] = d as number[];
    if (Math.abs(Math.hypot(x - C.CENTER.x, y - C.CENTER.y) - C.R) >= 1.5) {
      bad(`"dots"[${i}] (${x}, ${y}) is not on the black circle`);
    }
    return [x, y];
  });
  if (!isPlain(dot) || !Number.isInteger(dot.x) || !Number.isInteger(dot.y)) {
    bad(`"dot" must be a point with whole x and y, got ${JSON.stringify(dot)}`);
  }
  const p = dot as unknown as Pt;
  if (typeof angle !== "number" || !(angle >= 0 && angle < 360)) {
    bad(`"angle" must be a number from 0 up to 360, got ${JSON.stringify(angle)}`);
  }
  const all = (1 << C.SECTORS) - 1;
  if (!Number.isInteger(seen) || (seen as number) < 0 || (seen as number) > all) {
    bad(`"seen" must be a whole number from 0 to ${all}, got ${JSON.stringify(seen)}`);
  }
  if (typeof fresh !== "boolean") bad(`"fresh" must be true or false, got ${JSON.stringify(fresh)}`);
  const last = list.length ? list[list.length - 1] : [C.A.x, C.A.y];
  if (p.x !== last[0] || p.y !== last[1]) {
    bad(`"dot" must be ${list.length ? "the newest painted dot" : "on A when nothing is painted"}`);
  }
  if ((list.length === 0) !== (seen === 0)) bad(`"seen" ${JSON.stringify(seen)} does not fit ${list.length} painted dots`);
  return { dots: list, dot: { x: p.x, y: p.y }, angle: angle as number, seen: seen as number, fresh: fresh as boolean };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Fill Cardioid state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Fill Cardioid position must be an object with dots, dot, angle, seen and fresh");
  const C = core();
  const s = savedState(C, state);
  const discs = C.circles(s);
  const result = C.result(s);
  return {
    blackCircle: { centre: C.CENTER, radius: C.R },
    A: C.A,
    circlesPainted: discs.length,
    newestCircle: discs.length ? circleOut(C, s.dot, s.angle) : null,
    largestRadius: discs.reduce((m, c) => Math.max(m, c.r), 0),
    eighthsVisited: C.eighths(s),
    eighths: eighthRanges(C, s.seen),
    reachFromA: reachTable(C, discs),
    result,
    finished: result === "done",
    note: result === "done"
      ? "The dot has had a place in each of the 8 parts of the black circle. Gaps can remain between circles; reachFromA shows how close the paint gets to the ideal heart."
      : "This is a demo with nothing to win or lose; it counts as done once the dot has had a place in each of the 8 parts of the black circle.",
  };
}
