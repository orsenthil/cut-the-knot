/*
 * run_game_logic actions and saved-position reader for Two Circles in a
 * Parallelogram, Bogomolny's applet TwoCirclesInParallelogram.
 *
 * The real core is two-circles-in-parallelogram/two-circles-in-parallelogram-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 400 x 300 board,
 * with y down.
 *
 * ABCD is a parallelogram. O sits on the bisector at A with radius the
 * distance from O to AB (equivalently to AD), and Q does the same at C; each
 * circle meets the diagonal AC twice and the core keeps the crossing farther
 * from its own corner, S for O's circle and T for Q's. When the core counts
 * S and T coincident (dist(S, T) < 1) the circles are externally tangent at
 * that common point, which lies on the line of centres: the homothety at the
 * meeting point P sends A to C and O to Q, so d(OQ) = rO + rQ and
 * rQ/rO = PC/PA. This is an illustration with no win or loss: the tracker
 * counts a play done once the picture is explored or the dots coincide.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  coefO: number; coefQ: number;
  showNames: boolean; hintWanted: boolean;
  moves: number; explored: boolean;
};
type Computed = {
  ok: boolean;
  A: Pt; B: Pt; C: Pt; D: Pt;
  O: Pt | null; Q: Pt | null; meetO: Pt | null; meetQ: Pt | null;
  rO: number; rQ: number; footO: Pt | null; footQ: Pt | null;
  intsO: Pt[]; intsQ: Pt[]; S: Pt | null; T: Pt | null;
  Snear: Pt | null; Tnear: Pt | null;
  distST: number; coincident: boolean; hintEnabled: boolean; showHint: boolean;
  dOQ: number; sumR: number; diffR: number; paramS: number; paramT: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; CENTER: Pt; PAD: number; TOL: number;
  COEF_MIN: number; COEF_MAX: number; COEF_O0: number; COEF_Q0: number;
  HANDLES: string[];
  dist(p: Pt, q: Pt): number;
  start(options?: {
    A?: Pt; B?: Pt; C?: Pt; D?: Pt;
    coefO?: number; coefQ?: number; showNames?: boolean; hintWanted?: boolean;
  }): State;
  compute(s: State): Computed;
  place(s: State, name: string, raw: Pt): State | null;
  move(s: State, m: { type: string; name?: string; point?: Pt }): State | null;
  result(s: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoCirclesInParallelogramCore: Core }>)[
    "two-circles-in-parallelogram"
  ].TwoCirclesInParallelogramCore;

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const num6 = (v: number): number | null => (Number.isFinite(v) ? round(v) : null);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const pts = (ps: Pt[]): (Pt | null)[] => ps.map((p) => pt(p));

function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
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
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

function readStateNumber(
  raw: unknown, label: string, C: Core,
): number {
  if (typeof raw === "boolean" || raw === null || raw === undefined || typeof raw === "object") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n < C.COEF_MIN || n > C.COEF_MAX) {
    throw new Error(`${label} must be between ${C.COEF_MIN} and ${C.COEF_MAX}, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function readCoef(args: Json, key: "coefO" | "coefQ", fallback: number, C: Core): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  return readStateNumber(raw, `argument "${key}"`, C);
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(raw)}`);
  return raw;
}

/** Corners must be a proper parallelogram ABCD, as every picture the page can save is. */
function assertParallelogram(C: Core, A: Pt, B: Pt, Cc: Pt, D: Pt, what: string): void {
  const ab = { x: B.x - A.x, y: B.y - A.y };
  const dc = { x: Cc.x - D.x, y: Cc.y - D.y };
  const ad = { x: D.x - A.x, y: D.y - A.y };
  const cb = { x: Cc.x - B.x, y: Cc.y - B.y };
  if (
    Math.abs(ab.x - dc.x) > 1e-4 || Math.abs(ab.y - dc.y) > 1e-4 ||
    Math.abs(ad.x - cb.x) > 1e-4 || Math.abs(ad.y - cb.y) > 1e-4
  ) {
    throw new Error(`${what} A, B, C, D must form a parallelogram in that order (AB parallel and equal to DC, AD parallel and equal to CB)`);
  }
  const cross = ab.x * ad.y - ab.y * ad.x;
  const scale = Math.max(1, C.dist(A, B) * C.dist(A, D));
  if (Math.abs(cross) <= 1e-9 * scale || C.dist(A, B) < 1e-9 || C.dist(A, D) < 1e-9) {
    throw new Error(`${what} parallelogram is collapsed: AB and AD must be non-zero and not collinear`);
  }
}

