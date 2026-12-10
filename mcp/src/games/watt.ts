/*
 * run_game_logic actions and saved-position reader for Watt's linkage.
 *
 * The real core is watt/watt-core.js (global WattCore), copied into
 * src/generated/cores/ at build time. Every number reported here comes from
 * it: configure() rebuilds a linkage from its points, distances() measures
 * the rods, findC() puts C at its fraction of BD, and move() drags a point
 * the way the page does. See _shared.ts for the module shape.
 *
 * The saved state is exactly the page's Track.state payload: the five
 * points A, B, C, D and E as { x, y } points on the 600 by 480 board,
 * fraction = BC/BD along the middle rod, and rods = the saved AB, BD and
 * DE lengths. A rod never changes length while the linkage swings, so B
 * rides a circle round pivot A, D rides a circle round pivot E, and
 * dragging one hinge forces the other to a meeting point of two circles.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };

type CoreState = {
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  E: Pt;
  AB: number;
  BC: number;
  BD: number;
  DE: number;
  BCD: number;
  showNames: boolean;
  trace: boolean;
  setPoints: boolean;
  tracePoints: Pt[];
  explored: boolean;
  message: string;
};

type Core = {
  WIDTH: number;
  HEIGHT: number;
  start(options?: CoreOptions): CoreState;
  configure(options?: CoreOptions): CoreState;
  move(s: CoreState, m: { type: string; which?: string; point?: Pt }): CoreState | null;
  distances(s: CoreState): { AB: number; BC: number; BD: number; DE: number };
  findC(s: CoreState): Pt;
  result(s: CoreState): string | null;
};

type CoreOptions = {
  A?: Pt;
  B?: Pt;
  C?: Pt;
  D?: Pt;
  E?: Pt;
  BCD?: number;
};

const LINKAGE_FIELDS = ["A", "B", "C", "D", "E", "fraction"] as const;
const SAVED_FIELDS = ["A", "B", "C", "D", "E", "fraction", "rods"] as const;
const SAVED_ROD_FIELDS = ["AB", "BD", "DE"] as const;
const POINT_NAMES = ["A", "B", "C", "D", "E"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { WattCore: Core }>)["watt"].WattCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a: number, b: number): boolean =>
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  }
  for (const k of allowed) {
    if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
  }
}

function numberValue(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** An action point: { x, y } or [x, y], with finite coordinates. */
function pointValue(v: unknown, label: string): Pt {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
    return { x: numberValue(v[0], `${label}[0]`), y: numberValue(v[1], `${label}[1]`) };
  }
  if (isPlain(v)) {
    for (const k of Object.keys(v)) {
      if (k !== "x" && k !== "y") throw new Error(`${label} has an unknown field "${k}"`);
    }
    if (!("x" in v)) throw new Error(`${label} is missing "x"`);
    if (!("y" in v)) throw new Error(`${label} is missing "y"`);
    return { x: numberValue(v.x, `${label} x`), y: numberValue(v.y, `${label} y`) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
}

/** A saved point: exactly the { x, y } object the page saves with Track.state. */
function savedPoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an { x, y } point, got ${JSON.stringify(v)}`);
  exactFields(v, ["x", "y"], label);
  return { x: numberValue(v.x, `${label} x`), y: numberValue(v.y, `${label} y`) };
}

function fractionValue(v: unknown, label: string): number {
  const f = numberValue(v, label);
  if (f < 0 || f > 1) throw new Error(`${label} must be from 0 to 1, got ${f}`);
  return f;
}

function whichValue(v: unknown): string {
  if (typeof v !== "string" || !(POINT_NAMES as readonly string[]).includes(v)) {
    throw new Error(`argument "which" must be one of "A", "B", "C", "D" or "E", got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A linkage with a zero-length outer or middle rod cannot swing or be measured. */
function checkUsable(s: CoreState, label: string): void {
  if (!(s.AB > 0)) throw new Error(`${label} is degenerate: rod AB has length ${s.AB}`);
  if (!(s.BD > 0)) throw new Error(`${label} is degenerate: rod BD has length ${s.BD}`);
  if (!(s.DE > 0)) throw new Error(`${label} is degenerate: rod DE has length ${s.DE}`);
}

/**
 * Rebuild a core state from action arguments. Every linkage field is
 * optional: A, B, D and E default to the opening picture, C follows at
 * `fraction` of BD (default 0.5), and giving C without a fraction lets the
 * core take the fraction from C. An unknown argument is rejected rather
 * than silently ignored.
 */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[]): CoreState {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = [...LINKAGE_FIELDS, ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const options: CoreOptions = {};
  for (const name of ["A", "B", "C", "D", "E"] as const) {
    if (args[name] !== undefined) options[name] = pointValue(args[name], `argument "${name}"`);
  }
  if (args.fraction !== undefined) {
    options.BCD = fractionValue(args.fraction, 'argument "fraction"');
  }
  const s = C.configure(options);
  checkUsable(s, "linkage");
  return s;
}

/** What the core measures for one rebuilt linkage. */
function linkageReport(C: Core, s: CoreState) {
  const rods = C.distances(s);
  const atFraction = C.findC(s);
  const offset = dist(s.C, atFraction);
  const pivotDistanceAE = dist(s.A, s.E);
  const waistPivotDistanceAE = rods.AB + rods.DE - rods.BD;
  const outerRodsEqual = close(rods.AB, rods.DE);
  const cIsMidpoint = close(s.BCD, 0.5);
  return {
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), E: pt(s.E) },
    rods: { AB: r6(rods.AB), BC: r6(rods.BC), BD: r6(rods.BD), DE: r6(rods.DE) },
    fraction: r6(s.BCD),
    fractionFromRodLengths: r6(rods.BC / rods.BD),
    cOffsetFromFractionPoint: r6(offset),
    cOnMiddleRodAtFraction: close(offset, 0),
    outerRodsEqual,
    cIsMidpoint,
    pivotDistanceAE: r6(pivotDistanceAE),
    waist: {
      applies: outerRodsEqual && cIsMidpoint,
      pivotDistanceAE: r6(pivotDistanceAE),
      waistPivotDistanceAE: r6(waistPivotDistanceAE),
      difference: r6(pivotDistanceAE - waistPivotDistanceAE),
      atWaist: outerRodsEqual && cIsMidpoint && close(pivotDistanceAE, waistPivotDistanceAE),
    },
  };
}

