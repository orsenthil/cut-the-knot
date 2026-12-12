/*
 * run_game_logic actions and saved-position reader for Sealed Bids II, the
 * Method of Sealed Bids from the 2009 Swing applet SealedBidsApplet (a rewrite
 * of the older 2007 SealedBids applet).
 *
 * Bidders secretly value each item; every item goes to its highest bidder, and
 * money evens the shares out. A bidder's fair share is the average of their own
 * bids (their valuation of the whole estate divided by the number of bidders).
 * What they won minus that share is the difference D = winnings - fair share:
 * positive means they owe the estate, negative means it owes them. The surplus
 * is the average of the differences and is split equally, so the final cash
 * payments add up to zero. The surplus is never negative: for each item the
 * highest bid is a maximum of that item's bids while the fair-share terms use
 * their average, and a maximum is at least the average; it is zero exactly when
 * every item's bids are all equal. Bids are money in dollars and cents (the
 * core rounds to two decimals), and the core's state indexes bids[item][player].
 *
 * Everything is computed with the game's real core
 * (sealed-bids-applet/sealed-bids-applet-core.js, copied into
 * src/generated/cores/ at build time as cores["sealed-bids-applet"]).
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface BidState {
  players: string[];
  items: number;
  bids: number[][];
  stage: string;
  totals: number[] | null;
  fairShares: number[] | null;
  winners: number[] | null;
  winnings: number[] | null;
  owes: number[] | null;
  surplus: number | null;
  finals: number[] | null;
  randomSelection: { item: number; player: number }[];
  log: string[];
}

interface SharesState extends BidState {
  totals: number[];
  fairShares: number[];
}

interface FirstState extends SharesState {
  winners: number[];
  winnings: number[];
  owes: number[];
  surplus: number;
}

interface FinalState extends FirstState {
  finals: number[];
}

interface SealedBidsAppletCoreType {
  MIN_PLAYERS: number;
  MAX_PLAYERS: number;
  MIN_ITEMS: number;
  MAX_ITEMS: number;
  DEFAULT_PLAYERS: number;
  DEFAULT_ITEMS: number;
  start(options?: { players?: number; items?: number; names?: string[] }): BidState;
  setBid(s: BidState, item: number, player: number, value: number): BidState;
  processShares(s: BidState): SharesState | null;
  processFirst(s: SharesState, rng?: () => number): FirstState | null;
  processFinal(s: FirstState): FinalState | null;
  summary(s: BidState): { players: string[]; items: number; bids: number[][]; stage: string };
  money(n: number): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): SealedBidsAppletCoreType => {
  const entry = (cores as unknown as Record<string, { SealedBidsAppletCore: SealedBidsAppletCoreType } | undefined>)["sealed-bids-applet"];
  if (!entry?.SealedBidsAppletCore) {
    throw new Error(
      'the generated cores have no "sealed-bids-applet" entry yet: add ' +
      '"sealed-bids-applet/sealed-bids-applet-core.js": ["SealedBidsAppletCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.SealedBidsAppletCore;
};

const STAGES = ["bids", "first", "final", "done"];
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * The applet breaks a tie with Math.random() < 0.5; the tutor always keeps the
 * earlier bidder so the same table gives the same answer twice.
 */
const steadyRandom = () => 0.5;

type Fail = (why: string) => never;

/** One row per item, one column per bidder, every bid a non-negative amount. */
function bidTable(C: SealedBidsAppletCoreType, value: unknown, key: string, fail: Fail): number[][] {
  if (!Array.isArray(value) || value.length === 0) {
    fail(`${key} must be a non-empty array of bid rows, one row per item and one column per bidder`);
  }
  const rows = value.map((row, i) => {
    if (!Array.isArray(row)) fail(`${key}[${i}] must be an array of numbers, one column per bidder`);
    return row.map((x, p) => {
      const n = Number(x);
      if (!Number.isFinite(n) || n < 0) fail(`${key}[${i}][${p}] must be a non-negative number, got ${JSON.stringify(x)}`);
      return n as number;
    });
  });
  const items = rows.length;
  const players = rows[0].length;
  if (players < C.MIN_PLAYERS || players > C.MAX_PLAYERS) {
    fail(`${key} must have ${C.MIN_PLAYERS}..${C.MAX_PLAYERS} columns (bidders), got ${players}`);
  }
  if (items < C.MIN_ITEMS || items > C.MAX_ITEMS) {
    fail(`${key} must have ${C.MIN_ITEMS}..${C.MAX_ITEMS} rows (items), got ${items}`);
  }
  if (rows.some((row) => row.length !== players)) {
    fail(`every row of ${key} must have the same number of bidders (${players})`);
  }
  return rows;
}

