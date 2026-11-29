/*
 * run_game_logic actions and saved-position reader for Radical Axis.
 *
 * The real core is radical-axis/radical-axis-core.js, copied into
 * src/generated/cores/ at build time. Its figure starts with a centre O and
 * two points C, D on a circle of radius |OC|: A and B are the ends of the
 * horizontal diameter, E, F and G the midpoints of AC, CD and DB, M and N the
 * crossings of the tangents at A and B with the perpendiculars from E to AF
 * and from G to BF. The page claims MN || CD and proves it with radical axes:
 * M and N are radical centres and so lie on the radical axis of the big circle
 * c and the circle c3 on the Varignon midpoint O3. Every number below comes
 * from that core, including its |det| < 1 NaN crossings and its exact ones.
 * See _shared.ts for the module shape and docs/contracts.md §2 and §4.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  O: Pt; C: Pt; D: Pt;
  showNames: boolean; showHint: boolean; showStatement: boolean;
  moves: number; explored: boolean;
};
type Line = [Pt, Pt];
type Circle = { name: string; centre: Pt; r: number };
type Figure = {
  R: number; A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt; G: Pt;
  M: Pt; N: Pt; O: Pt; O1: Pt; O2: Pt; O3: Pt;
  lines: Record<string, Line>;
  circles: Circle[];
  points: Record<string, Pt>;
  nan: boolean;
};
type Residuals = {
  ok: boolean; scale: number;
  parallelCD: number; radial: number;
  radicalM: number; radicalN: number;
  exactM?: Pt; exactN?: Pt; exactO3?: Pt;
};
type Core = {
  WIDTH: number; HEIGHT: number; RADIUS: number;
  THETA_START: number; THETA_DIVISOR: number; PARALLEL_EPS: number;
  HANDLES: string[]; OPTIONS: string[]; POINT_NAMES: string[];
  point(x: number, y: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
  midpoint(p: Pt, q: Pt): Pt;
  start(options?: Json): State;
  radius(s: State): number;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  compute(s: State): Figure;
  residuals(s: State): Residuals;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  perpThrough(p: Pt, q: Pt, r: Pt): Line;
  adjustToRadius(s: State, a: Pt, b: Pt): Pt;
  power(p: Pt, centre: Pt, r: number): number;
  clampPoint(p: Pt): Pt | null;
};

const core = (): Core => cores["radical-axis"].RadicalAxisCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-8;
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const sig = (v: number | undefined): number | null =>
  v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x)!, y: r6(p.y)! } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const length = (v: Pt): number => Math.hypot(v.x, v.y);
/** Sine of the angle between two directions, from the core's exact cross product. */
const sine = (C: Core, u: Pt, v: Pt): number => Math.abs(C.cross(u, v)) / (length(u) * length(v) || 1);
/** Cosine of the angle between two directions: zero means right angles. */
const cosine = (C: Core, u: Pt, v: Pt): number => Math.abs(C.dot(u, v)) / (length(u) * length(v) || 1);
const small = (v: number | undefined, tol = TOL): boolean =>
  v !== undefined && Number.isFinite(v) && Math.abs(v) < tol;

const PARALLEL_NOTE =
  "The applet's own line intersection treats |determinant| < 1 (in board pixels) as parallel and writes NaN; residuals() repeats the crossings exactly so a nearly parallel pair can still be measured. parallelCD is the sine of the angle between MN and CD, scaled by 1; drawable says whether the applet's crossings are finite. A picture with C = D or zero radius has no chord to compare and is rejected.";
const VARIGNON_NOTE =
  "OEFG is the Varignon parallelogram of ACDB: E, F and G are consecutive side midpoints, so its diagonals OF and EG bisect each other at O3. F is the midpoint of chord CD, so OF ⟂ CD. Since E lies on the circle on AO and G on the circle on OB, O1O3 is the midline of triangle AOF (and O2O3 of BOF), parallel to AF (BF); hence EM ⟂ O1O3 and GN ⟂ O2O3. All errors are divided by the picture's scale.";
const RADICAL_NOTE =
  "For a circle with centre P and radius r the power of X is |X − P|² − r². Equal powers in two circles put X on their radical axis. Here the tangent at A is the radical axis of c and c1, EM that of c1 and c3, so their crossing M is the radical centre of c, c1, c3 and has equal powers in all three; likewise N for c, c2, c3. Therefore MN is the radical axis of c and c3, perpendicular to OO3 (which lies along OF), and so parallel to CD. Powers and spreads are divided by scale².";
