/*
 * run_game_logic actions and saved-position reader for Napoleon's Relatives —
 * the original "NapoleonRelative" applet, whose page still embeds the Java
 * applet. It is NOT the classical Napoleon theorem and not any of the sibling
 * Napoleon applets (napoleon, napoleon-properties, napoleon-bollobas,
 * napoleon-by-transformation, napoleon-smyth or napoleon-polygons).
 *
 * Erect outward equilateral triangles on the sides of ABC with tips Ap, Bp,
 * Cp, join the tips and bisect those joins at Am, Bm, Cm. The three triangles
 * ABmCm, AmBCm and AmBmC are equilateral, and the centres Aq, Bq, Cq of *those*
 * triangles form the small red equilateral triangle A*B*C*. The applet also
 * computes the classical Napoleon centres Ac, Bc, Cc but never draws them — a
 * leftover from its siblings — so the reader reports them explicitly as unused.
 * The page's closing area sentence is corrected: the two A*B*C* triangles from
 * opposite rotations have signed areas summing to exactly 1/4 of ABC's signed
 * area, but their ordinary positive areas do not.
 *
 * Every number below comes from the real core
 * (napoleon-relative-core.js, copied into src/generated/cores/ at build time).
 * Coordinates are the page's 640 x 460 SVG board units, y downward. Example
 * arguments are the three draggable corners saved in
 * porting/live-fixtures/napoleon-relative.json. See _shared.ts for module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = Pt;
type Corners = { A: Corner; B: Corner; C: Corner };
type Options = { which: number; names: boolean };
type State = Corners & { options: Options; explored: boolean };
type Claims = {
  relativesEquilateral: boolean;
  starEquilateral: boolean;
  napoleonEquilateral: boolean;
  sameOrientationAsABC: boolean;
};
type Geometry = Corners & {
  Ap: Pt; Bp: Pt; Cp: Pt;
  Ac: Pt; Bc: Pt; Cc: Pt;
  Am: Pt; Bm: Pt; Cm: Pt;
  Aq: Pt; Bq: Pt; Cq: Pt;
  apexes: Pt[]; middles: Pt[]; relatives: Pt[][]; star: Pt[]; napoleon: Pt[];
  relativeSides: number[][]; starSides: number[]; napoleonSides: number[];
  baseArea: number; starArea: number;
  starSignedDoubleArea: number; baseSignedDoubleArea: number;
  measures: { tol: number; scale: number; areaTol: number };
  claims: Claims;
};
type AreaPair = {
  signedSum: number; baseSigned: number;
  ordinarySum: number; ordinaryBase: number;
  differentStars: boolean;
};
type Core = {
  VIEW: { width: number; height: number };
  WHICH_NAMES: string[];
  RELATIVE_KEYS: string[];
  start: (o?: Json) => State;
  compute: (a: Pt, b: Pt, c: Pt, orientation?: number) => Geometry | null;
  geometry: (s: State) => Geometry | null;
  areaPair: (a: Pt, b: Pt, c: Pt) => AreaPair | null;
  describe: (s: State) => string;
};

const core = (): Core =>
  cores["napoleon-relative"].NapoleonRelativeCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The three corners the live page saved (the fixture), in board units. */
const FIXTURE: Corners = {
  A: { x: 462, y: 107 },
  B: { x: 426, y: 245 },
  C: { x: 266, y: 291 },
};

const IDENTITY =
  "This is the NapoleonRelative applet — the midpoint-derived relative triangles and their red centre triangle — not the plain Napoleon theorem or the napoleon-properties, napoleon-bollobas, napoleon-by-transformation, napoleon-smyth or napoleon-polygons applets.";

/** A corner as the page saves it ({ x, y }) or as a short [x, y]. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** The three draggable corners; any omitted corner falls back to the live page. */
function readCorners(raw: Json): Corners {
  const out = {} as Corners;
  for (const key of ["A", "B", "C"] as (keyof Corners)[]) {
    const value = raw[key];
    out[key] = value === undefined || value === null
      ? { x: FIXTURE[key].x, y: FIXTURE[key].y }
      : readPoint(value, `"${key}"`);
  }
  return out;
}