function namesFrom(args: Json): string[] | undefined {
  const value = args["names"];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.some((x) => typeof x !== "string" || !x.trim())) {
    throw new Error('argument "names" must be an array of non-empty names, one per bidder');
  }
  return (value as string[]).map((x) => x.trim());
}

/** A fresh bid table as the applet's state, bids entered item by item. */
function bidState(C: SealedBidsAppletCoreType, args: Json): BidState {
  const bids = bidTable(C, args["bids"], 'argument "bids"', (why) => {
    throw new Error(why);
  });
  const players = bids[0].length;
  let s = C.start({ players, items: bids.length, names: namesFrom(args) });
  for (let i = 0; i < bids.length; i++) {
    for (let p = 0; p < players; p++) s = C.setBid(s, i, p, bids[i][p]);
  }
  return s;
}

/** The applet's three processing layers: fair shares, first settlement, final cash. */
function settleAll(C: SealedBidsAppletCoreType, s: BidState): { first: FirstState; done: FinalState } {
  const shares = C.processShares(s);
  if (!shares) throw new Error("the core did not compute fair shares from a fresh bid table");
  const first = C.processFirst(shares, steadyRandom);
  if (!first) throw new Error("the core did not award the items to their highest bidders");
  const done = C.processFinal(first);
  if (!done) throw new Error("the core did not settle the surplus");
  return { first, done };
}

export function actions(): GameActions {
  return {
    fair_shares: {
      describe:
        "Split a sealed-bid table into fair shares: each bidder's fair share is the average of their own bids over all items (their valuation of the whole estate divided by the number of bidders). `bids` has one row per item and one column per bidder, in dollars and cents; `names` is optional, one name per bidder. Returns each bidder's total valuation, their fair share and the applet's own wording.",
      args: '{ "bids": [[9, 4, 2], [6, 7, 1], [3, 5, 8]], "names": ["Ada", "Ben", "Cyd"] }',
      run: (args) => {
        const C = core();
        const s = bidState(C, args);
        const shares = C.processShares(s);
        if (!shares) throw new Error("the core did not compute fair shares from a fresh bid table");
        return {
          players: s.players,
          items: s.items,
          bids: s.bids,
          totals: shares.totals,
          fairShares: shares.fairShares,
          fairShareMoney: shares.fairShares.map((v) => C.money(v)),
          lines: shares.log,
        };
      },
    },

    settle: {
      describe:
        "Award every item to its highest bidder and settle the cash: a bidder's winnings minus their fair share is the difference they owe the estate (or are owed), the surplus is the average difference split equally, and the final payments add up to zero. `bids` has one row per item and one column per bidder, in dollars and cents; `names` is optional. A tie keeps the earlier bidder in this answer (the applet flips a coin), and the tied items are listed.",
      args: '{ "bids": [[9, 4, 2], [6, 7, 1], [3, 5, 8]], "names": ["Ada", "Ben", "Cyd"] }',
      run: (args) => {
        const C = core();
        const s = bidState(C, args);
        const { first, done } = settleAll(C, s);
        return {
          players: s.players,
          items: s.items,
          bids: s.bids,
          totals: first.totals,
          fairShares: first.fairShares,
          winners: first.winners.map((p, i) => ({ item: i + 1, winner: s.players[p], bid: s.bids[i][p] })),
          ties: first.randomSelection.map((r) => ({ item: r.item, awardedTo: s.players[r.player] })),
          winnings: first.winnings,
          owes: first.owes,
          surplus: first.surplus,
          surplusIsZero: Math.abs(first.surplus) < 1e-9,
          finals: done.finals,
          finalCashSumsToZero: Math.abs(done.finals.reduce((a, b) => a + b, 0)) < 1e-9,
          surplusMoney: C.money(first.surplus),
          finalMoney: done.finals.map((v) => C.money(v)),
          lines: done.log.filter((line) => line !== ""),
        };
      },
    },
  };
}

