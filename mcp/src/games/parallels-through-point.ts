/*
 * run_game_logic actions and saved-position reader for Parallels Through Point.
 *
 * The real core is parallels-through-point/parallels-through-point-core.js,
 * copied into src/generated/cores/ at build time. Four draggable points A, B, C
 * and R make three lines through R parallel to the sides; the six small
 * triangles have areas beta^2, gamma^2, alpha^2, alpha*beta, alpha*gamma and
 * beta*gamma times the area of ABC when R has barycentric weights
 * (alpha, beta, gamma). Hence (JMR)(PQR)(KNR) = (JNR)(KQR)(MPR), and the three
 * corner parallelograms have areas 2*alpha*beta, 2*beta*gamma and
 * 2*alpha*gamma times ABC. Every number below is measured by that core on the
 * crossings it actually draws. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Bary = { alpha: number; beta: number; gamma: number };
type State = {
  A: Pt; B: Pt; C: Pt; R: Pt;
  names: boolean; view: string; moves: number; explored: boolean;
};
type Compute = {
  A: Pt; B: Pt; C: Pt; R: Pt; valid: boolean;
  points: Record<string, Pt>;
  lines: Record<string, Pt[]>;
  triangles: Record<string, Pt[]>;
  parallelograms: Record<string, Pt[]>;
  names: boolean; view: string;
};
type Areas = { ABC: number; [name: string]: number };
type Claims = {
  areas: Areas; barycentric: Bary;
  sq: Record<string, number>; para: Record<string, number>;
  main: number; parallelogram: number;
  lambda: number | null;
  lambdaRatio: number; lambdaRatio2: number; lambdaRatio3: number;
  formula: Record<string, number>;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; HIT: number; RAY: number;
  HANDLES: string[]; VIEWS: string[];
  TRIANGLE_NAMES: string[]; PARALLELOGRAM_NAMES: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  areas(s: State): Areas;
  barycentric(s: State): Bary | null;
  lambda(s: State): number | null;
  claims(s: State): Claims | null;
  dist(p: Pt, q: Pt): number;
  area(p: Pt, q: Pt, r: Pt): number;
  rel(x: number, y: number): number;
  result(s: State): string | null;
  describe(s: State): string;
};

const core = (): Core =>
  cores["parallels-through-point"].ParallelsThroughPointCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The page reports worst relative errors below 1e-8 over its lattice samples. */
const TOL = 1e-8;

const AREA_NOTE =
  "The three lines through R parallel to BC, AB and AC meet the sides in J,Q; K,M; N,P, giving six small triangles. With R at barycentric weights (alpha, beta, gamma) and S = area(ABC), the core measures JMR = beta^2 S, PQR = gamma^2 S, KNR = alpha^2 S, JNR = alpha beta S, KQR = alpha gamma S and MPR = beta gamma S, so both products of three equal (alpha beta gamma)^2 S^3. This action rebuilds the crossings with the real core and prints the measured areas, their fractions of S, the predicted fractions and the relative errors for each formula and for the main product.";
const PARALLELOGRAM_NOTE =
  "The three corner parallelograms BKRQ, AMRP and CJRN have areas 2 alpha gamma S, 2 beta gamma S and 2 alpha beta S respectively, so their product is 8(JMR)(PQR)(KNR). Each one's square is also four times the product of the two small triangles at the same corner: CJRN^2 = 4(JMR)(KNR), AMRP^2 = 4(PQR)(JMR) and BKRQ^2 = 4(KNR)(PQR). The core measures the drawn polygons and reports the relative errors in all four identities, including the case R outside ABC where the areas are unsigned pieces.";
const LAMBDA_NOTE =
  "In triangle CKM, with KM parallel to AB, put lambda = MR/KM. Since KM lies on the line gamma = constant, lambda = beta/(alpha + beta), and CMK = (1 - gamma)^2 S. The page's three ratios then read JMR/CMK = lambda^2, KNR/CMK = (1 - lambda)^2 and CJRN/CMK = 2 lambda (1 - lambda). This action measures lambda from the drawn points M, K and R, measures CMK from C, M and K, and checks all three ratios with the core's own relative-error function.";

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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function intArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state; omitted handles and options keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and view options");
  const home = C.start();
  const view = args.view === undefined || args.view === null ? home.view : String(args.view);
  if (!C.VIEWS.includes(view)) {
    throw new Error(`argument "view" must be one of ${C.VIEWS.join(", ")}, got ${JSON.stringify(args.view)}`);
  }
  const s = C.start({
    A: pointArg(args, "A", home.A),
    B: pointArg(args, "B", home.B),
    C: pointArg(args, "C", home.C),
    R: pointArg(args, "R", home.R),
    names: boolArg(args, "names", home.names),
    view,
  });
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

