/*
 * run_game_logic actions and saved-position reader for Tangent and Secant.
 * Real core: tangent-and-secant/tangent-and-secant-core.js -> src/generated/cores/
 * at build time. The circle, tangent, secant, bisector, the cuts AX and AY and
 * the status line all come from TangentAndSecantCore; this file only validates,
 * measures and reports. The page's theorem is AX = AY, but note that the
 * isosceles triangle is AXY, not XTY: TX and TY are generally different.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  showNames: boolean; showPremise: boolean; showConclusion: boolean; showProof: boolean;
};
type Figure = {
  A: Pt; B: Pt; C: Pt; O: Pt | null; R: number;
  T: Pt | null; K: Pt | null; M: Pt | null; X: Pt | null; Y: Pt | null; far: boolean;
};
type Core = {
  WIDTH: number; BOARD_HEIGHT: number; MARGIN: number;
  start(): State;
  move(s: State, name: string, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  compute(s: State): Figure;
  describe(f: Figure): string;
  dist(p: Pt, q: Pt): number;
  angle(v: Pt, p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentAndSecantCore: Core }>)["tangent-and-secant"].TangentAndSecantCore;

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showPremise", "showConclusion", "showProof"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const deg = (rad: number): number | null => (Number.isFinite(rad) ? r6(rad * 180 / Math.PI) : null);
const near = (a: number | null, b: number | null, tol = 1e-4): boolean =>
  a !== null && b !== null && Math.abs(a - b) < tol;

/** A point argument: {x,y} with finite numbers, clamped by the core's own move. */
function finitePoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
    throw new Error(`${label} must have finite numbers x and y`);
  }
  return { x, y };
}

