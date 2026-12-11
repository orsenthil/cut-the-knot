/*
 * run_game_logic actions and saved-position reader for Jess Sticks.
 *
 * Everything is computed with the game's real core
 * (jess-sticks/jess-sticks-core.js, copied into src/generated/cores/ at build
 * time as cores["jess-sticks"]). One pile is played misère: players alternate
 * taking 1 up to maxTake sticks, and whoever must take the last stick loses,
 * so a pile of n is lost for the player to move exactly when n = 1 (mod
 * maxTake + 1): every take from such a pile leaves a non-1 remainder, and from
 * any other remainder a take reaches 1 again (take (n - 1) mod (maxTake + 1)).
 *
 * The computer is the Jess program behind the applet: it computes
 * (n + maxTake) mod (maxTake + 1) and takes that many, which leaves 1 modulo
 * maxTake + 1. When that is 0 it is already in a losing position and falls
 * back to (mod (random) maxTake) + 1; Jess's _mod truncates both arguments to
 * integers and (random) is below 1, so the fallback is always 1.
 *
 * The page saves only phase, turn, pile, startPile, maxTake, over and winner,
 * so position() rebuilds a full core state from those and lets the core say
 * the rest. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Who = "human" | "computer";
type Phase = "player" | "pile" | "max" | "play" | "again" | "done";

interface Take { who: Who; took: number; left: number; }

interface JessState {
  phase: Phase;
  turn: Who | null;
  pile: number | null;
  startPile: number | null;
  maxTake: number | null;
  over: boolean;
  winner: Who | null;
  last: Take | null;
  log: string[];
}

interface JessSticksCoreType {
  PILE_MIN: number;
  PILE_MAX: number;
  MAX_TAKE: number;
  start(): JessState;
  pileChoices(): number[];
  maxTakeChoices(pile: number): number[];
  choosePlayer(s: JessState, who: Who): JessState | null;
  choosePile(s: JessState, n: number): JessState | null;
  chooseMaxTake(s: JessState, m: number): JessState | null;
  legalTakes(s: JessState): number[];
  selectMove(size: number, mt: number, rnd?: () => number): number;
  take(s: JessState, k: number): JessState | null;
  computerTake(s: JessState): JessState | null;
  playAgain(s: JessState): JessState | null;
  declineAgain(s: JessState): JessState | null;
  result(s: JessState): "win" | "lose" | null;
  prompt(s: JessState): string;
  stickWord(n: number): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): JessSticksCoreType => {
  const entry = (cores as unknown as Record<string, { JessSticksCore: JessSticksCoreType } | undefined>)["jess-sticks"];
  if (!entry?.JessSticksCore) {
    throw new Error(
      'the generated cores have no "jess-sticks" entry yet: add ' +
      '"jess-sticks/jess-sticks-core.js": ["JessSticksCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.JessSticksCore;
};

const PHASES: readonly Phase[] = ["player", "pile", "max", "play", "again", "done"];
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isWho = (v: unknown): v is Who => v === "human" || v === "computer";

/** The core's own mid-game state with `pile` sticks left, `maxTake`, and `turn` to move. */
function playState(C: JessSticksCoreType, pile: number, maxTake: number, turn: Who): JessState {
  return {
    ...C.start(),
    phase: "play",
    turn,
    pile,
    startPile: pile,
    maxTake,
  };
}

/** `pile` and `maxTake` from the arguments, checked against the applet's own ranges. */
function pileAndMax(C: JessSticksCoreType, args: Json, minPile: number): { pile: number; maxTake: number } {
  const pile = num(args, "pile");
  const maxTake = num(args, "maxTake");
  if (!Number.isInteger(pile) || pile < minPile || pile > C.PILE_MAX) {
    throw new Error(`argument "pile" must be a whole number from ${minPile} to ${C.PILE_MAX}, got ${JSON.stringify(args.pile)}`);
  }
  if (!Number.isInteger(maxTake) || maxTake < 1 || maxTake > C.MAX_TAKE) {
    throw new Error(`argument "maxTake" must be a whole number from 1 to ${C.MAX_TAKE}, got ${JSON.stringify(args.maxTake)}`);
  }
  return { pile, maxTake };
}

interface Move { wins: boolean; bestTake: number | null; }

/**
 * Whether the player to move wins with best play, and the take that wins,
 * by searching the core's own legal takes and takes. The memo is shared
 * between calls for one maxTake.
 */
