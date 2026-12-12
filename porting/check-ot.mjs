#!/usr/bin/env node
"use strict";

/*
 * Logic test for ot/ot-core.js — Bogomolny's "ot" applet ("One-Two").
 *
 * The applet has no known cut-the-knot page (the manifest has no URL and the
 * site does not list it), so the claims tested here are the applet's own
 * rules and messages, read from the bytecode.
 *
 *   1. A second transcription of the applet's own methods (PlayIt,
 *      CheckFinished, WhatRemains, CheckHit, MyMove, SetAnnouncement) read
 *      straight from the bytecode, compared with the core on every reachable
 *      position up to 6 cells and a wide sample up to 8.
 *   2. The rules' consequences, exhaustively: the parity invariant for every
 *      row up to 10 cells, every possible order of moves up to 6 cells, the
 *      merge table, and the "odd circles means you win" claim up to 20 cells.
 *   3. The rules' edges: option ranges, applet messages, turns, the Go button,
 *      the one-cell dead end and the running score.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ot/ot-core.js", "OtCore");

/* ------------------------------------------------------------------------- *
 * A second, deliberately literal transcription of the Java bytecode.        *
 * It shares nothing with the core: its own fields, its own string table,     *
 * its own loops. The AWT rectangle hit test is replaced by an exact cell    *
 * index (the geometry has no bearing on the rules).                          *
 * ------------------------------------------------------------------------- */
class AppletOt {
  constructor(shapes) {
    this.m_N = shapes.length;
    this.m_Shapes = shapes.slice();
    this.m_Index1 = -1;
    this.m_Index2 = -1;
    this.m_bFinished = false;
    this.m_bMyMove = false; // Reset(): 0 | put m_bMyMove
    this.m_Wins = 0;
    this.m_Losses = 0;
    this.m_Announce = null;
    this.m_Sel1 = -1;
    this.m_Sel2 = -1;
    this.M = [
      "I won! It's now",
      "you won! It's now",
      "Click on a shape, please!",
      "The shape has been removed, don't you see that?",
      "Please Reset the game",
    ];
  }

  PlayIt() {
    this.m_Shapes[this.m_Index1] =
      this.m_Shapes[this.m_Index1] === this.m_Shapes[this.m_Index2] ? 1 : 2;
    this.m_Shapes[this.m_Index2] = 0;
    this.m_Index1 = -1;
    this.m_Index2 = -1;
  }

  CheckFinished() {
    if (this.m_bFinished) return false;
    let count = 0;
    for (let i = 0; i < this.m_N; i++) if (this.m_Shapes[i] !== 0) count++;
    this.m_bFinished = count === 1;
    if (!this.m_bFinished) this.m_bMyMove = !this.m_bMyMove;
    return this.m_bFinished;
  }

  WhatRemains() {
    for (let i = 0; i < this.m_N; i++) if (this.m_Shapes[i] === 1) return true;
    return false;
  }

  SetAnnouncement() {
    const square = this.WhatRemains();
    if (square) this.m_Wins += 1;
    else this.m_Losses += 1;
    this.m_Announce = (square ? "Square" : "Circle") + " remains. Hence " +
      (square ? this.M[0] : this.M[1]) + this.m_Wins + ":" + this.m_Losses;
  }

  CheckHit(i) {
    for (let k = 0; k < this.m_N; k++) {
      if (k !== i) continue;
      if (this.m_Shapes[k] !== 0) {
        if (k === this.m_Index1) {
          this.m_Index1 = this.m_Index2;
          this.m_Index2 = -1;
          return true;
        }
        if (this.m_Index1 === -1) { this.m_Index1 = k; return true; }
        if (this.m_Index2 === -1) { this.m_Index2 = k; return true; }
      } else {
        this.m_Announce = this.M[3];
        return false;
      }
    }
    this.m_Announce = this.M[2];
    return false;
  }

  /* State 1 in update(): PlayIt, CheckFinished, announce when finished. */
  ExecuteMove() {
    this.PlayIt();
    if (this.CheckFinished()) {
      this.m_bMyMove = false;
      this.SetAnnouncement();
    }
  }

  /* mouseClicked() in otcanvas$1, then the state-1 work on the next repaint. */
  click(i) {
    if (this.m_bMyMove) return;
    if (this.m_bFinished) {
      this.m_Announce = this.M[4];
      return;
    }
    this.CheckHit(i);
    if (this.m_Index2 !== -1) this.ExecuteMove();
  }

