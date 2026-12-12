/*
 * run_game_logic actions and saved-position reader for Represent.
 *
 * Everything is computed with the game's real core
 * (represent/represent-core.js, copied into src/generated/cores/ at build time
 * as cores["represent"]). The star {N/Q} puts dot k at angle k*Q*360/N, so its
 * dots form one thread exactly when gcd(N, Q) = 1, and the Hint picture behind
 * the checkbox is the same N dots relabelled in thread order as a plain N-gon.
 * A drag starts on an empty dot and puts a coin on an empty neighbour, so a dot
 * with coins on both sides can never receive one and N-1 coins is the most
 * possible. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt {
  x: number;
  y: number;
}

interface RepresentState {
  n: number;
  q: number;
  reached: number[];
  moves: number;
  hint: boolean;
  explored: boolean;
}

interface RepresentLayout {
  step: number;
  radius: number;
  leftCenter: Pt;
  rightCenter: Pt;
  leftDots: Pt[];
  rightDots: Pt[];
}

interface RepresentCoreType {
  MIN_N: number;
  MAX_N: number;
  MIN_Q: number;
  MAX_Q: number;
  DEFAULT_N: number;
  DEFAULT_Q: number;
  gcd(a: number, b: number): number;
  coprime(n: number, q: number): boolean;
  blank(n: number, q: number): boolean;
  reciprocal(n: number, q: number): number;
  neighbours(n: number, i: number): number[];
  start(options?: { n?: number; q?: number; hint?: boolean }): RepresentState;
  symbol(s: RepresentState): string;
  isReached(s: RepresentState, i: number): boolean;
  flags(s: RepresentState): number[];
  place(s: RepresentState, from: number, to: number): RepresentState | null;
  legalMoves(s: RepresentState): { from: number; to: number }[];
  isIndependent(s: RepresentState): boolean;
  goal(s: RepresentState): boolean;
  stuck(s: RepresentState): boolean;
  result(s: RepresentState): string | null;
  describe(s: RepresentState): string;
  layout(n: number, q: number, width: number, height: number): RepresentLayout;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): RepresentCoreType => {
  const entry = (cores as unknown as Record<string, { RepresentCore: RepresentCoreType } | undefined>)["represent"];
  if (!entry?.RepresentCore) {
    throw new Error(
      'the generated cores have no "represent" entry yet: add ' +
        '"represent/represent-core.js": ["RepresentCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.RepresentCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const int = (v: unknown, label: string): number => {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error(`${label} must be an integer, got ${JSON.stringify(v)}`);
  return n;
};

const inRange = (v: unknown, lo: number, hi: number, label: string): number => {
  const n = int(v, label);
  if (n < lo || n > hi) throw new Error(`${label} must be from ${lo} to ${hi}, got ${n}`);
  return n;
};

/** N and Q as the page keeps them: the applet's ranges, with Q at most N-1. */
function nq(args: Json, C: RepresentCoreType): { n: number; q: number } {
  const n = args.n === undefined || args.n === null ? C.DEFAULT_N : inRange(args.n, C.MIN_N, C.MAX_N, '"n"');
  const q = args.q === undefined || args.q === null ? C.DEFAULT_Q : inRange(args.q, C.MIN_Q, C.MAX_Q, '"q"');
  if (q > n - 1) throw new Error(`"q" must be at most n - 1 = ${n - 1} (the page pulls Q below N), got ${q}`);
  return { n, q };
}

function side(args: Json, key: string, fallback: number, min: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const x = num(args, key);
  if (x < min) throw new Error(`"${key}" must be at least ${min}, got ${x}`);
  return x;
}

/**
 * The number of maximal stretches of empty dots around the cycle. The whole
 * cycle counts as one stretch when no coin is down.
 */
function emptyStretches(flags: number[]): number {
  const n = flags.length;
  if (n === 0) return 0;
  if (flags.every((f) => f === 0)) return 1;
  let runs = 0;
  for (let i = 0; i < n; i++) if (!flags[i] && flags[(i + n - 1) % n]) runs++;
  return runs;
}

interface Reading {
  n: number;
  q: number;
  symbol: string;
  star: {
    gcd: number;
    polygons: number;
    verticesPerPolygon: number;
    singleThread: boolean;
    reciprocal: number | null;
  };
  blank: boolean;
  coins: number;
  flags: number[];
  deadDots: number[];
  emptyStretches: number;
  mostCoinsReachable: number;
  goal: boolean;
  goalStillReachable: boolean;
  noTwoCoinsTouch: boolean;
  stuck: boolean;
  legalMoveCount: number;
  legalMoves: { from: number; to: number }[];
  result: string | null;
  status: string;
}

