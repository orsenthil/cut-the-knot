/*
 * run_game_logic actions and saved-position reader for Square, Similarity and
 * Slopes. Real core: square-and-trapezoid/square-and-trapezoid-core.js; every
 * point, case and status line comes from SquareAndTrapezoidCore. The page
 * saves { x, y, d, names, statement, extra }: the corner A in board units
 * (y downwards), d = E.x - A.x, and the three checkboxes. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type S = { x: number; y: number; d: number; names: boolean; statement: boolean; extra: boolean };
type Name = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "L" | "M";
type Pts = Record<Name, Pt | null>;
type Core = {
  WIDTH: number; HEIGHT: number; SIDE: number; MARGIN: number; TOP: number;
  start(): S; dragE(s: S, px: number): S; moveSquare(s: S, dx: number, dy: number): S;
  degenerate(s: S): "A" | "B" | null; placeOfE(s: S): string; ratio(s: S): number; points(s: S): Pts;
  extraSegments(s: S): string[]; canMark(s: S): boolean; angle(s: S): number | null;
  offBoard(s: S): string[]; describe(s: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquareAndTrapezoidCore: Core }>)["square-and-trapezoid"].SquareAndTrapezoidCore;

const EPS = 1e-6;
const MAX_E = 1000;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;

/** The range of AE / AB (signed) that some placing of the square on the board allows. */
const reach = (C: Core) => ({
  min: -(C.WIDTH - 2 * C.MARGIN - C.SIDE) / C.SIDE,
  max: (C.WIDTH - 2 * C.MARGIN) / C.SIDE,
});

/** A point in sides of the square from A, y upwards. */
function inSides(C: Core, s: S, p: Pt | null): Pt | null {
  if (!p) return null;
  return { x: r6((p.x - s.x) / C.SIDE), y: r6((s.y - p.y) / C.SIDE) };
}
function allInSides(C: Core, s: S): Record<string, Pt | null> {
  const p = C.points(s);
  return Object.fromEntries((Object.keys(p) as Name[]).map((n) => [n, inSides(C, s, p[n])]));
}
function onBoardUnits(C: Core, s: S): Record<string, Pt | null> {
  const p = C.points(s);
  return Object.fromEntries((Object.keys(p) as Name[]).map((n) => {
    const q = p[n];
    return [n, q ? { x: r6(q.x), y: r6(q.y) } : null];
  }));
}

/** A picture with AE = e sides of the square (negative: E beyond A). */
function readE(C: Core, args: Json): { s: S; e: number; reachable: boolean } {
  const e = num(args, "e");
  if (Math.abs(e) > MAX_E) throw new Error(`"e" must be between -${MAX_E} and ${MAX_E}`);
  let s: S = { ...C.start(), d: e * C.SIDE };
  const { min, max } = reach(C);
  const reachable = e >= min - EPS && e <= max + EPS;
  if (reachable) s = C.moveSquare(s, 0, 0);
  return { s, e, reachable };
}

/** The perpendicularity check, measured on the core's points. */
function claim(C: Core, s: S) {
  const p = C.points(s);
  if (!p.G || !p.H) return null;
  const b = inSides(C, s, p.B)!, g = inSides(C, s, p.G)!, d = inSides(C, s, p.D)!, e = inSides(C, s, p.E)!;
  const angle = C.angle(s)!;
  return {
    angleBetweenBGandDEDegrees: r6(angle),
    dotProductOfBGandDE: r6((g.x - b.x) * (e.x - d.x) + (g.y - b.y) * (e.y - d.y)),
    perpendicular: Math.abs(angle - 90) < 1e-6,
  };
}

/** The two loci of the maths section, as residuals that should vanish. */
function loci(C: Core, s: S) {
  const p = C.points(s);
  if (!p.G || !p.H) return null;
  const g = { x: (p.G.x - s.x) / C.SIDE, y: (s.y - p.G.y) / C.SIDE };
  const h = { x: (p.H.x - s.x) / C.SIDE, y: (s.y - p.H.y) / C.SIDE };
  return {
    HDistanceFromSquareCentre: r6(Math.hypot(h.x - 0.5, h.y - 0.5)),
    squareCircumradius: r6(Math.SQRT1_2),
    GEllipseResidual: r6(g.x * g.x - g.x * g.y + g.y * g.y - g.x),
  };
}

function summary(C: Core, s: S) {
  const where = C.placeOfE(s);
  return {
    placeOfE: where,
    AEOverAB: r6(Math.abs(C.ratio(s))),
    signedE: r6(C.ratio(s)),
    degenerate: C.degenerate(s),
    pointsInSides: allInSides(C, s),
    claim: claim(C, s),
    status: C.describe(s),
  };
}

function missingWhy(on: "A" | "B"): string {
  return on === "A"
    ? "With E on A the line DE is parallel to BC, so there is no point F and nothing built on it."
    : "With E on B both F and G fall on B, so there is no line BG.";
}

