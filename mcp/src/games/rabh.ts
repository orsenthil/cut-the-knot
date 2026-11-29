/*
 * run_game_logic actions and saved-position reader for RABH, the port of
 * Bogomolny's "Area of a Circle by Rabbi Abraham bar Hiyya Hanasi" applet.
 *
 * The real core is rabh/rabh-core.js, copied into src/generated/cores/ at
 * build time; every number below comes from it. The picture is a stack of N
 * concentric rings, spacing T+Gap, whose outer radius is R=(T+Gap)N. Peeling
 * them flat makes lines of length 2*pi*r; stacked, their tips trace a triangle
 * of base L=2*pi*R and height R, area 1/2*L*R = pi*R^2. The applet draws only
 * N discrete stripes, whose total is (N+1)/N times that ideal area. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Options = {
  NLayers: number; T: number; Gap: number; Step: number;
  rainbow: boolean; moves: number; explored: boolean;
};
type Primitive = {
  type: "circle" | "line" | "arc";
  i: number; rainbowIndex: number; grayBucket: number; grayLevel: number;
  cx?: number; cy?: number; r?: number;
  x1?: number; y1?: number; x2?: number; y2?: number;
  x?: number; y?: number; w?: number; h?: number; start?: number; sweep?: number;
};
type Geometry = {
  radius: number; circumference: number; triangleArea: number; circleArea: number;
  discreteArea: number; discreteRatio: number; q: number; rem: number; maxStep: number;
  counts: { circles: number; lines: number; curls: number }; scale: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; CX: number; CY: number;
  TRACK: { x0: number; x1: number; y: number };
  DEFAULTS: { NLayers: number; T: number; Gap: number; Step: number; rainbow: boolean };
  RANGES: { NLayers: [number, number]; T: [number, number]; Gap: [number, number] };
  COEF: number[]; ANGLES: number[]; N_COLORS: number; N_GRAY: number;
  start(options?: Json): Options;
  sanitize(options?: Json): Options;
  legalMoves(state: Options): Json[];
  move(state: Options, m: Json): Options | null;
  result(state: Options): string | null;
  maxStep(state: Options): number;
  pieces(state: Options): Primitive[];
  pathFor(p: Primitive): string;
  arcPath(p: Primitive): string;
  grayLevel(i: number, NLayers: number): number;
  grayBucket(i: number, NLayers: number): number;
  layoutScale(state: Options): number;
  geometry(state: Options): Geometry;
  jacobian(x: number, y: number, variant: string): number;
  stepFromX(x: number, state: Options): number;
  xFromStep(step: number, state: Options): number;
  clamp(v: number, lo: number, hi: number): number;
};

const core = (): Core => cores["rabh"].RABHCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function numArg(args: Json, key: string, fallback: number, where: string): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`${where}: "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function intIn(args: Json, key: string, fallback: number, lo: number, hi: number, where: string): number {
  const n = numArg(args, key, fallback, where);
  if (!Number.isInteger(n)) throw new Error(`${where}: "${key}" must be a whole number, got ${n}`);
  if (n < lo || n > hi) throw new Error(`${where}: "${key}" must be between ${lo} and ${hi}, got ${n}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean, where: string): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`${where}: "${key}" must be true or false`);
  return v;
}

/** Validate the applet's own option ranges (Step's maximum is 6*N+5). */
function stateArg(C: Core, args: Json, where: string, history: boolean): Options {
  if (!isPlain(args)) throw new Error(`${where} must be an object of ring options`);
  const [nLo, nHi] = C.RANGES.NLayers;
  const [tLo, tHi] = C.RANGES.T;
  const [gLo, gHi] = C.RANGES.Gap;
  const NLayers = intIn(args, "NLayers", C.DEFAULTS.NLayers, nLo, nHi, where);
  const T = intIn(args, "T", C.DEFAULTS.T, tLo, tHi, where);
  const Gap = intIn(args, "Gap", C.DEFAULTS.Gap, gLo, gHi, where);
  const Step = intIn(args, "Step", C.DEFAULTS.Step, 0, C.maxStep(C.start({ NLayers })), where);
  const rainbow = boolArg(args, "rainbow", C.DEFAULTS.rainbow, where);
  const moves = history ? intIn(args, "moves", 0, 0, Number.MAX_SAFE_INTEGER, where) : 0;
  const explored = history ? boolArg(args, "explored", false, where) : false;
  return C.start({ NLayers, T, Gap, Step, rainbow, moves, explored });
}

