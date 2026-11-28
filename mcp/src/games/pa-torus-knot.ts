/*
 * run_game_logic actions and saved-position reader for Knots on a Torus.
 *
 * The real core is pa-torus-knot/pa-torus-knot-core.js, copied into
 * src/generated/cores/ at build time. Its surface is
 *   x = (R + r cos v) cos u, y = (R + r cos v) sin u, z = r sin v
 * with R = 2 and r = 1; the curve samples u = 2*PI*U*i/(n-1) and
 * v = 2*PI*Z*i/(n-1) at the inflated minor radius 1 + 0.2*1.01 = 1.202.
 * U and Z are read back from the core's coordinates, not from their stored
 * values, and the gcd of U and Z decides how many times the curve repeats.
 * Track.state saves the core's whole state; see docs/contracts.md and
 * _shared.ts for the shapes.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number; z: number };
type KnotPt = Pt & { u: number; v: number; hue: number };
type Limits = { min: number; max: number; value: number };
type State = {
  uWindings: number;
  zWindings: number;
  discr: number;
  showTorus: boolean;
  colorTorus: boolean;
  showTube: boolean;
  showKnot: boolean;
  tubeThickness: number;
  spin: number;
  tilt: number;
  explored: boolean;
  moves: number;
};
type Grid = { rows: Pt[][]; columns: Pt[][] };
type Core = {
  TAU: number;
  RADIUS: number;
  THICK: number;
  TUBE_THICKNESS: number;
  TUBE_SCALE: number;
  KNOT_RADIUS: number;
  TORUS_U: number;
  TORUS_V: number;
  LIMITS: Record<"uWindings" | "zWindings" | "discr", Limits>;
  OPTIONS: string[];
  FLAGS: string[];
  SPIN_LIMIT: number;
  TILT_LIMIT: number;
  start(options?: Json): State;
  torus(u: number, angle: number, radius?: number, thick?: number): Pt;
  knotPoint(i: number, count: number, uWind: number, zWind: number, state: State): KnotPt;
  curve(state: State): KnotPt[];
  torusGrid(): Grid;
  toBoard(p: Pt, state: State): { x: number; y: number; depth: number };
  result(state: State): string | null;
};

const core = (): Core => cores["pa-torus-knot"].PaTorusKnotCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const vec = (p: Pt): { x: number; y: number; z: number } => ({ x: r6(p.x), y: r6(p.y), z: r6(p.z) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function intArg(args: Json, key: string, fallback: number, spec?: Limits): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n)) {
    throw new Error(`argument "${key}" must be a whole number, got ${JSON.stringify(v)}`);
  }
  if (spec && (n < spec.min || n > spec.max)) {
    throw new Error(`argument "${key}" must be from ${spec.min} to ${spec.max}, got ${n}`);
  }
  return n;
}

function numArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be a number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/** The page's saved state, validated against the applet's inspector bounds. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of inspector values and view flags");
  const s = C.start({
    uWindings: intArg(args, "uWindings", C.LIMITS.uWindings.value, C.LIMITS.uWindings),
    zWindings: intArg(args, "zWindings", C.LIMITS.zWindings.value, C.LIMITS.zWindings),
    discr: intArg(args, "discr", C.LIMITS.discr.value, C.LIMITS.discr),
    spin: numArg(args, "spin", 0.62, -C.SPIN_LIMIT, C.SPIN_LIMIT),
    tilt: numArg(args, "tilt", 0.58, -C.TILT_LIMIT, C.TILT_LIMIT),
  });
  s.showTorus = boolArg(args, "showTorus", true);
  s.colorTorus = boolArg(args, "colorTorus", false);
  s.showTube = boolArg(args, "showTube", true);
  s.showKnot = boolArg(args, "showKnot", true);
  // start() pins the tube to the applet default; a saved position may differ.
  s.tubeThickness = numArg(args, "tubeThickness", C.TUBE_THICKNESS, 0, 10);
  const moves = intArg(args, "moves", 0);
  if (moves < 0) throw new Error(`argument "moves" must not be negative, got ${moves}`);
  s.moves = moves;
  s.explored = boolArg(args, "explored", false);
  return s;
}

const gcd = (a: number, b: number): number => {
  let x = Math.abs(Math.trunc(a)), y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x;
};

/** The minor radius computeKnot samples at: r + tubeThickness * 1.01. */
const knotRadius = (C: Core, s: State): number => s.tubeThickness * C.TUBE_SCALE + C.THICK;