export function actions(): GameActions {
  const C = core();
  return {
    picture: {
      describe: "Build the figure with E at signed distance e from A along AB, in sides of the square (1 is B, above 1 is beyond B, negative is beyond A). Returns every point (A at 0,0, B at 1,0, D at 0,1), the angle between BG and DE and their dot product. With E on A or B the derived points are null.",
      args: '{ "e": 0.4 }',
      run: (args) => {
        const { s, reachable } = readE(C, args);
        const on = C.degenerate(s);
        const out = summary(C, s);
        return {
          ...out,
          reachableOnPage: reachable,
          status: reachable ? out.status : "This E is farther out than the page's picture allows; the geometry is still computed.",
          loci: loci(C, s),
          note: on ? missingWhy(on) : "G - B is a multiple of (1, e) and E - D = (e, -1), so their dot product is e - e = 0.",
        };
      },
    },
    proof_lengths: {
      describe: "Measure the similar-triangle proof's lengths for E at signed distance e from A (in sides of the square): L and M are where AG and BG meet line CD. Reports CM, CL, LM, AE and BE, which of CL, CM, LM is the sum of the other two in this case, and checks CM/BE = LM/AB, CL/AB = AB/BE and AB^2 = CM * AE.",
      args: '{ "e": -0.8 }',
      run: (args) => {
        const { s } = readE(C, args);
        const on = C.degenerate(s);
        if (on) return { placeOfE: C.placeOfE(s), lengths: null, note: missingWhy(on) };
        const p = C.points(s) as Record<Name, Pt>;
        const len = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) / C.SIDE;
        const CM = len(p.C, p.M), CL = len(p.C, p.L), LM = len(p.L, p.M), AE = len(p.A, p.E), BE = len(p.B, p.E);
        const where = C.placeOfE(s);
        const q = allInSides(C, s) as Record<Name, Pt>;
        const slope = (a: Pt, b: Pt) => (b.y - a.y) / (b.x - a.x);
        const DE = slope(q.D, q.E), BG = slope(q.B, q.G);
        return {
          placeOfE: where,
          lengthsInSides: { AB: 1, AE: r6(AE), BE: r6(BE), CM: r6(CM), CL: r6(CL), LM: r6(LM) },
          sumInThisCase: where === "beyond-B" ? "CL = CM + LM" : where === "between" ? "LM = CL + CM" : "CM = CL + LM",
          residuals: { CMoverBEminusLM: r6(CM / BE - LM), CLminusOneOverBE: r6(CL - 1 / BE), CMtimesAEminus1: r6(CM * AE - 1) },
          slopes: { DE: r6(DE), BG: r6(BG), product: r6(DE * BG) },
          note: "All three cases end in AB^2 = CM * AE, but the sum linking CL, CM and LM differs from case to case.",
        };
      },
    },
    drag_e: {
      describe: "Drag E to board x-coordinate px from the opening picture (board 500 wide, A at x = 62.5, side 108). E stays on line AB and stops 8 units inside the board's sides. Returns where it landed and the resulting figure.",
      args: '{ "px": 20 }',
      run: (args) => {
        const px = num(args, "px");
        const s = C.dragE(C.start(), px);
        return { askedFor: px, landedAtX: r6(s.x + s.d), ...summary(C, s), offBoard: C.offBoard(s) };
      },
    },
    move_square: {
      describe: "Starting from the opening square with E at signed distance e from A (in sides; default 5/3, as on the page), shift the whole picture by dx, dy board units (dy downwards), as far as the board allows, and report which derived points are then off the board. The shape of the figure does not change.",
      args: '{ "e": 3, "dx": -60, "dy": 100 }',
      run: (args) => {
        const e = num(args, "e", C.ratio(C.start()));
        const { s: from, reachable } = readE(C, { e });
        if (!reachable) throw new Error(`"e" must be between ${r6(reach(C).min)} and ${r6(reach(C).max)} to fit on the board`);
        const dx = num(args, "dx", 0), dy = num(args, "dy", 0);
        const s = C.moveSquare({ ...from, extra: true }, dx, dy);
        return { cornerAFrom: { x: r6(from.x), y: r6(from.y) }, cornerATo: { x: r6(s.x), y: r6(s.y) },
          pointsOnBoard: onBoardUnits(C, s), offBoard: C.offBoard(s), status: C.describe(s) };
      },
    },
  };
}

function read(C: Core, state: Json): S {
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("saved position must be an object");
  const n = (k: string): number => {
    const v = state[k];
    if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`saved ${k} must be a finite number`);
    return v;
  };
  const flag = (k: string): boolean => {
    const v = state[k];
    if (typeof v !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return v;
  };
  const x = n("x"), y = n("y"), d = n("d");
  const within = (v: number, lo: number, hi: number) => v >= lo - EPS && v <= hi + EPS;
  if (!within(x, C.MARGIN, C.WIDTH - C.MARGIN - C.SIDE) || !within(y, C.SIDE + C.TOP, C.HEIGHT - C.TOP)) {
    throw new Error("saved square is off the board");
  }
  if (!within(x + d, C.MARGIN, C.WIDTH - C.MARGIN)) throw new Error("saved E is off the board");
  return { x, y, d, names: flag("names"), statement: flag("statement"), extra: flag("extra") };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Square, Similarity and Slopes state version ${stateVersion}`);
  const C = core();
  const s = read(C, state);
  const first = C.start();
  const on = C.degenerate(s);
  const off = C.offBoard(s);
  const status = C.describe(s);
  return {
    stateVersion,
    ...summary(C, s),
    cornerA: { x: r6(s.x), y: r6(s.y) },
    pointE: { x: r6(s.x + s.d), y: r6(s.y) },
    boxes: { names: s.names, statement: s.statement, extra: s.extra },
    openingPicture: (Object.keys(first) as (keyof S)[]).every((k) => s[k] === first[k]),
    rightAngleMarkShown: s.statement && C.canMark(s) && !off.includes("H"),
    dashedSegments: s.extra ? C.extraSegments(s) : [],
    offBoard: off,
    loci: loci(C, s),
    note: status + " " + (on
      ? missingWhy(on)
      : "DE meets BC at F, AF meets CE at G, and BG is perpendicular to DE at H wherever E is on line AB apart from A and B. There is nothing to win: this is a picture to explore."),
  };
}
