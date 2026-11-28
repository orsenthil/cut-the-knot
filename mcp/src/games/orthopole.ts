/*
 * run_game_logic actions and saved-position reader for Orthopole.
 *
 * The real core is orthopole/orthopole-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Start with a triangle ABC and a line m = PQ. Drop perpendiculars from A, B,
 * C to m (feet a, b, c), then perpendiculars from a to BC, from b to AC and
 * from c to AB. Those three new lines always meet at one point, the orthopole
 * of the triangle and the line. The article's proof sets D = (perpendicular
 * through A to m) ∩ BC and compares similar triangles to get AD/CD = ab/Pa,
 * BD/AD = Qa/ac and CD/BD = ac/ab; multiplying gives 1 = Qa/Pa, hence Pa = Qa,
 * so the two crossings P and Q are one point.
 *
 * The core transcribes the applet's own GeoSDoub routines literally: Intersect
 * returns (NaN, NaN) for a determinant below 1, NearestPoint snaps a foot that
 * lands within sqrt(0.1) of a side's start, and the dot the page draws is the
 * barycentre of the three crossings rounded to whole pixels with Java's
 * Math.round. That last quirk is why `center` (drawn) can differ slightly from
 * `centerExact`. Coordinates are the applet's 500 by 450 board, y downward.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = { showNames: boolean; showPerps: boolean; showFeet: boolean };
type State = { A: Pt; B: Pt; C: Pt; P: Pt; Q: Pt } & Flags;
type Perp = { through: Pt; other: Pt; foot: Pt };
type SidePerp = { through: Pt; foot: Pt };
type Figure = {
  a: Pt; b: Pt; c: Pt;
  pa: Perp; pb: Perp; pc: Perp;
  lineA: SidePerp; lineB: SidePerp; lineC: SidePerp;
  bc: Pt; ca: Pt; ab: Pt;
  pointP: Pt; pointQ: Pt;
  center: Pt; centerExact: Pt; D: Pt;
};
type Ratios = { r1: number; r2: number; r3: number; paMinusQa: number };
type Core = {
  VIEW: { width: number; height: number };
  dist(p: Pt, q: Pt): number;
  finite(p: Pt): boolean;
  start(options?: Partial<Flags>): State;
  compute(s: State): Figure;
  scaleOf(s: State): number;
  concurrencyError(s: State): number;
  perpendicularError(s: State): number;
  ratioErrors(s: State): Ratios;
  result(s: State): null;
};

const core = (): Core => cores["orthopole"].OrthopoleCore as unknown as Core;

/* Keep ordinary coordinates readable; keep residuals' size and sign. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const cn = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
const rp = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;

const TOL = 1e-6; // the page says the crossings stay "under a millionth of a side apart"
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isPointLike = (v: unknown): boolean =>
  isPlain(v) && typeof v.x === "number" && Number.isFinite(v.x) &&
  typeof v.y === "number" && Number.isFinite(v.y);

/** A strict point for action arguments: the page's {x,y} or a tutor's [x,y]. */
function readPoint(C: Core, raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { x: fallback.x, y: fallback.y };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    if (raw.x === undefined || raw.x === null || raw.y === undefined || raw.y === null) {
      throw new Error(`"${label}" must have numeric x and y`);
    }
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  if (x < 0 || x > C.VIEW.width || y < 0 || y > C.VIEW.height) {
    throw new Error(`"${label}" lies off the ${C.VIEW.width} by ${C.VIEW.height} board`);
  }
  return { x, y };
}

/** The three display checkboxes, from strict action args or a lenient record. */
function readFlags(raw: Json, home: Flags, strict = false): Flags {
  const one = (key: keyof Flags): boolean => {
    const v = raw[key];
    if (v === undefined || v === null) return home[key];
    if (strict && typeof v !== "boolean") throw new Error(`"${key}" must be true or false`);
    return Boolean(v);
  };
  return { showNames: one("showNames"), showPerps: one("showPerps"), showFeet: one("showFeet") };
}

/** A core state from validated points; omitted points keep the opening picture. */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const home = C.start();
  const A = readPoint(C, args.A, "A", home.A);
  const B = readPoint(C, args.B, "B", home.B);
  const Cc = readPoint(C, args.C, "C", home.C);
  const P = readPoint(C, args.P, "P", home.P);
  const Q = readPoint(C, args.Q, "Q", home.Q);
  const area2 = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
  if (Math.abs(area2) < 1e-6) {
    throw new Error("A, B and C must form a non-degenerate triangle on the board");
  }
  if (C.dist(P, Q) < 1) {
    throw new Error("P and Q must be distinct so that m = PQ is a real line");
  }
  return { A, B, C: Cc, P, Q, ...readFlags(args, home, true) };
}

