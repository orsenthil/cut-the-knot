/*
 * run_game_logic actions and saved-position reader for Two Tangent Circles
 * in a Parallelogram, Bogomolny's applet TwoTangentCirclesInPara (a
 * "Mathematical Droodle").
 *
 * The real core is
 * two-tangent-circles-in-para/two-tangent-circles-in-para-core.js, copied
 * into src/generated/cores/ at build time; every number below is measured
 * by it. Coordinates are board units of the page's 400 x 300 board, with y
 * down.
 *
 * ABCD is a parallelogram in that order. O sits on the bisector at A (at
 * coefficient coef, 0.3 in the opening picture: 0 at the bisector's meet
 * with DB, 1 at A) and its circle, of radius the distance from O to AB, is
 * inscribed in angle BAD. T is the meeting of that circle with the diagonal
 * AC farther from A. Q is then where the line OT meets the bisector at C,
 * and the second circle, centred at Q with radius its distance to CD, is
 * inscribed in angle BCD and passes through T: the two circles are tangent
 * at T. As O slides along its bisector, T travels along AC and the radii
 * trade sizes, but the vector OQ keeps its length and slant, and the signed
 * sum AO + CQ along the two bisectors stays at the parallelogram's own
 * ((a+b) - 2*sqrt(ab)*sin(h))/cos(h), the core's kTheory. This is an
 * illustration with no win or loss: exploring it counts as done. It is not
 * the sibling TwoCirclesInParallelogram, where both centres are free on
 * their bisectors; here Q is worked out from O and T. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corners = { A: Pt; B: Pt; C: Pt; D: Pt };
type State = Corners & {
  coef: number;
  showNames: boolean;
  moves: number;
  explored: boolean;
};
type Computed = {
  ok: boolean;
  A: Pt; B: Pt; C: Pt; D: Pt;
  O: Pt | null; Q: Pt | null; T: Pt | null;
  meetO: Pt | null; meetQ: Pt | null;
  rO: number; rQ: number;
  segA: Pt | null; segB: Pt | null;
  dOQ: number; sumR: number; diffR: number; paramT: number;
  AO: number; CQ: number;
  signedSum: number; kTheory: number;
  tangentResidual: number; collinearResidual: number; centerAngle: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; PAD: number;
  COEF0: number; COEF_MIN: number; COEF_MAX: number;
  HANDLES: string[];
  dist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dot(u: Pt, v: Pt): number;
  cross(p: Pt, q: Pt, r: Pt): number;
  clamp(v: number, lo: number, hi: number): number;
  start(options?: {
    A?: Pt; B?: Pt; C?: Pt; D?: Pt;
    coef?: number; showNames?: boolean;
  }): State;
  compute(s: State): Computed;
  describe(s: State): string;
  result(s: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoTangentCirclesInParaCore: Core }>)["two-tangent-circles-in-para"]
    .TwoTangentCirclesInParaCore;

const NO_GAME =
  "This is an illustration (a Mathematical Droodle), so there is no win or loss; exploring it counts as done for the tracker.";
const DEFAULT_COEFFICIENTS = [0.8, 0.5, 0.3, 0.1];

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const num6 = (v: number): number | null =>
  Number.isFinite(v) ? round(v) : null;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;
const degrees = (radians: number): number => (radians * 180) / Math.PI;

function coord(raw: unknown, label: string): number {
  if (
    raw === null ||
    raw === undefined ||
    typeof raw === "boolean" ||
    typeof raw === "object"
  ) {
    throw new Error(
      `${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`,
    );
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(
      `${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

/** A point as [x, y] or { x, y }; a supplied point is required when no fallback is given. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`${label} is required and needs finite numeric coordinates`);
  }
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(
    `${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`,
  );
}

function readStateNumber(raw: unknown, label: string, C: Core): number {
  if (
    typeof raw === "boolean" ||
    raw === null ||
    raw === undefined ||
    typeof raw === "object"
  ) {
    throw new Error(
      `${label} must be a finite number, got ${JSON.stringify(raw)}`,
    );
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < C.COEF_MIN || n > C.COEF_MAX) {
    throw new Error(
      `${label} must be between ${C.COEF_MIN} and ${C.COEF_MAX}, got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

function readCoef(
  args: Json,
  key: string,
  fallback: number,
  C: Core,
): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  return readStateNumber(raw, `argument "${key}"`, C);
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(
      `argument "${key}" must be true or false, got ${JSON.stringify(raw)}`,
    );
  }
  return raw;
}

/** Corners must be a proper parallelogram ABCD, as every picture the page can save is. */
function assertParallelogram(
  C: Core,
  A: Pt,
  B: Pt,
  Cc: Pt,
  D: Pt,
  what: string,
): void {
  const ab = C.sub(B, A);
  const dc = C.sub(Cc, D);
  const ad = C.sub(D, A);
  const cb = C.sub(Cc, B);
  if (
    Math.abs(ab.x - dc.x) > 1e-4 ||
    Math.abs(ab.y - dc.y) > 1e-4 ||
    Math.abs(ad.x - cb.x) > 1e-4 ||
    Math.abs(ad.y - cb.y) > 1e-4
  ) {
    throw new Error(
      `${what} A, B, C, D must form a parallelogram in that order (AB parallel and equal to DC, AD parallel and equal to CB)`,
    );
  }
  const cross = ab.x * ad.y - ab.y * ad.x;
  const scale = Math.max(1, C.dist(A, B) * C.dist(A, D));
  if (
    Math.abs(cross) <= 1e-9 * scale ||
    C.dist(A, B) < 1e-9 ||
    C.dist(A, D) < 1e-9
  ) {
    throw new Error(
      `${what} parallelogram is collapsed: AB and AD must be non-zero and not collinear`,
    );
  }
}

