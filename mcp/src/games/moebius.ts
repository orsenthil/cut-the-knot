/*
 * run_game_logic actions and saved-position reader for Moebius.
 *
 * The real core is moebius/moebius-core.js, copied into src/generated/cores/
 * at build time. It builds the applet's glued paper strip and, separately, the
 * topology the page describes: the seam reverses the cross-strip direction
 * when the number of half turns is odd, so an odd-twist band has one boundary
 * curve and its centre line needs two laps, while an even-twist band has two
 * boundary curves and a centre line that closes in one lap. Cutting along that
 * centre line turns an odd band into one band with twice the twist and an even
 * band into two separate bands. Every measurement below comes from that core;
 * the one exception is that core's `cutCenter().components` field, which
 * reports centre-line laps (2 for odd, 1 for even) and so inverts this rule —
 * the reader flags it and uses the core's `centerLine().oneSided` instead.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Limits = {
  H_MIN: number; H_MAX: number;
  N_MIN: number; N_MAX: number; N_STEP: number;
  M_MIN: number; M_MAX: number;
  L_MIN: number; L_MAX: number;
};
type State = {
  halfTurns: number; N: number; M: number; length: number;
  mode: string; generators: boolean; transparent: boolean;
  hidden: number[]; yaw: number; pitch: number; zoom: number; spin: boolean;
};
type CenterLine = { laps: number; sideAfterLap: "same" | "other"; oneSided: boolean };
type Cut = { components: number; halfTurnsPerBand: number };
type EdgeKnot = { laps: number; halfTurns: number; trefoil: boolean; torusKnot: boolean };
type CutReading = {
  bands: number;
  halfTurnsPerBand: number;
  centreLineLaps: number;
  coreReportedBands: number;
  resultingBand: {
    halfTurns: number;
    boundaryComponents: number;
    centerLine: CenterLine;
  };
};
type Reading = {
  halfTurns: number;
  parity: "odd" | "even";
  boundaryComponents: number;
  centerLine: CenterLine;
  cut: CutReading;
  edgeKnot: EdgeKnot;
  description: string;
};
interface Core {
  LIMITS: Limits;
  start(o?: Json): State;
  boundaryComponents(s: State): number;
  centerLine(s: State): CenterLine;
  cutCenter(s: State): Cut;
  edgeKnot(s: State): EdgeKnot;
  describe(s: State): string;
}

const core = (): Core => cores["moebius"].MoebiusCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** An integer spinner value, checked against the applet's own limits and step. */
function intArg(args: Json, key: string, fallback: number, lo: number, hi: number, step = 1): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(raw)}`);
  }
  if (n < lo || n > hi) throw new Error(`argument "${key}" must be from ${lo} to ${hi}, got ${n}`);
  if (step > 1 && (n - lo) % step !== 0) {
    throw new Error(`argument "${key}" must be ${lo} plus a multiple of ${step}, got ${n}`);
  }
  return n;
}

/** The strip controls, validated, then snapped by the real core's start(). */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with optional strip controls");
  const L = C.LIMITS;
  const halfTurns = intArg(args, "halfTurns", 1, L.H_MIN, L.H_MAX);
  const N = intArg(args, "N", 25, L.N_MIN, L.N_MAX, L.N_STEP);
  const M = intArg(args, "M", 1, L.M_MIN, L.M_MAX);
  const length = num(args, "length", 0.5);
  if (length < L.L_MIN || length > L.L_MAX) {
    throw new Error(`argument "length" must be a number from ${L.L_MIN} to ${L.L_MAX}, got ${length}`);
  }
  const mode = args.mode === undefined || args.mode === null ? "frame" : args.mode;
  if (mode !== "frame" && mode !== "solid") {
    throw new Error('argument "mode" must be "frame" or "solid"');
  }
  return C.start({ halfTurns, N, M, length, mode });
}

/**
 * Cutting along the centre line. The core's `cutCenter().components` is the
 * centre-line lap count (2 for odd, 1 for even), which inverts the page's
 * claim: a one-sided band becomes ONE band, a two-sided band becomes TWO. The
 * band count here follows the page's (correct) rule, derived from the core's
 * `centerLine().oneSided`; the core's own value is reported alongside it.
 * Its `halfTurnsPerBand = laps * H` is right in both cases.
 */
function cutReading(C: Core, s: State): CutReading {
  const line = C.centerLine(s);
  const coreCut: Cut = C.cutCenter(s);
  const band: State = { ...s, halfTurns: coreCut.halfTurnsPerBand };
  return {
    bands: line.oneSided ? 1 : 2,
    halfTurnsPerBand: coreCut.halfTurnsPerBand,
    centreLineLaps: line.laps,
    coreReportedBands: coreCut.components,
    resultingBand: {
      halfTurns: coreCut.halfTurnsPerBand,
      boundaryComponents: C.boundaryComponents(band),
      centerLine: C.centerLine(band),
    },
  };
}

/** One core-derived topological reading of a strip, shared by both actions. */
function reading(C: Core, s: State): Reading {
  return {
    halfTurns: s.halfTurns,
    parity: s.halfTurns % 2 === 1 ? "odd" : "even",
    boundaryComponents: C.boundaryComponents(s),
    centerLine: C.centerLine(s),
    cut: cutReading(C, s),
    edgeKnot: C.edgeKnot(s),
    description: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    topology: {
      describe:
        "With `halfTurns` half turns (an integer 0 to 10; optional `N`, `M`, `length` and `mode` shape the strip), the real core glues the seam: an odd twist reverses the cross-strip direction, giving ONE boundary curve and a centre line that must run two laps before it returns to the same side, while an even twist gives TWO boundary curves and a centre line that closes in one lap. It also reports the edge-knot reading: for an odd twist above one the single edge winds twice around as a torus knot, the trefoil at three half turns.",
      args: '{ "halfTurns": 1 }',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const odd = r.parity === "odd";
        return {
          ...r,
          seamReversesCrossStrip: odd,
          note: odd
            ? `With ${r.halfTurns} (odd) half turns the seam is glued with a flip, so the band has ${r.boundaryComponents} boundary curve and the centre line needs ${r.centerLine.laps} laps to come back to the same side.`
            : `With ${r.halfTurns} (even) half turns the seam is glued without a flip, so the band has ${r.boundaryComponents} boundary curves and the centre line closes after ${r.centerLine.laps} lap.`,
        };
      },
    },

    cut_center: {
      describe:
        "Cut the real strip along its centre line: an odd number of `halfTurns` gives ONE band with `2*halfTurns` twists, while an even number gives TWO separate bands each with `halfTurns` twists. The report gives the number of bands, their twists and their boundary curves, each recomputed by the real core, showing the odd-to-one / even-to-two cutting rule.",
      args: '{ "halfTurns": 1 }',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const cr = cutReading(C, s);
        const band = cr.resultingBand;
        const odd = s.halfTurns % 2 === 1;
        const rule = odd
          ? `Cutting the ${s.halfTurns}-half-turn (odd, one-sided) band along its centre line leaves ONE band with ${cr.halfTurnsPerBand} half turns; that band has ${band.boundaryComponents} boundary curves and its centre line closes in ${band.centerLine.laps} lap, so it is no longer one-sided.`
          : `Cutting the ${s.halfTurns}-half-turn (even, two-sided) band along its centre line leaves TWO separate bands, each with ${cr.halfTurnsPerBand} half turns and ${band.boundaryComponents} boundary curves.`;
        return {
          halfTurns: s.halfTurns,
          parity: odd ? "odd" : "even",
          oneSided: odd,
          cut: cr,
          note: rule + ` (The core's cutCenter().components field reports the centre-line lap count ${cr.coreReportedBands}, which inverts this rule; the band count here follows the page's claim, derived from the core's centre-line sidedness.)`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-read that strip with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Moebius state version ${stateVersion}`);
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let s: State;
  let savedReadable = true;
  try {
    s = buildState(C, src);
  } catch {
    s = C.start({});
    savedReadable = false;
  }
  const r = reading(C, s);
  const saved = src as Record<string, unknown>;
  const same = (key: string, made: unknown): boolean =>
    saved[key] !== undefined && Number(saved[key]) === Number(made);
  const savedMatchesCore = !savedReadable ? false
    : ["halfTurns", "N", "M", "length"].every((key) =>
      same(key, (s as unknown as Record<string, unknown>)[key]))
      && (saved.mode === undefined || saved.mode === s.mode);

  return {
    ...src,
    stateVersion,
    savedReadable,
    savedMatchesCore,
    reading: r,
    note:
      `Track.state saved the strip controls (${r.halfTurns} half turns, ${s.N} patches along, ${s.M} across, in ${s.mode} mode). ` +
      `The core reads ${r.boundaryComponents} boundary curve${r.boundaryComponents === 1 ? "" : "s"} and a centre line of ${r.centerLine.laps} lap${r.centerLine.laps === 1 ? "" : "s"}; ` +
      `cutting it would give ${r.cut.bands} band${r.cut.bands === 1 ? "" : "s"} with ${r.cut.halfTurnsPerBand} half turns each. ` +
      "This illustration has no win or loss, so the tracker only records that it was explored.",
  };
}