/** Recover u and v from the core's coordinates by unwrapping their angles. */
function measureTurns(C: Core, s: State, count: number) {
  const us: number[] = [], vs: number[] = [];
  for (let i = 0; i < count; i++) {
    const p = C.knotPoint(i, count, s.uWindings, s.zWindings, s);
    us.push(Math.atan2(p.y, p.x));
    vs.push(Math.atan2(p.z, Math.hypot(p.x, p.y) - C.RADIUS));
  }
  const unwrap = (angles: number[]): number => {
    let total = angles[0];
    for (let i = 1; i < angles.length; i++) {
      let d = angles[i] - angles[i - 1];
      while (d > Math.PI) d -= C.TAU;
      while (d < -Math.PI) d += C.TAU;
      total += d;
    }
    return total / C.TAU;
  };
  const u = unwrap(us), v = unwrap(vs);
  const uTurns = Math.round(u), vTurns = Math.round(v);
  return {
    uTurns,
    vTurns,
    uResidual: sig(u - uTurns),
    vResidual: sig(v - vTurns),
    matchesSettings: uTurns === s.uWindings && vTurns === s.zWindings,
  };
}

/** Enough samples that even U or Z = 20 turns are unambiguous. */
const turnSampleCount = (s: State): number =>
  Math.max(s.discr, 8 * Math.max(s.uWindings, s.zWindings) + 1, 65);

/** What the core's sampled polygon says about one picture. */
function curveReading(C: Core, s: State) {
  const pts = C.curve(s);
  const thick = knotRadius(C, s);
  const g = gcd(s.uWindings, s.zWindings);
  const radii = pts.map((p) => Math.hypot(p.x, p.y) - C.RADIUS);
  const offsets = pts.map((p) => {
    const base = C.torus(p.u, p.v);
    return Math.hypot(p.x - base.x, p.y - base.y, p.z - base.z);
  });
  const residual = (p: KnotPt): number =>
    (Math.hypot(p.x, p.y) - C.RADIUS) ** 2 + p.z * p.z - thick * thick;
  const first = pts[0], last = pts[pts.length - 1];
  const middle = pts[Math.floor(pts.length / 2)];
  return {
    curvePoints: pts.length,
    measured: measureTurns(C, s, turnSampleCount(s)),
    gcd: g,
    coprime: g === 1,
    torusKnot: g === 1 && s.uWindings > 0 && s.zWindings > 0,
    continuousLoops: g,
    polygonShowsRepeats: g > 1 && (s.discr - 1) % g === 0,
    distinctPolygonVertices: new Set(pts.map((p) => `${r6(p.x)},${r6(p.y)},${r6(p.z)}`)).size,
    closed: pts.length > 0 && Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z) < 1e-9,
    minorRadius: r6(thick),
    surfaceOffset: r6(thick - C.THICK),
    offsetSpread: pts.length > 0 ? sig(Math.max(...offsets) - Math.min(...offsets)) : null,
    maxSurfaceResidual: pts.length > 0 ? sig(Math.max(...pts.map((p) => Math.abs(residual(p))))) : null,
    samples: [first, middle, last].filter(Boolean).map((p) => ({
      u: r6(p.u), v: r6(p.v), hue: p.hue, point: vec(p), radialOffset: r6(Math.hypot(p.x, p.y) - C.RADIUS),
    })),
  };
}

const PAIRS_ARGS = '{"uWindings":5,"zWindings":4,"discr":120}';
const SURFACE_ARGS = '{"u":1.1,"v":0.7}';
const SWEEP_ARGS = '{"discr":120,"pairs":[[5,5],[5,4],[2,4],[3,6],[1,1],[0,3]]}';