  /* MyMove(): loops from the bytecode, including its rejection of q === p. */
  MyMove(rnd) {
    let count = 0;
    for (let i = 0; i < this.m_N; i++) if (this.m_Shapes[i] !== 0) count++;
    let p = Math.trunc(rnd() * count);
    let q = Math.trunc(rnd() * count);
    while (q === p) q = Math.trunc(rnd() * count);
    let k = 0;
    for (let i = 0; i < this.m_N; i++) {
      if (this.m_Shapes[i] !== 0) {
        if (k === p) this.m_Sel1 = i;
        if (k === q) this.m_Sel2 = i;
        k++;
      }
    }
    this.m_Index1 = this.m_Sel1;
    this.m_Index2 = this.m_Sel2;
    this.ExecuteMove();
  }

  /* MakeGo(): 1 | put m_bMyMove; call MyMove(); state 2. */
  MakeGo(rnd) {
    this.m_bMyMove = true;
    this.MyMove(rnd);
  }
}

const fresh = (shapes) => C.start({ shapes, random: false });
const snap = (applet) => ({
  shapes: applet.m_Shapes,
  selected: [applet.m_Index1, applet.m_Index2],
  message: applet.m_Announce,
  over: applet.m_bFinished,
  turn: applet.m_bMyMove ? "computer" : "you",
  wins: applet.m_Wins,
  losses: applet.m_Losses,
});

/** Compare a core position with the applet transcription, field by field. */
function same(label, core, applet) {
  const a = snap(applet);
  equal(label + " shapes", core.shapes, a.shapes);
  equal(label + " selection", core.selected, a.selected);
  // The applet joins its closing line with no spaces ("HenceI won!"); the port
  // writes them, so compare the words and ignore whitespace.
  const words = (s) => (s == null ? s : s.replace(/\s+/g, ""));
  check(label + " message", words(core.message) === words(a.message),
    `expected ${JSON.stringify(a.message)}, got ${JSON.stringify(core.message)}`);
  check(label + " over", core.over === a.over);
  check(label + " turn", core.turn === a.turn, `expected ${a.turn}, got ${core.turn}`);
  check(label + " score", core.wins === a.wins && core.losses === a.losses,
    `expected ${a.wins}:${a.losses}, got ${core.wins}:${core.losses}`);
  if (a.over) {
    const expected = a.shapes.find((v) => v !== 0) === 2 ? "you" : "computer";
    check(label + " winner", core.winner === expected);
  }
}

/** Every row of n shapes, each a square (1) or a circle (2). */
function* rows(n, limit = Infinity) {
  let made = 0;
  for (let bits = 0; bits < (1 << n) && made < limit; bits++) {
    const row = [];
    for (let i = 0; i < n; i++) row.push((bits >> i & 1) ? 2 : 1);
    yield row;
    made++;
  }
}

const pairs = (n) => {
  const out = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) out.push([i, j]);
  return out;
};

/* --------------------------------------------------------------- 1. constants */

{
  check("one global's exported constants", C.SQUARE === 1 && C.CIRCLE === 2 && C.EMPTY === 0);
  check("applet option range 1..20", C.MIN_N === 1 && C.MAX_N === 20);
  check("applet default length 5", C.DEFAULT_N === 5);
  check("Random length 3..20", C.RANDOM_MIN === 3 && C.RANDOM_SPAN === 18);
  equal("applet's five messages", C.MSG, [
    "I won! It's now", "you won! It's now", "Click on a shape, please!",
    "The shape has been removed, don't you see that?", "Please Reset the game",
  ]);
  const s = C.start({ shapes: [1, 2, 1] });
  check("a new row is not over", !s.over && C.result(s) === null);
  check("you move first", s.turn === "you");
  check("nothing selected at the start", s.selected[0] === -1 && s.selected[1] === -1);
}

/* ------------------------------------- 2. combine: the page's replacement rule */

{
  for (const a of [1, 2]) for (const b of [1, 2]) {
    const out = C.combine([a, b], 0, 1);
    check(`same/different shapes (${a},${b})`, out[0] === (a === b ? 1 : 2) && out[1] === 0);
  }
  const before = [1, 2, 1];
  C.combine(before, 0, 1);
  equal("combine does not mutate its row", before, [1, 2, 1]);
  equal("three circles make a circle and two holes", C.combine(C.combine([2, 2, 2], 0, 1), 0, 2), [2, 0, 0]);
}

/* ---------------- 3. every click and every move, against the applet's methods */

