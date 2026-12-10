/*
 * run_game_logic actions and saved-position reader for Two Pairs of Parallels
 * in a Quadrilateral (Bogomolny's TwoPairsOfParallelsInQuadrilateral).
 *
 * The real core is
 * two-pairs-of-parallels-in-quadrilateral/two-pairs-of-parallels-in-quadrilateral-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 400 x 250 board,
 * y down, and corners are kept between the board edges by the core's PAD.
 *
 * Drag the corners A, B, C, D of a quadrilateral. Through A draw the line
 * parallel to CD; where it meets BD call the point E. Through D draw the
 * line parallel to AB; where it meets AC call the point F. The claim of the
 * figure is that EF is parallel to BC. G is where EF meets AB, H where it
 * meets CD, M where AE meets DF, and I (used only in the proofs) is where
 * the diagonals AC and BD meet.
 *
 * The key idea tested here is the diagonal-ratio chain: with signed lengths
 * from I, AE || CD in triangle ICD gives IE/ID = IA/IC, DF || AB in triangle
 * IAB gives IF/IA = ID/IB, and multiplying gives IE/IB = IF/IC, which is
 * Thales' theorem read backwards in triangle IBC, so EF || BC. The core also
 * checks the lengths version (DH/FH = EM/EF, CH/AE = FH/EF and
 * DH/CH = EM/AE = DE/BE, from similar triangles DFH~MFE, AEF~CHF and
 * ABE~MDE) and the two homotheties centred at I whose composition sends
 * BC to EF. Two qualifications matter: if AB is already parallel to CD then
 * E coincides with B and F with C, so EF is the side BC itself; and if
 * either constructed line does not meet its diagonal in a single point, or
 * E and F coincide, there is no line EF at all. When AC is parallel to BD
 * there is no finite I, so the signed chain and homothety arguments are not
 * applicable (null), yet EF is still parallel to BC.
 *
 * This is an illustration, not a game: the core's result is always null and
 * there is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; hint: boolean };
type State = { A: Pt; B: Pt; C: Pt; D: Pt; options: Options; explored: boolean };
type Signed = {
  IB: number; ID: number; IE: number; IC: number; IA: number; IF: number;
  ie_ib: number | null; if_ic: number | null; chainHold: boolean | null;
};
type HomothetyMaps = {
  gBtoD: boolean; gAtoF: boolean; hDtoE: boolean;
  hCtoA: boolean; fBtoE: boolean; fCtoF: boolean;
};
type Homothety = {
  applicable: boolean;
  kg: number | null; kh: number | null; fscale: number | null;
  gA: Pt | null; hC: Pt | null; fB: Pt | null; fC: Pt | null;
  maps: HomothetyMaps | null; hold: boolean;
};
type PageRatios = {
  r1: boolean | null; r2: boolean | null; r3: boolean | null;
  r4: boolean | null; conclusion: boolean | null;
};
type Claims = {
  efDefined: boolean; efParallelBC: boolean; efParallelBCImplication: boolean;
  aeParallelCD: boolean; dfParallelAB: boolean;
  eOnBD: boolean; fOnAC: boolean; aOnAE: boolean; dOnDF: boolean;
  gOnEF: boolean; hOnEF: boolean; mOnAE: boolean; mOnDF: boolean;
  abParallelCD: boolean; trapezoidImpliesEB_FC: boolean;
  pageRatios: PageRatios; pageRatiosHold: boolean;
  signedChainHold: boolean | null; homothety: Homothety | null;
  homothetyHold: boolean | null; iExists: boolean; acParallelBD: boolean;
  pappusApplicable: boolean; pappusImplication: boolean;
};
type Measures = {
  efLen: number;
  parallelErrors: {
    aeCD: number; dfAB: number; abCD: number; efBC: number;
    cdBD: number; abAC: number; acBD: number;
  };
  ratios: {
    dh_fh: number | null; em_ef: number | null; ch_ae: number | null;
    fh_ef: number | null; dh_ch: number | null; em_ae: number | null;
    de_be: number | null;
  };
  signed: Signed | null;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt;
  G: Pt | null; H: Pt | null; M: Pt | null; I: Pt | null;
  center: Pt;
  diagAC: [Pt, Pt]; diagBD: [Pt, Pt];
  labelsVisible: Record<string, boolean>;
  measures: Measures; claims: Claims;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  PAD: number; NAME_DIST: number; PAR_TOL: number;
  start(options?: { names?: boolean; hint?: boolean }): State;
  move(state: State, name: string, p: Pt): State;
  compute(a: Pt, b: Pt, c: Pt, d: Pt): Geometry | null;
  geometry(state: State): Geometry | null;
  describe(state: State): string;
  result(state: State): null;
  dist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  parallelError(u: Pt, v: Pt): number;
};

const core = (): Core => {
  const entry = (
    cores as unknown as Record<
      string,
      { TwoPairsOfParallelsInQuadrilateralCore: Core } | undefined
    >
  )["two-pairs-of-parallels-in-quadrilateral"];
  if (!entry?.TwoPairsOfParallelsInQuadrilateralCore) {
    throw new Error(
      "TwoPairsOfParallelsInQuadrilateralCore is not in the generated cores; add it to CORE_GLOBALS in scripts/build-index.mjs and rebuild the index",
    );
  }
  return entry.TwoPairsOfParallelsInQuadrilateralCore;
};

const NAMES = ["A", "B", "C", "D"] as const;
type CornerName = (typeof NAMES)[number];
const NO_GAME =
  "This is an illustration, so there is no win or loss; the tracker records exploration once a corner is moved or a box is ticked.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const rNum = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : round(v);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
/** A quotient of two core numbers, or null when the denominator vanishes. */
const divOrNull = (a: number, b: number): number | null =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(b) > 1e-12 ? round(a / b) : null;

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function parsePoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (raw && typeof raw === "object") {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readOptions(raw: unknown, label: string, fallback: Options): Options {
  if (raw === undefined) return { ...fallback };
  if (!isPlain(raw)) throw new Error(`${label} options must be an object, got ${JSON.stringify(raw)}`);
  const out: Options = { ...fallback };
  for (const k of Object.keys(raw)) {
    if (k !== "names" && k !== "hint") {
      throw new Error(`${label} options has an unknown field "${k}"; only "names" and "hint" are accepted`);
    }
    if (typeof raw[k] !== "boolean") {
      throw new Error(`${label} options.${k} must be true or false, got ${JSON.stringify(raw[k])}`);
    }
    out[k as keyof Options] = raw[k] as boolean;
  }
  return out;
}

/**
 * Start at the applet's opening picture and move the corners that are given,
 * exactly as the page does (through the core's own move, which clamps to the
 * board). Action arguments must already lie inside the board the page can
 * show, so an out-of-board corner is refused rather than silently clamped.
 * Display options ("names"/"hint", nested under "options" or given directly)
 * do not change the geometry.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error('arguments must be an object with A, B, C and D points, e.g. {"A":[105,62],"B":[80,200],"C":[360,180],"D":[266,83]}');
  }
  for (const k of Object.keys(args)) {
    if (!["A", "B", "C", "D", "options", "names", "hint"].includes(k)) {
      throw new Error(`unknown argument "${k}"; only A, B, C and D points and the "names"/"hint" options are accepted`);
    }
  }
  let options = readOptions(args.options, "argument", C.start({}).options);
  for (const k of ["names", "hint"] as const) {
    if (args[k] !== undefined) {
      if (typeof args[k] !== "boolean") {
        throw new Error(`argument "${k}" must be true or false, got ${JSON.stringify(args[k])}`);
      }
      options = { ...options, [k]: args[k] as boolean };
    }
  }
  const seed = C.start(options);
  const minX = C.VIEW.x + C.PAD, maxX = C.VIEW.x + C.VIEW.width - C.PAD;
  const minY = C.VIEW.y + C.PAD, maxY = C.VIEW.y + C.VIEW.height - C.PAD;
  let s = seed;
  for (const name of NAMES) {
    if (args[name] === undefined || args[name] === null) continue;
    const p = parsePoint(args[name], `argument "${name}"`);
    if (p.x < minX - 1e-9 || p.x > maxX + 1e-9 || p.y < minY - 1e-9 || p.y > maxY + 1e-9) {
      throw new Error(
        `argument "${name}" is outside the ${C.VIEW.width} x ${C.VIEW.height} board; ` +
        `the page keeps corners between x=${minX}..${maxX} and y=${minY}..${maxY}`,
      );
    }
    s = C.move(s, name, p);
  }
  return s;
}

/**
 * Rebuild the page's state from the corners Track.state saved. The page saves
 * A, B, C and D plus (when the construction exists) E, F, G, H, M, I, the
 * diagonal segments, centre, options, claims and measures; only the corners
 * and options are rebuilt here, through the core's own move (which clamps, as
 * the page's handles do). A missing or non-numeric corner, or malformed
 * options, is a clear Error.
 */
function stateFromSaved(C: Core, state: Json): State {
  if (!isPlain(state)) {
    throw new Error(
      `malformed Two Pairs of Parallels position: state must be an object with saved A, B, C and D corners, got ${JSON.stringify(state)}`,
    );
  }
  const options = readOptions(state.options, "saved", C.start({}).options);
  let s = C.start(options);
  for (const name of NAMES) {
    if (!(name in state) || state[name] === undefined || state[name] === null) {
      throw new Error(`malformed Two Pairs of Parallels position: saved corner "${name}" is missing`);
    }
    s = C.move(s, name, parsePoint(state[name], `malformed saved "${name}"`));
  }
  return s;
}

type Reading = ReturnType<typeof reading>;

/** One geometry() call (plus the core's describe/result), shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const status = C.describe(s);
  const quadrilateral = { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) };
  const sideLengths = {
    AB: round(C.dist(s.A, s.B)), BC: round(C.dist(s.B, s.C)),
    CD: round(C.dist(s.C, s.D)), DA: round(C.dist(s.D, s.A)),
    AC: round(C.dist(s.A, s.C)), BD: round(C.dist(s.B, s.D)),
  };
  if (!g) {
    return {
      constructed: false,
      valid: false,
      quadrilateral,
      options: s.options,
      sideLengths,
      points: { E: null, F: null, G: null, H: null, M: null, I: null, center: null },
      segments: null,
      lengths: null,
      parallelErrors: null,
      signedDiagonal: null,
      pageLengthRatios: null,
      homothety: null,
      claims: null,
      labelsVisible: null,
      diagonalSegments: null,
      trapezoidCase: null,
      efDefined: false,
      efParallelBC: null as boolean | null,
      abParallelCD: C.parallelError(C.sub(s.B, s.A), C.sub(s.D, s.C)) <= C.PAR_TOL,
      iExists: null as boolean | null,
      pageRatiosHold: null as boolean | null,
      signedChainHold: null as boolean | null,
      homothetyHold: null as boolean | null,
      status,
      result: C.result(s),
    };
  }
  const cl = g.claims;
  const signed = g.measures.signed;
  const ratios = g.measures.ratios;
  const hom = cl.homothety;
  return {
    constructed: true,
    valid: true,
    quadrilateral,
    options: s.options,
    sideLengths,
    points: {
      E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H),
      M: pt(g.M), I: pt(g.I), center: pt(g.center),
    },
    segments: {
      AE: { from: pt(g.A), to: pt(g.E) },
      DF: { from: pt(g.D), to: pt(g.F) },
      EF: { from: pt(g.E), to: pt(g.F) },
      BC: { from: pt(g.B), to: pt(g.C) },
    },
    lengths: {
      EF: round(g.measures.efLen),
      AE: round(C.dist(g.A, g.E)),
      DF: round(C.dist(g.D, g.F)),
      BC: round(C.dist(g.B, g.C)),
    },
    /* Normalised |sin(angle)| between the two directions: 0 means parallel. */
    parallelErrors: {
      AE_CD: sig(g.measures.parallelErrors.aeCD),
      DF_AB: sig(g.measures.parallelErrors.dfAB),
      EF_BC: sig(g.measures.parallelErrors.efBC),
      AB_CD: sig(g.measures.parallelErrors.abCD),
    },
    signedDiagonal: signed
      ? {
          IB: round(signed.IB), ID: round(signed.ID), IE: round(signed.IE),
          IC: round(signed.IC), IA: round(signed.IA), IF: round(signed.IF),
          IEoverID: divOrNull(signed.IE, signed.ID),
          IAoverIC: divOrNull(signed.IA, signed.IC),
          IFoverIA: divOrNull(signed.IF, signed.IA),
          IDoverIB: divOrNull(signed.ID, signed.IB),
          IEoverIB: rNum(signed.ie_ib),
          IFoverIC: rNum(signed.if_ic),
          chainHold: signed.chainHold,
        }
      : null,
    pageLengthRatios: {
      DHoverFH: rNum(ratios.dh_fh), EMoverEF: rNum(ratios.em_ef),
      CHoverAE: rNum(ratios.ch_ae), FHoverEF: rNum(ratios.fh_ef),
      DHoverCH: rNum(ratios.dh_ch), EMoverAE: rNum(ratios.em_ae),
      DEoverBE: rNum(ratios.de_be),
      verdicts: cl.pageRatios,
      holds: cl.pageRatiosHold,
    },
    homothety: hom
      ? {
          applicable: hom.applicable,
          scaleBtoD_kg: rNum(hom.kg),
          scaleDtoE_kh: rNum(hom.kh),
          compositionScale: rNum(hom.fscale),
          sendsAto: pt(hom.gA),
          sendsCto: pt(hom.hC),
          compositionSendsBto: pt(hom.fB),
          compositionSendsCto: pt(hom.fC),
          maps: hom.maps,
          hold: hom.hold,
        }
      : null,
    claims: {
      efDefined: cl.efDefined,
      efParallelBC: cl.efParallelBC,
      aeParallelCD: cl.aeParallelCD,
      dfParallelAB: cl.dfParallelAB,
      eOnBD: cl.eOnBD,
      fOnAC: cl.fOnAC,
      abParallelCD: cl.abParallelCD,
      trapezoidImpliesEB_FC: cl.trapezoidImpliesEB_FC,
      pageRatiosHold: cl.pageRatiosHold,
      signedChainHold: cl.signedChainHold,
      homothetyHold: cl.homothetyHold,
      iExists: cl.iExists,
      acParallelBD: cl.acParallelBD,
      pappusApplicable: cl.pappusApplicable,
      pappusImplication: cl.pappusImplication,
    },
    labelsVisible: g.labelsVisible,
    diagonalSegments: {
      AC: [pt(g.diagAC[0]), pt(g.diagAC[1])],
      BD: [pt(g.diagBD[0]), pt(g.diagBD[1])],
    },
    trapezoidCase: cl.abParallelCD
      ? {
          abParallelCD: true,
          distanceEtoB: sig(C.dist(g.E, g.B)),
          distanceFtoC: sig(C.dist(g.F, g.C)),
          efIsSideBC: C.dist(g.E, g.B) <= 1e-6 * Math.max(1, g.measures.efLen) &&
            C.dist(g.F, g.C) <= 1e-6 * Math.max(1, g.measures.efLen),
        }
      : { abParallelCD: false, distanceEtoB: sig(C.dist(g.E, g.B)), distanceFtoC: sig(C.dist(g.F, g.C)), efIsSideBC: false },
    efDefined: cl.efDefined,
    efParallelBC: cl.efParallelBC as boolean | null,
    abParallelCD: cl.abParallelCD,
    iExists: cl.iExists as boolean | null,
    pageRatiosHold: cl.pageRatiosHold as boolean | null,
    signedChainHold: cl.signedChainHold,
    homothetyHold: cl.homothetyHold,
    status,
    result: C.result(s),
  };
}

