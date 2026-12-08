/*
 * run_game_logic actions and saved-position reader for Three Tangents Ptolemy.
 *
 * The real core is three-tangents-ptolemy/three-tangents-ptolemy-core.js
 * (global ThreeTangentsPtolemyCore), copied into src/generated/cores/ at build
 * time. Every number reported here comes from it, in board units of the page's
 * 560 x 500 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction (Shklyarsky, Chentsov & Yaglom, v. 2, #123(a); three-point
 * Casey's theorem): given three non-collinear points A, B, C with circumcircle
 * (ABC) of center O and radius r, and any fourth point S != O, let circle (S)
 * have center S and radius rho = |OS - r|. Then (S) is tangent to (ABC) at M
 * on ray OS at distance r from O (externally when OS > r, internally when
 * 0 < OS < r, or collapsing to the point M when OS = r). Drawing tangents
 * ATa, BTb, CTc to (S) and secants AM, BM, CM meeting (S) again at A', B', C',
 * homothety centered at M and Power of a Point give
 *   AM / ATa = BM / BTb = CM / CTc = sqrt(r / (r +- rho)),
 * so Ptolemy's theorem on A, B, C, M implies the three-tangent Casey identity.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type PointName = "A" | "B" | "C" | "S";
type VertexName = "A" | "B" | "C";
type ArcName = "AB" | "BC" | "CA";
type Tangency = "external" | "internal" | "point" | "concentric";
type InvalidReason = "collinear" | "concentric";
type Flags = {
  showNames: boolean;
  showExtra: boolean;
};
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
  S: Pt;
} & Flags;
type Lengths = {
  r: number;
  rho: number;
  dOS: number;
  AB: number;
  BC: number;
  AC: number;
  AM: number;
  BM: number;
  CM: number;
  ATa: number;
  BTb: number;
  CTc: number;
  ApM: number;
  BpM: number;
  CpM: number;
  AAp: number;
  BBp: number;
  CCp: number;
};
type Ratios = {
  similitude: number;
  secant: number;
  tangent: number;
};
type Identity = {
  lhs: number;
  rhs: number;
  error: number;
  formula: string;
};
type Facts = {
  A: Pt;
  B: Pt;
  C: Pt;
  S: Pt;
  valid: boolean;
  reason: InvalidReason | null;
  abcCircle: Circle | null;
  sCircle: Circle | null;
  tangency: Tangency | null;
  M: Pt | null;
  Ta: Pt | null;
  Tb: Pt | null;
  Tc: Pt | null;
  Ap: Pt | null;
  Bp: Pt | null;
  Cp: Pt | null;
  arc: ArcName | null;
  opposite: VertexName | null;
  lengths: Lengths | null;
  ratios: Ratios | null;
  casey: Identity | null;
  ptolemy: Identity | null;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: PointName, p: Pt): State;
  withFlag(state: State, flag: keyof Flags, on: boolean): State;
  compute(state: State): Facts;
  distance(p: Pt, q: Pt): number;
  signedArea2(a: Pt, b: Pt, c: Pt): number;
};

const NAMES = ["A", "B", "C", "S"] as const;
const FLAGS = ["showNames", "showExtra"] as const;
const TOLERANCE = 1e-6;
const ZERO_EPS = 1e-9;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeTangentsPtolemyCore: Core }>)["three-tangents-ptolemy"]
    .ThreeTangentsPtolemyCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const xMin = C.APPLET.margin;
  const xMax = C.APPLET.width - C.APPLET.margin;
  const yMin = C.APPLET.margin;
  const yMax = C.APPLET.height - C.APPLET.margin;
  if (typeof x !== "number" || !Number.isFinite(x) || x < xMin || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${xMin}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < yMin || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${yMin}..${yMax}`);
  }
  return { x, y };
}

/** Rebuild the page's state through the core's own start(), withPoint() and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...NAMES, ...FLAGS], label);
  let s = C.start();
  for (const name of NAMES) {
    s = C.withPoint(s, name, pointValue(C, source[name], `${label} ${name}`));
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; any of A, B, C, S and the show flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(NAMES as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of NAMES) {
    if (name in args) {
      s = C.withPoint(s, name, pointValue(C, args[name], `argument "${name}"`));
    }
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showExtra: s.showExtra,
  };
}

function roundLengths(l: Lengths | null) {
  if (!l) return null;
  return {
    r: r6(l.r),
    rho: r6(l.rho),
    dOS: r6(l.dOS),
    AB: r6(l.AB),
    BC: r6(l.BC),
    AC: r6(l.AC),
    AM: r6(l.AM),
    BM: r6(l.BM),
    CM: r6(l.CM),
    ATa: r6(l.ATa),
    BTb: r6(l.BTb),
    CTc: r6(l.CTc),
    ApM: r6(l.ApM),
    BpM: r6(l.BpM),
    CpM: r6(l.CpM),
    AAp: r6(l.AAp),
    BBp: r6(l.BBp),
    CCp: r6(l.CCp),
  };
}

function roundRatios(r: Ratios | null) {
  if (!r) return null;
  return {
    similitude: optNum(r.similitude),
    secant: optNum(r.secant),
    tangent: optNum(r.tangent),
  };
}

function roundIdentity(id: Identity | null) {
  if (!id) return null;
  return {
    formula: id.formula,
    lhs: r6(id.lhs),
    rhs: r6(id.rhs),
    error: r6(id.error),
  };
}

function invalidNote(reason: InvalidReason | null): string {
  if (reason === "concentric") {
    return "S coincides with the circumcenter O of triangle ABC, so circles (ABC) and (S) coincide with no unique tangency point M.";
  }
  return "Points A, B, and C are collinear (or two coincide), so there is no circumcircle (ABC).";
}

/** The whole picture from one compute(); degenerate cases report reason "collinear" or "concentric". */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), S: pt(g.S) },
    valid: g.valid,
    reason: g.reason,
    abcCircle: circle(g.abcCircle),
    sCircle: circle(g.sCircle),
    tangency: g.tangency,
    M: pt(g.M),
    tangents: { Ta: pt(g.Ta), Tb: pt(g.Tb), Tc: pt(g.Tc) },
    similitudeImages: { Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
    arc: g.arc,
    opposite: g.opposite,
    lengths: roundLengths(g.lengths),
    ratios: roundRatios(g.ratios),
    casey: roundIdentity(g.casey),
    ptolemy: roundIdentity(g.ptolemy),
    shown: shownFlags(s),
    note: g.valid
      ? "Circle (S) has radius ρ = |OS − r| and touches circumcircle (ABC) at M on ray OS. Tick 'extra' to view triangle ABC and the similitude lines AM-A', BM-B', CM-C' through M."
      : invalidNote(g.reason),
  };
}