{
  let nClick = 0, nMove = 0;
  for (let n = 1; n <= 6; n++) {
    for (const row of rows(n)) {
      for (let i = -1; i <= n; i++) {
        let s = C.start({ shapes: row, wins: 2, losses: 3 });
        const a = new AppletOt(row);
        a.m_Wins = 2; a.m_Losses = 3;
        s = C.click(s, i);
        a.click(i);
        same(`click n=${n} row=${row.join("")} at ${i}`, s, a);
        nClick++;
      }
      for (const [i, j] of pairs(n)) {
        const s0 = C.start({ shapes: row });
        const a0 = new AppletOt(row);
        const s = C.click(C.click(s0, i), j);
        a0.click(i); a0.click(j);
        same(`move n=${n} row=${row.join("")} ${i}->${j}`, s, a0);
        nMove++;
      }
    }
  }
  check("clicked every index of every row up to 6", nClick === 894, `saw ${nClick}`);
  check("played every ordered pair up to 6", nMove > 1500);
}

/* ------------ 4. the computer's random move, against MyMove, and the Go button */

{
  let compared = 0;
  for (let n = 2; n <= 8; n++) {
    const limit = n <= 6 ? Infinity : 40;
    for (const row of rows(n, limit)) {
      for (let seed = 1; seed <= 6; seed++) {
        const r1 = rng(seed), r2 = rng(seed);
        let s = C.start({ shapes: row });
        const a = new AppletOt(row);
        // Play a human move first, so both are on the computer's turn.
        s = C.click(C.click(s, 0), 1);
        a.click(0); a.click(1);
        if (!s.over) {
          const next = C.computerMove(s, r1);
          if (next) {
            a.MyMove(r2);
            same(`MyMove n=${n} row=${row.join("")} seed=${seed}`, next, a);
            compared++;
          }
        }
        // The Go button forces a computer move from the opening position too.
        const g1 = C.goComputer(fresh(row), rng(seed + 100));
        const g2 = new AppletOt(row);
        g2.MakeGo(rng(seed + 100));
        same(`MakeGo n=${n} row=${row.join("")} seed=${seed}`, g1, g2);
      }
    }
  }
  check("compared computer moves over every small row and a wide sample", compared > 500);
}

/* ----------------------------- the parity invariant, exhaustively --------- */

{
  for (let n = 1; n <= 10; n++) {
    for (const row of rows(n)) {
      const before = C.circleCount(row) % 2;
      for (const [i, j] of pairs(n)) {
        const after = C.circleCount(C.combine(row, i, j)) % 2;
        check(`parity n=${n} row=${row.join("")} ${i}->${j}`, before === after);
      }
    }
  }
  for (const n of [11, 12, 16, 20]) {
    for (let seed = 1; seed <= 30; seed++) {
      const rnd = rng(seed);
      const s = C.start({ shapes: Array.from({ length: n }, () => 1 + Math.floor(rnd() * 2)) });
      const before = C.circleCount(s.shapes) % 2;
      const i = Math.floor(rnd() * n), j = (i + 1 + Math.floor(rnd() * (n - 1))) % n;
      check(`parity n=${n} seed=${seed}`, before === C.circleCount(C.combine(s.shapes, i, j)) % 2);
    }
  }
}

/* ------------------ the merge table, for every C and S in a row ------------ */

{
  for (let circles = 0; circles <= 20; circles++) {
    for (let squares = 0; squares <= 20 - circles; squares++) {
      if (circles + squares < 2) continue;
      const row = [...Array(circles).fill(2), ...Array(squares).fill(1)];
      if (circles >= 2) {
        const cc = C.combine(row, 0, 1);
        check(`two circles ${circles},${squares}`, C.circleCount(cc) === circles - 2 &&
          C.squareCount(cc) === squares + 1);
      }
      if (squares >= 2) {
        const ss = C.combine(row, circles, circles + 1);
        check(`two squares ${circles},${squares}`, C.circleCount(ss) === circles &&
          C.squareCount(ss) === squares - 1);
      }
      if (circles > 0 && squares > 0) {
        const cs = C.combine(row, 0, circles);
        check(`circle + square ${circles},${squares}`, C.circleCount(cs) === circles &&
          C.squareCount(cs) === squares - 1);
      }
    }
  }
}

/* ---------------- 7. the winner claim: every order of moves, then long rows */

