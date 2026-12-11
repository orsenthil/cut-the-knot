#!/usr/bin/env node
"use strict";

/*
 * Logic test for jess-sticks/jess-sticks-core.js.
 *
 *   node porting/check-jess-sticks.mjs
 *
 * The applet is a thin Java wrapper around a Jess program. sticks.clp (the
 * INPUT parameter of https://www.cut-the-knot.org/classes/Last.shtml) is
 * transcribed a second time here, straight from the Jess text and without
 * using the core, and the two are compared:
 *
 *   1. the rules: setup, each kind of move, the moves that must be refused;
 *   2. the page's claims, exhaustively: it calls the game "a restricted
 *      version of Scoring Misere", so the loss rule is checked against
 *      misere play, the losing piles are solved from the rules, and the
 *      computer's move is checked to be optimal everywhere;
 *   3. the second transcription: Jess's _mod (it cuts both arguments to
 *      integers, which turns its random fallback into "take 1"), selectMove,
 *      and a path-by-path comparison of whole games over every start the
 *      applet offers.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("jess-sticks/jess-sticks-core.js", "JessSticksCore");

const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** The state after the three setup choices. */
function setup(pile, mt, first = "human") {
  let s = C.start();
  s = C.choosePlayer(s, first);
  s = C.choosePile(s, pile);
  s = C.chooseMaxTake(s, mt);
  return s;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  check("a new game asks who moves first", s.phase === "player" && s.turn === null && C.result(s) === null);
  equal("the applet's pile buttons are 6 to 39", C.pileChoices().join(","), range(6, 39).join(","));
  equal("with a pile of 6 the largest take is 1 to 6", C.maxTakeChoices(6).join(","), "1,2,3,4,5,6");
  equal("with a pile of 39 the largest take stops at 10", C.maxTakeChoices(39).join(","), range(1, 10).join(","));

  const human = C.choosePlayer(s, "human");
  check("choosing Human says so and asks the pile size", human.phase === "pile" && human.turn === "human" && human.log.includes("Human? OK, go ahead."));
  const computer = C.choosePlayer(s, "computer");
  check("choosing Computer says so", computer.turn === "computer" && computer.log.includes("Well, let me try."));
  equal("no other first player", C.choosePlayer(s, "nobody"), null);

  equal("a pile of 5 is refused (below the applet's buttons)", C.choosePile(human, 5), null);
  equal("a pile of 40 is refused", C.choosePile(human, 40), null);
  equal("a fractional pile is cut, not accepted as is", C.choosePile(human, 6.9).pile, 6);

  const pile = C.choosePile(human, 6);
  equal("a take of 0 is refused at setup", C.chooseMaxTake(pile, 0), null);
  equal("a take above the pile is refused at setup", C.chooseMaxTake(pile, 7), null);

  const game = C.chooseMaxTake(pile, 5);
  equal("you may take 1 to 5 from a pile of 6 with max 5", C.legalTakes(game).join(","), "1,2,3,4,5");
  equal("you may not take the whole pile", C.take(game, 6), null);
  equal("you may not take more than the max", C.take(game, 7), null);
  equal("you may not take 0", C.take(game, 0), null);
  equal("the computer does not move on your turn", C.computerTake(game), null);

  const after = C.take(game, 5);
  check("taking 5 of 6 leaves one stick and the computer to move", after.pile === 1 && after.turn === "computer");
  check("the computer must take the last stick and loses", after.over && after.winner === "human" && C.result(after) === "win");
  equal("its message is the Jess one", after.log.slice(-4).join(" | "),
    "1 stick left in the pile. | I must take the last stick! | I lose! | Play again? Yes or No?");

  const again = C.playAgain(after);
  check("Play again starts over and asks who moves first", again.phase === "player" && again.turn === null && again.pile === null);
  const no = C.declineAgain(after);
  check("No ends the session with the applet's line", no.phase === "done" && no.log.at(-1).startsWith("No? Well, it's up to you."));
  equal("Play again only after a game", C.playAgain(game), null);

  // The position is not changed in place.
  const before = JSON.stringify(game);
  C.take(game, 3);
  C.computerTake(C.take(game, 1));
  check("the core does not change its input", JSON.stringify(game) === before);
}

/* ------------------------------------------- 2. the page's claims, exhaustively */

