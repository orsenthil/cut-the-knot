/*
 * run_game_logic actions and saved-position reader for Pythagoras With Vecten In Japan.
 *
 * The real core is pythagoras-with-vecten-in-japan/pythagoras-with-vecten-in-japan-core.js,
 * copied into src/generated/cores/ at build time. It sorts the three draggable
 * handles by x into A, B, C, erects squares XAED, CYIH, DKMR, KISN and BEKH,
 * and exposes every area named on the page. With p = AB and q = BC and the
 * points level, KMN, BEKH, DIK, DUVIK and AEFGHC all have area p² + q²; the
 * six flank triangles have area pq/2; the 2006 archive's IKV is q(p+q)/2,
 * not pq/2. Handles are board units of the 400 x 250 canvas, y downward.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  handles: Record<string, Pt>;
  order: string[];
  showNames: boolean;
  showHint1: boolean;
  showHint2: boolean;
  hintParam: boolean;
  explored: boolean;
  moves: number;
};
type Geometry = {
  order: string[];
  A: Pt; B: Pt; C: Pt;
  p: number; q: number;
  X: Pt; Y: Pt; D: Pt; E: Pt; H: Pt; I: Pt; K: Pt;
  R: Pt; M: Pt; N: Pt; S: Pt; F: Pt; G: Pt; U: Pt; V: Pt; O: Pt;
  offset: number; squares: Pt[][]; wellFormed: boolean;
};
type Areas = Record<string, number>;
type Core = {
  WIDTH: number; HEIGHT: number;
  HANDLES: string[]; OPTIONS: string[]; START: Record<string, Pt>;
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  legalMoves(state: State): Json[];
  result(state: State): string | null;
  compute(state: State): Geometry;
  areas(g: Geometry): Areas;
  assignABC(handles: Record<string, Pt>, previous: string[]): string[];
  rotate(a: Pt, b: Pt, side: number): Pt;
  parallelTo(a: Pt, b: Pt, c: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  corner(p: Pt, q: Pt): Pt;
  formSquare(a: Pt, b: Pt): { first: Pt; second: Pt };
  midpoint(p: Pt, q: Pt): Pt;
  signedArea(points: Pt[]): number;
  area(points: Pt[]): number;
  triangle(a: Pt, b: Pt, c: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  pt(p: Pt): Pt;
};

const core = (): Core =>
  cores["pythagoras-with-vecten-in-japan"].PythagorasWithVectenInJapanCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;

const BIG = ["KMN", "BEKH", "DIK", "DUVIK"];
const FIVE = [...BIG, "AEFGHC"];
const FLANKS = ["ABE", "DEK", "BCH", "KHI", "BEU", "BHV"];

/** A handle argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function movesArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A saved order is a permutation of the three handle names. */
function orderArg(C: Core, args: Json, fallback: string[]): string[] {
  const v = args.order;
  if (v === undefined || v === null) return fallback.slice();
  if (!Array.isArray(v) || v.length !== C.HANDLES.length ||
      !v.every((name) => typeof name === "string" && C.HANDLES.includes(name)) ||
      new Set(v).size !== C.HANDLES.length) {
    throw new Error(`argument "order" must list ${C.HANDLES.join(", ")} once each, got ${JSON.stringify(v)}`);
  }
  return v.slice();
}

/**
 * Rebuild a real core state. Actions may give P, Q and R at the top level or
 * under "handles" (the shape Track.state saves); every switch and counter is
 * validated. start() uses the core's own finite checks and assignABC tie rule.
 */
function stateFrom(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  const handles = isPlain(args.handles) ? args.handles : args;
  const s = C.start({
    P: pointArg(handles, "P", C.START.P),
    Q: pointArg(handles, "Q", C.START.Q),
    R: pointArg(handles, "R", C.START.R),
    order: orderArg(C, args, C.HANDLES),
    showNames: boolArg(args, "showNames", false),
    showHint1: boolArg(args, "showHint1", false),
    showHint2: boolArg(args, "showHint2", false),
  });
  s.hintParam = boolArg(args, "hintParam", s.hintParam);
  s.explored = boolArg(args, "explored", s.explored);
  s.moves = movesArg(args, "moves", s.moves);
  return s;
}