/** What every action says about one validated ring picture. */
function reading(C: Core, s: Options, g: Geometry) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT, center: { x: C.CX, y: C.CY } },
    options: {
      NLayers: s.NLayers, T: s.T, Gap: s.Gap, Step: s.Step, rainbow: s.rainbow,
      q: g.q, rem: g.rem, maxStep: g.maxStep,
    },
    geometry: {
      radius: r6(g.radius), circumference: r6(g.circumference),
      triangleArea: r6(g.triangleArea), circleArea: r6(g.circleArea),
      discreteArea: r6(g.discreteArea), discreteRatio: r6(g.discreteRatio),
      counts: { ...g.counts }, scale: r6(g.scale),
    },
  };
}

const IDEAL_NOTE =
  "The core's geometry() takes the outer ring's radius R=(T+Gap)*NLayers and its unrolled circumference L=2*pi*R. The flat lines stack one above another, so their tips trace a triangle of base L and height R and area L*R/2. The core reports that area and pi*R^2 from the same R; they agree because L=2*pi*R.";
const FINITE_NOTE =
  "The applet draws only N discrete rings, of radii (T+Gap)*i for i=1..N. The core sums their circumferences and multiplies by the spacing, giving a drawn area of (N+1)/N times the ideal pi*R^2. So the printed triangle is the limit as the rings get thinner; the core keeps the applet's finite stripes, and the ratio falls towards 1 as N grows from 10 to 30.";
const JACOBIAN_NOTE =
  "The page also maps the triangle onto the disk with u=y*sin(x/y), v=y*cos(x/y). The core's jacobian() checks the honest determinant cos^2(x/y)+sin^2(x/y)=1, the printed working (which writes y where the derivative is x/y, yet still comes out to 1) and the polar-sign variant v=-y*cos(x/y), whose determinant is -1: it reverses orientation but still preserves area, since the absolute value is 1.";
const PEEL_NOTE =
  "Step=6*q+rem: the q innermost rings are already straight lines, ring q has a straight middle of length C*coef[rem-1] plus two curls sharing the rest of its circumference, and the outer rings remain circles. The core's pieces() draws all three kinds; straight plus two arcs always adds back to C up to the applet's own pixel rounding. stepFromX and xFromStep tie the peel handle to the scrollbar's 6*N+5 maximum.";

