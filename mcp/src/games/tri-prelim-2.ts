/*
 * run_game_logic actions and saved-position reader for Triangle Parallels.
 *
 * A point P glides on the side AC of a triangle at weight t of A
 * (P = t A + (1-t) C), and a cevian point M can be dragged anywhere. Every new
 * point is the crossing of a side with a line drawn parallel to a side or to a
 * line through M, and eight segments join them in a closed walk
 * q2 -> q1 -> P -> r1 -> r2 -> r3 -> s2 -> s1 -> q2. The one drawn last,
 * r3-s2, is parallel to AB wherever the points are; with M at the centroid its
 * ends also sit at the same height, (5 + t) / 8 of the way from AB to C.
 *
 * Everything is computed with the game's real core
 * (tri-prelim-2/tri-prelim-2-core.js, copied into src/generated/cores/ at
 * build time as cores["tri-prelim-2"]). Coordinates are the page's board
 * units: x to the right, y downwards. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface TriState { A: Pt; B: Pt; C: Pt; u: number; M: Pt; showCevians: boolean; }
type Segment = [Pt | null, Pt | null];

interface CevianDrawing {
  X2: Pt | null; X3: Pt | null; X4: Pt | null;
  sides: [Pt, Pt][]; cevians: [Pt, Pt][]; spokes: [Pt, Pt][];
}

interface Construction {
  P: Pt; M: Pt;
  q1: Pt | null; q2: Pt | null; r1: Pt | null; r2: Pt | null; r3: Pt | null; s1: Pt | null; s2: Pt | null;
  ring: (Pt | null)[];
  closing: [Pt, Pt] | null;
  segments: { accent: Segment[]; ink: Segment[]; muted: Segment[] };
  cevians: CevianDrawing | null;
}

interface Measurements extends Construction {
  centroid: Pt;
  atCentroid: boolean;
  weight: number;
  levelAC: number | null;
  levelBC: number | null;
  expectedLevel: number;
  angleToBase: number | null;
  medianRatioAM: number | null;
  medianRatioBM: number | null;
  medianRatioCM: number | null;
}

interface Claims {
  drawn: boolean;
  closingParallelToBase: boolean;
  closingEndsOnSides: boolean;
  closingEndsAtSameLevel: boolean;
  centroidLevel: boolean;
  centroidDividesMedians: boolean;
  ceviansConcurrent?: boolean;
  cevianFeetAreMidpoints?: boolean;
}

interface TriPrelim2CoreType {
  START_WEIGHT: number;
  start(options?: { width?: number; height?: number }): TriState;
  pointP(s: TriState): Pt;
  withVertex(s: TriState, name: string, p: Pt): TriState;
  withP(s: TriState, p: Pt): TriState;
  withM(s: TriState, p: Pt): TriState;
  toggleCevians(s: TriState): TriState;
  measurements(s: TriState): Measurements;
  claims(s: TriState): Claims;
  result(s: TriState): null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TriPrelim2CoreType => {
  const entry = (cores as unknown as Record<string, { TriPrelim2Core: TriPrelim2CoreType } | undefined>)["tri-prelim-2"];
  if (!entry?.TriPrelim2Core) {
    throw new Error(
      'the generated cores have no "tri-prelim-2" entry yet: add ' +
      '"tri-prelim-2/tri-prelim-2-core.js": ["TriPrelim2Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TriPrelim2Core;
};

const VERTICES = ["A", "B", "C"];
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt, f: (v: number) => number = r3): Pt | null =>
  finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;

const NOTE =
  "Board units: x to the right, y downwards. P glides on AC at weight t of A, so P = t A + (1-t) C (t = 0.7 at the start); " +
  "M is the cevian point, the centroid at the start. The eight segments q1-q2, P-q1, r1-P, r2-r1, r3-r2, s2-r3, s1-s2 and q2-s1 " +
  "close a ring, and the segment drawn last, r3-s2, is always parallel to AB. Its ends lie on CA and CB at the same height above AB, " +
  "and when M is the centroid that height is (5 + t) / 8 of C's height. With the cevians shown, X2, X3 and X4 are where AM, BM and CM " +
  "meet BC, CA and AB.";

const pairPoint = (v: unknown, what: string): Pt => {
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`${what} must be an [x, y] pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
};

const bool = (args: Json, key: string, fallback: boolean): boolean => {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
};

/** The picture and the numbers the core computes from a position, rounded for reading. */
function summary(C: TriPrelim2CoreType, s: TriState): Json {
  const m = C.measurements(s);
  const cl = C.claims(s);
  const seg = (pair: Segment): [Pt | null, Pt | null] | null =>
    pair[0] && pair[1] ? [pt(pair[0]), pt(pair[1])] : null;
  const ratio = (v: number | null): number | null => (v === null ? null : r6(v));
  const cev = m.cevians;
  return {
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(C.pointP(s)), M: pt(s.M) },
    weight: r6(s.u),
    centroid: pt(m.centroid),
    atCentroid: m.atCentroid,
    showCevians: s.showCevians,
    ring: m.ring.map((p) => (p ? pt(p) : null)),
    segments: {
      accent: m.segments.accent.map(seg),
      ink: m.segments.ink.map(seg),
      muted: m.segments.muted.map(seg),
    },
    closing: m.closing ? [pt(m.closing[0]), pt(m.closing[1])] : null,
    closingParallelToBase: cl.closingParallelToBase,
    angleToBase: m.angleToBase === null ? null : r3(m.angleToBase),
    levels: {
      onAC: m.levelAC === null ? null : r6(m.levelAC),
      onBC: m.levelBC === null ? null : r6(m.levelBC),
      expectedAtCentroid: r6(m.expectedLevel),
    },
    medianRatios: m.atCentroid
      ? { AM: ratio(m.medianRatioAM), BM: ratio(m.medianRatioBM), CM: ratio(m.medianRatioCM) }
      : null,
    cevians: cev ? { X2: cev.X2 ? pt(cev.X2) : null, X3: cev.X3 ? pt(cev.X3) : null, X4: cev.X4 ? pt(cev.X4) : null } : null,
    claims: cl,
  };
}

