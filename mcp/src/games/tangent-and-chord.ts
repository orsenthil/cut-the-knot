/*
 * run_game_logic actions and saved-position reader for Common Chord and a
 * Tangent. Real core: tangent-and-chord/tangent-and-chord-core.js -> src/generated/cores.js
 * at build time. The two circles, the tangent point M, the goal state and the
 * status line all come from TangentAndChordCore; this file only validates,
 * reports and measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type S = { A: Pt; B: Pt; distO: number; distQ: number; showNames: boolean; showHint: boolean };
type Construction = { mid: Pt; end: Pt; O: Pt; Q: Pt };
type Facts = {
  A: Pt; B: Pt; mid: Pt; end: Pt; O: Pt | null; Q: Pt | null;
  M: Pt | null; tangentEnd: Pt | null; rO: number; rQ: number;
  noDraw: boolean; finished: boolean; showHint: boolean; hintEnabled: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  start(): S; construction(s: S): Construction; compute(s: S): Facts;
  move(s: S, name: string, q: Pt): S; describe(f: Facts, s: S): string;
  dist(p: Pt, q: Pt): number; angle(v: Pt, p: Pt, q: Pt): number;
  clampPoint(q: Pt): Pt;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentAndChordCore: Core }>)["tangent-and-chord"].TangentAndChordCore;

const KEYS = ["A", "B", "distO", "distQ", "showNames", "showHint"];
const HANDLES = ["A", "B", "O", "Q"];
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null) => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const has = (v: Json, k: string) => Object.prototype.hasOwnProperty.call(v, k);

/** The corners of the board the page keeps A and B inside (from the core's own clamp). */
function bounds(C: Core): { lo: Pt; hi: Pt } {
  return {
    lo: C.clampPoint({ x: -1e9, y: -1e9 }),
    hi: C.clampPoint({ x: 1e9, y: 1e9 }),
  };
}

/** The range move() can give the signed distances: it clamps the projection to +/- 220. */
function signedBounds(C: Core): { lo: number; hi: number } {
  const a = C.move(C.start(), "O", { x: -1e9, y: -1e9 }).distO;
  const b = C.move(C.start(), "O", { x: 1e9, y: 1e9 }).distO;
  return { lo: Math.min(a, b), hi: Math.max(a, b) };
}

function pointArg(C: Core, v: unknown, label: string): Pt {
  const { lo, hi } = bounds(C);
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < lo.x || x > hi.x || y < lo.y || y > hi.y) {
    throw new Error(`${label} must be {x,y} with x from ${lo.x} to ${hi.x} and y from ${lo.y} to ${hi.y}`);
  }
  return { x, y };
}

function signedArg(C: Core, v: unknown, label: string): number {
  const { lo, hi } = signedBounds(C);
  if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a number from ${lo} to ${hi}`);
  }
  return v;
}

function boolArg(v: unknown, label: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${label} must be true or false`);
  return v;
}

