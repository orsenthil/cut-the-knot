/*
 * run_game_logic actions and saved-position reader for Quadri.
 *
 * The real core is quadri/quadri-core.js, copied into src/generated/cores/ at
 * build time. Four draggable points A, B, C, D determine four lines: AB meets
 * CD at F and AD meets BC at E. The midpoints M = mid(CA), K = mid(BD) and
 * L = mid(FE) of the three diagonals always lie on the Newton-Gauss line.
 * Hint #1 builds the parallelograms VBCD and FHEC; Hint #2 builds the triangle
 * PQR and its three parallel-side ratios. Each action below measures these
 * claims with the page's own core (including its |det| < 1 NaN crossings), and
 * position() re-measures the fields the page saves through Track.state.
 * See _shared.ts for the module shape and docs/contracts.md §2 and §4.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CornerName = "A" | "B" | "C" | "D";
type Corners = Record<CornerName, Pt>;
type Options = { hint1: boolean; hint2: boolean; names: boolean };
type State = Corners & Options & { moves: number };
type PointName = CornerName | "E" | "F" | "M" | "K" | "L" | "V" | "H" | "P" | "Q" | "R";
type Points = Record<PointName, Pt>;
type Seg = { a: Pt; b: Pt };
type Figure = {
  points: Points;
  nan: Record<string, boolean>;
  midpoints: { name: string; p: Pt }[];
  hint1: { parallels: Seg[]; V: Pt; H: Pt; connectors: Seg[] };
  hint2: {
    parallels: { main: Seg; joins: Seg[]; foot: Pt }[];
    P: Pt; Q: Pt; R: Pt;
    triangle: Seg[];
    medial: Seg[];
  };
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  PARALLEL_EPS: number;
  HANDLES: string[];
  OPTIONS: string[];
  START: Corners;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Figure;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  parallelPoint(p: Pt, q: Pt, r: Pt): Pt;
  parallel(p: Pt, q: Pt, r: Pt): Seg;
  mid(p: Pt, q: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
  clampPoint(p: Pt): Pt | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
};

const core = (): Core => cores["quadri"].QuadriCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-8;
const CORNERS: readonly CornerName[] = ["A", "B", "C", "D"];
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x)!, y: r6(p.y)! } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const dot = (p: Pt, q: Pt): number => p.x * q.x + p.y * q.y;
const near = (a: number, b: number, tol = 1e-6): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * (1 + Math.abs(b));

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean`);
  return v;
}

function movesArg(args: Json, fallback = 0): number {
  const v = args.moves;
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isInteger(n) || n < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state built from optional corners, hint flags and a move count. */
function picture(K: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and display flags");
  const corners = {} as Corners;
  for (const name of CORNERS) corners[name] = pointArg(args, name, K.START[name]);
  const s = K.start({
    ...corners,
    hint1: boolArg(args, "hint1", false),
    hint2: boolArg(args, "hint2", false),
    names: boolArg(args, "names", false),
  });
  s.moves = movesArg(args);
  return s;
}

/** The Newton-Gauss measurement shared by the actions and position(). */
function newtonReading(K: Core, s: State, f: Figure) {
  const p = f.points;
  const scale = K.WIDTH;
  const lineError = (q: Pt, a: Pt, b: Pt): number =>
    K.finite(q) && K.finite(a) && K.finite(b) ? K.distanceToLine(q, a, b) / scale : NaN;
  const line = {
    M: lineError(p.M, p.K, p.L),
    K: lineError(p.K, p.M, p.L),
    L: lineError(p.L, p.M, p.K),
  };
  const targets = { AC: K.mid(p.A, p.C), BD: K.mid(p.B, p.D), FE: K.mid(p.F, p.E) };
  const midpoint = {
    AC: K.dist(p.M, targets.AC) / scale,
    BD: K.dist(p.K, targets.BD) / scale,
    FE: K.dist(p.L, targets.FE) / scale,
  };
  const worst = Math.max(line.M, line.K, line.L);
  const claims = {
    crossingsFinite: !f.nan.E && !f.nan.F && !f.nan.M && !f.nan.K && !f.nan.L,
    midpointsMatchDiagonals: Object.values(midpoint).every((e) => e < TOL),
    collinear: Number.isFinite(worst) && worst < TOL,
  };
  return {
    crossings: { E: pt(p.E), F: pt(p.F) },
    midpoints: { M: pt(p.M), K: pt(p.K), L: pt(p.L) },
    diagonalMidpoints: { AC: pt(targets.AC), BD: pt(targets.BD), FE: pt(targets.FE) },
    scaledLineDistances: { M: sig(line.M), K: sig(line.K), L: sig(line.L) },
    scaledMidpointErrors: { AC: sig(midpoint.AC), BD: sig(midpoint.BD), FE: sig(midpoint.FE) },
    nan: { ...f.nan },
    claims,
    tolerance: TOL,
    allClaimsHold: Object.values(claims).every(Boolean),
    moves: s.moves,
    result: K.result(s),
  };
}

