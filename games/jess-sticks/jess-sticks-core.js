"use strict";

/*
 * Jess Sticks, from Alexander Bogomolny's applet JessSticks (May 2004).
 *
 * One pile of sticks, played misere: you and the computer alternate, each may
 * take 1 up to the chosen maximum, and whoever must take the last stick loses.
 * You may choose who moves first, and the pile may start with 6 to 39 sticks.
 *
 * The key idea is the losing position. With a maximum take m, a pile of n is
 * lost for the player to move exactly when n = 1 (mod m+1): every take leaves
 * a non-1 remainder, and from any other remainder a take can reach 1. The
 * computer, driven by the Jess program behind the applet, computes
 * (n + m) mod (m + 1) and takes that many, which is exactly the move that
 * leaves 1 (mod m+1). When the remainder is already 0 it takes 1: Jess's mod
 * cuts both arguments to integers and (random) is below 1, so its "random"
 * fallback is always 1.
 *
 * This file is the game's logic and nothing else: no document, no window, no
 * storage. It defines one global, JessSticksCore, so the page loads it with a
 * plain <script> and porting/check-jess-sticks.mjs loads it in Node.
 *
 * The position is plain data (numbers, strings, arrays, plain objects), so it
 * can be saved and handed to the tutor as it is. The phase names follow the
 * applet's Phase numbers: player = 0, pile = 1, max = 2, play = 3, again = 4.
 */
const JessSticksCore = (() => {
  // The applet's Java fields: PileHalfSize 17 gives two rows of 17 pile
  // buttons, numbered 6 .. 39; MaxTake 10 gives ten take buttons.
  const PILE_MIN = 6;
  const PILE_MAX = 39;
  const MAX_TAKE = 10;

  const other = (who) => (who === "human" ? "computer" : "human");
  const stickWord = (n) => (n > 1 ? "sticks" : "stick");
  const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

  /** The position a new game starts from: the applet's initial facts. */
  function start() {
    return {
      phase: "player", // player, pile, max, play, again, done
      turn: null, // "human" or "computer", once chosen
      pile: null, // sticks left
      startPile: null, // sticks dealt
      maxTake: null,
      over: false,
      winner: null, // "human" or "computer", once over
      last: null, // { who, took, left } of the last take
      log: [], // the applet's console lines
    };
  }

  /** The pile sizes the applet's two rows of buttons offer. */
  function pileChoices() {
    return range(PILE_MIN, PILE_MAX);
  }

  /** The maximum takes the applet offers once a pile is chosen. */
  function maxTakeChoices(pile) {
    return range(1, Math.min(MAX_TAKE, pile));
  }

  /** The Human / Computer buttons. */
  function choosePlayer(s, who) {
    if (s.phase !== "player" || (who !== "human" && who !== "computer")) return null;
    return {
      ...s,
      phase: "pile",
      turn: who,
      log: s.log.concat(who === "human" ? ["Human? OK, go ahead."] : ["Well, let me try."]),
    };
  }

  /** One of the applet's numbered pile buttons, 6 .. 39. */
  function choosePile(s, n) {
    n = Math.trunc(Number(n));
    if (s.phase !== "pile" || !(n >= PILE_MIN && n <= PILE_MAX)) return null;
    return { ...s, phase: "max", pile: n, startPile: n };
  }

  /** One of the take buttons 1 .. min(10, pile). */
  function chooseMaxTake(s, m) {
    m = Math.trunc(Number(m));
    if (s.phase !== "max" || !maxTakeChoices(s.pile).includes(m)) return null;
    return { ...s, phase: "play", maxTake: m };
  }

  /** Takes you may make now: 1 .. min(maxTake, pile-1). */
  function legalTakes(s) {
    if (s.phase !== "play" || s.over || s.turn !== "human" || s.pile <= 1) return [];
    return range(1, Math.min(s.maxTake, s.pile - 1));
  }

  /**
   * The computer's choice, from the Jess function selectMove:
   *   (mod (+ ?size ?mt) (+ ?mt 1)), or (mod (random) ?mt) + 1 when that is 0.
   * Jess's _mod truncates both arguments to int, so the fallback is 1.
   */
  function selectMove(size, mt, rnd = Math.random) {
    const move = (size + mt) % (mt + 1);
    if (move !== 0) return move;
    return (Math.trunc(rnd()) % mt) + 1;
  }

  /**
   * Whose turn is next after a take, and whether that player must take the
   * last stick and so loses. Both lose rules of the Jess program are here.
   */
  function settle(s) {
    const turn = other(s.turn);
    const next = { ...s, turn };
    if (next.pile !== 1) return next;
    const winner = other(turn);
    const last = turn === "human"
      ? ["You must take the last stick!", "You lose!"]
      : ["I must take the last stick!", "I lose!"];
    return {
      ...next,
      over: true,
      winner,
      phase: "again",
      log: next.log.concat(last, ["Play again? Yes or No?"]),
    };
  }

  /** Your move: take k sticks. Null when that take is not allowed. */
  function take(s, k) {
    k = Math.trunc(Number(k));
    if (!legalTakes(s).includes(k)) return null;
    const pile = s.pile - k;
    return settle({
      ...s,
      pile,
      last: { who: "human", took: k, left: pile },
      log: s.log.concat([`${pile} ${stickWord(pile)} left in the pile.`]),
    });
  }

  /** The computer's move, when it is its turn. */
  function computerTake(s) {
    if (s.phase !== "play" || s.over || s.turn !== "computer" || s.pile <= 1) return null;
    const k = selectMove(s.pile, s.maxTake);
    const pile = s.pile - k;
    return settle({
      ...s,
      pile,
      last: { who: "computer", took: k, left: pile },
      log: s.log.concat([`I take ${k} ${stickWord(k)}.`, `${pile} ${stickWord(pile)} left in the pile.`]),
    });
  }

  /** The Yes button after a game: a fresh game, asking who moves first. */
  function playAgain(s) {
    if (s.phase !== "again") return null;
    return { ...start(), log: s.log.concat([" Good. Let's do it!"]) };
  }

  /** The No button: the applet's parting line, and nothing more to do. */
  function declineAgain(s) {
    if (s.phase !== "again") return null;
    return {
      ...s,
      phase: "done",
      log: s.log.concat(["No? Well, it's up to you. Perhaps next time."]),
    };
  }

  /** "win", "lose", or null while the game goes on. */
  function result(s) {
    if (!s.over) return null;
    return s.winner === "human" ? "win" : "lose";
  }

  /** What the applet would be asking for now. */
  function prompt(s) {
    switch (s.phase) {
      case "player": return "Who moves first: Human or Computer?";
      case "pile": return "How many sticks in the pile?";
      case "max": return "What is the largest single take?";
      case "play": return s.turn === "human" ? "How many sticks do you wish to take?" : "The computer is moving...";
      case "again": return "Play again? Yes or No?";
      default: return "";
    }
  }

  return {
    PILE_MIN, PILE_MAX, MAX_TAKE,
    start, pileChoices, maxTakeChoices, choosePlayer, choosePile, chooseMaxTake,
    legalTakes, selectMove, take, computerTake, playAgain, declineAgain,
    result, prompt, stickWord,
  };
})();
