#!/usr/bin/env node
"use strict";

/*
 * Logic test for sealed-bids-applet/sealed-bids-applet-core.js.
 *
 * The applet (SealedBidsApplet, 2009) walks a table of bids in three layers:
 * totals and fair shares, then the winners and the first settlement plus the
 * surplus, then the final cash. This file contains a SECOND, independent
 * transcription of those layers, written straight from the bytecode: it keeps
 * the table as formatted currency strings and parses them back, it starts the
 * best bid at -10000 (as FindWinner does), and it takes the challenger on a
 * tie when Math.random() < 0.5. The core is compared with it over the whole
 * small parameter space, then the page's claims are checked.
 *
 * The page (SealedBids2009.shtml) claims that the total amount owed to the
 * estate minus the players' debts is never negative, and is 0 exactly when
 * every player's bid for each item is equal. Both are checked in exact
 * integer cents so floating point cannot blur the answer.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("sealed-bids-applet/sealed-bids-applet-core.js", "SealedBidsAppletCore");

/* ------------------------------------------------ second transcription */

/** The applet's currency display, written independently of the core. */
const CURRENCY = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const display = (v) => CURRENCY.format(v);
const parseMoney = (text) => Number(String(text).replace(/[$,]/g, ""));

/**
 * The applet's own method, transcribed from the bytecode:
 * MyTableModel.TotalAndAverage, FindWinners/FindWinner, WinningsAndWinners,
 * SealedBidsRegistry.ComputeSurplus, DeclareFinalSettlement and FrameFiller.
 */
function reference(bids, names, random) {
  const n = names.length;
  const m = bids.length;
  const Data = bids.map((row) => row.map(display)); // the table as strings
  const totals = [];
  const fair = [];

  // TotalAndAverage(column): sum of the DISPLAYED cells, then the average.
  for (let col = 1; col <= n; col++) {
    let total = 0;
    for (let i = 0; i < m; i++) total += parseMoney(Data[i][col - 1]);
    totals[col - 1] = total;
    fair[col - 1] = total / (n); // columnCount - 1 = n
  }

  // FindWinner(item) with the applet's -10000 start and coin flips.
  const winners = [];
  const randomSelection = [];
  for (let i = 0; i < m; i++) {
    let best = -10000.0;
    let winner = -1;
    let tie = 0;
    for (let col = 1; col <= n; col++) {
      const v = parseMoney(Data[i][col - 1]);
      if (v > best) {
        best = v;
        winner = col - 1;
      } else if (v === best) {
        tie = 1;
        if (random() < 0.5) winner = col - 1;
      }
    }
    winners[i] = winner;
    if (tie) randomSelection.push({ item: i + 1, player: winner });
  }

  // FindWinners accumulates each winner's own bid.
  const winnings = Array(n).fill(0);
  for (let i = 0; i < m; i++) winnings[winners[i]] += parseMoney(Data[i][winners[i]]);

  // WinningsAndWinners: value[2] = winnings, value[3] = winnings - fair share.
  const owes = [];
  let sum = 0;
  for (let p = 0; p < n; p++) {
    owes[p] = winnings[p] - fair[p];
    sum += owes[p];
  }
  // ComputeSurplus divides by the number of players.
  const surplus = sum / n;
  // DeclareFinalSettlement: value[4] = value[3] - surplus.
  const finals = owes.map((d) => d - surplus);

  const itemsOf = (p) => winners.map((w, i) => (w === p ? String(i + 1) : null)).filter(Boolean).join(",");

  // FrameFiller.FairShare
  const fairLines = names.map((name, p) => {
    let terms = "";
    for (let i = 0; i < m; i++) {
      const v = parseMoney(Data[i][p]);
      if (i > 0 && v >= 0) terms += "+";
      terms += display(v);
    }
    return `${name}'s fair share is (${terms}) / ${n} = ${display(fair[p])}`;
  });

  // FrameFiller.FirstSettlement
  const firstLines = names.map((name, p) => {
    const items = itemsOf(p);
    const owed = owes[p] < 0;
    let template;
    if (items.length === 0) template = "%A gets no items and is owed by the estate %P";
    else {
      const single = items.indexOf(",") === -1;
      if (owed) template = single ? "%A gets item %I and is owed by the estate %P" : "%A gets items %I and is owed by the estate %P";
      else template = single ? "%A gets item %I and owes the estate %P" : "%A gets items %I and owes the estate %P";
    }
    const list = items.length === 0 ? "" : `${items} (${display(winnings[p])})`;
    return template.split("%A").join(name).split("%I").join(list).split("%P").join(display(Math.abs(owes[p])));
  });

  // FrameFiller.StrSurplus
  let surplusText = "Surplus:";
  for (let p = 0; p < n; p++) {
    if (owes[p] < 0) surplusText += `-${display(-owes[p])}`;
    else surplusText += `${p > 0 ? "+" : ""}${display(owes[p])}`;
  }
  surplusText += `=${display(surplus * n)}`;

  // FrameFiller.FinalSettlement, including the printed arithmetic.
  const finalLines = names.map((name, p) => {
    const items = itemsOf(p);
    const receives = finals[p] < 0;
    let template;
    if (items.length === 0) template = "%A gets no items and receives from the estate %P";
    else {
      const single = items.indexOf(",") === -1;
      if (receives) template = single ? "%A gets item %I and receives from the estate %P" : "%A gets items %I and receives from the estate %P";
      else template = single ? "%A gets item %I and pays to the estate %P" : "%A gets items %I and pays to the estate %P";
    }
    const list = items.length === 0 ? "" : `${items} (${display(winnings[p])})`;
    let equation = "";
    if (receives) equation += owes[p] < 0 ? display(-owes[p]) : `-${display(owes[p])}`;
    else equation += owes[p] < 0 ? `-${display(-owes[p])}` : display(owes[p]);
    equation += receives ? "+" : "-";
    equation += display(surplus);
    equation += "=";
    equation += receives ? display(-finals[p]) : display(finals[p]);
    return template.split("%A").join(name).split("%I").join(list).split("%P").join(equation);
  });

  // SealedBidsRegistry.RandomlyAssignedItems (the port lists items in order).
  let note = "";
  if (randomSelection.length) {
    note = "Note that some items have been assigned by random draw:" +
      randomSelection.slice().sort((a, b) => a.item - b.item).map((r) => `${r.item}(${names[r.player]})`).join(",");
  }

  return { totals, fair, winners, randomSelection, winnings, owes, surplus, finals, fairLines, firstLines, surplusText, finalLines, note };
}