/** Compute and area-check a state, refusing the collapsed x-tie picture. */
function figure(C: Core, args: Json, where: string): { s: State; g: Geometry; a: Areas } {
  const s = stateFrom(C, args, where);
  const g = C.compute(s);
  const a = C.areas(g);
  if (!g.wellFormed || !FIVE.every((n) => Number.isFinite(a[n]))) {
    throw new Error(`${where}: the squares collapsed because two handles share an x position`);
  }
  return { s, g, a };
}

/** The parts every action reports, from the core's own state and geometry. */
function context(C: Core, s: State, g: Geometry) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: {
      P: pt(s.handles.P), Q: pt(s.handles.Q), R: pt(s.handles.R),
    },
    options: {
      order: s.order.slice(), showNames: s.showNames,
      showHint1: s.showHint1, showHint2: s.showHint2,
      moves: s.moves, explored: s.explored,
    },
    sortedOrder: g.order.slice(),
    gaps: { p: r6(g.p), q: r6(g.q) },
    p2PlusQ2: r6(g.p * g.p + g.q * g.q),
    // The applet levels the handles after every drag; a state can still be unlevel.
    level: Math.abs(g.A.y - g.B.y) < TOL && Math.abs(g.B.y - g.C.y) < TOL,
    result: C.result(s),
  };
}

function pt(p: Pt | null | undefined): Pt | null {
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
}

const AREA_NOTE =
  "The sangaku asks for five equal areas. With p = AB, q = BC and the three points level, the core's compute() and areas() give KMN, BEKH, DIK, DUVIK and AEFGHC all equal to p² + q², the Pythagorean theorem in disguise. Unlevel the handles and KMN, BEKH, DIK and DUVIK still agree with each other, but no longer with p² + q²; AEFGHC keeps its x-only value.";
const MIDPOINT_NOTE =
  "The applet sets X = (A.x - q, A.y) and Y = (C.x + p, C.y), so X and Y are level and their midpoint is (a + p, y) = B and BX = BY = p + q. The side BE is the vector (-p, -q) and BH is (q, -p), a quarter turn with squared length p² + q², which is why the square BEKH covers p² + q². Both midpoint statements need the three points level.";
const CUT_NOTE =
  "On a level picture each of ABE, DEK, BCH, KHI, BEU and BHV has area pq/2. The corners D, U, V, I form a parallelogram: O is the midpoint of both diagonals DI and UV, so triangle DOU matches IOV. The page's cut-and-paste removes those equal halves from the pentagon DUVIK and redistributes the congruent flank triangles; the core measures every piece here rather than assuming the picture is level.";
const TRAP_NOTE =
  "The live page says IKH = BCH = BHV = pq/2; the archived 2006 page wrote IKV instead, which is q(p+q)/2, not pq/2. This action measures both and then applies the core's own point drag to Q, which levels all three handles, so the level-only equalities can be compared with the unlevel picture.";

/** Example: p = 80, q = 60, so p² + q² = 10000 and pq/2 = 2400. */
const LEVEL_ARGS =
  '{"P":{"x":100,"y":200},"Q":{"x":180,"y":200},"R":{"x":240,"y":200}}';