/** What the core says about a position, without the page's saved fields. */
function summary(C: RepresentCoreType, s: RepresentState): Reading {
  const n = s.n;
  const q = s.q;
  const g = C.gcd(n, q);
  const blank = C.blank(n, q);
  const flags = C.flags(s);
  const deadDots: number[] = [];
  for (let i = 0; i < n; i++) {
    if (flags[i]) continue;
    const nb = C.neighbours(n, i);
    if (flags[nb[0]] && flags[nb[1]]) deadDots.push(i);
  }
  const stretches = emptyStretches(flags);
  const legalMoves = C.legalMoves(s);
  // A stretch of L empty dots between coins can be filled down to one empty
  // dot (L-1 coins), so at most N - stretches coins can ever be down; with no
  // coins the single stretch gives N-1. A blank star refuses every drag.
  const mostCoinsReachable = blank ? s.reached.length : Math.max(s.reached.length, n - stretches);
  const goal = C.goal(s);
  return {
    n,
    q,
    symbol: C.symbol(s),
    star: {
      gcd: g,
      polygons: g,
      verticesPerPolygon: n / g,
      singleThread: g === 1,
      reciprocal: C.coprime(n, q) ? C.reciprocal(n, q) : null,
    },
    blank,
    coins: s.reached.length,
    flags,
    deadDots,
    emptyStretches: stretches,
    mostCoinsReachable,
    goal,
    goalStillReachable: goal || (!blank && mostCoinsReachable === n - 1),
    noTwoCoinsTouch: C.isIndependent(s),
    stuck: C.stuck(s),
    legalMoveCount: legalMoves.length,
    legalMoves,
    result: C.result(s),
    status: C.describe(s),
  };
}

/** Why the applet would refuse a drag, in the core's own terms. */
function whyNot(C: RepresentCoreType, s: RepresentState, from: number, to: number): string {
  if (C.blank(s.n, s.q)) {
    return `{${s.n}/${s.q}} is ${C.gcd(s.n, s.q)} polygons, not one thread, so the applet refuses every drag`;
  }
  if (!Number.isInteger(from) || from < 0 || from >= s.n) return `dot ${from} is not on the star`;
  if (!Number.isInteger(to) || to < 0 || to >= s.n) return `dot ${to} is not on the star`;
  if (from === to) return "a drag must end on a different dot";
  if (C.isReached(s, from)) return `dot ${from} already has a coin, so a drag cannot start there`;
  if (C.isReached(s, to)) return `dot ${to} already has a coin`;
  return `dots ${from} and ${to} are not neighbours`;
}

function readMoves(raw: unknown): [number, number][] {
  if (!Array.isArray(raw)) throw new Error('"moves" must be an array of [from, to] dot pairs');
  return raw.map((m, i) => {
    if (!Array.isArray(m) || m.length !== 2) {
      throw new Error(`moves[${i}] must be a [from, to] pair, got ${JSON.stringify(m)}`);
    }
    return [int(m[0], `moves[${i}][0]`), int(m[1], `moves[${i}][1]`)];
  });
}

