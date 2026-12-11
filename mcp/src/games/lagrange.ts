/*
 * run_game_logic actions and saved-position reader for Lagrange.
 *
 * Everything is computed with the game's real core
 * (lagrange/lagrange-core.js, copied into src/generated/cores/ at build time as
 * cores["lagrange"]). N dots with distinct x are joined by the one polynomial
 * of degree at most N-1 that passes through them: Newton's divided differences
 * built once, then evaluated by Horner's rule. The same polynomial is
 * Lagrange's sum y1 P1 + ... + yN PN, where the basis polynomial Pk is 1 at dot
 * k and 0 at every other dot; "Show polynomial #k" draws exactly Pk. Because
 * the degree grows with the dot count, the curve can swing far between dots
 * that are themselves tame: Runge's phenomenon. Board coordinates are the
 * page's: x to the right, y downwards, on a 600 by 370 board.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Segment { x1: number; y1: number; x2: number; y2: number; }

interface LagrangeState {
  n: number;
  l: number;
  drawL: number;
  points: Pt[];
}

interface LagrangeCoreType {
  N_MIN: number; N_MAX: number; N_START: number;
  XMARGIN: number; LSTEP: number; Y_GUARD: number;
  WIDTH: number; HEIGHT: number;
  clamp(v: number, lo: number, hi: number): number;
  normalised(i: number, n: number): number;
  parabolaValue(t: number): number;
  scale(v: number, factor: number, offset: number): number;
  defaultPoints(n: number, width?: number, height?: number): Pt[];
  basisPoints(n: number, l: number, width?: number, height?: number): Pt[];
  pointsFor(n: number, l: number, width?: number, height?: number): Pt[];
  start(options?: { n?: number; l?: number }): LagrangeState;
  setN(state: LagrangeState, n: number): LagrangeState;
  setL(state: LagrangeState, l: number): LagrangeState;
  reset(state: LagrangeState): LagrangeState;
  movePoint(state: LagrangeState, i: number, p: Pt): LagrangeState;
  dividedDifferences(points: Pt[]): number[];
  valueAt(points: Pt[], diff: number[], x: number): number;
  curveSegments(points: Pt[], step?: number, width?: number): Segment[];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LagrangeCoreType => {
  const entry = (cores as unknown as Record<string, { LagrangeCore: LagrangeCoreType } | undefined>)["lagrange"];
  if (!entry?.LagrangeCore) {
    throw new Error(
      'the generated cores have no "lagrange" entry yet: add ' +
      '"lagrange/lagrange-core.js": ["LagrangeCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LagrangeCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
/** Six significant digits, so tiny divided differences do not round to 0. */
const sig6 = (v: number): number => (v === 0 ? 0 : Number(v.toPrecision(6)));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The dots argument: 1 to N_MAX points {x, y} with distinct x. */
function dotsFrom(args: Json, C: LagrangeCoreType): Pt[] {
  const v = args.dots;
  if (!Array.isArray(v) || v.length < C.N_MIN || v.length > C.N_MAX) {
    throw new Error(`argument "dots" must be an array of ${C.N_MIN} to ${C.N_MAX} points { "x": number, "y": number }`);
  }
  const points = v.map((p, i) => {
    if (!isPlain(p) || typeof p.x !== "number" || typeof p.y !== "number" ||
        !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      throw new Error(`dots[${i}] must be a point { "x": number, "y": number }, got ${JSON.stringify(p)}`);
    }
    return { x: p.x as number, y: p.y as number };
  });
  const seen = new Set<number>();
  for (const p of points) {
    if (seen.has(p.x)) throw new Error(`dots must have distinct x values: ${p.x} appears more than once`);
    seen.add(p.x);
  }
  return points;
}

/** The k-th (0-based) basis polynomial for these dots: 1 at dot k, 0 at every other. */
function basisPolynomial(C: LagrangeCoreType, points: Pt[], k: number): { points: Pt[]; diff: number[] } {
  const basis = points.map((p, j) => ({ x: p.x, y: j === k ? 1 : 0 }));
  return { points: basis, diff: C.dividedDifferences(basis) };
}

