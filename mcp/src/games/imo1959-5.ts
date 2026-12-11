/*
 * run_game_logic actions and saved-position reader for Squares in Circles
 * (IMO 1959, Problem 5).
 *
 * Everything is computed with the game's real core
 * (imo1959-5/imo1959-5-core.js, copied into src/generated/cores/ at build time
 * as cores["imo1959-5"]). M is a point on the line AB; squares AMCD and MBEF
 * stand on AM and MB on the same side of AB, with circumcircles centred at P
 * and Q. Their second crossing N is also where AF and BC meet. The line MN
 * always passes through S, the bottom of the circle with AB as diameter; the
 * midpoint T of PQ stays a quarter of AB above AB, running over a segment;
 * and the circle with PQ as diameter passes through M and U, where the
 * diagonals AC and BF meet. The key idea: a square's circumcircle turns its
 * side into a quarter circle, so N sees AM and MB under 45 degrees each,
 * angle ANB is a right angle, and MN bisects it, which sends MN through S.
 * Board coordinates are the page's: x to the right, y downwards, with A, B
 * and M on the horizontal base y = 380. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circle { x: number; y: number; r: number; }
interface Segment { p: Pt; q: Pt; }

interface State {
  A: Pt; B: Pt; M: Pt;
  statement1: boolean; statement2: boolean; statement3: boolean;
  extra: boolean; hint: boolean; names: boolean;
  explored: boolean;
  moves: number;
}

interface Computed {
  A: Pt; B: Pt; M: Pt;
  C: Pt; D: Pt; E: Pt; F: Pt;
  P: Pt; Q: Pt; T: Pt;
  circleT: Circle; circleA: Circle; circleB: Circle;
  N: Pt | null; Nline: Pt | null; MN: Segment | null;
  circle: Circle; S: Pt; U: Pt;
  PP: Pt; QQ: Pt; PQ: Segment;
  P0: Pt; Q0: Pt; nice: Pt;
}

interface CoreType {
  VIEW: { width: number; height: number };
  BASE_Y: number; EDGE: number; MIN_L: number; MAX_L: number; MARGIN: number;
  HANDLES: string[]; OPTIONS: string[];
  start(options?: Partial<State>): State;
  compute(state: State): Computed;
  withPoint(state: State, name: string, q: Pt): State;
  withOption(state: State, name: string, value: boolean): State;
  result(state: State): string | null;
  dist(p: Pt, q: Pt): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { IMO1959Core: CoreType } | undefined>)["imo1959-5"];
  if (!entry?.IMO1959Core) {
    throw new Error(
      'the generated cores have no "imo1959-5" entry yet: add ' +
      '"imo1959-5/imo1959-5-core.js": ["IMO1959Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.IMO1959Core;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const circleOf = (c: Circle) => ({ centre: pt(c), radius: r6(c.r) });
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * The construction at a position and the residuals of the page's claims.
 * N can coincide with M (when M is A or B); then MN has no length and the
 * angle and line checks are null.
 */
