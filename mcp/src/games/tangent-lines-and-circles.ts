/*
 * run_game_logic actions and saved-position reader for Tangent Lines and
 * Circles. Real core:
 * tangent-lines-and-circles/tangent-lines-and-circles-core.js -> src/generated/
 * cores.js at build time. The four circles, their touch points, the E
 * parallelogram, the circle through the centres and every claim on the page
 * come from TangentLinesAndCirclesCore. This file only validates, reports and
 * measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = Pt & { r: number };
type S = { A: Pt[]; showNames: boolean; showStatement: boolean; showExtra: boolean };
type Fig = {
  A: Pt[]; M: Pt; L: Pt[][]; circles: (Circle | null)[];
  T: (Pt | null)[][]; E: (Pt | null)[]; O: Pt | null;
  oneCircle: Circle | null; S02: Pt | null; S13: Pt | null; convex: boolean;
};
type Measures = {
  semiperimeter: number; convex: boolean; tangentResidual: number; outside: boolean;
  collinear: number | null; parallelogram: number | null; concyclic: number | null;
  chords: (number | null)[]; chordError: number | null; alpha: number; beta: number;
  ratioError: number | null; d0Error: number | null; d1Error: number | null;
  middleError: number | null; sumError: number | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  start(options?: Partial<S>): S;
  compute(s: S, cache?: (Circle | null)[] | null): Fig;
  measure(f: Fig): Measures;
  describe(f: Fig, s: S): string;
  legalMoves(): string[];
  move(s: S, name: string, q: Pt): S | null;
  clampPoint(s: S, name: string, q: Pt): Pt;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentLinesAndCirclesCore: Core }>)["tangent-lines-and-circles"]
    .TangentLinesAndCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): { x: number; y: number } | null =>
  (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { centre: { x: number; y: number } | null; radius: number } | null =>
  (c === null ? null : { centre: pt(c), radius: r6(c.r) });
const small = (v: number | null): boolean =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e-6;

/** A finite point; the page clamps dragged handles to the board, so arguments need only be finite. */
function freePoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must be {x,y} with finite numbers`);
  }
  return { x, y };
}

/** A point the page can put a corner at: inside the core's board margin. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  const p = freePoint(v, label);
  const hiX = C.WIDTH - C.MARGIN, hiY = C.HEIGHT - C.MARGIN;
  if (p.x < C.MARGIN || p.x > hiX || p.y < C.MARGIN || p.y > hiY) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${hiX} and y from ${C.MARGIN} to ${hiY}`);
  }
  return p;
}

/** A full set of four corners A0..A3. */
function corners(C: Core, v: unknown, label: string): Pt[] {
  if (!Array.isArray(v) || v.length !== 4) throw new Error(`${label} must be a list of four {x,y} points`);
  return v.map((p, i) => onBoard(C, p, `${label}[${i}]`));
}

/** A picture from action arguments: the opening one, with any corner or checkbox replaced. */
function picture(C: Core, a: Json): S {
  const s = C.start();
  if (a.A !== undefined && a.A !== null) s.A = corners(C, a.A, 'argument "A"');
  for (const k of ["showNames", "showStatement", "showExtra"] as const) {
    if (a[k] === undefined || a[k] === null) continue;
    if (typeof a[k] !== "boolean") throw new Error(`argument "${k}" must be true or false`);
    s[k] = a[k] as boolean;
  }
  return s;
}

const POINTS = "A is the list of four corners A0..A3, each {x,y} on the 560 x 450 board (x 10..550, y 10..440); showNames, showStatement and showExtra are true/false. Anything omitted is as the page opens.";

/** The whole recomputed figure and the status line the page would show. */
function report(C: Core, s: S) {
  const f = C.compute(s), m = C.measure(f);
  return {
    corners: s.A.map(pt),
    midpointM: pt(f.M),
    circles: f.circles.map(circle),
    tangencyPoints: f.T.map((row) => row.map(pt)),
    eCorners: f.E.map(pt),
    diagonalIntersections: { S02: pt(f.S02), S13: pt(f.S13) },
    circleThroughCentres: circle(f.oneCircle),
    convex: f.convex,
    semiperimeter: r6(m.semiperimeter),
    says: C.describe(f, s),
  };
}

