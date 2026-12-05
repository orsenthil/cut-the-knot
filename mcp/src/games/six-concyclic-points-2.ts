/*
 * run_game_logic actions and saved-position reader for Six Concyclic Points II.
 *
 * The incircle (centre I) of ABC touches BC, CA, AB at D, E, F; the line
 * through A parallel to BC meets DF at Y and DE at Z; E', F' are the midpoints
 * of DZ and DY. A, E, F, I, E', F' lie on the nine-point circle of DYZ.
 *
 * Every point and circle comes from the page's real core
 * (six-concyclic-points-2/six-concyclic-points-2-core.js), copied into
 * src/generated/cores/ at build time; this file only measures what the core
 * built. A saved position is rebuilt from the corners and checkboxes alone:
 * the derived points the page also saves are not trusted. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Name = "A" | "B" | "C";
type Flag = "showNames" | "showPremises" | "showStatement1" | "showStatement2" | "showHint";
type State = Record<Name, Pt> & Record<Flag, boolean> & { moves: number; explored: boolean };
type Figure = {
  I: Pt; D: Pt; E: Pt; F: Pt; Y: Pt; Z: Pt; Ep: Pt; Fp: Pt; H: Pt;
  circle: Circle; incircle: Circle; flat: boolean; complete: boolean; spread: number;
  mergedE: boolean; mergedF: boolean; distinct: number;
};
type Core = {
  VIEW: { width: number; height: number }; NAMES: Name[]; OPTION_KEYS: Flag[]; EDGE: number;
  start(o?: Json): State;
  compute(s: Record<Name, Pt>): Figure;
  result(s: State): string | null;
  dist(a: Pt, b: Pt): number;
  midpoint(a: Pt, b: Pt): Pt;
  finite(p: unknown): boolean;
  nearestPoint(p: Pt, x: Pt, y: Pt): Pt;
};

const core = (): Core =>
  (cores as unknown as Record<string, { SixConcyclicPoints2Core: Core }>)["six-concyclic-points-2"]
    .SixConcyclicPoints2Core;

const SLACK = 1e-6; // rounding left by sliding the triangle against an edge
const SAME_SIDE = 1e-9;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: number): number | null =>
  !Number.isFinite(v) ? null
    : v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(2))
      : Number(v.toFixed(4));
const pt = (C: Core, p: Pt): Pt | null => C.finite(p) ? { x: num(p.x)!, y: num(p.y)! } : null;
const ring = (C: Core, c: Circle) =>
  C.finite(c) && Number.isFinite(c.r) ? { center: pt(C, c), radius: num(c.r) } : null;

/** A corner the page can hold: finite numbers, kept EDGE units inside the board. */
function corner(C: Core, v: unknown, label: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) { x = v[0]; y = v[1]; }
  else if (isPlain(v)) { x = v.x; y = v.y; }
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    throw new Error(`${label} must be [x, y] or { x, y } with finite numbers`);
  }
  const hiX = C.VIEW.width - C.EDGE, hiY = C.VIEW.height - C.EDGE;
  if (x < C.EDGE - SLACK || x > hiX + SLACK || y < C.EDGE - SLACK || y > hiY + SLACK) {
    throw new Error(`${label} must keep x in ${C.EDGE}..${hiX} and y in ${C.EDGE}..${hiY}, as the page does`);
  }
  return { x, y };
}

/** Corners for an action: any omitted one keeps the applet's opening place. */
function triangleFrom(C: Core, args: Json): Record<Name, Pt> {
  if (!isPlain(args)) throw new Error("arguments must be an object with optional A, B and C");
  const o = C.start();
  const read = (n: Name): Pt => args[n] === undefined ? o[n] : corner(C, args[n], `argument "${n}"`);
  return { A: read("A"), B: read("B"), C: read("C") };
}

const sidesOf = (C: Core, t: Record<Name, Pt>) =>
  ({ AB: C.dist(t.A, t.B), BC: C.dist(t.B, t.C), CA: C.dist(t.C, t.A) });

/** The angle at v between the directions to p and q, in degrees. */
function angle(v: Pt, p: Pt, q: Pt): number {
  const ux = p.x - v.x, uy = p.y - v.y, wx = q.x - v.x, wy = q.y - v.y;
  return Math.atan2(Math.abs(ux * wy - uy * wx), ux * wx + uy * wy) * 180 / Math.PI;
}

function missing(C: Core, d: Figure): string[] {
  const out: string[] = [];
  if (!C.finite(d.I)) out.push("the incentre I");
  if (!C.finite(d.Y) || !C.finite(d.Z)) out.push("Y and Z (and so E' and F')");
  if (!C.finite(d.H)) out.push("Ha");
  if (!C.finite(d.incircle)) out.push("the incircle");
  if (!C.finite(d.circle)) out.push("the circle through A, E', F'");
  return out;
}

const FLAT_NOTE = "The corners are in one line, on top of each other, or very nearly so (a side or height under one board unit): the page builds no figure here. Move a corner away.";
const thinNote = (C: Core, d: Figure): string =>
  `This triangle is so thin or small that the applet's arithmetic (it gives up when two lines have a determinant under 1) cannot produce ${missing(C, d).join(", ") || "part of the figure"}. Make the triangle fatter.`;

