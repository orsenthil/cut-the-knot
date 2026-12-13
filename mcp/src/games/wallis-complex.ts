/*
 * run_game_logic actions and saved-position reader for Wallis' Complex Picture.
 *
 * Wallis' construction for "impossible" numbers, all computed with the game's
 * real core (wallis-complex/wallis-complex-core.js, copied into
 * src/generated/cores/ at build time as cores["wallis-complex"]). A is a point
 * on a line and P a point above it; C is the foot of the perpendicular from P,
 * and T sets the circle's radius r = PB. While r >= d = PC the circle cuts the
 * line in B and B' (mirrored about C); when r < d it misses the line, so Wallis
 * cuts it with the circle on diameter PC instead: B and B' are off the line,
 * still at distance r from P, and the angle at B is right (Thales).
 *
 * The algebra: with c = AC, d = PC and r = PB, the shadow x = Ab of B on the
 * line is a root of x^2 - 2cx + (c^2 + d^2 - r^2) = 0, i.e. x = c +/- sqrt(r^2 - d^2).
 * The discriminant r^2 - d^2 decides: positive, the roots are real and B is on
 * the line; negative, they are the complex pair c +/- i*sqrt(d^2 - r^2) and B
 * is off it. In the page's special case c = r the quadratic is x^2 - bx + a
 * (b = 2r, a = d^2) and the complex roots are r +/- i*sqrt(d^2 - r^2).
 * Coordinates are board units: x to the right, y downwards, canvas 480 x 360.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface WallisOptions { names: boolean; hint: boolean; }
interface WallisState { A: Pt; P: Pt; T: Pt; options: WallisOptions; explored: boolean; }
interface WallisGeometry {
  A: Pt; P: Pt; T: Pt; Ap: Pt; C: Pt; B: Pt; Bp: Pt; b: Pt; bp: Pt;
  r: number; d: number; complex: boolean;
  circleP: { c: Pt; r: number };
  circlePC: { c: Pt; r: number } | null;
  rightAngles: { vertex: Pt; p: Pt; q: Pt }[];
  AC: number; Ab: number; Abp: number; CB: number;
  quadratic: { linear: number; constant: number };
  discriminant: number;
}

interface WallisComplexCoreType {
  VIEW: { width: number; height: number };
  MARGIN: number;
  START: { A: Pt; P: Pt; T: Pt };
  POINTS: string[];
  OPTIONS: string[];
  point(x: number, y: number): Pt;
  dist(p: Pt, q: Pt): number;
  clampPoint(p: unknown): Pt | null;
  start(options?: Partial<WallisOptions>): WallisState;
  reset(s: WallisState): WallisState;
  move(s: WallisState, name: string, p: Pt): WallisState;
  setOption(s: WallisState, name: string, value: boolean): WallisState;
  geometry(s: WallisState): WallisGeometry;
  result(s?: WallisState): null;
  describe(s: WallisState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): WallisComplexCoreType => {
  const entry = (cores as unknown as Record<string, { WallisComplexCore: WallisComplexCoreType } | undefined>)["wallis-complex"];
  if (!entry?.WallisComplexCore) {
    throw new Error(
      'the generated cores have no "wallis-complex" entry yet: add ' +
      '"wallis-complex/wallis-complex-core.js": ["WallisComplexCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.WallisComplexCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const pt = (p: Pt, f: (v: number) => number = r3): Pt => ({ x: f(p.x), y: f(p.y) });

const NOTE =
  "Board units: x to the right, y downwards, canvas 480 x 360. A lies on the line, P is above it, C is the foot of " +
  "the perpendicular from P, and T sets the circle's radius r = PB. c = AC, d = PC. The discriminant r^2 - d^2 " +
  "decides the branch: at least 0 the circle cuts the line at B and B' (real roots c +/- sqrt(r^2 - d^2)); below 0 " +
  "it misses it and the roots are the complex pair c +/- i sqrt(d^2 - r^2).";

/** A point argument as [x, y] or { x, y }, validated. */
function pointArg(v: unknown, name: string): Pt {
  if (Array.isArray(v) && v.length === 2 && v.every(finite)) {
    return { x: v[0] as number, y: v[1] as number };
  }
  if (isPlain(v) && finite(v.x) && finite(v.y)) {
    return { x: v.x as number, y: v.y as number };
  }
  throw new Error(`argument "${name}" must be a point [x, y] with finite numbers, got ${JSON.stringify(v)}`);
}

/** The saved state a page would have: the opening position with any given points dragged into place. */
function stateFrom(C: WallisComplexCoreType, args: Json): WallisState {
  let s = C.start({
    names: args["names"] === undefined ? true : !!args["names"],
    hint: args["hint"] === undefined ? true : !!args["hint"],
  });
  for (const name of C.POINTS) {
    const v = args[name];
    if (v === undefined || v === null) continue;
    s = C.move(s, name, pointArg(v, name));
  }
  return s;
}