/** The state the page would hold for these arguments: triangle, P's weight, M. */
function stateFrom(C: TriPrelim2CoreType, args: Json): TriState {
  let s = C.start();
  for (const key of VERTICES) {
    const v = args[key];
    if (v === undefined || v === null) continue;
    s = C.withVertex(s, key, pairPoint(v, `argument "${key}"`));
  }
  const t = num(args, "t", C.START_WEIGHT);
  s = C.withP(s, { x: s.C.x + t * (s.A.x - s.C.x), y: s.C.y + t * (s.A.y - s.C.y) });
  const m = args["M"];
  if (m !== undefined && m !== null) s = C.withM(s, pairPoint(m, 'argument "M"'));
  return s;
}

export function actions(): GameActions {
  return {
    walk: {
      describe:
        "Draw the eight-segment parallel walk for a triangle: give the corners A, B and C as [x, y] board points, P's weight `t` of A on AC, and optionally the cevian point M. Returns the ring, the eight segments, the closing side r3-s2 with its angle to AB and the heights of its ends on CA and CB (both (5+t)/8 when M is the centroid).",
      args: '{ "A": [320, 250], "B": [140, 250], "C": [230, 100], "t": 0.4, "M": [250, 180] }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    cevians: {
      describe:
        "Toggle the cevian drawing for a triangle, P and M: show or hide the lines AM, BM, CM and the six side segments, with their feet X2 on BC, X3 on CA and X4 on AB. With M at the centroid the feet are the midpoints and M divides each median 2:1; wherever M is, the three cevians still meet at M (Ceva's theorem).",
      args: '{ "show": true }',
      run: (args) => {
        const C = core();
        let s = stateFrom(C, args);
        const show = bool(args, "show", true);
        if (show !== s.showCevians) s = C.toggleCevians(s);
        return { ...summary(C, s), note: NOTE };
      },
    },
  };
}

/** Echo the saved fields, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangle Parallels state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Triangle Parallels position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Triangle Parallels position: ${why}`);
  };
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const A = point("A"), B = point("B"), Cc = point("C"), P = point("P"), M = point("M");
  const u = state.u;
  if (!finite(u)) bad(`"u" must be a finite number, P's weight of A on AC, got ${JSON.stringify(u)}`);
  if (typeof state.showCevians !== "boolean") bad(`"showCevians" must be true or false, got ${JSON.stringify(state.showCevians)}`);
  let s: TriState = { A, B, C: Cc, u: u as number, M, showCevians: false };
  if (state.showCevians) s = C.toggleCevians(s);
  const p = C.pointP(s);
  return {
    valid: true,
    stateVersion,
    savedP: pt(P),
    savedPMatches: Math.hypot(P.x - p.x, P.y - p.y) <= 1e-9,
    ...summary(C, s),
    result: C.result(s),
    finished: null,
    note:
      "An illustration with no win or loss: result and finished are null. u is P's saved weight of A on AC and P is where it puts " +
      "the glider; savedP is the page's own saved point and savedPMatches says the two agree. " +
      NOTE,
  };
}
