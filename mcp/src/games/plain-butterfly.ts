/*
 * run_game_logic actions and saved-position reader for Plain Butterfly.
 *
 * The real core is plain-butterfly/plain-butterfly-core.js, copied into
 * src/generated/cores/ at build time. Four points A, B, C, D on a circle make
 * a quadrangle whose diagonals AB and CD cross at M on the vertical diameter;
 * PQ is the horizontal through M. The opposite sides AD and BC cut PQ at X
 * and Y, and the page asks MX = MY. The other pair AC and BD cuts PQ at U and
 * V with MU = MV. The core also checks Theorem 1 at all three diagonal points
 * and Theorem 2 for a line whose foot from the centre bisects one pair. Every
 * number below is measured by that core; see _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type Line = { p: Pt; q: Pt };
type Flags = {
  showNames: boolean; showAxis: boolean;
  showStatement: boolean; addColor: boolean;
};
type State = {
  width: number; height: number; center: Pt; radius: number; circle: Circle;
  A: Pt; B: Pt; C: Pt; D: Pt;
  M: Pt; P: Pt | null; Q: Pt | null; PQ: Line | null;
  X: Pt | null; Y: Pt | null; flags: Flags;
};
type Measurements = {
  X: Pt | null; Y: Pt | null; U: Pt | null; V: Pt | null;
  mx: number; my: number; mu: number; mv: number; cx: number; cy: number;
  onAxis: boolean; crossesAD: boolean; crossesBC: boolean;
  crossesAC: boolean; crossesBD: boolean;
};
type PlainClaim = {
  defined: boolean; mx: number; my: number; equal: boolean;
  onAxis: boolean; measurements: Measurements;
};
type BothPairs = {
  defined: boolean; mx: number; my: number; mu: number; mv: number;
  first: boolean; second: boolean; illustration: boolean; bothCrossed: boolean;
  measurements: Measurements;
};
type Diagonal = {
  name: string; M: Pt | null; defined: boolean; equal: boolean;
  sides: Array<{ d1: number; d2: number; equal: boolean }>;
};
type PairCheck = { d1: number; d2: number; equal: boolean };
type Pedal = {
  defined: boolean; T: Pt | null; hypothesis: boolean; equal: boolean;
  pairs: PairCheck[];
};
type Core = {
  EPS: number;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  start(options?: Json): State;
  withPoint(s: State, name: string, p: Pt): State;
  withOption(s: State, name: string, value: boolean): State;
  reset(s: State): State;
  pointOnCircle(circle: Circle, angle: number): Pt;
  onCircle(circle: Circle, p: Pt): Pt;
  circleCrossings(line: Line, circle: Circle): { P: Pt | null; Q: Pt | null };
  other(pair: Pt[] | null, reference: Pt): Pt | null;
  measurements(s: State): Measurements;
  plainClaim(s: State): PlainClaim;
  bothPairs(s: State): BothPairs;
  theoremOne(circle: Circle, A: Pt, B: Pt, C: Pt, D: Pt): Diagonal[];
  theoremTwo(circle: Circle, A: Pt, B: Pt, C: Pt, D: Pt, line: Line): Pedal;
  footOnLine(circle: Circle, p: Pt, q: Pt): Pt | null;
  result(s: State): string | null;
};

const core = (): Core => cores["plain-butterfly"].PlainButterflyCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const line = (l: Line | null | undefined): Line | null =>
  l ? { p: pt(l.p) as Pt, q: pt(l.q) as Pt } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const OPENING_NOTE =
  "The applet forces M onto the vertical diameter: dragging A or B re-places C, dragging C or D re-places B. The core's start() re-derives D as the other circle crossing of the line CM, so a supplied D is only a seed.";
const SYMMETRY_NOTE =
  "Cyclic quadrangle: the pencil of conics through A, B, C, D cuts the line through M perpendicular to OM in an involution with M as a fixed point, so both pairs of opposite sides land at points equally far from M. The page's sentence that only one pair is crossed by the line describes the opening drawing; a quadrangle can have neither pair crossed inside its segments, but the two equalities still hold.";
const THEOREM_ONE_NOTE =
  "Theorem 1 on the page: at each of the three diagonal points of a complete quadrangle, the line through it perpendicular to the line from the circle's centre cuts every pair of opposite sides at points symmetric about it. The core tests all three crossings, including ones far outside the circle.";
const THEOREM_TWO_NOTE =
  "Theorem 2 on the page: if the foot T of the perpendicular from the circle's centre O to a line L is the midpoint of L∩CD and L∩AB, then T also bisects the other two pairs of opposite-side crossings. The core measures both remaining pairs; a line that fails the hypothesis is not claimed to work.";
const LEFTOVER_NOTE =
  "Two leftovers of the Java applet survive in the core: Intersect treats a determinant of at most one pixel as parallel and returns a NaN point, so a nearly horizontal side can leave an old X or Y on screen, and Other() picks the second circle crossing when the reference is within one pixel of the first. P and Q are also kept in array order, not sorted by x.";

/** A point argument as { x, y } or [x, y], with finite pixel coordinates. */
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function lineArg(args: Json, key: string, fallback: Line): Line {
  const v = args[key];
  if (v === undefined || v === null) return { p: { ...fallback.p }, q: { ...fallback.q } };
  if (!isPlain(v)) throw new Error(`argument "${key}" must be { p, q } with two points`);
  return { p: pointArg(v, "p", fallback.p), q: pointArg(v, "q", fallback.q) };
}