/** Verify both the three-point Casey tangent identity and Ptolemy's chord theorem on A, B, C, M. */
function caseyCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.casey || !g.ptolemy || !g.lengths || !g.arc || !g.opposite) {
    return {
      found: false,
      reason: g.reason,
      note: invalidNote(g.reason),
    };
  }
  const caseyScale = Math.max(1, g.casey.lhs, g.casey.rhs);
  const ptolemyScale = Math.max(1, g.ptolemy.lhs, g.ptolemy.rhs);
  const caseyRelErr = g.casey.error / caseyScale;
  const ptolemyRelErr = g.ptolemy.error / ptolemyScale;
  const caseyHolds = caseyRelErr < TOLERANCE;
  const ptolemyHolds = ptolemyRelErr < TOLERANCE;

  return {
    found: true,
    tangency: g.tangency,
    arc: g.arc,
    opposite: g.opposite,
    casey: {
      formula: g.casey.formula,
      lhs: r6(g.casey.lhs),
      rhs: r6(g.casey.rhs),
      error: r6(g.casey.error),
      relativeError: r6(caseyRelErr),
      holds: caseyHolds,
    },
    ptolemy: {
      formula: g.ptolemy.formula,
      lhs: r6(g.ptolemy.lhs),
      rhs: r6(g.ptolemy.rhs),
      error: r6(g.ptolemy.error),
      relativeError: r6(ptolemyRelErr),
      holds: ptolemyHolds,
    },
    pointCircleCase: g.tangency === "point",
    bothHold: caseyHolds && ptolemyHolds,
    tolerance: TOLERANCE,
    note:
      g.tangency === "point"
        ? "S lies on circumcircle (ABC), so circle (S) shrinks to the single point M (ρ = 0), the tangent segments collapse to the chords AM, BM, CM, and Casey's identity reduces directly to Ptolemy's theorem."
        : `M lies on arc ${g.arc} (opposite ${g.opposite}), selecting ${g.casey.formula}. Dividing Ptolemy's identity ${g.ptolemy.formula} by the common ratio AM/ATa = BM/BTb = CM/CTc gives the three-tangent identity.`,
  };
}

