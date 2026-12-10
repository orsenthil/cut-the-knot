/*
 * run_game_logic actions and saved-position reader for Constructible.
 *
 * The real core is constructible/constructible-core.js (global
 * ConstructibleCore), copied into src/generated/cores/ at build time. For a
 * chosen n it draws n semicircles in turn (south, west, north, east, ...),
 * building sqrt(1 + sqrt(2 + ... + sqrt(n))). The lengths before each root,
 * d0 = n, d1 = sqrt(d0) + (n-1), d2 = sqrt(d1) + (n-2), ..., are the numbers
 * the page labels; the finished value is sqrt(last length). See _shared.ts
 * for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type State = { n: number; accuracyExp: number; labels: boolean; explored: boolean };
type Arc = { direction: string; d: number; root: number };
type Geometry = { arcs: Arc[]; value: number; lastStep: number; labelsVisible: boolean };
type Core = {
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  MIN_ACC_EXP: number;
  MAX_ACC_EXP: number;
  DEFAULT_ACC_EXP: number;
  start(options?: { n?: number; accuracyExp?: number; labels?: boolean }): State;
  steps(n: number): number[];
  nestedRadical(n: number): number;
  tail(n: number, k: number): number;
  accuracyOf(state: State): number;
  formatLabel(value: number, accuracyExp: number): string;
  labelsVisible(state: State): boolean;
  expression(n: number): string;
  geometry(state: State): Geometry;
  describe(state: State): string;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core => {
  const C = (cores as unknown as Record<string, { ConstructibleCore: Core }>)["constructible"]
    ?.ConstructibleCore;
  if (!C) {
    throw new Error('the "constructible" core is not in the generated cores (add its CORES line and rebuild)');
  }
  return C;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

function objectArgs(args: Json): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

/** An integer action argument, with its fallback when it is not given. */
function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(
      `argument "${key}" must be an integer from ${lo} to ${hi}, got ${JSON.stringify(args[key] ?? fallback)}`,
    );
  }
  return v;
}