function assertOnBoard(C: Core, p: Pt, label: string): void {
  if (
    p.x < C.PAD ||
    p.x > C.WIDTH - C.PAD ||
    p.y < C.PAD ||
    p.y > C.HEIGHT - C.PAD
  ) {
    throw new Error(
      `${label} must lie on the ${C.WIDTH} x ${C.HEIGHT} board inside its ${C.PAD}-unit margin, got (${p.x}, ${p.y})`,
    );
  }
}

function readCorners(C: Core, args: Json): Corners {
  const seed = C.start({});
  const A = readPoint(args.A, 'argument "A"', seed.A);
  const B = readPoint(args.B, 'argument "B"', seed.B);
  const Cc = readPoint(args.C, 'argument "C"', seed.C);
  const D = readPoint(args.D, 'argument "D"', seed.D);
  assertOnBoard(C, A, 'argument "A"');
  assertOnBoard(C, B, 'argument "B"');
  assertOnBoard(C, Cc, 'argument "C"');
  assertOnBoard(C, D, 'argument "D"');
  assertParallelogram(C, A, B, Cc, D, "the supplied corners:");
  return { A, B, C: Cc, D };
}

function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(
      "arguments must be an object with optional A, B, C, D points, coef and showNames",
    );
  }
  const corners = readCorners(C, args);
  return C.start({
    ...corners,
    coef: readCoef(args, "coef", C.COEF0, C),
    showNames: readBool(args, "showNames", true),
  });
}

