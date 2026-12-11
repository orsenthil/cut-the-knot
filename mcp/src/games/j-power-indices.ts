/*
 * run_game_logic actions and saved-position reader for J Power Indices.
 *
 * Everything is computed with the game's real core
 * (j-power-indices/j-power-indices-core.js, copied into src/generated/cores/
 * at build time as cores["j-power-indices"]). A weighted voting body has
 * named players with weights and a quota q: a coalition wins once its total
 * weight reaches q.
 *
 *   Banzhaf: a player is critical in a winning coalition when dropping it
 *   makes the coalition lose; its count is the number of such coalitions and
 *   its share is that count over all critical votes.
 *
 *   Shapley-Shubik: the players join in some order and the one who first
 *   reaches q is pivotal; a coalition of k others is pivotal in k!(n-1-k)!
 *   orders, and the total is n!.
 *
 * The core counts coalitions with generating polynomials and keeps the
 * applet's Java longs in BigInt, so every count is exact: counts and totals
 * leave here as decimal strings, never as lossy numbers. The shares are the
 * core's own doubles (count over total). A player with count 0 is a dummy.
 * The saved position is plain data
 * { set, mode, quota, players: [[name, weight], ...] }, where mode is
 * "Banzhaf" or "SS" and a weight may be null (an empty box).
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Mode = "Banzhaf" | "SS";
type Player = [string, number | null];

interface State {
  set: string;
  mode: Mode;
  quota: number;
  players: Player[];
}

interface Sample { name: string; text: string; }

interface StartOptions {
  set?: string;
  mode?: string;
  quota?: number;
  players?: Player[];
}

interface Move {
  type: string;
  name?: string;
  mode?: string;
  value?: number;
  index?: number;
}

interface IndexCounts {
  counts: bigint[];
  total: bigint;
  powers: number[];
}

interface ComputeOk {
  ok: true;
  mode: Mode;
  quota: number;
  counts: bigint[];
  total: bigint;
  powers: number[];
  reached: boolean;
  totalWeight: number;
}

interface ComputeError { caption: string; message: string; }

interface ComputeFailed {
  ok: false;
  mode: Mode;
  errors: ComputeError[];
}

type Compute = ComputeOk | ComputeFailed;

interface Core {
  SAMPLES: Sample[];
  CUSTOM: string;
  MODES: Mode[];
  MAX_PLAYERS: number;
  MAX_WEIGHT: number;
  MAX_QUOTA: number;
  parseData(text: string): { quota: number; players: Player[] };
  start(options?: StartOptions): State;
  move(state: State, m: Move): State | null;
  total(state: State): number;
  fact(n: number): bigint;
  poly(weights: number[], skip: number, quota: number): bigint[];
  indexedPoly(weights: number[], skip: number, quota: number): bigint[];
  banzhaf(weights: number[], quota: number): IndexCounts;
  shapley(weights: number[], quota: number): IndexCounts;
  compute(state: State): Compute;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, { JPowerIndicesCore: Core } | undefined>)["j-power-indices"];
  if (!entry?.JPowerIndicesCore) {
    throw new Error(
      'the generated cores have no "j-power-indices" entry yet: add ' +
      '"j-power-indices/j-power-indices-core.js": ["JPowerIndicesCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.JPowerIndicesCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const modeName = (mode: Mode): string => (mode === "SS" ? "Shapley-Shubik" : "Banzhaf");

function modeOf(C: Core, v: unknown): Mode {
  if (v === undefined || v === null) return "Banzhaf";
  if (typeof v !== "string" || !(C.MODES as string[]).includes(v)) {
    throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as Mode;
}

function quotaArg(C: Core, v: unknown, min: number): number {
  const n = num({ quota: v }, "quota");
  if (!Number.isInteger(n) || n < min || n > C.MAX_QUOTA) {
    throw new Error(`argument "quota" must be a whole number from ${min} to ${C.MAX_QUOTA}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function playerList(C: Core, v: unknown): Player[] {
  if (!Array.isArray(v) || v.length < 1 || v.length > C.MAX_PLAYERS) {
    throw new Error(`argument "players" must be an array of 1 to ${C.MAX_PLAYERS} [name, weight] pairs`);
  }
  return v.map((p, i): Player => {
    if (!Array.isArray(p) || p.length !== 2) {
      throw new Error(`players[${i}] must be a [name, weight] pair, got ${JSON.stringify(p)}`);
    }
    const name = p[0];
    const weight = p[1];
    if (typeof name !== "string" || name === "") {
      throw new Error(`players[${i}] needs a non-empty name, got ${JSON.stringify(name)}`);
    }
    if (typeof weight !== "number" || !Number.isInteger(weight) || weight < 0 || weight > C.MAX_WEIGHT) {
      throw new Error(`players[${i}] weight must be a whole number from 0 to ${C.MAX_WEIGHT}, got ${JSON.stringify(weight)}`);
    }
    return [name, weight];
  });
}

function sampleSet(C: Core, v: unknown): string {
  const name = typeof v === "string" ? v : "";
  if (!C.SAMPLES.some((s) => s.name === name)) {
    throw new Error(
      `argument "set" must be one of ${C.SAMPLES.map((s) => JSON.stringify(s.name)).join(", ")}, got ${JSON.stringify(v)}`,
    );
  }
  return name;
}

/** A sentence or two on what the counts mean, and on any zero-power players or refusal. */
function explain(s: State, r: Compute): string {
  const n = s.players.length;
  const lines = [
    s.mode === "SS"
      ? `Shapley-Shubik: a count is a player's pivotal orders, a coalition of k others counting k!(n-1-k)! times, and the total is ${n}!.`
      : "Banzhaf: a count is the winning coalitions that lose without the player, and the total is all critical votes.",
  ];
  if (!r.ok) {
    lines.push(`The core refuses this table: ${r.errors.map((e) => `${e.caption}: ${e.message}`).join("; ")}.`);
    return lines.join(" ");
  }
  if (!r.reached) lines.push(`No coalition reaches the quota of ${s.quota}, so every count and share is 0.`);
  const dummies = s.players.filter((_, i) => r.counts[i] === 0n).map((p) => p[0]);
  if (dummies.length) lines.push(`No power at all: ${dummies.join(", ")}.`);
  return lines.join(" ");
}