/** A readable point for a saved record; damaged fields fall back to the start. */
const savedPoint = (C: Core, raw: unknown, fallback: Pt): Pt => {
  try { return readPoint(C, raw, "saved point", fallback); } catch { return { ...fallback }; }
};

/** Everything the core can say about one drawing, with NaN turned into null. */
function measure(C: Core, s: State, d: Figure) {
  const gap = C.concurrencyError(s);
  const perp = C.perpendicularError(s);
  const r = C.ratioErrors(s);
  const AD = C.dist(s.A, d.D), CD = C.dist(s.C, d.D), BD = C.dist(s.B, d.D);
  const ab = C.dist(d.a, d.b), ac = C.dist(d.a, d.c);
  const Pa = C.dist(d.a, d.pointP), Qa = C.dist(d.a, d.pointQ);
  const drawn = rp(d.center), exact = rp(d.centerExact);
  return {
    board: { ...C.VIEW },
    feet: { a: rp(d.a), b: rp(d.b), c: rp(d.c) },
    crossings: { ab: rp(d.ab), bc: rp(d.bc), ca: rp(d.ca) },
    perpendicularsFromVertices: {
      a: { through: rp(d.pa.through), other: rp(d.pa.other), foot: rp(d.pa.foot) },
      b: { through: rp(d.pb.through), other: rp(d.pb.other), foot: rp(d.pb.foot) },
      c: { through: rp(d.pc.through), other: rp(d.pc.other), foot: rp(d.pc.foot) },
    },
    perpendicularsToSides: {
      fromA: { through: rp(d.lineA.through), foot: rp(d.lineA.foot) },
      fromB: { through: rp(d.lineB.through), foot: rp(d.lineB.foot) },
      fromC: { through: rp(d.lineC.through), foot: rp(d.lineC.foot) },
    },
    center: drawn,
    centerExact: exact,
    orthopole: {
      drawn, exact,
      roundingOffset: cn(C.dist(d.center, d.centerExact)),
    },
    D: rp(d.D),
    scale: cn(C.scaleOf(s)),
    concurrencyError: sig(gap),
    perpendicularError: sig(perp),
    concurs: Number.isFinite(gap) && gap < TOL,
    rightAngles: Number.isFinite(perp) && perp < TOL,
    lengths: {
      AD: cn(AD), CD: cn(CD), BD: cn(BD),
      ab: cn(ab), ac: cn(ac), Pa: cn(Pa), Qa: cn(Qa),
    },
    ratios: {
      ADoverCD: cn(AD / CD), aboverPa: cn(ab / Pa),
      BDoverAD: cn(BD / AD), Qaoverac: cn(Qa / ac),
      CDoverBD: cn(CD / BD), acoverab: cn(ac / ab),
      QaoverPa: cn(Qa / Pa),
      residuals: { r1: sig(r.r1), r2: sig(r.r2), r3: sig(r.r3), paMinusQa: sig(r.paMinusQa) },
    },
  };
}

/** Refuse a drawing where the applet's Intersect/NearestPoint cannot work. */
function requireDrawable(C: Core, d: Figure): void {
  const points = [d.a, d.b, d.c, d.ab, d.bc, d.ca, d.D, d.pa.foot, d.pb.foot, d.pc.foot,
    d.lineA.foot, d.lineB.foot, d.lineC.foot];
  if (!points.every((p) => C.finite(p))) {
    throw new Error("this drawing is degenerate: a perpendicular has no foot or a line pair is parallel (the applet's Intersect returns NaN). Move the triangle or the line apart");
  }
}

const EXAMPLE =
  '{"A":{"x":248.62007165480668,"y":75.06395954377425},'
  + '"B":{"x":151.9534568704582,"y":338.52037429618923},'
  + '"C":{"x":397.00998667618626,"y":195.19960038074083},'
  + '"P":{"x":230,"y":20},"Q":{"x":270,"y":430}}';