/* ------------------------------------------------------- core vs transcription */

const NAMES = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const namesFor = (n) => NAMES.slice(0, n);

function playCore(bids, names, seed) {
  let s = C.start({ players: names.length, items: bids.length });
  s = C.setNames(s, names.join(","));
  bids.forEach((row, i) => row.forEach((v, p) => { s = C.setBid(s, i, p, v); }));
  s = C.processShares(s);
  s = C.processFirst(s, rng(seed));
  s = C.processFinal(s);
  return s;
}

function compareCase(bids, names, seed, label) {
  const state = playCore(bids, names, seed);
  const ref = reference(bids, names, rng(seed));
  equal(`${label}: totals`, state.totals, ref.totals);
  equal(`${label}: fair shares`, state.fairShares, ref.fair);
  equal(`${label}: winners`, state.winners, ref.winners);
  equal(`${label}: random awards`, state.randomSelection, ref.randomSelection);
  equal(`${label}: winnings`, state.winnings, ref.winnings);
  equal(`${label}: owes`, state.owes, ref.owes);
  equal(`${label}: surplus`, state.surplus, ref.surplus);
  equal(`${label}: final cash`, state.finals, ref.finals);
  const expectedFirst = ["", "FIRST SETTLEMENT", "", ...ref.firstLines, "", ref.surplusText, "", ...(ref.note ? [ref.note, ""] : [])];
  const firstAt = state.log.indexOf("FIRST SETTLEMENT");
  const finalAt = state.log.indexOf("FINAL SETTLEMENT");
  equal(`${label}: first settlement log`, state.log.slice(firstAt - 1, finalAt), expectedFirst);
  equal(`${label}: final settlement log`, state.log.slice(finalAt), ["FINAL SETTLEMENT", "", ...ref.finalLines]);
}

/* The whole small parameter space: every bid matrix over tiny values. */
function eachMatrix(players, items, values, fn) {
  const cells = players * items;
  const total = values.length ** cells;
  for (let code = 0; code < total; code++) {
    let rest = code;
    const bids = Array.from({ length: items }, () => Array(players));
    for (let i = 0; i < items; i++) {
      for (let p = 0; p < players; p++) {
        bids[i][p] = values[rest % values.length];
        rest = Math.floor(rest / values.length);
      }
    }
    fn(bids);
  }
}