/*
 * The page says the applet "implements a restricted version of Scoring
 * Misere". Scoring Misere: a move removes 1 .. max from a pile, and the
 * player unable to move wins. Solver for one pile, written from that
 * definition and not from the applet:
 */
const misereWin = (() => {
  const memo = new Map();
  return function win(n, mt) {
    if (n === 0) return true; // unable to move: wins under misere
    const key = n + ":" + mt;
    if (memo.has(key)) return memo.get(key);
    let w = false;
    for (let k = 1; k <= Math.min(mt, n); k++) if (!win(n - k, mt)) { w = true; break; }
    memo.set(key, w);
    return w;
  };
})();

{
  let pOk = true, endOk = true;
  for (let mt = 1; mt <= 10; mt++) {
    for (let n = 0; n <= 100; n++) {
      // Losing for the player to move exactly at n = 1 (mod mt+1), n >= 1.
      const isP = n >= 1 && n % (mt + 1) === 1;
      if (misereWin(n, mt) === isP) pOk = false; // win iff not P
      if (n === 1 && misereWin(1, mt)) endOk = false; // must take the last stick: loses
    }
  }
  check("the losing piles are exactly 1 mod (max+1), solved from the rules for max 1..10 and piles 0..100", pOk);
  check("a pile of one loses for the player to move, as Scoring Misere says (the last taker loses)", endOk);
}

{
  // The computer is optimal: from a winning pile it leaves a losing one, and
  // from a losing pile no move of its could have done better.
  let optimal = true, neverLast = true, legal = true;
  for (let mt = 1; mt <= 10; mt++) {
    for (let n = 2; n <= 200; n++) {
      const k = C.selectMove(n, mt);
      if (!(k >= 1 && k <= Math.min(mt, n - 1))) legal = false;
      if (k >= n) neverLast = false;
      const leavesP = (n - k) >= 1 && (n - k) % (mt + 1) === 1;
      const winning = n % (mt + 1) !== 1;
      if (winning !== leavesP) optimal = false;
      if (!winning) {
        // no take at all could leave a losing pile
        for (let t = 1; t <= Math.min(mt, n - 1); t++) if ((n - t) % (mt + 1) === 1) optimal = false;
      }
    }
  }
  check("the computer's take is always legal", legal);
  check("the computer never takes the last stick", neverLast);
  check("the computer wins exactly the winnable piles, for max 1..10 and piles 2..200", optimal);
}

/* ----------------------------- 3. the same answers as the applet's own method */

/*
 * sticks.clp, transcribed literally. Nothing here uses the core.
 *   (deffunction selectMove (?size ?mt)
 *     (bind ?mt1 (+ ?mt 1))
 *     (bind ?move (mod (+ ?size ?mt) ?mt1))
 *     (if (= ?move 0) then (return (+ (mod (random) ?mt) 1)) else (return ?move)))
 */
const jessMod = (a, b) => Math.trunc(a) % Math.trunc(b); // jess._mod: d2i, d2i, irem

function jessSelectMove(size, mt, random) {
  const mt1 = mt + 1;
  const move = jessMod(size + mt, mt1);
  if (move === 0) return jessMod(random, mt) + 1;
  return move;
}

{
  // The random fallback: (random) is in [0, 1) and _mod cuts it to 0.
  let fallback = true;
  for (let mt = 1; mt <= 10; mt++) {
    for (const r of [0, 0.25, 0.999999]) {
      if (jessMod(r, mt) !== 0) fallback = false;
      if (jessSelectMove(mt + 2, mt, r) !== 1) fallback = false; // a pile in a lost position
    }
  }
  check("Jess's mod turns (random) into 0, so the fallback take is always 1", fallback);

  let same = true;
  for (let mt = 1; mt <= 10; mt++) {
    for (let n = 2; n <= 200; n++) {
      for (const r of [0, 0.5, 0.999999]) {
        if (C.selectMove(n, mt, () => r) !== jessSelectMove(n, mt, r)) same = false;
      }
    }
  }
  check("the core's selectMove equals the Jess transcription for max 1..10, piles 2..200 and three random values", same);
}

