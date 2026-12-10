/*
 * run_game_logic actions and saved-position reader for Vecten.
 *
 * The real core is vecten/vecten-core.js (global VectenCore), copied into
 * src/generated/cores/ at build time. Every number reported here comes from
 * it: compute() builds the outward squares and every derived point, errors()
 * and claims() test the page's six claims, and describe() gives the page's
 * own status line for the chosen mode. See _shared.ts for the module shape.
 *
 * The saved state is exactly the page's Track.state payload: the three
 * corners A, B, C as { x, y } points on the 360 by 280 board, a mode from
 * 0 (overview) to 4 (Property 4), the showNames and hint booleans, and a
 * rotation in degrees. The one idea behind the figure is the quarter turn
 * that carries each directed side to the outward offset of its square, so
 * joins such as A A_b and C C_b are equal and perpendicular.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
  mode: number;
  showNames: boolean;
  hint: boolean;
  rotateDeg: number;
};
type Figures = {
  A: Pt;
  B: Pt;
  C: Pt;
  Ca: Pt;
  Cb: Pt;
  Ab: Pt;
  Ac: Pt;
  Bc: Pt;
  Ba: Pt;
  Ta: Pt;
  Tb: Pt;
  Tc: Pt;
  Sa: Pt | null;
  Sb: Pt | null;
  Sc: Pt | null;
  Ma: Pt | null;
  Mb: Pt | null;
  Mc: Pt | null;
  Ha: Pt;
  Hb: Pt;
  Hc: Pt;
  V: Pt | null;
  rot1: Pt[];
  rot2: Pt[];
  mode: number;
  showNames: boolean;
  hint: boolean;
  rotateDeg: number;
};
type ErrorValues = {
  scale: number;
  p1Altitude: number;
  equalLen: number;
  equalDot: number;
  sLine: number;
  bisector: number;
  quad: number;
  chord: number;
  sBetween: number;
  centreOnLine: number;
  concur: number;
  centreLen: number;
  centreDot: number;
  formula: number;
};
type Claims = {
  altitudeMeet: boolean;
  equalPerpendicular: boolean;
  lineAndBisector: boolean;
  concurrentCentres: boolean;
  centreTriangle: boolean;
  lengthFormula: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  start(): State;
  compute(s: State): Figures;
  errors(f: Figures): ErrorValues | null;
  claims(f: Figures): Claims;
  describe(f: Figures): string;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  lineAngleDir(u: Pt, w: Pt): number;
  option(s: State, name: string, value: unknown): State;
  setRotate(s: State, deg: number): State;
};

const STATE_FIELDS = ["A", "B", "C", "mode", "showNames", "hint", "rotateDeg"] as const;
const RAD2DEG = 180 / Math.PI;

const core = (): Core =>
  (cores as unknown as Record<string, { VectenCore: Core }>)["vecten"].VectenCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const outPt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;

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

function boolValue(v: unknown, label: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${label} must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function modeValue(v: unknown, label: string): number {
  const m = numberValue(v, label);
  if (!Number.isInteger(m) || m < 0 || m > 4) throw new Error(`${label} must be an integer from 0 to 4`);
  return m;
}

function rotateValue(v: unknown, label: string): number {
  const d = numberValue(v, label);
  if (d < 0 || d > 90) throw new Error(`${label} must be from 0 to 90 degrees`);
  return d;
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

/**
 * Rebuild a core state from action arguments. Every field is optional:
 * A, B and C default to the opening triangle, mode to 0, the booleans to
 * false and rotateDeg to 0. An unknown argument is rejected rather than
 * silently ignored. The core's own option() and setRotate() set the mode,
 * flags and rotation, in that order, so the rotation survives.
 */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(STATE_FIELDS as readonly string[]).includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const base = C.start();
  const A = args.A === undefined ? { ...base.A } : pointValue(args.A, 'argument "A"');
  const B = args.B === undefined ? { ...base.B } : pointValue(args.B, 'argument "B"');
  const Cc = args.C === undefined ? { ...base.C } : pointValue(args.C, 'argument "C"');
  const mode = args.mode === undefined ? base.mode : modeValue(args.mode, 'argument "mode"');
  const showNames = args.showNames === undefined
    ? base.showNames : boolValue(args.showNames, 'argument "showNames"');
  const hint = args.hint === undefined ? base.hint : boolValue(args.hint, 'argument "hint"');
  const rotateDeg = args.rotateDeg === undefined
    ? base.rotateDeg : rotateValue(args.rotateDeg, 'argument "rotateDeg"');
  let s: State = { ...base, A, B, C: Cc };
  s = C.option(s, "mode", mode);
  s = C.option(s, "showNames", showNames);
  s = C.option(s, "hint", hint);
  s = C.setRotate(s, rotateDeg);
  return s;
}