let seed = 1;
eachMatrix(2, 2, [0, 1, 2], (bids) => compareCase(bids, NAMES.slice(0, 2), seed++, "2x2"));
eachMatrix(2, 3, [0, 1], (bids) => compareCase(bids, NAMES.slice(0, 2), seed++, "2x3"));
eachMatrix(2, 4, [0, 1], (bids) => compareCase(bids, NAMES.slice(0, 2), seed++, "2x4"));
eachMatrix(3, 2, [0, 1, 2], (bids) => compareCase(bids, NAMES.slice(0, 3), seed++, "3x2"));
eachMatrix(3, 3, [0, 1], (bids) => compareCase(bids, NAMES.slice(0, 3), seed++, "3x3"));
eachMatrix(4, 2, [0, 1], (bids) => compareCase(bids, NAMES.slice(0, 4), seed++, "4x2"));

/* ------------------------------------------------ page claims, exact in cents */

const cents = (v) => Math.round(v * 100);

function exactClaim(bids) {
  const n = bids[0].length;
  const m = bids.length;
  const rowTerms = [];
  for (let i = 0; i < m; i++) {
    let rowSum = 0;
    let high = -Infinity;
    for (let p = 0; p < n; p++) {
      const c = cents(bids[i][p]);
      rowSum += c;
      if (c > high) high = c;
    }
    rowTerms.push(n * high - rowSum); // n * (highest - average), in cents
  }
  return rowTerms; // each >= 0; sum is n * the surplus in cents
}

/* Exhaustively over the same small spaces: never negative, and zero exactly
 * when every row's bids are equal. */
let claimCases = 0;
let zeroCases = 0;
function checkClaims(bids) {
  claimCases++;
  const terms = exactClaim(bids);
  check("claim: surplus is never negative", terms.every((t) => t >= 0), JSON.stringify(bids));
  const allEqual = bids.every((row) => row.every((v) => v === row[0]));
  const zero = terms.every((t) => t === 0);
  check("claim: surplus is zero exactly when each item's bids are equal", zero === allEqual, JSON.stringify(bids));
  if (zero) zeroCases++;
}
eachMatrix(2, 2, [0, 1, 2], checkClaims);
eachMatrix(3, 2, [0, 1, 2], checkClaims);
check("claim: some tested tables really do have a zero surplus", zeroCases > 0);
equal("claim: every small table was tested", claimCases, 81 + 729);

/* The same claims on random larger tables, and the core agrees with the exact count. */
const random = rng(97);
for (let t = 0; t < 400; t++) {
  const n = 2 + Math.floor(random() * 5);
  const m = 2 + Math.floor(random() * 4);
  const bids = Array.from({ length: m }, () => Array.from({ length: n }, () => Math.floor(random() * 400) / 4));
  const terms = exactClaim(bids);
  check("random: surplus is never negative", terms.every((v) => v >= 0), JSON.stringify(bids));
  const state = playCore(bids, NAMES.slice(0, n), 1000 + t);
  check("random: core surplus matches the exact cent count", Math.abs(state.surplus - terms.reduce((a, b) => a + b, 0) / (100 * n * n)) < 1e-6);
  check("random: final cash adds up to zero", Math.abs(state.finals.reduce((a, b) => a + b, 0)) < 1e-9, JSON.stringify(bids));
  check("random: every winner really bid the most", state.winners.every((w, i) => bids[i][w] === Math.max(...bids[i])));
  check("random: fair share is the average of that player's bids",
    state.fairShares.every((f, p) => Math.abs(f - bids.reduce((a, row) => a + row[p], 0) / n) < 1e-9));
}

/* ------------------------------------------------------------ rules and edges */

const start = C.start({});
equal("start: the applet's default is 6 players", start.players.length, 6);
equal("start: the applet's default is 7 items", start.items, 7);
equal("start: the default names are A..F", start.players, ["A", "B", "C", "D", "E", "F"]);
check("start: every bid is zero", start.bids.every((row) => row.every((v) => v === 0)));
equal("start: nothing is computed yet", [start.stage, start.totals, start.surplus], ["bids", null, null]);

equal("players: below the minimum is 2", C.setPlayers(start, 1).players.length, C.MIN_PLAYERS);
equal("players: above the maximum is 40", C.setPlayers(start, 99).players.length, C.MAX_PLAYERS);
equal("players: 26 keeps letter names, 27 starts again with a suffix",
  [C.setPlayers(start, 26).players[25], C.setPlayers(start, 27).players[26]], ["Z", "A1"]);
