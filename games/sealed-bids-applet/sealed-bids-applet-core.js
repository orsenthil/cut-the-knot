"use strict";

/*
 * Sealed Bids II: the Method of Sealed Bids, from the 2009 cut-the-knot
 * applet SealedBidsApplet (a Swing rewrite of the older SealedBids applet).
 *
 * Several players bid secretly for several items. Each item goes to the
 * highest bidder, and a tie is broken at random. A player's fair share is the
 * average of their own bids (their valuation of the whole estate divided by
 * the number of players). A player who won items worth more than that share
 * owes the difference to the estate; one who won less is owed it. The estate's
 * surplus is the average of those differences, and it is shared equally: a
 * player's final cash is the difference minus the surplus share. So the final
 * payments always add up to zero, and the surplus is never negative because
 * the highest bid for an item is at least the average of its bids.
 *
 * This file is logic and nothing else: no document, no window, no storage.
 * It defines one global, SealedBidsAppletCore, and every position it returns
 * is plain data (arrays, numbers, strings, plain objects). Functions do not
 * change the position they are given; they return a new one.
 */
const SealedBidsAppletCore = (() => {
  const MIN_PLAYERS = 2;
  const MAX_PLAYERS = 40;
  const MIN_ITEMS = 2;
  const MAX_ITEMS = 40;
  const DEFAULT_PLAYERS = 6;
  const DEFAULT_ITEMS = 7;
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  /* ------------------------------------------------------------- utilities */

  /** The name the applet gives to player i: A, B, ... Z, then A1, B1, ... */
  function nameAt(i) {
    return LETTERS[i % 26] + (i >= 26 ? String(Math.floor(i / 26)) : "");
  }

  function clampInt(n, lo, hi) {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
  }

  /** Bids are money: keep at most two decimals and never below zero. */
  function roundCents(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.round(v * 100) / 100);
  }

  /** Money as the applet prints it: $1,234.56, and -$5.00 below zero. */
  function money(n) {
    const v = Math.round(Math.abs(Number(n) || 0) * 100) / 100;
    const text = v.toFixed(2).split(".");
    const whole = text[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const sign = n < 0 && v !== 0 ? "-" : "";
    return `${sign}$${whole}.${text[1]}`;
  }

  function copy(state) {
    return {
      ...state,
      players: state.players.slice(),
      bids: state.bids.map((row) => row.slice()),
    };
  }

  /** Forget the processing, keep the bids: a fresh registry in the applet. */
  function clearProcessing(state) {
    const next = copy(state);
    next.stage = "bids";
    next.totals = null;
    next.fairShares = null;
    next.winners = null;
    next.winnings = null;
    next.owes = null;
    next.surplus = null;
    next.finals = null;
    next.randomSelection = [];
    next.log = [];
    return next;
  }

  /* --------------------------------------------------------------- positions */

  /** A new position: all bids zero, as the applet starts. */
  function start(options = {}) {
    const players = clampInt(options.players ?? DEFAULT_PLAYERS, MIN_PLAYERS, MAX_PLAYERS);
    const items = clampInt(options.items ?? DEFAULT_ITEMS, MIN_ITEMS, MAX_ITEMS);
    const names = Array.isArray(options.names) && options.names.length
      ? options.names.slice(0, players)
      : Array.from({ length: players }, (_, i) => nameAt(i));
    while (names.length < players) names.push(nameAt(names.length));
    return {
      players: names,
      items,
      bids: Array.from({ length: items }, () => Array(players).fill(0)),
      stage: "bids",
      totals: null,
      fairShares: null,
      winners: null,
      winnings: null,
      owes: null,
      surplus: null,
      finals: null,
      randomSelection: [],
      log: [],
    };
  }

  /** Resize the row of players, keeping names and bids, and reset processing. */
  function setPlayers(state, n) {
    const count = clampInt(n, MIN_PLAYERS, MAX_PLAYERS);
    if (count === state.players.length) return state;
    const players = state.players.slice(0, count);
    while (players.length < count) players.push(nameAt(players.length));
    const bids = state.bids.map((row) => {
      const r = row.slice(0, count);
      while (r.length < count) r.push(0);
      return r;
    });
    return clearProcessing({ ...state, players, bids });
  }

  /** Resize the list of items, keeping bids, and reset processing. */
  function setItems(state, n) {
    const count = clampInt(n, MIN_ITEMS, MAX_ITEMS);
    if (count === state.items) return state;
    const bids = state.bids.slice(0, count);
    while (bids.length < count) bids.push(Array(state.players.length).fill(0));
    return clearProcessing({ ...state, items: count, bids });
  }

  /**
   * Read the names from the comma separated field. Empty pieces are skipped,
   * as Java's StringTokenizer does; the count follows the names, clamped to
   * the applet's 2..40 players.
   */
  function setNames(state, text) {
    const tokens = String(text)
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, MAX_PLAYERS);
    if (!tokens.length) return state;
    const count = Math.max(MIN_PLAYERS, tokens.length);
    const players = tokens.slice();
    while (players.length < count) players.push(nameAt(players.length));
    const bids = state.bids.map((row) => {
      const r = row.slice(0, count);
      while (r.length < count) r.push(0);
      return r;
    });
    return clearProcessing({ ...state, players, bids });
  }

  /** Set one bid. Editing after processing starts begins again from the bids. */
  function setBid(state, item, player, value) {
    if (item < 0 || item >= state.items || player < 0 || player >= state.players.length) return state;
    const v = roundCents(value);
    if (state.bids[item][player] === v && state.stage === "bids") return state;
    const base = state.stage === "bids" ? state : clearProcessing(state);
    const bids = base.bids.map((row) => row.slice());
    bids[item][player] = v;
    return { ...base, bids };
  }

  /** Back to editing, keeping the bids. */
  function restart(state) {
    return clearProcessing(state);
  }

  /* -------------------------------------------------------------- messages */

  /** Items won by player p, as the applet lists them: "1,3". */
  function wonItems(state, p) {
    const out = [];
    state.winners.forEach((winner, i) => {
      if (winner === p) out.push(String(i + 1));
    });
    return out.join(",");
  }

  function fairShareLine(state, p) {
    const terms = state.bids.map((row, i) => {
      const v = row[p];
      const plus = i > 0 && v >= 0 ? "+" : "";
      return plus + money(v);
    });
    return `${state.players[p]}'s fair share is (${terms.join("")}) / ${state.players.length} = ${money(state.fairShares[p])}`;
  }

  function firstSettlementLine(state, p) {
    const items = wonItems(state, p);
    const owes = state.owes[p];
    const owed = owes < 0;
    let template;
    if (items.length === 0) {
      template = "%A gets no items and is owed by the estate %P";
    } else {
      const single = items.indexOf(",") === -1;
      if (owed) template = single ? "%A gets item %I and is owed by the estate %P" : "%A gets items %I and is owed by the estate %P";
      else template = single ? "%A gets item %I and owes the estate %P" : "%A gets items %I and owes the estate %P";
    }
    const list = items.length === 0 ? "" : `${items} (${money(state.winnings[p])})`;
    return template
      .replace("%A", state.players[p])
      .replace("%I", list)
      .replace("%P", money(Math.abs(owes)));
  }

  function surplusLine(state) {
    let text = "Surplus:";
    state.owes.forEach((v, p) => {
      if (v < 0) text += `-${money(-v)}`;
      else text += `${p > 0 ? "+" : ""}${money(v)}`;
    });
    return `${text}=${money(state.surplus * state.players.length)}`;
  }

  function finalSettlementLine(state, p) {
    const items = wonItems(state, p);
    const owes = state.owes[p];
    const surplus = state.surplus;
    const final = state.finals[p];
    const receives = final < 0;
    let template;
    if (items.length === 0) {
      template = "%A gets no items and receives from the estate %P";
    } else {
      const single = items.indexOf(",") === -1;
      if (receives) template = single ? "%A gets item %I and receives from the estate %P" : "%A gets items %I and receives from the estate %P";
      else template = single ? "%A gets item %I and pays to the estate %P" : "%A gets items %I and pays to the estate %P";
    }
    const list = items.length === 0 ? "" : `${items} (${money(state.winnings[p])})`;
    /* The applet prints the arithmetic: the first settlement, adjusted by the
     * surplus share, equals the final amount. */
    let equation;
    if (receives) {
      equation = `${owes < 0 ? money(-owes) : `-${money(owes)}`}+${money(surplus)}=${money(-final)}`;
    } else {
      equation = `${owes < 0 ? `-${money(-owes)}` : money(owes)}-${money(surplus)}=${money(final)}`;
    }
    return template
      .replace("%A", state.players[p])
      .replace("%I", list)
      .replace("%P", equation);
  }

  function randomNote(state) {
    if (!state.randomSelection.length) return "";
    const list = state.randomSelection
      .slice()
      .sort((a, b) => a.item - b.item)
      .map((r) => `${r.item}(${state.players[r.player]})`)
      .join(",");
    return `Note that some items have been assigned by random draw:${list}`;
  }

  /* ------------------------------------------------------------- processing */

  /** Layer 1: every player's total and fair share, one line each. */
  function processShares(state) {
    if (state.stage !== "bids") return null;
    const n = state.players.length;
    const totals = [];
    const fairShares = [];
    for (let p = 0; p < n; p++) {
      let total = 0;
      for (let i = 0; i < state.items; i++) total += state.bids[i][p];
      totals[p] = Math.round(total * 100) / 100;
      fairShares[p] = totals[p] / n;
    }
    const next = { ...copy(state), stage: "first", totals, fairShares, log: [] };
    next.log = next.players.map((_, p) => fairShareLine(next, p));
    return next;
  }

  /**
   * Layer 2: award each item to the highest bidder (ties by rng, 50-50 as the
   * applet's Math.random() < 0.5), then the first settlement, the surplus and
   * the note about random awards.
   */
  function processFirst(state, rng = Math.random) {
    if (state.stage !== "first") return null;
    const n = state.players.length;
    const winners = [];
    const randomSelection = [];
    for (let i = 0; i < state.items; i++) {
      let best = -Infinity;
      let winner = -1;
      let tie = false;
      for (let p = 0; p < n; p++) {
        const v = state.bids[i][p];
        if (v > best) {
          best = v;
          winner = p;
        } else if (v === best) {
          tie = true;
          if (rng() < 0.5) winner = p;
        }
      }
      winners[i] = winner;
      if (tie) randomSelection.push({ item: i + 1, player: winner });
    }
    const winnings = Array(n).fill(0);
    for (let i = 0; i < state.items; i++) winnings[winners[i]] += state.bids[i][winners[i]];
    const owes = winnings.map((w, p) => w - state.fairShares[p]);
    const surplus = owes.reduce((a, b) => a + b, 0) / n;
    const next = {
      ...copy(state),
      stage: "final",
      winners,
      randomSelection,
      winnings,
      owes,
      surplus,
      log: ["", "FIRST SETTLEMENT", ""],
    };
    next.log.push(...next.players.map((_, p) => firstSettlementLine(next, p)));
    next.log.push("", surplusLine(next), "");
    const note = randomNote(next);
    if (note) next.log.push(note, "");
    return next;
  }

  /** Layer 3: the surplus share taken off each difference, the final cash. */
  function processFinal(state) {
    if (state.stage !== "final") return null;
    const finals = state.owes.map((d) => d - state.surplus);
    const next = { ...copy(state), stage: "done", finals, log: [...state.log, "FINAL SETTLEMENT", ""] };
    next.log.push(...next.players.map((_, p) => finalSettlementLine(next, p)));
    return next;
  }

  /** The small plain-data position handed to the progress tracker and tutor. */
  function summary(state) {
    return {
      players: state.players.slice(),
      items: state.items,
      bids: state.bids.map((row) => row.slice()),
      stage: state.stage,
    };
  }

  return {
    MIN_PLAYERS,
    MAX_PLAYERS,
    MIN_ITEMS,
    MAX_ITEMS,
    DEFAULT_PLAYERS,
    DEFAULT_ITEMS,
    start,
    setPlayers,
    setItems,
    setNames,
    setBid,
    restart,
    processShares,
    processFirst,
    processFinal,
    wonItems,
    fairShareLine,
    firstSettlementLine,
    surplusLine,
    finalSettlementLine,
    randomNote,
    summary,
    money,
  };
})();
