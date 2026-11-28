/*
 * run_game_logic actions and saved-position reader for Nine Point Circle Simple.
 *
 * The real core is nine-point-circle-simple/nine-point-circle-simple-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by that core. Coordinates are board units of the applet's 400 x 250
 * canvas, y downward. The page's single sentence claims: the orthocenter H,
 * circumcenter O and nine-point centre N are collinear with HN = NO; the nine
 * special points (three side midpoints, three altitude feet and three H-to-
 * vertex midpoints) lie on one circle of radius R/2. Nikolin's elementary proof
 * uses antipodes D, E, F and parallelograms, not the three rectangles of the
 * sibling applet Nine Point Circle (nine-point-circle) and not the Fermat-point
 * three-circle theorem of nine-point-bradley. This is an illustration, so there
 * is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = Pt & { r: number };
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  Ha: Pt; Hb: Pt; Hc: Pt;
  Ma: Pt; Mb: Pt; Mc: Pt;
  Sa: Pt; Sb: Pt; Sc: Pt;
  Ka: Pt; Kb: Pt; Kc: Pt;
  D: Pt; E: Pt; F: Pt;
  H: Pt; N: Pt; O: Pt; centroid: Pt;
  Circle: Circle; NPCircle: Circle;
  R: number; r: number;
  hints: Record<string, unknown>;
  guarded: boolean; degenerate: boolean;
  circle: { x: number; y: number; r: number };
};
type Residuals = {
  onCircle: number; sameCenter: number; halfCircumradius: number; midOH: number;
  equalHalves: number; collinear: number; antipodes: number; reflections: number;
  parallelograms: number; midlineCF: number; midlineCD: number;
  literalHDMc: number; literalNF: number; literalMcScCD: number;
};
type State = {
  width: number; height: number;
  A: Pt; B: Pt; C: Pt;
  altitudes: boolean; bisectors: boolean; hint: boolean; showNames: boolean;
  selected: string | null; moves: number; explored: boolean;
};
type Core = {
  VIEW: { width: number; height: number };
  NAMES: string[]; OPTIONS: string[]; SELECTABLE: Array<string | null>;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  finite(p: Pt): boolean;
  start(options?: Json): State;
  compute(state: State): Geometry;
  residuals(g: Geometry): Residuals | null;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["nine-point-circle-simple"].NinePointCircleSimpleCore as unknown as Core;

const NINE = ["Ma", "Mb", "Mc", "Ha", "Hb", "Hc", "Sa", "Sb", "Sc"] as const;
const TOL = 1e-6;

const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
/** Residuals are tiny when a claim holds: keep their size in scientific form. */
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
/** The core uses NaN for points that cannot be drawn; JSON cannot carry it. */
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const savedNum = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

/** Accept a corner as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isObj(raw)) {
    [x, y] = [Number(raw.x), Number(raw.y)];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** A real core state: omitted corners keep the applet's opening triangle. */
function readState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object with optional A, B and C points");
  const seed = C.start();
  const width = num(args, "width", seed.width);
  const height = num(args, "height", seed.height);
  if (width <= 0 || height <= 0) throw new Error("width and height must be positive");
  const opts: Json = {
    width, height,
    points: {
      A: readPoint(args.A, "A", seed.A),
      B: readPoint(args.B, "B", seed.B),
      C: readPoint(args.C, "C", seed.C),
    },
  };
  for (const key of C.OPTIONS) opts[key] = flag(args, key, seed[key as keyof State] as boolean);
  if (args.selected !== undefined && args.selected !== null) {
    if (typeof args.selected !== "string" || !C.SELECTABLE.includes(args.selected)) {
      throw new Error(`argument "selected" must be one of A, B, C or null, got ${JSON.stringify(args.selected)}`);
    }
    opts.selected = args.selected;
  }
  return C.start(opts);
}

