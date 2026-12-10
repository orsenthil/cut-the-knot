/*
 * run_game_logic actions and saved-position reader for Viviani PWW
 * (Viviani's theorem as a proof without words).
 *
 * The real core is viviani-pww/viviani-pww-core.js (global VivianiPwwCore),
 * copied into src/generated/cores/ at build time. Every number below is
 * measured by it: geometry() drops the perpendiculars from P to the sides
 * of the equilateral triangle ABC (A at the top on the 400 by 250 board),
 * builds the lines through P parallel to the sides and the hint through
 * L on AB, and describe() is the page's own status line. See _shared.ts
 * for the module shape.
 *
 * Inside ABC (or on a side) the three perpendicular distances from P to
 * BC, CA and AB add up to the altitude h wherever P is:
 *
 *     PP_a + PP_b + PP_c = h.
 *
 * The hint stacks the same three lengths along one altitude: with S the
 * foot from L to BC, U its foot to CA, T where LS meets the parallel to
 * BC through P and V where it meets the parallel to BC through A,
 * TS = PP_a, LU = PP_b, LT = PP_c and VL = LU, so
 * PP_a + PP_b + PP_c = TS + LU + LT = TS + VL + LT = VS = h.
 * (The chain VL + LU + TS would repeat LU where LT belongs.) Outside the
 * triangle the plain distances no longer add to h, but the signed
 * distances, counted negative beyond their side line, still do. This is
 * a demonstration: no win or loss.
 *
 * The page saves Core.position(state) with Track.state: P, the derived
 * vertices V, feet H, cut points L and R, hint points, distances and
 * signed distances, both sums, the altitude, the side, whether P is
 * inside, and the showNames / showHint / showStatement toggles. Only P
 * (and the toggles, when present) are needed to rebuild the picture;
 * the saved derived fields are checked against the recomputation.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CoreState = {
  P: Pt;
  showNames: boolean;
  showHint: boolean;
  showStatement: boolean;
  moves: number;
  explored: boolean;
};
type HintGeometry = {
  L: Pt | null; S: Pt | null; T: Pt | null; U: Pt | null; V: Pt | null;
  TS: number; LU: number; LT: number; VL: number; VS: number; LS: number;
};
type Geometry = {
  V: Pt[]; A: Pt; B: Pt; C: Pt; P: Pt;
  H: Pt[]; L: (Pt | null)[]; R: (Pt | null)[];
  feet: Pt[]; Pa: Pt; Pb: Pt; Pc: Pt;
  distances: number[]; signed: number[]; inside: boolean;
  side: number; altitude: number;
  sumDistances: number; sumSigned: number;
  hint: HintGeometry;
  statement: { name: string; a: Pt | null; b: Pt | null; group: number }[];
};
interface Core {
  WIDTH: number;
  HEIGHT: number;
  start(options?: {
    P?: Pt; x?: number; y?: number;
    showNames?: boolean; showHint?: boolean; showStatement?: boolean;
  }): CoreState;
  geometry(state: CoreState): Geometry;
  describe(state: CoreState): string;
}

const core = (): Core => {
  const entry = (cores as unknown as Record<string, { VivianiPwwCore: Core } | undefined>)["viviani-pww"];
  if (!entry?.VivianiPwwCore) {
    throw new Error('the VivianiPwwCore core is not available yet (add "viviani-pww/viviani-pww-core.js" to CORE_GLOBALS and rebuild the index)');
  }
  return entry.VivianiPwwCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const maybe = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : r6(v);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;

function finiteNumber(value: unknown, label: string): number {
  if (value === null || value === undefined || typeof value === "boolean" || typeof value === "object" ||
      (typeof value === "string" && value.trim() === "")) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(value)}`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number, got ${JSON.stringify(value)}`);
  return n;
}

function boolValue(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be true or false, got ${JSON.stringify(value)}`);
  return value;
}

/** An action point: [x, y] or {x, y}, with finite coordinates and no extra fields. */
function pointValue(value: unknown, label: string): Pt {
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: finiteNumber(value[0], `${label}[0]`), y: finiteNumber(value[1], `${label}[1]`) };
  }
  if (isPlain(value)) {
    for (const k of Object.keys(value)) {
      if (k !== "x" && k !== "y") throw new Error(`${label} has an unknown field "${k}"`);
    }
    if (!("x" in value)) throw new Error(`${label} is missing "x"`);
    if (!("y" in value)) throw new Error(`${label} is missing "y"`);
    return { x: finiteNumber(value.x, `${label} x`), y: finiteNumber(value.y, `${label} y`) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(value)}`);
}

/** A saved point: exactly the {x, y} object the page saves with Track.state. */
function savedPoint(value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be the { x, y } point the page saved, got ${JSON.stringify(value)}`);
  for (const k of Object.keys(value)) {
    if (k !== "x" && k !== "y") throw new Error(`${label} has an unknown field "${k}"`);
  }
  if (!("x" in value)) throw new Error(`${label} is missing "x"`);
  if (!("y" in value)) throw new Error(`${label} is missing "y"`);
  return { x: finiteNumber(value.x, `${label} x`), y: finiteNumber(value.y, `${label} y`) };
}