/** A real core state; omitted corners keep the page's opening figure. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and options");
  const opening = C.start();
  const width = numArg(args, "width", 640);
  const height = numArg(args, "height", 414);
  if (width <= 0 || height <= 0) throw new Error("width and height must be positive");
  if (Math.trunc(Math.min(width, height) / 2) - 100 <= 0) {
    throw new Error("width and height are too small to leave a circle on the board");
  }
  const flagInput = args.flags === undefined || args.flags === null ? opening.flags : args.flags;
  if (!isPlain(flagInput)) throw new Error('argument "flags" must be an object of four booleans');
  const flags: Json = {};
  for (const name of Object.keys(opening.flags)) {
    const v = (flagInput as Json)[name];
    if (v !== undefined && v !== null && typeof v !== "boolean") {
      throw new Error(`argument "flags.${name}" must be a boolean`);
    }
    flags[name] = v === undefined || v === null ? opening.flags[name as keyof Flags] : v;
  }
  const board = C.start({ width, height });
  const corner = (name: "A" | "B" | "C" | "D"): Pt => {
    const p = pointArg(args, name, C.pointOnCircle(board.circle,
      Math.atan2(opening[name].y - opening.center.y, opening[name].x - opening.center.x)));
    if (Math.abs(C.dist(p, board.center) - board.radius) > 1) {
      throw new Error(`argument "${name}" must be a point on the circle of radius ${board.radius}, got ${JSON.stringify(args[name])}`);
    }
    return p;
  };
  return C.start({
    width, height, flags,
    A: corner("A"), B: corner("B"), C: corner("C"), D: corner("D"),
  });
}

function pairReading(p: PairCheck) {
  return { d1: r6(p.d1), d2: r6(p.d2), equal: p.equal };
}

function pedalReading(p: Pedal) {
  return {
    T: pt(p.T), hypothesis: p.hypothesis,
    pairs: p.pairs.map(pairReading),
    holds: p.equal,
  };
}

/** The two equalities and the crossed-pair qualification for one picture. */
function symmetryReading(C: Core, s: State) {
  const claim = C.plainClaim(s);
  const pairs = C.bothPairs(s);
  const m = C.measurements(s);
  return {
    M: pt(s.M),
    onAxis: claim.onAxis,
    mInsideCircle: C.dist(s.M, s.center) < s.radius,
    wingTips: {
      X: pt(m.X), Y: pt(m.Y), mx: r6(m.mx), my: r6(m.my),
      equal: claim.equal,
      crossesSegments: { AD: m.crossesAD, BC: m.crossesBC },
    },
    otherPair: {
      U: pt(m.U), V: pt(m.V), mu: r6(m.mu), mv: r6(m.mv),
      equal: pairs.second,
      crossesSegments: { AC: m.crossesAC, BD: m.crossesBD },
    },
    bothEqual: claim.equal && pairs.second,
    illustrationAsDescribed: pairs.illustration,
    bothCrossed: pairs.bothCrossed,
    result: C.result(s),
  };
}