/** The core's reading of a voting body, with every BigInt as a decimal string. */
function summarise(C: Core, s: State): Json {
  const r = C.compute(s);
  const base = {
    set: s.set,
    mode: s.mode,
    modeName: modeName(s.mode),
    quota: s.quota,
    players: s.players.length,
    totalWeight: C.total(s),
  };
  if (!r.ok) {
    return { ...base, ok: false, errors: r.errors, note: explain(s, r) };
  }
  return {
    ...base,
    ok: true,
    reached: r.reached,
    totalCount: r.total.toString(),
    dummies: s.players.filter((_, i) => r.counts[i] === 0n).map((p) => p[0]),
    table: s.players.map(([name, weight], i) => ({
      name,
      weight,
      count: r.counts[i].toString(),
      share: r.powers[i],
    })),
    note: explain(s, r),
  };
}

export function actions(): GameActions {
  return {
    compute_indices: {
      describe:
        "Compute the Banzhaf or Shapley-Shubik power indices of a weighted voting body with the core's exact generating-function counts. Each swing count is a decimal string, its share is count over the total, and a player with count 0 is a dummy; mode is \"Banzhaf\" (default) or \"SS\".",
      args: '{ "players": [["A", 5], ["B", 3], ["C", 2]], "quota": 6, "mode": "SS" }',
      run: (args) => {
        const C = core();
        const mode = modeOf(C, args.mode);
        const quota = quotaArg(C, args.quota, 1);
        const players = playerList(C, args.players);
        return summarise(C, C.start({ mode, quota, players }));
      },
    },

    sample_indices: {
      describe:
        "Compute the power indices of one of the applet's built-in voting bodies (Security Council, the Electoral College of 1990 or 2000, the European Union of 1995, 2004 or 2007), optionally at another quota. Setting a quota makes the set \"Custom\", exactly as editing it on the page does.",
      args: '{ "set": "Security Council", "mode": "SS", "quota": 40 }',
      run: (args) => {
        const C = core();
        const name = sampleSet(C, args.set);
        const mode = modeOf(C, args.mode);
        let s = C.start({ set: name, mode });
        if (args.quota !== undefined && args.quota !== null) {
          const quota = quotaArg(C, args.quota, 1);
          const moved = C.move(s, { type: "quota", value: quota });
          if (!moved) throw new Error(`the core refused quota ${quota}`);
          s = moved;
        }
        return { sample: name, ...summarise(C, s) };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the page could not have made. */
function savedState(C: Core, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`saved J Power Indices position: ${why}`);
  };
  const set = state.set;
  if (typeof set !== "string" || (set !== C.CUSTOM && !C.SAMPLES.some((s) => s.name === set))) {
    bad(`"set" must be "${C.CUSTOM}" or a sample name, got ${JSON.stringify(set)}`);
  }
  const mode = state.mode;
  if (typeof mode !== "string" || !(C.MODES as string[]).includes(mode)) {
    bad(`"mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(mode)}`);
  }
  const quota = state.quota;
  if (typeof quota !== "number" || !Number.isInteger(quota) || quota < 0 || quota > C.MAX_QUOTA) {
    bad(`"quota" must be a whole number from 0 to ${C.MAX_QUOTA}, got ${JSON.stringify(quota)}`);
  }
  const players = state.players;
  if (!Array.isArray(players) || players.length > C.MAX_PLAYERS) {
    bad(`"players" must be an array of at most ${C.MAX_PLAYERS} [name, weight] pairs, got ${JSON.stringify(players)}`);
  }
  const list = (players as unknown[]).map((p, i): Player => {
    if (!Array.isArray(p) || p.length !== 2) {
      bad(`"players"[${i}] must be a [name, weight] pair, got ${JSON.stringify(p)}`);
    }
    const name = (p as unknown[])[0];
    const weight = (p as unknown[])[1];
    if (typeof name !== "string" || name === "") {
      bad(`"players"[${i}] needs a non-empty name, got ${JSON.stringify(name)}`);
    }
    if (weight !== null && (typeof weight !== "number" || !Number.isFinite(weight))) {
      bad(`"players"[${i}] weight must be null or a finite number, got ${JSON.stringify(weight)}`);
    }
    return [name as string, weight as number | null];
  });
  return { set: set as string, mode: mode as Mode, quota: quota as number, players: list };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported J Power Indices state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved J Power Indices position must be an object with set, mode, quota and players");
  }
  const C = core();
  const s = savedState(C, state);
  const summary = summarise(C, s) as Record<string, unknown>;
  const { ok, ...rest } = summary;
  return {
    valid: true,
    computable: ok === true,
    ...rest,
    note: "A voting body has no win or loss. " + String(rest.note),
  };
}