/** Example: the saved position from porting/live-fixtures/rabh.json. */
const SAVED_ARGS = '{"NLayers":25,"T":2,"Gap":2,"Step":1,"rainbow":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    circle_to_triangle: {
      describe:
        "Measure the ideal circle-area identity with the real core. Optional NLayers (10-30), T (1-5), Gap (0-3), Step (0 to 6*N+5) and rainbow are validated against the core's own ranges. With outer radius R=(T+Gap)*N and unrolled circumference L=2*pi*R, the core's geometry() reports the triangle's base, height and area L*R/2 and compares it with pi*R^2; Step=155 fully unrolls the default 25 rings.",
      args: '{"NLayers":25,"T":2,"Gap":2,"Step":155,"rainbow":false}',
      run: (args) => {
        const C = core();
        const s = stateArg(C, args, "argument", false);
        const g = C.geometry(s);
        const L = g.circumference;
        const halfLR = L * g.radius / 2;
        const piR2 = Math.PI * g.radius * g.radius;
        const tol = 1e-6 * Math.max(1, piR2);
        return {
          ...reading(C, s, g),
          areas: {
            baseL: r6(L), heightR: r6(g.radius),
            triangleHalfLR: r6(halfLR), circlePiR2: r6(piR2),
            coreTriangleArea: r6(g.triangleArea), residual: r6(g.triangleArea - piR2),
            equal: Math.abs(g.triangleArea - piR2) < tol,
            halfLRAgreesWithCore: Math.abs(halfLR - g.triangleArea) < tol,
          },
          note: IDEAL_NOTE,
        };
      },
    },

    finite_stack_correction: {
      describe:
        "Measure the honest finite stack instead of the ideal limit. Optional NLayers, T, Gap, Step and rainbow are validated as in circle_to_triangle; Step does not change the areas. The core's geometry() sums the N discrete ring circumferences and multiplies by the T+Gap spacing, and the action checks its ratio against (N+1)/N at the saved setting and across every allowed ring count from 10 to 30, where it tends to 1.",
      args: '{"NLayers":25,"T":2,"Gap":2}',
      run: (args) => {
        const C = core();
        const s = stateArg(C, args, "argument", false);
        const g = C.geometry(s);
        const N = s.NLayers;
        const expected = (N + 1) / N;
        const tol = 1e-9;
        const sweep = [];
        for (let n = C.RANGES.NLayers[0]; n <= C.RANGES.NLayers[1]; n++) {
          const row = C.geometry(C.start({ NLayers: n, T: s.T, Gap: s.Gap }));
          const want = (n + 1) / n;
          sweep.push({
            NLayers: n,
            discreteArea: r6(row.discreteArea),
            triangleArea: r6(row.triangleArea),
            ratio: r6(row.discreteRatio),
            expectedRatio: r6(want),
            matches: Math.abs(row.discreteRatio - want) < tol,
          });
        }
        const first = sweep[0];
        const last = sweep[sweep.length - 1];
        return {
          ...reading(C, s, g),
          finiteStack: {
            NLayers: N, spacing: s.T + s.Gap,
            discreteArea: r6(g.discreteArea),
            idealTriangleArea: r6(g.triangleArea),
            idealCircleArea: r6(g.circleArea),
            measuredRatio: r6(g.discreteRatio),
            formulaRatio: r6(expected),
            matchesFormula: Math.abs(g.discreteRatio - expected) < tol,
          },
          sweep,
          convergesToIdeal: Math.abs(last.ratio - 1) < Math.abs(first.ratio - 1),
          note: FINITE_NOTE,
        };
      },
    },

    jacobian_area_map: {
      describe:
        "Check the page's area-preserving change of variables with the real core. Pass finite x and a nonzero y; the map uses x/y. The action reports the core's Jacobian determinant for the honest partials, the printed working and the polar-sign variant, their absolute values and whether each preserves area. The first two are 1 and the third is -1, so all three leave areas unchanged.",
      args: '{"x":3,"y":2}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("argument must be an object with x and y");
        const x = numArg(args, "x", 0, "argument");
        const y = numArg(args, "y", 0, "argument");
        if (y === 0) throw new Error('argument "y" must not be zero: the map divides by y');
        const C = core();
        const honest = C.jacobian(x, y, "true");
        const printed = C.jacobian(x, y, "printed");
        const polar = C.jacobian(x, y, "polar");
        return {
          at: { x: r6(x), y: r6(y), xOverY: r6(x / y) },
          determinants: { honest: r6(honest), printed: r6(printed), polar: r6(polar) },
          absoluteDeterminants: {
            honest: r6(Math.abs(honest)), printed: r6(Math.abs(printed)), polar: r6(Math.abs(polar)),
          },
          allPreserveArea: [honest, printed, polar].every((d) => Math.abs(Math.abs(d) - 1) < 1e-12),
          polarReversesOrientation: polar < 0,
          note: JACOBIAN_NOTE,
        };
      },
    },

    peel_stages: {
      describe:
        "Walk one ring through the applet's six peel stages with the real core. Optional NLayers, T, Gap, Step and rainbow are validated as in circle_to_triangle; the Stage table uses Step 0..5 at the chosen ring setting. For each stage the action reports the q/rem split, the coefficient and curl angle, how many circles, lines and curls the core draws, and the innermost ring's straight-plus-arc length against its circumference, plus the peel handle's track positions.",
      args: '{"NLayers":25,"T":2,"Gap":2}',
      run: (args) => {
        const C = core();
        const s = stateArg(C, args, "argument", false);
        const g = C.geometry(s);
        const circumference = 2 * Math.PI * (s.T + s.Gap) * s.NLayers;
        const stages = [];
        for (let rem = 0; rem < 6; rem++) {
          const at = C.start({ NLayers: s.NLayers, T: s.T, Gap: s.Gap, Step: rem });
          const gg = C.geometry(at);
          const inner = C.pieces(at).filter((p) => p.i === 0);
          let length = 0;
          for (const p of inner) {
            if (p.type === "circle") length += 2 * Math.PI * (p.r ?? 0);
            else if (p.type === "line") length += Math.abs((p.x2 ?? 0) - (p.x1 ?? 0));
            else if (p.type === "arc") length += ((p.w ?? 0) / 2) * Math.abs(p.sweep ?? 0) * Math.PI / 180;
          }
          stages.push({
            Step: rem, q: gg.q, rem: gg.rem,
            coef: rem === 0 ? null : r6(C.COEF[rem - 1]),
            angleDeg: rem === 0 ? null : C.ANGLES[rem - 1],
            counts: { ...gg.counts },
            innerPieceTypes: inner.map((p) => p.type),
            innerLength: r6(length),
            circumference: r6(circumference),
            lengthResidual: r6(length - circumference),
            conserved: Math.abs(length - circumference) < 1,
          });
        }
        return {
          ...reading(C, s, g),
          savedStep: { Step: s.Step, q: g.q, rem: g.rem, counts: { ...g.counts } },
          stages,
          coefficients: C.COEF.slice(),
          anglesDeg: C.ANGLES.slice(),
          track: {
            x0: C.TRACK.x0, x1: C.TRACK.x1, y: C.TRACK.y,
            maxStep: C.maxStep(s),
            midpointStep: C.stepFromX((C.TRACK.x0 + C.TRACK.x1) / 2, s),
            firstStepX: r6(C.xFromStep(0, s)),
            lastStepX: r6(C.xFromStep(C.maxStep(s), s)),
          },
          allStagesConserveLength: stages.every((st) => st.conserved),
          note: PEEL_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported rabh state version ${stateVersion}`);
  const C = core();
  const s = stateArg(C, state, "saved state", true);
  const g = C.geometry(s);
  const L = g.circumference;
  const piR2 = Math.PI * g.radius * g.radius;
  const wantRatio = (s.NLayers + 1) / s.NLayers;
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    NLayers: s.NLayers,
    T: s.T,
    Gap: s.Gap,
    Step: s.Step,
    rainbow: s.rainbow,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, g),
      areaIdentity: {
        baseL: r6(L), heightR: r6(g.radius),
        halfLR: r6(L * g.radius / 2), piR2: r6(piR2),
        holds: Math.abs(g.triangleArea - piR2) < 1e-6 * Math.max(1, piR2),
      },
      finiteStack: {
        discreteArea: r6(g.discreteArea),
        measuredRatio: r6(g.discreteRatio),
        expectedRatio: r6(wantRatio),
        matches: Math.abs(g.discreteRatio - wantRatio) < 1e-9,
      },
      peel: {
        q: g.q, rem: g.rem, counts: { ...g.counts },
        handleX: r6(C.xFromStep(s.Step, s)),
      },
      note: IDEAL_NOTE + " " + FINITE_NOTE + " " + PEEL_NOTE + " " + JACOBIAN_NOTE,
    },
  };
}