/** Verify the homothety centered at M taking (ABC) onto (S) with scale factor rho / r. */
function similitudeCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.M || !g.Ap || !g.Bp || !g.Cp || !g.lengths || !g.ratios || !g.sCircle) {
    return {
      found: false,
      reason: g.reason,
      note: invalidNote(g.reason),
    };
  }
  const { r, rho } = g.lengths;
  const expSim = g.ratios.similitude;
  const expSec = g.ratios.secant;
  const M = g.M;
  const S = g.S;

  const inspect = (P: Pt, Pp: Pt, chord: number, imgToM: number, secant: number) => {
    const onSCircleError = Math.abs(C.distance(S, Pp) - rho);
    const span = Math.max(chord, imgToM, secant);
    const collinearError = span > ZERO_EPS ? Math.abs(C.signedArea2(P, M, Pp)) / span : 0;
    const simRatio = chord > ZERO_EPS ? imgToM / chord : null;
    const secRatio = chord > ZERO_EPS ? secant / chord : null;
    const simErr = simRatio === null ? 0 : Math.abs(simRatio - expSim);
    const secErr = secRatio === null ? 0 : Math.abs(secRatio - expSec);
    return {
      chordToM: r6(chord),
      imageToM: r6(imgToM),
      secant: r6(secant),
      onSCircleError: r6(onSCircleError),
      collinearError: r6(collinearError),
      similitudeRatio: simRatio === null ? null : r6(simRatio),
      secantRatio: secRatio === null ? null : r6(secRatio),
      ok:
        onSCircleError < TOLERANCE * Math.max(1, r, rho) &&
        collinearError < TOLERANCE * Math.max(1, span) &&
        simErr < TOLERANCE * Math.max(1, expSim) &&
        secErr < TOLERANCE * Math.max(1, expSec),
    };
  };

  const perVertex = {
    A: inspect(g.A, g.Ap, g.lengths.AM, g.lengths.ApM, g.lengths.AAp),
    B: inspect(g.B, g.Bp, g.lengths.BM, g.lengths.BpM, g.lengths.BBp),
    C: inspect(g.C, g.Cp, g.lengths.CM, g.lengths.CpM, g.lengths.CCp),
  };

  const sign = g.tangency === "external" ? "+" : (g.tangency === "internal" ? "-" : "0");
  const allValid = perVertex.A.ok && perVertex.B.ok && perVertex.C.ok;

  return {
    found: true,
    tangency: g.tangency,
    sign,
    r: r6(r),
    rho: r6(rho),
    expectedRatios: {
      similitude: r6(expSim),
      secant: r6(expSec),
    },
    perVertex,
    allValid,
    tolerance: TOLERANCE,
    note:
      "M is the center of similitude mapping (ABC) onto (S): A'M/AM = B'M/BM = C'M/CM = ρ/r, and AA'/AM = BB'/BM = CC'/CM = (r ± ρ)/r (+ when (S) is outside (ABC), − when (S) is inside (ABC)).",
  };
}