export function actions(): GameActions {
  return {
    orthopole_concurrence: {
      describe:
        "Drop perpendiculars from A, B, C of a triangle to a line m = PQ (points as {x,y} or [x,y] on the applet's 500 by 450 board; omitted ones keep the opening picture), then from their feet to the opposite sides: the real core intersects those three lines and reports their largest separation as a fraction of a side, the worst cosine of the six right angles, and both the exact and whole-pixel-rounded barycentre the applet draws. They concur at the orthopole when the separation is below a millionth of a side; degenerate drawings are refused.",
      args: EXAMPLE,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const d = C.compute(s);
        requireDrawable(C, d);
        const reading = measure(C, s, d);
        return {
          triangle: { A: rp(s.A), B: rp(s.B), C: rp(s.C) },
          line: { P: rp(s.P), Q: rp(s.Q) },
          display: { showNames: s.showNames, showPerps: s.showPerps, showFeet: s.showFeet },
          ...reading,
          note:
            `The feet on m are a, b, c; the three perpendiculars to the opposite sides cross at `
            + `${JSON.stringify(reading.crossings)}, whose largest separation is ${reading.concurrencyError} `
            + `of a side, so they concur: ${reading.concurs}. The six right angles have worst |cos| `
            + `${reading.perpendicularError}. The applet marks the barycentre of the crossings rounded `
            + `to whole pixels (Java Math.round): drawn ${JSON.stringify(reading.center)} against exact `
            + `${JSON.stringify(reading.centerExact)}, a shift of ${reading.orthopole.roundingOffset} units. `
            + "This is an illustration with no win or loss.",
        };
      },
    },

    ratio_proof: {
      describe:
        "With D where the perpendicular from A to m meets BC, the article's similar triangles give AD/CD = ab/Pa, BD/AD = Qa/ac and CD/BD = ac/ab, so multiplying cancels every length but Qa/Pa and forces Pa = Qa. The real core supplies D, the feet a,b,c, the crossings P = a∩b and Q = c∩a, all six lengths, the three residuals and Pa − Qa for a concrete drawing; degenerate cases are refused.",
      args: EXAMPLE,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const d = C.compute(s);
        requireDrawable(C, d);
        const r = C.ratioErrors(s);
        if (![r.r1, r.r2, r.r3, r.paMinusQa].every(Number.isFinite)) {
          throw new Error("a length in the ratio proof is zero or undefined here; move the points apart");
        }
        const reading = measure(C, s, d);
        return {
          triangle: { A: rp(s.A), B: rp(s.B), C: rp(s.C) },
          line: { P: rp(s.P), Q: rp(s.Q) },
          feet: reading.feet,
          D: reading.D,
          crossings: reading.crossings,
          lengths: reading.lengths,
          ratios: reading.ratios,
          concurrencyError: reading.concurrencyError,
          note:
            `D is ${JSON.stringify(reading.D)}. AD/CD = ${reading.ratios.ADoverCD} against ab/Pa = `
            + `${reading.ratios.aboverPa} (difference ${reading.ratios.residuals.r1}); BD/AD = `
            + `${reading.ratios.BDoverAD} against Qa/ac = ${reading.ratios.Qaoverac} (difference `
            + `${reading.ratios.residuals.r2}); CD/BD = ${reading.ratios.CDoverBD} against ac/ab = `
            + `${reading.ratios.acoverab} (difference ${reading.ratios.residuals.r3}). Multiplying gives `
            + `Qa/Pa = ${reading.ratios.QaoverPa}, and Pa − Qa is ${reading.ratios.residuals.paMinusQa} `
            + `of a side — so P and Q are the same point, the orthopole.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Orthopole state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Orthopole position must be an object");
  const C = core();
  const home = C.start();
  const s: State = {
    A: savedPoint(C, state.A, home.A),
    B: savedPoint(C, state.B, home.B),
    C: savedPoint(C, state.C, home.C),
    P: savedPoint(C, state.P, home.P),
    Q: savedPoint(C, state.Q, home.Q),
    ...readFlags(state, home),
  };
  const d = C.compute(s);
  const reading = measure(C, s, d);
  const savedReadable =
    (["A", "B", "C", "P", "Q"] as const).every((key) => isPointLike(state[key])) &&
    (["showNames", "showPerps", "showFeet"] as const).every((key) => typeof state[key] === "boolean");
  return {
    ...state,
    stateVersion,
    savedReadable,
    page: { slug: "orthopole", applet: "Orthopole", kind: "demo" },
    saved: {
      A: rp(s.A), B: rp(s.B), C: rp(s.C), P: rp(s.P), Q: rp(s.Q),
      showNames: s.showNames, showPerps: s.showPerps, showFeet: s.showFeet,
    },
    ...reading,
    core: reading,
    result: C.result(s),
    note: !savedReadable
      ? "Some saved fields could not be read, so the opening values were substituted and the readings below come from them."
      : `Track.state saved the five draggable points A, B, C, P, Q and the three display flags. The core rebuilds the feet a, b, c, the three perpendiculars to the opposite sides and their crossings: largest separation ${reading.concurrencyError} of a side, so they concur at ${JSON.stringify(reading.center)} (exact ${JSON.stringify(reading.centerExact)}). The ratio residuals are ${JSON.stringify(reading.ratios.residuals)}, giving Pa = Qa. This is an illustration with no win or loss.`,
  };
}
