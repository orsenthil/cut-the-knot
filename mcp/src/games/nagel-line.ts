/*
 * run_game_logic actions and saved-position reader for Nagel Line.
 *
 * The real core is nagel-line/nagel-line-core.js, copied into
 * src/generated/cores/ at build time. It transcribes the applet's Compute():
 * D, E, F are the midpoints of BC, CA, AB; CircleI and CircleS are the
 * incircles of ABC and DEF; P, Q, R are the projections of the three excenters
 * on the opposite sides; and M = AP ∩ BQ is the Nagel point while G = AD ∩ BE
 * is the centroid. The page's four statements, all checked here with the real
 * core, are that the incenter I, centroid G, Spieker center S and Nagel point M
 * are collinear with IS = SM, IG = 2 GS and MG = 2 IG (equivalently, along
 * I→M the parameters of G and S are 1/3 and 1/2). The proof uses the homothety
 * centred at G with coefficient -1/2, which sends ABC to DEF; hence S is the
 * incenter of DEF and the Nagel point of DEF is I.
 *
 * This is the Nagel *line*, not the separate NagelPoint applet (which only
 * proves that the three excircle-touch cevians concur at the Nagel point). The
 * point M is computed by this applet from those cevians, but the claims here
 * are about the line and its ratios. Every number below is measured by the
 * real core. Coordinates are board units in the page's 500 x 450 view, y down.
 * This is a demonstration, so there is no win or loss. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = {
  width: number; height: number;
  A: Point; B: Point; C: Point;
  showNames: boolean; showIncircle: boolean; showBary: boolean; showNagel: boolean;
  showSpieker: boolean; showIncircleM: boolean; showBaryM: boolean; showNagelM: boolean;
};
type Circle = { center: Point; radius: number; feet: Point[] };
type Excircle = { center: Point; foot: Point; radius: number };
type Geometry = {
  A: Point; B: Point; C: Point; D: Point; E: Point; F: Point;
  P: Point; Q: Point; R: Point; Pm: Point; Qm: Point; Rm: Point;
  M: Point; G: Point; I: Point; S: Point;
  CircleI: Circle; CircleS: Circle;
  ExCircleA: Excircle; ExCircleB: Excircle; ExCircleC: Excircle;
  ExCircleD: Excircle; ExCircleE: Excircle; ExCircleF: Excircle;
  sides: { a: number; b: number; c: number; s: number };
  area: number; valid: boolean;
};
type Claims = {
  centers: boolean; spiekerDef: boolean; nagelOfMedial: boolean;
  homothety: boolean; collinear: boolean; ratios: boolean;
  order: boolean; midpointIS: boolean; cevians: boolean; all: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; GAP: number; ANGLE: number;
  start(options?: Json): State;
  reset(state: State, options?: Json): State;
  withPoint(state: State, name: string, p: Point): State;
  withOption(state: State, name: string, value: boolean): State;
  compute(state: State): Geometry;
  claims(state: State, tolerance?: number): Claims | null;
  add(p: Point, q: Point): Point;
  sub(p: Point, q: Point): Point;
  scale(p: Point, t: number): Point;
  dot(p: Point, q: Point): number;
  cross(p: Point, q: Point): number;
  dist(p: Point, q: Point): number;
  bary(A: Point, B: Point, C: Point, u: number, v: number, w: number): Point;
  onLine(p: Point, q: Point, r: Point, tol: number, size: number): boolean;
  parameter(p: Point, I: Point, M: Point): number;
  mid(p: Point, q: Point): Point;
};

const core = (): Core => cores["nagel-line"].NagelLineCore as unknown as Core;

/* The core is exact up to floating point; tidy only the numbers we print. */
const r6 = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;

/** A board point as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback?: Point): Point {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (typeof raw === "object") {
    const o = raw as Json;
    [x, y] = [Number(o.x), Number(o.y)];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function dimension(args: Json, key: string, fallback: number): number {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0 || n > 5000) {
    throw new Error(`argument "${key}" must be a positive board size, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

const SWITCHES = [
  "showNames", "showIncircle", "showBary", "showNagel",
  "showSpieker", "showIncircleM", "showBaryM", "showNagelM",
] as const;

/** A real core state: the board size and eight switches come from Reset's
 *  defaults, and supplied corners are applied as drags of A, B or C. */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object, optionally with A, B and C points");
  }
  const seed = C.start({});
  const opts: Json = {
    width: dimension(args, "width", seed.width),
    height: dimension(args, "height", seed.height),
  };
  for (const key of SWITCHES) opts[key] = flag(args, key, seed[key]);
  let s = C.start(opts);
  for (const name of ["A", "B", "C"] as const) {
    const raw = args[name];
    if (raw !== undefined && raw !== null) s = C.withPoint(s, name, readPoint(raw, name));
  }
  return s;
}

