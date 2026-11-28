/*
 * run_game_logic actions and saved-position reader for Patruno.
 *
 * The real core is patruno/patruno-core.js (copied into src/generated/cores/
 * at build time). Three draggable corners A, B, C define a circumcircle; P is
 * the midpoint of the arc A-C-B, so PA = PB. The perpendicular from P to the
 * longer of AC and BC lands at M, and AM = MC + BC when AC is the longer
 * chord (or BM = MC + AC when BC is longer): either way the foot cuts the
 * broken line A-C-B in half. F on the long chord with AF = BC (BF = AC in the
 * mirrored case) gives Patruno's congruent triangles and FM = MC.
 *
 * Every number below is measured by that core, including the small residuals;
 * only the numbers we print are rounded. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Measurements = {
  ac: number; bc: number; ap: number; bp: number; pc: number;
  am: number; bm: number; cm: number; cl: number;
  af: number; fm: number; fp: number;
  anglePAC: number; anglePBC: number; footOnChord: number;
};
type Compute = {
  noDraw: boolean;
  ok: boolean;
  circle: Circle | null;
  P: Pt | null;
  M: Pt | null;
  K: Pt | null;
  L: Pt | null;
  F: Pt | null;
  ac: number;
  bc: number;
  longer: string;
  measurements: Measurements | null;
};
type State = {
  A: Pt; B: Pt; C: Pt;
  names: boolean; hint: boolean; moves: number; explored: boolean;
};
type Move =
  | { type: "point"; name: string; point: Pt }
  | { type: "option"; option: string }
  | { type: "reset" };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  R: number;
  START_ANGLES: Record<string, number>;
  HANDLES: string[];
  OPTIONS: string[];
  start(options?: Json): State;
  compute(state: State): Compute;
  legalMoves(state: State): Move[];
  move(state: State, move: Move): State | null;
  result(state: State): string | null;
  getCircle(a: Pt, b: Pt, c: Pt): Circle;
  findP(a: Pt, b: Pt, c: Pt, circle: Circle): Pt | null;
  dist(a: Pt, b: Pt): number;
};

const core = (): Core => cores["patruno"].PatrunoCore as unknown as Core;

const r6 = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : NaN);
/** Tiny residuals would all print as 0 at six decimals; keep their size. */
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const close = (a: number, b: number, tolerance = 1e-7): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(a), Math.abs(b));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const THEOREM_NOTE =
  "Archimedes' broken chord theorem: P is the midpoint of the arc A-C-B, so PA = PB; dropping the perpendicular from P to the longer of AC and BC puts M at the halfway point of the broken line A-C-B. With AC > BC that reads AM = MC + BC = (AC + BC)/2, and with BC > AC it reads BM = MC + AC = (AC + BC)/2. The core recomputes the circumcircle from the three current corners; points are clamped to its 400 x 300 board.";
const PROOF_NOTE =
  "Patruno's proof: put F on the long chord with AF = BC (or BF = AC when BC is longer). The inscribed angles PAC and PBC are equal, so triangles APF and BPC are congruent by side-angle-side: FP = CP. Triangle FPC is isosceles and PM is its altitude, hence its median, so FM = MC; adding AF = BC gives the theorem. The equalities below are measured from the core, not assumed.";
const TIE_NOTE =
  "The core chooses the foot's chord with the strict test AC > BC (K = A when true, otherwise K = B), so exactly equal chords go to the B branch; the page says either choice gives the same answer. This action shows that branch and the equality of the two halves there.";
const DEGENERATE_NOTE =
  "When A and B are less than one board unit apart the applet stops drawing this construction; the core reports no drawing in that case.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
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