function relationOf(g: Computed): string {
  if (!g.ok || !Number.isFinite(g.dOQ)) return "unavailable";
  const tol =
    1e-6 *
    Math.max(
      1,
      Math.abs(g.dOQ),
      Number.isFinite(g.sumR) ? Math.abs(g.sumR) : 0,
      Number.isFinite(g.diffR) ? Math.abs(g.diffR) : 0,
    );
  if (Math.abs(g.dOQ - g.sumR) <= tol) return "externally tangent";
  if (g.diffR > tol && Math.abs(g.dOQ - g.diffR) <= tol) {
    return "internally tangent";
  }
  if (g.dOQ > g.sumR) return "separate";
  if (g.dOQ < g.diffR) return "one circle inside the other without touching";
  return "overlapping";
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const ab = C.sub(s.B, s.A);
  const ad = C.sub(s.D, s.A);
  const abLen = C.dist(s.A, s.B);
  const adLen = C.dist(s.A, s.D);
  const angleA =
    abLen > 0 && adLen > 0
      ? degrees(
          Math.acos(
            C.clamp(C.dot(ab, ad) / (abLen * adLen), -1, 1),
          ),
        )
      : NaN;

  const ot = g.O && g.T ? C.dist(g.O, g.T) : NaN;
  const qt = g.Q && g.T ? C.dist(g.Q, g.T) : NaN;
  const at = g.T ? C.dist(s.A, g.T) : NaN;
  const tc = g.T ? C.dist(s.C, g.T) : NaN;
  const between = Number.isFinite(g.paramT)
    ? g.paramT > 0 && g.paramT < 1
    : null;

  const dirA = g.meetO ? C.sub(g.meetO, s.A) : null;
  const dirC = g.meetQ && g.meetO ? C.sub(g.meetQ, s.C) : null;
  const lenDirA = dirA ? Math.hypot(dirA.x, dirA.y) : 0;
  const lenDirC = dirC ? Math.hypot(dirC.x, dirC.y) : 0;
  const sinBetweenBis =
    dirA && dirC && lenDirA > 0 && lenDirC > 0
      ? C.cross({ x: 0, y: 0 }, dirA, dirC) / (lenDirA * lenDirC)
      : NaN;

  const scale = Math.max(
    1,
    Number.isFinite(g.dOQ) ? Math.abs(g.dOQ) : 0,
    Number.isFinite(g.rO) ? Math.abs(g.rO) : 0,
    Number.isFinite(g.rQ) ? Math.abs(g.rQ) : 0,
  );
  const tol = 1e-6 * scale;
  const relation = relationOf(g);
  const ratioAOoverCQ = g.CQ > 0 ? g.AO / g.CQ : NaN;
  const ratioAToverTC = tc > 0 ? at / tc : NaN;

  return {
    ok: g.ok,
    parallelogram: {
      A: pt(s.A),
      B: pt(s.B),
      C: pt(s.C),
      D: pt(s.D),
    },
    coef: round(s.coef, 9),
    sides: {
      AB: num6(abLen),
      AD: num6(adLen),
      diagonalAC: num6(C.dist(s.A, s.C)),
    },
    angleAtADegrees: num6(angleA),
    centres: {
      O: pt(g.O),
      Q: pt(g.Q),
      meetO: pt(g.meetO),
      meetQ: pt(g.meetQ),
    },
    touchPoint: {
      T: pt(g.T),
      paramT: num6(g.paramT),
      betweenAAndC: between,
    },
    circles: {
      atA: { centre: pt(g.O), radius: num6(g.rO), distanceCentreToT: num6(ot) },
      atC: { centre: pt(g.Q), radius: num6(g.rQ), distanceCentreToT: num6(qt) },
    },
    centreLine: {
      vectorOQ: g.O && g.Q ? pt(C.sub(g.Q, g.O)) : null,
      distanceOQ: num6(g.dOQ),
      angleDegrees: num6(degrees(g.centerAngle)),
      drawnSegment: { from: pt(g.segA), to: pt(g.segB) },
    },
    tangency: {
      relation,
      externallyTangent: relation === "externally tangent",
      internallyTangent: relation === "internally tangent",
      sumOfRadii: num6(g.sumR),
      differenceOfRadii: num6(g.diffR),
      distanceMinusSumOfRadii: sig(g.dOQ - g.sumR),
      distanceMinusDifferenceOfRadii: sig(g.dOQ - g.diffR),
      QTminusRadiusQ: sig(g.tangentResidual),
      OTminusRadiusO: sig(ot - g.rO),
      collinearCrossOQT: sig(g.collinearResidual),
      tangentAtT:
        g.ok &&
        Math.abs(g.tangentResidual) <= tol &&
        Number.isFinite(ot) &&
        Math.abs(ot - g.rO) <= tol,
    },
    ratios: {
      AO: num6(g.AO),
      CQ: num6(g.CQ),
      AOoverCQ: num6(ratioAOoverCQ),
      AT: num6(at),
      TC: num6(tc),
      AToverTC: num6(ratioAToverTC),
      AOoverCQminusAToverTC: sig(ratioAOoverCQ - ratioAToverTC),
      radiusRQoverRO: num6(g.rO > 0 ? g.rQ / g.rO : NaN),
    },
    signedLengths: {
      signedAOplusCQ: num6(g.signedSum),
      theoryK: num6(g.kTheory),
      residual: sig(g.signedSum - g.kTheory),
    },
    bisectors: {
      meetO: pt(g.meetO),
      meetQ: pt(g.meetQ),
      sinAngleBetween: sig(sinBetweenBis),
      parallel: Number.isFinite(sinBetweenBis)
        ? Math.abs(sinBetweenBis) < 1e-9
        : null,
    },
    describe: C.describe(s),
  };
}

const plainState = (s: State) => ({
  A: pt(s.A),
  B: pt(s.B),
  C: pt(s.C),
  D: pt(s.D),
  coef: round(s.coef, 9),
  showNames: s.showNames,
  moves: s.moves,
  explored: s.explored,
});

