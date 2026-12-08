/*
 * run_game_logic actions and saved-position reader for Tangent and Equilateral
 * Triangle. Real core: tangent-and-equilateral-triangle/tangent-and-equilateral-
 * triangle-core.js -> src/generated/cores/ at build time. The two circles, their
 * radii, the tangencies, the base crossing and the status line all come from
 * TangentAndEquilateralTriangleCore; this file only validates, measures and
 * reports. The sangaku sum r_a + r_b is the height while the line misses the
 * base; when the line cuts the base between A and B the sum fails, and x + y is
 * then the height rather than half a side. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number } | null;
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  showNames: boolean; showHint: boolean; showStatement: boolean;
};
type Figure = State & {
  valid: boolean; CircleA: Circle; CircleB: Circle; inside: boolean;
  s: number; h: number;
  pLeft?: Pt; pRight?: Pt;
  Ba?: Pt; Bb?: Pt; Pa?: Pt; Pb?: Pt; Ta?: Pt; Tb?: Pt;
  x?: number; y?: number; ra?: number; rb?: number; sum?: number;
  crossing?: number | null;
};
type Core = {
  WIDTH: number; HEIGHT: number;
  start(): State;
  move(s: State, name: string, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  compute(s: State): Figure;
  describe(f: Figure): string;
  dist(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentAndEquilateralTriangleCore: Core }>)["tangent-and-equilateral-triangle"]
    .TangentAndEquilateralTriangleCore;

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showHint", "showStatement"] as const;
const ALWAYS = [...CORNERS, "P", ...FLAGS] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null => (p === null || p === undefined ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle): { centre: Pt; radius: number } | null =>
  (c === null ? null : { centre: pt({ x: c.x, y: c.y }) as Pt, radius: r6(c.r) });
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;

/** Only finite {x,y} objects with exactly those two keys. */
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

/** A point the page can actually hold: corners on the board, the handle in its clamp. */
function within(p: Pt, lo: Pt, hi: Pt, label: string): Pt {
  if (p.x < lo.x || p.x > hi.x || p.y < lo.y || p.y > hi.y) {
    throw new Error(`${label} must have x from ${lo.x} to ${hi.x} and y from ${lo.y} to ${hi.y}`);
  }
  return p;
}

function savePoint(C: Core, v: unknown, label: string, handle: boolean): Pt {
  const p = finitePoint(v, label);
  const lo = handle ? { x: 3, y: 1 } : { x: 0, y: 0 };
  const hi = handle ? { x: C.WIDTH - 1, y: C.HEIGHT - 2 } : { x: C.WIDTH, y: C.HEIGHT };
  return within(p, lo, hi, label);
}