function picture(C: CoreType, s: State) {
  const d = C.compute(s);
  const AB = C.dist(s.A, s.B);
  const N = d.N, Nline = d.Nline;
  const MN = N ? C.dist(s.M, N) : null;
  const sOnMN = N && MN !== null && MN > 1e-9
    ? Math.abs((N.x - s.M.x) * (d.S.y - s.M.y) - (N.y - s.M.y) * (d.S.x - s.M.x)) / MN
    : null;
  const angle = (() => {
    if (!N) return null;
    const u = { x: N.x - s.A.x, y: N.y - s.A.y };
    const v = { x: N.x - s.B.x, y: N.y - s.B.y };
    if (!(Math.hypot(u.x, u.y) > 1e-9 && Math.hypot(v.x, v.y) > 1e-9)) return null;
    return (Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y) * 180) / Math.PI;
  })();
  return {
    A: pt(s.A), B: pt(s.B), M: pt(s.M),
    base: {
      lengthAB: r6(AB),
      lengthAM: r6(C.dist(s.A, s.M)),
      lengthMB: r6(C.dist(s.M, s.B)),
    },
    mInsideAB: s.M.x >= s.A.x && s.M.x <= s.B.x,
    mBeyondAB: r6(Math.max(0, s.A.x - s.M.x, s.M.x - s.B.x)),
    points: {
      C: pt(d.C), D: pt(d.D), E: pt(d.E), F: pt(d.F),
      P: pt(d.P), Q: pt(d.Q), T: pt(d.T),
      N: N ? pt(N) : null,
      Nline: Nline ? pt(Nline) : null,
      S: pt(d.S), U: pt(d.U),
      PP: pt(d.PP), QQ: pt(d.QQ), P0: pt(d.P0), Q0: pt(d.Q0),
    },
    circles: {
      onAM: circleOf(d.circleA),
      onMB: circleOf(d.circleB),
      onPQ: circleOf(d.circleT),
      onAB: circleOf(d.circle),
    },
    tRunsOver: { from: pt(d.PQ.p), to: pt(d.PQ.q) },
    checks: {
      nIsWhereAFandBCMeet: N !== null && Nline !== null && gap(N, Nline) < 1e-9,
      angleANBDegrees: angle === null ? null : r6(angle),
      nOnTheCircleOnAB: N === null ? null : r6(Math.abs(gap(N, d.circle) - d.circle.r)),
      tIsQuarterABAboveAB: r6(Math.abs(s.A.y - d.T.y - AB / 4)),
      sOnMN: sOnMN === null ? null : r6(sOnMN),
      mnLength: MN === null ? null : r6(MN),
      circleOnPQThroughM: r6(Math.abs(gap(s.M, d.circleT) - d.circleT.r)),
      circleOnPQThroughU: r6(Math.abs(gap(d.U, d.circleT) - d.circleT.r)),
    },
    result: C.result(s),
    finished: s.explored,
  };
}

const NOTE =
  "Board coordinates are the page's: x to the right, y down, and A, B and M sit on the base y = 380. " +
  "P and Q are the centres of the circumcircles of the squares on AM and MB; N is their second crossing, also where AF and BC meet; " +
  "S is the bottom of the circle on AB as diameter; T is the midpoint of PQ and runs over tRunsOver; U is where the diagonals AC and BF meet. " +
  "The checks are residuals in board units (or degrees), all near zero when the theorem holds. N can coincide with M when M is A or B, and then the angle and line checks are null. " +
  "This is a demo with nothing to win or lose: the core marks it done once the page has been explored.";

/** An x on the base, between the board's edges. */
function baseX(C: CoreType, args: Json, key: string, fallback: number): number {
  const x = num(args, key, fallback);
  if (!(x >= C.EDGE && x <= C.VIEW.width - C.EDGE)) {
    throw new Error(
      `argument "${key}" must be on the board (x ${C.EDGE} to ${C.VIEW.width - C.EDGE}), got ${JSON.stringify(args[key])}`,
    );
  }
  return x;
}