function efNote(r: Reading): string {
  if (!r.constructed) {
    return (
      `The core builds no E and F here: ${r.status} ` +
      `The side lengths are AB = ${r.sideLengths.AB}, BC = ${r.sideLengths.BC}, CD = ${r.sideLengths.CD} and DA = ${r.sideLengths.DA}, ` +
      `so move a corner until the line through A parallel to CD meets BD in one point and the line through D parallel to AB meets AC in one point. ` +
      NO_GAME
    );
  }
  const p = r.points;
  if (r.abParallelCD) {
    return (
      `E = (${p.E?.x}, ${p.E?.y}) where the line through A parallel to CD meets BD, and F = (${p.F?.x}, ${p.F?.y}) where the line through D parallel to AB meets AC. ` +
      `Here AB is already parallel to CD (parallel error ${r.parallelErrors?.AB_CD}), so the line through A parallel to CD is AB itself: ` +
      `E lands on B (${r.trapezoidCase?.distanceEtoB} units away) and F lands on C (${r.trapezoidCase?.distanceFtoC} units away), ` +
      `and EF is the side BC itself (length ${r.lengths?.EF}), parallel only in the inclusive sense. ` +
      `The construction is still drawn (AE and DF have parallel errors ${r.parallelErrors?.AE_CD} and ${r.parallelErrors?.DF_AB}). ` +
      NO_GAME
    );
  }
  if (!r.efDefined) {
    return (
      `E = (${p.E?.x}, ${p.E?.y}) and F = (${p.F?.x}, ${p.F?.y}) coincide here, so line EF has no direction ` +
      `(efDefined = false, EF length ${r.lengths?.EF}) and nothing is drawn for it: ${r.status} ` +
      NO_GAME
    );
  }
  return (
    `E = (${p.E?.x}, ${p.E?.y}) is where the line through A parallel to CD meets BD, and F = (${p.F?.x}, ${p.F?.y}) is where the line through D parallel to AB meets AC. ` +
    `The core measures the normalised parallel errors AE/CD = ${r.parallelErrors?.AE_CD}, DF/AB = ${r.parallelErrors?.DF_AB} and ` +
    `EF/BC = ${r.parallelErrors?.EF_BC} (0 means parallel), with EF = ${r.lengths?.EF} and BC = ${r.lengths?.BC}; ` +
    `its verdict is efParallelBC = ${r.efParallelBC}. G where EF meets AB is ${JSON.stringify(p.G)}, H where it meets CD is ${JSON.stringify(p.H)}, ` +
    `and M where AE meets DF is ${JSON.stringify(p.M)}. ` +
    NO_GAME
  );
}

