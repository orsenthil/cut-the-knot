/*
 * run_game_logic actions and saved-position reader for Morley Hypo.
 *
 * Everything is computed with the game's real core
 * (morley-hypo/morley-hypo-core.js, copied into src/generated/cores/ at build
 * time as cores["morley-hypo"]). A hypocycloid with n + 1 cusps is
 * (n - 1)x = n t - 1/t^n with |t| = 1. Choosing k "turns" t1..tk on the unit
 * circle, every way of keeping j of them gives one more curve
 * (n - 1)x = S + (n - j)t - 1/(P t^(n-j)), S the sum and P the product of the
 * kept turns, with n + 1 - j cusps; with two cusps it is a straight segment.
 * Coordinates are the page's board units: x to the right, y downwards,
 * canvas 400 x 250. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface MorleyState {
  cusps: number;
  count: number;
  angles: number[];
  explored: boolean;
}

interface Curve {
  size: number;
  subset: number[];
  cusps: number;
  colour: string;
  path: Pt[];
}

interface MorleyCoreType {
  SCALE: number;
  CENTRE: Pt;
  CONTROL: { x: number; y: number; r: number };
  CUSP_CHOICES: number[];
  TURN_CHOICES: number[];
  unit(angle: number): Pt;
  maxTurns(cusps: number): number;
  defaultAngle(i: number): number;
  curvePoint(order: number, turns: Pt[], u: Pt): Pt;
  cuspTurns(order: number, turns: Pt[]): Pt[];
  start(options?: { explored?: boolean }): MorleyState;
  move(state: MorleyState, m: Json): MorleyState | null;
  result(state: MorleyState): string | null;
  describe(state: MorleyState): string;
  geometry(state: MorleyState): { curves: Curve[]; control: unknown; handles: Pt[] };
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MorleyCoreType => {
  const entry = (cores as unknown as Record<string, { MorleyHypoCore: MorleyCoreType } | undefined>)["morley-hypo"];
  if (!entry?.MorleyHypoCore) {
    throw new Error(
      'the generated cores have no "morley-hypo" entry yet: add ' +
      '"morley-hypo/morley-hypo-core.js": ["MorleyHypoCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MorleyHypoCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt3 = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 250, centre (200, 125), 50 units per unit of the complex plane. " +
  "A curve that keeps j of the k turns has cusps - j cusps; a curve with 2 cusps is a straight segment. " +
  "cuspPoints are where the core's cuspTurns put the curve's cusps; segmentOff is how far the curve strays from the line " +
  "through its two cusps (near zero when it is the straight segment Morley promises).";

/** The cusp points of one curve of the family, in board units. */
function cuspPoints(C: MorleyCoreType, s: MorleyState, subset: number[]): Pt[] {
  const turns = subset.map((i) => C.unit(s.angles[i]));
  const order = s.cusps - 1;
  return C.cuspTurns(order, turns).map((u) => {
    const z = C.curvePoint(order, turns, u);
    return pt3({ x: C.CENTRE.x + z.x * C.SCALE, y: C.CENTRE.y + z.y * C.SCALE });
  });
}

/** Largest distance of a sampled path from the line through two points. */
function offLine(path: Pt[], a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return Math.max(...path.map((p) => Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len));
}

function summary(C: MorleyCoreType, s: MorleyState): Json {
  const g = C.geometry(s);
  return {
    cusps: s.cusps,
    turns: s.count,
    angles: s.angles.slice(0, s.count).map(r6),
    handles: g.handles.map(pt3),
    curveCount: g.curves.length,
    curves: g.curves.map((c) => {
      const cp = cuspPoints(C, s, c.subset);
      const out: Json = {
        keptTurns: c.subset.map((i) => i + 1),
        cusps: c.cusps,
        colour: c.colour,
        cuspPoints: cp,
      };
      if (c.cusps === 2 && cp.length === 2) out.segmentOff = r3(offLine(c.path, cp[0], cp[1]));
      return out;
    }),
    status: C.describe(s),
  };
}