const FORMULA: Record<string, string> = {
  JMR: "beta^2", PQR: "gamma^2", KNR: "alpha^2",
  JNR: "alpha*beta", KQR: "alpha*gamma", MPR: "beta*gamma",
  CJRN: "2*alpha*beta", AMRP: "2*beta*gamma", BKRQ: "2*alpha*gamma",
};
const WEIGHT: Record<string, (b: Bary) => number> = {
  JMR: (b) => b.beta * b.beta,
  PQR: (b) => b.gamma * b.gamma,
  KNR: (b) => b.alpha * b.alpha,
  JNR: (b) => b.alpha * b.beta,
  KQR: (b) => b.alpha * b.gamma,
  MPR: (b) => b.beta * b.gamma,
  CJRN: (b) => 2 * b.alpha * b.beta,
  AMRP: (b) => 2 * b.beta * b.gamma,
  BKRQ: (b) => 2 * b.alpha * b.gamma,
};

/** Everything the actions and position() say about one rebuilt picture. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  const a = C.areas(s);
  const b = C.barycentric(s);
  const cl = C.claims(s);
  const S = a.ABC;
  const rows = (names: string[]) => Object.fromEntries(names.map((name) => {
    const area = a[name];
    const w = b ? WEIGHT[name](b) : null;
    const vertices = g.triangles[name];
    return [name, {
      vertices: vertices ? vertices.map(pt) : null,
      area: Number.isFinite(area) ? r6(area) : null,
      fractionOfS: Number.isFinite(area) && Number.isFinite(S) && S !== 0 ? r6(area / S) : null,
      formula: FORMULA[name],
      predictedFraction: w === null ? null : r6(w),
      predictedArea: w !== null && Number.isFinite(S) ? r6(w * S) : null,
      relativeError: cl ? sig(cl.formula[name]) : null,
    }];
  }));
  return {
    vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C), R: pt(s.R) },
    names: s.names,
    view: s.view,
    constructionVisible: g.valid,
    crossings: Object.fromEntries(Object.entries(g.points).map(([name, p]) => [name, pt(p)])),
    totalArea: r6(S),
    barycentric: b
      ? { alpha: r6(b.alpha), beta: r6(b.beta), gamma: r6(b.gamma), sum: r6(b.alpha + b.beta + b.gamma) }
      : null,
    triangles: rows(C.TRIANGLE_NAMES),
    parallelograms: rows(C.PARALLELOGRAM_NAMES),
    products: cl ? {
      blue: r6(a.JMR * a.PQR * a.KNR),
      green: r6(a.JNR * a.KQR * a.MPR),
      relativeError: sig(cl.main),
      holds: cl.main < TOL,
      squareErrors: Object.fromEntries(Object.entries(cl.sq).map(([name, v]) => [name, sig(v)])),
    } : null,
    parallelogramProduct: cl ? {
      corners: r6(a.AMRP * a.BKRQ * a.CJRN),
      eightTimesBlue: r6(8 * a.JMR * a.PQR * a.KNR),
      relativeError: sig(cl.parallelogram),
      holds: cl.parallelogram < TOL,
      pairErrors: Object.fromEntries(Object.entries(cl.para).map(([name, v]) => [name, sig(v)])),
    } : null,
    lambdaFromBarycentric: cl && cl.lambda !== null ? r6(cl.lambda) : null,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    description: C.describe(s),
  };
}

/** The picture saved by the real page in porting/live-fixtures/parallels-through-point.json. */
const SAVED_ARGS =
  '{"A":[531.9698831278217,370.67085809127246],' +
  '"B":[97.74575140626317,421.9463130731183],' +
  '"C":[108.4888892202554,114.30309757836528],' +
  '"R":[215.73484125144674,292.3067562475854],' +
  '"names":false,"view":"parallelograms","moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    area_identity: {
      describe:
        "With A, B, C the triangle corners and R the inner point (each {x,y} or [x,y], y downward, on the page's 600 by 500 board; omit any to keep the opening picture), rebuild the three parallels with the real core and measure the six small triangles. It prints (JMR)(PQR)(KNR) beside (JNR)(KQR)(MPR), each area's fraction of ABC next to its beta^2/gamma^2/alpha^2/alpha*beta/alpha*gamma/beta*gamma prediction, and the three square identities, with relative errors.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measure(C, s);
        return {
          note: AREA_NOTE,
          identity: "(JMR)(PQR)(KNR) = (JNR)(KQR)(MPR)",
          tolerance: TOL,
          ...m,
        };
      },
    },

    parallelogram_identity: {
      describe:
        "Using the same four points, measure the three corner parallelograms BKRQ, AMRP and CJRN and check (AMRP)(BKRQ)(CJRN) = 8(JMR)(PQR)(KNR) with the real core. It also prints each parallelogram's area next to its 2*alpha*gamma, 2*beta*gamma or 2*alpha*beta times ABC formula, the relative error of that product identity and of the three corner pair squares, and whether they hold below the page's tolerance.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measure(C, s);
        return {
          note: PARALLELOGRAM_NOTE,
          identity: "(AMRP)(BKRQ)(CJRN) = 8(JMR)(PQR)(KNR)",
          tolerance: TOL,
          vertices: m.vertices,
          barycentric: m.barycentric,
          totalArea: m.totalArea,
          constructionVisible: m.constructionVisible,
          triangles: m.triangles,
          parallelograms: m.parallelograms,
          parallelogramProduct: m.parallelogramProduct,
          blueProduct: m.products && m.products.blue,
          result: m.result,
          description: m.description,
        };
      },
    },

    lambda_ratios: {
      describe:
        "For the same picture, measure lambda = MR/KM along the side-parallel KM from the core's drawn crossings and compare it with beta/(alpha + beta). Then check JMR/CMK = lambda^2, KNR/CMK = (1 - lambda)^2 and CJRN/CMK = 2*lambda*(1 - lambda), with CMK measured from the core's C, M and K and also predicted as (1 - gamma)^2 times ABC; a point too close to a corner or side hides the construction and is reported as such.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measure(C, s);
        const b = C.barycentric(s);
        const lam = C.lambda(s);
        const cl = C.claims(s);
        if (!m.constructionVisible || !b || lam === null || !cl) {
          return {
            note: LAMBDA_NOTE,
            constructionVisible: false,
            vertices: m.vertices,
            lambdaFromBarycentric: null,
            ratios: null,
            description: m.description,
          };
        }
        const g = C.compute(s);
        const a = C.areas(s);
        const km = C.dist(g.points.K, g.points.M);
        const fromLengths = km > 0 ? C.dist(g.points.M, s.R) / km : NaN;
        const cmk = C.area(s.C, g.points.M, g.points.K);
        const predictedCMK = (1 - b.gamma) * (1 - b.gamma) * a.ABC;
        const rows = [
          { ratio: "JMR/CMK", measured: a.JMR / cmk, expected: lam * lam, coreError: cl.lambdaRatio },
          { ratio: "KNR/CMK", measured: a.KNR / cmk, expected: (1 - lam) * (1 - lam), coreError: cl.lambdaRatio2 },
          { ratio: "CJRN/CMK", measured: a.CJRN / cmk, expected: 2 * lam * (1 - lam), coreError: cl.lambdaRatio3 },
        ];
        return {
          note: LAMBDA_NOTE,
          constructionVisible: true,
          vertices: m.vertices,
          barycentric: m.barycentric,
          lambdaFromBarycentric: r6(lam),
          lambdaFromLengths: r6(fromLengths),
          lengthRelativeError: sig(C.rel(fromLengths, lam)),
          cmk: {
            measuredArea: r6(cmk),
            formulaArea: r6(predictedCMK),
            relativeError: sig(C.rel(cmk, predictedCMK)),
          },
          tolerance: TOL,
          ratios: rows.map((row) => {
            const error = C.rel(row.measured, row.expected);
            return {
              ratio: row.ratio,
              measured: r6(row.measured),
              expected: r6(row.expected),
              relativeError: sig(error),
              coreError: sig(row.coreError),
              holds: error < TOL,
            };
          }),
          result: m.result,
          description: m.description,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parallels Through Point state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const m = measure(C, s);
  return {
    stateVersion,
    // The plain-data fields the page saves with Track.state.
    A: m.vertices.A, B: m.vertices.B, C: m.vertices.C, R: m.vertices.R,
    names: s.names,
    view: s.view,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of that same position.
    reading: {
      ...m,
      note:
        "Track.state saves the four dragged points A, B, C and R, the Names checkbox, the shaded view, the move count and the explored flag; the core rebuilds the three parallels and the six crossings from those four points and measures the areas from the drawn pieces. "
        + `${AREA_NOTE} ${PARALLELOGRAM_NOTE} ${LAMBDA_NOTE}`,
    },
  };
}