/** The core hides its claims on a flat or collapsed triangle. */
function measure(C: Core, s: State): { g: Geometry; res: Residuals } {
  const g = C.compute(s);
  const res = C.residuals(g);
  if (g.degenerate || !res) {
    throw new Error(
      "A, B and C must be three distinct, non-collinear corners ([x, y] or { x, y }) " +
      "that give a finite nine-point circle; the applet draws nothing on a flat triangle",
    );
  }
  return { g, res };
}

const DISTINCTION_NOTE =
  "This is the Simple applet's one-triangle elementary proof, credited to Vladimir Nikolin: " +
  "N is written directly as (O + H)/2 and the antipodes D, E, F are drawn. " +
  "It is not the sibling Nine Point Circle's three-rectangle Shutrick proof with a mean radius, " +
  "and not nine-point-bradley's Fermat-point configuration of three different nine-point circles. " +
  "It is an illustration with no win or loss.";

const CLAIM_NOTE =
  "The circumcentre O, nine-point centre N and orthocentre H lie on the Euler line with N the " +
  "midpoint of OH, so HN = NO; the radius r of the circle through all nine special points is " +
  "half the circumradius R. Every residual below is a scaled distance, zero when the claim holds.";

const PROOF_NOTE =
  "With A, B, C measured from O, H = A + B + C and the antipode D = -A, so H + D = B + C: " +
  "HD and BC bisect each other at the side midpoint Ma (and likewise HE at Mb, HF at Mc). " +
  "In triangle HCF the segment ScMc joins midpoints of HC and AB = HF, so it is parallel to " +
  "the diameter CF and half its length, R; in triangle HOF the segment NMc is a midline of " +
  "length OF/2 = R/2. The page's proof text has three letter slips: it puts HD through Mc " +
  "(it goes through Ma), makes ScMc parallel to CD (it is parallel to CF) and ends with " +
  "NF = R/2 (the point is the altitude foot Hc). The literal residuals below fail while the " +
  "corrected ones vanish; the theorem itself is true.";

