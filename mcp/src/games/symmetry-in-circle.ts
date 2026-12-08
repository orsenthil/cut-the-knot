/*
 * run_game_logic actions and saved-position reader for Symmetry in a Circle.
 * Real core: symmetry-in-circle/symmetry-in-circle-core.js -> src/generated/cores/
 * at build time; the circle t, the glider C, the partner A' and the circle g
 * through A and C all come from SymmetryInCircleCore. This file validates,
 * reports and measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { O: Pt; R: Pt; C: Pt; A: Pt; showNames: boolean };
type Facts = {
  O: Pt; R: Pt; C: Pt; A: Pt; r: number; dOA: number;
  Aprime: Pt | null; G: Pt | null; gRadius: number | null;
  isOn: boolean; gLine: boolean; gCircle: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; EPS: number; TOL_IS_ON: number;
  start(options?: { random?: () => number; showNames?: boolean }): State;
  compute(s: State): Facts;
  move(s: State, name: string, q: Pt): State;
  legalMoves(): string[];
  option(s: State, name: string, value: unknown): State;
  result(): null;
  describe(f: Facts): string;
  radius(s: State): number;
  projectToCircle(s: State, q: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  clampPoint(q: Pt): Pt;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SymmetryInCircleCore: Core }>)["symmetry-in-circle"].SymmetryInCircleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null) => (p === null ? null : { x: r6(p.x), y: r6(p.y) });

/**
 * The page's own start(), but with fixed draws (C first, then A) so that an
 * action which omits a point gives a reproducible picture.
 */
function opening(C: Core): State {
  const draws = [0.5, 0.25];
  let i = 0;
  return C.start({ random: () => draws[i++] });
}

/** O, R and A stay inside the board's margin; C is free to sit on a moved circle. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  const xHi = C.WIDTH - C.MARGIN, yHi = C.HEIGHT - C.MARGIN;
  if (typeof x !== "number" || !Number.isFinite(x) || x < C.MARGIN || x > xHi ||
      typeof y !== "number" || !Number.isFinite(y) || y < C.MARGIN || y > yHi) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${xHi} and y from ${C.MARGIN} to ${yHi}`);
  }
  return { x, y };
}

/** The core does not clamp the glider: it can leave the board after a drag of O or R. */
function glider(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  if (typeof x !== "number" || !Number.isFinite(x) || Math.abs(x) > 1000 ||
      typeof y !== "number" || !Number.isFinite(y) || Math.abs(y) > 1000) {
    throw new Error(`${label} must have finite x and y within 1000 of zero`);
  }
  return { x, y };
}