/** Every claim the page makes, with the core's measured residual behind each one. */
function claims(C: Core, s: S) {
  const f = C.compute(s), m = C.measure(f);
  const holds = {
    convex: f.convex === true,
    circlesTouchTheThreeSides: small(m.tangentResidual),
    circlesOutsideTheQuadrilateral: m.outside === true,
    E1E3PassesThroughM: small(m.collinear),
    E0E1E2E3IsAParallelogram: small(m.parallelogram),
    fourCentresAreConcyclic: small(m.concyclic),
    fourChordsEqualTheSemiperimeter: small(m.chordError),
    spacingRatio: small(m.ratioError),
    firstDistance: small(m.d0Error),
    secondDistance: small(m.d1Error),
    midpointDistance: small(m.middleError),
    sumIdentity: small(m.sumError),
  };
  return {
    convex: f.convex,
    semiperimeter: r6(m.semiperimeter),
    chords: m.chords.map((v) => (v === null ? null : r6(v))),
    alphaDegrees: r6(m.alpha * 180 / Math.PI),
    betaDegrees: r6(m.beta * 180 / Math.PI),
    residuals: {
      tangent: Number.isFinite(m.tangentResidual) ? r6(m.tangentResidual) : null,
      E1E3ToM: m.collinear === null ? null : r6(m.collinear),
      parallelogram: m.parallelogram === null ? null : r6(m.parallelogram),
      concyclic: m.concyclic === null ? null : r6(m.concyclic),
      chord: m.chordError === null ? null : r6(m.chordError),
      ratio: m.ratioError === null ? null : r6(m.ratioError),
      firstDistance: m.d0Error === null ? null : r6(m.d0Error),
      secondDistance: m.d1Error === null ? null : r6(m.d1Error),
      midpointDistance: m.middleError === null ? null : r6(m.middleError),
      sum: m.sumError === null ? null : r6(m.sumError),
    },
    holds,
    allHold: Object.values(holds).every(Boolean),
    says: C.describe(f, s),
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the four sides, the four tangent circles, their touch points and long tangent chords, the E parallelogram, the midpoint M, the line E1E3 and (with showExtra) the circle through the four centres. Reports every point, the semiperimeter and the page's status line. " + POINTS,
      args: '{"showExtra":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    check_claims: {
      describe: "Measure every claim on the page: E1E3 through M, E0E1E2E3 a parallelogram, the four centres concyclic, all four long tangent chords equal to the semiperimeter, and the alpha/beta spacing identities. Reports each residual and whether it holds. " + POINTS,
      args: '{}',
      run: (args) => claims(core(), picture(core(), args)),
    },
    move_corner: {
      describe: "Drag one corner A0..A3 toward a point, using the page's own clamp to keep it on the board, and report the figure before and after. " + POINTS + ' "handle" is one of A0, A1, A2, A3 and "to" is {x,y}.',
      args: '{"handle":"A0","to":{"x":700,"y":-20}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (typeof h !== "string" || !C.legalMoves().includes(h)) {
          throw new Error('argument "handle" must be one of A0, A1, A2, A3');
        }
        const to = freePoint(args.to, 'argument "to"');
        const moved = C.move(s, h, to);
        if (!moved) throw new Error("the core refused that corner");
        const placed = moved.A[Number(h[1])];
        return {
          handle: h, requested: pt(to), placedAt: pt(placed),
          clamped: placed.x !== to.x || placed.y !== to.y,
          before: report(C, s), after: report(C, moved),
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent Lines and Circles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent Lines and Circles position must be an object");
  const allowed = ["A", "showNames", "showStatement", "showExtra"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent Lines and Circles position has an unknown field "${k}"`);
  }
  const C = core();
  const A = corners(C, state.A, "saved A");
  for (const p of A) {
    if (Object.keys(p).some((k) => k !== "x" && k !== "y")) {
      throw new Error("saved corners must be objects with only x and y");
    }
  }
  const flags = {} as Pick<S, "showNames" | "showStatement" | "showExtra">;
  for (const k of ["showNames", "showStatement", "showExtra"] as const) {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    flags[k] = state[k] as boolean;
  }
  const s: S = { A, ...flags };
  const opening = C.start();
  const openingPicture = A.every((p, i) => p.x === opening.A[i].x && p.y === opening.A[i].y) &&
    !s.showNames && !s.showStatement && !s.showExtra;
  return {
    stateVersion, kind: "demo", openingPicture,
    showNames: s.showNames, showStatement: s.showStatement, showExtra: s.showExtra,
    ...report(C, s),
    checks: claims(C, s),
    note: "A figure to explore, with no win or loss. " + C.describe(C.compute(s), s) +
      " Circles are recomputed from the corners alone, so if two lines are parallel a circle is missing here.",
  };
}
