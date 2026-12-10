/*
 * run_game_logic actions and saved-position reader for Unexpected Angle
 * Bisector.
 *
 * The real core is unexpected-angle-bisector/unexpected-angle-bisector-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 400 x 250 SVG,
 * with y down. The page saves the three draggable points T (where the
 * circles touch), RBp and RSp (one point defining each circle); the core
 * rebuilds the larger circle as the outer one and the smaller as the inner
 * one, the chord of the outer circle tangent to the inner at P, and Q where
 * that chord meets the common tangent at T.
 *
 * The claim is that TP bisects angle ATB (x = y): from Q, the two tangents
 * QP and QT to the small circle are equal, and the page's angle chase —
 * stated by the core in unsigned form as TPQ = y + ATQ, BPT = TAB + x and
 * TAB + BTQ = 180 degrees — finishes it; the homothety centred at T that
 * stretches the small circle onto the big one gives the same result, since
 * it sends P to the midpoint of arc AB. Both need the circles nested, on
 * the same side of T: dragged to opposite sides, TP generally does not
 * bisect. When the chord is parallel to the common tangent there is no Q
 * and symmetry takes over. This is an illustration, so there is no win or
 * loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { T: Pt; RBp: Pt; RSp: Pt };
type Circle = { center: Pt; radius: number };
type Angles = {
  x: number; y: number; total: number; tab: number;
  btq: number | null; atq: number | null; tpq: number | null;
  ptq: number | null; bpt: number;
};
type Computed = {
  degenerate: boolean; T: Pt; P: Pt | null; A: Pt | null; B: Pt | null;
  Q: Pt | null; big: Circle | null; small: Circle | null; RB: Pt | null;
  RS: Pt | null; angles: Angles | null;
};
type Claims = {
  bisects: boolean; tangentsEqual: boolean; isosceles: boolean;
  eq1: boolean; eq2: boolean; eq3: boolean; homothetyMidpoint: boolean;
};
type Core = {
  start(options?: { points?: State }): State;
  withPoint(s: State, name: string, p: Pt): State;
  circleThrough(T: Pt, D: Pt): Circle | null;
  compute(s: State): Computed;
  nested(s: State): boolean;
  claims(s: State): Claims;
  result(s: State): null;
};

const core = (): Core =>
  cores["unexpected-angle-bisector"].UnexpectedAngleBisectorCore as unknown as Core;

const NAMES = ["T", "RBp", "RSp"] as const;
const NO_GAME = "This is an illustration, so there is no win or loss; the tracker records exploration.";

const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const deg = (r: number | null | undefined): number | null =>
  r === null || r === undefined || !Number.isFinite(r) ? null : round((r * 180) / Math.PI);
const circleOut = (c: Circle | null): { center: Pt | null; radius: number | null } | null =>
  c ? { center: pt(c.center), radius: round(c.radius) } : null;
const sumDeg = (a: number | null, b: number | null): number | null =>
  a === null || b === null ? null : round(a + b);

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** An argument point as [x, y] or { x, y }; omitted means the opening picture. */
function readArgPoint(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    for (const k of Object.keys(o)) {
      if (k !== "x" && k !== "y") throw new Error(`${label} must be [x, y] or { x, y }, got extra "${k}"`);
    }
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** A saved point exactly as the page writes it: { x, y } with finite numbers. */
function readSavedPoint(raw: unknown, label: string): Pt {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`saved point "${label}" must be { x, y } with finite numeric coordinates`);
  }
  const o = raw as Json;
  const keys = Object.keys(o);
  if (keys.length !== 2 || !("x" in o) || !("y" in o) ||
      typeof o.x !== "number" || typeof o.y !== "number" ||
      !Number.isFinite(o.x) || !Number.isFinite(o.y)) {
    throw new Error(`saved point "${label}" must be { x, y } with finite numeric coordinates`);
  }
  return { x: o.x, y: o.y };
}

/** Start at the page's opening picture and move the points that are given. */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with optional T, RBp and RSp points, each [x, y] or { x, y }');
  }
  for (const k of Object.keys(args)) {
    if (!(NAMES as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}": give only T, RBp and RSp`);
    }
  }
  let s = C.start();
  for (const name of NAMES) {
    const v = args[name];
    if (v !== undefined && v !== null) s = C.withPoint(s, name, readArgPoint(v, `argument "${name}"`, s[name]));
  }
  return s;
}