/** A picture from action arguments: the fixed opening one, with any point replaced. */
function picture(C: Core, a: Json): State {
  const s = opening(C);
  for (const k of ["O", "R", "A"] as const) if (a[k] != null) s[k] = onBoard(C, a[k], `argument "${k}"`);
  if (a.C != null) s.C = glider(C, a.C, 'argument "C"');
  if (a.showNames != null) {
    if (typeof a.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    s.showNames = a.showNames;
  }
  if (C.dist(s.O, s.A) < C.EPS) throw new Error("A must not sit on O: inversion has no partner there");
  return s;
}

function measure(C: Core, s: State) {
  const f = C.compute(s);
  const OAprime = f.Aprime === null ? null : C.dist(f.O, f.Aprime);
  return {
    centre: pt(f.O), radiusPoint: pt(f.R),
    savedGlider: pt(s.C), gliderOnCircle: pt(f.C), pointA: pt(f.A),
    partnerAprime: pt(f.Aprime), gCentre: pt(f.G),
    gRadius: f.gRadius === null ? null : r6(f.gRadius),
    radius: r6(f.r), OA: r6(f.dOA), OAprime: OAprime === null ? null : r6(OAprime),
    productOAOAprime: OAprime === null ? null : r6(f.dOA * OAprime), radiusSquared: r6(f.r * f.r),
    gliderOffCircleBy: r6(C.dist(s.C, f.O) - f.r),
    gIsCircle: f.gCircle, gBecameLine: f.gLine, noFiniteCentre: !f.G && !f.gLine,
    says: C.describe(f),
  };
}

const POINTS = "O (centre), R (radius point), C (the glider) and A are {x,y}: O, R and A stay between 12 and 388 in x and 12 and 288 in y, while C is put on the circle t by the core. showNames (true/false) shows the point labels. Anything omitted uses the page's opening figure with a fixed draw.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the circle t, the glider C, the point A, its inversion partner A′, and the circle g through A and C whose centre lies on the tangent at C; report every point, the radius, OA, OA′, their product and the status line. " + POINTS,
      args: '{"C":{"x":178.057688,"y":203.008318},"showNames":true}',
      run: (args) => {
        const C = core();
        return measure(C, picture(C, args));
      },
    },
    inversion: {
      describe: "Move the glider C to each point in cs and show that A′ never moves: OA · OA′ stays equal to the radius squared. " + POINTS + " cs is a list of 1 to 8 points {x,y} within 1000 of zero.",
      args: '{"cs":[{"x":178,"y":203},{"x":200,"y":150},{"x":100,"y":80}]}',
      run: (args) => {
        const C = core(), base = picture(C, args), cs = args.cs;
        if (!Array.isArray(cs) || cs.length < 1 || cs.length > 8) throw new Error('argument "cs" must be a list of 1 to 8 points');
        const rows = cs.map((q, i) => {
          const f = C.compute({ ...base, C: glider(C, q, `cs[${i}]`) });
          return { requested: q, glider: pt(f.C), partnerAprime: pt(f.Aprime),
            OAprime: f.Aprime === null ? null : r6(C.dist(f.O, f.Aprime)),
            productOAOAprime: f.Aprime === null ? null : r6(f.dOA * C.dist(f.O, f.Aprime)) };
        });
        const first = rows[0];
        return { rows, allPartnersFixed: rows.every((r) =>
          r.partnerAprime !== null && first.partnerAprime !== null &&
          Math.abs(r.partnerAprime.x - first.partnerAprime.x) < 1e-6 &&
          Math.abs(r.partnerAprime.y - first.partnerAprime.y) < 1e-6),
          radiusSquared: r6(C.radius(base) ** 2),
          note: "C changes g, but the inverse of A depends only on O, R and A." };
      },
    },
    touching_circle: {
      describe: "Check the circle g through A and C: its centre G is where the tangent to t at C meets the perpendicular bisector of AC, so g meets t at a right angle at C. Reports the distances that should be zero and Og² against r² + gRadius². " + POINTS,
      args: '{}',
      run: (args) => {
        const C = core(), s = picture(C, args), f = C.compute(s);
        if (!f.G || f.gRadius === null || f.r < C.EPS) return { found: false, note: C.describe(f) };
        const G = f.G;
        const tangent = { x: f.C.x + (f.C.y - f.O.y), y: f.C.y - (f.C.x - f.O.x) };
        const M = C.midpoint(f.A, f.C);
        const bisector = { x: M.x + (f.C.y - f.A.y), y: M.y - (f.C.x - f.A.x) };
        const d = (p: Pt, q: Pt) => C.dist(p, q);
        const sub = (p: Pt, q: Pt) => ({ x: p.x - q.x, y: p.y - q.y });
        const radiusToC = sub(f.C, f.O), gRadiusToC = sub(f.C, G);
        const distanceToTangent = Math.abs(C.cross(sub(G, f.C), sub(tangent, f.C))) / d(tangent, f.C);
        const bisectorGap = Math.abs(d(G, f.A) - d(G, f.C));
        const og2 = C.dist(f.O, G) ** 2, sum2 = f.r ** 2 + f.gRadius ** 2;
        return {
          found: true, gCentre: pt(G), gRadius: r6(f.gRadius),
          distanceFromGToTangentAtC: r6(distanceToTangent),
          gCentreToAminusGCentreToC: r6(bisectorGap),
          radiiPerpendicular: Math.abs(radiusToC.x * gRadiusToC.x + radiusToC.y * gRadiusToC.y) <
            1e-6 * Math.max(1, f.r * f.gRadius),
          ogSquared: r6(og2), rSquaredPlusGRadiusSquared: r6(sum2),
          meetsAtRightAngle: Math.abs(og2 - sum2) < 1e-6 * Math.max(1, og2),
          note: "G is on the tangent at C and equally far from A and C; the two radii at C are perpendicular.",
        };
      },
    },
    drag_handle: {
      describe: "Move one handle O, R, C or A with the core's own move rule (C is projected onto the circle, the others are kept on the board), and report the picture before and after. " + POINTS + ' handle must be "O", "R", "C" or "A" and to must be {x,y}.',
      args: '{"handle":"A","to":{"x":60,"y":250}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (typeof h !== "string" || !C.legalMoves().includes(h)) throw new Error('argument "handle" must be "O", "R", "C" or "A"');
        const name = h as "O" | "R" | "C" | "A";
        const to = glider(C, args.to, 'argument "to"');
        const moved = C.move(s, name, to);
        return { handle: name, requested: pt(to), placedAt: pt(moved[name]), before: measure(C, s), after: measure(C, moved) };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Symmetry in a Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Symmetry in a Circle position must be an object");
  const allowed = ["O", "R", "C", "A", "showNames"];
  for (const k of Object.keys(state)) if (!allowed.includes(k)) throw new Error(`saved Symmetry in a Circle position has an unknown field "${k}"`);
  const C = core(), s: State = {
    O: onBoard(C, state.O, "saved O"), R: onBoard(C, state.R, "saved R"),
    C: glider(C, state.C, "saved C"), A: onBoard(C, state.A, "saved A"),
    showNames: false,
  };
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be a boolean");
  s.showNames = state.showNames;
  if (C.dist(s.O, s.A) < C.EPS) throw new Error("saved A must not sit on O: inversion has no partner there");

  const openingState = opening(C);
  return {
    stateVersion, kind: "demo", showNames: s.showNames,
    openingCentre: s.O.x === openingState.O.x && s.O.y === openingState.O.y,
    openingRadiusPoint: s.R.x === openingState.R.x && s.R.y === openingState.R.y,
    ...measure(C, s),
    note: "A picture to explore, with no win or loss. The saved C is where the handle was last left; the core projects it onto the circle when drawing. " + C.describe(C.compute(s)),
  };
}