export function actions(): GameActions {
  return {
    nine_point_claims: {
      describe:
        "For a triangle ABC (corners as [x, y] or { x, y } on the applet's 400x250 board, y downward; omit a corner for the opening triangle), run the real Nine Point Circle Simple core and check the page's exact claims. It reports the orthocenter H, circumcenter O and nine-point centre N, the nine marked points and their distances from N, the radius R and r, and residuals for H, N, O collinear with HN = NO, r = R/2, and all nine points on the circle. A flat triangle is refused. This is the elementary proof of one triangle, not nine-point-circle's rectangles or nine-point-bradley's Fermat configuration, and there is no win or loss.",
      args: '{"A":{"x":200,"y":30},"B":{"x":40,"y":210},"C":{"x":360,"y":205}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const { g, res } = measure(C, s);
        const distanceFromN = Object.fromEntries(
          NINE.map((k) => [k, r6(C.dist(g.N, g[k]))]));
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          board: { width: s.width, height: s.height },
          orthocenter: pt(g.H),
          circumcenter: pt(g.O),
          center: pt(g.N),
          circumradius: r6(g.R),
          ninePointRadius: r6(g.r),
          halfCircumradius: r6(g.R / 2),
          ninePoints: Object.fromEntries(NINE.map((k) => [k, pt(g[k])])),
          distancesFromN: distanceFromN,
          residuals: {
            ninePointsOnCircle: sig(res.onCircle),
            centerMatchesMedialCircumcenter: sig(res.sameCenter),
            radiusIsHalfCircumradius: sig(res.halfCircumradius),
            nIsMidpointOfOH: sig(res.midOH),
            hnEqualsNo: sig(res.equalHalves),
            honCollinear: sig(res.collinear),
          },
          claims: {
            allNineConcyclic: res.onCircle <= TOL,
            centerMatchesMedialCircumcenter: res.sameCenter <= TOL,
            radiusIsHalfCircumradius: res.halfCircumradius <= TOL,
            nIsMidpointOfOH: res.midOH <= TOL,
            hnEqualsNo: res.equalHalves <= TOL,
            honCollinear: res.collinear <= TOL,
          },
          prorateGuardFired: g.guarded,
          degenerate: g.degenerate,
          note: CLAIM_NOTE + " " + DISTINCTION_NOTE,
        };
      },
    },

    antipode_proof: {
      describe:
        "For the same triangle ABC ([x, y] or { x, y }, omit a corner for the opening triangle), run the real core's Nikolin proof: D, E, F are the antipodes of A, B, C, the reflections Ka, Kb, Kc of H in the sides, and the parallelograms HD-BC, HE-CA, HF-AB have their diagonals bisected at Ma, Mb, Mc. It checks that ScMc is parallel to CF with length R, that NMc has length R/2, and it shows the three corrected proof-letter slips: HD passes through Ma (not Mc), ScMc is parallel to CF (not CD), and NSc = NMc = NHc = R/2 (not NF). A flat triangle is refused. This is the Simple applet's construction, not nine-point-circle's rectangles, and there is no win or loss.",
      args: '{"A":{"x":200,"y":30},"B":{"x":40,"y":210},"C":{"x":360,"y":205}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const { g, res } = measure(C, s);
        const midHD = C.midpoint(g.H, g.D);
        const midHE = C.midpoint(g.H, g.E);
        const midHF = C.midpoint(g.H, g.F);
        // The corrected counterpart of each literal proof-text slip, measured here.
        const correctedHDMa = C.dist(midHD, g.Ma) / g.R;
        const correctedNHc = Math.abs(C.dist(g.N, g.Hc) - g.r) / g.r;
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          orthocenter: pt(g.H),
          circumcenter: pt(g.O),
          center: pt(g.N),
          circumradius: r6(g.R),
          ninePointRadius: r6(g.r),
          antipodes: { D: pt(g.D), E: pt(g.E), F: pt(g.F) },
          reflectionsOfH: { Ka: pt(g.Ka), Kb: pt(g.Kb), Kc: pt(g.Kc) },
          parallelogramMidpoints: {
            Ma: { midpointOfHD: pt(midHD), sideMidpoint: pt(g.Ma) },
            Mb: { midpointOfHE: pt(midHE), sideMidpoint: pt(g.Mb) },
            Mc: { midpointOfHF: pt(midHF), sideMidpoint: pt(g.Mc) },
          },
          midlines: {
            ScMc: { from: pt(g.Sc), to: pt(g.Mc), length: r6(C.dist(g.Sc, g.Mc)), parallelTo: "CF", radius: r6(g.R) },
            NMc: { from: pt(g.N), to: pt(g.Mc), length: r6(C.dist(g.N, g.Mc)), halfCircumradius: r6(g.R / 2) },
          },
          residuals: {
            antipodesAreOppositeVertices: sig(res.antipodes),
            reflectionsOnCircumcircle: sig(res.reflections),
            parallelogramDiagonalsBisect: sig(res.parallelograms),
            scMcParallelCFAndLengthR: sig(res.midlineCF),
            scMaParallelCD: sig(res.midlineCD),
          },
          proofLetterSlips: {
            hdThroughMc: {
              literal: "HD passes through Mc",
              literalResidual: sig(res.literalHDMc),
              literalHolds: res.literalHDMc <= TOL,
              corrected: "HD passes through Ma",
              correctedResidual: sig(correctedHDMa),
              correctedHolds: correctedHDMa <= TOL,
            },
            scMcParallelCD: {
              literal: "ScMc is parallel to CD",
              literalResidual: sig(res.literalMcScCD),
              literalHolds: res.literalMcScCD <= TOL,
              corrected: "ScMc is parallel to CF (and has length R)",
              correctedResidual: sig(res.midlineCF),
              correctedHolds: res.midlineCF <= TOL,
            },
            nFEqualsHalfR: {
              literal: "NF = R/2",
              literalResidual: sig(res.literalNF),
              literalHolds: res.literalNF <= TOL,
              corrected: "NHc = R/2, so NSc = NMc = NHc = R/2",
              correctedResidual: sig(correctedNHc),
              correctedHolds: correctedNHc <= TOL,
            },
          },
          prorateGuardFired: g.guarded,
          degenerate: g.degenerate,
          note: PROOF_NOTE + " " + DISTINCTION_NOTE,
        };
      },
    },
  };
}