/** One compute() and one claims() call, shaped for the model. */
function reading(C: Core, s: State) {
  const m = C.compute(s);
  const cl = C.claims(s);
  const a = m.angles;
  return {
    points: { T: pt(s.T), RBp: pt(s.RBp), RSp: pt(s.RSp) },
    degenerate: m.degenerate,
    nested: C.nested(s),
    bisects: cl.bisects,
    circles: m.big && m.small ? { big: circleOut(m.big), small: circleOut(m.small) } : null,
    derivedPoints: { A: pt(m.A), B: pt(m.B), P: pt(m.P), Q: pt(m.Q) },
    anglesDegrees: a ? {
      x: deg(a.x), y: deg(a.y), total: deg(a.total), tab: deg(a.tab),
      btq: deg(a.btq), atq: deg(a.atq), tpq: deg(a.tpq), ptq: deg(a.ptq), bpt: deg(a.bpt),
    } : null,
    xMinusYDegrees: a ? round(((a.x - a.y) * 180) / Math.PI) : null,
    claims: cl,
    result: C.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

/** Require a diagram the core can draw: each circle point off T's level. */
function live(C: Core, args: Json): { s: State; r: Reading } {
  const s = buildState(C, args);
  const r = reading(C, s);
  if (r.degenerate) {
    const bad = NAMES.slice(1).filter((name) => !C.circleThrough(s.T, s[name]));
    throw new Error(
      `${bad.join(" and ")} must not be level with T or coincide with T: no circle through T has it, ` +
      "so there is no chord or angle to measure. Move the point above or below T.",
    );
  }
  return { s, r };
}

function bisectorNote(r: Reading): string {
  if (r.degenerate || !r.anglesDegrees) {
    return (
      "One circle point is level with T or coincides with it, so the core cannot build that circle " +
      "(the page says to move the point up or down); there is no chord, no angles and no bisector claim here. " +
      NO_GAME
    );
  }
  const a = r.anglesDegrees;
  const shape = r.nested
    ? "the circles are nested, both on the same side of T, so the picture is the page's stated one"
    : "the circles are not nested (a centre has crossed to the other side of T), so the page's claim need not hold";
  const verdict = r.bisects
    ? `TP bisects angle ATB: x and y are both ${a.x} degrees (difference ${r.xMinusYDegrees}).`
    : `TP does not bisect angle ATB here: x = ${a.x} degrees against y = ${a.y} degrees (difference ${r.xMinusYDegrees}).`;
  return (
    `The core rebuilds the big circle (centre ${r.circles!.big!.center!.x}, ${r.circles!.big!.center!.y}, ` +
    `radius ${r.circles!.big!.radius}) and the small one (centre ${r.circles!.small!.center!.x}, ` +
    `${r.circles!.small!.center!.y}, radius ${r.circles!.small!.radius}), with chord ends A and B, touch point P` +
    (r.derivedPoints.Q ? ` and Q = (${r.derivedPoints.Q.x}, ${r.derivedPoints.Q.y}) where the chord meets the tangent at T` : "") +
    `: ${shape}. ${verdict} ${NO_GAME}`
  );
}

function proofNote(r: Reading): string {
  const a = r.anglesDegrees!;
  if (!r.derivedPoints.Q) {
    return (
      `There is no Q: the chord is parallel to the common tangent at T, so the Q-steps (QP = QT, the isosceles ` +
      `triangle PQT and the first and third chase equalities) are not applicable and the core reports them false. ` +
      `Symmetry still gives x = y = ${a.x} degrees, and the exterior-angle step BPT = TAB + x (${a.bpt} = ${a.tab} + ${a.x}) ` +
      `and the homothety midpoint claim hold. ${NO_GAME}`
    );
  }
  return (
    `From Q the two tangents to the small circle are equal (QP = QT: ${r.claims.tangentsEqual}), so triangle PQT is ` +
    `isosceles (angles at T and P both ${a.ptq} degrees: ${r.claims.isosceles}). The core states the chase with unsigned ` +
    `angles: TPQ = y + ATQ (${a.tpq} = ${a.y} + ${a.atq}: ${r.claims.eq1}), BPT = TAB + x (${a.bpt} = ${a.tab} + ${a.x}: ` +
    `${r.claims.eq2}) and TAB + BTQ = 180 degrees (${a.tab} + ${a.btq}: ${r.claims.eq3}); read literally as unsigned angles, ` +
    `the page's directed step TPQ = y + BTQ can instead come out supplementary, which is why the core uses these forms. ` +
    `Cancelling the shared angle gives x = y = ${a.x} degrees (bisects: ${r.bisects}, nested: ${r.nested}), and the homothety ` +
    `centred at T sends P to the midpoint of arc AB (homothetyMidpoint: ${r.claims.homothetyMidpoint}). ${NO_GAME}`
  );
}

export function actions(): GameActions {
  return {
    check_bisector: {
      describe:
        "For the touching point T and the two circle-defining points RBp and RSp (each [x, y] or { x, y } in the page's 400 x 250 board, y down; omit any point for the opening picture), run the real core to rebuild the big and small circles through T, the chord ends A and B, the touch point P, Q where the chord meets the common tangent, and the angles at T in degrees. It reports whether the circles are nested and whether TP bisects angle ATB (x against y), with the core's claim verdicts; nested circles always bisect, while circles dragged to opposite sides of T need not.",
      args: '{"T":[200,40],"RBp":[118,197],"RSp":[226,122]}',
      run: (args) => {
        const C = core();
        const { r } = live(C, args);
        return { ...r, note: bisectorNote(r) };
      },
    },

    proof_steps: {
      describe:
        "For the same T, RBp and RSp, report the page's proof quantities in degrees — x, y, angle TAB and, when Q exists, TPQ, PTQ, ATQ, BTQ and BPT — together with the core's verdicts QP = QT, triangle PQT isosceles, the unsigned chase steps TPQ = y + ATQ, BPT = TAB + x and TAB + BTQ = 180 degrees, and the homothety midpoint claim. When the chord is parallel to the common tangent there is no Q, so the Q-steps are not applicable, yet TP still bisects by symmetry.",
      args: '{"T":[200,40],"RBp":[118,197],"RSp":[226,122]}',
      run: (args) => {
        const C = core();
        const { r } = live(C, args);
        const a = r.anglesDegrees!;
        return {
          points: r.points,
          nested: r.nested,
          bisects: r.bisects,
          Q: r.derivedPoints.Q,
          anglesDegrees: a,
          xMinusYDegrees: r.xMinusYDegrees,
          steps: {
            tangentsFromQ_tangentsEqual: r.claims.tangentsEqual,
            trianglePQT_isosceles: r.claims.isosceles,
            eq1: { leftDeg: a.tpq, rightDeg: sumDeg(a.y, a.atq), holds: r.claims.eq1 },
            eq2: { leftDeg: a.bpt, rightDeg: sumDeg(a.tab, a.x), holds: r.claims.eq2 },
            eq3: { sumDeg: sumDeg(a.tab, a.btq), rightDeg: 180, holds: r.claims.eq3 },
            homothetyMidpoint: r.claims.homothetyMidpoint,
          },
          claims: r.claims,
          result: r.result,
          note: proofNote(r),
        };
      },
    },
  };
}

/** Echo the three saved points, then re-measure the diagram with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Unexpected Angle Bisector state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Unexpected Angle Bisector state must be an object with T, RBp and RSp points");
  }
  const keys = Object.keys(state);
  if (keys.length !== NAMES.length || NAMES.some((n) => !(n in state))) {
    throw new Error(
      `saved Unexpected Angle Bisector state must contain exactly the points T, RBp and RSp, got ${keys.join(", ") || "nothing"}`,
    );
  }
  const C = core();
  const s: State = {
    T: readSavedPoint(state.T, "T"),
    RBp: readSavedPoint(state.RBp, "RBp"),
    RSp: readSavedPoint(state.RSp, "RSp"),
  };
  const r = reading(C, s);
  return {
    T: r.points.T,
    RBp: r.points.RBp,
    RSp: r.points.RSp,
    stateVersion,
    points: r.points,
    degenerate: r.degenerate,
    nested: r.nested,
    bisects: r.bisects,
    circles: r.circles,
    derivedPoints: r.derivedPoints,
    anglesDegrees: r.anglesDegrees,
    xMinusYDegrees: r.xMinusYDegrees,
    claims: r.claims,
    result: r.result,
    note:
      "Track.state saved only the three draggable points T, RBp and RSp in board units; the circles, chord ends A and B, touch point P and Q are rebuilt by the core. " +
      bisectorNote(r),
  };
}
