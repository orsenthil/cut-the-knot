/*
 * run_game_logic actions and saved-position reader for Poles, Polars and
 * Quadrilaterals.
 *
 * The real core is poles-polars/poles-polars-core.js, copied into
 * src/generated/cores/ at build time. Four dots A..D on a circle have tangents
 * that cross at A′, B′, C′ and D′; compute() is the applet's DrawConfiguration,
 * including its |det| < 1 "parallel" cut-off, its 0.1 nearest-foot short-cut
 * and the orthocentre-circle picture the page never mentions. Every number
 * below is measured by that core or by its polarLine / crossRatio helpers;
 * none is invented. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = [number, number, number];
type Options = {
  showNames: boolean; showInscribed: boolean; extendLines: boolean; magicAxis: boolean;
};
type State = {
  center: Pt;
  radius: number;
  angles: Record<string, number>;
  options: Options;
  moves: number;
  explored: boolean;
  pointsOverride?: unknown;
};
type Circle = { centre: Pt; radius: number };
type Compute = {
  valid: boolean;
  points: Record<string, Pt>;
  tangents: Record<string, { a: Pt; b: Pt }>;
  primed: Record<string, Pt>; // AP=A′, BP=B′, CP=C′, DP=D′
  sides?: Record<string, { a: Pt; b: Pt }>;
  L?: Pt; N?: Pt; K?: Pt; M?: Pt; P?: Pt;
  orthocentres?: Record<string, Pt>;
  orthocentreCircle?: Circle;
  primedDiagonals?: Record<string, { a: Pt; b: Pt }>;
  diagonals?: Record<string, { a: Pt; b: Pt }>;
};
type Core = {
  WIDTH: number; HEIGHT: number; CENTRE: Pt; RADIUS: number;
  START_ANGLES: Record<string, number>;
  OPTIONS: string[];
  dist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  start(options?: Json): State;
  compute(s: State): Compute;
  result(s: State): string | null;
  describe(s: State, figure?: Compute): string;
  tangentAt(s: State, p: Pt): { a: Pt; b: Pt };
  lineCoefficients(a: Pt, b: Pt): Line | null;
  polarLine(p: Pt, centre: Pt, radius: number): Line | null;
  lineResidual(line: Line | null, p: Pt): number;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  crossRatio(u: Pt, v: Pt, x: Pt, y: Pt, direction?: Pt): number;
};

const core = (): Core => cores["poles-polars"].PolesPolarsCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const EQUILATERAL_NOTE =
  "The page calls a polygon whose sides all touch a circle 'inscriptible' and its parenthetical gloss says 'equilateral'; that is a slip for 'quadrilateral' — the four tangent sides need not have equal length. What is measured here is tangency: the signed distance from the centre to each side line equals the radius, in board pixels.";
const POLE_NOTE =
  "Polarity in a circle of centre O and radius r sends a point P to the line (P−O)·(X−O) = r². A circle point's polar is the tangent there (A↔D′A′, B↔A′B′, C↔B′C′, D↔C′D′); an outer corner's polar is its chord of contact (A′↔AB, B′↔BC, C′↔CD, D′↔DA). Each test evaluates the core's polar line at both ends of the partner line: residuals near zero mean the two lines coincide.";
const AXIS_NOTE =
  "The red diagonals A′C′ and B′D′ meet at the same P as the blue AC and BD, because A′C′ is the polar of M = AB∩CD and B′D′ the polar of K = AD∩BC. L and N are the poles of AC and BD; the polar of P is KM, which puts K, L, M and N on one line, drawn dashed as the axis. La Hire's theorem appears as M↔KP, K↔MP and P↔KM.";
const HARMONIC_NOTE =
  "The page's last claim is three harmonic separations, each a cross ratio of −1 in signed lengths: KL/KN : ML/MN on the axis, KC′/KA′ : PC′/PA′ on A′C′, and MB′/MD′ : PB′/PD′ on B′D′. The core's crossRatio evaluates them along each line's own direction; when AB∥CD the point M runs off to infinity and the construction is skipped rather than drawn finite.";
const ORTHO_NOTE =
  "The applet also draws the four orthocentres of KMA, KMB, KMC and KMD, and the circle through the first three; the page never mentions either. At the opening symmetric angles two orthocentres land on the same point, so the core's determinant-below-one-pixel test returns no circle (centre and radius are not finite); after a drag the four usually separate and the circle returns. The fourth orthocentre is checked against that circle too.";
const DEGENERATE_NOTE =
  "A picture whose tangent crossings fall outside the core's finite test has no outer quadrilateral, so its pole and axis claims cannot be measured; move one dot away from its neighbours and try again.";
const POSITION_NOTE =
  "Track.state saves the circle's centre and radius, the four angles, the four checkbox switches, the move count and the explored flag; the core rebuilds the dots, tangent quadrilateral, polars, axis and orthocentre circle from those fields and re-measures every claim. ";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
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

function countArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

const NAMES = ["A", "B", "C", "D"];

/** A real core state; omitted fields keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of circle, angle and option overrides");
  const center = pointArg(args, "center", C.CENTRE);
  const radius = numArg(args, "radius", C.RADIUS);
  if (!(radius > 0)) throw new Error(`argument "radius" must be positive, got ${radius}`);
  const angles: Record<string, number> = { ...C.START_ANGLES };
  for (const [key, toRadians] of [["anglesDegrees", true], ["angles", false]] as const) {
    const raw = args[key];
    if (raw === undefined || raw === null) continue;
    if (!isPlain(raw)) throw new Error(`argument "${key}" must be an object with A, B, C and D`);
    for (const name of NAMES) {
      const v = raw[name];
      if (v === undefined || v === null) continue;
      const n = Number(v);
      if (!Number.isFinite(n)) throw new Error(`argument "${key}.${name}" must be a finite number`);
      angles[name] = toRadians ? n * Math.PI / 180 : n;
    }
  }
  const defaults = args.showNames === false ? false : true;
  const options: Options = {
    showNames: defaults, showInscribed: defaults, extendLines: defaults, magicAxis: defaults,
  };
  if (args.options !== undefined && args.options !== null) {
    if (!isPlain(args.options)) throw new Error('argument "options" must be an object of checkboxes');
    for (const key of C.OPTIONS) {
      if (args.options[key] !== undefined && args.options[key] !== null) {
        (options as unknown as Json)[key] = boolArg(args.options, key, defaults);
      }
    }
  }
  const s = C.start({ center, radius, angles, options });
  s.moves = countArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Compute() with a finite outer quadrilateral, or a clear reason why not. */
