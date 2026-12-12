/*
 * run_game_logic actions and saved-position reader for Memory Wheel.
 *
 * Everything is computed with the game's real core
 * (memory-wheel/memory-wheel-core.js, copied into src/generated/cores/ at
 * build time as cores["memory-wheel"]). A de Bruijn cycle is a ring of
 * radix^n symbols in which every string of n symbols appears exactly once
 * reading round the ring. The applet builds one greedily: write n zeros, then
 * keep adding the largest symbol that makes a not-yet-seen string of the last
 * n symbols. The string has radix^n + n - 1 symbols (the last n - 1 repeat the
 * start); the page shows at most CAP symbols and cuts it with ", etc.". The
 * player slides a window of n symbols round the ring. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface WheelState {
  n: number;
  radix: number;
  text: string;
  length: number;
  ring: string;
  lengthText: string;
  truncated: boolean;
  at: number;
}

interface WheelCoreType {
  MIN: number;
  MAX: number;
  DEFAULT_N: number;
  DEFAULT_RADIX: number;
  CAP: number;
  SYMBOLS: string;
  start(options?: { n?: number; radix?: number }): WheelState;
  generate(n: number, radix: number, cap: number): number[] | null;
  windowAt(state: WheelState, at: number): string | null;
  ringSize(state: WheelState): number;
  positions(state: WheelState): number;
  move(state: WheelState, m: unknown): WheelState | null;
  result(state: WheelState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): WheelCoreType => {
  const entry = (cores as unknown as Record<string, { MemoryWheelCore: WheelCoreType } | undefined>)["memory-wheel"];
  if (!entry?.MemoryWheelCore) {
    throw new Error(
      'the generated cores have no "memory-wheel" entry yet: add ' +
      '"memory-wheel/memory-wheel-core.js": ["MemoryWheelCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MemoryWheelCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Largest ring the actions will build in full (search and verify). */
const FULL_LIMIT = 200000;

function intArg(C: WheelCoreType, args: Json, key: string, fallback: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < C.MIN || v > C.MAX) {
    throw new Error(`argument "${key}" must be a whole number from ${C.MIN} to ${C.MAX}, got ${JSON.stringify(args[key])}`);
  }
  return v;
}

/** The whole greedy string as symbols, for a ring small enough to build. */
function fullText(C: WheelCoreType, n: number, radix: number): string {
  const size = Math.pow(radix, n);
  if (size > FULL_LIMIT) {
    throw new Error(`the ring has ${size} places; this action builds rings of at most ${FULL_LIMIT} (for example radix 2 up to n 17 is out of range, radix 2 n 12 or radix 3 n 9 is fine)`);
  }
  const digits = C.generate(n, radix, size + n - 1);
  if (!digits) throw new Error("the greedy rule got stuck (the applet would print ERROR)");
  return digits.map((d) => C.SYMBOLS[d]).join("");
}

/** True if each of the radix^n strings of n symbols appears exactly once round the ring. */
function isDeBruijn(text: string, n: number, radix: number): boolean {
  const size = Math.pow(radix, n);
  const seen = new Set<string>();
  for (let i = 0; i < size; i++) {
    let w = "";
    for (let k = 0; k < n; k++) w += text[(i + k) % size];
    seen.add(w);
  }
  return seen.size === size;
}

