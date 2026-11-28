/*
 * run_game_logic actions and saved-position reader for Nagel Point.
 *
 * The real core is nagel-point/nagel-point-core.js, copied verbatim into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 400 x 300 view, y down.
 *
 * Let D, E, F be where the excircles opposite A, B, C touch BC, CA, AB. The
 * page's claim is that AD, BE, CF concur at one point M, the Nagel point, with
 * barycentrics (s-a : s-b : s-c). The proof uses equal tangents: on the
 * C-excircle AF = AT and BF = BU and CT = CU, so AF = s-b, BF = s-a and
 * b + AF = a + BF = s; the six tangent lengths give Ceva's product
 * (AE/CE)(CD/BD)(BF/AF) = 1, hence concurrence.
 *
 * This is the Nagel *Point* page: one concurrence point of three cevians. It is
 * not the Nagel *Line* page, where the incenter, centroid, Spieker center and
 * Nagel point are collinear. This is a demonstration, so there is no win or
 * loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = {
  width: number; height: number;
  A: Point; B: Point; C: Point;
  showNames: boolean; showHint: boolean;
};
type Circle = { center: Point; foot: Point; radius: number };
type Bary = { u: number; v: number; w: number };
type Geometry = {
  A: Point; B: Point; C: Point; D: Point; E: Point; F: Point; M: Point;
  P: Point; Q: Point; R: Point; S: Point; T: Point; U: Point;
  circleA: Circle; circleB: Circle; circleC: Circle; excircles: Circle[];
  sides: { a: number; b: number; c: number; s: number };
  area: number; valid: boolean;
};
type Claims = {
  valid: boolean; AT_AF: boolean; BU_BF: boolean; CT_CU: boolean;
  splitter: boolean; lengths: boolean; ceva: boolean; concurrence: boolean;
  nagel: boolean; nagelCoords: boolean; contacts: boolean; otherTangents: boolean;
  all: boolean;
};
interface Core {
  WIDTH: number; HEIGHT: number; GAP: number; ANGLE: number;
  DEFAULT_SHOW_NAMES: boolean; DEFAULT_SHOW_HINT: boolean;
  start(options?: Json): State;
  reset(state: State, options?: Json): State;
  withPoint(state: State, name: string, p: Point): State;
  withOption(state: State, name: string, value: boolean): State;
  compute(state: State): Geometry;
  claims(state: State, tol?: number): Claims | null;
  add(p: Point, q: Point): Point;
  sub(p: Point, q: Point): Point;
  cross(p: Point, q: Point): number;
  dist(p: Point, q: Point): number;
  bary(a: Point, b: Point, c: Point, u: number, v: number, w: number): Point;
  baryCoords(p: Point, a: Point, b: Point, c: Point): Bary | null;
  onLine(p: Point, q: Point, r: Point, tol: number, size: number): boolean;
}

const core = (): Core => cores["nagel-point"].NagelPointCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const cb = (b: Bary | null): Bary | null =>
  b && Number.isFinite(b.u) && Number.isFinite(b.v) && Number.isFinite(b.w)
    ? { u: r6(b.u), v: r6(b.v), w: r6(b.w) }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const DISTINCTION_NOTE =
  "This is the Nagel Point page: the three cevians AD, BE and CF to the excircle touches meet at one point M. " +
  "It is not the Nagel Line page, where the incenter, centroid, Spieker center and Nagel point lie on one line. " +
  "This is an illustration, so there is no win or loss.";

/** The position saved by the live page in porting/live-fixtures/nagel-point.json. */
const FIXTURE = {
  width: 400, height: 300,
  A: { x: 164, y: 250 }, B: { x: 280, y: 250 },
  C: { x: 240, y: 75.71796769724492 },
  showNames: true, showHint: false,
};
const EXAMPLE_ARGS =
  '{"A":[164,250],"B":[280,250],"C":[240,75.71796769724492]}';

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
  } else if (isPlain(raw)) {
    [x, y] = [Number(raw.x), Number(raw.y)];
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

/**
 * A real core state: the board size and the two switches come from the applet
 * defaults, and supplied corners are applied as drags of A, B or C.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error("arguments must be an object with A, B and C points");
  }
  const seed = C.start({});
  let s = C.start({
    width: dimension(args, "width", seed.width),
    height: dimension(args, "height", seed.height),
    showNames: flag(args, "showNames", seed.showNames),
    showHint: flag(args, "showHint", seed.showHint),
  });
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
      "usable excircle: the applet hides its construction for a flat triangle",
    );
  }
  return { g, cl };
}

/** Perpendicular distance from p to the infinite line qr (board units). */
function lineMiss(C: Core, p: Point, q: Point, r: Point): number {
  const len = C.dist(q, r);
  return len > 0 ? Math.abs(C.cross(C.sub(p, q), C.sub(r, q))) / len : NaN;
}

/** The whole construction, measured by the same core the page draws with. */
function reading(C: Core, s: State, g: Geometry, cl: Claims) {
  const { A, B, C: Cc, D, E, F, M, P, Q, R, S, T, U } = g;
  const { a, b, c, s: semi } = g.sides;
  const size = Math.max(a, b, c);
  const tol = 1e-6 * size; // the core's own default tolerance
  const d = (p: Point, q: Point): number => C.dist(p, q);
  const close = (x: number, y: number): boolean => Math.abs(x - y) <= tol;

  /* M is the Nagel point (s-a : s-b : s-c); bary() gives its predicted spot. */
  const nagelFormula = C.bary(A, B, Cc, semi - a, semi - b, semi - c);
  const coords = C.baryCoords(M, A, B, Cc);

  /* AD, BE, CF, with how far M is from each cevian's infinite line. */
  const cevians = [
    { name: "AD", from: A, to: D, description: "A to the A-excircle touch on BC" },
    { name: "BE", from: B, to: E, description: "B to the B-excircle touch on CA" },
    { name: "CF", from: Cc, to: F, description: "C to the C-excircle touch on AB" },
  ].map((l) => {
    const miss = lineMiss(C, M, l.from, l.to);
    return {
      name: l.name, description: l.description,
      from: pt(l.from), to: pt(l.to),
      missFromM: sig(miss), throughM: miss <= tol,
    };
  });

  /* The three excircle contacts D, E, F and the circles they belong to. */
  const excircleTouches = [
    { vertex: "A", side: "BC", touch: D, circle: g.circleA },
    { vertex: "B", side: "CA", touch: E, circle: g.circleB },
    { vertex: "C", side: "AB", touch: F, circle: g.circleC },
  ].map((t) => ({
    vertex: t.vertex, side: t.side,
    contact: pt(t.touch), excenter: pt(t.circle.center), exfoot: pt(t.circle.foot),
    radius: r6(t.circle.radius),
    isContact: d(t.touch, t.circle.foot) <= tol,
  }));

  /* The equal tangents from each corner to the C-excircle, on AB, CA, CB. */
  const equalTangents = [
    { pair: "AF = AT", from: "A", first: d(A, F), second: d(A, T), formula: semi - b, holds: cl.AT_AF },
    { pair: "BF = BU", from: "B", first: d(B, F), second: d(B, U), formula: semi - a, holds: cl.BU_BF },
    { pair: "CT = CU", from: "C", first: d(Cc, T), second: d(Cc, U), formula: semi, holds: cl.CT_CU },
  ].map((t) => ({
    pair: t.pair, from: t.from,
    lengths: [r6(t.first), r6(t.second)], expected: r6(t.formula),
    difference: sig(Math.abs(t.first - t.second)),
    equal: close(t.first, t.second) && t.holds,
    atExpectedLength: close(t.first, t.formula) && close(t.second, t.formula),
  }));

  /* All six tangent lengths the page's proof uses, against s-a, s-b, s-c. */
  const tangentLengths = [
    { segment: "AF", length: d(A, F), formula: semi - b },
    { segment: "BF", length: d(B, F), formula: semi - a },
    { segment: "AE", length: d(A, E), formula: semi - c },
    { segment: "CE", length: d(Cc, E), formula: semi - a },
    { segment: "CD", length: d(Cc, D), formula: semi - b },
    { segment: "BD", length: d(B, D), formula: semi - c },
  ].map((t) => ({
    segment: t.segment, length: r6(t.length), formula: r6(t.formula),
    residual: sig(t.length - t.formula), matches: close(t.length, t.formula),
  }));

  /* The perimeter split: b + AF = a + BF = s. */
  const splitter = {
    bPlusAF: r6(b + d(A, F)), aPlusBF: r6(a + d(B, F)), semiperimeter: r6(semi),
    holds: cl.splitter && close(b + d(A, F), semi) && close(a + d(B, F), semi),
  };

  /* Ceva's product with directed-style side ratios, all measured by the core. */
  const rAE = d(A, E) / d(Cc, E);
  const rCD = d(Cc, D) / d(B, D);
  const rBF = d(B, F) / d(A, F);
  const ceva = {
    AE_over_CE: r6(rAE), CD_over_BD: r6(rCD), BF_over_AF: r6(rBF),
    product: r6(rAE * rCD * rBF), residual: sig(rAE * rCD * rBF - 1),
    holds: cl.ceva && close(rAE * rCD * rBF, 1),
  };

  /* The other six touch points P, Q, R, S, T, U on the extended side lines. */
  const otherTangents = [
    { name: "P", point: P, line: "AB" }, { name: "Q", point: Q, line: "CA" },
    { name: "R", point: R, line: "BC" }, { name: "S", point: S, line: "BA" },
    { name: "T", point: T, line: "CA" }, { name: "U", point: U, line: "CB" },
  ].map((o) => ({ name: o.name, point: pt(o.point), line: o.line }));

  const claimRows: Array<{ claim: string; holds: boolean }> = [
    { claim: "AF = AT (equal tangents from A)", holds: cl.AT_AF },
    { claim: "BF = BU (equal tangents from B)", holds: cl.BU_BF },
    { claim: "CT = CU (equal tangents from C)", holds: cl.CT_CU },
    { claim: "b + AF = a + BF = s", holds: cl.splitter },
    { claim: "the six tangent lengths equal s-a, s-b, s-c", holds: cl.lengths },
    { claim: "(AE/CE)(CD/BD)(BF/AF) = 1 (Ceva)", holds: cl.ceva },
    { claim: "AD, BE, CF concur at M", holds: cl.concurrence },
    { claim: "M is the Nagel point (s-a : s-b : s-c)", holds: cl.nagel },
    { claim: "M's barycentrics are proportional to (s-a : s-b : s-c)", holds: cl.nagelCoords },
    { claim: "D, E, F are the excircle contacts on BC, CA, AB", holds: cl.contacts },
    { claim: "P, Q, R, S, T, U are the other tangencies", holds: cl.otherTangents },
  ];

  return {
    board: { width: s.width, height: s.height },
    options: { showNames: s.showNames, showHint: s.showHint },
    triangle: { A: pt(A), B: pt(B), C: pt(Cc) },
    sides: { a_BC: r6(a), b_CA: r6(b), c_AB: r6(c), semiperimeter: r6(semi) },
    area: r6(g.area),
    excircleTouches,
    cevians,
    nagel: {
      point: pt(M),
      barycentrics: cb(coords),
      expectedBarycentrics: { A: r6(semi - a), B: r6(semi - b), C: r6(semi - c) },
      formulaPoint: pt(nagelFormula),
      formulaMiss: sig(d(M, nagelFormula)),
      allThroughM: cl.concurrence && cevians.every((l) => l.throughM),
    },
    equalTangents,
    tangentLengths,
    splitter,
    ceva,
    otherTangents,
    claims: claimRows,
    claimsPassed: claimRows.filter((r) => r.holds).length,
    claimCount: claimRows.length,
    tolerance: sig(tol),
    allClaimsHold: cl.all,
  };
}

export function actions(): GameActions {
  return {
    excircle_cevians: {
      describe:
        "For triangle ABC (corners as [x, y] or { x, y } in the page's 400 x 300 board, y down; omit a corner for the opening picture), run the real Nagel Point core. It finds D, E, F where the excircles opposite A, B, C touch BC, CA, AB, draws the cevians AD, BE, CF and reports their common point M with its barycentric coordinates checked against (s-a : s-b : s-c) and against the core's own formula point. Also reports the three excircle centres/radii, the side lengths and semiperimeter, how far M is from each cevian line, and every claim the core checks. Optional width, height, showNames and showHint mirror the page's board and checkboxes; a flat triangle is refused. This is the concurrence point, not the Nagel line, and there is no win or loss.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const { g, cl } = requireDrawing(C, s);
        const r = reading(C, s, g, cl);
        const m = r.nagel.point!;
        return {
          board: r.board,
          triangle: r.triangle,
          sides: r.sides,
          area: r.area,
          excircleTouches: r.excircleTouches,
          cevians: r.cevians,
          nagel: r.nagel,
          claimsPassed: r.claimsPassed,
          claimCount: r.claimCount,
          allClaimsHold: r.allClaimsHold,
          note:
            `D, E and F are the three excircle touches; AD, BE and CF pass through ` +
            `M = (${m.x}, ${m.y}), which sits ${r.nagel.formulaMiss} board units from the core's ` +
            `Nagel point (s-a : s-b : s-c) and ${r.cevians.every((l) => l.throughM) ? "on all three cevians" : "not on all three cevians"}. ` +
            `${r.claimsPassed} of ${r.claimCount} core claims hold. ` + DISTINCTION_NOTE,
        };
      },
    },

    tangent_lengths_ceva: {
      describe:
        "For the same triangle (arguments as in excircle_cevians), run the real core and report the equal-tangent proof of concurrence: the pairs AF = AT, BF = BU, CT = CU from the C-excircle, the six tangent lengths against s-a, s-b and s-c, the perimeter split b + AF = a + BF = s, and Ceva's product (AE/CE)(CD/BD)(BF/AF) checked against 1. Also lists the other six touch points P, Q, R, S, T, U and all core claim results. Ceva's product being 1 is exactly why AD, BE and CF meet at the Nagel point. This is the Nagel Point page, not the Nagel Line page; there is no win or loss.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const { g, cl } = requireDrawing(C, s);
        const r = reading(C, s, g, cl);
        return {
          board: r.board,
          triangle: r.triangle,
          sides: r.sides,
          equalTangents: r.equalTangents,
          tangentLengths: r.tangentLengths,
          splitter: r.splitter,
          ceva: r.ceva,
          otherTangents: r.otherTangents,
          claims: r.claims,
          claimsPassed: r.claimsPassed,
          claimCount: r.claimCount,
          allClaimsHold: r.allClaimsHold,
          note:
            `With a = ${r.sides.a_BC}, b = ${r.sides.b_CA}, c = ${r.sides.c_AB} and s = ${r.sides.semiperimeter}, ` +
            `AF = AT = ${r.equalTangents[0].expected}, BF = BU = ${r.equalTangents[1].expected} and ` +
            `CT = CU = ${r.equalTangents[2].expected}, so b + AF = a + BF = s. ` +
            `Ceva's product is ${r.ceva.product} (residual ${r.ceva.residual}), so AD, BE and CF concur at M. ` +
            `${r.claimsPassed} of ${r.claimCount} core claims hold. ` + DISTINCTION_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Nagel Point state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Nagel Point position must be an object");
  }
  const C = core();
  let s: State;
  let savedReadable = true;
  try {
    s = buildState(C, state);
  } catch {
    savedReadable = false;
    s = C.start({
      width: FIXTURE.width, height: FIXTURE.height,
      showNames: FIXTURE.showNames, showHint: FIXTURE.showHint,
    });
    s = C.withPoint(C.withPoint(C.withPoint(s, "A", FIXTURE.A), "B", FIXTURE.B), "C", FIXTURE.C);
  }
  const saved = {
    width: s.width, height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    showNames: s.showNames, showHint: s.showHint,
  };
  const common = {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    isIllustration: true,
  };
  const g = C.compute(s);
  const cl = C.claims(s);
  if (!g.valid || !cl) {
    return {
      ...common,
      valid: false,
      drawingPossible: false,
      note:
        (!savedReadable
          ? "Some saved fields could not be read, so the live page's saved triangle was reconstructed. "
          : "Track.state saved the three draggable corners, the board size and the names/hint switches, but those corners are flat or nearly so: the core has no usable excircles here. ") +
        DISTINCTION_NOTE,
    };
  }
  const r = reading(C, s, g, cl);
  return {
    ...common,
    valid: true,
    drawingPossible: true,
    triangle: r.triangle,
    sides: r.sides,
    excircleTouchPoints: r.excircleTouches.map((t) => ({ vertex: t.vertex, side: t.side, contact: t.contact })),
    nagelPoint: r.nagel.point,
    ceviansThroughM: r.nagel.allThroughM,
    cevaProduct: r.ceva.product,
    allClaimsHold: r.allClaimsHold,
    reading: r,
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below comes from the live page's saved triangle. "
        : "Track.state saved the three draggable corners A, B, C, the 400 x 300 board size and the names/hint switches; the core rebuilds the excircles, their touch points D, E, F, the cevians and the Nagel point from them. ") +
      `AD, BE and CF meet at M = ${JSON.stringify(r.nagel.point)} with Ceva's product ${r.ceva.product}; ` +
      `${r.claimsPassed} of ${r.claimCount} core claims hold. ` + DISTINCTION_NOTE,
  };
}