/** Rebuild a core state from the exact fields the page saved, rejecting any drift in shape. */
function stateFromSaved(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved Vecten position must be an object");
  exactFields(state, STATE_FIELDS, "saved Vecten position");
  let s: State = {
    ...C.start(),
    A: savedPoint(state.A, 'saved Vecten position "A"'),
    B: savedPoint(state.B, 'saved Vecten position "B"'),
    C: savedPoint(state.C, 'saved Vecten position "C"'),
  };
  s = C.option(s, "mode", modeValue(state.mode, 'saved Vecten position "mode"'));
  s = C.option(s, "showNames", boolValue(state.showNames, 'saved Vecten position "showNames"'));
  s = C.option(s, "hint", boolValue(state.hint, 'saved Vecten position "hint"'));
  s = C.setRotate(s, rotateValue(state.rotateDeg, 'saved Vecten position "rotateDeg"'));
  return s;
}

/** What the core computes and claims for one rebuilt state. */
function figureReport(C: Core, s: State) {
  const f = C.compute(s);
  const claims = C.claims(f);
  const errs = C.errors(f);
  const sideAB = C.dist(f.A, f.B);
  const sideBC = C.dist(f.B, f.C);
  const sideCA = C.dist(f.C, f.A);
  const formulaLeft =
    C.dist(f.Ac, f.Bc) ** 2 + C.dist(f.Ba, f.Ca) ** 2 + C.dist(f.Ab, f.Cb) ** 2;
  const formulaRight = 3 * (sideAB ** 2 + sideBC ** 2 + sideCA ** 2);
  return {
    points: {
      outerCorners: {
        Ca: outPt(f.Ca), Cb: outPt(f.Cb), Ab: outPt(f.Ab),
        Ac: outPt(f.Ac), Bc: outPt(f.Bc), Ba: outPt(f.Ba),
      },
      squareCentres: { Ta: outPt(f.Ta), Tb: outPt(f.Tb), Tc: outPt(f.Tc) },
      sPoints: { Sa: outPt(f.Sa), Sb: outPt(f.Sb), Sc: outPt(f.Sc) },
      altitudeFeet: { Ha: outPt(f.Ha), Hb: outPt(f.Hb), Hc: outPt(f.Hc) },
      altitudeMeets: { Ma: outPt(f.Ma), Mb: outPt(f.Mb), Mc: outPt(f.Mc) },
      concurrencyPoint: outPt(f.V),
    },
    sideLengths: { AB: r6(sideAB), BC: r6(sideBC), CA: r6(sideCA) },
    lengthFormula: {
      left: r6(formulaLeft),
      right: r6(formulaRight),
      holds: claims.lengthFormula,
    },
    claims,
    errors: errs
      ? Object.fromEntries(Object.entries(errs).map(([k, v]) => [k, r6(v)]))
      : null,
    allSixHold: Object.values(claims).every(Boolean),
    degenerate: errs === null,
    description: C.describe(f),
  };
}

const FIGURE_NOTE =
  "Squares stand outward on AB, BC and CA. The core's six claims are that A A_b and B B_a meet on the C-altitude (and cyclically), that A A_b and C C_b are equal and perpendicular (and cyclically), that A_c C_a passes through S_b and bisects a pair of angles there, that A S_a, B S_b and C S_c concur through the square centres, that A T_a is equal and perpendicular to T_b T_c, and that A_c B_c^2 + B_a C_a^2 + A_b C_b^2 = 3(AB^2 + BC^2 + CA^2). The scaled errors are the sizes of those failures, so 0 means the claim holds exactly; errors is null for a degenerate (collinear or missing-meeting-point) triangle.";