const TANGENT_NOTE =
  "The construction uses two tangents (perpendiculars to OA at A and to OB at B) and two perpendiculars (from E to AF and from G to BF). The page's Draw() intersects them with GeoSDoub.Intersect, which declares |determinant| < 1 parallel and produces NaN; the exact crossings are reported beside them. A point on the tangent at A has equal powers in c and c1 (at B, in c and c2), which is what makes that tangent a radical axis.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function movesArg(args: Json): number {
  const v = args.moves;
  if (v === undefined || v === null) return 0;
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isInteger(n) || n < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state. Omitted handles and options keep the page's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles, options and flags");
  const opening = C.start();
  const radius = numArg(args, "radius", C.RADIUS);
  if (radius <= 0) throw new Error(`argument "radius" must be positive, got ${radius}`);
  const s = C.start({
    O: pointArg(args, "O", opening.O),
    C: pointArg(args, "C", opening.C),
    D: pointArg(args, "D", opening.D),
    theta: numArg(args, "theta", C.THETA_START),
    radius,
    showNames: boolArg(args, "showNames", false),
    showHint: boolArg(args, "showHint", false),
    showStatement: boolArg(args, "showStatement", false),
  });
  s.moves = movesArg(args);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Actions measure a chord; a collapsed one has no direction to compare with. */
function picture(C: Core, args: Json): { s: State; g: Figure; r: Residuals } {
  const s = readState(C, args);
  if (C.radius(s) <= 1e-9 || C.dist(s.C, s.D) <= 1e-9) {
    throw new Error("C and D must be distinct points on a circle of positive radius; there is no chord CD to compare");
  }
  return { s, g: C.compute(s), r: C.residuals(s) };
}