equal("items: below the minimum is 2", C.setItems(start, 0).items, C.MIN_ITEMS);
equal("items: above the maximum is 40", C.setItems(start, 99).items, C.MAX_ITEMS);
equal("names: commas separate, blanks are skipped", C.setNames(start, "Ann, ,Bob,Cy").players, ["Ann", "Bob", "Cy"]);
equal("names: one name still leaves two players", C.setNames(start, "Solo").players.length, 2);
equal("names: spaces around a name are trimmed", C.setNames(start, " Ann , Bob").players[0], "Ann");

let bidState = C.setBid(start, 0, 0, 12.345);
equal("bids: money is kept to cents", bidState.bids[0][0], 12.35);
equal("bids: a negative bid is not allowed", C.setBid(start, 0, 0, -4).bids[0][0], 0);
equal("bids: text that is not a number is zero", C.setBid(start, 0, 0, "abc").bids[0][0], 0);

const shares = C.processShares(start);
check("layers: fair shares come first", shares && shares.stage === "first");
equal("layers: the first settlement needs the shares", C.processFirst(start), null);
equal("layers: the final settlement needs the winners", C.processFinal(shares), null);
equal("layers: the shares are computed once", C.processShares(shares), null);
const afterEdit = C.setBid(shares, 0, 0, 5);
equal("editing a bid after processing starts again", afterEdit.stage, "bids");
equal("editing a bid keeps the other bids", afterEdit.bids[0][1], 0);
const restarted = C.restart(C.processFinal(C.processFirst(shares, rng(1))));
equal("start over keeps the bids and forgets the result", [restarted.stage, restarted.log.length], ["bids", 0]);

/* The applet's tie rule: any tie marks the item, and the challenger wins on
 * Math.random() < 0.5 (the later bidder takes over only on a coin flip). */
const tieStart = (() => {
  let s = C.start({ players: 2, items: 2 });
  s = C.setBid(s, 0, 0, 5);
  s = C.setBid(s, 0, 1, 5); // item 1 is tied
  s = C.setBid(s, 1, 0, 5);
  s = C.setBid(s, 1, 1, 1); // item 2 is not
  return C.processShares(s);
})();
let flips = 0;
const rngAlwaysLow = () => { flips++; return 0.4; };
const lowTie = C.processFirst(tieStart, rngAlwaysLow);
equal("ties: a low coin flip gives the item to the later bidder", lowTie.winners[0], 1);
const highTie = C.processFirst(tieStart, () => 0.6);
equal("ties: a high coin flip keeps the earlier bidder", highTie.winners[0], 0);
equal("ties: the tied item is marked as a random award", highTie.randomSelection, [{ item: 1, player: 0 }]);
equal("ties: the untied item is not marked", lowTie.randomSelection.length, 1);
equal("ties: the coin is flipped once per tie", flips, 1);

/* -------------------------------------------------------------- the messages */

// A worked example: A bids 9,4,2; B bids 3,8,1; C bids 0,6,7.
let worked = C.start({ players: 3, items: 3 });
[[9, 3, 0], [4, 8, 6], [2, 1, 7]].forEach((row, i) => row.forEach((v, p) => { worked = C.setBid(worked, i, p, v); }));
worked = C.processShares(worked);
equal("messages: the fair share line",
  worked.log[0], "A's fair share is ($9.00+$4.00+$2.00) / 3 = $5.00");
worked = C.processFirst(worked, () => 0.9);
equal("messages: the first settlement line",
  worked.log[3], "A gets item 1 ($9.00) and owes the estate $4.00");
equal("messages: the surplus line", worked.log[7], "Surplus:$4.00+$4.00+$2.67=$10.67");
worked = C.processFinal(worked);
const finalLines = worked.log.slice(worked.log.indexOf("FINAL SETTLEMENT") + 2);
equal("messages: the final settlement line",
  finalLines[0], "A gets item 1 ($9.00) and pays to the estate $4.00-$3.56=$0.44");
equal("messages: a receiver's line",
  finalLines[2], "C gets item 3 ($7.00) and receives from the estate -$2.67+$3.56=$0.89");
equal("messages: money with thousands and a sign", [C.money(1234.5), C.money(-5), C.money(0)], ["$1,234.50", "-$5.00", "$0.00"]);

/* A table where one player wins nothing: the "no items" wording. */
let none = C.start({ players: 2, items: 2 });
none = C.setBid(C.setBid(none, 0, 0, 10), 1, 0, 10);
none = C.setBid(C.setBid(none, 0, 1, 2), 1, 1, 2);
none = C.processFirst(C.processShares(none), () => 0.9);
equal("messages: no items won", none.log[4], "B gets no items and is owed by the estate $2.00");
equal("messages: no random note without a tie", C.randomNote(none), "");

done("sealed-bids-applet");
