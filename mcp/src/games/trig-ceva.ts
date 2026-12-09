/*
 * run_game_logic actions and saved-position reader for Trig Ceva,
 * Bogomolny's TrigCeva applet.
 *
 * The real core is trig-ceva/trig-ceva-core.js, copied into
 * src/generated/cores/ at build time; every angle, product and verdict below
 * is measured by it. Six points sit on a regular n-gon circle (n from 10 to
 * 36, starting at 18): indices 0, 2, 4 are the triangle corners A, B, C and
 * indices 1, 3, 5 are D, E, F, where the cevians AD, BE, CF meet the circle
 * again. The applet watches trigonometric Ceva,
 *
 *   sin(BAD)/sin(DAC) · sin(ACF)/sin(FCB) · sin(CBE)/sin(EBA),
 *
 * computed from signed angles, and opens its eyes when it lands within 0.01
 * of 1: the three cevian lines are concurrent. This is a demo illustration,
 * so that moment is the core's result "done", not a win or loss. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { n: number; idx: number[] };
type Core = {
  DEG2RAD: number;
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  TOL: number;
  CLASSIC_DEGREES: number[];
  CLASSIC_INDICES: number[];
  clampN(n: unknown): number;
  start(options?: { n?: number; indices?: number[]; rand?: () => number }): State;
  withIndex(state: State, i: number, k: number): State;
  unitPoints(state: State): Pt[];
  degreesOf(state: State): number[];
  signedAngle(a: Pt, b: Pt, c: Pt): number;
  cevaProduct(state: State): number;
  concurrent(state: State): boolean;
  alignIndex(degrees: number, n: number): number;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  intersectionPoint(state: State): Pt | null;
  result(state: State): string | null;
};

const core = (): Core => cores["trig-ceva"].TrigCevaCore as unknown as Core;

const LETTERS = ["A", "D", "B", "E", "C", "F"] as const;
type Letter = (typeof LETTERS)[number];
const ROLES = [
  "corner A of the triangle",
  "cevian end D: where the line from A meets the circle again",
  "corner B of the triangle",
  "cevian end E: where the line from B meets the circle again",
  "corner C of the triangle",
  "cevian end F: where the line from C meets the circle again",
] as const;

/* The six signed angles of the product, in the core's own order. */
const ANGLE_DEFS = [
  { name: "BAD", vertex: "A", a: 0, b: 2, c: 1 },
  { name: "DAC", vertex: "A", a: 0, b: 1, c: 4 },
  { name: "ACF", vertex: "C", a: 4, b: 0, c: 5 },
  { name: "FCB", vertex: "C", a: 4, b: 5, c: 2 },
  { name: "CBE", vertex: "B", a: 2, b: 4, c: 3 },
  { name: "EBA", vertex: "B", a: 2, b: 3, c: 0 },
] as const;

const NO_GAME =
  "This is a demo illustration, so the eyes-open moment is the core result \"done\", not a win or loss.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
/** Full usable precision for the product (and its distance from 1). */
const precise = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toPrecision(12)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const finiteOrNull = (v: number, digits = 6): number | null =>
  Number.isFinite(v) ? round(v, digits) : null;