const CURVE_NOTE =
  "The core winds u = 2*PI*U*i/(n-1) around the z axis and v = 2*PI*Z*i/(n-1) around the tube; U and Z below are recovered from the drawn x, y, z by unwrapping the two angles, so they are measurements rather than echoes. gcd(U,Z) is the number of times the continuous curve repeats before closing: gcd 1 gives a single torus knot, and a larger gcd gives that many copies. The sampled polygon only shows the repeats when the gcd divides n-1 as well. Every vertex sits 0.202 units outside the torus's r = 1 surface because computeKnot samples at r + 0.2*1.01 = 1.202, so the page's 'on the surface' wording is approximate.";
const SURFACE_NOTE =
  "The torus is the parametrised surface x = (R + r cos v) cos u, y = (R + r cos v) sin u, z = r sin v with R = 2 and r = 1; every point therefore satisfies (sqrt(x^2+y^2) - R)^2 + z^2 = r^2. The core samples 19 rows by 31 columns for the drawn mesh. computeKnot evaluates the same formula at the inflated minor radius 1 + 0.2*1.01 = 1.202, so its vertices lie 0.202 units outside the r = 1 surface while still obeying the equation with r = 1.202. The board coordinates are the same points after the page's spin and tilt projection.";
const SWEEP_NOTE =
  "Each pair is sampled by the real core and its winding numbers, gcd, number of continuous loops and polygon repeats are measured. The page's tip contrasts (5,5), whose gcd 5 makes five separate loops, with coprime (5,4), which closes only after one full tour and is a torus knot. A zero winding makes a circle in the other direction; (0,0) is a single point.";