function checkOnBoard(C: Core, p: Pt, label: string): void {
  if (p.x < 0 || p.x > C.WIDTH || p.y < 0 || p.y > C.HEIGHT) {
    throw new Error(`${label} must lie on the ${C.WIDTH} by ${C.HEIGHT} board, got {"x": ${p.x}, "y": ${p.y}}`);
  }
}

const ARG_KEYS = ["P", "x", "y", "showNames", "showHint", "showStatement"] as const;

/** A core state from action arguments: P (or x and y) is required, the toggles optional. */
function stateFromArgs(C: Core, args: Json): CoreState {
  if (!isPlain(args)) {
    throw new Error('arguments must be an object with "P" as [x, y] or { x, y } (or "x" and "y"), and optionally showNames, showHint and showStatement');
  }
  for (const k of Object.keys(args)) {
    if (!(ARG_KEYS as readonly string[]).includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const hasP = args.P !== undefined && args.P !== null;
  const hasX = args.x !== undefined && args.x !== null;
  const hasY = args.y !== undefined && args.y !== null;
  let P: Pt;
  if (hasP && (hasX || hasY)) {
    throw new Error('give either "P" or "x" and "y", not both');
  } else if (hasP) {
    P = pointValue(args.P, 'argument "P"');
  } else if (hasX && hasY) {
    P = { x: finiteNumber(args.x, 'argument "x"'), y: finiteNumber(args.y, 'argument "y"') };
  } else if (hasX || hasY) {
    throw new Error('arguments "x" and "y" must be given together');
  } else {
    throw new Error('missing required argument "P": give P as [x, y] or { x, y }, or give "x" and "y"');
  }
  checkOnBoard(C, P, 'argument "P"');
  const options: { P: Pt; showNames?: boolean; showHint?: boolean; showStatement?: boolean } = { P };
  if (args.showNames !== undefined && args.showNames !== null) options.showNames = boolValue(args.showNames, 'argument "showNames"');
  if (args.showHint !== undefined && args.showHint !== null) options.showHint = boolValue(args.showHint, 'argument "showHint"');
  if (args.showStatement !== undefined && args.showStatement !== null) options.showStatement = boolValue(args.showStatement, 'argument "showStatement"');
  return C.start(options);
}

/** Everything the core measures for one placement of P. */
function reading(C: Core, state: CoreState) {
  const g = C.geometry(state);
  const tol = 1e-6 * Math.max(1, g.altitude);
  const close = (a: number, b: number): boolean =>
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
  const eq = (a: number, b: number): boolean | null =>
    Number.isFinite(a) && Number.isFinite(b) ? close(a, b) : null;
  const match = (hintLength: number, distance: number) => ({
    hintLength: maybe(hintLength),
    distance: maybe(distance),
    difference: maybe(Math.abs(hintLength - distance)),
    holds: eq(hintLength, distance),
  });
  const stacked = g.hint.VL + g.hint.LT + g.hint.TS;
  const repeatedLU = g.hint.VL + g.hint.LU + g.hint.TS;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    P: pt(g.P),
    showNames: state.showNames,
    showHint: state.showHint,
    showStatement: state.showStatement,
    vertices: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    feet: { Pa: pt(g.Pa), Pb: pt(g.Pb), Pc: pt(g.Pc) },
    distances: { toBC: r6(g.distances[0]), toCA: r6(g.distances[1]), toAB: r6(g.distances[2]) },
    signedDistances: { toBC: r6(g.signed[0]), toCA: r6(g.signed[1]), toAB: r6(g.signed[2]) },
    side: r6(g.side),
    altitude: r6(g.altitude),
    sumDistances: r6(g.sumDistances),
    sumSigned: r6(g.sumSigned),
    inside: g.inside,
    holds: {
      plainSumEqualsAltitude: close(g.sumDistances, g.altitude),
      signedSumEqualsAltitude: close(g.sumSigned, g.altitude),
    },
    hint: {
      points: { L: pt(g.hint.L), S: pt(g.hint.S), T: pt(g.hint.T), U: pt(g.hint.U), V: pt(g.hint.V) },
      lengths: {
        TS: maybe(g.hint.TS), LU: maybe(g.hint.LU), LT: maybe(g.hint.LT),
        VL: maybe(g.hint.VL), VS: maybe(g.hint.VS), LS: maybe(g.hint.LS),
      },
      matchesDistances: {
        TS_toPPa: match(g.hint.TS, g.distances[0]),
        LU_toPPb: match(g.hint.LU, g.distances[1]),
        LT_toPPc: match(g.hint.LT, g.distances[2]),
        VL_toLU: match(g.hint.VL, g.hint.LU),
      },
      stackedLength_VL_LT_TS: maybe(stacked),
      stackedEqualsVS: eq(stacked, g.hint.VS),
      stackedEqualsAltitude: eq(stacked, g.altitude),
      vlPlusLuPlusTsLength: maybe(repeatedLU),
      vlPlusLuPlusTsEqualsAltitude: eq(repeatedLU, g.altitude),
    },
    description: C.describe(state),
  };
}

type Reading = ReturnType<typeof reading>;

const insideNote = (r: Reading): string =>
  "Joining P to the corners splits ABC into three triangles with base s and heights PPa, PPb and PPc, " +
  `so (s/2)(${r.distances.toBC} + ${r.distances.toCA} + ${r.distances.toAB}) = (s/2) h and cancelling s/2 gives ` +
  "PPa + PPb + PPc = h. The hint stacks the same lengths as VL + LT + TS along VS, which is as long as the altitude.";
const outsideNote = (r: Reading): string =>
  "Outside the triangle the three small triangles no longer fill ABC, so the plain distances add to " +
  `${r.sumDistances}, not the altitude ${r.altitude}; counting a distance beyond its side line as negative, ` +
  `the signed distances add to ${r.sumSigned}, the altitude again. The hint lengths are reported as measured.`;

const MEASURE_ARGS = '{ "P": {"x": 150, "y": 180} }';
const HINT_ARGS = '{ "P": [150, 180] }';

export function actions(): GameActions {
  return {
    measure_point: {
      describe:
        "Place P at P ([x, y] or {x, y} on the 400 by 250 board, or give x and y; showNames, showHint and showStatement are optional booleans) in the equilateral triangle ABC and measure its perpendicular distances to BC, CA and AB, its signed distances, feet, side, altitude and whether it is inside. Inside the triangle the three plain distances always add to the altitude; outside, the signed sum still equals the altitude while the plain sum does not.",
      args: MEASURE_ARGS,
      run: (args) => {
        const C = core();
        const r = reading(C, stateFromArgs(C, args));
        return { ...r, note: r.inside ? insideNote(r) : outsideNote(r) };
      },
    },
    hint_stack: {
      describe:
        "For the same P argument as in measure_point, build the page's hint through L on AB (feet S on BC and U on CA, T on the parallel to BC through P, V on the parallel to BC through A) and measure TS, LU, LT, VL, VS and LS against the three distances from P. TS, LU and LT match the distances to BC, CA and AB and VL equals LU, so VL + LT + TS stacks along VS and equals the altitude, whereas VL + LU + TS repeats LU in place of LT and equals the altitude only when LU = LT.",
      args: HINT_ARGS,
      run: (args) => {
        const C = core();
        const r = reading(C, stateFromArgs(C, args));
        const m = r.hint.matchesDistances;
        const checks = [
          {
            claim: "TS = PPa, the distance to BC",
            holds: m.TS_toPPa.holds, hintLength: m.TS_toPPa.hintLength, distance: m.TS_toPPa.distance,
          },
          {
            claim: "LU = PPb, the distance to CA",
            holds: m.LU_toPPb.holds, hintLength: m.LU_toPPb.hintLength, distance: m.LU_toPPb.distance,
          },
          {
            claim: "LT = PPc, the distance to AB",
            holds: m.LT_toPPc.holds, hintLength: m.LT_toPPc.hintLength, distance: m.LT_toPPc.distance,
          },
          {
            claim: "VL = LU",
            holds: m.VL_toLU.holds, hintLength: m.VL_toLU.hintLength, distance: m.VL_toLU.distance,
          },
          {
            claim: "VL + LT + TS = VS = altitude",
            holds: r.hint.stackedEqualsAltitude,
            stackedLength: r.hint.stackedLength_VL_LT_TS,
            VS: r.hint.lengths.VS,
            altitude: r.altitude,
          },
        ];
        return {
          ...r,
          checks,
          // A null check (a hint length that is not finite at a vertex)
          // does not count as a failure.
          allApplicableChecksHold: checks.every((c) => c.holds !== false),
          repeatedLU: {
            VL_plus_LU_plus_TS: r.hint.vlPlusLuPlusTsLength,
            equalsAltitude: r.hint.vlPlusLuPlusTsEqualsAltitude,
            note: "This chain repeats LU where LT belongs, so it equals the altitude only when LU = LT (for example at the centre, where all the pieces are equal).",
          },
          note:
            "The vertical pieces VL, LT and TS stack along the altitude VS: VL + LT + TS = VS = h, and " +
            "TS, LU and LT are the three distances from P in disguise, with VL = LU, so the picture proves " +
            "PPa + PPb + PPc = h. " + (r.inside ? insideNote(r) : outsideNote(r)),
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Viviani PWW state version ${stateVersion} (expected 1)`);
  }
  if (!isPlain(state)) {
    throw new Error('saved Viviani PWW position must be an object with "P" as { x, y }');
  }
  const C = core();
  if (state.P === undefined || state.P === null) {
    throw new Error('saved Viviani PWW position is missing "P"');
  }
  const P = savedPoint(state.P, 'saved position "P"');
  checkOnBoard(C, P, 'saved position "P"');
  const options: { P: Pt; showNames?: boolean; showHint?: boolean; showStatement?: boolean } = { P };
  if (state.showNames !== undefined && state.showNames !== null) options.showNames = boolValue(state.showNames, 'saved position "showNames"');
  if (state.showHint !== undefined && state.showHint !== null) options.showHint = boolValue(state.showHint, 'saved position "showHint"');
  if (state.showStatement !== undefined && state.showStatement !== null) options.showStatement = boolValue(state.showStatement, 'saved position "showStatement"');
  const r = reading(C, C.start(options));

  const savedNumber = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const savedTriple = (v: unknown): [number, number, number] | null =>
    Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === "number" && Number.isFinite(x))
      ? [v[0], v[1], v[2]]
      : null;
  const closeTo = (saved: number | null, actual: number): boolean | null =>
    saved === null ? null : Math.abs(saved - actual) <= 1e-6 * Math.max(1, Math.abs(actual));
  const tripleCloseTo = (saved: [number, number, number] | null, actual: [number, number, number]): boolean | null =>
    saved === null ? null : actual.every((a, i) => closeTo(saved[i], a) === true);
  const savedDistances = savedTriple(state.distances);
  const savedSigned = savedTriple(state.signed);

  return {
    stateVersion,
    // The fields the page saved with Track.state, rebuilt from P and the toggles.
    ...r,
    matchesSaved: {
      distances: tripleCloseTo(savedDistances, [r.distances.toBC, r.distances.toCA, r.distances.toAB]),
      signed: tripleCloseTo(savedSigned, [r.signedDistances.toBC, r.signedDistances.toCA, r.signedDistances.toAB]),
      sumDistances: closeTo(savedNumber(state.sumDistances), r.sumDistances),
      sumSigned: closeTo(savedNumber(state.sumSigned), r.sumSigned),
      altitude: closeTo(savedNumber(state.altitude), r.altitude),
      side: closeTo(savedNumber(state.side), r.side),
      inside: typeof state.inside === "boolean" ? state.inside === r.inside : null,
      showNames: typeof state.showNames === "boolean" ? state.showNames === r.showNames : null,
      showHint: typeof state.showHint === "boolean" ? state.showHint === r.showHint : null,
      showStatement: typeof state.showStatement === "boolean" ? state.showStatement === r.showStatement : null,
    },
    note:
      "Track.state saved Core.position(state): P, the vertices, feet and hint points, the three distances " +
      "and signed distances, both sums, the altitude, whether P is inside, and the three toggles. The reading " +
      `recomputes all of them from P alone with the same core: ${r.description}`,
  };
}