function live(C: Core, args: Json): { s: State; r: Reading } {
  const s = buildState(C, args);
  const r = reading(C, s);
  if (!r.ok || !r.centres.O || !r.centres.Q || !r.touchPoint.T) {
    throw new Error(
      "A, B, C, D must form a proper parallelogram on the 400 x 300 board and " +
        "the centre O must not sit at corner A (coef strictly inside its allowed range and " +
        "not so close to A that the first circle cannot be drawn); move a corner or change coef.",
    );
  }
  return { s, r };
}

function noteFor(r: Reading): string {
  if (!r.ok || !r.centres.O || !r.centres.Q || !r.touchPoint.T) {
    return (
      "The construction is unavailable here: the centre O is at (or too near) corner A, or the " +
      "parallelogram is degenerate, so a circle or the touch point cannot be drawn. " +
      NO_GAME
    );
  }
  const O = r.centres.O;
  const Q = r.centres.Q;
  const T = r.touchPoint.T;
  const where =
    r.touchPoint.betweenAAndC === true
      ? `T lies between A and C (fraction ${r.touchPoint.paramT} of the way from A to C), so the touch is external: `
      : r.touchPoint.betweenAAndC === false
        ? `T has slid past the end of the diagonal (fraction ${r.touchPoint.paramT}), so the circles touch internally instead: `
        : "";
  return (
    `O = (${O.x}, ${O.y}) with radius ${r.circles.atA.radius} and ` +
    `Q = (${Q.x}, ${Q.y}) with radius ${r.circles.atC.radius}. ` +
    `They touch at T = (${T.x}, ${T.y}): QT - rQ is ${r.tangency.QTminusRadiusQ} and ` +
    `OT - rO is ${r.tangency.OTminusRadiusO}, while O, Q and T are collinear (cross ${r.tangency.collinearCrossOQT}). ` +
    `${where}OQ = ${r.centreLine.distanceOQ} against rO + rQ = ${r.tangency.sumOfRadii} ` +
    `(residual ${r.tangency.distanceMinusSumOfRadii}); the circles are ${r.tangency.relation}. ` +
    `AO/CQ = ${r.ratios.AOoverCQ} matches AT/TC = ${r.ratios.AToverTC} ` +
    `(difference ${r.ratios.AOoverCQminusAToverTC}), and the signed AO + CQ along the bisectors is ` +
    `${r.signedLengths.signedAOplusCQ} against the parallelogram's own k = ${r.signedLengths.theoryK} ` +
    `(residual ${r.signedLengths.residual}). ` +
    `As O slides, T travels and the radii trade sizes, but the centre vector ` +
    `(${r.centreLine.vectorOQ?.x}, ${r.centreLine.vectorOQ?.y}) keeps its length and slant. ` +
    NO_GAME
  );
}

function readCoefficients(args: Json, C: Core): number[] {
  const raw = args.coefficients;
  if (raw === undefined || raw === null) return [...DEFAULT_COEFFICIENTS];
  if (!Array.isArray(raw) || raw.length < 2) {
    throw new Error(
      `argument "coefficients" must be an array of at least two numbers, each between ${C.COEF_MIN} and ${C.COEF_MAX}`,
    );
  }
  return raw.map((v, i) =>
    readStateNumber(v, `argument "coefficients[${i}]"`, C),
  );
}