/**
 * An oblique line meeting the hypothesis of Theorem 2. For a line at offset h
 * along the normal from O, the midpoint of its two chord crossings moves
 * linearly in h; solve for the offset where that midpoint is the foot T.
 */
function pedalLine(C: Core, s: State): Line {
  const angle = 0.37;
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  const normal = { x: -dir.y, y: dir.x };
  const at = (h: number): Line => {
    const t = { x: s.circle.x + normal.x * h, y: s.circle.y + normal.y * h };
    return {
      p: { x: t.x - 1000 * dir.x, y: t.y - 1000 * dir.y },
      q: { x: t.x + 1000 * dir.x, y: t.y + 1000 * dir.y },
    };
  };
  const along = (h: number): number | null => {
    const l = at(h);
    const P = C.intersectExact(l.p, l.q, s.C, s.D);
    const Q = C.intersectExact(l.p, l.q, s.A, s.B);
    if (!P || !Q || !C.finite(P) || !C.finite(Q)) return null;
    const mid = { x: (P.x + Q.x) / 2, y: (P.y + Q.y) / 2 };
    return dir.x * (mid.x - s.circle.x) + dir.y * (mid.y - s.circle.y);
  };
  const g0 = along(0), g1 = along(1);
  if (g0 === null || g1 === null || Math.abs(g1 - g0) < C.EPS) {
    throw new Error("this quadrangle has no finite oblique bisector line; move a corner and try again");
  }
  return at(-g0 / (g1 - g0));
}

/* The saved figure from porting/live-fixtures/plain-butterfly.json. */
const SAVED_ARGS =
  '{"A":[221.6018816566745,164.9665572847892],"B":[395.66042558696057,282.66042558696057],' +
  '"C":[372.9482756871942,114.01892610991803],"D":[285.4078435053892,308.25405033405997]}';