export function actions(): GameActions {
  return {
    area_identity: {
      describe:
        "Rebuild the five squares with the real core and measure every area named on the sangaku. P, Q and R are optional { x, y } or [x, y] handles on the 400 x 250 board (y downward), also accepted under handles; order, showNames, showHint1, showHint2, explored and moves are optional page fields. The example has p = AB = 80 and q = BC = 60, so KMN, BEKH, DIK, DUVIK and AEFGHC should each be 10000; the action reports every area, its residual against p² + q² and whether the picture is level.",
      args: LEVEL_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, a } = figure(C, args, "argument");
        const p2q2 = g.p * g.p + g.q * g.q;
        const scale = Math.max(1, p2q2);
        const areaList = FIVE.map((name) => ({
          name,
          area: r6(a[name]),
          residual: r6(a[name] - p2q2),
          equalsP2Q2: Math.abs(a[name] - p2q2) < TOL * scale,
        }));
        const ctx = context(C, s, g);
        return {
          ...ctx,
          areas: areaList,
          allFiveEqualP2Q2: areaList.every((r) => r.equalsP2Q2),
          bigFourAgree: BIG.slice(1).every((n) => Math.abs(a[n] - a.KMN) < TOL * scale),
          note: AREA_NOTE,
        };
      },
    },

    midpoint_and_square: {
      describe:
        "Check the page's first observation and the side of square BEKH with the real core. The same optional handles and page fields are validated as in area_identity. The action reports X, Y, their midpoint, the distances BX and BY against p + q, the quarter-turned side vectors BE and BH, their dot product and BEKH's area; B is the midpoint of XY only when the three points are level.",
      args: LEVEL_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, a } = figure(C, args, "argument");
        const mid = C.midpoint(g.X, g.Y);
        const be = C.sub(g.E, g.B), bh = C.sub(g.H, g.B);
        const scale = Math.max(1, g.p + g.q);
        const side = Math.sqrt(be.x * be.x + be.y * be.y);
        const dot = C.dot(be, bh);
        return {
          ...context(C, s, g),
          X: pt(g.X), Y: pt(g.Y), midpointXY: pt(mid), B: pt(g.B),
          bIsMidpointOfXY: dist(mid, g.B) < TOL * scale,
          BX: r6(dist(g.B, g.X)), BY: r6(dist(g.B, g.Y)), pPlusQ: r6(g.p + g.q),
          sideVectorBE: pt(be), sideVectorBH: pt(bh),
          sideBE: r6(side), sideBH: r6(dist(g.B, g.H)),
          dotBEBH: r6(dot),
          rightAngle: Math.abs(dot) < TOL * scale * scale,
          areaBEKH: r6(a.BEKH),
          note: MIDPOINT_NOTE,
        };
      },
    },

    cut_and_paste: {
      describe:
        "Measure the cut-and-paste proof and the parallelogram behind it with the real core. The same optional handles and page fields are validated as in area_identity. On a level picture all six flank triangles ABE, DEK, BCH, KHI, BEU and BHV are pq/2 and O is the common midpoint of DI and UV with DOU = IOV; the action reports each length and residual, and reports plainly when the picture is not level.",
      args: LEVEL_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, a } = figure(C, args, "argument");
        const pq2 = g.p * g.q / 2;
        const scale = Math.max(1, pq2);
        const triangles = FLANKS.map((name) => ({
          name,
          area: r6(a[name]),
          residual: r6(a[name] - pq2),
          holds: Math.abs(a[name] - pq2) < TOL * scale,
        }));
        const midDI = C.midpoint(g.D, g.I), midUV = C.midpoint(g.U, g.V);
        const centreMatches =
          dist(midDI, g.O) < TOL * scale && dist(midUV, g.O) < TOL * scale;
        return {
          ...context(C, s, g),
          pqOver2: r6(pq2),
          triangles,
          allFlanksEqual: triangles.every((t) => t.holds),
          parallelogram: {
            D: pt(g.D), U: pt(g.U), V: pt(g.V), I: pt(g.I),
            centreO: pt(g.O), midpointDI: pt(midDI), midpointUV: pt(midUV),
            centreMatches,
          },
          halves: {
            DOU: r6(a.DOU), IOV: r6(a.IOV),
            residual: r6(a.DOU - a.IOV),
            equal: Math.abs(a.DOU - a.IOV) < TOL * scale,
          },
          pentagonDUVIK: r6(a.DUVIK),
          note: CUT_NOTE,
        };
      },
    },

    wording_and_level: {
      describe:
        "Check the archived IKV typo and the level-only caveats with the real core. Optional handles and page fields are validated as in area_identity; the example starts unlevel at P.y = 200, Q.y = 230. The action measures IKH, BCH, BHV and IKV on that picture, then uses the core's own point drag on Q, which levels all three handles, and reports the same readings again so the two wording traps and the level-only equalities are visible side by side.",
      args: '{"P":{"x":100,"y":200},"Q":{"x":180,"y":230},"R":{"x":240,"y":200}}',
      run: (args) => {
        const C = core();
        const { s, g, a } = figure(C, args, "argument");
        const dragged = C.move(s, {
          type: "point", name: "Q",
          point: { x: s.handles.Q.x, y: s.handles.P.y },
        });
        if (!dragged) throw new Error("argument: the core refused the point drag");
        const gd = C.compute(dragged), ad = C.areas(gd);
        if (!gd.wellFormed) throw new Error("argument: the dragged picture collapsed");
        const trap = (geo: Geometry, ar: Areas) => {
          const pq2 = geo.p * geo.q / 2;
          const scale = Math.max(1, pq2);
          const ikvFormula = geo.q * (geo.p + geo.q) / 2;
          return {
            IKH: r6(ar.IKH), BCH: r6(ar.BCH), BHV: r6(ar.BHV), IKV: r6(ar.IKV),
            pqOver2: r6(pq2), ikvFormula: r6(ikvFormula),
            ikhEqualsBCHBHV: Math.abs(ar.IKH - ar.BCH) < TOL * scale &&
              Math.abs(ar.IKH - ar.BHV) < TOL * scale,
            ikvIsNotPqOver2: Math.abs(ar.IKV - pq2) > TOL * scale,
            ikvMatchesFormula: Math.abs(ar.IKV - ikvFormula) < TOL * scale,
          };
        };
        const big = (geo: Geometry, ar: Areas) => {
          const values = BIG.map((name) => ar[name]);
          const p2q2 = geo.p * geo.p + geo.q * geo.q;
          const scale = Math.max(1, p2q2);
          return {
            areas: Object.fromEntries(BIG.map((name, i) => [name, r6(values[i])])),
            p2PlusQ2: r6(p2q2),
            bigAreasAgree: values.slice(1).every((v) => Math.abs(v - values[0]) < TOL * scale),
            equalsP2Q2: values.every((v) => Math.abs(v - p2q2) < TOL * scale),
          };
        };
        return {
          saved: {
            ...context(C, s, g),
            ...big(g, a),
            typo: trap(g, a),
          },
          afterCoreDrag: {
            ...context(C, dragged, gd),
            ...big(gd, ad),
            typo: trap(gd, ad),
          },
          draggedHandle: "Q",
          note: TRAP_NOTE + " " + AREA_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pythagoras With Vecten In Japan state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, a } = figure(C, state, "saved state");
  const ctx = context(C, s, g);
  const mid = C.midpoint(g.X, g.Y);
  const scale = Math.max(1, ctx.p2PlusQ2);
  const big = Object.fromEntries(BIG.map((name) => [name, r6(a[name])]));
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    handles: ctx.handles,
    order: s.order.slice(),
    showNames: s.showNames, showHint1: s.showHint1, showHint2: s.showHint2,
    hintParam: s.hintParam, explored: s.explored, moves: s.moves,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...ctx,
      sortedOrder: ctx.sortedOrder,
      bigAreas: big,
      bigAreasAgree: BIG.slice(1).every((n) => Math.abs(a[n] - a.KMN) < TOL * scale),
      midpointXY: pt(mid),
      bIsMidpointOfXY: dist(mid, g.B) < TOL * Math.max(1, g.p + g.q),
      flankAreas: Object.fromEntries(FLANKS.map((name) => [name, r6(a[name])])),
      typo: {
        IKH: r6(a.IKH), BCH: r6(a.BCH), BHV: r6(a.BHV), IKV: r6(a.IKV),
        pqOver2: r6(g.p * g.q / 2),
      },
      note:
        "Track.state saves the three handles P, Q, R, their x-sorted order, the names and hint switches, the hint parameter and the move and explored counters. The core rebuilds the five squares and re-measures every named area: the five sangaku areas equal p² + q² and each flank triangle equals pq/2 only when the saved handles are level. "
        + `${AREA_NOTE} ${TRAP_NOTE}`,
    },
  };
}