export function actions(): GameActions {
  return {
    star: {
      describe:
        "Lay out the star {N/Q} exactly as the core draws it: the left dots at angle k*Q*360/N, the right dots as the plain loop behind the Hint checkbox, and the structure gcd(N, Q) polygons of N/g dots. Also gives the thread order and, when the dots are one thread, which star dot each loop slot shows.",
      args: '{ "n": 8, "q": 3 }',
      run: (args) => {
        const C = core();
        const { n, q } = nq(args, C);
        const width = side(args, "width", 400, 1);
        const height = side(args, "height", 270, 61);
        const s = C.start({ n, q });
        const g = C.gcd(n, q);
        const threadFromZero: number[] = [];
        for (let k = 0; k < n / g; k++) threadFromZero.push((k * q) % n);
        const coprime = C.coprime(n, q);
        const r = coprime ? C.reciprocal(n, q) : null;
        const hintLoop =
          coprime && r !== null
            ? {
                note: "Loop slot k (the plain N-gon on the right) shows star dot k*r mod N, where r*Q = 1 (mod N).",
                reciprocal: r,
                slotToStarDot: Array.from({ length: n }, (_, k) => (k * r) % n),
                starDotToSlot: Array.from({ length: n }, (_, j) => (j * q) % n),
              }
            : {
                note: `N = ${n} and Q = ${q} share the factor ${g}, so there is no reciprocal and the Hint loop is not drawn; the star is ${g} polygons of ${n / g} dots.`,
                reciprocal: null,
                slotToStarDot: null,
                starDotToSlot: null,
              };
        const L = C.layout(n, q, width, height);
        return {
          n,
          q,
          symbol: C.symbol(s),
          blank: C.blank(n, q),
          structure: {
            gcd: g,
            polygons: g,
            verticesPerPolygon: n / g,
            singleThread: g === 1,
            threadFromZero,
          },
          hintLoop,
          layout: L,
          note:
            "Left dots are the star; right dots are the same N dots as one plain loop (the Hint picture). " +
            (g === 1
              ? "Walking the edges visits the dots 0, Q, 2Q, ... modulo N and returns to 0 after N steps, so the thread is one loop."
              : `Walking the edges visits 0, Q, 2Q, ... and returns to 0 after N/g = ${n / g} steps, so the picture is ${g} overlapping polygons.`),
        };
      },
    },

    play: {
      describe:
        "Start {N/Q} empty and apply [from, to] drags through the core: a drag starts on an empty dot and puts a coin on an empty neighbour (the start stays empty). Stops at the first drag the applet would refuse, then reports the coins, dead dots, empty stretches and the most coins still reachable.",
      args: '{ "n": 8, "q": 3, "moves": [[0, 1], [3, 2], [7, 0], [4, 3], [5, 4], [6, 5], [7, 6]] }',
      run: (args) => {
        const C = core();
        const { n, q } = nq(args, C);
        const moves = readMoves(args.moves);
        let s = C.start({ n, q });
        const steps: Json[] = [];
        let stoppedAt: Json | null = null;
        for (let i = 0; i < moves.length; i++) {
          const [from, to] = moves[i];
          const next = C.place(s, from, to);
          if (!next) {
            const why = whyNot(C, s, from, to);
            stoppedAt = { move: i, from, to, why };
            steps.push({ move: i, from, to, placed: false, why });
            break;
          }
          s = next;
          steps.push({ move: i, from, to, placed: true, coinAt: to, coins: s.reached.length, status: C.describe(s) });
        }
        return {
          ...summary(C, s),
          moves: steps,
          stoppedAt,
          note:
            "A drag starts on an empty dot and fills an empty neighbour; the start stays empty. " +
            "A dot with coins on both sides can never receive one, so N-1 coins is the most possible, and splitting the empty stretch lowers how many can still be reached.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Represent state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Represent position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Represent position: ${why}`);
  };
  const n = Number(state.n);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    bad(`"n" must be an integer from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(state.n)}`);
  }
  const q = Number(state.q);
  if (!Number.isInteger(q) || q < C.MIN_Q || q > C.MAX_Q) {
    bad(`"q" must be an integer from ${C.MIN_Q} to ${C.MAX_Q}, got ${JSON.stringify(state.q)}`);
  }
  if (q > n - 1) bad(`"q" must be at most n - 1 = ${n - 1}, got ${q}`);
  const rawReached = state.reached;
  if (!Array.isArray(rawReached)) bad(`"reached" must be an array of dot numbers, got ${JSON.stringify(rawReached)}`);
  const reached: number[] = [];
  (rawReached as unknown[]).forEach((v, i) => {
    const dot = Number(v);
    if (!Number.isInteger(dot) || dot < 0 || dot >= n) {
      bad(`reached[${i}] must be a dot number from 0 to ${n - 1}, got ${JSON.stringify(v)}`);
    }
    if (reached.includes(dot)) bad(`"reached" has dot ${dot} more than once`);
    reached.push(dot);
  });
  const rawHint = state.hint;
  if (typeof rawHint !== "boolean") bad(`"hint" must be true or false, got ${JSON.stringify(rawHint)}`);
  const hint = rawHint === true;
  const rawGoal = state.goal;
  if (typeof rawGoal !== "boolean") bad(`"goal" must be true or false, got ${JSON.stringify(rawGoal)}`);
  const savedGoal = rawGoal === true;
  const moves = Number(state.moves);
  if (!Number.isInteger(moves) || moves < 0) {
    bad(`"moves" must be a non-negative integer, got ${JSON.stringify(state.moves)}`);
  }

  const s: RepresentState = { n, q, reached, moves, hint, explored: moves > 0 };
  const reading = summary(C, s);
  const g = C.gcd(n, q);
  return {
    valid: true,
    ...reading,
    reached,
    hint,
    moves,
    savedGoal,
    goalMatchesSaved: reading.goal === savedGoal,
    finished: reading.result === null ? null : reading.result === "done",
    note: C.blank(n, q)
      ? `N = ${n} and Q = ${q} share the factor ${g}, so the star is ${g} polygons of ${n / g} dots, not one thread, and the applet refuses every drag; the saved coins are only a picture.`
      : `${g === 1 ? `The star is one thread of ${n} dots` : `The star is ${g} polygons of ${n / g} dots`}. A dot with coins on both sides can never receive one, so N-1 = ${n - 1} coins is the most possible; from here at most ${reading.mostCoinsReachable} can be reached${reading.goalStillReachable ? "" : ", so the N-1 goal is already out of reach"}.`,
  };
}