/* Reading a saved position must never throw on a damaged or older record. */
const savedPoint = (raw: unknown, fallback: Pt): Pt => {
  try { return readPoint(raw, "saved point", fallback); } catch { return { ...fallback }; }
};
const savedFlag = (raw: unknown, fallback: boolean): boolean =>
  typeof raw === "boolean" ? raw : fallback;
const savedSelected = (raw: unknown, C: Core): string | null =>
  typeof raw === "string" && C.SELECTABLE.includes(raw) ? raw : null;

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Nine Point Circle Simple state version ${stateVersion}`);
  }
  if (!isObj(state)) {
    throw new Error("saved Nine Point Circle Simple position must be an object");
  }
  const C = core();
  const seed = C.start();
  const corners = {
    A: savedPoint(state.A, seed.A),
    B: savedPoint(state.B, seed.B),
    C: savedPoint(state.C, seed.C),
  };
  const savedReadable =
    isObj(state.A) && isObj(state.B) && isObj(state.C) &&
    typeof state.width === "number" && typeof state.height === "number";
  const s = C.start({
    width: savedNum(state.width, seed.width),
    height: savedNum(state.height, seed.height),
    points: corners,
    altitudes: savedFlag(state.altitudes, seed.altitudes),
    bisectors: savedFlag(state.bisectors, seed.bisectors),
    hint: savedFlag(state.hint, seed.hint),
    showNames: savedFlag(state.showNames, seed.showNames),
    selected: savedSelected(state.selected, C),
  });
  s.moves = Math.max(0, Math.floor(savedNum(state.moves, 0)));
  s.explored = state.explored === true;

  const g = C.compute(s);
  const res = C.residuals(g);
  const saved = {
    width: s.width, height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    altitudes: s.altitudes, bisectors: s.bisectors,
    hint: s.hint, showNames: s.showNames, selected: s.selected,
    moves: s.moves, explored: s.explored,
  };
  const distanceFromN = Object.fromEntries(
    NINE.map((k) => [k, r6(C.dist(g.N, g[k]))]));
  const hintFor = s.hint && s.selected && g.hints[s.selected] ? s.selected : null;

  return {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    isIllustration: true,
    page: { slug: "nine-point-circle-simple", applet: "NinePointCircleSimple", kind: "demo" },
    done: C.result(s) === "done",
    center: pt(g.N),
    radius: r6(g.r),
    orthocenter: pt(g.H),
    circumcenter: pt(g.O),
    circumradius: r6(g.R),
    centroidOverwrittenByN: pt(g.centroid),
    antipodes: { D: pt(g.D), E: pt(g.E), F: pt(g.F) },
    ninePointDistancesFromN: distanceFromN,
    hintForCorner: hintFor,
    residuals: res ? {
      ninePointsOnCircle: sig(res.onCircle),
      radiusIsHalfCircumradius: sig(res.halfCircumradius),
      nIsMidpointOfOH: sig(res.midOH),
      hnEqualsNo: sig(res.equalHalves),
      honCollinear: sig(res.collinear),
    } : null,
    degenerate: g.degenerate,
    prorateGuardFired: g.guarded,
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below is of the applet's reconstructed opening triangle and default options. "
        : "Track.state saved the three draggable corners, the four checkboxes, the selected corner and the move count; the core rebuilds H, O, N, the antipodes and the nine-point circle. ") +
      (g.degenerate
        ? "The saved corners are flat or collapsed, so the applet draws no circle here. "
        : `All nine marked points lie on the circle of radius ${g.r.toFixed(2)} about N, which is the midpoint of OH, so HN = NO and r = R/2 (R = ${g.R.toFixed(2)}). `) +
      (hintFor ? `The hint draws Nikolin's proof step for corner ${hintFor}. ` : "") +
      DISTINCTION_NOTE,
  };
}