/**
 * Explain a position the page saved with Track.state(Core.summary(state)):
 * { players, items, bids, stage }, with bids one row per item.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sealed Bids II state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Sealed Bids II position must be an object");
  const C = core();
  const bad: Fail = (why) => {
    throw new Error(`saved Sealed Bids II position: ${why}`);
  };

  const rawPlayers = state.players;
  if (!Array.isArray(rawPlayers) || rawPlayers.length < C.MIN_PLAYERS || rawPlayers.length > C.MAX_PLAYERS) {
    bad(`"players" must list ${C.MIN_PLAYERS}..${C.MAX_PLAYERS} bidder names, got ${JSON.stringify(rawPlayers)}`);
  }
  const players = (rawPlayers as unknown[]).map((name, p) => {
    if (typeof name !== "string" || !name.trim()) bad(`players[${p}] must be a non-empty name, got ${JSON.stringify(name)}`);
    return name as string;
  });

  const rawItems = state.items;
  if (typeof rawItems !== "number" || !Number.isInteger(rawItems) || rawItems < C.MIN_ITEMS || rawItems > C.MAX_ITEMS) {
    bad(`"items" must be a whole number ${C.MIN_ITEMS}..${C.MAX_ITEMS}, got ${JSON.stringify(rawItems)}`);
  }
  const items = rawItems;

  if (!Array.isArray(state.bids) || state.bids.length !== items) {
    bad(`"bids" must have one row per item (${items}), got ${Array.isArray(state.bids) ? `${state.bids.length} rows` : JSON.stringify(state.bids)}`);
  }
  const bids = bidTable(C, state.bids, '"bids"', bad);
  if (bids[0].length !== players.length) {
    bad(`"bids" has ${bids[0].length} columns but "players" lists ${players.length} names`);
  }

  const stage = state.stage;
  if (typeof stage !== "string" || !STAGES.includes(stage)) {
    bad(`"stage" must be one of ${STAGES.join(", ")}, got ${JSON.stringify(stage)}`);
  }

  let s = C.start({ players: players.length, items, names: players });
  for (let i = 0; i < items; i++) {
    for (let p = 0; p < players.length; p++) s = C.setBid(s, i, p, bids[i][p]);
  }

  const { first, done } = settleAll(C, s);
  const settled = stage === "done";
  return {
    valid: true,
    ...C.summary({ ...s, stage }),
    totals: first.totals,
    fairShares: first.fairShares,
    winners: first.winners.map((p, i) => ({ item: i + 1, winner: s.players[p], bid: s.bids[i][p] })),
    ties: first.randomSelection.map((r) => ({ item: r.item, awardedTo: s.players[r.player] })),
    winnings: first.winnings,
    owes: first.owes,
    surplus: first.surplus,
    surplusIsZero: Math.abs(first.surplus) < 1e-9,
    finals: done.finals,
    finalCashSumsToZero: Math.abs(done.finals.reduce((a, b) => a + b, 0)) < 1e-9,
    result: settled ? "done" : null,
    finished: settled ? true : null,
    note:
      `The page saved this at stage "${stage}". Fair share = the average of a bidder's own bids; ` +
      "the difference = winnings - fair share (positive: owes the estate, negative: is owed); the surplus is the average " +
      "difference, split equally so the final cash adds up to zero. The surplus is never negative and is zero exactly " +
      "when every item's bids are equal. " +
      (settled
        ? "The settlement is finished."
        : "The figures below are the settlement the core computes from the saved bids; a tied item keeps the earlier bidder here, while the applet flips a coin."),
  };
}