export function actions(): GameActions {
  return {
    interpolate: {
      describe:
        "The value at x of the one polynomial of degree at most N-1 through the given dots (board units, y downwards), using the core's divided differences and Horner's rule. Also returns the Lagrange basis weights Pk(x): the dot heights weighted by them add up to the same value.",
      args: '{ "dots": [{ "x": 0, "y": 0 }, { "x": 1, "y": 1 }, { "x": 3, "y": 9 }], "x": 2 }',
      run: (args) => {
        const C = core();
        const points = dotsFrom(args, C);
        const x = num(args, "x");
        const diff = C.dividedDifferences(points);
        const value = C.valueAt(points, diff, x);
        const weights = points.map((_, k) => {
          const b = basisPolynomial(C, points, k);
          return C.valueAt(b.points, b.diff, x);
        });
        const sum = points.reduce((t, p, k) => t + p.y * weights[k], 0);
        const maxError = Math.max(...points.map((p) => Math.abs(C.valueAt(points, diff, p.x) - p.y)));
        return {
          dots: points.length,
          degreeAtMost: points.length - 1,
          at: x,
          value: r6(value),
          basisWeights: weights.map(r6),
          sumOfHeightTimesWeight: r6(sum),
          lagrangeFormAgrees: Math.abs(value - sum) <= 1e-9 * Math.max(1, Math.abs(value)),
          passesThroughDots: maxError < 1e-6,
          maxErrorAtDots: sig6(maxError),
          note:
            "The value comes from Newton's divided differences, not from adding the basis terms; the two agree because they are the same polynomial. At x equal to a dot's x the weights are 1 at that dot and 0 at the others. With many dots the degree can be high and the curve may swing far between them (Runge's phenomenon).",
        };
      },
    },

    basis_polynomial: {
      describe:
        "The k-th Lagrange basis polynomial Pk for the given dots (k counts dots from 1, as the page does): Pk is 1 at dot k and 0 at every other dot, and \"Show polynomial #k\" draws it. Returns Pk(x) from the core, its values at the dots, and the largest |Pk| on the board, which shows how far a basis polynomial can swing between its dots.",
      args: '{ "dots": [{ "x": 0, "y": 0 }, { "x": 1, "y": 1 }, { "x": 3, "y": 9 }], "k": 2, "x": 2 }',
      run: (args) => {
        const C = core();
        const points = dotsFrom(args, C);
        const k = num(args, "k");
        if (!Number.isInteger(k) || k < 1 || k > points.length) {
          throw new Error(
            `argument "k" must be a whole number from 1 to ${points.length} (dot numbers are 1-based), got ${JSON.stringify(args.k)}`,
          );
        }
        const x = num(args, "x");
        const b = basisPolynomial(C, points, k - 1);
        const at = points.map((p) => C.valueAt(b.points, b.diff, p.x));
        let worst = 0;
        let worstAt = 0;
        for (let px = 0; px <= C.WIDTH; px++) {
          const v = Math.abs(C.valueAt(b.points, b.diff, px));
          if (Number.isFinite(v) && v > worst) {
            worst = v;
            worstAt = px;
          }
        }
        const expected = (j: number): number => (j === k - 1 ? 1 : 0);
        return {
          dots: points.length,
          basisFor: k,
          degreeAtMost: points.length - 1,
          at: x,
          value: r6(C.valueAt(b.points, b.diff, x)),
          atDots: at.map(r6),
          maxDeviationFromKronecker: sig6(Math.max(...at.map((v, j) => Math.abs(v - expected(j))))),
          largestMagnitudeOnBoard: { value: sig6(worst), atX: worstAt },
          note:
            "Pk is built by the core from the dots' x positions alone, with dot k at height 1 and the rest at 0, so its values say nothing about the dots' y. The largest magnitude is sampled at every whole x across the 600-wide board; a high dot count can make it very large between dots (Runge's phenomenon), while it is exactly 1 at dot k.",
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: LagrangeCoreType, state: Json): LagrangeState {
  const bad = (why: string): never => {
    throw new Error(`saved Lagrange position: ${why}`);
  };
  const { n, l, drawL, points } = state;
  if (!Number.isInteger(n) || (n as number) < C.N_MIN || (n as number) > C.N_MAX) {
    bad(`"n" must be a whole number from ${C.N_MIN} to ${C.N_MAX}, got ${JSON.stringify(n)}`);
  }
  const count = n as number;
  if (!Number.isInteger(l) || (l as number) < 0 || (l as number) > count) {
    bad(`"l" must be a whole number from 0 to ${count}, got ${JSON.stringify(l)}`);
  }
  /* drawL is what is drawn: setN clamps l but leaves drawL, so it can outlive the dot. */
  if (!Number.isInteger(drawL) || (drawL as number) < 0 || (drawL as number) > C.N_MAX) {
    bad(`"drawL" must be a whole number from 0 to ${C.N_MAX}, got ${JSON.stringify(drawL)}`);
  }
  if (!Array.isArray(points) || points.length !== count) {
    bad(`"points" must be an array of ${count} dots, got ${JSON.stringify(points)}`);
  }
  const list = (points as unknown[]).map((p, i) => {
    if (!isPlain(p) || !Number.isInteger(p.x) || !Number.isInteger(p.y)) {
      bad(`"points"[${i}] must be a dot { "x": whole, "y": whole }, got ${JSON.stringify(p)}`);
    }
    /* Cast: a never-returning call does not narrow an unknown in this position. */
    const q = p as Json;
    const x = q.x as number;
    const y = q.y as number;
    if (x < 0 || x > C.WIDTH || y < 0 || y > C.HEIGHT) {
      bad(`"points"[${i}] (${x}, ${y}) is off the ${C.WIDTH} by ${C.HEIGHT} board`);
    }
    return { x, y };
  });
  return { n: count, l: l as number, drawL: drawL as number, points: list };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Lagrange state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Lagrange position must be an object with n, l, drawL and points");
  const C = core();
  const s = savedState(C, state);
  const distinct = new Set(s.points.map((p) => p.x)).size === s.points.length;
  const segments = C.curveSegments(s.points);
  const steps = Math.ceil(C.WIDTH / C.LSTEP);

  let interpolation: Json | null = null;
  let parabolaGap: Json | null = null;
  if (distinct) {
    const diff = C.dividedDifferences(s.points);
    const at = (x: number): number => C.valueAt(s.points, diff, x);
    const errors = s.points.map((p) => Math.abs(at(p.x) - p.y));
    let gap = 0;
    let gapAt = 0;
    let finite = true;
    for (let x = 0; x <= C.WIDTH; x++) {
      const v = at(x);
      if (!Number.isFinite(v)) {
        finite = false;
        break;
      }
      const t = (x - C.WIDTH / 2) / ((C.WIDTH - 2 * C.XMARGIN) / 2);
      const d = Math.abs(v - C.parabolaValue(t));
      if (d > gap) {
        gap = d;
        gapAt = x;
      }
    }
    interpolation = {
      passesThroughDots: Math.max(...errors) < 1e-6,
      maxErrorAtDots: sig6(Math.max(...errors)),
      valueAtLeftEdge: r6(at(0)),
      valueAtCentre: r6(at(C.WIDTH / 2)),
      valueAtRightEdge: r6(at(C.WIDTH)),
      leadingCoefficient: sig6(diff[diff.length - 1]),
    };
    parabolaGap = finite ? { maxGap: r6(gap), atX: gapAt } : null;
  }

  return {
    dots: s.n,
    shownPolynomial: s.drawL,
    polynomialField: s.l,
    shownPolynomialExists: s.drawL <= s.n,
    degreeAtMost: s.n - 1,
    points: s.points,
    xPositionsDistinct: distinct,
    interpolation,
    curveVsStartingParabola: parabolaGap,
    curveSegments: {
      drawn: segments.length,
      skippedByHeightGuard: steps - segments.length,
      nonFiniteEnds: segments.filter((g) => ![g.x1, g.y1, g.x2, g.y2].every(Number.isFinite)).length,
    },
    result: null,
    finished: null,
    note:
      "A demo with nothing to win or lose: result and finished are null, and the page's record counts it as explored after 30 seconds and 3 interactions. shownPolynomial is the number actually drawn (drawL), while polynomialField is the number in the input (l); the applet's quirk is kept, so after shrinking the dot count drawL can name a dot that is gone (shownPolynomialExists false) and every dot sits at 0. interpolation checks the core's curve against the dots; curveVsStartingParabola measures, in board units, how far it strays from the starting y = 1/3 - t^2 picture (Runge's phenomenon), and is null when two dots share an x (the polynomial is undefined) or the curve is not finite.",
  };
}