/** Verify Power of a Point (AM·AA' = ATa^2, etc.) and the locked chord-to-tangent ratio sqrt(r / (r +- rho)). */
function powerOfPointCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.lengths || !g.ratios || !g.Ta || !g.Tb || !g.Tc) {
    return {
      found: false,
      reason: g.reason,
      note: invalidNote(g.reason),
    };
  }
  const { r, rho } = g.lengths;
  const expTanRatio = g.ratios.tangent;

  const inspect = (P: Pt, chord: number, secant: number, tangent: number) => {
    const secantProduct = chord * secant;
    const tangentSquared = tangent * tangent;
    const distSqMinusRhoSq = Math.pow(C.distance(P, g.S), 2) - rho * rho;
    const scale = Math.max(1, secantProduct, tangentSquared);
    const powerError = Math.abs(secantProduct - tangentSquared);
    const pythagError = Math.abs(distSqMinusRhoSq - tangentSquared);
    const chordOverTangent = tangent > ZERO_EPS ? chord / tangent : null;
    const ratioError = chordOverTangent === null ? 0 : Math.abs(chordOverTangent - expTanRatio);
    return {
      secantProduct: r6(secantProduct),
      tangentSquared: r6(tangentSquared),
      powerError: r6(powerError),
      chordOverTangent: chordOverTangent === null ? null : r6(chordOverTangent),
      ratioError: r6(ratioError),
      powerOk: powerError < TOLERANCE * scale && pythagError < TOLERANCE * scale,
      ratioOk: ratioError < TOLERANCE * Math.max(1, expTanRatio),
    };
  };

  const perVertex = {
    A: inspect(g.A, g.lengths.AM, g.lengths.AAp, g.lengths.ATa),
    B: inspect(g.B, g.lengths.BM, g.lengths.BBp, g.lengths.BTb),
    C: inspect(g.C, g.lengths.CM, g.lengths.CCp, g.lengths.CTc),
  };

  const powerHolds = perVertex.A.powerOk && perVertex.B.powerOk && perVertex.C.powerOk;
  const ratiosLocked = perVertex.A.ratioOk && perVertex.B.ratioOk && perVertex.C.ratioOk;

  return {
    found: true,
    tangency: g.tangency,
    r: r6(r),
    rho: r6(rho),
    expectedTangentRatio: r6(expTanRatio),
    perVertex,
    powerHolds,
    ratiosLocked,
    tolerance: TOLERANCE,
    note:
      "By Power of a Point with respect to circle (S), AM·AA' = ATa², BM·BB' = BTb², and CM·CC' = CTc². Dividing AM² by ATa² yields AM/ATa = BM/BTb = CM/CTc = √(r / (r ± ρ)) (correcting the original page's typo that put ρ in the numerator).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place A, B, C (defining circumcircle (ABC)) and S (center of tangent circle (S)) in the 560 by 500 viewBox (y down) and report both circles, tangency point M, tangent points Ta, Tb, Tc, similitude images A', B', C', lengths, ratios, and both Casey and Ptolemy identities. A, B, C, S are { x, y } inside 12..548 by 12..488; showNames and showExtra are booleans. Anything omitted is as the page opens.",
      args: '{ "S": { "x": 310, "y": 210 }, "showExtra": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    casey_check: {
      describe:
        "Verify both the three-point Casey tangent identity and Ptolemy's theorem on cyclic quadrilateral A, B, C, M, identify which arc contains M and which vertex is opposite M, and detect the point-circle case (S on (ABC)). Accepts the same A, B, C, S and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return caseyCheck(C, stateFromArgs(C, args));
      },
    },
    similitude_check: {
      describe:
        "Verify the homothety centered at M taking (ABC) onto (S): check that A', B', C' lie on (S) collinearly with M and A, B, C, that A'M/AM = B'M/BM = C'M/CM = ρ/r, and that AA'/AM = BB'/BM = CC'/CM = (r ± ρ)/r. Accepts the same A, B, C, S and show flags as picture.",
      args: '{ "showExtra": true }',
      run: (args) => {
        const C = core();
        return similitudeCheck(C, stateFromArgs(C, args));
      },
    },
    power_of_point_check: {
      describe:
        "Verify Power of a Point (AM·AA' = ATa², BM·BB' = BTb², CM·CC' = CTc²) and the common chord-to-tangent ratio AM/ATa = BM/BTb = CM/CTc = √(r / (r ± ρ)). Accepts the same A, B, C, S and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return powerOfPointCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Tangents Ptolemy state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Tangents Ptolemy position");
  const opening = C.start();
  const openingPicture =
    NAMES.every((name) => s[name].x === opening[name].x && s[name].y === opening[name].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    caseyCheck: caseyCheck(C, s),
    similitudeCheck: similitudeCheck(C, s),
    powerOfPointCheck: powerOfPointCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved points A, B, C, S are rebuilt with the same core the page draws with; if A, B, C are collinear or S coincides with the circumcenter O, the construction is degenerate and the checks report why.",
  };
}