function mergeNote(C: Core, t: Record<Name, Pt>, d: Figure): string {
  const s = sidesOf(C, t);
  const eExact = Math.abs(s.AB - s.BC) < SAME_SIDE, fExact = Math.abs(s.CA - s.BC) < SAME_SIDE;
  if (eExact && fExact) return "The triangle is equilateral, so E coincides with E' and F with F': the six names mark only four different places.";
  const parts: string[] = [];
  if (d.mergedE) parts.push(eExact ? "AB = BC, so E coincides with E'." : "E and E' are within one board unit of each other (they coincide exactly only when AB = BC).");
  if (d.mergedF) parts.push(fExact ? "AC = BC, so F coincides with F'." : "F and F' are within one board unit of each other (they coincide exactly only when AC = BC).");
  return parts.join(" ") || "E is apart from E' and F is apart from F' here. They are not always six different places: E = E' when AB = BC and F = F' when AC = BC.";
}

/** The six points against the circle the core drew through A, E', F'. */
function sixReading(C: Core, t: Record<Name, Pt>, d: Figure) {
  const six = { A: t.A, E: d.E, F: d.F, I: d.I, "E'": d.Ep, "F'": d.Fp };
  const drawn = !d.flat && C.finite(d.circle);
  return {
    points: Object.fromEntries(Object.entries(six).map(([k, p]) => [k, d.flat ? null : pt(C, p)])),
    circle: drawn ? ring(C, d.circle) : null,
    offCircle: drawn ? Object.fromEntries(Object.entries(six).map(([k, p]) =>
      [k, C.finite(p) ? num(Math.abs(C.dist(p, d.circle) - d.circle.r)) : null])) : null,
    largestGap: drawn ? num(d.spread) : null,
    aiIsDiameter: drawn && C.finite(d.I) ? {
      AI: num(C.dist(t.A, d.I)), twiceRadius: num(2 * d.circle.r),
      centreToMidpointOfAI: num(C.dist(d.circle, C.midpoint(t.A, d.I))),
    } : null,
    mergedE: d.mergedE, mergedF: d.mergedF,
    distinctAfterTheseMerges: d.complete ? d.distinct : null,
  };
}

export function actions(): GameActions {
  return {
    six_points: {
      describe: "Build the figure for triangle ABC (each corner [x, y] or { x, y } on the page's 500 x 418 board, x 10..490, y 10..408, y down; omitted corners keep the opening triangle) and measure how far A, E, F, I, E', F' are from the circle the core draws through A, E', F'. Also reports that AI is its diameter and whether E meets E' or F meets F'.",
      args: '{"A":[255,139],"B":[166,365],"C":[333,358]}',
      run: (args) => {
        const C = core(), t = triangleFrom(C, args), d = C.compute(t);
        return {
          triangle: t, flat: d.flat, complete: d.complete,
          D: d.flat ? null : pt(C, d.D), ...sixReading(C, t, d),
          note: d.flat ? FLAT_NOTE : !d.complete ? thinNote(C, d) : mergeNote(C, t, d),
        };
      },
    },
    equal_lengths: {
      describe: "Measure the lengths behind the proof: AY, AZ, AE, AF against (AB + AC - BC) / 2, and the equal angles EDC, EZA, DEC, AEZ (and FDB, DFB, AYF, AFY) in degrees. Same corner arguments as six_points.",
      args: '{"A":[200,80],"B":[80,350],"C":[430,340]}',
      run: (args) => {
        const C = core(), t = triangleFrom(C, args), d = C.compute(t);
        if (d.flat || !d.complete) return { triangle: t, flat: d.flat, complete: d.complete, note: d.flat ? FLAT_NOTE : thinNote(C, d) };
        const s = sidesOf(C, t);
        return {
          triangle: t, flat: false, complete: true,
          sides: { AB: num(s.AB), BC: num(s.BC), CA: num(s.CA) },
          tangentFromA: num((s.AB + s.CA - s.BC) / 2),
          lengths: { AY: num(C.dist(t.A, d.Y)), AZ: num(C.dist(t.A, d.Z)), AE: num(C.dist(t.A, d.E)), AF: num(C.dist(t.A, d.F)) },
          anglesAtEDegrees: { EDC: num(angle(d.D, d.E, t.C)), EZA: num(angle(d.Z, d.E, t.A)), DEC: num(angle(d.E, d.D, t.C)), AEZ: num(angle(d.E, t.A, d.Z)) },
          anglesAtFDegrees: { FDB: num(angle(d.D, d.F, t.B)), DFB: num(angle(d.F, d.D, t.B)), AYF: num(angle(d.Y, t.A, d.F)), AFY: num(angle(d.F, t.A, d.Y)) },
          note: "YZ is parallel to BC and the two tangents from C are equal, so triangle AEZ is isosceles: AE = AZ. Likewise AF = AY, and the two tangents from A give AE = AF.",
        };
      },
    },
    nine_point_circle: {
      describe: "Look at triangle DYZ: the right angles YEZ and YFZ, where its heights meet (Ha), whether I is halfway from D to Ha, its three angles, and the distances of all nine nine-point-circle points from the core's circle. Same corner arguments as six_points.",
      args: '{"A":[250,100],"B":[100,360],"C":[400,360]}',
      run: (args) => {
        const C = core(), t = triangleFrom(C, args), d = C.compute(t);
        if (d.flat || !d.complete) return { triangle: t, flat: d.flat, complete: d.complete, note: d.flat ? FLAT_NOTE : thinNote(C, d) };
        const nine: Record<string, Pt> = {
          "midpoint of YZ (A)": t.A, "midpoint of DZ (E')": d.Ep, "midpoint of DY (F')": d.Fp,
          "foot from Y (E)": d.E, "foot from Z (F)": d.F, "foot from D": C.nearestPoint(d.D, d.Y, d.Z),
          "midpoint of DHa (I)": C.midpoint(d.D, d.H), "midpoint of YHa": C.midpoint(d.Y, d.H), "midpoint of ZHa": C.midpoint(d.Z, d.H),
        };
        return {
          triangle: t, flat: false, complete: true,
          DYZ: { D: pt(C, d.D), Y: pt(C, d.Y), Z: pt(C, d.Z) }, Ha: pt(C, d.H),
          rightAnglesDegrees: { YEZ: num(angle(d.E, d.Y, d.Z)), YFZ: num(angle(d.F, d.Y, d.Z)) },
          DI: num(C.dist(d.D, d.I)), IHa: num(C.dist(d.I, d.H)),
          midpointOfDHaToI: num(C.dist(C.midpoint(d.D, d.H), d.I)),
          anglesOfDYZDegrees: { D: num(angle(d.D, d.Y, d.Z)), Y: num(angle(d.Y, d.D, d.Z)), Z: num(angle(d.Z, d.D, d.Y)) },
          circle: ring(C, d.circle),
          ninePointsOffCircle: Object.fromEntries(Object.entries(nine).map(([k, p]) => [k, num(Math.abs(C.dist(p, d.circle) - d.circle.r))])),
          note: "YE and ZF are heights of DYZ, meeting at Ha; DHa is the third, perpendicular to YZ and so to BC. The line EHa meets the incircle again at the point opposite D, which lies on line DI, so that point is Ha and DI = IHa. (The right angle DEHa alone would not put Ha on the incircle.) DYZ is always acute: each of its angles is 90 degrees less half an angle of ABC.",
        };
      },
    },
  };
}