const WAIST_NOTE =
  "The waist condition is the page's symmetric case: equal outer rods AB = DE = L, C the midpoint of BD, and AE = 2L - BD = AB + DE - BD. There the traced curve crosses itself at the centre and hugs a straight line quadratically; outside that case waistPivotDistanceAE is still reported, but atWaist is only claimed when the symmetric assumptions hold and the pivot distance matches it.";

export function actions(): GameActions {
  return {
    inspect_linkage: {
      describe:
        "Build Watt's linkage from points A, B, D and E (and optionally C or a fraction BC/BD, default 0.5) using the real WattCore. It reports the rod lengths AB, BC, BD and DE, where C sits on BD, the pivot distance AE, and whether AE equals AB+DE-BD, the page's symmetric waist condition.",
      args: '{ "A": {"x": 180, "y": 240}, "B": {"x": 360, "y": 240}, "D": {"x": 240, "y": 240}, "E": {"x": 420, "y": 240}, "fraction": 0.5 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, []);
        const report = linkageReport(C, s);
        return {
          ...report,
          note: WAIST_NOTE,
        };
      },
    },
    drag_point: {
      describe:
        "Drag one point A, B, C, D or E of Watt's linkage to a target {x, y} through the real WattCore, with the other points defaulting to the opening picture. Swinging B or D keeps the rod lengths fixed and finds the other hinge at the meeting of two circles, and the action returns reachable:false when those circles do not meet.",
      args: '{ "which": "B", "point": {"x": 340, "y": 260} }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["which", "point"]);
        if (args.which === undefined) throw new Error('missing required argument "which"');
        if (args.point === undefined) throw new Error('missing required argument "point"');
        const which = whichValue(args.which);
        const target = pointValue(args.point, 'argument "point"');
        const next = C.move(s, { type: "point", which, point: target });
        if (!next) {
          return {
            reachable: false,
            which,
            target: pt(target),
            ...linkageReport(C, s),
            why:
              which === "B"
                ? "Swinging B needs D to be BD from the new B and DE from E at once; those two circles do not meet, so the rods cannot reach that spot."
                : which === "D"
                  ? "Swinging D needs B to be BD from the new D and AB from A at once; those two circles do not meet, so the rods cannot reach that spot."
                  : "The rods cannot reach that spot from this linkage.",
          };
        }
        checkUsable(next, "linkage after the drag");
        return {
          reachable: true,
          which,
          target: pt(target),
          ...linkageReport(C, next),
          message: next.message,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that linkage with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Watt state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Watt position must be an object");
  exactFields(state, SAVED_FIELDS, "saved Watt position");
  if (!isPlain(state.rods)) {
    throw new Error(`saved Watt position "rods" must be an object, got ${JSON.stringify(state.rods)}`);
  }
  exactFields(state.rods, SAVED_ROD_FIELDS, 'saved Watt position "rods"');
  const savedRods = {
    AB: numberValue(state.rods.AB, 'saved Watt position "rods.AB"'),
    BD: numberValue(state.rods.BD, 'saved Watt position "rods.BD"'),
    DE: numberValue(state.rods.DE, 'saved Watt position "rods.DE"'),
  };
  const fraction = numberValue(state.fraction, 'saved Watt position "fraction"');
  if (fraction < 0) throw new Error(`saved Watt position "fraction" must be at least 0, got ${fraction}`);

  const C = core();
  const s = C.configure({
    A: savedPoint(state.A, 'saved Watt position "A"'),
    B: savedPoint(state.B, 'saved Watt position "B"'),
    C: savedPoint(state.C, 'saved Watt position "C"'),
    D: savedPoint(state.D, 'saved Watt position "D"'),
    E: savedPoint(state.E, 'saved Watt position "E"'),
    BCD: fraction,
  });
  checkUsable(s, "saved Watt position");
  const report = linkageReport(C, s);
  const savedRodsMatchCore =
    close(savedRods.AB, report.rods.AB) && close(savedRods.BD, report.rods.BD) && close(savedRods.DE, report.rods.DE);

  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), E: pt(s.E),
    fraction: r6(fraction),
    rods: { AB: r6(savedRods.AB), BD: r6(savedRods.BD), DE: r6(savedRods.DE) },
    // What the core says about the same linkage.
    points: report.points,
    coreRods: report.rods,
    fractionFromRodLengths: report.fractionFromRodLengths,
    savedRodsMatchCore,
    cOffsetFromFractionPoint: report.cOffsetFromFractionPoint,
    cOnMiddleRodAtFraction: report.cOnMiddleRodAtFraction,
    pivotDistanceAE: report.pivotDistanceAE,
    waistPivotDistanceAE: report.waist.waistPivotDistanceAE,
    pivotDistanceMinusWaistPivotDistance: report.waist.difference,
    outerRodsEqual: close(report.rods.AB, report.rods.DE),
    cIsMidpoint: close(fraction, 0.5),
    atSymmetricWaist: report.waist.atWaist,
    note:
      "A demonstration with no win or loss: the five points are rebuilt with the same core the page draws with, the rod lengths are re-measured from the points (so they can differ from the saved rods if a pivot was moved in Set points mode), and C is checked against the point at the saved fraction of BD. " +
      WAIST_NOTE,
  };
}