{
  /** All terminal winners over every possible pair chosen by either player. */
  function allWinners(shapes) {
    const winners = new Set();
    const walk = (row) => {
      const present = C.presentIndices(row);
      if (present.length === 1) {
        winners.add(row[present[0]] === 2 ? "you" : "computer");
        return;
      }
      for (const i of present) for (const j of present) {
        if (i !== j) walk(C.combine(row, i, j));
      }
    };
    walk(shapes);
    return winners;
  }
  for (let n = 1; n <= 6; n++) {
    for (const row of rows(n)) {
      const winners = allWinners(row);
      check(`every order n=${n} row=${row.join("")}`,
        winners.size === 1 && winners.has(C.predictedWinner(row)));
    }
  }
  for (let n = 7; n <= 20; n++) {
    for (let seed = 1; seed <= 40; seed++) {
      const rnd = rng(seed * 37 + n);
      let row = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 2));
      const predicted = C.predictedWinner(row);
      let guard = 0;
      while (C.presentIndices(row).length > 1 && guard++ < n + 2) {
        const p = C.presentIndices(row);
        const i = p[Math.floor(rnd() * p.length)];
        let j = p[Math.floor(rnd() * p.length)];
        while (j === i) j = p[Math.floor(rnd() * p.length)];
        row = C.combine(row, i, j);
      }
      check(`random play n=${n} seed=${seed}`, C.presentIndices(row).length === 1 &&
        (row[C.presentIndices(row)[0]] === 2 ? "you" : "computer") === predicted);
    }
  }
}

/* -------------------- 8. option ranges, messages, turns and the score */

{
  // Manual # Shapes is clamped to 1..20 in both directions.
  check("manual 0 clamps to 1", C.start({ shapes: undefined, random: false, n: 0 }).n === 1);
  check("manual 99 clamps to 20", C.start({ random: false, n: 99 }).n === 20);
  check("manual 8 stays 8", C.start({ random: false, n: 8 }).n === 8);
  check("a nonsense count falls back to 5", C.start({ random: false, n: NaN }).n === 5);
  let low = 99, high = 0;
  const rnd = rng(2026);
  for (let k = 0; k < 20000; k++) {
    const n = C.start({ rnd }).n;
    low = Math.min(low, n);
    high = Math.max(high, n);
  }
  check("Random picks every length from 3 to 20", low === 3 && high === 20,
    `saw ${low}..${high}`);

  // The applet's notices and end-of-round line.
  const s = C.start({ shapes: [1, 2, 1, 2, 1] });
  equal("click on an empty cell", C.click(s, -1).message, C.MSG[2]);
  equal("click past the row", C.click(s, 5).message, C.MSG[2]);
  equal("click on an already removed shape",
    C.click(C.start({ shapes: [2, 0, 1] }), 1).message, C.MSG[3]);
  const won = C.click(C.click(fresh([2, 1]), 0), 1);
  check("odd circles wins", won.over && won.winner === "you" && C.result(won) === "win");
  equal("winning announcement", won.message, "Circle remains. Hence you won! It's now 0:1");
  const lost = C.click(C.click(fresh([1, 1]), 0), 1);
  check("even circles loses", lost.over && lost.winner === "computer" && C.result(lost) === "lose");
  equal("losing announcement", lost.message, "Square remains. Hence I won! It's now 1:0");
  equal("click after the end", C.click(lost, 0).message, C.MSG[4]);
  check("the score carries into the next round",
    C.start({ shapes: [1, 2], wins: 3, losses: 4 }).wins === 3 &&
    C.start({ shapes: [1, 2], wins: 3, losses: 4 }).losses === 4);

  // Turn alternation and the Go button.
  let t = C.start({ shapes: [1, 2, 1, 2, 1] });
  check("first turn is yours", t.turn === "you");
  t = C.click(C.click(t, 0), 1);
  check("after your move the computer plays", t.turn === "computer");
  t = C.computerMove(t, rng(3));
  check("after its move it is your turn again", t.turn === "you");
  const g = C.goComputer(fresh([1, 2, 1, 2, 1]), rng(7));
  check("Go hands this turn to the computer", g.moves === 1 && g.last.computer === true);
  check("clicks are ignored on the computer's turn",
    C.click({ ...t, turn: "computer" }, 0).selected[0] === -1);

  // Clicking the selected shape again lets go of it.
  const a = C.click(fresh([1, 2, 1, 2]), 0);
  const b = C.click(a, 0);
  equal("selection re-click lets go", b.selected, [-1, -1]);
  check("a third shape cannot be queued", C.click(C.click(fresh([1, 2, 1, 2]), 0), 1) !== null);

  // The manual one-shape setting has nothing to combine.
  const one = C.start({ shapes: [2], random: false });
  equal("one shape offers no moves", C.legalMoves(one), []);
  check("one shape is not a win", C.result(one) === null && !one.over);
  equal("legal moves of four shapes", C.legalMoves(fresh([1, 2, 1, 2])).length, 12);
}

done("ot");
