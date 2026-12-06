/*
 * run_game_logic actions and saved-position reader for Square in a Circle in a
 * Square. Real core: square-circle-square/square-circle-square-core.js, copied
 * into src/generated at build time; corners, areas and moves all come from it.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type S = { angle: number };
type Geometry = { centre: Pt; half: number; radius: number; A: Pt[]; M: Pt[]; B: Pt[]; midlines: boolean; circleOpacity: number };
type Core = {
  MIN_ANGLE: number; MAX_ANGLE: number;
  start(o?: Json): S; move(s: S, m: Json): S | null; result(s: S): string | null;
  geometry(angle: number): Geometry; angleFromPoint(p: Pt, centre: Pt): number; area(points: Pt[]): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquareCircleSquareCore: Core }>)["square-circle-square"].SquareCircleSquareCore;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
// g.M is in the order left, top, right, bottom. Turning on, corner B[i] heads
// for this midpoint, reaching it at 45 degrees (at 0 two midpoints are tied).
const AHEAD = [{ side: "bottom", m: 3 }, { side: "left", m: 0 }, { side: "top", m: 1 }, { side: "right", m: 2 }];

/** A whole number of degrees the page's slider can reach. */
function angleOf(C: Core, v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < C.MIN_ANGLE || v > C.MAX_ANGLE) {
    throw new Error(`${label} must be a whole number of degrees from ${C.MIN_ANGLE} to ${C.MAX_ANGLE}`);
  }
  return v + 0;
}

/** Everything the core can say about the picture at one angle. */
function picture(C: Core, angle: number) {
  const g = C.geometry(angle);
  const big = C.area(g.A), small = C.area(g.B);
  const corners = g.B.map((b, i) => ({
    at: pt(b), fromCentre: r6(gap(b, g.centre)),
    midpointAhead: AHEAD[i].side, distanceToIt: r6(gap(b, g.M[AHEAD[i].m])),
  }));
  return {
    angle,
    centre: g.centre,
    circleRadius: g.radius,
    bigSquare: { side: r6(gap(g.A[0], g.A[1])), area: r6(big) },
    smallSquare: { side: r6(gap(g.B[0], g.B[1])), area: r6(small), corners },
    areaRatioBigToSmall: r6(big / small),
    sideRatioBigToSmall: r6(gap(g.A[0], g.A[1]) / gap(g.B[0], g.B[1])),
    cornersAtMidpoints: corners.every((c) => c.distanceToIt < 1e-9),
    degreesToMidpoints: C.MAX_ANGLE - angle,
    midlinesShown: g.midlines,
    circleOpacity: r6(g.circleOpacity),
    finished: C.result({ angle }) === "done",
  };
}

const UNITS = "Lengths are in the units of the applet's 500 by 500 canvas, y downwards, so a growing angle turns the square clockwise.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Measure the picture with the small square turned to a whole number of degrees, 0..45: sides, areas, their ratios, each corner's distance from the centre and from the big-square side midpoint it reaches at 45 degrees, and what the page shows.",
      args: '{"angle":20}',
      run: (args) => {
        const C = core();
        return { ...picture(C, angleOf(C, args.angle, 'argument "angle"')), note: UNITS };
      },
    },
    every_angle: {
      describe: "Measure the small square at every angle the page's slider reaches (0..45) and report the smallest and largest side, area ratio and corner distance from the centre, plus the angles at which all four corners sit on midpoints.",
      args: "{}",
      run: () => {
        const C = core();
        const all = Array.from({ length: C.MAX_ANGLE - C.MIN_ANGLE + 1 }, (_, i) => picture(C, C.MIN_ANGLE + i));
        const range = (v: number[]) => ({ min: Math.min(...v), max: Math.max(...v) });
        return {
          anglesMeasured: all.length,
          bigSquareArea: all[0].bigSquare.area,
          smallSide: range(all.map((p) => p.smallSquare.side)),
          areaRatioBigToSmall: range(all.map((p) => p.areaRatioBigToSmall)),
          cornerDistanceFromCentre: range(all.flatMap((p) => p.smallSquare.corners.map((c) => c.fromCentre))),
          anglesWithCornersAtMidpoints: all.filter((p) => p.cornersAtMidpoints).map((p) => p.angle),
          note: "Every square inscribed in the circle has diagonal 2R, so turning it changes neither its size nor its shape. " + UNITS,
        };
      },
    },
    turn: {
      describe: "Turn the small square on (positive) or back (negative) by a number of degrees from a given angle, using the core's move: the result is rounded to whole degrees and stops at 0 and 45.",
      args: '{"angle":40,"by":10}',
      run: (args) => {
        const C = core(), from = angleOf(C, args.angle, 'argument "angle"');
        if (typeof args.by !== "number" || !Number.isFinite(args.by)) throw new Error('argument "by" must be a number');
        const next = C.move({ angle: from }, { by: args.by });
        const to = next ? next.angle : from;
        return { from, by: args.by, changed: next !== null, ...picture(C, to) };
      },
    },
    drag: {
      describe: "Drag the dot on the small square's corner toward a point on the canvas (centre 250,250) and report the angle the page would take: the nearest whole degree, held within 0..45.",
      args: '{"to":{"x":250,"y":420}}',
      run: (args) => {
        const C = core(), to = args.to as { x?: unknown; y?: unknown } | null | undefined;
        if (!to || typeof to !== "object" || typeof to.x !== "number" || !Number.isFinite(to.x) ||
            typeof to.y !== "number" || !Number.isFinite(to.y)) {
          throw new Error('argument "to" needs finite numbers x and y');
        }
        const p = { x: to.x, y: to.y };
        const angle = C.angleFromPoint(p, C.geometry(C.MIN_ANGLE).centre);
        return { draggedTo: p, ...picture(C, angle), note: UNITS };
      },
    },
  };
}

/** Rebuild the saved picture from its angle alone; atMidpoints is derived. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Square in a Circle in a Square state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("saved position must be an object");
  const C = core(), angle = angleOf(C, state.angle, "saved angle");
  if (typeof state.atMidpoints !== "boolean") throw new Error("saved atMidpoints must be a boolean");
  const p = picture(C, angle);
  const where = p.cornersAtMidpoints
    ? "The small square's corners are at the midpoints of the big square's sides and the circle has faded away. The two dashed midlines and the small square's sides cut the big square into 8 equal right triangles, 4 of them inside the small square, so it has half the area."
    : (angle === C.MIN_ANGLE ? "The small square stands straight, as the page opens and after Reset, with its corners on the circle. "
      : `The small square is turned ${angle} ${angle === 1 ? "degree" : "degrees"}, its corners still on the circle. `) +
      `It is ${p.degreesToMidpoints} ${p.degreesToMidpoints === 1 ? "degree" : "degrees"} short of the position where its corners reach the midpoints of the big square's sides. Its size is the same at every angle.`;
  return {
    stateVersion,
    ...p,
    note: where + " This is a picture to explore, with nothing to win or lose; reaching 45 degrees counts as done. Let the learner compare the two areas before giving the ratio.",
  };
}
