/*
 * run_game_logic actions and saved-position reader for Tangent to Two Circles.
 * Real core: tangent-to-two-circles/tangent-to-two-circles-core.js ->
 * src/generated/cores.js at build time. The two circles, their common point T,
 * the tangent at T meeting AB at O, the midpoint M and the locus circle all
 * come from TangentToTwoCirclesCore; this file only validates inputs, rebuilds
 * the saved figure with that core and reports its measurements. The page has
 * no win or loss; it is an illustration to explore. See _shared.ts for the
 * module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  showNames: boolean; showHint: boolean; tracePoints: boolean; trace: Pt[];
};
type Figure = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  rA: number; rB: number; T: Pt; tangentEnd: Pt; O: Pt | null; M: Pt;
  d: number; locus: { center: Pt; radius: number }; trace: Pt[];
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; POINTS: string[];
  start(): State;
  compute(s: State): Figure;
  move(s: State, name: string, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  describe(f: Figure): string;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null): boolean;
  secondRadius(radius: number, d: number): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentToTwoCirclesCore: Core }>)["tangent-to-two-circles"].TangentToTwoCirclesCore;

const POINTS = ["A", "B", "C", "D"] as const;
const OPTIONS = ["showNames", "showHint", "tracePoints"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;

/** A point given as exactly {x,y}, with finite coordinates. */
function pointValue(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  return { x, y };
}

