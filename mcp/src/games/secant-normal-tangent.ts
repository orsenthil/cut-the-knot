/*
 * run_game_logic actions and saved-position reader for Secant, Normal,
 * Tangent.
 *
 * The real core is secant-normal-tangent/secant-normal-tangent-core.js
 * (global SecantNormalTangentCore), copied into src/generated/cores/ at build
 * time. A circle goes through P, Q and S, and SN is the perpendicular from S
 * to the line PQ, so SN is square to PQ wherever S is. What is special in two
 * places is that the line SN is tangent to the circle: OS is then parallel to
 * PQ. At the place nearer P angle PQS = angle SQT (QT a diameter), at the one
 * nearer Q angle QPS = angle SPT (PT a diameter). If PQ is itself a diameter
 * both equalities hold for every S, and the tangent places are P and Q.
 *
 * The page asks where S must be and which angles match, so position(),
 * look_at_line and turn_s give neither the places nor those angles (a finished
 * saved picture shows them already); measure_angles and find_spots do. See
 * _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "P" | "Q" | "S";
type State = { P: Pt; Q: Pt; S: Pt; mode: "circle" | "adjust"; names: boolean; moves: number };
type Spot = Pt & { near: "P" | "Q" };
type Try = { from: "P" | "Q"; T: Pt; withPQ: number; withDiameter: number; equal: boolean };
type Computed =
  | { valid: false; finished: false; reason: "tooClose" | "collinear"; N?: Pt }
  | {
      valid: true; finished: boolean; O: Pt; R: number; N: Pt; nearer: "P" | "Q" | "equal"; gap: number;
      from: "P" | "Q"; other: "P" | "Q"; T: Pt; withPQ: number; withDiameter: number; atS: number;
      isDiameter: boolean; spots: Spot[]; distanceSN: number; tries: Try[];
    };
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  MARGIN: number; MIN_DIST: number; ANGLE_TOL: number;
  START: { P: Pt; Q: Pt; S: Pt };
  dist(a: Pt, b: Pt): number;
  angleAt(v: Pt, a: Pt, b: Pt): number;
  compute(state: State): Computed;
  start(): State;
  result(state: State): string | null;
};
type Circle = Extract<Computed, { valid: true }>;

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SecantNormalTangentCore: Core }>)["secant-normal-tangent"]
    .SecantNormalTangentCore;

const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const deg = (rad: number): number => r6((rad * 180) / Math.PI);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The part of the board a point can be in: P and Q keep a margin, S may reach the edge by gliding. */
function bounds(C: Core, name: Name) {
  const m = name === "S" ? 0 : C.MARGIN;
  const V = C.VIEW;
  return { minX: V.x + m, maxX: V.x + V.width - m, minY: V.y + m, maxY: V.y + V.height - m };
}

function inside(C: Core, name: Name, p: Pt): boolean {
  const b = bounds(C, name);
  return p.x >= b.minX - 1e-9 && p.x <= b.maxX + 1e-9 && p.y >= b.minY - 1e-9 && p.y <= b.maxY + 1e-9;
}

function readPoint(C: Core, v: unknown, name: Name, label: string): Pt {
  if (!isPlain(v) || !isNumber(v.x) || !isNumber(v.y)) {
    throw new Error(`${label} must be { x, y } with finite numbers, got ${JSON.stringify(v)}`);
  }
  const p = { x: v.x, y: v.y };
  if (!inside(C, name, p)) {
    const b = bounds(C, name);
    throw new Error(`${label} must have x from ${b.minX} to ${b.maxX} and y from ${b.minY} to ${b.maxY}`);
  }
  return p;
}

function apart(C: Core, s: { P: Pt; Q: Pt; S: Pt }): void {
  if (C.dist(s.P, s.Q) < C.MIN_DIST || C.dist(s.S, s.P) < C.MIN_DIST || C.dist(s.S, s.Q) < C.MIN_DIST) {
    throw new Error(`P, Q and S must be at least ${C.MIN_DIST} apart`);
  }
}