/** A finite number (or numeric string), never null/boolean/object. */
function finiteNumber(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function integerNumber(raw: unknown, label: string): number {
  const n = finiteNumber(raw, label);
  if (!Number.isInteger(n)) {
    throw new Error(`${label} must be an integer, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function argsObject(args: Json, topic: string): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(`arguments must be an object for ${topic}, got ${JSON.stringify(args)}`);
  }
  return args;
}

/** n, clamped by the core to 10..36 (default 18); the request is reported back. */
function readN(C: Core, args: Json): { n: number; nRequested: number | null } {
  if (args.n === undefined) return { n: C.DEFAULT_N, nRequested: null };
  const requested = finiteNumber(args.n, 'argument "n"');
  return { n: C.clampN(requested), nRequested: requested };
}

/**
 * Six marks for A, D, B, E, C, F. When "idx" is omitted, the applet's
 * classic degrees are snapped onto the n-gon with the core's alignIndex —
 * deterministic, unlike the page's random start on other sizes. Given
 * marks are canonicalised modulo n by the core's start().
 */
function readIdx(
  C: Core,
  args: Json,
  n: number,
): { idx: number[]; idxRequested: number[] | null; usedClassicDegrees: boolean } {
  if (args.idx === undefined) {
    return {
      idx: C.CLASSIC_DEGREES.map((d) => C.alignIndex(d, n)),
      idxRequested: null,
      usedClassicDegrees: true,
    };
  }
  const raw = args.idx;
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(
      `argument "idx" must be an array of six integer marks for A, D, B, E, C, F, got ${JSON.stringify(raw)}`,
    );
  }
  const requested = raw.map((v, i) => integerNumber(v, `argument "idx[${i}]"`));
  return { idx: C.start({ n, indices: requested }).idx, idxRequested: requested, usedClassicDegrees: false };
}

function buildState(C: Core, args: Json) {
  const a = argsObject(args, "Trig Ceva");
  const { n, nRequested } = readN(C, a);
  const { idx, idxRequested, usedClassicDegrees } = readIdx(C, a, n);
  return { state: { n, idx } as State, n, nRequested, idxRequested, usedClassicDegrees };
}

type Reading = ReturnType<typeof reading>;

/** Distance from a point to the line through two (core) points, or null. */
function distanceToLine(p: Pt, a: Pt, b: Pt): number | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len <= 0) return null;
  return Math.abs(dx * (p.y - a.y) - dy * (p.x - a.x)) / len;
}

const gapBetween = (u: Pt | null, v: Pt | null): number | null =>
  u && v ? Math.hypot(u.x - v.x, u.y - v.y) : null;

/** One full core reading of a position, shaped for the model. */
function reading(C: Core, state: State) {
  const points = C.unitPoints(state);
  const degrees = C.degreesOf(state);
  const product = C.cevaProduct(state);
  const concurrent = C.concurrent(state);

  const anglesRad: Record<string, number> = {};
  const anglesDegrees: Record<string, number | null> = {};
  const sines: Record<string, number | null> = {};
  const zeroDenominatorAngles: string[] = [];
  for (const d of ANGLE_DEFS) {
    const rad = C.signedAngle(points[d.a], points[d.b], points[d.c]);
    anglesRad[d.name] = rad;
    anglesDegrees[d.name] = finiteOrNull((rad * 180) / Math.PI);
    sines[d.name] = finiteOrNull(Math.sin(rad), 9);
  }

  /* Per-corner sine ratios. The core's product replaces a denominator angle
   * of exactly zero by 1 radian; the same replacement is shown here so the
   * factors multiply to the reported product, and flagged by name. */
  const factorFor = (vertex: string, numerator: string, denominator: string) => {
    const numRad = anglesRad[numerator];
    const denRaw = anglesRad[denominator];
    const replaced = denRaw === 0;
    if (replaced) zeroDenominatorAngles.push(denominator);
    const denSin = Math.sin(replaced ? 1 : denRaw);
    const numSin = Math.sin(numRad);
    return {
      vertex,
      numeratorAngle: numerator,
      denominatorAngle: denominator,
      numeratorSine: finiteOrNull(numSin, 9),
      denominatorSine: finiteOrNull(denSin, 9),
      denominatorAngleReplacedByOneRadian: replaced,
      ratio:
        Number.isFinite(numSin) && Number.isFinite(denSin) && denSin !== 0
          ? precise(numSin / denSin)
          : null,
    };
  };

  const byMark = LETTERS.map((letter, i) => ({
    letter,
    index: i,
    role: ROLES[i],
    mark: state.idx[i],
    degrees: round(degrees[i]),
    unitPoint: pt(points[i]),
  }));
  const at = (letter: Letter) => {
    const s = byMark[LETTERS.indexOf(letter)];
    return { mark: s.mark, degrees: s.degrees };
  };

  const groups = new Map<number, string[]>();
  LETTERS.forEach((letter, i) => {
    const m = state.idx[i];
    groups.set(m, [...(groups.get(m) ?? []), letter]);
  });
  const coincidentMarks = [...groups.entries()]
    .filter(([, letters]) => letters.length > 1)
    .map(([mark, letters]) => ({ mark, letters }));

  const adWithBe = C.intersectionPoint(state);
  const beWithCf = C.lineIntersection(points[2], points[3], points[4], points[5]);
  const cfWithAd = C.lineIntersection(points[4], points[5], points[0], points[1]);
  const gaps = [gapBetween(adWithBe, beWithCf), gapBetween(beWithCf, cfWithAd), gapBetween(cfWithAd, adWithBe)]
    .filter((g): g is number => g !== null && Number.isFinite(g));

  return {
    n: state.n,
    idx: [...state.idx],
    gradeDegrees: round(360 / state.n),
    letters: byMark,
    triangle: { A: at("A"), B: at("B"), C: at("C") },
    cevianEnds: {
      D: { from: "A", ...at("D") },
      E: { from: "B", ...at("E") },
      F: { from: "C", ...at("F") },
    },
    anglesDegrees,
    sines,
    factors: {
      atA: factorFor("A", "BAD", "DAC"),
      atC: factorFor("C", "ACF", "FCB"),
      atB: factorFor("B", "CBE", "EBA"),
    },
    cevaProduct: precise(product),
    productMinusOne: precise(product - 1),
    distanceFromOne: precise(Math.abs(product - 1)),
    tolerance: C.TOL,
    productFinite: Number.isFinite(product),
    concurrent,
    eyesOpen: concurrent,
    result: C.result(state),
    zeroDenominatorAnglesReplacedByOneRadian: zeroDenominatorAngles,
    coincidentMarks,
    intersections: {
      ADwithBE: pt(adWithBe),
      BEwithCF: pt(beWithCf),
      CFwithAD: pt(cfWithAd),
      maxGapBetweenPairwiseIntersections: gaps.length ? round(Math.max(...gaps), 9) : null,
      distanceFromADwithBEToThirdCevianCF: adWithBe
        ? finiteOrNull(distanceToLine(adWithBe, points[4], points[5]) ?? NaN, 9)
        : null,
    },
  };
}

function noteFor(r: Reading): string {
  const where = r.letters.map((l) => `${l.letter} at ${l.degrees}° (mark ${l.mark})`).join(", ");
  const angleText = ANGLE_DEFS.map((d) => `${d.name} = ${r.anglesDegrees[d.name]}°`).join(", ");
  const prod = r.cevaProduct === null ? "undefined (NaN in the core)" : String(r.cevaProduct);
  const dist =
    r.distanceFromOne === null ? "undefined" : `${r.distanceFromOne} from 1`;
  const verdict = !r.productFinite
    ? "an angle is undefined, so the page says to move the coincident points apart"
    : r.concurrent
      ? `within the ${r.tolerance} tolerance, so the lines are concurrent and the eyes open`
      : `outside the ${r.tolerance} tolerance, so the lines do not all meet yet`;
  const coincident =
    r.coincidentMarks.length > 0
      ? ` Points sharing a mark: ${r.coincidentMarks
          .map((g) => `${g.letters.join("/") || "?"} on mark ${g.mark}`)
          .join("; ")}.`
      : "";
  const replaced =
    r.zeroDenominatorAnglesReplacedByOneRadian.length > 0
      ? ` Denominator angle(s) ${r.zeroDenominatorAnglesReplacedByOneRadian.join(", ")} came out exactly zero and the core replaced them by 1 radian, as the applet does.`
      : "";
  const spread =
    r.intersections.maxGapBetweenPairwiseIntersections === null
      ? "At least two cevian lines are parallel or coincident, so a pairwise intersection is missing."
      : `The three pairwise cevian intersections spread over at most ${r.intersections.maxGapBetweenPairwiseIntersections} unit-circle units, and the third cevian passes ${r.intersections.distanceFromADwithBEToThirdCevianCF} units from where AD meets BE.`;
  return (
    `${where} on a regular ${r.n}-gon; triangle ABC with cevians AD, BE, CF. ` +
    `Signed angles: ${angleText}. Ceva's product sin(BAD)/sin(DAC) · sin(ACF)/sin(FCB) · sin(CBE)/sin(EBA) = ${prod} (${dist}), ${verdict}. ` +
    spread +
    coincident +
    replaced +
    " " +
    NO_GAME
  );
}

function readPointRef(raw: unknown): { index: number; letter: Letter } {
  if (typeof raw === "number" || (typeof raw === "string" && /^[0-5]$/.test(raw.trim()))) {
    const i = integerNumber(raw, 'argument "point"');
    if (i >= 0 && i < LETTERS.length) return { index: i, letter: LETTERS[i] };
  }
  if (typeof raw === "string") {
    const letter = raw.trim().toUpperCase();
    const i = (LETTERS as readonly string[]).indexOf(letter);
    if (i >= 0) return { index: i, letter: LETTERS[i] as Letter };
  }
  throw new Error(
    `argument "point" must be a letter A, D, B, E, C or F, or an index 0..5 in that order, got ${JSON.stringify(raw)}`,
  );
}

export function actions(): GameActions {
  return {
    ceva_product: {
      describe:
        "Evaluate trigonometric Ceva for six points A, D, B, E, C, F on a regular n-gon circle (n defaults to 18 and is clamped by the core to 10..36; idx holds the six marks in that order, wrapping modulo n, and omitting idx snaps the applet's classic degrees 280, 180, 120, 240, 40, 220 onto the n-gon). Returns each point's mark, degrees and unit-circle coordinates, the signed angles BAD, DAC, ACF, FCB, CBE, EBA in degrees with their sines and per-corner ratios, the core product sin(BAD)/sin(DAC)·sin(ACF)/sin(FCB)·sin(CBE)/sin(EBA), its distance from 1 against the 0.01 tolerance, the concurrent/eyes-open verdict and result, coincident marks, and the three pairwise cevian intersections.",
      args: '{"n": 18, "idx": [14, 9, 6, 12, 2, 11]}',
      run: (args) => {
        const C = core();
        const { state, nRequested, idxRequested, usedClassicDegrees } = buildState(C, args);
        const r = reading(C, state);
        return {
          ...r,
          options: { nRequested, idxRequested, usedClassicDegrees },
          note: noteFor(r),
        };
      },
    },

    move_point: {
      describe:
        "Move one point of a Trig Ceva position (state read as in ceva_product: n and idx for A, D, B, E, C, F, defaulting to the classic 18-gon) and re-measure it with the core. Give \"point\" as a letter A, D, B, E, C or F (or its index 0..5) and exactly one target: \"mark\" (integer mark, wrapping modulo n), \"degrees\" (a direction, snapped to the nearest mark as dragging does), or \"delta\" (whole marks to step from the current mark). Returns the point moved, the target used and its effective mark, the product and verdict before and after, and the full after reading.",
      args: '{"n": 18, "idx": [15, 9, 6, 12, 2, 11], "point": "A", "mark": 14}',
      run: (args) => {
        const C = core();
        const a = argsObject(args, "Trig Ceva move_point");
        const { state, n } = buildState(C, a);
        const { index, letter } = readPointRef(a.point);
        const targets = [
          ["mark", a.mark],
          ["degrees", a.degrees],
          ["delta", a.delta],
        ].filter(([, v]) => v !== undefined);
        if (targets.length !== 1) {
          throw new Error(
            'give exactly one target for "point": "mark", "degrees" or "delta"',
          );
        }
        const kind = targets[0][0] as string;
        let requested: number;
        let resolvedMark: number;
        if (kind === "mark") {
          requested = integerNumber(a.mark, 'argument "mark"');
          resolvedMark = requested;
        } else if (kind === "degrees") {
          requested = finiteNumber(a.degrees, 'argument "degrees"');
          resolvedMark = C.alignIndex(requested, n);
        } else {
          requested = integerNumber(a.delta, 'argument "delta"');
          resolvedMark = state.idx[index] + requested;
        }
        const afterState = C.withIndex(state, index, resolvedMark);
        const before = reading(C, state);
        const after = reading(C, afterState);
        return {
          point: { letter, index, role: ROLES[index] },
          target: { kind, requested, effectiveMark: afterState.idx[index] },
          n,
          before: {
            idx: before.idx,
            cevaProduct: before.cevaProduct,
            concurrent: before.concurrent,
            result: before.result,
          },
          after,
          note:
            `${letter} moved from mark ${state.idx[index]} to mark ${afterState.idx[index]} ` +
            `(${kind} = ${requested}); Ceva's product went from ${before.cevaProduct} ` +
            `(${before.concurrent ? "concurrent" : "not concurrent"}) to ${after.cevaProduct} ` +
            `(${after.concurrent ? "concurrent" : "not concurrent"}). ` +
            noteFor(after),
        };
      },
    },

    snap_angle: {
      describe:
        "Snap one direction in degrees onto a regular n-gon (n defaults to 18, clamped by the core to 10..36) exactly as the page's dragging does: the nearest mark, with a direction halfway between marks rounding up and 360 degrees wrapping back to mark 0. Returns the mark, that mark's degrees, and the signed offset from the requested direction.",
      args: '{"degrees": 280, "n": 18}',
      run: (args) => {
        const C = core();
        const a = argsObject(args, "Trig Ceva snap_angle");
        const degrees = finiteNumber(a.degrees, 'argument "degrees"');
        const { n, nRequested } = readN(C, a);
        const mark = C.alignIndex(degrees, n);
        const grade = 360 / n;
        const markDegrees = mark * grade;
        const requestedMod = ((degrees % 360) + 360) % 360;
        const offset = ((markDegrees - requestedMod + 540) % 360) - 180;
        return {
          degreesRequested: degrees,
          degreesNormalized: round(requestedMod),
          n,
          nRequested,
          gradeDegrees: round(grade),
          mark,
          markDegrees: round(markDegrees),
          offsetFromRequestedDegrees: round(offset),
          note:
            `On the ${n}-gon each mark is ${round(grade)} degrees apart; ${degrees} degrees snaps to mark ${mark} ` +
            `at ${round(markDegrees)} degrees, an offset of ${round(offset)} degrees. Halfway rounds up and ` +
            "360 degrees lands back on mark 0, as the applet's Align does.",
        };
      },
    },

    classic_degrees: {
      describe:
        "Snap the applet's classic starting degrees 280, 180, 120, 240, 40, 220 (points A, D, B, E, C, F) onto a regular n-gon (n defaults to 18, clamped by the core to 10..36) and evaluate trigonometric Ceva with the core. Also scans every n from 10 to 36 with the same snapped degrees and lists which sizes are concurrent — the page's claim is that only 18 and 36 are.",
      args: '{"n": 36}',
      run: (args) => {
        const C = core();
        const a = argsObject(args, "Trig Ceva classic_degrees");
        const { n, nRequested } = readN(C, a);
        const idx = C.CLASSIC_DEGREES.map((d) => C.alignIndex(d, n));
        const state = C.start({ n, indices: idx });
        const r = reading(C, state);
        const concurrentForN: number[] = [];
        for (let nn = C.MIN_N; nn <= C.MAX_N; nn++) {
          const s = C.start({ n: nn, indices: C.CLASSIC_DEGREES.map((d) => C.alignIndex(d, nn)) });
          if (C.concurrent(s)) concurrentForN.push(nn);
        }
        return {
          ...r,
          classicDegrees: [...C.CLASSIC_DEGREES],
          options: { nRequested },
          classicDegreesConcurrentForN: concurrentForN,
          note:
            noteFor(r) +
            ` Scanning all sizes 10..36 with the classic degrees snapped on, the core finds concurrency only for n = ${concurrentForN.join(", ") || "none"}.`,
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page (Track.state saved
 * the core's own { n, idx }): the six points, the signed angles and sine
 * ratios, Ceva's product against the 0.01 tolerance, the concurrent verdict,
 * and where the cevian lines actually cross. A wrong stateVersion or a
 * malformed saved state is an Error.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Trig Ceva state version ${stateVersion}; expected 1`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `malformed Trig Ceva saved state: expected { n, idx } with six marks, got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const n = integerNumber(state.n, "saved n");
  if (n < C.MIN_N || n > C.MAX_N) {
    throw new Error(
      `malformed Trig Ceva saved state: n must be an integer between ${C.MIN_N} and ${C.MAX_N}, got ${JSON.stringify(state.n)}`,
    );
  }
  const rawIdx = state.idx;
  if (!Array.isArray(rawIdx) || rawIdx.length !== 6) {
    throw new Error(
      `malformed Trig Ceva saved state: idx must be an array of six integer marks for A, D, B, E, C, F, got ${JSON.stringify(rawIdx)}`,
    );
  }
  const idx = rawIdx.map((v, i) => {
    const k = integerNumber(v, `saved idx[${i}]`);
    if (k < 0 || k >= n) {
      throw new Error(
        `malformed Trig Ceva saved state: saved idx[${i}] must be a mark between 0 and ${n - 1} on a ${n}-gon, got ${JSON.stringify(v)}`,
      );
    }
    return k;
  });
  const rebuilt = C.start({ n, indices: idx });
  const r = reading(C, rebuilt);
  return {
    n: rebuilt.n,
    idx: [...rebuilt.idx],
    stateVersion,
    gradeDegrees: r.gradeDegrees,
    letters: r.letters,
    triangle: r.triangle,
    cevianEnds: r.cevianEnds,
    anglesDegrees: r.anglesDegrees,
    sines: r.sines,
    factors: r.factors,
    cevaProduct: r.cevaProduct,
    productMinusOne: r.productMinusOne,
    distanceFromOne: r.distanceFromOne,
    tolerance: r.tolerance,
    productFinite: r.productFinite,
    concurrent: r.concurrent,
    eyesOpen: r.eyesOpen,
    result: r.result,
    zeroDenominatorAnglesReplacedByOneRadian: r.zeroDenominatorAnglesReplacedByOneRadian,
    coincidentMarks: r.coincidentMarks,
    intersections: r.intersections,
    note:
      "Track.state saved the core's own { n, idx }: six marks on a regular n-gon for A, D, B, E, C, F. " +
      noteFor(r),
  };
}