/** The common reading behind the parallel action and position(). */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const claims = {
    crossingsDrawable: !g.nan,
    exactCrossingsExist: r.ok === true && !!r.exactM && !!r.exactN && !!r.exactO3,
    mnParallelCD: r.ok === true && small(r.parallelCD),
    ofPerpendicularCD: r.ok === true && small(r.radial),
    equalPowersAtM: r.ok === true && small(r.radicalM),
    equalPowersAtN: r.ok === true && small(r.radicalN),
  };
  return {
    radius: r6(g.R),
    points: Object.fromEntries(C.POINT_NAMES.map((name) => [name, pt(g.points[name])])),
    chord: { from: pt(s.C), to: pt(s.D) },
    drawnAxis: { from: pt(g.M), to: pt(g.N) },
    exactAxis: { from: pt(r.exactM), to: pt(r.exactN) },
    measurements: {
      parallelCD: sig(r.parallelCD),
      ofPerpendicularCD: sig(r.radial),
      radicalM: sig(r.radicalM),
      radicalN: sig(r.radicalN),
      scale: r6(r.scale),
    },
    tolerance: TOL,
    claims,
    allClaimsHold: Object.values(claims).every(Boolean),
    appletCutoff: C.PARALLEL_EPS,
    moves: s.moves,
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"O":[190.66666666666666,375],"C":[256.6666666666667,253.7564434701786],' +
  '"D":[294.7296866885601,284.29780673036066],' +
  '"showNames":false,"showHint":false,"showStatement":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    mn_parallel_cd: {
      describe:
        "Build the applet's figure from an optional centre O and two arc points C, D (each {x, y} or [x, y] on its 560 x 500 board), optional theta/radius for a fresh circle and optional display flags and move count; omit them to use the page's opening picture. The core constructs A, B, E, F, G, the two tangents and the two perpendiculars through E and G, and measures the sine of the angle between MN and CD: a value below tolerance confirms the page's claim MN ∥ CD. Coincident arc points or a zero radius are rejected as degenerate.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args).s;
        return { ...reading(C, s), note: PARALLEL_NOTE };
      },
    },

    midpoints_varignon: {
      describe:
        "For the same optional O, C, D and picture options, measure the midpoint facts behind the proof: OEFG is a Varignon parallelogram whose diagonals OF and EG share the midpoint O3, OF is perpendicular to chord CD, O1O3 and O2O3 are midlines parallel to AF and BF, and E and G lie on the circles with diameters AO and OB. Every error is scaled by the picture size and checked against tolerance; a collapsed chord is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, r } = picture(C, args);
        const midOF = C.midpoint(g.O, g.F);
        const midEG = C.midpoint(g.E, g.G);
        const o1o3 = C.sub(g.O3, g.O1);
        const o2o3 = C.sub(g.O3, g.O2);
        const em = C.sub(g.lines.EM[1], g.lines.EM[0]);
        const gn = C.sub(g.lines.GN[1], g.lines.GN[0]);
        const errors = {
          diagonalOF: C.dist(midOF, g.O3) / r.scale,
          diagonalEG: C.dist(midEG, g.O3) / r.scale,
          ofPerpendicularCD: r.radial,
          o1o3ParallelAF: sine(C, o1o3, C.sub(g.F, g.A)),
          o2o3ParallelBF: sine(C, o2o3, C.sub(g.F, g.B)),
          emPerpendicularO1O3: cosine(C, em, o1o3),
          gnPerpendicularO2O3: cosine(C, gn, o2o3),
          eOnCircleAO: Math.abs(C.power(g.E, g.O1, g.R / 2)) / (r.scale * r.scale),
          gOnCircleOB: Math.abs(C.power(g.G, g.O2, g.R / 2)) / (r.scale * r.scale),
        };
        const claims = {
          crossingsDrawable: !g.nan && !!r.exactO3,
          diagonalsBisect: small(errors.diagonalOF) && small(errors.diagonalEG),
          radiusPerpendicularToChord: small(errors.ofPerpendicularCD),
          midlinesParallel: small(errors.o1o3ParallelAF) && small(errors.o2o3ParallelBF),
          perpendicularsRight: small(errors.emPerpendicularO1O3) && small(errors.gnPerpendicularO2O3),
          eAndGOnTheirCircles: small(errors.eOnCircleAO) && small(errors.gOnCircleOB),
        };
        return {
          points: {
            O: pt(g.O), A: pt(g.A), C: pt(s.C), D: pt(s.D), B: pt(g.B),
            E: pt(g.E), F: pt(g.F), G: pt(g.G), O1: pt(g.O1), O2: pt(g.O2), O3: pt(g.O3),
          },
          diagonalMidpoints: { OF: pt(midOF), EG: pt(midEG) },
          scaledErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, sig(v)])),
          tolerance: TOL,
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          moves: s.moves,
          result: C.result(s),
          note: VARIGNON_NOTE,
        };
      },
    },

    radical_centre: {
      describe:
        "For the same figure, compare the signed powers of M and N with respect to the big circle c, the circles c1 and c2 on AO and OB, and c3 centred at the Varignon midpoint O3 through E. Equal powers in each triple make M and N radical centres, so MN is the radical axis of c and c3; the action returns the exact crossings, the three powers at each one and their scaled spreads, and checks that their joining line is perpendicular to OO3. A collapsed chord is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, r } = picture(C, args);
        if (!r.ok || !r.exactM || !r.exactN || !r.exactO3) {
          throw new Error("the core cannot cross the construction's lines here; move C or D apart and try again");
        }
        const M = r.exactM;
        const N = r.exactN;
        const O3 = r.exactO3;
        const scale2 = r.scale * r.scale;
        const c3r = C.dist(O3, g.E);
        const circles: Circle[] = [
          { name: "c", centre: g.O, r: g.R },
          { name: "c1", centre: g.O1, r: g.R / 2 },
          { name: "c2", centre: g.O2, r: g.R / 2 },
          { name: "c3", centre: O3, r: c3r },
        ];
        const powersAt = (p: Pt) => ({
          c: C.power(p, g.O, g.R) / scale2,
          c1: C.power(p, g.O1, g.R / 2) / scale2,
          c2: C.power(p, g.O2, g.R / 2) / scale2,
          c3: C.power(p, O3, c3r) / scale2,
        });
        const rawM = powersAt(M);
        const rawN = powersAt(N);
        const spread = (values: number[]): number => Math.max(...values) - Math.min(...values);
        const errors = {
          atMForC1C3: spread([rawM.c, rawM.c1, rawM.c3]),
          atNForC2C3: spread([rawN.c, rawN.c2, rawN.c3]),
          axisPerpendicularOO3: cosine(C, C.sub(N, M), C.sub(O3, g.O)),
        };
        const claims = {
          crossingsDrawable: !g.nan,
          mIsRadicalCentre: small(errors.atMForC1C3),
          nIsRadicalCentre: small(errors.atNForC2C3),
          axisPerpendicularToCentres: small(errors.axisPerpendicularOO3),
        };
        return {
          circles: circles.map((c) => ({ name: c.name, centre: pt(c.centre), r: r6(c.r) })),
          exactCrossings: { M: pt(r.exactM), N: pt(r.exactN), O3: pt(r.exactO3) },
          drawnAxis: { from: pt(g.M), to: pt(g.N) },
          powersAtM: Object.fromEntries(Object.entries(rawM).map(([k, v]) => [k, sig(v)])),
          powersAtN: Object.fromEntries(Object.entries(rawN).map(([k, v]) => [k, sig(v)])),
          scaledErrors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, sig(v)])),
          coreRadicalResiduals: { M: sig(r.radicalM), N: sig(r.radicalN) },
          tolerance: TOL,
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          moves: s.moves,
          result: C.result(s),
          note: RADICAL_NOTE,
        };
      },
    },

    tangent_construction: {
      describe:
        "Draw the tangent at A as the perpendicular to OA, the tangent at B as the perpendicular to OB, the perpendicular from E to AF and the perpendicular from G to BF, and intersect them with the real core (no arguments needed, or pass the same optional O, C, D and options). It reports the drawn M and N beside the core's exact crossings, the core's |determinant| < 1 parallel cut-off, and the powers of a point on each tangent in the two circles it separates. The tangent at A is the radical axis of c and c1, and the one at B of c and c2; a collapsed chord is rejected.",
      args: "{}",
      run: (args) => {
        const C = core();
        const { s, g, r } = picture(C, args);
        const onTangentA = g.lines.tangentA[1];
        const onTangentB = g.lines.tangentB[1];
        const scale2 = r.scale * r.scale;
        const split = (a: number, b: number) => Math.abs(a - b) / scale2;
        const perpendicularErrors = {
          tangentAtoOA: cosine(C, C.sub(g.lines.tangentA[1], g.lines.tangentA[0]), C.sub(g.A, g.O)),
          tangentBtoOB: cosine(C, C.sub(g.lines.tangentB[1], g.lines.tangentB[0]), C.sub(g.B, g.O)),
          EMtoAF: cosine(C, C.sub(g.lines.EM[1], g.lines.EM[0]), C.sub(g.F, g.A)),
          GNtoBF: cosine(C, C.sub(g.lines.GN[1], g.lines.GN[0]), C.sub(g.F, g.B)),
        };
        const tangentSpreads = {
          atA: split(C.power(onTangentA, g.O, g.R), C.power(onTangentA, g.O1, g.R / 2)),
          atB: split(C.power(onTangentB, g.O, g.R), C.power(onTangentB, g.O2, g.R / 2)),
        };
        const claims = {
          crossingsDrawable: !g.nan,
          exactCrossingsExist: r.ok === true && !!r.exactM && !!r.exactN,
          allFourLinesPerpendicular: Object.values(perpendicularErrors).every((e) => small(e)),
          tangentAIsRadicalAxis: small(tangentSpreads.atA),
          tangentBIsRadicalAxis: small(tangentSpreads.atB),
        };
        return {
          lines: {
            tangentA: [pt(g.lines.tangentA[0]), pt(g.lines.tangentA[1])],
            tangentB: [pt(g.lines.tangentB[0]), pt(g.lines.tangentB[1])],
            EM: [pt(g.lines.EM[0]), pt(g.lines.EM[1])],
            GN: [pt(g.lines.GN[0]), pt(g.lines.GN[1])],
          },
          crossings: {
            M: { drawn: pt(g.M), exact: pt(r.exactM) },
            N: { drawn: pt(g.N), exact: pt(r.exactN) },
          },
          perpendicularErrors: Object.fromEntries(
            Object.entries(perpendicularErrors).map(([k, v]) => [k, sig(v)]),
          ),
          scaledTangentPowerSpreads: Object.fromEntries(
            Object.entries(tangentSpreads).map(([k, v]) => [k, sig(v)]),
          ),
          tolerance: TOL,
          appletCutoff: C.PARALLEL_EPS,
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          moves: s.moves,
          result: C.result(s),
          note: TANGENT_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Radical Axis state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // Exactly the fields the page's render() hands to Track.state.
    O: pt(s.O), C: pt(s.C), D: pt(s.D),
    showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement,
    moves: s.moves, explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the centre and the two arc handles, the three display flags, the move count and the explored flag; the core rebuilds the diameter, midpoints, tangents and perpendiculars from those handles and re-measures the page's claims. "
        + `${PARALLEL_NOTE} ${RADICAL_NOTE}`,
    },
  };
}