/** The roots of x^2 - 2cx + (c^2 + d^2 - r^2) = 0, real or a conjugate pair. */
function rootsOf(c: number, d: number, r: number): Json {
  const disc = r * r - d * d;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    return {
      kind: "real",
      discriminant: r6(disc),
      values: [r6(c - s), r6(c + s)],
      merged: Math.abs(disc) < 1e-9,
      note: "The two shadows of B and B' on the line are these two real roots.",
    };
  }
  const im = Math.sqrt(-disc);
  return {
    kind: "complex",
    discriminant: r6(disc),
    pair: { real: r6(c), imaginary: r6(im) },
    conjugate: { real: r6(c), imaginary: r6(-im) },
    note: "No point of the line works: the two roots are a conjugate pair, which is what Wallis drew off the line.",
  };
}

/** Everything the core computes from a position, rounded for reading. */
function summary(C: WallisComplexCoreType, s: WallisState): Json {
  const g = C.geometry(s);
  const disc = g.discriminant;
  const c = g.AC;
  const touched = Math.abs(g.r - g.d) < 1e-9;
  const identity = g.complex
    ? {
      statement: "PC^2 = PB^2 + CB^2 (Thales: the angle at B is right)",
      left: r6(g.d * g.d),
      right: r6(g.r * g.r + g.CB * g.CB),
      holds: near(g.d * g.d, g.r * g.r + g.CB * g.CB),
    }
    : {
      statement: "PB^2 = PC^2 + CB^2 (Pythagoras in the right triangle PCB)",
      left: r6(g.r * g.r),
      right: r6(g.d * g.d + g.CB * g.CB),
      holds: near(g.r * g.r, g.d * g.d + g.CB * g.CB),
    };
  // The quadratic at the shadows (real case) or at the complex pair.
  const residual = (x: number, y: number): number => {
    const re = x * x - y * y + g.quadratic.linear * x + g.quadratic.constant;
    const im = 2 * x * y + g.quadratic.linear * y;
    return Math.hypot(re, im);
  };
  const im = disc < 0 ? Math.sqrt(-disc) : 0;
  const residuals = disc >= 0
    ? [residual(g.Ab, 0), residual(g.Abp, 0)]
    : [residual(c, im), residual(c, -im)];
  return {
    points: {
      A: pt(g.A), P: pt(g.P), T: pt(g.T), C: pt(g.C),
      B: pt(g.B), Bp: pt(g.Bp), b: pt(g.b), bp: pt(g.bp),
    },
    distances: { r: r6(g.r), d: r6(g.d), AC: r6(g.AC), Ab: r6(g.Ab), Abp: r6(g.Abp), CB: r6(g.CB) },
    branch: g.complex ? "off the line (complex roots)" : touched ? "touching at C (merged roots)" : "on the line (real roots)",
    complex: g.complex,
    discriminant: r6(disc),
    quadratic: {
      for: "x = Ab",
      equation: "x^2 - 2c x + (c^2 + d^2 - r^2) = 0",
      linear: r6(g.quadratic.linear),
      constant: r6(g.quadratic.constant),
      roots: rootsOf(c, g.d, g.r),
      holdsAtRoots: residuals.every((v) => v < 1e-6),
    },
    pageForm: Math.abs(c - g.r) < 1e-9
      ? {
        equation: "x^2 - b x + a with b = 2r and a = d^2 (the old page's choice AC = PB)",
        b: r6(2 * g.r),
        a: r6(g.d * g.d),
        roots: g.complex ? "r +/- i sqrt(d^2 - r^2)" : "r +/- sqrt(r^2 - d^2)",
      }
      : null,
    differenceOfSquares: g.complex
      ? { statement: "PC^2 - PB^2 = CB^2", value: r6(g.d * g.d - g.r * g.r), CB2: r6(g.CB * g.CB), holds: near(g.d * g.d - g.r * g.r, g.CB * g.CB) }
      : { statement: "PB^2 - PC^2 = CB^2", value: r6(g.r * g.r - g.d * g.d), CB2: r6(g.CB * g.CB), holds: near(g.r * g.r - g.d * g.d, g.CB * g.CB) },
    identity,
    heightOfB: g.complex ? r6(g.B.y) : r6(g.A.y),
    circleOnPC: g.circlePC ? { centre: pt(g.circlePC.c), radius: r6(g.circlePC.r) } : null,
    rightAngleAt: g.complex ? "B and B'" : "C",
    status: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Draw Wallis' picture for the given points and read it: A on the line, P above it (C is the foot of the perpendicular), T sets the circle radius PB. Returns the points, the distances r = PB, d = PC and c = AC, the discriminant r^2 - d^2, which branch is taken (B on the line, touching at C, or off it with a complex pair), the quadratic x^2 - 2cx + (c^2 + d^2 - r^2) with its roots, and the difference-of-squares identity PB^2 - PC^2 = CB^2 (or PC^2 - PB^2 = CB^2 off the line). Omit a point for the opening position.",
      args: '{ "A": [96, 288], "P": [240, 72], "T": [300, 120] }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    radius_case: {
      describe:
        "Keep A and P (so d = PC is fixed) and set the circle's radius r by putting T r board units from P. Returns whether the circle misses the line (r < d, Wallis' complex branch), the discriminant, the roots c +/- sqrt(r^2 - d^2) or the complex pair c +/- i sqrt(d^2 - r^2), and the difference-of-squares identity checked for that branch.",
      args: '{ "A": [96, 288], "P": [240, 72], "r": 120 }',
      run: (args) => {
        const C = core();
        const base = C.start({ names: true, hint: true });
        const A = args["A"] === undefined ? base.A : pointArg(args["A"], "A");
        const P = args["P"] === undefined ? base.P : pointArg(args["P"], "P");
        const asked = num(args, "r");
        if (asked < 0) throw new Error(`argument "r" must be a radius of 0 or more, got ${asked}`);
        let s = C.move(C.move(base, "A", A), "P", P);
        // Put T at distance r from P, to the right if it fits, else to the left.
        const right = P.x + asked <= C.VIEW.width - C.MARGIN;
        s = C.move(s, "T", { x: right ? P.x + asked : P.x - asked, y: P.y });
        const g = C.geometry(s);
        return {
          askedRadius: r6(asked),
          radius: r6(g.r),
          exact: Math.abs(g.r - asked) < 1e-9,
          d: r6(g.d),
          branch: g.complex ? "off the line (complex roots)" : "on the line (real roots)",
          complex: g.complex,
          discriminant: r6(g.discriminant),
          roots: rootsOf(g.AC, g.d, g.r),
          identity: summary(C, s).identity,
          status: C.describe(s),
          note: "T is placed " + (right ? "to the right" : "to the left") + " of P at distance r; near the board's edge the core clamps it, so check `exact`. " + NOTE,
        };
      },
    },
  };
}