function figure(C: Core, s: State): Compute {
  const g = C.compute(s);
  if (!g.valid) {
    throw new Error(`${DEGENERATE_NOTE} ${C.describe(s, g)}`);
  }
  return g;
}

/** One residual pair and whether both residuals are small. */
function coincidence(a: number, b: number, tolerance: number) {
  return {
    residuals: [maybe(a), maybe(b)],
    holds: Number.isFinite(a) && Number.isFinite(b)
      && Math.abs(a) < tolerance && Math.abs(b) < tolerance,
  };
}

/** Everything the actions and position() say about one finite picture. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      valid: false as const,
      note: C.describe(s, g),
      moves: s.moves, explored: s.explored, result: C.result(s),
    };
  }
  const O = s.center;
  const R = s.radius;
  const tol = 1e-6 * Math.max(1, R);
  const P = g.points;
  const PR = g.primed;
  const K = g.K!; const L = g.L!; const M = g.M!; const N = g.N!; const X = g.P!;

  const tangencies = Object.fromEntries(NAMES.map((name) => {
    const seg = g.sides![name];
    const line = C.lineCoefficients(seg.a, seg.b);
    const d = C.lineResidual(line, O);
    return [name, {
      distanceFromCentre: maybe(Math.abs(d)),
      equalsRadius: Number.isFinite(d) && Math.abs(Math.abs(d) - R) < tol,
    }];
  }));

  const pairSpecs: Array<{ name: string; polar: string; point: Pt; line: [Pt, Pt] }> = [
    { name: "A", polar: "D′A′ (tangent at A)", point: P.A, line: [P.A, g.tangents.A.b] },
    { name: "B", polar: "A′B′ (tangent at B)", point: P.B, line: [P.B, g.tangents.B.b] },
    { name: "C", polar: "B′C′ (tangent at C)", point: P.C, line: [P.C, g.tangents.C.b] },
    { name: "D", polar: "C′D′ (tangent at D)", point: P.D, line: [P.D, g.tangents.D.b] },
    { name: "A′", polar: "AB", point: PR.AP, line: [P.A, P.B] },
    { name: "B′", polar: "BC", point: PR.BP, line: [P.B, P.C] },
    { name: "C′", polar: "CD", point: PR.CP, line: [P.C, P.D] },
    { name: "D′", polar: "DA", point: PR.DP, line: [P.D, P.A] },
  ];
  const polePolarPairs = Object.fromEntries(pairSpecs.map((spec) => {
    const line = C.polarLine(spec.point, O, R);
    return [spec.name, {
      polarOf: spec.polar,
      ...coincidence(C.lineResidual(line, spec.line[0]), C.lineResidual(line, spec.line[1]), tol),
    }];
  }));

  const laHirePairs: Array<[string, Pt, Pt, Pt]> = [
    ["M ↔ K,P", M, K, X], ["K ↔ M,P", K, M, X], ["P ↔ K,M", X, K, M],
  ];
  const laHire = Object.fromEntries(laHirePairs.map(([label, point, first, second]) => {
    const line = C.polarLine(point, O, R);
    return [label, coincidence(C.lineResidual(line, first), C.lineResidual(line, second), tol)];
  }));

  const od = g.primedDiagonals!;
  const primedCross = C.intersectExact(od.AC.a, od.AC.b, od.BD.a, od.BD.b);
  const diagonalGap = primedCross ? C.dist(X, primedCross) : null;

  const axis = C.polarLine(X, O, R);
  const axisResiduals = Object.fromEntries(["K", "L", "M", "N"].map((name) => {
    const point: Pt = { K, L, M, N }[name]!;
    return [name, maybe(C.lineResidual(axis, point))];
  }));
  const klmnCollinear = Object.values(axisResiduals).every((v) => v !== null && Math.abs(v) < tol);

  const harmonicRatios: Array<[string, number]> = [
    ["KL/KN : ML/MN", C.crossRatio(K, M, L, N, C.sub(M, K))],
    ["KC′/KA′ : PC′/PA′", C.crossRatio(K, X, PR.AP, PR.CP, C.sub(PR.CP, PR.AP))],
    ["MB′/MD′ : PB′/PD′", C.crossRatio(M, X, PR.BP, PR.DP, C.sub(PR.DP, PR.BP))],
  ];
  const harmonic = Object.fromEntries(harmonicRatios.map(([label, value]) => [label, {
    value: maybe(value),
    holds: Number.isFinite(value) && Math.abs(value + 1) < 1e-6,
  }]));

  const ortho = g.orthocentres!;
  const circle = g.orthocentreCircle!;
  const circleDrawn = Number.isFinite(circle.radius)
    && Number.isFinite(circle.centre.x) && Number.isFinite(circle.centre.y);
  const orthocentres = Object.fromEntries(NAMES.map((name) => [name, pt(ortho[name])]));
  const orthocentreCircle = {
    centre: pt(circle.centre),
    radius: maybe(circle.radius),
    drawn: circleDrawn,
    orthocentresABCoincide: C.dist(ortho.A, ortho.B) < tol,
    fourthOrthocentreGap: circleDrawn ? maybe(C.dist(ortho.D, circle.centre) - circle.radius) : null,
  };

  return {
    valid: true as const,
    board: { width: C.WIDTH, height: C.HEIGHT },
    circle: { centre: pt(s.center), radius: r6(s.radius) },
    points: {
      O: pt(P.O), R: pt(P.R),
      A: pt(P.A), B: pt(P.B), C: pt(P.C), D: pt(P.D),
      Aprime: pt(PR.AP), Bprime: pt(PR.BP), Cprime: pt(PR.CP), Dprime: pt(PR.DP),
    },
    centres: { K: pt(K), L: pt(L), M: pt(M), N: pt(N), P: pt(X) },
    primedDiagonals: {
      "A′C′": { from: pt(od.AC.a), to: pt(od.AC.b) },
      "B′D′": { from: pt(od.BD.a), to: pt(od.BD.b) },
    },
    innerDiagonals: {
      AC: { from: pt(g.diagonals!.AC.a), to: pt(g.diagonals!.AC.b) },
      BD: { from: pt(g.diagonals!.BD.a), to: pt(g.diagonals!.BD.b) },
    },
    primedDiagonalCrossing: pt(primedCross),
    diagonalGap: maybe(diagonalGap),
    diagonalsAgree: diagonalGap !== null && diagonalGap < tol,
    tangencies,
    allTangent: Object.values(tangencies).every((t) => t.equalsRadius),
    polePolarPairs,
    allPolePolarPairsHold: Object.values(polePolarPairs).every((v) => v.holds),
    laHire,
    laHireHolds: Object.values(laHire).every((v) => v.holds),
    polarAxis: { through: ["K", "M"], residualsAt: axisResiduals, collinear: klmnCollinear },
    harmonic,
    harmonicHolds: Object.values(harmonic).every((v) => v.holds),
    orthocentres,
    orthocentreCircle,
    tolerance: maybe(tol),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    status: C.describe(s, g),
  };
}

/* The fixture's saved state: centre shifted one pixel from the core default,
 * the four opening angles and all four checkboxes ticked. */