function ratioNote(r: Reading): string {
  if (!r.constructed) return efNote(r);
  const p = r.points;
  const s = r.signedDiagonal;
  const signedPart = !r.iExists || !s
    ? "AC is parallel to BD, so there is no finite diagonal intersection I: the signed chain and the homothety composition are not applicable here (null), " +
      "yet the core still measures EF parallel to BC. "
    : `With signed lengths from I = (${p.I?.x}, ${p.I?.y}): IE/ID = ${s.IEoverID} against IA/IC = ${s.IAoverIC}, and ` +
      `IF/IA = ${s.IFoverIA} against ID/IB = ${s.IDoverIB}, so IE/IB = ${s.IEoverIB} and IF/IC = ${s.IFoverIC} ` +
      `(signedChainHold = ${s.chainHold}) — Thales' theorem read backwards in triangle IBC. `;
  const pr = r.pageLengthRatios;
  const ratioPart = pr
    ? `As ordinary lengths: DH/FH = ${pr.DHoverFH} against EM/EF = ${pr.EMoverEF} (r1 = ${pr.verdicts.r1}), ` +
      `CH/AE = ${pr.CHoverAE} against FH/EF = ${pr.FHoverEF} (r2 = ${pr.verdicts.r2}), and ` +
      `DH/CH = ${pr.DHoverCH}, EM/AE = ${pr.EMoverAE}, DE/BE = ${pr.DEoverBE} ` +
      `(r3 = ${pr.verdicts.r3}, r4 = ${pr.verdicts.r4}, conclusion = ${pr.verdicts.conclusion}; pageRatiosHold = ${pr.holds}). `
    : "";
  const homPart = r.homothety
    ? `The homothety at I sending B to D has scale kg = ${r.homothety.scaleBtoD_kg} (A to ${JSON.stringify(r.homothety.sendsAto)}), ` +
      `the one sending D to E has scale kh = ${r.homothety.scaleDtoE_kh} (C to ${JSON.stringify(r.homothety.sendsCto)}), ` +
      `and their composition, scale ${r.homothety.compositionScale}, sends B to ${JSON.stringify(r.homothety.compositionSendsBto)} (E) and ` +
      `C to ${JSON.stringify(r.homothety.compositionSendsCto)} (F), so it sends BC to EF (homothetyHold = ${r.homothetyHold}). `
    : "The homothety composition is not applicable here. ";
  return signedPart + ratioPart + homPart + efNote(r);
}