/** An input point a player can ask for: inside the 600 by 550 board's margin. */
function boardPoint(C: Core, v: unknown, label: string): Pt {
  const p = pointValue(v, label);
  if (p.x < C.MARGIN || p.x > C.WIDTH - C.MARGIN || p.y < C.MARGIN || p.y > C.HEIGHT - C.MARGIN) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${C.WIDTH - C.MARGIN} and y from ${C.MARGIN} to ${C.HEIGHT - C.MARGIN}`);
  }
  return p;
}

/** The opening figure, with any handle moved as the page moves it. */
function picture(C: Core, a: Json): State {
  let s = C.start();
  for (const k of POINTS) {
    if (a[k] != null) s = C.move(s, k, boardPoint(C, a[k], `argument "${k}"`));
  }
  for (const k of OPTIONS) {
    if (a[k] != null) {
      if (typeof a[k] !== "boolean") throw new Error(`argument "${k}" must be true or false`);
      s = C.option(s, k, a[k] as boolean);
    }
  }
  return s;
}

/** Everything the core can say about a drawn figure, including its bail-outs. */
function report(C: Core, s: State) {
  const f = C.compute(s);
  const length = (p: Pt | null, q: Pt | null): number | null =>
    p && q && C.finite(p) && C.finite(q) ? r6(C.dist(p, q)) : null;
  const OA = length(f.O, f.A), OT = length(f.O, f.T), OB = length(f.O, f.B), MT = length(f.M, f.T);
  const centreDistance = C.dist(f.C, f.D), radiiSum = f.rA + f.rB;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    options: { showNames: s.showNames, showHint: s.showHint, tracePoints: s.tracePoints },
    radii: { A: r6(f.rA), B: r6(f.rB) },
    distanceAB: r6(f.d),
    tangentPoint: pt(f.T),
    tangentEnd: pt(f.tangentEnd),
    tangentMeetsABAt: pt(f.O),
    midpointM: pt(f.M),
    locus: { center: pt(f.locus.center), radius: r6(f.locus.radius) },
    lengths: { OA, OT, OB, MT },
    circlesTouch: {
      centreDistance: r6(centreDistance), sumOfRadii: r6(radiiSum),
      agrees: Math.abs(centreDistance - radiiSum) <= 1e-6 * Math.max(1, radiiSum),
    },
    trace: f.trace.map(pt),
    says: C.describe(f),
  };
}

const INPUTS = "A and B are on the horizontal line, given as {x,y} (only x matters); C and D are the circle centres (only y matters). " +
  "Each is clamped by the page to x from 14 to 586 and y from 14 to 536; showNames, showHint and tracePoints are true/false. " +
  "Anything omitted is as the page opens. All reported points and lengths are recomputed by the core, not taken from the arguments.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the two circles touching at T, the tangent at T meeting AB at O, the midpoint M of AB and the dashed locus circle through T. Report both radii, every point, the four lengths OA, OT, OB and MT, the trace and the page's status line. " + INPUTS,
      args: '{"A":{"x":153,"y":458}}',
      run: (args) => report(core(), picture(core(), args)),
    },
    equal_lengths: {
      describe: "Slide A (or B, C or D) through the given values and check the page's claim at each stop: OA = OT = OB = MT = AB/2, so T lies on the circle centred at the midpoint of AB. A and B take x values; C and D take y values. " + INPUTS + ' "handle" is A, B, C or D; "values" is 1 to 20 numbers (defaults to three positions for the handle).',
      args: '{"handle":"A","values":[153,225,300]}',
      run: (args) => {
        const C = core(), s = picture(C, args);
        const handle = args.handle == null ? "A" : args.handle;
        if (typeof handle !== "string" || !POINTS.includes(handle as typeof POINTS[number])) {
          throw new Error('argument "handle" must be A, B, C or D');
        }
        const h = handle as typeof POINTS[number];
        const raw = args.values;
        let values: number[];
        if (raw == null) {
          values = h === "A" || h === "B" ? [153, 225, 300] : [350, 400, 450];
        } else {
          if (!Array.isArray(raw) || raw.length < 1 || raw.length > 20) {
            throw new Error('argument "values" must be an array of 1 to 20 numbers');
          }
          values = raw.map((v, i) => {
            const n = Number(v);
            if (!Number.isFinite(n)) throw new Error(`values[${i}] must be a finite number`);
            return n;
          });
        }
        const samples = values.map((v) => {
          const to = boardPoint(C, h === "A" || h === "B" ? { x: v, y: s[h].y } : { x: s[h].x, y: v }, `value ${v}`);
          const f = C.compute(C.move(s, h, to));
          const oa = f.O ? C.dist(f.O, f.A) : NaN, ot = f.O ? C.dist(f.O, f.T) : NaN;
          const ob = f.O ? C.dist(f.O, f.B) : NaN, mt = C.dist(f.M, f.T);
          const all = [oa, ot, ob, mt];
          const tol = 1e-9 * Math.max(1, f.d);
          return {
            handlePosition: pt(f[h]), distanceAB: r6(f.d),
            lengths: { OA: r6(oa), OT: r6(ot), OB: r6(ob), MT: r6(mt) },
            holds: all.every((n) => Number.isFinite(n)) &&
              Math.max(...all) - Math.min(...all) <= tol &&
              Math.abs(ot - f.d / 2) <= tol,
            says: C.describe(f),
          };
        });
        return {
          handle: h, samples,
          allHold: samples.every((sample) => sample.holds),
          note: "The tangent at the touching point T is perpendicular to CD. Because the radii are chosen so the circles touch, O works out to be the midpoint of AB and OT = OA = OB = AB/2; the same number is the distance from that midpoint to T, which puts T on the circle with diameter AB.",
        };
      },
    },
    slide: {
      describe: "Drag one handle toward {x,y} exactly as the page does: the core clamps it, keeps A and B on their line and moves the other circle's centre so the two circles still touch. Dragging A or B clears the trace; dragging C or D while tracePoints is on adds the new T. Reports the figure before and after. " + INPUTS + ' "handle" is A, B, C or D and "to" is {x,y}.',
      args: '{"handle":"B","to":{"x":400,"y":458}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (typeof h !== "string" || !POINTS.includes(h as typeof POINTS[number])) {
          throw new Error('argument "handle" must be A, B, C or D');
        }
        const to = boardPoint(C, args.to, 'argument "to"');
        const moved = C.move(s, h, to);
        return {
          handle: h, requested: pt(to), placedAt: pt(moved[h as typeof POINTS[number]]),
          moved: C.dist(s[h as typeof POINTS[number]], moved[h as typeof POINTS[number]]) > 1e-9,
          before: report(C, s), after: report(C, moved),
        };
      },
    },
  };
}

/**
 * Check the saved inputs are a figure the page's own moves can produce, then
 * rebuild it with that core and measure it afresh. C and D may end up outside
 * the board: the core moves the other centre *after* clamping the dragged one.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent to Two Circles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent to Two Circles position must be an object");
  const allowed = [...POINTS, ...OPTIONS, "trace"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent to Two Circles position has an unknown field "${k}"`);
  }
  const C = core();
  const s = C.start();
  for (const k of POINTS) {
    const v = state[k];
    s[k] = k === "A" || k === "B" ? boardPoint(C, v, `saved ${k}`) : pointValue(v, `saved ${k}`);
  }
  // The page only changes A.x, B.x and the two centres' y coordinates, and it
  // always restores the applet's secondRadius relation after a drag.
  if (Math.abs(s.A.y - s.B.y) > 1e-6 || Math.abs(s.C.x - s.A.x) > 1e-6 || Math.abs(s.D.x - s.B.x) > 1e-6) {
    throw new Error("saved points are not on the page's vertical lines through A and B");
  }
  const d = C.dist(s.A, s.B);
  const signedA = s.A.y - s.C.y, signedB = s.B.y - s.D.y;
  const expectedB = C.secondRadius(signedA, d);
  if (Math.abs(signedB - expectedB) > 1e-6 * Math.max(1, Math.abs(expectedB))) {
    throw new Error(`saved centres do not make touching circles: second radius should be ${expectedB}, saved ${signedB}`);
  }
  for (const k of OPTIONS) {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be true or false`);
    s[k] = state[k] as boolean;
  }
  if (!Array.isArray(state.trace) || state.trace.length > 200) {
    throw new Error("saved trace must be an array of at most 200 points");
  }
  s.trace = state.trace.map((p, i) => pointValue(p, `saved trace[${i}]`));

  const opening = C.start();
  const openingPicture = POINTS.every((k) => C.dist(s[k], opening[k]) < 1e-6) &&
    !s.showHint && s.showNames && !s.tracePoints && s.trace.length === 0;
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(C, s),
    note: "The saved handles, options and trace were checked against the page's own clamp and radius relation, then rebuilt and measured with the same core the page draws from. " + C.describe(C.compute(s)),
  };
}