function stateFrom(C: MorleyCoreType, args: Json): MorleyState {
  const cusps = num(args, "cusps", 4);
  if (!C.CUSP_CHOICES.includes(cusps)) {
    throw new Error(`argument "cusps" must be one of ${C.CUSP_CHOICES.join(", ")}, got ${cusps}`);
  }
  const max = C.maxTurns(cusps);
  const count = num(args, "turns", 1);
  if (!Number.isInteger(count) || count < 1 || count > max) {
    throw new Error(`argument "turns" must be a whole number from 1 to ${max} for ${cusps} cusps, got ${count}`);
  }
  const base = C.start();
  const raw = args["angles"];
  let angles = base.angles;
  if (raw !== undefined && raw !== null) {
    if (!Array.isArray(raw) || raw.length < count || raw.length > C.TURN_CHOICES.length ||
        !raw.every((a) => typeof a === "number" && Number.isFinite(a))) {
      throw new Error(`argument "angles" must be ${count} to ${C.TURN_CHOICES.length} finite numbers (radians on the small circle), got ${JSON.stringify(raw)}`);
    }
    angles = base.angles.map((a, i) => (i < raw.length ? (raw[i] as number) : a));
  }
  return { cusps, count, angles, explored: true };
}

export function actions(): GameActions {
  return {
    family: {
      describe:
        "Compute the family of curves for a number of cusps (4 to 9), a number of turns (1 up to cusps - 2, at most 5) and the turns' angles in radians on the small circle (omit for the page's evenly spread starting dots). Returns every curve drawn (2^turns of them), each with the turns it keeps, its cusp count and its cusp points, and for a 2-cusp curve how far it strays from the straight segment.",
      args: '{ "cusps": 5, "turns": 2, "angles": [0.75, 2.06] }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    glide: {
      describe:
        "Move one dot (index from 0) to a new angle on the small circle, from a starting picture of `cusps` cusps and `turns` turns, and compare the cusp points of every curve before and after. The original curve never changes; each curve that keeps the moved turn does.",
      args: '{ "cusps": 5, "turns": 2, "index": 0, "angle": 1.5 }',
      run: (args) => {
        const C = core();
        const before = stateFrom(C, { cusps: args["cusps"], turns: args["turns"] });
        const index = num(args, "index");
        const angle = num(args, "angle");
        const after = C.move(before, { type: "turn", index, angle });
        if (!after) {
          throw new Error(`argument "index" must be a whole number from 0 to ${before.count - 1}, and "angle" a finite number; got ${JSON.stringify(args.index)}, ${JSON.stringify(args.angle)}`);
        }
        return {
          index,
          angleFrom: r6(before.angles[index]),
          angleTo: r6(angle),
          before: summary(C, before),
          after: summary(C, after),
          note: NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Morley Hypo state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Morley Hypo position must be an object with cusps, count, angles and explored");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Morley Hypo position: ${why}`);
  };
  const { cusps, count, angles, explored } = state;
  if (typeof cusps !== "number" || !C.CUSP_CHOICES.includes(cusps)) {
    bad(`"cusps" must be one of ${C.CUSP_CHOICES.join(", ")}, got ${JSON.stringify(cusps)}`);
  }
  const c = cusps as number;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > C.maxTurns(c)) {
    bad(`"count" must be a whole number from 1 to ${C.maxTurns(c)} for ${c} cusps, got ${JSON.stringify(count)}`);
  }
  if (!Array.isArray(angles) || angles.length !== C.TURN_CHOICES.length ||
      !angles.every((a) => typeof a === "number" && Number.isFinite(a))) {
    bad(`"angles" must be ${C.TURN_CHOICES.length} finite numbers, got ${JSON.stringify(angles)}`);
  }
  if (typeof explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  const s: MorleyState = { cusps: c, count: count as number, angles: angles as number[], explored: explored as boolean };
  return {
    valid: true,
    explored: s.explored,
    result: C.result(s),
    finished: s.explored,
    ...summary(C, s),
    note:
      "This is a demonstration with no win or loss: the page marks a play done once a button or dot has been used, " +
      "which is the saved explored flag, so finished follows it. " + NOTE,
  };
}