/** The applet draws nothing for a flat triangle, so neither do we. */
function requireDrawing(C: Core, s: State): { g: Geometry; cl: Claims } {
  const g = C.compute(s);
  const cl = C.claims(s);
  if (!g.valid || !cl) {
    throw new Error(
      "A, B and C must be three distinct, non-collinear corners ([x, y] or { x, y }) with a " +
      "usable incircle: the applet hides its construction for a flat triangle",
    );
  }
  return { g, cl };
}

/** Everything the core says about one triangle, in tutor-friendly units. */
function reading(C: Core, s: State, g: Geometry, cl: Claims) {
  const { A, B, C: V, D, E, F, I, G, S, M } = g;
  const { a, b, c, s: semi } = g.sides;
  const size = Math.max(a, b, c);
  const tol = 1e-6;

  /* The four centers against their barycentric formulas in ABC. */
  const formulaI = C.bary(A, B, V, a, b, c);
  const formulaG = C.bary(A, B, V, 1, 1, 1);
  const formulaS = C.bary(A, B, V, b + c, c + a, a + b);
  const formulaM = C.bary(A, B, V, semi - a, semi - b, semi - c);

  /* The Spieker center and the Nagel point of the medial triangle DEF. */
  const d = C.dist(E, F), e = C.dist(D, F), f = C.dist(D, E);
  const medialSemi = (d + e + f) / 2;
  const spiekerDef = C.bary(D, E, F, d, e, f);
  const nagelDef = C.bary(D, E, F, medialSemi - d, medialSemi - e, medialSemi - f);

  /* The homothety with centre G and coefficient -1/2 sends ABC to DEF. */
  const homoA = C.add(G, C.scale(C.sub(A, G), -0.5));
  const homoB = C.add(G, C.scale(C.sub(B, G), -0.5));
  const homoC = C.add(G, C.scale(C.sub(V, G), -0.5));

  /* Where each drawn center sits on the line from I (0) to M (1). */
  const tG = C.parameter(G, I, M);
  const tS = C.parameter(S, I, M);
  const IS = C.dist(I, S), SM = C.dist(S, M);
  const IG = C.dist(I, G), GS = C.dist(G, S), MG = C.dist(M, G);

  const claimRows: Array<{ claim: string; holds: boolean }> = [
    { claim: "I, G, S, M match their barycentrics (a:b:c; 1:1:1; b+c:c+a:a+b; s-a:s-b:s-c)", holds: cl.centers },
    { claim: "S is the incenter of the medial triangle DEF", holds: cl.spiekerDef },
    { claim: "the Nagel point of DEF is the incenter I of ABC", holds: cl.nagelOfMedial },
    { claim: "the homothety at G with ratio -1/2 sends ABC to DEF", holds: cl.homothety },
    { claim: "I, G, S and M are collinear", holds: cl.collinear },
    { claim: "IS = SM, IG = 2 GS and MG = 2 IG", holds: cl.ratios },
    { claim: "the order along the line is I, G, S, M", holds: cl.order },
    { claim: "S is the midpoint of I and M", holds: cl.midpointIS },
    { claim: "the excircle-touch cevians meet at M and the medians at G", holds: cl.cevians },
  ];

  const options: Json = {};
  for (const key of SWITCHES) options[key] = s[key];

  return {
    board: { width: s.width, height: s.height },
    options,
    triangle: { A: pt(A), B: pt(B), C: pt(V) },
    medialTriangle: { D: pt(D), E: pt(E), F: pt(F) },
    sides: { a: r6(a), b: r6(b), c: r6(c), semiperimeter: r6(semi) },
    area: r6(g.area),
    centers: {
      I: pt(I), G: pt(G), S: pt(S), M: pt(M),
      barycentrics: {
        I: { A: r6(a), B: r6(b), C: r6(c) },
        G: { A: 1, B: 1, C: 1 },
        S: { A: r6(b + c), B: r6(c + a), C: r6(a + b) },
        M: { A: r6(semi - a), B: r6(semi - b), C: r6(semi - c) },
      },
      formulaPoints: { I: pt(formulaI), G: pt(formulaG), S: pt(formulaS), M: pt(formulaM) },
      formulaMisses: {
        I: sig(C.dist(I, formulaI)), G: sig(C.dist(G, formulaG)),
        S: sig(C.dist(S, formulaS)), M: sig(C.dist(M, formulaM)),
      },
      matchBarycentrics: cl.centers,
    },
    line: {
      collinear: {
        G: C.onLine(G, I, M, tol, size),
        S: C.onLine(S, I, M, tol, size),
      },
      parameters: {
        G: r6(tG), S: r6(tS), expectedG: r6(1 / 3), expectedS: r6(1 / 2),
        agree: Math.abs(tG - 1 / 3) <= tol && Math.abs(tS - 1 / 2) <= tol,
      },
      segments: { IS: r6(IS), SM: r6(SM), IG: r6(IG), GS: r6(GS), MG: r6(MG) },
      ratios: {
        IS_over_SM: sig(IS / SM), IG_over_GS: sig(IG / GS), MG_over_IG: sig(MG / IG),
        expected: { IS_over_SM: 1, IG_over_GS: 2, MG_over_IG: 2 },
      },
      midpointIS: cl.midpointIS,
      order: cl.order,
      ratiosHold: cl.ratios,
    },
    medial: {
      sides: { d: r6(d), e: r6(e), f: r6(f), semiperimeter: r6(medialSemi) },
      spiekerOfDEF: pt(spiekerDef),
      spiekerMissFromS: sig(C.dist(S, spiekerDef)),
      spiekerIsIncenterOfDEF: cl.spiekerDef,
      nagelOfDEF: pt(nagelDef),
      nagelMissFromI: sig(C.dist(nagelDef, I)),
      nagelOfDEFIsI: cl.nagelOfMedial,
    },
    homothety: {
      center: pt(G), coefficient: -0.5,
      images: [
        { vertex: "A", expected: pt(D), image: pt(homoA), miss: sig(C.dist(homoA, D)) },
        { vertex: "B", expected: pt(E), image: pt(homoB), miss: sig(C.dist(homoB, E)) },
        { vertex: "C", expected: pt(F), image: pt(homoC), miss: sig(C.dist(homoC, F)) },
      ],
      holds: cl.homothety,
    },
    ceviansMeet: cl.cevians,
    claims: claimRows,
    claimsPassed: claimRows.filter((r) => r.holds).length,
    claimCount: claimRows.length,
    allClaimsHold: cl.all,
  };
}