export function actions(): GameActions {
  return {
    figure: {
      describe:
        "Build the outward squares on triangle ABC with the real VectenCore and measure the whole figure: outer corners, square centres, S points, altitude feet and meets, the concurrency point, side lengths, the length formula, the six claims and their scaled errors. A, B and C are optional {x, y} or [x, y] points defaulting to the opening triangle; mode is an integer 0 to 4, showNames and hint are booleans, and rotateDeg is 0 to 90.",
      args: '{ "A": {"x": 0, "y": 0}, "B": {"x": 4, "y": 0}, "C": {"x": 1, "y": 3}, "mode": 2 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        return {
          A: { ...s.A }, B: { ...s.B }, C: { ...s.C },
          mode: s.mode, showNames: s.showNames, hint: s.hint, rotateDeg: s.rotateDeg,
          ...figureReport(C, s),
          note: FIGURE_NOTE,
        };
      },
    },
    equal_perpendicular_pairs: {
      describe:
        "Measure the three join pairs A A_b against C C_b, B B_c against A A_c and C C_a against B B_a, showing each pair has the same length and a 90-degree angle between its lines. It also reports where the Property 2 rotated copy of C_b and C about B lands for rotateDeg (0 to 90, default 90) and how far the turned points are from A and A_b; the same optional A, B, C, mode, showNames and hint arguments as in figure are accepted.",
      args: '{ "mode": 2, "rotateDeg": 90 }',
      run: (args) => {
        const C = core();
        let s = stateFromArgs(C, args);
        if (args.rotateDeg === undefined) s = C.setRotate(s, 90);
        const f = C.compute(s);
        const pairs = ([
          ["A_Ab_vs_C_Cb", f.A, f.Ab, f.C, f.Cb],
          ["B_Bc_vs_A_Ac", f.B, f.Bc, f.A, f.Ac],
          ["C_Ca_vs_B_Ba", f.C, f.Ca, f.B, f.Ba],
        ] as const).map(([name, p, q, r, t]) => {
          const u = C.sub(q, p);
          const w = C.sub(t, r);
          const len1 = C.dist(p, q);
          const len2 = C.dist(r, t);
          const dot = C.dot(u, w);
          const angleDeg = C.lineAngleDir(u, w) * RAD2DEG;
          const scale = Math.max(1, len1, len2);
          return {
            name,
            firstLength: r6(len1),
            secondLength: r6(len2),
            lengthDifference: r6(Math.abs(len1 - len2)),
            dotProduct: r6(dot),
            normalisedDot: r6(dot / (len1 * len2 || 1)),
            angleBetweenLinesDeg: r6(angleDeg),
            equalAndPerpendicular:
              Math.abs(len1 - len2) <= 1e-6 * scale && Math.abs(angleDeg - 90) <= 1e-4,
          };
        });
        const turnedCb = f.rot2[0];
        const turnedC = f.rot2[1];
        const toA = turnedCb ? C.dist(turnedCb, f.A) : Infinity;
        const toAb = turnedC ? C.dist(turnedC, f.Ab) : Infinity;
        return {
          A: { ...s.A }, B: { ...s.B }, C: { ...s.C },
          mode: s.mode, showNames: s.showNames, hint: s.hint, rotateDeg: s.rotateDeg,
          pairs,
          allPairsEqualAndPerpendicular: pairs.every((p) => p.equalAndPerpendicular),
          rotatedCopy: {
            rotateDeg: s.rotateDeg,
            turnedCb: outPt(turnedCb),
            turnedC: outPt(turnedC),
            distanceTurnedCbToA: r6(toA),
            distanceTurnedCToAb: r6(toAb),
            landsOnAAndAb: toA <= 1e-6 && toAb <= 1e-6,
          },
          note:
            "A quarter turn about B in the outward direction carries C to A_b and C_b to A, which is why A A_b and C C_b are equal and perpendicular; the same turn at each corner gives the other two pairs. At a 90-degree rotation the core's turned copy of C_b and C lands on A and A_b exactly when the triangle is oriented the way the opening figure is; for the mirror orientation the copy turns the other way, so landsOnAAndAb is reported, not assumed.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that triangle with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Vecten state version ${stateVersion}`);
  }
  const C = core();
  const s = stateFromSaved(C, state);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: { ...s.A }, B: { ...s.B }, C: { ...s.C },
    mode: s.mode, showNames: s.showNames, hint: s.hint, rotateDeg: s.rotateDeg,
    kind: "demo",
    // What the core says about the same triangle.
    ...figureReport(C, s),
    note:
      "A demonstration with no win or loss: the three corners are rebuilt with the same core the page draws with, the outward squares are re-measured, and the six claims are re-tested. Dragging a corner or picking Property 1 to 4 changes only mode, the flags and rotateDeg, never whether the claims hold, unless the corners collapse into a line.",
  };
}
