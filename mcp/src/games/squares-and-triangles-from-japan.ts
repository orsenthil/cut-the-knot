/*
 * Actions and saved-position reader for Squares And Triangles From Japan, a
 * sangaku picture of five squares. Every point and area comes from the page's
 * core (copied into src/generated at build time). See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Handle = "P" | "Q" | "R";
type State = {
  handles: Record<Handle, P>; order: Handle[];
  names: boolean; hint: boolean; explored: boolean; moves: number;
};
type Figure = Record<"A" | "B" | "C" | "X" | "Y" | "D" | "E" | "H" | "I" | "K" | "R" | "M" | "N" | "S" | "F" | "G" | "J" | "L", P> &
  { order: Handle[]; a: number; b: number; wellFormed: boolean };
type AreaName = "KMN" | "BEKH" | "DIK" | "DXYIK" | "DXYI" | "JMNL" | "JKM" | "KLN" | "ABE" | "DEK" | "BCH" | "KHI";
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; BASE_MAX: number; F_LABEL_GAP: number;
  HANDLES: Handle[]; START: Record<Handle, P>;
  start(o?: Json): State; move(s: State, m: Json): State | null;
  compute(s: State): Figure; areas(g: Figure): Record<AreaName, number>;
  namesShown(g: Figure, hint: boolean): string[];
  extent(xs: number[]): { left: number; right: number; height: number };
  roomFor(xs: number[]): boolean; fit(s: State, name: Handle, want: P): P;
  describe(s: State): string; distance(p: P, q: P): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquaresAndTrianglesFromJapanCore: Core }>)["squares-and-triangles-from-japan"]
    .SquaresAndTrianglesFromJapanCore;

const EPS = 1e-6;
const LETTERS = ["A", "B", "C"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const rp = (p: P) => ({ x: r6(p.x), y: r6(p.y) });
const same = (u: number, v: number): boolean => Math.abs(u - v) <= EPS * Math.max(1, Math.abs(v));

function finiteNumber(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${label} must be a finite number`);
  return v;
}
function point(v: unknown, label: string): P {
  if (!isPlain(v)) throw new Error(`${label} must be {x, y}`);
  return { x: finiteNumber(v.x, `${label}.x`), y: finiteNumber(v.y, `${label}.y`) };
}

/** A level picture with AB = a and BC = b, centred, on the opening line or just low enough to fit. */
function fromSides(C: Core, args: Json): State {
  const a = finiteNumber(args.a, '"a"'), b = finiteNumber(args.b, '"b"');
  if (a < 0 || b < 0) throw new Error('"a" and "b" are lengths and cannot be negative');
  const left = C.WIDTH / 2 - (a + b) / 2;
  const xs = [left, left + a, left + a + b];
  const top = C.MARGIN + C.extent(xs).height;
  if (!C.roomFor(xs)) throw new Error(`a = ${a}, b = ${b} is too big: the squares would not fit on the ${C.WIDTH} x ${C.HEIGHT} board`);
  const y = Math.max(top, C.START.P.y);
  return C.start({ P: { x: xs[0], y }, Q: { x: xs[1], y }, R: { x: xs[2], y } });
}
/** The figure for given side lengths, refused when too small for the page's construction to find K. */
function figureFor(C: Core, args: Json) {
  const s = fromSides(C, args), g = C.compute(s);
  if (!g.wellFormed) throw new Error('"a" and "b" are both (nearly) zero: every square has shrunk to nothing, so there is no figure to measure');
  return { s, g, areas: C.areas(g) };
}