export function actions(): GameActions {
  return {
    ef_parallel: {
      describe:
        "For quadrilateral ABCD on the page's 400 x 250 board (corners as [x, y] or { x, y }, y down; omit a corner for the opening picture, and names/hint may be set), run the real core and report E where the line through A parallel to CD meets BD, F where the line through D parallel to AB meets AC, plus G, H, M, the diagonal intersection I and the centre, the EF and BC lengths, the normalised parallel errors for AE||CD, DF||AB and EF||BC, and the efDefined/efParallelBC verdicts. If AB is already parallel to CD then E = B and F = C, so EF is the side BC itself, and if a constructed line misses its diagonal in one point it reports that no E or F is built instead of inventing one.",
      args: '{"A":[105,62],"B":[80,200],"C":[360,180],"D":[266,83]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return { ...r, note: efNote(r) };
      },
    },

    ratio_chain: {
      describe:
        "For the same quadrilateral arguments as ef_parallel, report the proof ratios the core checks: the signed lengths from I = AC∩BD and the chain IE/ID = IA/IC, IF/IA = ID/IB, hence IE/IB = IF/IC, the two homothety scales at I and their composition sending BC to EF with its map verdicts, and the ordinary length ratios DH/FH = EM/EF, CH/AE = FH/EF and DH/CH = EM/AE = DE/BE with their r1–r4 verdicts. When AC is parallel to BD there is no finite I, so the signed and homothety parts are null (not applicable) while EF||BC can still hold, and in the AB||CD trapezoid case E = B and F = C with several length denominators vanishing.",
      args: '{"A":[105,62],"B":[80,200],"C":[360,180],"D":[266,83]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return {
          constructed: r.constructed,
          valid: r.valid,
          quadrilateral: r.quadrilateral,
          points: r.points,
          efDefined: r.efDefined,
          efParallelBC: r.efParallelBC,
          abParallelCD: r.abParallelCD,
          iExists: r.iExists,
          signedDiagonal: r.signedDiagonal,
          pageLengthRatios: r.pageLengthRatios,
          homothety: r.homothety,
          claims: r.claims,
          status: r.status,
          result: r.result,
          note: ratioNote(r),
        };
      },
    },
  };
}