/** A corner the page can actually save: inside the core's own drag clamp. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  const p = finitePoint(v, label);
  const xHi = C.WIDTH - C.MARGIN, yHi = C.BOARD_HEIGHT - C.MARGIN;
  if (p.x < C.MARGIN || p.x > xHi || p.y < C.MARGIN || p.y > yHi) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${xHi} and y from ${C.MARGIN} to ${yHi}`);
  }
  return p;
}

/** The opening figure, with any of A, B, C and the four checkboxes replaced. */
function picture(C: Core, a: Json): State {
  let s = C.start();
  for (const k of CORNERS) if (a[k] != null) s = C.move(s, k, finitePoint(a[k], `argument "${k}"`));
  for (const flag of FLAGS) {
    if (a[flag] == null) continue;
    if (typeof a[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
    s = C.option(s, flag, a[flag] as boolean);
  }
  return s;
}

type Reading = {
  corners: { A: Pt | null; B: Pt | null; C: Pt | null };
  options: { showNames: boolean; showPremise: boolean; showConclusion: boolean; showProof: boolean };
  circle: { centre: Pt | null; radius: number; pointOppositeA: Pt | null };
  tangentMeetsSecantAtT: Pt | null;
  fartherPointK: Pt | null;
  nearerPointM: Pt | null;
  bisectorMeets: { ABatX: Pt | null; ACatY: Pt | null };
  figureDrawn: boolean;
  collinear: boolean;
  tangentParallelToSecant: boolean;
  tooFarFromCircle: boolean;
  equalCuts: {
    AX: number; AY: number; difference: number; holds: boolean;
    TX: number; TY: number; TXequalsTY: boolean;
  } | null;
  anglesDegrees: {
    BAT: number | null; ACB: number | null; tangentChordAgree: boolean;
    AXT: number | null; CYT: number | null;
    AXY: number | null; AYX: number | null; baseAnglesAgree: boolean;
    BAD: number | null; ADB: number | null; diameterRightAtB: boolean;
  } | null;
  says: string;
};

/** Measure the figure with the core: cuts, page angles and its bail-outs. */
function report(C: Core, s: State): Reading {
  const f = C.compute(s);
  const O = f.O;
  const oppositeA = O === null ? null : { x: 2 * O.x - f.A.x, y: 2 * O.y - f.A.y };
  const drawn = !!O && !!f.T && !!f.X && !!f.Y && !!f.K && !!f.M && !f.far;
  const base: Reading = {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    options: {
      showNames: s.showNames, showPremise: s.showPremise,
      showConclusion: s.showConclusion, showProof: s.showProof,
    },
    circle: { centre: pt(O), radius: r6(f.R), pointOppositeA: pt(oppositeA) },
    tangentMeetsSecantAtT: pt(f.T),
    fartherPointK: pt(f.K), nearerPointM: pt(f.M),
    bisectorMeets: { ABatX: pt(f.X), ACatY: pt(f.Y) },
    figureDrawn: drawn,
    collinear: O === null,
    tangentParallelToSecant: O !== null && f.T === null,
    tooFarFromCircle: f.far,
    equalCuts: null,
    anglesDegrees: null,
    says: C.describe(f),
  };
  if (!drawn || !f.T || !f.X || !f.Y || !oppositeA) return base;
  const AX = C.dist(f.A, f.X), AY = C.dist(f.A, f.Y);
  const TX = C.dist(f.T, f.X), TY = C.dist(f.T, f.Y);
  const BAT = deg(C.angle(f.A, f.B, f.T)), ACB = deg(C.angle(f.C, f.A, f.B));
  const AXT = deg(C.angle(f.X, f.A, f.T)), CYT = deg(C.angle(f.Y, f.C, f.T));
  const AXY = deg(C.angle(f.X, f.A, f.Y)), AYX = deg(C.angle(f.Y, f.A, f.X));
  const BAD = deg(C.angle(f.A, f.B, oppositeA)), ADB = deg(C.angle(oppositeA, f.A, f.B));
  return {
    ...base,
    equalCuts: {
      AX: r6(AX), AY: r6(AY), difference: r6(AX - AY), holds: Math.abs(AX - AY) < 1e-6,
      TX: r6(TX), TY: r6(TY), TXequalsTY: Math.abs(TX - TY) < 1e-6,
    },
    anglesDegrees: {
      BAT, ACB,
      tangentChordAgree: near(BAT, ACB) ||
        (BAT !== null && ACB !== null && Math.abs(BAT + ACB - 180) < 1e-4),
      AXT, CYT,
      AXY, AYX, baseAnglesAgree: near(AXY, AYX),
      BAD, ADB,
      diameterRightAtB: BAD !== null && ADB !== null && Math.abs(BAD + ADB - 90) < 1e-4,
    },
  };
}

const POINTS = "A, B and C are {x,y} on the page's board; the core clamps x to 12..388 and y to 12..328. " +
  "showNames, showPremise, showConclusion and showProof are the page's four checkboxes. " +
  "Anything omitted is as the page opens. The status line and every measurement come from the core.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the circle through A, B and C, the tangent at A meeting the secant BC at T, and the bisector of the angle at T meeting AB at X and AC at Y. Report every point (including K, M and the point opposite A), the equal cuts AX and AY, the tangent-chord and proof angles, and the page's status line. " + POINTS,
      args: '{"A":{"x":122,"y":185},"showPremise":true,"showConclusion":true}',
      run: (args) => {
        const C = core();
        return report(C, picture(C, args));
      },
    },
    drag_corner: {
      describe: "Drag one corner toward a point using the page's own clamp, and report the figure before and after: where the corner lands, T, X, Y, the cuts AX and AY and the status line in each. " + POINTS + ' "handle" is A, B or C and "to" is {x,y}.',
      args: '{"handle":"A","to":{"x":5,"y":400}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (h !== "A" && h !== "B" && h !== "C") throw new Error('argument "handle" must be "A", "B" or "C"');
        const to = finitePoint(args.to, 'argument "to"');
        const moved = C.move(s, h, to);
        return {
          handle: h,
          requested: pt(to),
          placedAt: pt(moved[h]),
          before: report(C, s),
          after: report(C, moved),
        };
      },
    },
    check_equal_cuts: {
      describe: "Drag one corner to each point in a list with the page's own clamp and report AX, AY, their difference and whether AX = AY at every stop; say which stops cannot draw the figure. " + POINTS + ' "corner" is A, B or C and "points" is a list of 1 to 12 {x,y} objects.',
      args: '{"corner":"A","points":[{"x":150,"y":120},{"x":200,"y":80},{"x":320,"y":200}]}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.corner;
        if (h !== "A" && h !== "B" && h !== "C") throw new Error('argument "corner" must be "A", "B" or "C"');
        const points = args.points;
        if (!Array.isArray(points) || points.length < 1 || points.length > 12) {
          throw new Error('argument "points" must be a list of 1 to 12 {x,y} objects');
        }
        const rows = points.map((raw, i) => {
          const requested = finitePoint(raw, `points[${i}]`);
          const moved = C.move(s, h, requested);
          const r = report(C, moved);
          const at = pt(moved[h]);
          if (!r.figureDrawn || !r.equalCuts) {
            return {
              requested: pt(requested), at, figureDrawn: false, holds: null,
              collinear: r.collinear, tangentParallelToSecant: r.tangentParallelToSecant,
              tooFarFromCircle: r.tooFarFromCircle,
            };
          }
          return {
            requested: pt(requested), at, figureDrawn: true,
            AX: r.equalCuts.AX, AY: r.equalCuts.AY,
            difference: r.equalCuts.difference, holds: r.equalCuts.holds,
          };
        });
        const drawn = rows.filter((r) => r.figureDrawn);
        return {
          corner: h, rows, drawnRows: drawn.length,
          allDrawnEqual: drawn.length > 0 && drawn.every((r) => r.holds === true),
          note: "The tangent-chord angle gives equal angles in triangle AXY, so AX = AY wherever the figure is drawn. " +
            "TX and TY are not the equal pair; the page's 'triangle XTY is isosceles' is a slip.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent and Secant state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent and Secant position must be an object");
  const allowed = ["A", "B", "C", ...FLAGS];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent and Secant position has an unknown field "${k}"`);
  }
  const C = core();
  let s = C.start();
  for (const k of CORNERS) s = C.move(s, k, onBoard(C, state[k], `saved ${k}`));
  for (const flag of FLAGS) {
    if (typeof state[flag] !== "boolean") throw new Error(`saved ${flag} must be a boolean`);
    s = C.option(s, flag, state[flag] as boolean);
  }
  const opening = C.start();
  const openingPicture = CORNERS.every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(C, s),
    note: "The saved corners and checkboxes are rebuilt with the same core the page draws from: the equal cuts, " +
      "the angles and the status line are measured, not taken from the saved text. " + C.describe(C.compute(s)),
  };
}