/** P, Q and S from the arguments; any left out keeps its opening place. */
function pictureArg(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start();
  for (const name of ["P", "Q", "S"] as const) {
    if (args[name] !== undefined && args[name] !== null) s[name] = readPoint(C, args[name], name, `argument "${name}"`);
  }
  apart(C, s);
  return s;
}

function circleOf(C: Core, s: State): Circle {
  const g = C.compute(s);
  if (!g.valid) throw new Error("P, Q and S are (nearly) in one straight line, so no circle goes through them");
  return g;
}

const exactDiameter = (C: Core, s: State, g: Circle): boolean => C.angleAt(s.Q, s.P, g.O) < 1e-9;

const diameterNote = (exact: boolean): string =>
  exact
    ? "PQ is a diameter here. Both angle equalities then hold for every S, so they do not pick out a tangent: the two tangent places are P and Q themselves, where S cannot be put."
    : "PQ is within 0.01 radian of being a diameter, so comparing the angles alone cannot tell a tangent place; OS must also be parallel to PQ. The two exact places are very close to P and Q.";

/** Where N falls on the line PQ. */
function footPlace(C: Core, s: State, N: Pt): string {
  const len = C.dist(s.P, s.Q);
  const t = ((N.x - s.P.x) * (s.Q.x - s.P.x) + (N.y - s.P.y) * (s.Q.y - s.P.y)) / (len * len);
  if (Math.abs(t) < 1e-9) return "at P";
  if (Math.abs(t - 1) < 1e-9) return "at Q";
  return t < 0 ? "on line PQ beyond P" : t > 1 ? "on line PQ beyond Q" : "between P and Q";
}

/** The line SN against the circle, with nothing about the answer angles. */
function line(C: Core, s: State) {
  const g = C.compute(s);
  const base = { P: pt(s.P), Q: pt(s.Q), S: pt(s.S) };
  if (!g.valid) {
    return {
      ...base, circle: null, N: g.N ? pt(g.N) : null,
      note: "P, Q and S are (nearly) in one straight line, so no circle goes through them.",
    };
  }
  const len = C.dist(s.P, s.Q);
  const u = { x: (s.P.x - s.Q.x) / len, y: (s.P.y - s.Q.y) / len };
  // The normal of PQ is the direction of SN; the line leaves the circle again
  // at the mirror image of S in the diameter parallel to PQ.
  const across = -(s.S.x - g.O.x) * u.y + (s.S.y - g.O.y) * u.x;
  const second = { x: s.S.x + 2 * across * u.y, y: s.S.y - 2 * across * u.x };
  const exact = g.gap < 1e-9;
  return {
    ...base,
    circle: { centre: pt(g.O), radius: r6(g.R) },
    N: pt(g.N), footN: footPlace(C, s, g.N), lengthSN: r6(g.distanceSN),
    SNSquareToPQ: true,
    degreesOSIsFromParallelToPQ: deg(g.gap),
    distanceFromCentreToLineSN: r6(g.R * Math.cos(g.gap)),
    countedAsTouching: g.finished,
    exactlyTangent: exact,
    otherPointWhereLineSNMeetsCircle: exact ? null : pt(second),
    lengthOfChordOnLineSN: exact ? 0 : r6(C.dist(s.S, second)),
    PQIsADiameterWithinTolerance: g.isDiameter,
    ...(g.isDiameter ? { diameterException: diameterNote(exactDiameter(C, s, g)) } : {}),
  };
}