const spread = (vals: number[]): number => {
  const finite = vals.filter((v) => Number.isFinite(v));
  return finite.length ? Math.max(...finite) - Math.min(...finite) : NaN;
};

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "For a parallelogram ABCD (corners as [x, y] or { x, y} in the page's 400 x 300 board; omitted corners take the opening picture and coef defaults to 0.3, where 0 is the A-bisector's meet with DB and 1 is corner A), run the real core and report centres O and Q with their bisector meets, radii, the touch point T and its fraction along AC, tangency residuals (QT - rQ, OT - rO, OQ - (rO + rQ)) and relation, AO/CQ against AT/TC, the signed AO + CQ against the core's k, and whether the two bisectors are parallel. A non-parallelogram, off-board corner, or a centre at A is refused, and this illustration has no win or loss.",
      args: '{"A":[128,225],"B":[313,225],"C":[272,75],"D":[87,75],"coef":0.3}',
      run: (args) => {
        const C = core();
        const { s, r } = live(C, args);
        return { ...r, state: plainState(s), note: noteFor(r) };
      },
    },

    slide_o: {
      describe:
        "Hold the parallelogram fixed (corners optional, as in measure) and slide O along the A-bisector by trying each coef in coefficients (default [0.8, 0.5, 0.3, 0.1], each between -0.35 and 0.98) through the real core, reporting O, Q, T, both radii, T's fraction along AC and the centre vector OQ for every position. It aggregates the spreads of the OQ distance, vector and angle and of the signed AO + CQ, showing that the centre line keeps its length and slant while T and the radii move; a coefficient the core cannot draw is refused.",
      args: '{"A":[128,225],"B":[313,225],"C":[272,75],"D":[87,75],"coefficients":[0.8,0.5,0.3,0.1]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error(
            "arguments must be an object with optional A, B, C, D corners and a coefficients array",
          );
        }
        const corners = readCorners(C, args);
        const coefficients = readCoefficients(args, C);
        const raw: Computed[] = [];
        const entries = coefficients.map((coef) => {
          const s = C.start({ ...corners, coef });
          const g = C.compute(s);
          const r = reading(C, s);
          if (!r.ok || !g.O || !g.Q || !g.T) {
            throw new Error(
              `coef ${coef} cannot be drawn for this parallelogram: O is at (or too near) corner A, or the diagonal misses the first circle; choose a coef farther from A or reshape the parallelogram`,
            );
          }
          raw.push(g);
          return {
            coef: round(coef, 9),
            O: r.centres.O,
            Q: r.centres.Q,
            T: r.touchPoint.T,
            radii: { rO: r.circles.atA.radius, rQ: r.circles.atC.radius },
            paramT: r.touchPoint.paramT,
            betweenAAndC: r.touchPoint.betweenAAndC,
            centreLine: r.centreLine,
            AO: r.ratios.AO,
            CQ: r.ratios.CQ,
            signedAOplusCQ: r.signedLengths.signedAOplusCQ,
          };
        });
        const vectors = raw.map((g) => C.sub(g.Q!, g.O!));
        const distSpread = spread(raw.map((g) => g.dOQ));
        const vecXSpread = spread(vectors.map((v) => v.x));
        const vecYSpread = spread(vectors.map((v) => v.y));
        const angleSpread = spread(raw.map((g) => degrees(g.centerAngle)));
        const signedSpread = spread(raw.map((g) => g.signedSum));
        const keeps =
          Number.isFinite(distSpread) &&
          distSpread <= 1e-6 &&
          vecXSpread <= 1e-6 &&
          vecYSpread <= 1e-6;
        return {
          parallelogram: {
            A: pt(corners.A),
            B: pt(corners.B),
            C: pt(corners.C),
            D: pt(corners.D),
          },
          coefficients: coefficients.map((coef) => round(coef, 9)),
          entries,
          centreLineInvariant: {
            distanceOQValues: entries.map((e) => e.centreLine.distanceOQ),
            spreadDistanceOQ: sig(distSpread),
            vectorOQValues: entries.map((e) => e.centreLine.vectorOQ),
            spreadVectorX: sig(vecXSpread),
            spreadVectorY: sig(vecYSpread),
            angleDegreesValues: entries.map(
              (e) => e.centreLine.angleDegrees,
            ),
            spreadAngleDegrees: sig(angleSpread),
            spreadSignedAOplusCQ: sig(signedSpread),
            keepsLengthAndSlant: keeps,
          },
          note:
            `Sliding O (coef ${coefficients.map((c) => round(c, 9)).join(", ")}) moves T along AC ` +
            `(fractions ${entries.map((e) => e.paramT).join(", ")}) and trades the radii, ` +
            `but OQ stays ${entries[0]?.centreLine.distanceOQ} long: the spreads of its distance, ` +
            `vector components and angle are ${sig(distSpread)}, (${sig(vecXSpread)}, ${sig(vecYSpread)}) ` +
            `and ${sig(angleSpread)} degrees, and the signed AO + CQ spreads by only ${sig(signedSpread)}. ` +
            `The centre line keeps its length and slant because AO + CQ is fixed by the parallelogram alone. ` +
            NO_GAME,
        };
      },
    },
  };
}