function summary(C: Core, s: State) {
  const g = C.compute(s);
  const letters = { A: rp(g.A), B: rp(g.B), C: rp(g.C) };
  const sides = { a_AB: r6(g.a), b_BC: r6(g.b) };
  if (!g.wellFormed) {
    return { points: letters, sides, collapsed: true, corners: null, areaKMN: null, areaBEKH: null, aSquaredPlusBSquared: r6(g.a * g.a + g.b * g.b), areasEqual: null };
  }
  const q = C.areas(g);
  return {
    points: letters, sides, collapsed: false,
    corners: { D: rp(g.D), E: rp(g.E), H: rp(g.H), I: rp(g.I), K: rp(g.K), M: rp(g.M), N: rp(g.N) },
    areaKMN: r6(q.KMN), areaBEKH: r6(q.BEKH), aSquaredPlusBSquared: r6(g.a * g.a + g.b * g.b),
    areasEqual: same(q.KMN, q.BEKH),
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the five squares from the side lengths a = AB and b = BC (board units) and measure triangle KMN and square BEKH with the page's core. Board coordinates have y pointing down.",
      args: '{"a":60,"b":40}',
      run: (args) => {
        const C = core(), { s } = figureFor(C, args);
        return { ...summary(C, s), note: C.describe(s) };
      },
    },
    first_proof: {
      describe: "Measure the page's hint figure (points F, G, J, L) for side lengths a = AB and b = BC: the segment lengths, and KMN as the trapezoid JMNL less the corner triangles JKM and KLN.",
      args: '{"a":60,"b":40}',
      run: (args) => {
        const C = core(), { g, areas: q } = figureFor(C, args), d = (u: P, v: P) => r6(C.distance(u, v));
        return {
          sides: { a_AB: r6(g.a), b_BC: r6(g.b) },
          hintPoints: { F: rp(g.F), G: rp(g.G), J: rp(g.J), L: rp(g.L) },
          lengths: { EF: d(g.E, g.F), GK: d(g.G, g.K), FK: d(g.F, g.K), GH: d(g.G, g.H), DF: d(g.D, g.F), GI: d(g.G, g.I),
            JK: d(g.J, g.K), JM: d(g.J, g.M), KL: d(g.K, g.L), LN: d(g.L, g.N) },
          areas: { JMNL: r6(q.JMNL), JKM: r6(q.JKM), KLN: r6(q.KLN), JMNLLessBoth: r6(q.JMNL - q.JKM - q.KLN), KMN: r6(q.KMN), BEKH: r6(q.BEKH) },
          labelFShown: C.namesShown(g, true).includes("F"),
          note: "EF = GK = b, FK = GH = a, DF = 2b, GI = 2a, JK = a, JM = 2b, KL = b, LN = 2a. So KMN = (a+b)(2a+2b)/2 - ab - ab = a^2 + b^2. The original cut-the-knot page has a and b exchanged in these lengths, which is right only when a = b.",
        };
      },
    },
    second_proof: {
      describe: "Measure the areas of the second proof (draw the line DI) for side lengths a = AB and b = BC: the four thin triangles ABE, DEK, BCH, KHI, the triangle DIK, and the pentagon DXYIK less the trapezoid DXYI.",
      args: '{"a":60,"b":40}',
      run: (args) => {
        const C = core(), { g, areas: q } = figureFor(C, args);
        return {
          sides: { a_AB: r6(g.a), b_BC: r6(g.b) }, halfAB: r6(g.a * g.b / 2),
          thinTriangles: { ABE: r6(q.ABE), DEK: r6(q.DEK), BCH: r6(q.BCH), KHI: r6(q.KHI) },
          areas: { DXYIK: r6(q.DXYIK), DXYI: r6(q.DXYI), pentagonLessTrapezoid: r6(q.DXYIK - q.DXYI), DIK: r6(q.DIK), KMN: r6(q.KMN), BEKH: r6(q.BEKH) },
          note: "Each thin triangle has area ab/2, and KMN matches DIK. The pentagon DXYIK is three squares and four thin triangles; taking away the trapezoid DXYI leaves DIK = a^2 + b^2.",
        };
      },
    },
    drag: {
      describe: "Drag point A, B or C of the opening picture (or of the level picture with side lengths a and b, if both are given) towards a board position, as the page does: the other two take its height and the point stops where the squares would leave the board. Letters are reassigned left to right.",
      args: '{"point":"C","to":{"x":250,"y":375}}',
      run: (args) => {
        const C = core();
        const s = args.a === undefined && args.b === undefined ? C.start() : fromSides(C, args);
        const letter = LETTERS.indexOf(args.point as (typeof LETTERS)[number]);
        if (letter < 0) throw new Error('"point" must be "A", "B" or "C"');
        const handle = C.compute(s).order[letter];
        const landed = C.fit(s, handle, point(args.to, '"to"'));
        const old = s.handles[handle], changed = landed.x !== old.x || landed.y !== old.y;
        const next = changed ? C.move(s, { type: "point", name: handle, point: landed }) : s;
        if (!next) throw new Error("the core refused that drag");
        const now = LETTERS[C.compute(next).order.indexOf(handle)];
        return { dragged: args.point, landedAt: rp(landed), changed, draggedPointIsNow: now, ...summary(C, next), note: C.describe(next) };
      },
    },
  };
}

