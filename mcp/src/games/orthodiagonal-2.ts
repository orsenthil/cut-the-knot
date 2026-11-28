/*
 * run_game_logic actions and saved-position reader for Orthodiagonal 2.
 *
 * The page keeps three handles P, Mc, Q. From them the core builds the squares
 * on the diagonals P-Mc and Q-Mc, and the four other corners form a
 * quadrilateral whose diagonals AC2 and BC1 are always perpendicular: each
 * corner is just a quarter turn about one diagonal's midpoint. The squares on
 * its four sides then satisfy red = blue = twice the two original squares.
 * When Mc is dragged onto the line P-Q the diagonals cross exactly at Mc, the
 * two red squares become equal, and each equals both original squares
 * together -- a Pythagorean split.
 *
 * Everything below calls the real core in orthodiagonal-2/ (copied into
 * src/generated/cores/ at build time). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["orthodiagonal-2"].Orthodiagonal2Core;

type Point = { x: number; y: number };
type BoardState = { P: Point; M: Point; Q: Point; showNames: boolean };

/** A {x, y} point, with both coordinates checked as finite numbers. */
function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || typeof p !== "object") {
    throw new Error(`argument "${label}" must be a point with numeric x and y`);
  }
  return { x: num(p, "x"), y: num(p, "y") };
}

/**
 * Restore the three handles. Points may be given directly; alternatively `t`
 * in [0, 1] places Mc at P + t*(Q-P), i.e. on the segment from P to Q (the
 * position where the diagonals cross at Mc).
 */
function readState(args: Json, useT = true): BoardState {
  const C = core();
  const start = C.start() as BoardState;
  const P = args.P !== undefined && args.P !== null ? readPoint(args.P, "P") : start.P;
  const Q = args.Q !== undefined && args.Q !== null ? readPoint(args.Q, "Q") : start.Q;
  let M: Point;
  if (useT && args.t !== undefined && args.t !== null) {
    const t = num(args, "t");
    if (t < 0 || t > 1) {
      throw new Error('argument "t" must be between 0 and 1 (a point on the segment P-Q)');
    }
    M = { x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y) };
  } else {
    M = args.M !== undefined && args.M !== null ? readPoint(args.M, "M") : start.M;
  }
  return { P, M, Q, showNames: args.showNames === true };
}

const finiteCrossing = (crossing: Point): boolean =>
  Number.isFinite(crossing.x) && Number.isFinite(crossing.y);

const r2 = (n: number): number => Math.round(n * 100) / 100;

export function actions(): GameActions {
  return {
    quarter_turn: {
      describe:
        "Build the squares on the diagonals P-Mc and Q-Mc and show why the quadrilateral AC2BC1 has perpendicular diagonals: every corner is a quarter turn about a diagonal's midpoint, so the dot product of AC2 with BC1 is zero. Reports the four corners, where the diagonals cross, whether Mc is there, and the squared lengths of both diagonals.",
      args: '{ "P": {"x":171,"y":270}, "M": {"x":250,"y":270}, "Q": {"x":375,"y":220} }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const g = C.config(s);
        const a = C.areas(s);
        return {
          handles: { P: s.P, Mc: s.M, Q: s.Q },
          corners: { A: g.A, B: g.B, C1: g.C1, C2: g.C2 },
          crossing: finiteCrossing(g.crossing) ? g.crossing : null,
          diagonalsPerpendicular: Math.abs(a.diagonalDot) < 1e-6,
          dotProduct: a.diagonalDot,
          squaredLengths: { AC2: a.diagonalLengths[0], BC1: a.diagonalLengths[1] },
          equalLengths: Math.abs(a.diagonalLengths[0] - a.diagonalLengths[1]) < 1e-6,
          halfSquaredPQ: C.sqDist(s.P, s.Q) / 2,
          mcAtCrossing: g.gotIt,
          note: "The applet only rotates P, Mc and Q through quarter turns about the midpoints of PMc and QMc to get A, B, C1, C2. That makes AC2 perpendicular to BC1 in every position, and both diagonals have the same squared length, half of |PQ|^2.",
        };
      },
    },
    area_identity: {
      describe:
        "Check the square-area identity: the two red squares (on BC2 and C1A) always total the same as the two blue squares (on AB and C2C1), and both equal twice the two original squares on PMc and QMc. Pass t between 0 and 1 to put Mc on the segment P-Q and see the Pythagorean special case: the diagonals then cross at Mc, the two red squares are equal, and each has the area of both original squares together.",
      args: '{ "P": {"x":171,"y":270}, "Q": {"x":375,"y":220}, "t": 0.5 }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const g = C.config(s);
        const a = C.areas(s);
        const redOnBC2 = C.sqDist(g.B, g.C2);
        const redOnC1A = C.sqDist(g.C1, g.A);
        return {
          handles: { P: s.P, Mc: s.M, Q: s.Q },
          blue: a.blue,
          red: a.red,
          original: a.original,
          redEqualsBlue: Math.abs(a.red - a.blue) < 1e-6,
          redIsTwiceOriginal: Math.abs(a.red - 2 * a.original) < 1e-6,
          redSquares: { onBC2: redOnBC2, onC1A: redOnC1A },
          pythagoreanCase: {
            mcAtCrossing: g.gotIt,
            redSquaresEqual: Math.abs(redOnBC2 - redOnC1A) < 1e-6,
            eachRedEqualsOriginal: Math.abs(redOnBC2 - a.original) < 1e-6,
          },
          note: g.gotIt
            ? "Mc is exactly where AC2 and BC1 cross. The two red squares are equal, and each has the area of both original squares together -- the Pythagorean relation at the crossing."
            : !finiteCrossing(g.crossing)
              ? "The diagonals are parallel here, but the red and blue totals still match."
              : `Mc is ${r2(C.dist(g.crossing, s.M))} units from the crossing. The red and blue totals still match, but the two red squares differ until Mc lies on P-Q.`,
        };
      },
    },
  };
}

/** What the core says about the position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Orthodiagonal 2 state version ${stateVersion}`);
  const C = core();
  const s = readState(state, false);
  const g = C.config(s);
  const a = C.areas(s);
  const redOnBC2 = C.sqDist(g.B, g.C2);
  const redOnC1A = C.sqDist(g.C1, g.A);
  const finite = finiteCrossing(g.crossing);
  const gap = finite ? C.dist(g.crossing, s.M) : null;
  return {
    P: s.P,
    Mc: s.M,
    Q: s.Q,
    showNames: s.showNames,
    corners: { A: g.A, B: g.B, C1: g.C1, C2: g.C2 },
    crossing: finite ? g.crossing : null,
    distanceMcToCrossing: gap === null ? null : r2(gap),
    mcAtCrossing: g.gotIt,
    diagonalsPerpendicular: Math.abs(a.diagonalDot) < 1e-6,
    squares: {
      red: a.red,
      blue: a.blue,
      original: a.original,
      redEqualsBlue: Math.abs(a.red - a.blue) < 1e-6,
      redIsTwiceOriginal: Math.abs(a.red - 2 * a.original) < 1e-6,
      redOnBC2,
      redOnC1A,
      redSquaresEqual: Math.abs(redOnBC2 - redOnC1A) < 1e-6,
    },
    note: g.gotIt
      ? "Mc sits at the crossing of the perpendicular diagonals; both red squares are equal and each is the two original squares combined."
      : gap !== null
        ? `The diagonals cross ${r2(gap)} units from Mc; drag Mc onto the line from P to Q to bring the crossing onto it.`
        : "The diagonals are parallel here, but the red and blue square totals still agree.",
  };
}