export function actions(): GameActions {
  return {
    mx_equals_my: {
      describe:
        "Take four corners A, B, C, D on the circle (each {x, y} or [x, y] in the page's 640 x 414 board; omit any for the page's opening figure) and let the core build the butterfly: M is AB ∩ CD on the vertical diameter, PQ is horizontal through M, X = AD ∩ PQ and Y = BC ∩ PQ. It measures MX and MY for the page's claim, then U = AC ∩ PQ and V = BD ∩ PQ for the second symmetry pair, and says which opposite sides PQ crosses inside their segments, qualifying the page's 'only one pair is crossed' sentence. D is re-derived by the core as the other crossing of CM, as in the applet.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          board: { width: s.width, height: s.height, center: pt(s.center), radius: s.radius },
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          pq: { from: pt(s.P), to: pt(s.Q), ends: line(s.PQ) },
          ...symmetryReading(C, s),
          note: `${SYMMETRY_NOTE} ${OPENING_NOTE}`,
        };
      },
    },

    three_diagonal_points: {
      describe:
        "From the same four corners, check Theorem 1 at all three diagonal points of the complete quadrangle: AB ∩ CD, AC ∩ BD and AD ∩ BC. For each one the core draws the line through that point perpendicular to the join from the circle's centre and measures where it cuts each pair of opposite sides, reporting the two distances from the diagonal point and whether they agree. The crossings can lie far outside the circle and the equalities still hold.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const names = ["AB/CD", "AD/BC", "AC/BD"];
        const diagonals = C.theoremOne(s.circle, s.A, s.B, s.C, s.D).map((d, i) => ({
          diagonal: d.name,
          crossing: pt(d.M),
          outsideCircle: d.M !== null && C.finite(d.M) && C.dist(d.M, s.center) >= s.radius,
          defined: d.defined,
          pairs: d.sides.map((p, j) => ({ sides: names[j], ...pairReading(p) })),
          equal: d.equal,
        }));
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          circle: { center: pt(s.center), radius: s.radius },
          diagonals,
          allHold: diagonals.every((d) => d.defined && d.equal),
          outsideCount: diagonals.filter((d) => d.outsideCircle).length,
          note: `${THEOREM_ONE_NOTE} ${OPENING_NOTE}`,
        };
      },
    },

    pedal_bisector: {
      describe:
        "Check Theorem 2: if the foot T of the perpendicular from the circle's centre to a line L is the midpoint of L∩CD and L∩AB, then T bisects the other two pairs of opposite-side crossings as well. The action tests L = PQ from the current figure and an oblique line whose offset is solved from the core's exact intersections; pass line: {p: [x, y], q: [x, y]} to test your own line instead of the oblique one. It reports T, the hypothesis and the two remaining distance pairs for each line.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const custom = args.line !== undefined && args.line !== null;
        const oblique = custom
          ? lineArg(args, "line", s.PQ || { p: s.M, q: { x: s.M.x + 200, y: s.M.y } })
          : pedalLine(C, s);
        const check = (l: Line) =>
          pedalReading(C.theoremTwo(s.circle, s.A, s.B, s.C, s.D, l));
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          throughM: { line: line(s.PQ), ...check(s.PQ || { p: s.M, q: { x: s.M.x + 200, y: s.M.y } }) },
          oblique: { line: line(oblique), ...check(oblique) },
          holds: check(s.PQ || { p: s.M, q: { x: s.M.x + 200, y: s.M.y } }).holds && check(oblique).holds,
          customLine: custom,
          note: `${THEOREM_TWO_NOTE} ${OPENING_NOTE}`,
        };
      },
    },

    drag_and_leftovers: {
      describe:
        "Drag one corner onto the circle with handle A/B/C/D and a target [x, y] (the core projects it onto the circle); the opposite corner on the other diagonal is re-placed so M stays on the axis and the two symmetry pairs still balance. The same action exhibits the applet's pixel-threshold leftovers: a near-parallel pair where the core's Intersect reports NaN while its exact version finds the far crossing, the one-pixel Other() choice between two circle crossings, and P/Q kept in array order. Supply the four corners as in the other actions to start from that figure.",
      args: '{"A":[221.6018816566745,164.9665572847892],"B":[395.66042558696057,282.66042558696057],"C":[372.9482756871942,114.01892610991803],"D":[285.4078435053892,308.25405033405997],"handle":"C","target":[390,130]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "C" : String(args.handle);
        if (!["A", "B", "C", "D"].includes(handle)) {
          throw new Error(`argument "handle" must be one of A, B, C, D, got ${JSON.stringify(args.handle)}`);
        }
        const target = pointArg(args, "target", C.pointOnCircle(s.circle, 0.45));
        const after = C.withPoint(s, handle, target);
        const replaced = handle === "A" || handle === "B" ? "C" : "B";
        const crossings = C.circleCrossings(s.PQ || { p: s.M, q: { x: s.M.x + 200, y: s.M.y } }, s.circle);
        const a = { x: s.center.x - 220, y: s.center.y };
        const b = { x: a.x + 200, y: a.y + 1 };
        const c = { x: a.x, y: a.y + 0.4 };
        const d = { x: c.x + 200, y: c.y + 0.9951 };
        const nearParallel = C.intersect(a, b, c, d);
        const exact = C.intersectExact(a, b, c, d);
        /* A and D almost level: the applet's 1-unit determinant test fires. */
        const nearlyLevelA = C.pointOnCircle(s.circle, 0.5);
        const nearlyLevelD = C.pointOnCircle(s.circle, Math.PI - 0.5 + 0.004 / (s.radius * Math.cos(0.5)));
        const setup = { ...s, A: nearlyLevelA, D: nearlyLevelD };
        const stale = C.withPoint(setup, "C", target);
        return {
          drag: {
            handle, placed: pt(after[handle as "A" | "B" | "C" | "D"]),
            target: pt(target), rePlacedCorner: replaced,
            before: pt(s[replaced as "B" | "C"]), after: pt(after[replaced as "B" | "C"]),
            movedOtherCorner: C.dist(s[replaced as "B" | "C"], after[replaced as "B" | "C"]) > C.EPS,
            symmetry: symmetryReading(C, after),
          },
          leftovers: {
            nearParallel: {
              lines: { first: [pt(a), pt(b)], second: [pt(c), pt(d)] },
              clipped: pt(nearParallel), exact: pt(exact),
              clippedReturnsNaN: !C.finite(nearParallel),
            },
            other: {
              P: pt(crossings.P), Q: pt(crossings.Q),
              pIsRightOfQ: crossings.P !== null && crossings.Q !== null && crossings.P.x > crossings.Q.x,
              nearPicksSecond: !!crossings.P && !!crossings.Q &&
                C.other([crossings.P, crossings.Q], crossings.P) === crossings.Q,
              farPicksFirst: !!crossings.P && !!crossings.Q &&
                C.other([crossings.P, crossings.Q], { x: crossings.P.x + 2, y: crossings.P.y }) === crossings.P,
            },
            staleTip: {
              nearlyLevelCorners: { A: pt(nearlyLevelA), D: pt(nearlyLevelD) },
              xBefore: pt(setup.X), xAfter: pt(stale.X),
              xWasKept: JSON.stringify(stale.X) === JSON.stringify(setup.X),
              exactX: pt(C.intersectExact(stale.PQ ? stale.PQ.p : stale.M,
                stale.PQ ? stale.PQ.q : { x: stale.M.x + 200, y: stale.M.y }, stale.A, stale.D)),
            },
          },
          note: `${LEFTOVER_NOTE} ${OPENING_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Plain Butterfly state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const savedLine = state.PQ === undefined || state.PQ === null ? null : lineArg(state, "PQ", s.PQ || { p: s.M, q: { x: s.M.x + 200, y: s.M.y } });
  const savedPt = (key: string): Pt | null => {
    const v = state[key];
    if (v === undefined || v === null) return null;
    return pt(pointArg(state, key, s.M));
  };
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    width: s.width, height: s.height,
    center: pt(s.center), radius: s.radius,
    circle: isPlain(state.circle)
      ? { x: r6(numArg(state.circle, "x", s.circle.x)), y: r6(numArg(state.circle, "y", s.circle.y)), r: r6(numArg(state.circle, "r", s.circle.r)) }
      : { x: r6(s.circle.x), y: r6(s.circle.y), r: r6(s.circle.r) },
    A: savedPt("A"), B: savedPt("B"), C: savedPt("C"), D: savedPt("D"),
    M: savedPt("M"), P: savedPt("P"), Q: savedPt("Q"), PQ: savedLine,
    X: savedPt("X"), Y: savedPt("Y"),
    flags: { ...s.flags },
    // The core's reading of the same four corners.
    reading: {
      ...symmetryReading(C, s),
      pq: { from: pt(s.P), to: pt(s.Q), ends: line(s.PQ) },
      corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
      note:
        "Track.state saves the whole plain-data figure from the page: board size, centre and circle, the four draggable corners, the forced crossing M, the two circle crossings P and Q of the horizontal through M, that horizontal's ends, the wing tips X and Y, and four drawing flags. The core rebuilds M, PQ, X and Y from the corners and re-measures both symmetry pairs. "
        + SYMMETRY_NOTE,
    },
  };
}