function checkKeys(a: Json, extra: readonly string[]): void {
  const allowed = [...ALWAYS, ...extra];
  for (const k of Object.keys(a)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
}

/** The opening picture, with any corners, handle position and checkbox replaced. */
function picture(C: Core, a: Json, extra: readonly string[] = []): State {
  checkKeys(a, extra);
  let s = C.start();
  for (const k of CORNERS) {
    if (k in a) s = { ...s, [k]: savePoint(C, a[k], `argument "${k}"`, false) };
  }
  if ("P" in a) s = C.move(s, "P", finitePoint(a.P, 'argument "P"'));
  for (const flag of FLAGS) {
    if (flag in a) {
      if (typeof a[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.option(s, flag, a[flag] as boolean);
    }
  }
  return s;
}

type Reading = {
  corners: { A: Pt | null; B: Pt | null; C: Pt | null };
  draggedPoint: Pt | null;
  options: { showNames: boolean; showHint: boolean; showStatement: boolean };
  figureDrawn: boolean;
  side: number; height: number; halfSide: number;
  circleA: { centre: Pt; radius: number } | null;
  circleB: { centre: Pt; radius: number } | null;
  lineRays: { throughP: Pt | null; oppositeP: Pt | null };
  tangencies: {
    onAB: { left: Pt | null; right: Pt | null };
    onSides: { onAC: Pt | null; onBC: Pt | null };
    onLine: { left: Pt | null; right: Pt | null };
  } | null;
  baseCrossing: number | null;
  baseCutInside: boolean;
  tangencyLengths: { x: number; y: number; xPlusY: number } | null;
  radii: { ra: number; rb: number; sum: number } | null;
  invariant: { radiusSumIsHeight: boolean; xPlusYIsHalfSide: boolean } | null;
  says: string;
};

/** Measure the drawing with the core; no number here is taken from the page. */
function report(C: Core, s: State): Reading {
  const f = C.compute(s);
  const drawn = f.valid;
  const ra = drawn ? f.ra : null, rb = drawn ? f.rb : null, sum = drawn ? f.sum : null;
  const x = drawn ? f.x : null, y = drawn ? f.y : null;
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    draggedPoint: pt(s.P),
    options: { showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement },
    figureDrawn: drawn,
    side: r6(f.s), height: r6(f.h), halfSide: r6(f.s / 2),
    circleA: circle(f.CircleA), circleB: circle(f.CircleB),
    lineRays: { throughP: drawn ? pt(f.pLeft) : null, oppositeP: drawn ? pt(f.pRight) : null },
    tangencies: drawn ? {
      onAB: { left: pt(f.Ba), right: pt(f.Bb) },
      onSides: { onAC: pt(f.Pa), onBC: pt(f.Pb) },
      onLine: { left: pt(f.Ta), right: pt(f.Tb) },
    } : null,
    baseCrossing: drawn && f.crossing != null ? r6(f.crossing) : null,
    baseCutInside: drawn && f.inside,
    tangencyLengths: ra != null && rb != null && sum != null && x != null && y != null
      ? { x: r6(x), y: r6(y), xPlusY: r6(x + y) } : null,
    radii: ra != null && rb != null && sum != null && x != null && y != null
      ? { ra: r6(ra), rb: r6(rb), sum: r6(sum) } : null,
    invariant: ra != null && rb != null && sum != null && x != null && y != null
      ? { radiusSumIsHeight: near(sum, f.h), xPlusYIsHalfSide: near(x + y, f.s / 2) } : null,
    says: C.describe(f),
  };
}

const POINTS = "A, B and C are {x,y} corners on the 500 by 300 board; P is a finite {x,y} the core clamps to x 3..499 and y 1..298. " +
  "showNames, showHint and showStatement are the page's checkboxes. Anything omitted is as the page opens, " +
  "and every measurement and the status line come from the core.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the equilateral triangle, the line through C and P, the two circles touching it, AB and a side, all six tangencies and the base crossing. Report the radii, their sum, the height, x + y, whether the sangaku sum holds and the page's status line. " + POINTS,
      args: '{"P":{"x":400,"y":250},"showStatement":true}',
      run: (args) => {
        const C = core();
        return report(C, picture(C, args));
      },
    },
    drag_p: {
      describe: "Drag the grey point P to a new spot using the page's own clamp, and report the picture before and after: where P lands, the two radii, their sum, the base crossing, x + y and the status line. " + POINTS + ' "to" is a finite {x,y}.',
      args: '{"to":{"x":-20,"y":400}}',
      run: (args) => {
        const C = core(), s = picture(C, args, ["to"]);
        const to = finitePoint(args.to, 'argument "to"');
        const moved = C.move(s, "P", to);
        return {
          requested: pt(to), placedAt: pt(moved.P),
          before: report(C, s), after: report(C, moved),
          note: "The core clamps P into the canvas; the sum of radii and x + y are measured, not saved.",
        };
      },
    },
    sangaku_sum: {
      describe: "Swing the line through C and P to each of 1 to 12 spots, using the page's own clamp, and report r_a, r_b, their sum, x + y, whether the line cuts the base and whether the sangaku identity holds at each stop. " + POINTS + ' "points" is a list of finite {x,y} objects.',
      args: '{"points":[{"x":480,"y":42},{"x":20,"y":238},{"x":400,"y":250},{"x":250,"y":298},{"x":250,"y":140}]}',
      run: (args) => {
        const C = core(), s = picture(C, args, ["points"]);
        const points = args.points;
        if (!Array.isArray(points) || points.length < 1 || points.length > 12) {
          throw new Error('argument "points" must be a list of 1 to 12 {x,y} objects');
        }
        const rows = points.map((raw, i) => {
          const requested = finitePoint(raw, `points[${i}]`);
          const moved = C.move(s, "P", requested);
          const r = report(C, moved);
          return {
            requested: pt(requested), at: pt(moved.P), figureDrawn: r.figureDrawn,
            ra: r.radii?.ra ?? null, rb: r.radii?.rb ?? null, sum: r.radii?.sum ?? null,
            height: r.height, xPlusY: r.tangencyLengths?.xPlusY ?? null, halfSide: r.halfSide,
            baseCutInside: r.baseCutInside,
            radiusSumIsHeight: r.invariant?.radiusSumIsHeight ?? null,
            xPlusYIsHalfSide: r.invariant?.xPlusYIsHalfSide ?? null,
            says: r.says,
          };
        });
        const outside = rows.filter((r) => r.figureDrawn && !r.baseCutInside);
        const inside = rows.filter((r) => r.figureDrawn && r.baseCutInside);
        return {
          rows, drawnRows: rows.filter((r) => r.figureDrawn).length,
          outsideRows: outside.length, insideRows: inside.length,
          outsideAllHold: outside.length > 0 && outside.every((r) => r.radiusSumIsHeight === true && r.xPlusYIsHalfSide === true),
          insideAllFail: inside.length > 0 && inside.every((r) => r.radiusSumIsHeight === false),
          note: "When the line misses the base, r_a + r_b is the height and x + y is half a side; when it cuts the base inside AB, both fail.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent and Equilateral Triangle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent and Equilateral Triangle position must be an object");
  for (const k of Object.keys(state)) {
    if (!(ALWAYS as readonly string[]).includes(k)) {
      throw new Error(`saved Tangent and Equilateral Triangle position has an unknown field "${k}"`);
    }
  }
  const C = core(), opening = C.start();
  let s = opening;
  for (const k of CORNERS) s = { ...s, [k]: savePoint(C, state[k], `saved ${k}`, false) };
  s = { ...s, P: savePoint(C, state.P, "saved P", true) };
  for (const flag of FLAGS) {
    if (typeof state[flag] !== "boolean") throw new Error(`saved ${flag} must be a boolean`);
    s = C.option(s, flag, state[flag] as boolean);
  }
  const openingPicture = [...CORNERS, "P" as const].every((k) =>
    s[k].x === opening[k].x && s[k].y === opening[k].y) && FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(C, s),
    note: "The saved corners, handle and checkboxes are rebuilt with the same core the page draws from; " +
      "the circles, radii and status line are measured again. " + C.describe(C.compute(s)),
  };
}