/** Compare the derived points the page saved (when present) with the core's. */
function savedDerivedMatchesCore(
  C: Core,
  src: Json,
  expected: Reading["points"],
  expectedEfParallelBC: boolean | null,
): boolean | null {
  let counted = false;
  let ok = true;
  for (const key of ["E", "F", "G", "H", "M", "I"] as const) {
    if (src[key] === undefined) continue;
    counted = true;
    const exp = expected[key];
    if (src[key] === null) {
      if (exp !== null) ok = false;
      continue;
    }
    if (exp === null) {
      ok = false;
      continue;
    }
    try {
      const got = parsePoint(src[key], `saved "${key}"`);
      if (C.dist(got, exp) > 1e-3) ok = false;
    } catch {
      ok = false;
    }
  }
  if (isPlain(src.claims) && typeof src.claims.efParallelBC === "boolean") {
    counted = true;
    ok = ok && src.claims.efParallelBC === expectedEfParallelBC;
  }
  return counted ? ok : null;
}

/**
 * Echo the saved fields, then rebuild the quadrilateral from the saved
 * corners A, B, C, D (and options) with the same core and re-measure it.
 * A wrong stateVersion or a malformed saved corner/option is a clear Error;
 * a saved picture whose E or F the core cannot build is reported with the
 * core's own status line instead of throwing.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Pairs of Parallels in a Quadrilateral state version ${stateVersion}`);
  }
  const C = core();
  const s = stateFromSaved(C, state);
  const r = reading(C, s);
  const matches = savedDerivedMatchesCore(C, state, r.points, r.efParallelBC);
  return {
    ...state,
    stateVersion,
    kind: "demo" as const,
    saved: r.quadrilateral,
    savedDerivedMatchesCore: matches,
    valid: r.constructed,
    constructionDefined: r.constructed,
    quadrilateral: r.quadrilateral,
    options: r.options,
    points: r.points,
    segments: r.segments,
    sideLengths: r.sideLengths,
    lengths: r.lengths,
    parallelErrors: r.parallelErrors,
    signedDiagonal: r.signedDiagonal,
    pageLengthRatios: r.pageLengthRatios,
    homothety: r.homothety,
    claims: r.claims,
    labelsVisible: r.labelsVisible,
    diagonalSegments: r.diagonalSegments,
    trapezoidCase: r.trapezoidCase,
    efDefined: r.efDefined,
    efParallelBC: r.efParallelBC,
    abParallelCD: r.abParallelCD,
    iExists: r.iExists,
    pageRatiosHold: r.pageRatiosHold,
    signedChainHold: r.signedChainHold,
    homothetyHold: r.homothetyHold,
    status: r.status,
    result: r.result,
    note:
      `Track.state saved the corners A, B, C and D${r.constructed ? " plus the derived points E, F, G, H, M, I, the diagonal segments, centre, claims and measures" : " and the options (no E or F was built)"}; ` +
      `only A, B, C, D and options are rebuilt here (through the core's move, which clamps as the page's handles do), and any saved derived points were compared with the core's fresh ones (savedDerivedMatchesCore = ${matches}, null when none was saved). ` +
      efNote(r),
  };
}