export function actions(): GameActions {
  return {
    look_at_line: {
      describe:
        "Build the picture with the real core from points P, Q, S ({ x, y } on the board, y down; P and Q within x 56..484, y 96..424, S within x 40..500, y 80..440; any left out keeps its opening place): the circle, the foot N, how many degrees OS is from parallel to PQ, and whether the line SN (always square to PQ) cuts the circle or is counted as touching it (within 0.01 radian). It does not give the touching places or the matching angles.",
      args: '{"S":{"x":240,"y":170}}',
      run: (args) => {
        const C = core();
        return line(C, pictureArg(C, args));
      },
    },

    turn_s: {
      describe:
        "A hint short of the answer: turn S round the fixed circle through P, Q and S by each of the angles in turns (1 to 24 values in degrees, -360 to 360; positive is clockwise on the screen) and see how the chord cut off by the line SN shrinks or grows. Places off the board or on P or Q are marked as ones S cannot be put.",
      args: '{"turns":[-40,-20,0,20,40]}',
      run: (args) => {
        const C = core();
        const s = pictureArg(C, args);
        const g = circleOf(C, s);
        const turns = args.turns === undefined || args.turns === null ? [-40, -20, 0, 20, 40] : args.turns;
        if (!Array.isArray(turns) || turns.length < 1 || turns.length > 24 ||
            !turns.every((v) => isNumber(v) && Math.abs(v) <= 360)) {
          throw new Error('argument "turns" must be an array of 1 to 24 numbers of degrees from -360 to 360');
        }
        const a0 = Math.atan2(s.S.y - g.O.y, s.S.x - g.O.x);
        return {
          P: pt(s.P), Q: pt(s.Q), circle: { centre: pt(g.O), radius: r6(g.R) },
          rows: (turns as number[]).map((turn) => {
            const a = a0 + (turn * Math.PI) / 180;
            const S = { x: g.O.x + g.R * Math.cos(a), y: g.O.y + g.R * Math.sin(a) };
            const onTop = C.dist(S, s.P) < C.MIN_DIST || C.dist(S, s.Q) < C.MIN_DIST;
            if (onTop || !inside(C, "S", S)) {
              return { turn, S: pt(S), sCanBePutThere: false, why: onTop ? "on top of P or Q" : "outside the picture" };
            }
            const v = line(C, { ...s, S }) as { degreesOSIsFromParallelToPQ: number; lengthOfChordOnLineSN: number; countedAsTouching: boolean };
            return {
              turn, S: pt(S), sCanBePutThere: true,
              degreesOSIsFromParallelToPQ: v.degreesOSIsFromParallelToPQ,
              lengthOfChordOnLineSN: v.lengthOfChordOnLineSN,
              countedAsTouching: v.countedAsTouching,
            };
          }),
        };
      },
    },

    measure_angles: {
      describe:
        "This points at the answer, so use it once the learner has an idea. For points P, Q, S (as in look_at_line) measure angle PQS against angle SQT (QT a diameter) and angle QPS against angle SPU (PU a diameter; the page calls that end T too).",
      args: '{"S":{"x":240,"y":170}}',
      run: (args) => {
        const C = core();
        const s = pictureArg(C, args);
        const g = circleOf(C, s);
        const rows = g.tries.map((t) => ({
          vertex: t.from,
          diameter: `${t.from}${t.from === "Q" ? "T" : "U"}`,
          otherEndOfDiameter: pt(t.T),
          angleWithPQ: { name: t.from === "Q" ? "PQS" : "QPS", degrees: deg(t.withPQ) },
          angleWithDiameter: { name: t.from === "Q" ? "SQT" : "SPU", degrees: deg(t.withDiameter) },
          differenceInDegrees: deg(Math.abs(t.withPQ - t.withDiameter)),
          equalWithinTolerance: t.equal,
        }));
        return {
          rows,
          degreesOSIsFromParallelToPQ: deg(g.gap),
          countedAsTouching: g.finished,
          ...(g.isDiameter ? { diameterException: diameterNote(exactDiameter(C, s, g)) } : {}),
        };
      },
    },

    find_spots: {
      describe:
        "This gives away the answer, so let the learner try first. For the circle through P, Q, S (as in look_at_line) find the two places where the line SN is tangent (the ends of the diameter parallel to PQ), whether S can be put there on this board, and the equal angles and lengths at each.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = pictureArg(C, args);
        const g = circleOf(C, s);
        const M = { x: (s.P.x + s.Q.x) / 2, y: (s.P.y + s.Q.y) / 2 };
        return {
          circle: { centre: pt(g.O), radius: r6(g.R) },
          midpointMOfPQ: pt(M),
          spots: g.spots.map((spot) => {
            const S = { x: spot.x, y: spot.y };
            const onTop = C.dist(S, s.P) < C.MIN_DIST || C.dist(S, s.Q) < C.MIN_DIST;
            const onBoard = inside(C, "S", S);
            const head = {
              nearer: spot.near, S: pt(S), sCanBePutThere: !onTop && onBoard,
              ...(onTop ? { why: "it is on top of P or Q, or closer to it than the page allows" }
                : !onBoard ? { why: "it is outside the picture" } : {}),
            };
            if (onTop) return head;
            const V = spot.near === "P" ? s.Q : s.P;
            const W = spot.near === "P" ? s.P : s.Q;
            const T = { x: 2 * g.O.x - V.x, y: 2 * g.O.y - V.y };
            const at = C.compute({ ...s, S });
            return {
              ...head,
              equalAngles: spot.near === "P" ? "PQS = SQT, where QT is a diameter" : "QPS = SPT, where PT is a diameter",
              withPQDegrees: deg(C.angleAt(V, W, S)),
              withDiameterDegrees: deg(C.angleAt(V, S, T)),
              angleOSVDegrees: deg(C.angleAt(S, g.O, V)),
              lengthSN: at.valid ? r6(at.distanceSN) : null,
              lengthOM: r6(C.dist(g.O, M)),
              lengthMN: at.valid ? r6(C.dist(M, at.N)) : null,
            };
          }),
          why:
            "A tangent at S is square to the radius OS, and SN is square to PQ, so SN is tangent exactly when OS is parallel to PQ. Then angle OSV = angle OVS (OS = OV are radii) and angle OSV = the angle between VS and PQ (alternate angles), where V is Q for the place nearer P and P for the place nearer Q.",
          ...(g.isDiameter ? { diameterException: diameterNote(exactDiameter(C, s, g)) } : {}),
        };
      },
    },
  };
}