/**
 * A real core state. The three corners can be given as [x, y] or {x, y};
 * omitting all three uses the applet's opening picture. Checkbox choices,
 * move count and explored flag come from the page when reading a saved state.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with corners A, B and C");
  const defaults = C.start();
  let A: Pt, B: Pt, Cc: Pt;
  const given = ["A", "B", "C"].filter((k) => args[k] !== undefined && args[k] !== null);
  if (given.length === 0) {
    ({ A, B, C: Cc } = defaults);
  } else {
    if (given.length !== 3) {
      throw new Error("A, B and C must all be given when using explicit corners");
    }
    A = pointArg(args, "A");
    B = pointArg(args, "B");
    Cc = pointArg(args, "C");
  }
  const s = C.start({
    A, B, C: Cc,
    names: args.names === undefined ? true : args.names === true,
    hint: args.hint === true,
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** The core's construction at one corner, or a clear error for a flat picture. */
function measured(C: Core, s: State): { g: Compute; m: Measurements } {
  const g = C.compute(s);
  if (!g.ok || !g.measurements || !g.circle || !g.P || !g.M || !g.F || !g.K || !g.L) {
    throw new Error(
      "the core cannot draw this construction: A, B and C must be distinct, AB at least one board unit, and not nearly collinear",
    );
  }
  return { g, m: g.measurements };
}

/** The picture and the half-broken-chord identity, all measured by the core. */
function geometry(C: Core, s: State) {
  const { g, m } = measured(C, s);
  const longEnd = g.longer === "AC" ? "A" : "B";
  const shortEnd = g.longer === "AC" ? "B" : "A";
  const longPart = g.longer === "AC" ? m.am : m.bm;
  const half = (m.ac + m.bc) / 2;
  const footError = m.footOnChord;
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    circumcircle: { centre: pt(g.circle!.center), radius: r6(g.circle!.radius) },
    arcMidpointP: pt(g.P),
    footM: pt(g.M),
    proofPointF: pt(g.F),
    chords: {
      AC: r6(m.ac), BC: r6(m.bc), longer: g.longer,
      footOn: g.longer, longEnd, shortEnd,
      equalWithinTolerance: close(m.ac, m.bc),
    },
    lengths: {
      halfBrokenChord: r6(half), longPart: r6(longPart),
      MC: r6(m.cm), shortChord: r6(m.cl),
      longPartFromMCAndShort: r6(m.cm + m.cl),
    },
    identity: {
      equation: `${longEnd}M = MC + ${shortEnd}C`,
      equivalently: `${longEnd}M = (AC + BC) / 2`,
      holds: close(longPart, m.cm + m.cl) && close(longPart, half),
      residual: sig(longPart - half),
    },
    perpendicular: {
      dotProduct: sig(footError),
      tolerance: 1e-6,
      holds: Math.abs(footError) < 1e-6,
    },
  };
}

/** Patruno's four equalities and the inscribed-angle step, from the core. */
function proof(C: Core, s: State) {
  const { g, m } = measured(C, s);
  const apIsBp = close(m.ap, m.bp);
  const auxIsShort = close(m.af, m.cl);
  const fpIsCp = close(m.fp, m.pc);
  const fmIsMc = close(m.fm, m.cm);
  const anglesAgree = close(m.anglePAC, m.anglePBC);
  const altitudeHits = Math.abs(m.footOnChord) < 1e-6;
  return {
    equalities: {
      "AP = BP": { holds: apIsBp, AP: r6(m.ap), BP: r6(m.bp) },
      [g.longer === "AC" ? "AF = BC" : "BF = AC"]: {
        holds: auxIsShort, auxiliary: r6(m.af), shortChord: r6(m.cl),
      },
      "FP = CP": { holds: fpIsCp, FP: r6(m.fp), CP: r6(m.pc) },
      "FM = MC": { holds: fmIsMc, FM: r6(m.fm), MC: r6(m.cm) },
    },
    inscribedAngles: {
      anglePAC: r6(m.anglePAC), anglePBC: r6(m.anglePBC),
      difference: sig(m.anglePAC - m.anglePBC), equal: anglesAgree,
    },
    congruentTrianglesAndIsosceles: apIsBp && auxIsShort && anglesAgree && fpIsCp,
    PMisAltitudeAndMedian: altitudeHits && fmIsMc,
    allHold: apIsBp && auxIsShort && fpIsCp && fmIsMc && anglesAgree && altitudeHits,
    note: PROOF_NOTE,
  };
}

/** The starting picture's three corners, as plain array arguments. */
const SAVED_ARGS =
  '{"A":[113,150],"B":[288.2059920057118,132.11976022844448],' +
  '"C":[256.114082167286,79.63516657787731]}';