export function actions(): GameActions {
  return {
    build: {
      describe:
        "Build the applet's greedy string for `n` (2 to 15, default 5) and `radix` (2 to 15, default 2): the ring has radix^n places and the string radix^n + n - 1 symbols. Returns the first `shown` symbols (default 64, at most the page's 1000). For rings of at most 200000 places it also checks that every string of n symbols appears exactly once round the ring.",
      args: '{ "n": 4, "radix": 2, "shown": 40 }',
      run: (args) => {
        const C = core();
        const n = intArg(C, args, "n", C.DEFAULT_N);
        const radix = intArg(C, args, "radix", C.DEFAULT_RADIX);
        const shown = num(args, "shown", 64);
        if (!Number.isInteger(shown) || shown < 1 || shown > C.CAP) {
          throw new Error(`argument "shown" must be a whole number from 1 to ${C.CAP}, got ${JSON.stringify(args.shown)}`);
        }
        const s = C.start({ n, radix });
        const size = Math.pow(radix, n);
        const prefix = s.text.slice(0, shown);
        let verified: boolean | null = null;
        if (size <= FULL_LIMIT) verified = isDeBruijn(fullText(C, n, radix), n, radix);
        return {
          n, radix,
          ringSize: s.ring,
          stringLength: s.lengthText,
          text: prefix,
          shownSymbols: prefix.length,
          pageShowsWholeString: !s.truncated,
          everyStringExactlyOnce: verified,
          note: verified === null
            ? "The ring is too large to check here; the greedy rule is proved to give a de Bruijn cycle for every n and radix."
            : "Reading round the ring, each of the radix^n strings of n symbols appears exactly once. This is a demo with nothing to win or lose.",
        };
      },
    },

    find: {
      describe:
        "Find where a string of `n` symbols sits on the greedy ring for `n` and `radix` (ring of at most 200000 places). `pattern` uses the page's symbols 0-9 then A-E. Returns the place (0-based, and as the page counts it from 1) and the window there; every string of n symbols has exactly one place.",
      args: '{ "n": 5, "radix": 2, "pattern": "10110" }',
      run: (args) => {
        const C = core();
        const n = intArg(C, args, "n", C.DEFAULT_N);
        const radix = intArg(C, args, "radix", C.DEFAULT_RADIX);
        const pattern = String(args.pattern ?? "").toUpperCase();
        const alphabet = C.SYMBOLS.slice(0, radix);
        if (pattern.length !== n || [...pattern].some((c) => !alphabet.includes(c))) {
          throw new Error(`argument "pattern" must be ${n} symbols from ${alphabet}, got ${JSON.stringify(args.pattern)}`);
        }
        const text = fullText(C, n, radix);
        const size = Math.pow(radix, n);
        const places: number[] = [];
        for (let i = 0; i < size; i++) {
          let w = "";
          for (let k = 0; k < n; k++) w += text[(i + k) % size];
          if (w === pattern) places.push(i);
        }
        return {
          n, radix, pattern,
          ringSize: size,
          place: places[0] ?? null,
          pageShowsPlace: places.length ? places[0]! + 1 : null,
          occurrences: places.length,
          note: "Reading round the ring, the string occurs exactly once; the page counts the window's places from 1.",
        };
      },
    },
  };
}

/** The saved position, accepted only if it is the one the core builds for that n and radix. */
function savedState(C: WheelCoreType, state: Json): WheelState {
  const bad = (why: string): never => {
    throw new Error(`saved Memory Wheel position: ${why}`);
  };
  const { n, radix, at } = state;
  for (const [k, v] of [["n", n], ["radix", radix]] as const) {
    if (!Number.isInteger(v) || (v as number) < C.MIN || (v as number) > C.MAX) {
      bad(`"${k}" must be a whole number from ${C.MIN} to ${C.MAX}, got ${JSON.stringify(v)}`);
    }
  }
  const s = C.start({ n: n as number, radix: radix as number });
  for (const k of ["text", "length", "ring", "lengthText", "truncated"] as const) {
    if (state[k] !== s[k]) {
      bad(`"${k}" should be ${JSON.stringify(s[k])} for n = ${s.n}, radix = ${s.radix}, got ${JSON.stringify(state[k])}`);
    }
  }
  const known = C.positions(s);
  if (!Number.isInteger(at) || (at as number) < 0 || (at as number) >= known) {
    bad(`"at" must be a whole number from 0 to ${known - 1}, got ${JSON.stringify(at)}`);
  }
  const moved = C.move(s, { at });
  if (!moved) bad(`"at" ${JSON.stringify(at)} is not a place the window can be at`);
  return moved as WheelState;
}

/** What the core says about the window the player has on the ring. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Memory Wheel state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Memory Wheel position must be an object { n, radix, text, length, ring, lengthText, truncated, at }");
  }
  const C = core();
  const s = savedState(C, state);
  const w = C.windowAt(s, s.at);
  return {
    n: s.n,
    radix: s.radix,
    ringSize: s.ring,
    stringLength: s.lengthText,
    at: s.at,
    place: s.at + 1,
    placesShown: C.positions(s),
    window: w,
    pageShowsWholeString: !s.truncated,
    result: C.result(s),
    finished: false,
    note: `The window sits at place ${s.at + 1} and reads ${w}; no other place on the ring reads ${w}. This is a demo with nothing to win or lose.`,
  };
}