const SAVED_ARGS =
  '{"center":{"x":243,"y":180},"radius":72,' +
  '"angles":{"A":0,"B":1.5707963267948966,"C":4.1887902047863905,"D":5.235987755982989},' +
  '"options":{"showNames":true,"showInscribed":true,"extendLines":true,"magicAxis":true},' +
  '"moves":1,"explored":true}';

/* Angles after a drag: the orthocentres separate and the circle reappears. */
const DRAGGED_ARGS = '{"anglesDegrees":{"A":17,"B":69,"C":206,"D":292}}';

export function actions(): GameActions {
  return {
    tangent_pairs: {
      describe:
        "Draw the tangent quadrilateral for four dots A, B, C, D on a circle (angles in radians via angles, or degrees via anglesDegrees; center, radius and the four checkboxes can be overridden, omitted values use the page's opening picture). List the four tangent crossings A′, B′, C′, D′, measure each outer side's distance from the centre, and test all eight pole/polar pairs: A↔D′A′, B↔A′B′, C↔B′C′, D↔C′D′ and A′↔AB, B′↔BC, C′↔CD, D′↔DA. Bad points or a parallel-tangent picture are rejected. The page's 'equilateral' gloss on an inscriptible polygon is a slip for 'quadrilateral'.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = figure(C, s);
        const reading = measure(C, s);
        return {
          board: { width: C.WIDTH, height: C.HEIGHT },
          circle: reading.valid ? reading.circle : null,
          circlePoints: reading.valid ? {
            A: reading.points.A, B: reading.points.B, C: reading.points.C, D: reading.points.D,
          } : null,
          primedVertices: {
            "A′": pt(g.primed.AP), "B′": pt(g.primed.BP),
            "C′": pt(g.primed.CP), "D′": pt(g.primed.DP),
          },
          tangencies: reading.valid ? reading.tangencies : null,
          allTangent: reading.valid ? reading.allTangent : null,
          polePolarPairs: reading.valid ? reading.polePolarPairs : null,
          allPolePolarPairsHold: reading.valid ? reading.allPolePolarPairsHold : null,
          note: `${EQUILATERAL_NOTE} ${POLE_NOTE}`,
        };
      },
    },

    concurrent_diagonals_and_axis: {
      describe:
        "From the same four circle dots, check that the red diagonals A′C′ and B′D′ of the tangent quadrilateral meet at exactly the point P where the blue diagonals AC and BD meet, then check L and N are the poles of AC and BD and that K, L, M and N lie on the polar axis (the polar of P is KM). La Hire's theorem is measured in the form M↔KP, K↔MP and P↔KM. All residuals come from the core's polarLine and exact intersection helpers.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = figure(C, s);
        const reading = measure(C, s);
        return {
          centres: reading.valid ? reading.centres : null,
          diagonals: reading.valid ? {
            outer: reading.primedDiagonals, inner: reading.innerDiagonals,
          } : null,
          redDiagonalCrossing: reading.valid ? reading.primedDiagonalCrossing : null,
          distanceFromP: reading.valid ? reading.diagonalGap : null,
          samePoint: reading.valid ? reading.diagonalsAgree : null,
          polarAxis: reading.valid ? reading.polarAxis : null,
          laHire: reading.valid ? reading.laHire : null,
          laHireHolds: reading.valid ? reading.laHireHolds : null,
          note: `${AXIS_NOTE} ${DEGENERATE_NOTE}`,
        };
      },
    },

    harmonic_ratios: {
      describe:
        "Measure the page's three harmonic claims with the core's crossRatio: KL/KN : ML/MN along the polar axis, KC′/KA′ : PC′/PA′ along A′C′, and MB′/MD′ : PB′/PD′ along B′D′. Each is a cross ratio of −1 in signed lengths; a value near −1 confirms the claim, and a parallel-tangent picture is rejected rather than reporting a made-up finite answer.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        figure(C, s);
        const reading = measure(C, s);
        return {
          ratios: reading.valid ? reading.harmonic : null,
          allHold: reading.valid ? reading.harmonicHolds : null,
          tolerance: reading.valid ? reading.tolerance : null,
          note: HARMONIC_NOTE,
        };
      },
    },

    orthocentre_circle: {
      describe:
        "Inspect the applet's extra picture: the four orthocentres of triangles KMA, KMB, KMC and KMD and the circle through the first three, which the written page never mentions. At the opening angles two orthocentres coincide and the core's one-pixel determinant test returns no circle; after dragging a dot the four separate and the circle usually returns. The fourth orthocentre is checked against that circle as well.",
      args: DRAGGED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = figure(C, s);
        const reading = measure(C, s);
        return {
          centres: reading.valid ? { K: reading.centres.K, M: reading.centres.M, A: reading.points.A, B: reading.points.B, C: reading.points.C, D: reading.points.D } : null,
          orthocentres: reading.valid ? reading.orthocentres : null,
          orthocentreCircle: reading.valid ? reading.orthocentreCircle : null,
          status: C.describe(s, g),
          note: ORTHO_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported poles-polars state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved; B and b are implicit in the angles and radius.
    center: pt(s.center),
    radius: r6(s.radius),
    angles: Object.fromEntries(NAMES.map((name) => [name, r6(s.angles[name])])),
    options: s.options,
    moves: s.moves,
    explored: s.explored,
    reading: {
      ...measure(C, s),
      note: `${POSITION_NOTE}${EQUILATERAL_NOTE} ${POLE_NOTE} ${AXIS_NOTE} ${HARMONIC_NOTE} ${ORTHO_NOTE}`,
    },
  };
}