function analyze(C: JessSticksCoreType, pile: number, maxTake: number, memo = new Map<number, Move>()): Move {
  const solve = (n: number): Move => {
    if (n <= 1) return { wins: false, bestTake: null };
    const seen = memo.get(n);
    if (seen) return seen;
    const s = playState(C, n, maxTake, "human");
    let best: number | null = null;
    for (const k of C.legalTakes(s)) {
      const next = C.take(s, k) as JessState;
      if (next.over || !solve(next.pile as number).wins) {
        best = k;
        break;
      }
    }
    const move = { wins: best !== null, bestTake: best };
    memo.set(n, move);
    return move;
  };
  return solve(pile);
}

export function actions(): GameActions {
  return {
    computer_move: {
      describe:
        "The take the Jess Sticks computer makes when it is to move with `pile` sticks left and a maximum take of `maxTake`, played through the real core. It takes enough to leave 1 modulo maxTake + 1; in a losing position it falls back to 1, because Jess's (random) is below 1.",
      args: '{ "pile": 34, "maxTake": 10 }',
      run: (args) => {
        const C = core();
        const { pile, maxTake } = pileAndMax(C, args, 2);
        const after = C.computerTake(playState(C, pile, maxTake, "computer"));
        const last = after?.last;
        if (!after || !last) throw new Error(`the computer has no take with ${pile} sticks left`);
        const losing = pile % (maxTake + 1) === 1;
        return {
          pile,
          maxTake,
          computerTakes: last.took,
          pileAfter: after.pile,
          over: after.over,
          winner: after.winner,
          computerWasInALosingPosition: losing,
          log: after.log.slice(-2),
          note: losing
            ? `The pile is 1 modulo ${maxTake + 1}, a losing position, so no take wins; Jess's fallback takes 1.`
            : `The computer leaves ${after.pile}, which is 1 modulo ${maxTake + 1}: the other player is then in the losing position.`,
        };
      },
    },

    best_play: {
      describe:
        "With `pile` sticks left, a maximum take of `maxTake` and `toMove` (\"human\" or \"computer\", default \"human\") to play: whether that player wins with best play and the take that wins, found by searching the core. A pile is lost for the player to move exactly when it is 1 modulo maxTake + 1.",
      args: '{ "pile": 33, "maxTake": 10, "toMove": "human" }',
      run: (args) => {
        const C = core();
        const { pile, maxTake } = pileAndMax(C, args, 1);
        const raw = args.toMove;
        const toMove = raw === undefined || raw === null ? "human" : String(raw);
        if (!isWho(toMove)) throw new Error(`argument "toMove" must be "human" or "computer", got ${JSON.stringify(raw)}`);
        const move = analyze(C, pile, maxTake);
        const memo = new Map<number, Move>();
        const losingSizes: number[] = [];
        for (let n = 1; n <= pile; n++) {
          if (!analyze(C, n, maxTake, memo).wins) losingSizes.push(n);
        }
        const computerTake = C.selectMove(pile, maxTake);
        return {
          pile,
          maxTake,
          toMove,
          playerToMoveWins: move.wins,
          winningTake: move.bestTake,
          losingForPlayerToMove: !move.wins,
          losingSizes,
          computerWouldTake: computerTake,
          note: move.wins
            ? `${toMove === "human" ? "You" : "The computer"} can win: take ${move.bestTake} to leave ${pile - (move.bestTake as number)}, which is 1 modulo ${maxTake + 1}.`
            : `The position is lost for the player to move: ${pile} is 1 modulo ${maxTake + 1}. The computer's own choice here is ${computerTake}${pile % (maxTake + 1) === 1 ? ", the always-1 fallback" : ""}.`,
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: JessSticksCoreType, state: Json): JessState {
  const bad = (why: string): never => {
    throw new Error(`saved Jess Sticks position: ${why}`);
  };
  const phase = state.phase;
  if (typeof phase !== "string" || !(PHASES as readonly string[]).includes(phase)) {
    bad(`"phase" must be one of ${PHASES.join(", ")}, got ${JSON.stringify(phase)}`);
  }
  const ph = phase as Phase;
  const turn = state.turn;
  if (turn !== null && !isWho(turn)) {
    bad(`"turn" must be null, "human" or "computer", got ${JSON.stringify(turn)}`);
  }
  const whole = (key: string, lo: number, hi: number): number | null => {
    const v = state[key];
    if (v === null) return null;
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
      bad(`"${key}" must be null or a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
    }
    return v as number;
  };
  const pile = whole("pile", 1, C.PILE_MAX);
  const startPile = whole("startPile", C.PILE_MIN, C.PILE_MAX);
  const maxTake = whole("maxTake", 1, C.MAX_TAKE);
  const over = state.over;
  if (typeof over !== "boolean") bad(`"over" must be true or false, got ${JSON.stringify(over)}`);
  const isOver = over as boolean;
  const winner = state.winner;
  if (winner !== null && !isWho(winner)) {
    bad(`"winner" must be null, "human" or "computer", got ${JSON.stringify(winner)}`);
  }
  if ((winner !== null) !== isOver) {
    bad(`"winner" must be set exactly when "over" is true, got over=${isOver} and winner=${JSON.stringify(winner)}`);
  }
  const ended = ph === "again" || ph === "done";
  if (isOver !== ended) bad(`"over" must be ${ended} in phase "${ph}"`);
  if (ph === "player") {
    if (turn !== null || pile !== null || startPile !== null || maxTake !== null) {
      bad('nothing is dealt yet in phase "player": "turn", "pile", "startPile" and "maxTake" must be null');
    }
  } else {
    if (!isWho(turn)) bad(`"turn" must be "human" or "computer" in phase "${ph}"`);
    if (ph === "pile") {
      if (pile !== null || startPile !== null || maxTake !== null) bad('only "turn" is set in phase "pile"');
    } else {
      if (pile === null || startPile === null) bad(`"pile" and "startPile" are needed in phase "${ph}"`);
      const p = pile as number;
      const sp = startPile as number;
      if (p > sp) bad(`"pile" (${p}) cannot be more than "startPile" (${sp})`);
      if (maxTake === null) {
        if (ph !== "max") bad(`"maxTake" is needed in phase "${ph}"`);
      } else {
        if (ph === "max") bad('"maxTake" is not chosen yet in phase "max"');
        if (maxTake > Math.min(C.MAX_TAKE, sp)) {
          bad(`"maxTake" ${maxTake} is more than the deal allows (${Math.min(C.MAX_TAKE, sp)})`);
        }
      }
      if (ph === "play" && p < 2) {
        bad('at least 2 sticks are left in phase "play": at 1 the player to move must take the last stick and loses');
      }
      if (ended && p !== 1) bad(`a finished game leaves 1 stick, not ${p}`);
    }
  }
  return {
    phase: ph,
    turn: turn as Who | null,
    pile,
    startPile,
    maxTake,
    over: isOver,
    winner: winner as Who | null,
    last: null,
    log: [],
  };
}

/** One line on what the position means, from the core's own prompt and the search. */
function positionNote(C: JessSticksCoreType, s: JessState, move: Move | null): string {
  if (s.over) {
    return s.winner === "human"
      ? "The game is over and you won: the computer had to take the last stick."
      : "The game is over and you lost: you had to take the last stick.";
  }
  if (s.phase !== "play" || !move || s.pile === null || s.maxTake === null || s.turn === null) {
    return C.prompt(s);
  }
  const who = s.turn === "human" ? "You are" : "The computer is";
  if (move.wins) {
    return `${who} to move and can win with best play: take ${move.bestTake} to leave ${s.pile - (move.bestTake as number)} sticks, which is 1 modulo ${s.maxTake + 1}.`;
  }
  return `${who} to move in a losing position: ${s.pile} is 1 modulo ${s.maxTake + 1}, so every take gives the opponent a winning answer.`;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Jess Sticks state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Jess Sticks position must be an object with phase, turn, pile, startPile, maxTake, over and winner");
  }
  const C = core();
  const s = savedState(C, state);
  const move = s.phase === "play" && s.pile !== null && s.maxTake !== null ? analyze(C, s.pile, s.maxTake) : null;
  const sticksTaken = s.startPile !== null && s.pile !== null ? s.startPile - s.pile : null;
  return {
    valid: true,
    phase: s.phase,
    turn: s.turn,
    pile: s.pile,
    startPile: s.startPile,
    maxTake: s.maxTake,
    sticksTaken,
    over: s.over,
    winner: s.winner,
    result: C.result(s),
    prompt: C.prompt(s),
    playerToMove: s.over ? null : s.turn,
    playerToMoveWinning: move ? move.wins : null,
    bestTake: move ? move.bestTake : null,
    note: positionNote(C, s, move),
  };
}