function assertOnBoard(C: Core, p: Pt, label: string): void {
  if (p.x < C.PAD || p.x > C.WIDTH - C.PAD || p.y < C.PAD || p.y > C.HEIGHT - C.PAD) {
    throw new Error(`${label} must lie on the ${C.WIDTH} x ${C.HEIGHT} board inside its ${C.PAD}-unit margin, got (${p.x}, ${p.y})`);
  }
}

/**
 * Start at the applet's opening picture and apply any supplied corners and
 * coefficients through the core's own start() (which clamps the coefficient
 * range and the points to the board).
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with optional A, B, C, D points, coefO, coefQ, showNames and hintWanted");
  }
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
  return C.start({
    A, B, C: Cc, D,
    coefO: readCoef(args, "coefO", seed.coefO, C),
    coefQ: readCoef(args, "coefQ", seed.coefQ, C),
    showNames: readBool(args, "showNames", seed.showNames),
    hintWanted: readBool(args, "hintWanted", seed.hintWanted),
  });
}

function relationOf(g: Computed): string {
  if (!g.ok || !Number.isFinite(g.dOQ)) return "unavailable";
  const tol = 1e-3;
  if (Math.abs(g.dOQ - g.sumR) <= tol) return "externally tangent";
  if (g.diffR > tol && Math.abs(g.dOQ - g.diffR) <= tol) return "internally tangent";
  if (g.dOQ > g.sumR) return "separate";
  if (g.dOQ < g.diffR) return "one inside the other";
  return "overlapping";
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const bothParams = Number.isFinite(g.paramS) && Number.isFinite(g.paramT);
  return {
    g,
    ok: g.ok,
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    coefficients: { coefO: round(s.coefO, 9), coefQ: round(s.coefQ, 9) },
    centres: { O: pt(g.O), Q: pt(g.Q), meetO: pt(g.meetO), meetQ: pt(g.meetQ) },
    circles: {
      atA: { centre: pt(g.O), radius: num6(g.rO), footOnAB: pt(g.footO) },
      atC: { centre: pt(g.Q), radius: num6(g.rQ), footOnCD: pt(g.footQ) },
    },
    diagonalIntersections: {
      firstCircle: pts(g.intsO),
      secondCircle: pts(g.intsQ),
    },
    yellowDots: { S: pt(g.S), T: pt(g.T), nearA: pt(g.Snear), nearC: pt(g.Tnear) },
    dots: {
      distance: num6(g.distST),
      paramS: num6(g.paramS),
      paramT: num6(g.paramT),
      crossedPastEachOther: bothParams ? g.paramS > g.paramT : null,
      coincident: g.coincident,
      hintEnabled: g.hintEnabled,
      showHint: g.showHint,
    },
    centreLine: {
      distanceOQ: num6(g.dOQ),
      sumOfRadii: num6(g.sumR),
      differenceOfRadii: num6(g.diffR),
      residualDistanceMinusSum: sig(g.dOQ - g.sumR),
      relation: relationOf(g),
    },
    display: {
      showNames: s.showNames, hintWanted: s.hintWanted,
      moves: s.moves, explored: s.explored,
    },
    result: C.result(s),
  };
}

const plainState = (s: State) => ({
  A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
  coefO: round(s.coefO, 9), coefQ: round(s.coefQ, 9),
  showNames: s.showNames, hintWanted: s.hintWanted,
  moves: s.moves, explored: s.explored,
});

function live(C: Core, args: Json): { s: State; r: Reading } {
  const s = buildState(C, args);
  const r = reading(C, s);
  if (!r.ok || !r.g.O || !r.g.Q || !r.g.S || !r.g.T) {
    throw new Error(
      "A, B, C, D must form a proper parallelogram on the 400 x 300 board and the centres must not sit " +
      "at their corners, so that both circles can be drawn and meet the diagonal AC; move a corner or coefficient apart.",
    );
  }
  return { s, r };
}

function handlePoint(C: Core, s: State, name: string): Pt | null {
  if (name === "O" || name === "Q") return pt(C.compute(s)[name]);
  return pt(s[name as "A" | "B" | "C" | "D"]);
}

function noteFor(r: Reading): string {
  const g = r.g;
  if (!r.ok || !r.centres.O || !r.centres.Q || !r.yellowDots.S || !r.yellowDots.T) {
    return "The construction is unavailable here: a centre has reached its corner or the parallelogram is degenerate, so a yellow dot is missing. Drag O or Q away from its corner.";
  }
  const base =
    `O = (${r.centres.O.x}, ${r.centres.O.y}) with radius ${r.circles.atA.radius} and ` +
    `Q = (${r.centres.Q.x}, ${r.centres.Q.y}) with radius ${r.circles.atC.radius}. ` +
    `The yellow dots S = (${r.yellowDots.S.x}, ${r.yellowDots.S.y}) and T = (${r.yellowDots.T.x}, ${r.yellowDots.T.y}) ` +
    `are ${r.dots.distance} apart, at fractions ${r.dots.paramS} and ${r.dots.paramT} of the way from A to C. ` +
    `The circles are ${r.centreLine.relation}: d(OQ) = ${r.centreLine.distanceOQ}, ` +
    `rO + rQ = ${r.centreLine.sumOfRadii}, residual ${r.centreLine.residualDistanceMinusSum}. `;
  if (g.coincident) {
    return base +
      "The dots coincide (within 1 board unit), so they share a point on the line of centres where the circles touch externally; the hint bisectors are now enabled. " +
      "This is an illustration, so there is no win or loss; coincidence or exploration counts as done.";
  }
  return base +
    "Slide O or Q along its corner bisector to move its dot; when the dots meet, the circles touch externally at the common dot. " +
    "This is an illustration, so there is no win or loss; exploration counts as done.";
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "For a parallelogram ABCD (corners as [x, y] or { x, y} in the page's 400 x 300 board; omitted corners and coefficients take the opening picture, coefO 0.3 and coefQ 0.2, where 0 is the bisector's meet with the opposite side), run the real core and report centres O and Q, radii, feet, both diagonal intersections of each circle, the yellow dots S and T with their fractions along AC and distance apart, coincidence and hint state, and the centre-line distance against rO + rQ with the circles' relation. A non-parallelogram or a centre at its corner is refused.",
      args: '{"A":[125,225],"B":[313,225],"C":[275,75],"D":[87,75],"coefO":0.3,"coefQ":0.2}',
      run: (args) => {
        const C = core();
        const { s, r } = live(C, args);
        return { ...r, state: plainState(s), note: noteFor(r) };
      },
    },

    drag_point: {
      describe:
        "Drag one handle (\"name\": A, B, C, D, O or Q) to a raw board point [x, y] exactly as the page does, starting from the picture given by the same optional corners and coefficients as in measure: corners reflect the opposite corner through the board centre, centres snap onto their corner bisectors, and the move counts as explored. Reports the handle before and after (with the coefficient for a centre), and a full core reading of both pictures.",
      args: '{"name":"O","point":[162,178]}',
      run: (args) => {
        const C = core();
        const { s, r: before } = live(C, args);
        if (typeof args.name !== "string" || !C.HANDLES.includes(args.name)) {
          throw new Error(`argument "name" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(args.name)}`);
        }
        const raw = readPoint(args.point, 'argument "point"');
        const from = handlePoint(C, s, args.name);
        const next = C.move(s, { type: "point", name: args.name, point: raw });
        if (!next) {
          throw new Error(`the core refused to drag ${args.name} to (${raw.x}, ${raw.y}): the bisector or parallelogram is degenerate there`);
        }
        const after = reading(C, next);
        const to = handlePoint(C, next, args.name);
        return {
          drag: { name: args.name, from, requested: pt(raw), to },
          before,
          after,
          state: plainState(next),
          note:
            `Dragging ${args.name} from (${from?.x}, ${from?.y}) towards (${raw.x}, ${raw.y}) lands it at (${to?.x}, ${to?.y})` +
            (args.name === "O" || args.name === "Q"
              ? `, coefficient ${args.name === "O" ? after.coefficients.coefO : after.coefficients.coefQ} on its bisector. `
              : ". ") +
            noteFor(after),
        };
      },
    },

    meet_the_dots: {
      describe:
        "Holding coefO fixed (default 0.3, range -0.35 to 0.98) and the parallelogram from the optional corners as in measure, bisect coefQ through the real core until the yellow dots S and T coincide, then report the solved coefQ, the common point and its fraction along AC, d(OQ) against rO + rQ, and the radius ratio rQ/rO against PC/PA at the meeting point P. It errors clearly when the dots never cross as coefQ varies over its allowed range.",
      args: '{"coefO":0.3}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with optional coefO and A, B, C, D corners');
        }
        const base = buildState(C, { ...args, coefQ: undefined });
        const gap = (coefQ: number): number => {
          const g = C.compute({ ...base, coefQ });
          return g.paramT - g.paramS;
        };
        let lo = C.COEF_MIN;
        let hi = C.COEF_MAX;
        let gLo = gap(lo);
        const gHi = gap(hi);
        let solved: number | null = null;
        if (!Number.isFinite(gLo) || !Number.isFinite(gHi)) {
          throw new Error("the dots are unavailable at an end of the coefQ range: fix coefO away from its corner or reshape the parallelogram");
        } else if (gLo === 0) {
          solved = lo;
        } else if (gHi === 0) {
          solved = hi;
        } else if (Math.sign(gLo) === Math.sign(gHi)) {
          throw new Error(
            `with coefO = ${round(base.coefO, 9)} the dots do not cross as coefQ varies from ${lo} to ${hi} ` +
            `(paramT - paramS is ${sig(gLo)} at the low end and ${sig(gHi)} at the high end); try another coefO`,
          );
        } else {
          for (let i = 0; i < 80 && solved === null; i++) {
            const mid = (lo + hi) / 2;
            const gMid = gap(mid);
            if (!Number.isFinite(gMid)) {
              throw new Error("the dots became unavailable during the search for coefQ");
            }
            if (gMid === 0) {
              solved = mid;
            } else if (Math.sign(gMid) === Math.sign(gLo)) {
              lo = mid;
              gLo = gMid;
            } else {
              hi = mid;
            }
          }
          if (solved === null) solved = (lo + hi) / 2;
        }
        const s = { ...base, coefQ: solved };
        const r = reading(C, s);
        const g = r.g;
        if (!r.ok || !g.S || !g.T || !g.coincident) {
          throw new Error(
            `bisection on coefQ reached ${round(solved, 9)} but the core does not count the dots coincident there ` +
            `(distance ${g.distST}); try another coefO`,
          );
        }
        const pa = C.dist(g.S, s.A);
        const pc = C.dist(g.S, s.C);
        const ratioQO = g.rO > 0 ? g.rQ / g.rO : NaN;
        const ratioPCPA = pa > 0 ? pc / pa : NaN;
        const residual = g.dOQ - g.sumR;
        return {
          fixedCoefO: round(base.coefO, 9),
          solvedCoefQ: round(solved, 9),
          iterations: 80,
          meetingPoint: {
            point: pt(g.S),
            otherDot: pt(g.T),
            fractionFromA: num6(g.paramS),
            distancePA: num6(pa),
            distancePC: num6(pc),
          },
          tangency: {
            distanceOQ: num6(g.dOQ),
            sumOfRadii: num6(g.sumR),
            residual: sig(residual),
            externallyTangent: Math.abs(residual) <= 1e-6,
            radiusRatioRQoverRO: num6(ratioQO),
            pcOverPA: num6(ratioPCPA),
            radiusRatioResidual: sig(ratioQO - ratioPCPA),
          },
          parallelogram: r.corners,
          coefficients: r.coefficients,
          centres: r.centres,
          circles: r.circles,
          yellowDots: r.yellowDots,
          dots: r.dots,
          centreLine: r.centreLine,
          state: plainState(s),
          note:
            `Holding coefO = ${round(base.coefO, 9)}, coefQ = ${round(solved, 9)} makes the dots coincide at ` +
            `P = (${r.yellowDots.S!.x}, ${r.yellowDots.S!.y}), fraction ${r.dots.paramS} from A to C. ` +
            `There d(OQ) - (rO + rQ) = ${sig(residual)}, so the circles are externally tangent at P on the line of centres, ` +
            `and rQ/rO = ${num6(ratioQO)} matches PC/PA = ${num6(ratioPCPA)}: the homothety at P sends A to C and O to Q.`,
        };
      },
    },
  };
}

/** Echo the saved picture, then re-measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Circles In Parallelogram state version ${stateVersion}; expected 1`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Two Circles In Parallelogram state must be an object with A, B, C, D, coefO, coefQ, showNames, hintWanted, moves and explored");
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
  const coefO = readStateNumber(state.coefO, "saved coefO", C);
  const coefQ = readStateNumber(state.coefQ, "saved coefQ", C);
  for (const key of ["showNames", "hintWanted", "explored"] as const) {
    if (typeof state[key] !== "boolean") {
      throw new Error(`saved ${key} must be true or false, got ${JSON.stringify(state[key])}`);
    }
  }
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved moves must be a non-negative integer, got ${JSON.stringify(moves)}`);
  }
  const s: State = {
    A, B, C: Cc, D, coefO, coefQ,
    showNames: state.showNames as boolean,
    hintWanted: state.hintWanted as boolean,
    moves,
    explored: state.explored as boolean,
  };
  const r = reading(C, s);
  return {
    ...state,
    stateVersion,
    valid: r.ok,
    corners: r.corners,
    coefficients: r.coefficients,
    centres: r.centres,
    circles: r.circles,
    diagonalIntersections: r.diagonalIntersections,
    yellowDots: r.yellowDots,
    dots: r.dots,
    centreLine: r.centreLine,
    display: r.display,
    result: r.result,
    note: r.ok
      ? "Track.state saved the parallelogram corners and the two bisector coefficients in board units; " +
        "the core rebuilds O, Q, the radii and the yellow dots S and T from them. " + noteFor(r)
      : "Track.state saved the parallelogram corners and the two bisector coefficients in board units, but here a centre " +
        "has reached its corner (or the parallelogram is collapsed), so the core cannot draw a yellow dot. " + noteFor(r),
  };
}
