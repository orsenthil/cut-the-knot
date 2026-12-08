/*
 * run_game_logic actions and saved-position reader for String FSM.
 * Real core: string-fsm/string-fsm-core.js -> src/generated/cores/ at build
 * time; the cutting, the holes, the survivor count and the sentence the page
 * says come from StringFsmCore. This file validates, reports and measures.
 * See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Perm = { p: number[]; o: number };
type S = {
  split: string; word: number[]; iterations: number; mode: string; showLongest: boolean;
  colorful: boolean; randomize: boolean; seed: number; perms: Perm[]; tri: Pt[];
};
type Trema = { id: string; v: Pt[]; n: number };
type Core = {
  SPLITS: string[]; MIN_LEN: number; MAX_LEN: number; MODES: string[]; BOARD: { width: number; height: number };
  pieces(split: string): number; maxIterations(split: string): number;
  start(o?: Partial<S>): S; pattern(s: S): Trema[]; survivors(s: S): number; describe(s: S): string;
  wordText(s: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { StringFsmCore: Core }>)["string-fsm"].StringFsmCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;

/** Parity of a permutation of 1,2,3 (the page's orientation bit equals it). */
const parity = (p: number[]): number => (p[0] === 1 ? (p[1] === 2 ? 0 : 1) : p[0] === 2 ? (p[1] === 3 ? 0 : 1) : (p[1] === 1 ? 0 : 1));

function splitOf(C: Core, v: unknown, label: string): string {
  if (typeof v !== "string" || !C.SPLITS.includes(v)) throw new Error(`${label} must be one of ${C.SPLITS.map((s) => `"${s}"`).join(", ")}`);
  return v;
}
function wordOf(C: Core, v: unknown, split: string, label: string): number[] {
  const M = C.pieces(split);
  const list = typeof v === "string" ? v.split("") : v;
  if (!Array.isArray(list) || list.length < C.MIN_LEN || list.length > C.MAX_LEN) {
    throw new Error(`${label} must be ${C.MIN_LEN} to ${C.MAX_LEN} symbols`);
  }
  return list.map((x, i) => {
    const d = typeof x === "string" && /^[0-9]$/.test(x) ? Number(x) : x;
    if (typeof d !== "number" || !Number.isInteger(d) || d < 0 || d >= M) throw new Error(`${label}[${i}] must be a whole number from 0 to ${M - 1} for the "${split}" cut`);
    return d;
  });
}
function iterOf(C: Core, v: unknown, split: string, label: string): number {
  const hi = C.maxIterations(split);
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > hi) throw new Error(`${label} must be a whole number from 0 to ${hi} for the "${split}" cut`);
  return v;
}

/** A picture from action arguments: split, word, iterations (default as the page opens). */
function picture(C: Core, a: Json): S {
  const split = a.split === undefined ? "4" : splitOf(C, a.split, 'argument "split"');
  const word = a.word === undefined ? [0] : wordOf(C, a.word, split, 'argument "word"');
  const iterations = a.iterations === undefined ? Math.min(5, C.maxIterations(split)) : iterOf(C, a.iterations, split, 'argument "iterations"');
  const s = C.start({ split, word, iterations });
  if (a.showLongest !== undefined) {
    if (typeof a.showLongest !== "boolean") throw new Error('argument "showLongest" must be true or false');
    s.showLongest = a.showLongest;
  }
  return s;
}

function report(C: Core, s: S) {
  const M = C.pieces(s.split), N = s.iterations;
  const kept = C.survivors(s), total = Math.pow(M, N);
  const holes = C.pattern(s);
  const byLength: Record<string, number> = {};
  for (const h of holes) byLength[String(h.id.length)] = (byLength[String(h.id.length)] ?? 0) + 1;
  return {
    split: s.split, piecesPerCut: M, word: C.wordText(s), rounds: N,
    smallestPieces: total, smallestPiecesWithoutTheWord: kept,
    fractionStillSolid: r6(kept / total),
    holesDrawn: holes.length, holesByAddressLength: byLength,
    says: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe: 'Cut the triangle with the core and report the word, how many of the smallest pieces still have no hole in their address, how many holes (tremas) are drawn and at which address lengths. split is "2", "3a", "3b" or "4"; word is a string like "103" or an array of 1..5 symbols below the number of pieces; iterations 0..8 (4-cut), 0..12 (3-cut), 0..18 (2-cut). Pieces use the identity symmetry.',
      args: '{"split":"4","word":"0","iterations":4}',
      run: (args) => report(core(), picture(core(), args)),
    },
    survivors_by_round: {
      describe: "For one cut and word, count the smallest pieces with no hole in their address after each round 0..max, with the fraction left and the ratio to the round before. Same arguments as picture, without iterations.",
      args: '{"split":"4","word":"0"}',
      run: (args) => {
        const C = core(), s = picture(C, { ...args, iterations: 0 });
        const M = C.pieces(s.split), rows: unknown[] = [];
        let prev = 0;
        for (let n = 0; n <= C.maxIterations(s.split); n++) {
          const kept = C.survivors({ ...s, iterations: n });
          rows.push({ rounds: n, smallestPieces: Math.pow(M, n), withoutTheWord: kept, fractionLeft: r6(kept / Math.pow(M, n)), ratioToPreviousRound: n === 0 || prev === 0 ? null : r6(kept / prev) });
          prev = kept;
        }
        return { split: s.split, word: C.wordText(s), rows,
          note: "Because the holes are cut out the moment an address ends with the word, the survivors are the addresses that never contain the word as a substring." };
      },
    },
    compare_words: {
      describe: "Compare several words (up to 8) for one cut and iteration count: how many smallest pieces survive for each. words is an array of strings or symbol arrays; split and iterations as in picture.",
      args: '{"split":"4","words":["0","1","00","01"],"iterations":6}',
      run: (args) => {
        const C = core();
        if (!Array.isArray(args.words) || args.words.length < 1 || args.words.length > 8) throw new Error('argument "words" must be a list of 1 to 8 words');
        const base = picture(C, { split: args.split, iterations: args.iterations });
        const rows = args.words.map((w, i) => {
          const s = { ...base, word: wordOf(C, w, base.split, `words[${i}]`) };
          const kept = C.survivors(s);
          return { word: C.wordText(s), withoutTheWord: kept, of: Math.pow(C.pieces(s.split), s.iterations), fractionLeft: r6(kept / Math.pow(C.pieces(s.split), s.iterations)) };
        });
        return { split: base.split, rounds: base.iterations, rows };
      },
    },
  };
}