/** Copy the six fields of a position, requiring all of them when partial is false. */
function apply(C: Core, s: S, src: Json, partial: boolean, label: string): S {
  for (const k of Object.keys(src)) if (!KEYS.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  const out = { ...s };
  for (const k of ["A", "B"] as const) {
    if (!partial && !has(src, k)) throw new Error(`${label} is missing ${k}`);
    if (has(src, k)) out[k] = pointArg(C, src[k], `${label} ${k}`);
  }
  for (const k of ["distO", "distQ"] as const) {
    if (!partial && !has(src, k)) throw new Error(`${label} is missing ${k}`);
    if (has(src, k)) out[k] = signedArg(C, src[k], `${label} ${k}`);
  }
  for (const k of ["showNames", "showHint"] as const) {
    if (!partial && !has(src, k)) throw new Error(`${label} is missing ${k}`);
    if (has(src, k)) out[k] = boolArg(src[k], `${label} ${k}`);
  }
  return out;
}

/** A position from action arguments: the opening one, with any field replaced. */
function picture(C: Core, a: Json): S {
  return apply(C, C.start(), a, true, "arguments");
}

const stateOf = (s: S) => ({
  A: pt(s.A), B: pt(s.B), distO: r6(s.distO), distQ: r6(s.distQ),
  showNames: s.showNames, showHint: s.showHint,
});

function report(C: Core, s: S) {
  const f = C.compute(s), c = C.construction(s);
  const AB = C.dist(f.A, f.B), BM = f.M ? C.dist(f.B, f.M) : null;
  const atB = f.M ? (C.angle(f.B, f.A, c.Q) * 180) / Math.PI : null;
  const atM = f.M ? (C.angle(f.B, f.M, c.Q) * 180) / Math.PI : null;
  return {
    position: stateOf(s),
    points: { A: pt(f.A), B: pt(f.B), O: pt(c.O), Q: pt(c.Q), M: pt(f.M), tangentEnd: pt(f.tangentEnd) },
    midpointOfAB: pt(c.mid), perpendicularBisectorEnd: pt(c.end),
    radii: { O: r6(f.rO), Q: r6(f.rQ) },
    lengths: { AB: r6(AB), BM: BM === null ? null : r6(BM), difference: BM === null ? null : r6(BM - AB) },
    centreDistance: r6(C.dist(c.O, c.Q)),
    anglesDegrees: atB === null || atM === null ? null : { ABQ: r6(atB), MBQ: r6(atM) },
    noDraw: f.noDraw, finished: f.finished, hintEnabled: f.hintEnabled, hintShown: f.showHint,
    goal: f.M === null ? null : {
      QOnCircleO: f.finished,
      chordEqualsTangent: Math.abs(AB - C.dist(f.B, f.M)) < 1,
      BQBisectsABM: atB !== null && atM !== null && Math.abs(atB - atM) < 0.05,
    },
    says: C.describe(f, s),
  };
}

const POINTS = "A and B are {x,y} on the 400 by 300 board (x 12..388, y 12..288); distO and distQ are signed distances from the midpoint of AB along its perpendicular bisector (-220..220); showNames and showHint are booleans. Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the two circles through A and B, their centres O and Q, the tangent to (O) at B meeting (Q) again at M, and the status line. Reports every point, the radii, the lengths AB and BM, and whether Q lies on (O). " + POINTS,
      args: '{"distQ":-38.107084,"showHint":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    move_handle: {
      describe: "Drag one of the four handles A, B, O or Q to {x,y} with the core's own move() rule (A and B clamp to the board; O and Q slide along the perpendicular bisector) and report the resulting figure. Optional from overrides the opening position. " + POINTS,
      args: '{"name":"Q","to":{"x":180,"y":20}}',
      run: (args) => {
        const C = core();
        for (const k of Object.keys(args)) if (!["name", "to", "from"].includes(k)) throw new Error(`arguments have an unknown field "${k}"`);
        const name = args.name;
        if (typeof name !== "string" || !HANDLES.includes(name)) throw new Error('argument "name" must be A, B, O or Q');
        const to = pointArg(C, args.to, 'argument "to"');
        if (args.from !== undefined && !isPlain(args.from)) throw new Error('argument "from" must be an object');
        const s = C.move(picture(C, isPlain(args.from) ? args.from : {}), name, to);
        return { handle: name, draggedTo: pt(to), ...report(C, s) };
      },
    },
    equal_lengths: {
      describe: "Check the illustration's claim: when Q lies on circle O, AB equals the tangent piece BM and BQ bisects angle ABM. Reports both lengths, both angle halves, the centre distance and the radius of (O). " + POINTS,
      args: '{"distQ":-38.107084}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s), c = C.construction(s);
        if (f.noDraw || !f.M) return { holds: false, note: C.describe(f, s) };
        const AB = C.dist(f.A, f.B), BM = C.dist(f.B, f.M);
        const atB = (C.angle(f.B, f.A, c.Q) * 180) / Math.PI;
        const atM = (C.angle(f.B, f.M, c.Q) * 180) / Math.PI;
        return {
          AB: r6(AB), BM: r6(BM), difference: r6(BM - AB),
          OQ: r6(C.dist(c.O, c.Q)), radiusO: r6(f.rO),
          angleABQDegrees: r6(atB), angleMBQDegrees: r6(atM),
          holds: f.finished && Math.abs(AB - BM) < 1 && Math.abs(atB - atM) < 0.05,
          note: "Q on (O) makes AB and BM equal, and BQ bisects the angle at B.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent and Chord state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent and Chord position must be an object");
  const C = core(), s = apply(C, C.start(), state, false, "saved Tangent and Chord position"), opening = C.start();
  const openingPicture = (["A", "B"] as const).every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    s.distO === opening.distO && s.distQ === opening.distQ && s.showNames && !s.showHint;
  return {
    stateVersion, kind: "demo", openingPicture,
    showNames: s.showNames, hintRequested: s.showHint,
    ...report(C, s),
    note: "An illustration with no win or loss. " + C.describe(C.compute(s), s),
  };
}