export function actions(): GameActions {
  return {
    broken_chord_halves: {
      describe:
        "For a triangle with corners A, B and C in the page's 400 x 300 board (each [x, y] or {x, y}; omit all three for the applet's opening picture), run the real core and measure the broken chord A-C-B. It reports the circumcircle, the arc midpoint P, the perpendicular foot M on the longer chord, the core's proof point F, and the equality AM = MC + BC = (AC + BC)/2 (or BM = MC + AC when BC is longer), with the residual. Corners outside the board are clamped; a nearly flat triangle or AB under one unit has no drawing.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const reading = geometry(C, s);
        return {
          ...reading,
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: `${THEOREM_NOTE} ${DEGENERATE_NOTE}`,
        };
      },
    },

    patruno_proof: {
      describe:
        "For the same triangle, verify Gregg Patruno's proof from the core's measurements: PA = PB from P being the arc midpoint, equal inscribed angles PAC and PBC, AF = BC (or BF = AC in the mirrored case), congruence of APF with BPC giving FP = CP, and the isosceles triangle FPC giving FM = MC. Takes the same A, B, C arguments as broken_chord_halves and reports each equality with its measured lengths and residual angle difference.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...proof(C, s), chords: geometry(C, s).chords };
      },
    },

    equal_chord_tie: {
      describe:
        "Check the core's tie rule when AC and BC are equal: the strict AC > BC test sends the perpendicular foot to the B branch (K = B), and both halves of the broken line are then equal. Give A, B and C as [x, y] or {x, y}, or omit them for a symmetric triangle on the board (A = (100,150), B = (300,150), C = (200,50)); the core still builds the circle and all lengths.",
      args: '{"A":[100,150],"B":[300,150],"C":[200,50]}',
      run: (args) => {
        const C = core();
        const hasCorners = ["A", "B", "C"].some((k) => args[k] !== undefined && args[k] !== null);
        const s = readState(C, hasCorners ? args : {
          A: [100, 150], B: [300, 150], C: [200, 50],
        });
        const reading = geometry(C, s);
        return {
          ...reading,
          arcMidpointIsC: reading.arcMidpointP !== null &&
            pt(s.C) !== null &&
            C.dist({ x: reading.arcMidpointP!.x, y: reading.arcMidpointP!.y }, s.C) < 1e-6,
          note: TIE_NOTE,
        };
      },
    },

    drag_corner: {
      describe:
        "Drag one corner of the triangle using the core's own legal-move and move methods, then measure the picture before and after. Give A, B, C, a handle ('A', 'B' or 'C', default 'C') and its destination to as [x, y] or {x, y}; the destination is clamped to the board. This shows which chord gets the perpendicular foot on each side of the AC > BC tie and checks that the half-broken-chord identity survives the drag.",
      args: '{"A":[113,150],"B":[288.2059920057118,132.11976022844448],"C":[256.114082167286,79.63516657787731],"handle":"C","to":[150,60]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "C" : String(args.handle);
        if (!C.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(args.handle)}`);
        }
        const to = pointArg(args, "to");
        const moves = C.legalMoves(s).filter((m): m is Extract<Move, { type: "point" }> =>
          m.type === "point" && m.name === handle);
        if (moves.length !== 1) throw new Error(`the core has no point move for handle ${handle}`);
        const next = C.move(s, { ...moves[0], point: to });
        if (!next) throw new Error("the core rejected that drag");
        const before = geometry(C, s);
        const after = geometry(C, next);
        return {
          handle,
          requested: pt(to),
          afterCorner: pt(next[handle as "A" | "B" | "C"]),
          before,
          after,
          branchFlipped: before.chords.longer !== after.chords.longer,
          moves: next.moves,
          explored: next.explored,
          result: C.result(next),
          note: `${THEOREM_NOTE} ${TIE_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Patruno state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // What the page saved. start() resets moves/explored, so echo them here.
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    names: s.names,
    hint: s.hint,
    moves: s.moves,
    explored: s.explored,
    reading: {
      ...geometry(C, s),
      proof: proof(C, s),
      result: C.result(s),
      note:
        "Track.state saves the three draggable corners, the two checkbox choices, the move count and the explored flag; the core rebuilds the circle, P, the perpendicular foot M and the proof point F from those corners and measures the broken-chord identity. "
        + `${THEOREM_NOTE} ${PROOF_NOTE} ${TIE_NOTE}`,
    },
  };
}