/** A saved number: absent (undefined), null (a degenerate NaN in JSON), or a finite number. */
function readSavedDerivedNumber(
  state: Json,
  key: string,
): number | null | undefined {
  const raw = state[key];
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(
      `saved ${key} must be a finite number or null, got ${JSON.stringify(raw)}`,
    );
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(
      `saved ${key} must be a finite number or null, got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

function readSavedDerivedPoint(
  state: Json,
  key: string,
): Pt | null | undefined {
  const raw = state[key];
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  return readPoint(raw, `saved ${key}`);
}

/** Echo the saved picture, then rebuild it with the core and compare the saved derived values. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(
      `unsupported Two Tangent Circles In Para state version ${stateVersion}; expected 1`,
    );
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      "saved Two Tangent Circles In Para state must be an object with A, B, C, D and coef (the page also saves O, Q, T, rO, rQ, dOQ, paramT and ok)",
    );
  }
  const C = core();
  const A = readPoint(state.A, "saved A");
  const B = readPoint(state.B, "saved B");
  const Cc = readPoint(state.C, "saved C");
  const D = readPoint(state.D, "saved D");
  assertOnBoard(C, A, "saved A");
  assertOnBoard(C, B, "saved B");
  assertOnBoard(C, Cc, "saved C");
  assertOnBoard(C, D, "saved D");
  assertParallelogram(C, A, B, Cc, D, "the saved corners:");
  const coef = readStateNumber(state.coef, "saved coef", C);

  // The page saves derived values alongside the input; validate their shape
  // (null is how a degenerate NaN arrives in JSON) without requiring them.
  const savedO = readSavedDerivedPoint(state, "O");
  const savedQ = readSavedDerivedPoint(state, "Q");
  const savedT = readSavedDerivedPoint(state, "T");
  const savedRO = readSavedDerivedNumber(state, "rO");
  const savedRQ = readSavedDerivedNumber(state, "rQ");
  const savedDOQ = readSavedDerivedNumber(state, "dOQ");
  const savedParamT = readSavedDerivedNumber(state, "paramT");
  let savedOk: boolean | undefined;
  if (state.ok !== undefined) {
    if (typeof state.ok !== "boolean") {
      throw new Error(
        `saved ok must be true or false, got ${JSON.stringify(state.ok)}`,
      );
    }
    savedOk = state.ok;
  }

  const s = C.start({ A, B, C: Cc, D, coef });
  const r = reading(C, s);
  const g = C.compute(s);

  const checks: boolean[] = [];
  const samePoint = (
    saved: Pt | null | undefined,
    computed: Pt | null,
  ): void => {
    if (saved === undefined) return;
    if (saved === null || !computed) {
      checks.push(saved === null && !computed);
      return;
    }
    checks.push(C.dist(saved, computed) <= 1e-4);
  };
  const sameNumber = (
    saved: number | null | undefined,
    computed: number,
  ): void => {
    if (saved === undefined) return;
    if (
      saved === null ||
      !Number.isFinite(computed) ||
      !Number.isFinite(saved)
    ) {
      checks.push(saved === null && !Number.isFinite(computed));
      return;
    }
    const tol = 1e-6 * Math.max(1, Math.abs(saved), Math.abs(computed));
    checks.push(Math.abs(saved - computed) <= tol);
  };
  samePoint(savedO, g.O);
  samePoint(savedQ, g.Q);
  samePoint(savedT, g.T);
  sameNumber(savedRO, g.rO);
  sameNumber(savedRQ, g.rQ);
  sameNumber(savedDOQ, g.dOQ);
  sameNumber(savedParamT, g.paramT);
  if (savedOk !== undefined) checks.push(savedOk === g.ok);
  const savedDerivedMatchesCore = checks.length
    ? checks.every(Boolean)
    : null;

  return {
    ...state,
    stateVersion,
    valid: r.ok,
    ok: r.ok,
    coreInput: {
      A: pt(A),
      B: pt(B),
      C: pt(Cc),
      D: pt(D),
      coef: round(coef, 9),
    },
    parallelogram: r.parallelogram,
    coef: r.coef,
    sides: r.sides,
    angleAtADegrees: r.angleAtADegrees,
    centres: r.centres,
    touchPoint: r.touchPoint,
    circles: r.circles,
    centreLine: r.centreLine,
    tangency: r.tangency,
    ratios: r.ratios,
    signedLengths: r.signedLengths,
    bisectors: r.bisectors,
    savedDerivedMatchesCore,
    describe: r.describe,
    note:
      "Track.state saved the parallelogram corners A, B, C, D and coef in board units, " +
      "plus the derived O, Q, T, rO, rQ, dOQ, paramT and ok; showNames, moves and explored were not saved, " +
      "so the core rebuilds the geometry from the corners and coef alone. " +
      (savedDerivedMatchesCore === false
        ? "The saved derived values do not all match the values the core rebuilds here. "
        : savedDerivedMatchesCore === true
          ? "The saved derived values match the values the core rebuilds here. "
          : "") +
      noteFor(r),
  };
}