/** The saved picture, checked, then measured by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Secant, Normal, Tangent state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const P = readPoint(C, state.P, "P", "saved P");
  const Q = readPoint(C, state.Q, "Q", "saved Q");
  const S = readPoint(C, state.S, "S", "saved S");
  const { mode, names, moves } = state;
  if (mode !== "circle" && mode !== "adjust") throw new Error('saved mode must be "circle" or "adjust"');
  if (typeof names !== "boolean") throw new Error("saved names must be true or false");
  if (!isNumber(moves) || !Number.isInteger(moves) || moves < 0) {
    throw new Error("saved moves must be a whole number, 0 or more");
  }
  const s: State = { P, Q, S, mode, names, moves };
  apart(C, s);
  if (moves === 0 && (["P", "Q", "S"] as const).some((n) => C.dist(s[n], C.START[n]) > 1e-9)) {
    throw new Error("saved moves is 0 but the points are not in their opening places");
  }
  const g = C.compute(s);
  const result = C.result(s);
  const shown = g.valid && g.finished
    ? {
        shownOnScreen: {
          nearer: g.other,
          equalAngles: `${g.other}${g.from}S = S${g.from}T, where ${g.from}T is a diameter`,
          T: pt(g.T),
          angleWithPQDegrees: deg(g.withPQ),
          angleWithDiameterDegrees: deg(g.withDiameter),
          angleOSVDegrees: deg(g.atS),
        },
      }
    : {};
  const forTheTutor = !g.valid
    ? "There is no circle at the moment: suggest moving P or Q off the line, or S with Adjust circle chosen."
    : g.finished
      ? "The learner has found a place where the line SN is counted as touching the circle (OS within 0.01 radian of parallel to PQ). Ask why the marked angles are equal, and whether there is a second place."
      : "The page asks where S must be and which angles then match; this reading leaves the places and those angles out. " +
        "SN is square to PQ wherever S is: what is wanted is that the line only touches the circle. " +
        "Ask what a tangent does with the radius OS. turn_s is a hint; find_spots gives the answer when they are ready.";
  return {
    ...line(C, s),
    mode,
    howSMoves: mode === "circle" ? "S slides round the circle" : "S moves freely and redefines the circle",
    namesShown: names,
    moves,
    result,
    ...shown,
    forTheTutor,
  };
}
