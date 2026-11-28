/*
 * run_game_logic actions and saved-position reader for Two Parallels in a Triangle.
 *
 * The real core is parallels-in-triangle/parallels-in-triangle-core.js, copied
 * into src/generated/cores/ at build time. It starts from four handles A, B, C
 * and X on the line BC, draws XV parallel to AB and XW parallel to AC, then
 * D = BV n XW, E = CW n XV, and measures DE. Every number below comes from
 * that core (its intersections, distances, guards and identity flag), not from
 * the page's prose. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Lengths = { BX: number; CX: number; BC: number; DE: number };
type State = {
  A: Pt; B: Pt; C: Pt; X: Pt;
  names: boolean; statement: boolean; moves: number; explored: boolean;
  V: Pt | null; W: Pt | null; D: Pt | null; E: Pt | null; P: Pt | null; Q: Pt | null;
  T: Pt | null; valid: boolean; lengths: Lengths | null;
};
type Compute = {
  A: Pt; B: Pt; C: Pt; X: Pt;
  V: Pt | null; W: Pt | null; D: Pt | null; E: Pt | null; P: Pt | null; Q: Pt | null;
  T: Pt | null;
  valid: boolean;
  shown: Record<string, boolean>;
  onSegment: boolean;
  identity: boolean;
  lengths: Lengths;
  names: boolean;
  statement: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; RAY: number;
  PARALLEL_EPS: number; MIN_DIST: number; HANDLES: string[]; OPTIONS: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  describe(s: State): string;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
  javaRound(v: number): number;
  clampPoint(p: Pt): Pt | null;
  parallelThrough(p: Pt, q: Pt, r: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  isOnLine(a: Pt, b: Pt, c: Pt): boolean;
  guardsPass(s: State): boolean;
  center(s: State): Pt;
  derive(s: State): State;
  withDerived(s: State): State;
  startingPoints(): { A: Pt; B: Pt; C: Pt; X: Pt };
};

const core = (): Core => cores["parallels-in-triangle"].ParallelsInTriangleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const roundLengths = (L: Lengths | null): Lengths | null =>
  L && Object.values(L).every(finite)
    ? { BX: r6(L.BX), CX: r6(L.CX), BC: r6(L.BC), DE: r6(L.DE) }
    : null;
const div = (a: number | null, b: number | null): number | null =>
  a !== null && b !== null && Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a / b : null;
const gap = (values: (number | null)[]): number | null => {
  const vs = values.filter(finite);
  if (vs.length < 2) return null;
  const hi = Math.max(...vs);
  const lo = Math.min(...vs);
  return (hi - lo) / Math.max(1, Math.abs(hi));
};
const holds = (values: (number | null)[], tol = 1e-6): boolean => {
  const g = gap(values);
  return g !== null && g < tol;
};

const PARALLEL_NOTE =
  "X lies on the line BC; XV is parallel to AB and meets AC at V, XW is parallel to AC and meets AB at W, D = BV ∩ XW and E = CW ∩ XV. The page's similar-triangle proof gives EV/AW = CE/CW = EX/BW and DV/BD = AW/BW, hence EV/EX = DV/BD; a homothety centred at V then puts D and E at the same fraction along VB and VX, so DE is parallel to BC. parallel.cross is the core's C.cross(E−D, C−B), zero up to pixel rounding; product checks DE·BC = BX·CX, the affine relation behind the reciprocal claim.";
const IDENTITY_NOTE =
  "Write L = BC and u = BX: the two parallels give DE = u(L−u)/L, so 1/DE = 1/BX + 1/CX while X sits on the segment BC (the core's identity flag tests this to 1e-9). Past B or C the parallel survives but DE is an absolute length and the reciprocal identity fails: for u = −50 and L = 300 the core measures DE ≈ 58.3 while 1/BX + 1/CX ≈ 0.0229 against 1/DE ≈ 0.0171. An X within one unit of B or C trips the applet's own guard and leaves the last good drawing in place, with valid = false.";
const RATIOS_NOTE =
  "The page's proof uses EV/AW = CE/CW = EX/BW and DV/BD = AW/BW, hence EV/EX = DV/BD; its last steps are DP/DE = BX/CX and EP = BX. These rows are measured with the core's own distances between its intersections, both for the current picture and for X moved past C: the ratio chains and EP = BX survive past the end of the segment, but (BX−DE)/DE = BX/CX does not, because there the difference is no longer the positive piece of BC the proof subtracts.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted handles and options keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles and options");
  const home = C.start();
  const s = C.start({
    A: pointArg(args, "A", home.A),
    B: pointArg(args, "B", home.B),
    C: pointArg(args, "C", home.C),
    X: pointArg(args, "X", home.X),
    names: boolArg(args, "names", home.names),
    statement: boolArg(args, "statement", home.statement),
  });
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Everything the first action and position() say about one rebuilt picture. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  const L = g.lengths;
  const d = (a: Pt | null, b: Pt | null): number | null => (a && b ? C.dist(a, b) : null);
  const deLen = d(g.D, g.E);
  const bcLen = C.dist(g.C, g.B);
  const de = g.D && g.E ? C.sub(g.E, g.D) : null;
  const bc = C.sub(g.C, g.B);
  const cross = de ? C.cross(de, bc) : NaN;
  const parallelSine = div(Math.abs(cross), deLen !== null ? deLen * bcLen : null);
  const deTimesBC = deLen !== null ? deLen * bcLen : null;
  const bxTimesCX = L && finite(L.BX) && finite(L.CX) ? L.BX * L.CX : null;
  return {
    vertices: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    X: pt(g.X),
    derived: {
      V: pt(g.V), W: pt(g.W), D: pt(g.D), E: pt(g.E),
      P: pt(g.P), Q: pt(g.Q), T: pt(g.T),
    },
    shown: g.shown,
    valid: g.valid,
    onSegment: g.onSegment,
    identity: g.identity,
    lengths: roundLengths(L),
    parallel: {
      DtoE: de ? { x: r6(de.x), y: r6(de.y) } : null,
      BtoC: { x: r6(bc.x), y: r6(bc.y) },
      cross: sig(cross),
      parallelSine: sig(parallelSine),
      holds: g.valid && parallelSine !== null && parallelSine < 1e-6,
    },
    product: {
      DE_times_BC: sig(deTimesBC),
      BX_times_CX: sig(bxTimesCX),
      relativeError: sig(div(Math.abs((deTimesBC ?? NaN) - (bxTimesCX ?? NaN)), bxTimesCX)),
      holds: deTimesBC !== null && bxTimesCX !== null &&
        Math.abs(deTimesBC - bxTimesCX) <= 1e-6 * Math.max(1, Math.abs(bxTimesCX)),
    },
    names: s.names,
    statement: s.statement,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    description: C.describe(s),
  };
}

/** The picture saved by the real page in porting/live-fixtures/parallels-in-triangle.json. */
const SAVED_ARGS =
  '{"A":[312,30],"B":[100,333],"C":[400,333],"X":[333,333],' +
  '"names":true,"statement":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    de_parallel: {
      describe:
        "Given the triangle corners A, B, C and a point X on the line BC (each {x, y} or [x, y], y downward, on the page's 500 x 400 board; omit any to use the page's opening picture), rebuild the construction with the real core: XV parallel to AB, XW parallel to AC, D = BV ∩ XW and E = CW ∩ XV. It prints the six derived points and the core's cross product of DE with BC to show they stay parallel, plus the measured BX, CX, BC and DE with the product DE·BC = BX·CX. Options names/statement, moves and explored are accepted; a picture whose guards fail is reported as invalid rather than invented.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { note: PARALLEL_NOTE, ...measure(C, s) };
      },
    },

    reciprocal_identity: {
      describe:
        "Sample the real core at five positions of X along BC — before B, at one sixth, one half and five sixths of BC, and past C — and at a point half a unit from B where the applet's guard trips. For each row it prints the measured BX, CX, BC and DE, whether X is on the segment, 1/DE against 1/BX + 1/CX and the core's identity flag. This shows the page's reciprocal formula holding throughout the segment while DE stays parallel past either end and the formula fails there.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const span = base.C.x - base.B.x;
        const corners = { A: base.A, B: base.B, C: base.C };
        const fractions = [-1 / 6, 1 / 6, 1 / 2, 5 / 6, 7 / 6];
        const rows = fractions.map((f) => {
          const s = C.start({ ...corners, X: { x: base.B.x + f * span, y: base.B.y } });
          const g = C.compute(s);
          const L = s.lengths;
          const oneOverDE = L && finite(L.DE) && L.DE !== 0 ? 1 / L.DE : null;
          const sum = L && finite(L.BX) && finite(L.CX) && L.BX !== 0 && L.CX !== 0
            ? 1 / L.BX + 1 / L.CX : null;
          return {
            fractionAlongBC: r6(f),
            actualX: pt(s.X),
            valid: g.valid,
            onSegment: g.onSegment,
            lengths: roundLengths(L),
            oneOverDE: sig(oneOverDE),
            sumOfReciprocals: sig(sum),
            residual: sig(div((oneOverDE ?? NaN) - (sum ?? NaN), sum)),
            identity: g.identity,
          };
        });
        const guarded = C.start({
          ...corners,
          X: { x: base.B.x + (span >= 0 ? 0.5 : -0.5), y: base.B.y },
        });
        return {
          note: IDENTITY_NOTE,
          rows,
          holdsOnSegment: rows.filter((r) => r.onSegment).every((r) => r.identity === true),
          failsOutside: rows.filter((r) => !r.onSegment).every((r) => r.identity === false),
          nearB: {
            actualX: pt(guarded.X),
            guardsPass: C.guardsPass(guarded),
            valid: guarded.valid,
            lengths: roundLengths(guarded.lengths),
            drawableDE: C.compute(guarded).shown.D,
          },
        };
      },
    },

    supporting_ratios: {
      describe:
        "Measure the page's proof ratios with the core's own distances for the current picture and for X moved one sixth of BC past C: EV/AW = CE/CW = EX/BW, DV/BD = AW/BW, EV/EX = DV/BD, DP/DE = BX/CX, EP = BX and (BX−DE)/DE = BX/CX. The first chains and EP = BX hold on both pictures; the difference step holds only while X is between B and C. Each row prints all three values and a scaled relative gap so the tutor can say exactly which identity survives past the end.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const span = base.C.x - base.B.x;
        const cases = [
          { label: "current picture", X: base.X },
          { label: "X past C", X: { x: base.C.x + span / 6, y: base.C.y } },
        ];
        const rows = cases.map(({ label, X }) => {
          const s = C.start({ A: base.A, B: base.B, C: base.C, X });
          const g = C.compute(s);
          const L = s.lengths;
          const d = (a: Pt | null, b: Pt | null): number | null => (a && b ? C.dist(a, b) : null);
          const chains = [
            { name: "EV/AW = CE/CW = EX/BW", values: [div(d(g.E, g.V), d(g.A, g.W)), div(d(g.C, g.E), d(g.C, g.W)), div(d(g.E, g.X), d(g.B, g.W))] },
            { name: "DV/BD = AW/BW = EV/EX", values: [div(d(g.D, g.V), d(g.B, g.D)), div(d(g.A, g.W), d(g.B, g.W)), div(d(g.E, g.V), d(g.E, g.X))] },
            { name: "DP/DE = BX/CX", values: [div(d(g.D, g.P), d(g.D, g.E)), L ? L.BX / L.CX : null] },
            { name: "(BX−DE)/DE = BX/CX", values: [L ? (L.BX - L.DE) / L.DE : null, L ? L.BX / L.CX : null] },
            { name: "EP = BX", values: [d(g.E, g.P), L ? L.BX : null] },
          ];
          return {
            label,
            X: pt(s.X),
            onSegment: g.onSegment,
            identity: g.identity,
            lengths: roundLengths(L),
            chains: chains.map((chain) => ({
              identity: chain.name,
              values: chain.values.map(sig),
              scaledGap: sig(gap(chain.values)),
              holds: holds(chain.values, 1e-6),
            })),
            description: C.describe(s),
          };
        });
        return {
          note: RATIOS_NOTE,
          rows,
          ratioChainsHoldOnBoth: rows.every((r) => r.chains.slice(0, 3).every((c) => c.holds)),
          differenceStepMatchesSegment: rows.every((r) => r.chains[3].holds === r.onSegment),
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Two Parallels in a Triangle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const reading = measure(C, s);
  const savedPoint = (key: string): Pt | null => {
    const v = state[key];
    if (v === undefined || v === null) return null;
    return pt(pointArg(state, key, s.A));
  };
  const savedNames = ["V", "W", "D", "E", "P", "Q", "T"].map(savedPoint);
  const corePoints = [s.V, s.W, s.D, s.E, s.P, s.Q, s.T];
  const close = (a: Pt | null, b: Pt | null): boolean =>
    !!a && !!b && C.dist(a, b) < 1e-6 * Math.max(1, C.dist(b, s.B));
  const savedLengths = state.lengths;
  const agreeOnLengths = isPlain(savedLengths)
    && ["BX", "CX", "BC", "DE"].every((key) => {
      const v = savedLengths[key];
      const expected = s.lengths?.[key as keyof Lengths];
      return finite(v) && finite(expected) && Math.abs(v - expected) < 1e-6 * Math.max(1, Math.abs(expected));
    });
  return {
    stateVersion,
    // The plain-data fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), X: pt(s.X),
    names: s.names, statement: s.statement, moves: s.moves, explored: s.explored,
    V: savedPoint("V"), W: savedPoint("W"), D: savedPoint("D"), E: savedPoint("E"),
    P: savedPoint("P"), Q: savedPoint("Q"), T: savedPoint("T"),
    valid: state.valid === undefined || state.valid === null ? null : boolArg(state, "valid", s.valid),
    lengths: roundLengths(isPlain(savedLengths)
      ? {
        BX: Number(savedLengths.BX), CX: Number(savedLengths.CX),
        BC: Number(savedLengths.BC), DE: Number(savedLengths.DE),
      }
      : null),
    savedAgreesWithCore: {
      points: savedNames.every((p, i) => close(p, corePoints[i])),
      valid: state.valid === undefined || state.valid === null ? null : state.valid === s.valid,
      lengths: agreeOnLengths,
    },
    // The core's reading of that same position.
    reading: {
      ...reading,
      note:
        "Track.state saves the four dragged handles, the Names and Statement checkboxes, the move count and the explored flag, together with the derived V, W, D, E, P, Q, T, the valid flag and the four lengths. The core rebuilds all derived points and lengths from the handles alone, so a stale drawing can be spotted. "
        + `${PARALLEL_NOTE} ${IDENTITY_NOTE}`,
    },
  };
}