export function actions(): GameActions {
  return {
    torus_surface: {
      describe:
        "Evaluate the core's torus formula at angles `u` and `v` (radians, both from 0 to 2*PI; defaults 1.1 and 0.7), with optional `spin` and `tilt` for the page's view projection. Reports the point on the R = 2, r = 1 surface, its residual in (sqrt(x^2+y^2) - R)^2 + z^2 = r^2, the matching point at computeKnot's inflated 1.202 radius and the gap between them, the 19 x 31 sampled mesh and both points in board coordinates. Out-of-range angles or view angles are rejected.",
      args: SURFACE_ARGS,
      run: (args) => {
        const C = core();
        const u = numArg(args, "u", 1.1, 0, C.TAU);
        const v = numArg(args, "v", 0.7, 0, C.TAU);
        const view = C.start({
          spin: numArg(args, "spin", 0.62, -C.SPIN_LIMIT, C.SPIN_LIMIT),
          tilt: numArg(args, "tilt", 0.58, -C.TILT_LIMIT, C.TILT_LIMIT),
        });
        const base = C.torus(u, v);
        const thick = knotRadius(C, view);
        const knot = C.torus(u, v, C.RADIUS, thick);
        const grid = C.torusGrid();
        const eq = (p: Pt, r: number): number => (Math.hypot(p.x, p.y) - C.RADIUS) ** 2 + p.z * p.z - r * r;
        const gridResidual = Math.max(
          ...grid.rows.flat().concat(grid.columns.flat()).map((p) => Math.abs(eq(p, C.THICK))),
        );
        const boardPt = (p: Pt) => {
          const q = C.toBoard(p, view);
          return { x: r6(q.x), y: r6(q.y) };
        };
        return {
          radii: {
            R: C.RADIUS, r: C.THICK, tubeThickness: C.TUBE_THICKNESS,
            tubeScale: C.TUBE_SCALE, knotMinorRadius: r6(thick),
          },
          angles: { u: r6(u), v: r6(v) },
          surfacePoint: vec(base),
          knotRadiusPoint: vec(knot),
          surfaceEquationResidual: sig(eq(base, C.THICK)),
          knotRadiusEquationResidual: sig(eq(knot, thick)),
          distanceFromSurface: r6(Math.hypot(knot.x - base.x, knot.y - base.y, knot.z - base.z)),
          statedOffset: r6(thick - C.THICK),
          grid: {
            rows: grid.rows.length, columns: grid.rows[0].length,
            columnRows: grid.columns.length, maxEquationResidual: sig(gridResidual),
          },
          board: { surfacePoint: boardPt(base), knotRadiusPoint: boardPt(knot) },
          note: SURFACE_NOTE,
        };
      },
    },

    curve_windings: {
      describe:
        "Draw the core's curve for inspector values `uWindings` (U), `zWindings` (Z) and `discr` point count, then recover U and Z from the sampled coordinates by unwrapping angles, test that the polygon closes, and report gcd(U,Z), the number of continuous loops, whether the sampled polygon shows the repeats, and the measured offset from the torus surface. Optional `tubeThickness`, `spin`, `tilt`, `explored` and `moves` rebuild a saved picture. U and Z must be whole numbers from 0 to 20 and discr from 2 to 300; discr = 1 leaves no curve in the applet.",
      args: PAIRS_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          uWindings: s.uWindings, zWindings: s.zWindings, discr: s.discr,
          ...curveReading(C, s),
          result: C.result(s),
          note: CURVE_NOTE,
        };
      },
    },

    winding_sweep: {
      describe:
        "Sweep a list of `pairs` of winding numbers [U, Z] through the real core at a given `discr` point count and report the measured turns, gcd, coprime/torus-knot verdict, number of continuous loops, distinct polygon vertices and closure for each. The default pairs include the page's tip (5,5) against (5,4) plus a zero-winding case. Every U and Z must be a whole number from 0 to 20, discr from 2 to 300, and at most 16 pairs are read.",
      args: SWEEP_ARGS,
      run: (args) => {
        const C = core();
        const discr = intArg(args, "discr", C.LIMITS.discr.value, C.LIMITS.discr);
        const raw = args.pairs === undefined || args.pairs === null
          ? [[5, 5], [5, 4], [2, 4], [3, 6], [1, 1], [0, 3]]
          : args.pairs;
        if (!Array.isArray(raw) || raw.length < 1 || raw.length > 16) {
          throw new Error('argument "pairs" must be an array of 1 to 16 [U, Z] pairs');
        }
        const pairValue = (v: unknown, key: string, spec: Limits): number => {
          const n = Number(v);
          if (v === undefined || v === null || !Number.isInteger(n) || n < spec.min || n > spec.max) {
            throw new Error(`${key} must be a whole number from ${spec.min} to ${spec.max}, got ${JSON.stringify(v)}`);
          }
          return n;
        };
        const pairs = raw.map((pair, i) => {
          if (!Array.isArray(pair) || pair.length !== 2) {
            throw new Error(`pairs[${i}] must be [U, Z]`);
          }
          return [
            pairValue(pair[0], `pairs[${i}][0]`, C.LIMITS.uWindings),
            pairValue(pair[1], `pairs[${i}][1]`, C.LIMITS.zWindings),
          ];
        });
        const cases = pairs.map(([u, z]) => {
          const s = C.start({ uWindings: u, zWindings: z, discr });
          const r = curveReading(C, s);
          return {
            uWindings: u,
            zWindings: z,
            gcd: r.gcd,
            coprime: r.coprime,
            torusKnot: r.torusKnot,
            continuousLoops: r.continuousLoops,
            polygonShowsRepeats: r.polygonShowsRepeats,
            distinctPolygonVertices: r.distinctPolygonVertices,
            closed: r.closed,
            measured: r.measured,
          };
        });
        return {
          discr,
          cases,
          allWindingsMatch: cases.every((c) => c.measured.matchesSettings),
          note: SWEEP_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Knots on a Torus state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const r = curveReading(C, s);
  return {
    stateVersion,
    uWindings: s.uWindings,
    zWindings: s.zWindings,
    discr: s.discr,
    showTorus: s.showTorus,
    colorTorus: s.colorTorus,
    showTube: s.showTube,
    showKnot: s.showKnot,
    tubeThickness: s.tubeThickness,
    spin: r6(s.spin),
    tilt: r6(s.tilt),
    explored: s.explored,
    moves: s.moves,
    reading: {
      ...r,
      result: C.result(s),
      note:
        "Track.state saves the whole core state: the three inspector numbers, four show/colour flags, tube thickness and two camera angles, plus the explored flag and move count. The core rebuilds the polygon from those numbers and the camera changes only the projection, never the curve. "
        + CURVE_NOTE,
    },
  };
}