/* The triangle saved by the live page in porting/live-fixtures/. */
const EXAMPLE_ARGS =
  '{"A":[87.33333333333333,375],"B":[416.6666666666667,225],"C":[250,100.87341226347257]}';

export function actions(): GameActions {
  return {
    nagel_line: {
      describe:
        "For a triangle ABC (corners as [x, y] or { x, y } in the page's 500 x 450 board units, y down; omit a corner for the opening picture), use the real core to build the medial triangle DEF and the four centers: incenter I, centroid G, Spieker center S and Nagel point M. Reports their coordinates and barycentrics, checks that I, G, S and M are collinear with the parameters along I→M equal to 1/3 (G) and 1/2 (S), and measures IS = SM, IG = 2 GS and MG = 2 IG. width, height and the eight show* switches are optional; a flat triangle is refused. This is the Nagel line (the collinearity and ratios), not the NagelPoint applet that only proves the excircle-touch cevians concur.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const { g, cl } = requireDrawing(C, s);
        const r = reading(C, s, g, cl);
        const { I, G, S, M } = r.centers;
        const l = r.line;
        return {
          board: r.board,
          triangle: r.triangle,
          medialTriangle: r.medialTriangle,
          sides: r.sides,
          centers: r.centers,
          line: l,
          claimsPassed: r.claimsPassed,
          claimCount: r.claimCount,
          allClaimsHold: r.allClaimsHold,
          note:
            `I = (${I!.x}, ${I!.y}), G = (${G!.x}, ${G!.y}), S = (${S!.x}, ${S!.y}) and ` +
            `M = (${M!.x}, ${M!.y}) lie on the Nagel line: their parameters from I to M are ` +
            `${l.parameters.G} and ${l.parameters.S} (expected 1/3 and 1/2), and ` +
            `IS/SM = ${l.ratios.IS_over_SM}, IG/GS = ${l.ratios.IG_over_GS}, ` +
            `MG/IG = ${l.ratios.MG_over_IG} (expected 1, 2 and 2). ` +
            "M is the Nagel point, one end of the line; this applet's claim is the collinearity " +
            "and those ratios, which follow from the medial triangle and the homothety at G. " +
            "This is a demonstration with no win or loss.",
        };
      },
    },

    medial_homothety: {
      describe:
        "For the same triangle ABC, check the proof behind the Nagel line with the real core: the homothety centered at the centroid G with coefficient -1/2 sends A, B, C to the midpoints D, E, F of the medial triangle; the Spieker center S is the incenter of DEF; and the Nagel point of DEF is the incenter I of ABC. Reports the three homothety images and their errors, both centers of DEF, and a boolean for every claim on the page. Arguments and validation are as in nagel_line. Unlike the NagelPoint applet, which only proves the cevians through the excircle touch points concur, this reads the medial-triangle relationship that puts I, G, S and M on one line.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const { g, cl } = requireDrawing(C, s);
        const r = reading(C, s, g, cl);
        const h = r.homothety;
        const m = r.medial;
        return {
          board: r.board,
          triangle: r.triangle,
          medialTriangle: r.medialTriangle,
          sides: r.sides,
          homothety: h,
          medial: m,
          claims: r.claims,
          claimsPassed: r.claimsPassed,
          claimCount: r.claimCount,
          allClaimsHold: r.allClaimsHold,
          note:
            `The homothety about G = (${h.center!.x}, ${h.center!.y}) with ratio -1/2 sends ` +
            `A, B, C to D, E, F (image errors ${h.images.map((i) => i.miss).join(", ")} board units). ` +
            `The Spieker center S = (${r.centers.S!.x}, ${r.centers.S!.y}) is the incenter of DEF ` +
            `(${m.spiekerIsIncenterOfDEF}, miss ${m.spiekerMissFromS}), and the Nagel point of DEF is ` +
            `I = (${r.centers.I!.x}, ${r.centers.I!.y}) (${m.nagelOfDEFIsI}, miss ${m.nagelMissFromI}). ` +
            "That is why the line is split in the ratios 2:1:3: the medial triangle scales the " +
            "incenter to the Spieker center and sends the Nagel point back to I. " +
            `${r.claimsPassed} of ${r.claimCount} core claims hold for this triangle. ` +
            "This is a demonstration with no win or loss.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Nagel Line state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Nagel Line position must be an object");
  }
  const C = core();
  let s: State;
  let savedReadable = true;
  try {
    s = buildState(C, state);
  } catch {
    savedReadable = false;
    s = C.start({});
  }
  const saved: Json = {
    width: s.width, height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
  };
  for (const key of SWITCHES) saved[key] = s[key];

  const g = C.compute(s);
  const cl = C.claims(s);
  if (!g.valid || !cl) {
    return {
      ...state,
      stateVersion,
      savedReadable,
      saved,
      valid: false,
      drawingPossible: false,
      isIllustration: true,
      note:
        "Track.state saved the three draggable corners, the 500 x 450 board size and the eight " +
        "show* switches, but those corners are flat or nearly so: the core has no usable incircle " +
        "or perpendicular feet here. This is a demonstration with no win or loss.",
    };
  }
  const r = reading(C, s, g, cl);
  return {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    valid: true,
    drawingPossible: true,
    isIllustration: true,
    triangle: r.triangle,
    medialTriangle: r.medialTriangle,
    centers: r.centers,
    line: r.line,
    medial: r.medial,
    homothety: r.homothety,
    allClaimsHold: r.allClaimsHold,
    reading: r,
    note: !savedReadable
      ? "The saved fields could not be read as three board corners, so the core's opening triangle was reconstructed; the reading below is of that picture."
      : "Track.state saved the three corners the player drags, the board size and the eight show* switches. The core rebuilds the medial triangle, the incircles and the four centers I, G, S, M, then checks the Nagel line: collinearity, the 1/3 and 1/2 parameters, IS = SM, IG = 2 GS and MG = 2 IG, and the homothety at G that sends ABC to DEF. This is an illustration: there is no win or loss.",
  };
}