/** Check that a saved state is one the page can reach, and copy it. */
function readState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved position must be an object");
  if (!isPlain(state.handles)) throw new Error("saved handles must be an object");
  const raw = state.handles;
  const handles = { P: point(raw.P, "saved handles.P"), Q: point(raw.Q, "saved handles.Q"), R: point(raw.R, "saved handles.R") };
  const y = handles.P.y;
  if (handles.Q.y !== y || handles.R.y !== y) throw new Error("saved points must stand on one level line");
  const xs = C.HANDLES.map((n) => handles[n].x);
  if (!C.roomFor(xs)) throw new Error("saved points would put the squares off the board");
  if (y < C.MARGIN + C.extent(xs).height - EPS || y > C.BASE_MAX + EPS) throw new Error("saved line is higher or lower than the page allows");
  const list = state.order;
  if (!Array.isArray(list) || list.length !== 3) throw new Error("saved order must list three points");
  const order: Handle[] = [];
  for (let i = 0; i < 3; i++) {
    const n = list[i] as Handle;
    if (!C.HANDLES.includes(n) || order.includes(n)) throw new Error("saved order must name P, Q and R once each");
    if (i && handles[order[i - 1]].x > handles[n].x) throw new Error("saved order must read left to right");
    order.push(n);
  }
  for (const k of ["names", "hint", "explored"]) if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
  const moves = finiteNumber(state.moves, "saved moves");
  if (!Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a non-negative whole number");
  const s: State = { handles, order, names: state.names as boolean, hint: state.hint as boolean, explored: state.explored as boolean, moves };
  if (s.explored !== moves > 0) throw new Error("saved explored flag does not match the move count");
  if (moves === 0) {
    const fresh = C.start();
    if (s.names || s.hint || order.join() !== fresh.order.join() || C.HANDLES.some((n) => !same(handles[n].x, fresh.handles[n].x) || !same(y, fresh.handles[n].y))) {
      throw new Error("a saved picture with no moves must be the opening picture");
    }
  }
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Squares And Triangles From Japan state version ${stateVersion}`);
  const C = core(), s = readState(C, state), g = C.compute(s), fresh = C.start();
  const together = [["A", "B", g.a], ["B", "C", g.b]].filter((t) => (t[2] as number) < 1e-9).map((t) => `${t[0]}${t[1]}`);
  const collapsedApart = !g.wellFormed && together.length < 2;
  const note = collapsedApart
    ? "The three points are within a hundredth of a unit of each other, too close for the page to draw any square. Drag a point sideways."
    : C.describe(s);
  return {
    stateVersion, moves: s.moves, explored: s.explored, showNames: s.names, showHint: s.hint,
    openingPicture: C.HANDLES.every((n) => same(s.handles[n].x, fresh.handles[n].x) && same(s.handles[n].y, fresh.handles[n].y)),
    lineHeight: r6(s.handles.P.y),
    ...summary(C, s),
    pointsTogether: together,
    namesOnScreen: s.names && g.wellFormed ? C.namesShown(g, s.hint) : [],
    note,
  };
}