/** Rebuild the saved picture from its corners and checkboxes with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Six Concyclic Points II state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Six Concyclic Points II position must be an object");
  const C = core();
  const t = { A: corner(C, state.A, "saved A"), B: corner(C, state.B, "saved B"), C: corner(C, state.C, "saved C") };
  if (Array.isArray(state.A) || Array.isArray(state.B) || Array.isArray(state.C)) throw new Error("saved corners must be { x, y }");
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  const flags = Object.fromEntries(C.OPTION_KEYS.map((k) => [k, flag(k)])) as Record<Flag, boolean>;
  const explored = flag("explored");
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isSafeInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (moves > 0 && !explored) throw new Error("a saved position with moves must be marked explored");
  if (moves === 0) {
    // Only a new or a reset picture has made no move.
    const o = C.start();
    if (C.OPTION_KEYS.some((k) => flags[k]) || C.NAMES.some((n) => t[n].x !== o[n].x || t[n].y !== o[n].y)) {
      throw new Error("with no moves the saved picture must be the opening one");
    }
  }

  const d = C.compute(t);
  const s = sidesOf(C, t);
  const marked: Record<string, Pt> = { D: d.D, E: d.E, F: d.F, Y: d.Y, Z: d.Z, "E'": d.Ep, "F'": d.Fp, Ha: d.H, I: d.I };
  const offBoard = d.flat ? [] : Object.entries(marked)
    .filter(([, p]) => C.finite(p) && (p.x < 0 || p.y < 0 || p.x > C.VIEW.width || p.y > C.VIEW.height))
    .map(([k]) => k);
  const hidden: string[] = [];
  if (!flags.showStatement1) hidden.push("Statement 1 (the green circle, E' and F')");
  if (!flags.showStatement2) hidden.push("Statement 2 (the heights of DYZ, Ha and I)");

  return {
    stateVersion, board: C.VIEW, triangle: t,
    sides: { AB: num(s.AB), BC: num(s.BC), CA: num(s.CA) },
    boxes: flags, moves, explored, result: explored ? "done" : null,
    flat: d.flat, complete: d.complete,
    points: Object.fromEntries(Object.entries(marked).map(([k, p]) => [k, d.flat ? null : pt(C, p)])),
    incircle: d.flat ? null : ring(C, d.incircle),
    sixPoints: sixReading(C, t, d),
    offBoard, notShown: hidden,
    note: (d.flat ? FLAT_NOTE : !d.complete ? thinNote(C, d) : `A, E, F, I, E' and F' lie on one circle, the nine-point circle of triangle DYZ. ${mergeNote(C, t, d)}`) +
      " This is a picture to explore, with no win or loss.",
  };
}