/** What the core says about a position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Wallis' Complex Picture state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Wallis' Complex Picture position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Wallis' Complex Picture position: ${why}`);
  };
  const savedPoint = (key: string, required: boolean): Pt | null => {
    const v = state[key];
    if (v === undefined || v === null) {
      if (required) bad(`"${key}" must be a point with finite x and y`);
      return null;
    }
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    return { x: (v as Json).x as number, y: (v as Json).y as number };
  };
  const A = savedPoint("A", true) as Pt;
  const P = savedPoint("P", true) as Pt;
  const T = savedPoint("T", true) as Pt;
  const names = true;
  const hint = true;
  let options: WallisOptions = { names, hint };
  if (state.options !== undefined) {
    if (!isPlain(state.options)) bad(`"options" must be an object, got ${JSON.stringify(state.options)}`);
    const o = state.options as Json;
    for (const key of ["names", "hint"] as const) {
      if (o[key] !== undefined && typeof o[key] !== "boolean") bad(`"options.${key}" must be true or false, got ${JSON.stringify(o[key])}`);
    }
    options = {
      names: o.names === undefined ? true : (o.names as boolean),
      hint: o.hint === undefined ? true : (o.hint as boolean),
    };
  }
  let explored = false;
  if (state.explored !== undefined) {
    if (typeof state.explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(state.explored)}`);
    explored = state.explored as boolean;
  }
  const s: WallisState = { A, P, T, options, explored };
  const g = C.geometry(s);

  // The page also saves derived values; compare them with the core's answer.
  const savedNumber = (key: string): number | null => (finite(state[key]) ? (state[key] as number) : null);
  const savedBool = (key: string): boolean | null => (typeof state[key] === "boolean" ? (state[key] as boolean) : null);
  const matches = (saved: number | null, now: number): boolean | null => (saved === null ? null : Math.abs(saved - now) < 1e-6);
  const savedMatches: Json = {
    r: matches(savedNumber("r"), g.r),
    d: matches(savedNumber("d"), g.d),
    complex: savedBool("complex") === null ? null : savedBool("complex") === g.complex,
    C: savedPoint("C", false) ? near((state.C as Json).x as number, g.C.x) && near((state.C as Json).y as number, g.C.y) : null,
    B: savedPoint("B", false) ? near((state.B as Json).x as number, g.B.x) && near((state.B as Json).y as number, g.B.y) : null,
    Bp: savedPoint("Bp", false) ? near((state.Bp as Json).x as number, g.Bp.x) && near((state.Bp as Json).y as number, g.Bp.y) : null,
    b: savedPoint("b", false) ? near((state.b as Json).x as number, g.b.x) && near((state.b as Json).y as number, g.b.y) : null,
    bp: savedPoint("bp", false) ? near((state.bp as Json).x as number, g.bp.x) && near((state.bp as Json).y as number, g.bp.y) : null,
  };
  const checked = Object.values(savedMatches).filter((v): v is boolean => typeof v === "boolean");
  return {
    valid: true,
    ...summary(C, s),
    options,
    explored,
    savedMatches,
    agreesWithSaved: checked.length === 0 ? null : checked.every(Boolean),
    result: C.result(s),
    finished: null,
    note:
      "This is a picture, not a game: there is no win and no loss, so result and finished are null. " +
      "savedMatches compares the page's saved derived values with the core recomputed from A, P and T; " +
      "agreesWithSaved is null when the page saved none. " + NOTE,
  };
}