/** Check the saved position is one the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported String FSM state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved String FSM position must be an object");
  const C = core();
  const split = splitOf(C, state.split, "saved split");
  const M = C.pieces(split);
  const word = wordOf(C, state.word, split, "saved word");
  if (typeof state.word === "string") throw new Error("saved word must be a list of symbols");
  const iterations = iterOf(C, state.iterations, split, "saved iterations");
  const mode = state.mode;
  if (typeof mode !== "string" || !C.MODES.includes(mode)) throw new Error(`saved mode must be one of ${C.MODES.join(", ")}`);
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  const showLongest = flag("showLongest"), colorful = flag("colorful"), randomize = flag("randomize");
  const seed = state.seed;
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 1 || seed > Number.MAX_SAFE_INTEGER) throw new Error("saved seed must be a whole number of at least 1");
  if (!Array.isArray(state.perms) || state.perms.length !== M) throw new Error(`saved perms must list the ${M} pieces of the "${split}" cut`);
  const perms: Perm[] = state.perms.map((q: unknown, i: number) => {
    if (!isPlain(q) || !Array.isArray(q.p) || q.p.length !== 3) throw new Error(`saved perms[${i}] must be {p,o} with three corners`);
    const p = q.p as unknown[];
    if (!p.every((v) => typeof v === "number") || [...p].sort().join() !== "1,2,3") throw new Error(`saved perms[${i}].p must be an arrangement of 1, 2, 3`);
    if (q.o !== 0 && q.o !== 1) throw new Error(`saved perms[${i}].o must be 0 or 1`);
    if (q.o !== parity(p as number[])) throw new Error(`saved perms[${i}] has an orientation that no turns and flips can make`);
    return { p: p as number[], o: q.o };
  });
  if (!Array.isArray(state.tri) || state.tri.length !== 3) throw new Error("saved tri must list three corners");
  const tri: Pt[] = state.tri.map((q: unknown, i: number) => {
    if (!isPlain(q)) throw new Error(`saved tri[${i}] must be {x,y}`);
    const { x, y } = q;
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > C.BOARD.width) throw new Error(`saved tri[${i}].x must be a number from 0 to ${C.BOARD.width}`);
    if (typeof y !== "number" || !Number.isFinite(y) || y < 0 || y > C.BOARD.height) throw new Error(`saved tri[${i}].y must be a number from 0 to ${C.BOARD.height}`);
    return { x, y };
  });
  const s: S = { split, word, iterations, mode, showLongest, colorful, randomize, seed, perms, tri };
  const area = Math.abs((tri[1].x - tri[0].x) * (tri[2].y - tri[0].y) - (tri[2].x - tri[0].x) * (tri[1].y - tri[0].y)) / 2;
  const identity = perms.every((q) => q.o === 0 && q.p.join() === "1,2,3");
  return {
    stateVersion, kind: "demo", ...report(C, s),
    drawing: s.mode, onlyLongestHolesShown: showLongest, colourByRound: colorful,
    randomSymmetries: randomize, everyPieceUnturned: identity,
    pieceSymmetries: perms.map((q, i) => ({ symbol: i, corners: q.p, flipped: q.o === 1 })),
    corners: tri.map((q) => ({ x: r6(q.x), y: r6(q.y) })), triangleArea: r6(area),
    note: "A picture to explore, with no win or loss. " + C.describe(s)
      + (randomize ? " Randomize is on, so each piece's own symmetry is drawn afresh from the seed." : ""),
  };
}