/** Signed XY/YZ along the line through three collinear points and a direction. */
function directedRatio(K: Core, x: Pt, y: Pt, z: Pt, direction: Pt): number {
  const numerator = dot(K.sub(y, x), direction);
  const denominator = dot(K.sub(z, y), direction);
  return Math.abs(denominator) < 1e-12 * K.WIDTH * K.WIDTH ? NaN : numerator / denominator;
}

export function actions(): GameActions {
  return {
    newton_gauss_line: {
      describe:
        "Build the four lines from corners A, B, C, D (defaults to the applet's start; each may be {x,y} or [x,y]) and measure the complete quadrilateral with the real core: F = AB ∩ CD, E = AD ∩ BC, M = mid(CA), K = mid(BD) and L = mid(FE). The scaled distance from each midpoint to the line through the other two should be zero, the Newton-Gauss line. Parallel crossings are reported as NaN crossings, as in the applet, instead of being hidden.",
      args: "{}",
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        const f = K.compute(s);
        return {
          corners: Object.fromEntries(CORNERS.map((name) => [name, pt(s[name])])),
          ...newtonReading(K, s, f),
          note:
            "Distances are divided by the core's 640-unit board width. The midpoints come straight from the core's mid() of the three diagonals, and a crossing with |det| < 1 is NaN just as GeoSDoub.Intersect draws it.",
        };
      },
    },

    hint1_parallelograms: {
      describe:
        "Re-measure Hint #1 with the real core: the line through D parallel to BC meets the line through B parallel to CD at V, so VBCD is a parallelogram whose diagonals CV and BD share midpoint K; likewise FHEC has midpoint L. The core also checks that the midpoints M, K, L of CA, CH, CV lie on one line parallel to AV, which is the Newton-Gauss line. Optional corners and t-free display flags choose the picture.",
      args: "{}",
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        const f = K.compute(s);
        const p = f.points;
        const scale = K.WIDTH;
        const base = newtonReading(K, s, f);
        const midCV = K.mid(p.C, p.V);
        const midCH = K.mid(p.C, p.H);
        const parallelError = (u: Pt, v: Pt, x: Pt, y: Pt): number =>
          K.cross(K.sub(u, v), K.sub(x, y)) / (scale * scale);
        const midpointError = {
          VBCD: K.dist(midCV, p.K) / scale,
          FHEC: K.dist(midCH, p.L) / scale,
        };
        const parallel = {
          VB_CD: parallelError(p.V, p.B, p.C, p.D),
          VD_BC: parallelError(p.V, p.D, p.B, p.C),
          FH_CE: parallelError(p.F, p.H, p.C, p.E),
          HE_FC: parallelError(p.E, p.H, p.F, p.C),
          MK_AV: parallelError(p.K, p.M, p.V, p.A),
          ML_AV: parallelError(p.L, p.M, p.V, p.A),
        };
        const claims = {
          ...base.claims,
          parallelogramsFinite: !f.nan.V && !f.nan.H,
          VBCDDiagonalsBisect: midpointError.VBCD < TOL,
          FHECDiagonalsBisect: midpointError.FHEC < TOL,
          oppositeSidesParallel: Object.values(parallel).slice(0, 4).every((e) => Math.abs(e) < TOL),
          midpointLineParallelToAV: Math.abs(parallel.MK_AV) < TOL && Math.abs(parallel.ML_AV) < TOL,
        };
        return {
          ...base,
          crossings: { ...base.crossings, V: pt(p.V), H: pt(p.H) },
          diagonalMidpoints: { ...base.diagonalMidpoints, CV: pt(midCV), CH: pt(midCH) },
          scaledMidpointErrors: { ...base.scaledMidpointErrors, VBCD: sig(midpointError.VBCD), FHEC: sig(midpointError.FHEC) },
          scaledParallelErrors: Object.fromEntries(Object.entries(parallel).map(([k, v]) => [k, sig(v)])),
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          note:
            "A parallelogram's diagonals bisect each other, so mid(CV) = K and mid(CH) = L; since M is mid(CA), the vectors MK = (V-A)/2 and ML = (H-A)/2 are parallel to AV. The core's Hint #1 parallel lines are used unchanged, including their order.",
        };
      },
    },

    hint2_menelaus: {
      describe:
        "Measure Hint #2's three ratios with the real core: MR || AE, KQ || BC and LR || CD build triangle PQR with M on QR, K on QP and L on PR. For directed segments the core confirms RM/MQ = EA/AD, QK/KP = CB/BE, PL/LR = DF/FC, so their product is -1 as Menelaus requires; with ordinary unsigned lengths the product is 1, correcting the page's wording. Optional corners choose the picture.",
      args: "{}",
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        const f = K.compute(s);
        const p = f.points;
        const scale = K.WIDTH;
        const base = newtonReading(K, s, f);
        const ratios = {
          RM_over_MQ: directedRatio(K, p.R, p.M, p.Q, K.sub(p.E, p.A)),
          QK_over_KP: directedRatio(K, p.Q, p.K, p.P, K.sub(p.C, p.B)),
          PL_over_LR: directedRatio(K, p.P, p.L, p.R, K.sub(p.D, p.C)),
        };
        const fromTransversal = {
          EA_over_AD: directedRatio(K, p.E, p.A, p.D, K.sub(p.D, p.A)),
          CB_over_BE: directedRatio(K, p.C, p.B, p.E, K.sub(p.E, p.C)),
          DF_over_FC: directedRatio(K, p.D, p.F, p.C, K.sub(p.C, p.D)),
        };
        const directedProduct = ratios.RM_over_MQ * ratios.QK_over_KP * ratios.PL_over_LR;
        const unsignedProduct = Math.abs(directedProduct);
        const side = {
          M: K.distanceToLine(p.M, p.Q, p.R) / scale,
          K: K.distanceToLine(p.K, p.Q, p.P) / scale,
          L: K.distanceToLine(p.L, p.P, p.R) / scale,
        };
        const claims = {
          ...base.claims,
          allRatiosFinite: [...Object.values(ratios), ...Object.values(fromTransversal)].every(Number.isFinite),
          threeRatioIdentities:
            near(ratios.RM_over_MQ, fromTransversal.EA_over_AD) &&
            near(ratios.QK_over_KP, fromTransversal.CB_over_BE) &&
            near(ratios.PL_over_LR, fromTransversal.DF_over_FC),
          directedProductIsMinusOne: near(directedProduct, -1),
          unsignedProductIsOne: near(unsignedProduct, 1),
          pointsOnTriangleSides: Object.values(side).every((e) => Number.isFinite(e) && e < TOL),
        };
        return {
          ...base,
          triangle: { P: pt(p.P), Q: pt(p.Q), R: pt(p.R) },
          ratios: Object.fromEntries(Object.entries(ratios).map(([k, v]) => [k, sig(v)])),
          transversalRatios: Object.fromEntries(Object.entries(fromTransversal).map(([k, v]) => [k, sig(v)])),
          directedProduct: sig(directedProduct),
          unsignedProduct: sig(unsignedProduct),
          scaledSideErrors: { M: sig(side.M), K: sig(side.K), L: sig(side.L) },
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          note:
            "Each ratio is a dot product along the corresponding parallel side, so its value does not depend on the direction's length. The page says the product of lengths is 1; with directed segments Menelaus gives -1, and both readings are reported here.",
        };
      },
    },

    diameter_circles: {
      describe:
        "Draw the three circles whose diameters are AC, BD and FE and check the page's stronger claim with the real core: their centres are M, K, L, which lie on the Newton-Gauss line, and the three radical axes coincide, so the circles are coaxal. Optional corners choose the picture; the report gives two points on the common axis and checks that all three circles give the same power there.",
      args: "{}",
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        const f = K.compute(s);
        const p = f.points;
        const scale = K.WIDTH;
        const base = newtonReading(K, s, f);
        const circles = [
          { name: "AC", o: K.mid(p.A, p.C), r: K.dist(p.A, p.C) / 2 },
          { name: "BD", o: K.mid(p.B, p.D), r: K.dist(p.B, p.D) / 2 },
          { name: "FE", o: K.mid(p.F, p.E), r: K.dist(p.F, p.E) / 2 },
        ];
        /* power_i - power_j = 0 is the line a*x + b*y + c = 0. */
        const axis = (x: (typeof circles)[number], y: (typeof circles)[number]) => ({
          a: 2 * (y.o.x - x.o.x),
          b: 2 * (y.o.y - x.o.y),
          c: x.o.x ** 2 + x.o.y ** 2 - x.r ** 2 - (y.o.x ** 2 + y.o.y ** 2 - y.r ** 2),
        });
        const normalise = (line: { a: number; b: number; c: number }) => {
          const n = Math.hypot(line.a, line.b);
          return n < 1e-12 ? null : { a: line.a / n, b: line.b / n, c: line.c / n };
        };
        const a01 = axis(circles[0], circles[1]);
        const a02 = axis(circles[0], circles[2]);
        const a12 = axis(circles[1], circles[2]);
        const lines = { AC_BD: normalise(a01), AC_FE: normalise(a02), BD_FE: normalise(a12) };
        const agree = (u: { a: number; b: number; c: number } | null, v: { a: number; b: number; c: number } | null): boolean =>
          !!u && !!v &&
          Math.abs(u.a * v.b - v.a * u.b) < TOL &&
          Math.abs(u.b * v.c - v.b * u.c) < TOL &&
          Math.abs(u.c * v.a - v.c * u.a) < TOL;
        const squaredNormal = a01.a ** 2 + a01.b ** 2;
        const first = squaredNormal > 0
          ? { x: (-a01.c * a01.a) / squaredNormal, y: (-a01.c * a01.b) / squaredNormal }
          : null;
        const direction = squaredNormal > 0 ? { x: -a01.b, y: a01.a } : null;
        const second = first && direction ? K.add(first, direction) : null;
        const powers = (q: Pt | null): (number | null)[] =>
          q ? circles.map((c) => K.dist(q, c.o) ** 2 - c.r ** 2) : [null, null, null];
        const powersAgree = (values: (number | null)[]): boolean => {
          const nums = values.filter((v): v is number => v !== null && Number.isFinite(v));
          return nums.length === 3 && Math.max(...nums) - Math.min(...nums) < 1e-6 * (1 + Math.abs(nums[0]));
        };
        const centreErrors = {
          AC: K.dist(circles[0].o, p.M) / scale,
          BD: K.dist(circles[1].o, p.K) / scale,
          FE: K.dist(circles[2].o, p.L) / scale,
        };
        const perpendicularError = direction && K.finite(p.K) && K.finite(p.M)
          ? Math.abs(dot(direction, K.sub(p.K, p.M))) / (scale * scale)
          : NaN;
        const claims = {
          ...base.claims,
          centresAreTheMidpoints: Object.values(centreErrors).every((e) => e < TOL),
          radicalAxesCoincide: agree(lines.AC_BD, lines.AC_FE) && agree(lines.AC_BD, lines.BD_FE),
          powersEqualOnAxis: powersAgree(powers(first)) && powersAgree(powers(second)),
          axisPerpendicularToCentres: Number.isFinite(perpendicularError) && perpendicularError < TOL,
        };
        return {
          ...base,
          circles: circles.map((c) => ({ name: c.name, centre: pt(c.o), radius: r6(c.r) })),
          scaledCentreErrors: Object.fromEntries(Object.entries(centreErrors).map(([k, v]) => [k, sig(v)])),
          radicalAxes: Object.fromEntries(
            Object.entries(lines).map(([k, v]) => [k, v ? { a: r6(v.a), b: r6(v.b), c: r6(v.c) } : null]),
          ),
          commonAxisPoint: pt(first),
          secondAxisPoint: pt(second),
          powersAtAxisPoint: powers(first).map((v) => (v === null ? null : sig(v))),
          scaledPerpendicularError: sig(perpendicularError),
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          note:
            "The radical axis of two circles is linear in their centres and squared radii, so equal normalised coefficients mean the three axes are one line. Its normal is the line of centres, hence the common axis is perpendicular to the Newton-Gauss line.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Quadri state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Quadri position must be an object");
  const K = core();
  const corners = {} as Corners;
  for (const name of CORNERS) corners[name] = pointArg(state, name, K.START[name]);
  const s = K.start({
    ...corners,
    hint1: boolArg(state, "hint1", false),
    hint2: boolArg(state, "hint2", false),
    names: boolArg(state, "names", false),
  });
  s.moves = movesArg(state);
  const f = K.compute(s);
  const p = f.points;
  return {
    stateVersion,
    // The fields the page's render() passes to Track.state.
    corners: Object.fromEntries(CORNERS.map((name) => [name, pt(corners[name])])),
    hints: { hint1: s.hint1, hint2: s.hint2 },
    names: s.names,
    moves: s.moves,
    result: K.result(s),
    reading: {
      ...newtonReading(K, s, f),
      hintPoints: { V: pt(p.V), H: pt(p.H), P: pt(p.P), Q: pt(p.Q), R: pt(p.R) },
      note:
        "Track.state saves the four clamped corners, the Hint #1, Hint #2 and Show names flags and the move count. The core rebuilds the four lines, the crossings E and F and the three diagonal midpoints from those corners, then checks that M, K and L lie on the Newton-Gauss line.",
    },
  };
}