/** The page's two options, normalized exactly as the core's normalize() does. */
function readOptions(raw: unknown): Options {
  const o = isPlain(raw) ? raw : {};
  const n = Number(o.which);
  return {
    which: Number.isFinite(n) ? Math.max(0, Math.min(2, Math.round(n))) : 0,
    names: o.names === true,
  };
}

/** A real core state built from the given corners and options. */
function buildState(C: Core, corners: Corners, options: Options, explored: boolean): State {
  return {
    A: corners.A, B: corners.B, C: corners.C,
    options: { ...options }, explored,
  };
}

/* The signed identity holds to floating precision, but not bit-for-bit. */
function identityHolds(a: number, b: number, scale: number): boolean {
  return Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b), Math.abs(scale));
}

/**
 * The facts the core measures about one triangle, in both rotation senses.
 * Shared by the two actions and the saved-position reader.
 */
function reading(C: Core, corners: Corners) {
  const { A, B, C: Cc } = corners;
  const g = C.compute(A, B, Cc, -1); // the sense the applet draws
  const reversed = C.compute(A, B, Cc, 1);
  const pair = C.areaPair(A, B, Cc);
  if (!g || !reversed || !pair) {
    throw new Error("A, B and C must be finite points for the core to construct the relatives");
  }
  const quarterSigned = pair.baseSigned / 4;
  return {
    corners: { A: pt(A), B: pt(B), C: pt(Cc) },
    outerTips: { Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
    tipMidpoints: { Am: pt(g.Am), Bm: pt(g.Bm), Cm: pt(g.Cm) },
    starCentres: { Astar: pt(g.Aq), Bstar: pt(g.Bq), Cstar: pt(g.Cq) },
    relativeTriangles: C.RELATIVE_KEYS.map((name, i) => ({
      name,
      vertices: g.relatives[i].map(pt),
      sides: g.relativeSides[i].map(r6),
      equilateral: g.claims.relativesEquilateral,
    })),
    star: {
      name: "A*B*C*",
      vertices: g.star.map(pt),
      sides: g.starSides.map(r6),
      equilateral: g.claims.starEquilateral,
    },
    /* The applet computes Ac, Bc, Cc but never draws them. */
    unusedNapoleonCentres: {
      vertices: g.napoleon.map(pt),
      centres: { Ac: pt(g.Ac), Bc: pt(g.Bc), Cc: pt(g.Cc) },
      sides: g.napoleonSides.map(r6),
      equilateral: g.claims.napoleonEquilateral,
      drawn: false,
    },
    claims: g.claims,
    baseArea: r6(g.baseArea),
    measures: g.measures,
    areaSentence: {
      starMinus: { vertices: g.star.map(pt), signedArea: r6(g.starSignedDoubleArea / 2), area: r6(g.starArea) },
      starPlus: { vertices: reversed.star.map(pt), signedArea: r6(reversed.starSignedDoubleArea / 2), area: r6(reversed.starArea) },
      distinctTriangles: pair.differentStars,
      signedSum: sig(pair.signedSum),
      quarterOfSignedABC: sig(quarterSigned),
      signedIdentityHolds: identityHolds(pair.signedSum, quarterSigned, g.measures.scale),
      ordinaryPositiveSum: r6(pair.ordinarySum),
      ordinaryBaseArea: r6(pair.ordinaryBase),
      ordinaryShare: sig(pair.ordinarySum / pair.ordinaryBase),
      ordinaryIsQuarter: identityHolds(pair.ordinarySum, pair.ordinaryBase / 4, g.measures.scale),
    },
  };
}

export function actions(): GameActions {
  return {
    midpoint_relatives: {
      describe:
        "For a triangle ABC, erect outward equilateral triangles on its sides, join their tips and bisect those joins at Am, Bm, Cm. The real core reports the three midpoint-derived triangles ABmCm, AmBCm and AmBmC (each equilateral) and the red centre triangle A*B*C*, plus the classical Napoleon centres Ac, Bc, Cc that the applet computes but never draws. Give A, B and C as { x, y } or [x, y] in the 640 x 460 board, omitting any to use the live page's saved corners. This is the NapoleonRelative applet, not the plain Napoleon theorem or its other siblings.",
      args: '{ "A": {"x":462,"y":107}, "B": {"x":426,"y":245}, "C": {"x":266,"y":291} }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with optional A, B and C points");
        const corners = readCorners(args);
        const s = buildState(C, corners, { which: 0, names: true }, true);
        const r = reading(C, corners);
        return {
          ...r,
          describe: C.describe(s),
          highlighted: "ABmCm",
          note: `${IDENTITY} ${r.claims.relativesEquilateral && r.claims.starEquilateral
            ? "All three midpoint triangles and A*B*C* are equilateral here."
            : "The equilateral verdicts are only approximate at this precision."} `
            + "Ac, Bc, Cc would be the classical Napoleon triangle; the page's theorem is about the red A*B*C*, and those three centres are a leftover the applet never draws.",
        };
      },
    },

    signed_area_quarter: {
      describe:
        "Draw the two red A*B*C* triangles from the two opposite 60-degree rotations and check the page's closing area sentence with the real core. Their signed areas add to exactly one quarter of ABC's signed area, while their ordinary positive areas do not (about 0.41 of ABC for the applet's start, and many times ABC's area when flattened) — the page left out the word 'signed'. Reports each triangle's signed and ordinary area, the signed identity residual and the ordinary-area share. Corners default to the live page's saved triangle.",
      args: '{ "A": {"x":462,"y":107}, "B": {"x":426,"y":245}, "C": {"x":266,"y":291} }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with optional A, B and C points");
        const corners = readCorners(args);
        const r = reading(C, corners);
        const a = r.areaSentence;
        return {
          corners: r.corners,
          areaSentence: a,
          signedCheck: {
            sum: a.signedSum,
            expected: a.quarterOfSignedABC,
            holds: a.signedIdentityHolds,
          },
          ordinaryCheck: {
            sum: a.ordinaryPositiveSum,
            quarterOfABC: r6(a.ordinaryBaseArea / 4),
            isQuarter: a.ordinaryIsQuarter,
            shareOfABC: a.ordinaryShare,
          },
          distinctTriangles: a.distinctTriangles,
          note: `${IDENTITY} The two stars wind in opposite directions, so their signed areas partly cancel: signed sum ${a.signedSum} = one quarter of the signed area of ABC (${a.quarterOfSignedABC}). `
            + `Taken as ordinary positive areas they sum to ${a.ordinaryPositiveSum}, a share of ${a.ordinaryShare} of ABC, not one quarter.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Napoleon Relative state version ${stateVersion}`);
  }
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let corners: Corners;
  let valid = true;
  try {
    corners = readCorners(src);
  } catch {
    corners = { A: { ...FIXTURE.A }, B: { ...FIXTURE.B }, C: { ...FIXTURE.C } };
    valid = false;
  }
  const options = readOptions(src.options);
  const s = buildState(C, corners, options, src.explored === true);
  return {
    ...src,
    stateVersion,
    // The saved fields, echoed as the page wrote them.
    A: pt(corners.A), B: pt(corners.B), C: pt(corners.C),
    options,
    explored: s.explored,
    valid,
    highlighted: C.WHICH_NAMES[options.which],
    // The real core's reading of that same position.
    reading: reading(C, corners),
    describe: C.describe(s),
    note: `${IDENTITY} Track.state saved the three draggable corners, the derived tips/midpoints/centres, the highlighted triangle and the two options; the core rebuilds the relatives and A*B*C* from ABC. `
      + "This is an illustration: the core's result() is null, so there is no win, loss or 'done' to report.",
  };
}