export function actions(): GameActions {
  return {
    squares: {
      describe:
        "Place A, B and M on the horizontal base (only x matters) and draw the two squares, their circumcircles and the second crossing N with the core. Returns the computed points, the four circles, and the residuals of the page's claims: N is where AF and BC meet, angle ANB is 90 degrees, N is on the circle on AB, MN passes through S, T stays a quarter of AB above AB, and the circle on PQ passes through M and U.",
      args: '{ "A": 155, "B": 450, "M": 350 }',
      run: (args) => {
        const C = core();
        const start = C.start();
        const ax = baseX(C, args, "A", start.A.x);
        const bx = baseX(C, args, "B", start.B.x);
        const mx = baseX(C, args, "M", start.M.x);
        if (!(bx - ax >= C.MIN_L && bx - ax <= C.MAX_L)) {
          throw new Error(`AB must be ${C.MIN_L} to ${C.MAX_L} long, got ${r6(bx - ax)} (A ${ax}, B ${bx})`);
        }
        const mlo = Math.max(C.EDGE, ax - C.MARGIN);
        const mhi = Math.min(C.VIEW.width - C.EDGE, bx + C.MARGIN);
        if (!(mx >= mlo && mx <= mhi)) {
          throw new Error(`M must stay within ${C.MARGIN} of the segment AB (x ${r6(mlo)} to ${r6(mhi)}), got ${mx}`);
        }
        const s: State = {
          ...start,
          A: { x: ax, y: C.BASE_Y },
          B: { x: bx, y: C.BASE_Y },
          M: { x: mx, y: C.BASE_Y },
        };
        return { ...picture(C, s), note: NOTE };
      },
    },

    move_handle: {
      describe:
        "From the opening position, drag handle `handle` (\"A\", \"B\" or \"M\") to x = `x` on the base, exactly as the page does: A and B are clamped so AB stays 180 to 320 long, and M is restricted to the line AB and may leave the segment by at most 60. Returns where the handle was, where the core put it, whether it was clamped, and the picture.",
      args: '{ "handle": "A", "x": 155 }',
      run: (args) => {
        const C = core();
        const handle = String(args.handle ?? "A");
        if (!C.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be "A", "B" or "M", got ${JSON.stringify(args.handle)}`);
        }
        const name = handle as "A" | "B" | "M";
        const x = num(args, "x");
        const before = C.start();
        const s = C.withPoint(before, name, { x, y: C.BASE_Y });
        return {
          handle: name,
          requestedX: x,
          from: pt(before[name]),
          to: pt(s[name]),
          clamped: Math.abs(s[name].x - x) > 1e-9,
          moves: s.moves,
          explored: s.explored,
          ...picture(C, s),
          note: NOTE,
        };
      },
    },
  };
}

/** Rebuild the state the page saved with Track.state, refusing anything the core could not have made. */
function savedState(C: CoreType, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`saved Squares in Circles position: ${why}`);
  };
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
        !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    /* bad() returning never does not narrow an unknown here, so read the checked fields explicitly. */
    const p = v as { x: number; y: number };
    if (p.y !== C.BASE_Y) bad(`"${key}".y must be ${C.BASE_Y}, the base the handles slide on, got ${JSON.stringify(p.y)}`);
    if (!(p.x >= C.EDGE && p.x <= C.VIEW.width - C.EDGE)) {
      bad(`"${key}".x must be on the board (${C.EDGE} to ${C.VIEW.width - C.EDGE}), got ${JSON.stringify(p.x)}`);
    }
    return { x: p.x, y: p.y };
  };
  const A = point("A");
  const B = point("B");
  const M = point("M");
  if (!(B.x - A.x >= C.MIN_L && B.x - A.x <= C.MAX_L)) {
    bad(`AB must be ${C.MIN_L} to ${C.MAX_L} long, got ${r6(B.x - A.x)}`);
  }
  const mlo = Math.max(C.EDGE, A.x - C.MARGIN);
  const mhi = Math.min(C.VIEW.width - C.EDGE, B.x + C.MARGIN);
  if (!(M.x >= mlo && M.x <= mhi)) {
    bad(`M must stay within ${C.MARGIN} of the segment AB (x ${r6(mlo)} to ${r6(mhi)}), got ${M.x}`);
  }
  const flag = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };
  const options = Object.fromEntries(C.OPTIONS.map((key) => [key, flag(key)]));
  const explored = flag("explored");
  const moves = state.moves;
  if (!Number.isInteger(moves) || (moves as number) < 0) {
    bad(`"moves" must be a whole number of moves, got ${JSON.stringify(moves)}`);
  }
  return {
    A, B, M,
    statement1: options.statement1, statement2: options.statement2, statement3: options.statement3,
    extra: options.extra, hint: options.hint, names: options.names,
    explored,
    moves: moves as number,
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Squares in Circles state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Squares in Circles position must be an object with A, B, M, the six option flags, explored and moves");
  }
  const C = core();
  const s = savedState(C, state);
  return {
    valid: true,
    ...picture(C, s),
    options: {
      statement1: s.statement1, statement2: s.statement2, statement3: s.statement3,
      extra: s.extra, hint: s.hint, names: s.names,
    },
    explored: s.explored,
    moves: s.moves,
    note: NOTE,
  };
}