function savedInt(state: Json, key: string, lo: number, hi: number): number {
  const v = state[key];
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`saved ${key} must be an integer from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return v;
}

function savedBool(state: Json, key: string): boolean {
  const v = state[key];
  if (typeof v !== "boolean") {
    throw new Error(`saved ${key} must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function savedNumber(state: Json, key: string): number {
  const v = state[key];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`saved ${key} must be a finite number, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** One row per semicircle: the length before its root, its root and its turn. */
function stepRows(C: Core, state: State) {
  const g = C.geometry(state);
  return C.steps(state.n).map((d, i) => ({
    index: i,
    direction: g.arcs[i].direction,
    lengthBeforeRoot: d,
    root: g.arcs[i].root,
    label: C.formatLabel(d, state.accuracyExp),
  }));
}

/** Whether every tail T_k for 2 <= k <= n is below its bound k + 1. */
function tailBoundHolds(C: Core, n: number): boolean {
  for (let k = 2; k <= n; k++) {
    if (!(C.tail(n, k) < k + 1)) return false;
  }
  return true;
}

export function actions(): GameActions {
  return {
    nested_radical: {
      describe:
        "Build sqrt(1+sqrt(2+...+sqrt(n))) the way the picture does, for n from 2 to 124: each step is a semicircle length d before its root is taken, labelled at the chosen accuracyExp (0 to 5). Returns every length, its root and turning direction, plus the last length, the finished value, and how far it is below 2 and below the settled n=124 value.",
      args: '{"n":5,"accuracyExp":2}',
      run: (args) => {
        const C = core();
        const a = objectArgs(args);
        const n = intArg(a, "n", C.DEFAULT_N, C.MIN_N, C.MAX_N);
        const accuracyExp = intArg(a, "accuracyExp", C.DEFAULT_ACC_EXP, C.MIN_ACC_EXP, C.MAX_ACC_EXP);
        const state = C.start({ n, accuracyExp, labels: true });
        const g = C.geometry(state);
        const settled = C.nestedRadical(C.MAX_N);
        return {
          n,
          accuracyExp,
          accuracy: C.accuracyOf(state),
          expression: C.expression(n),
          steps: stepRows(C, state),
          lastStep: g.lastStep,
          value: g.value,
          below2: g.value < 2,
          distanceBelow2: 2 - g.value,
          settledValue: settled,
          distanceToSettledValue: settled - g.value,
          labelsVisible: g.labelsVisible,
          description: C.describe(state),
          note: "Lengths follow d0 = n and next = sqrt(d) + (n-1, then n-2, ..., 1); the finished value is sqrt(lastStep), even though most lengths are above 2.",
        };
      },
    },

    check_tail_bound: {
      describe:
        "Check the proof that the finished value is always below 2, for one n: the tails T_k = sqrt(k+sqrt(k+1+...+sqrt(n))) for k=1..n, each against its bound k+1. Working backwards gives T_k < k+1 for k>=2, hence T_2 < 3 and the finished value T_1 = sqrt(1+T_2) < 2.",
      args: '{"n":6}',
      run: (args) => {
        const C = core();
        const a = objectArgs(args);
        const n = intArg(a, "n", C.DEFAULT_N, C.MIN_N, C.MAX_N);
        const tails = [];
        for (let k = 1; k <= n; k++) {
          const t = C.tail(n, k);
          tails.push({ k, tail: t, bound: k + 1, belowBound: t < k + 1 });
        }
        const finished = C.nestedRadical(n);
        return {
          n,
          expression: C.expression(n),
          tails,
          tailBoundHoldsForKAtLeast2: tails.filter((t) => t.k >= 2).every((t) => t.belowBound),
          tailFrom2: C.tail(n, 2),
          finishedValue: finished,
          below2: finished < 2,
          note: "Work backwards from T_n = sqrt(n) < n+1: if T_{k+1} < k+2 for k>=2 then T_k = sqrt(k+T_{k+1}) < sqrt(2k+2) < k+1, because (k+1)^2 = k^2+2k+1 > 2k+2. Hence T_2 < 3, so the finished T_1 = sqrt(1+T_2) < sqrt(4) = 2.",
        };
      },
    },
  };
}

/**
 * The saved picture (the page's Track.state: n, accuracyExp, labels,
 * labelsVisible, lastStep, value), checked against the core, then rebuilt
 * with it so the tutor sees the steps of the picture on screen.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Constructible state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const n = savedInt(state, "n", C.MIN_N, C.MAX_N);
  const accuracyExp = savedInt(state, "accuracyExp", C.MIN_ACC_EXP, C.MAX_ACC_EXP);
  const labels = savedBool(state, "labels");
  const savedLabelsVisible = savedBool(state, "labelsVisible");
  const savedLastStep = savedNumber(state, "lastStep");
  const savedValue = savedNumber(state, "value");

  const rebuilt = C.start({ n, accuracyExp, labels });
  const g = C.geometry(rebuilt);
  if (savedLabelsVisible !== g.labelsVisible) {
    throw new Error(
      `saved labelsVisible (${savedLabelsVisible}) does not match the core for n=${n} (${g.labelsVisible})`,
    );
  }
  if (!close(savedLastStep, g.lastStep)) {
    throw new Error(`saved lastStep (${savedLastStep}) does not match the core for n=${n} (${g.lastStep})`);
  }
  if (!close(savedValue, g.value)) {
    throw new Error(`saved value (${savedValue}) does not match the core for n=${n} (${g.value})`);
  }

  const settled = C.nestedRadical(C.MAX_N);
  return {
    n,
    accuracyExp,
    accuracy: C.accuracyOf(rebuilt),
    labels,
    labelsVisible: g.labelsVisible,
    expression: C.expression(n),
    steps: stepRows(C, rebuilt),
    lastStep: g.lastStep,
    value: g.value,
    below2: g.value < 2,
    distanceBelow2: 2 - g.value,
    settledValue: settled,
    distanceToSettledValue: settled - g.value,
    tailBoundHolds: tailBoundHolds(C, n),
    savedFieldsMatchCore: true,
    description: C.describe(rebuilt),
  };
}