{
  // Whole games, path by path, for the small piles where every path fits.
  let paths = 0, agree = true;
  const walk = (s, pile, mt, turn) => {
    if (pile === 1) {
      // computer-loses / human-loses
      const expected = turn === "human" ? "computer" : "human";
      if (!(s.over && s.winner === expected)) agree = false;
      paths++;
      return;
    }
    if (turn === "computer") {
      const k = jessSelectMove(pile, mt, 0.5);
      const next = C.computerTake(s);
      if (!next || next.pile !== pile - k) { agree = false; return; }
      walk(next, pile - k, mt, "human");
      return;
    }
    const choices = range(1, Math.min(mt, pile - 1));
    if (C.legalTakes(s).join(",") !== choices.join(",")) agree = false;
    for (const k of choices) {
      const next = C.take(s, k);
      if (!next || next.pile !== pile - k) { agree = false; continue; }
      walk(next, pile - k, mt, "computer");
    }
  };
  for (let pile = 6; pile <= 10; pile++) {
    for (let mt = 1; mt <= Math.min(10, pile); mt++) walk(setup(pile, mt), pile, mt, "human");
  }
  check(`every path of every game for piles 6..10 agrees with the Jess rules (${paths} endings)`, agree && paths > 0);
}

{
  // The value of every start the applet offers, both first players: the
  // winner under best play, from the core and from the Jess transcription.
  const jessWinner = (() => {
    const memo = new Map();
    return function w(pile, mt, turn) {
      if (pile === 1) return turn === "human" ? "computer" : "human";
      const key = pile + ":" + mt + ":" + turn;
      if (memo.has(key)) return memo.get(key);
      let out;
      if (turn === "computer") out = w(pile - jessSelectMove(pile, mt, 0.5), mt, "human");
      else {
        out = "computer";
        for (let k = 1; k <= Math.min(mt, pile - 1); k++) {
          if (w(pile - k, mt, "computer") === "human") { out = "human"; break; }
        }
      }
      memo.set(key, out);
      return out;
    };
  })();

  const coreWinner = (() => {
    const memo = new Map();
    return function w(s) {
      if (s.over) return s.winner;
      const key = s.pile + ":" + s.maxTake + ":" + s.turn;
      if (memo.has(key)) return memo.get(key);
      let out;
      if (s.turn === "computer") out = w(C.computerTake(s));
      else {
        out = "computer";
        for (const k of C.legalTakes(s)) if (w(C.take(s, k)) === "human") { out = "human"; break; }
      }
      memo.set(key, out);
      return out;
    };
  })();

  let same = true;
  for (const first of ["human", "computer"]) {
    for (let pile = 6; pile <= 39; pile++) {
      for (let mt = 1; mt <= Math.min(10, pile); mt++) {
        if (coreWinner(setup(pile, mt, first)) !== jessWinner(pile, mt, first)) same = false;
      }
    }
  }
  check("every start (piles 6..39, max 1..10, either first player) has the same winner as the Jess transcription", same);
}

/* -------------------------------------------------- 4. the applet's messages */

{
  equal("one is a stick, two are sticks", [C.stickWord(0), C.stickWord(1), C.stickWord(2)].join(","), "stick,stick,sticks");
  equal("the first prompt is the Jess one", C.prompt(C.start()),
    "Who moves first: Human or Computer?");

  let s = setup(6, 5, "computer");
  equal("after the pile and the max, the computer asks nothing of you yet", C.prompt(s),
    "The computer is moving...");
  const reply = C.computerTake(s);
  equal("the computer's whole message", reply.log.slice(-5).join(" | "),
    "I take 5 sticks. | 1 stick left in the pile. | You must take the last stick! | You lose! | Play again? Yes or No?");
  check("after it, the game is over for you", reply.over && reply.winner === "computer" && C.result(reply) === "lose");
  equal("and the next question", C.prompt(reply), "Play again? Yes or No?");

  const h = C.computerTake(C.take(setup(6, 5), 1)); // you 1, the computer takes 4, leaving 1
  equal("the computer's reply to your take", h.log.slice(-5, -3).join(" | "),
    "I take 4 sticks. | 1 stick left in the pile.");
  check("the computer won that one", h.winner === "computer");

  const again = C.playAgain(reply);
  equal("Yes says the applet's line", again.log.at(-1), " Good. Let's do it!");
  check("and a new game starts at the first question", again.phase === "player" && C.prompt(again) === C.prompt(C.start()));
}

done("jess-sticks");
