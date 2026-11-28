/*
 * run_game_logic actions and saved-position reader for Other Twins.
 *
 * The real core is other-twins/other-twins-core.js, copied into
 * src/generated/cores/ at build time. It derives every circle from the three
 * x coordinates of A, C and B on the arbelos baseline: the two equal
 * Archimedes twins, the circle on diameter CD (Book of Lemmas, Proposition 4)
 * and the smallest circle enclosing the twins. The page's claims, the
 * original applet's doubled-radius bug and the check script live in
 * porting/check-other-twins.mjs. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { ax: number; bx: number; cx: number };
type Circle = { center: Pt; radius: number; diameterEnds?: Pt[] };
type Geometry = {
  a: number; b: number; r1: number; r2: number; r: number; t: number;
  A: Pt; B: Pt; C: Pt; D: Pt; O: Pt; O1: Pt; O2: Pt;
  leftTwin: Circle; rightTwin: Circle; enclosing: Circle; brother: Circle;
  height: number; arbelosArea: number; brotherArea: number;
  enclosingArea: number; twinArea: number;
};
type Core = {
  GAP: number; START_AX: number; START_BX: number; START_CX: number;
  start(options?: Partial<Line>): Line;
  setPoint(state: Line, name: string, x: number): Line;
  eligible(state: Line, name: string, x: number): boolean;
  geometry(state: Line): Geometry;
  position(state: Line): Json;
};

const core = (): Core =>
  cores["other-twins"].OtherTwinsCore as unknown as Core;

const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const near = (x: number, y: number, tol = 1e-6): boolean =>
  Math.abs(x - y) <= tol * Math.max(1, Math.abs(x), Math.abs(y));
const rnd = (v: number): number => Number(v.toFixed(6));

/** Validate the three baseline x's through the core's own clamping. */
function readLine(args: Json, C: Core): Line {
  return C.start({
    ax: num(args, "ax", C.START_AX),
    bx: num(args, "bx", C.START_BX),
    cx: num(args, "cx", C.START_CX),
  });
}

/** A point saved by Track.state, or null when it is absent or malformed. */
function savedPoint(value: unknown): Pt | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const p = value as Json;
  if (!Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) return null;
  return { x: Number(p.x), y: Number(p.y) };
}

const savedNum = (value: unknown): number | null => {
  if (value === undefined || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const invalid = (line: Line, C: Core) => ({
  valid: false, ax: line.ax, bx: line.bx, cx: line.cx,
  note: `C must sit strictly between A and B with the applet's ${C.GAP}-unit gaps; move the points apart to draw an arbelos.`,
});

export function actions(): GameActions {
  return {
    enclosing_equals_brother: {
      describe:
        "For the arbelos on AB with join C, measure the two equal Archimedes twins (radius t = r1*r2/(r1+r2)) and check the page's headline: with d the distance between the twin centres, the smallest circle enclosing them has radius t + d/2 = sqrt(r1*r2) = CD/2, exactly the radius of the circle on diameter CD. The equal circles sit at different centres (equal means size, not position), and the original Java applet built its big circle with radius |AB| instead of |AB|/2, making its four computed circles at least 8/3 times too big and the equality fail; these numbers follow the page's geometry.",
      args: '{ "ax": 84, "bx": 420, "cx": 318 }',
      run: (args) => {
        const C = core();
        const line = readLine(args, C);
        const g = C.geometry(line);
        if (g.a <= 0 || g.b <= 0) return invalid(line, C);
        const d = dist(g.leftTwin.center, g.rightTwin.center);
        const centerGap = dist(g.enclosing.center, g.brother.center);
        const tPlusHalfD = g.t + d / 2;
        const root = Math.sqrt(g.r1 * g.r2);
        const halfCD = g.height / 2;
        const equalRadii = near(g.enclosing.radius, g.brother.radius, 1e-9);
        return {
          valid: true,
          ax: line.ax, bx: line.bx, cx: line.cx,
          A: g.A, C: g.C, B: g.B, D: g.D,
          r1: rnd(g.r1), r2: rnd(g.r2), r: rnd(g.r),
          twinRadius: rnd(g.t),
          twinCenters: { left: g.leftTwin.center, right: g.rightTwin.center },
          twinCenterSeparation: rnd(d),
          tPlusHalfD: rnd(tPlusHalfD),
          sqrt_r1r2: rnd(root),
          CD: rnd(g.height), halfCD: rnd(halfCD),
          brother: {
            radius: rnd(g.brother.radius), center: g.brother.center,
            diameterEnds: g.brother.diameterEnds,
          },
          enclosing: {
            radius: rnd(g.enclosing.radius), center: g.enclosing.center,
            diameterEnds: g.enclosing.diameterEnds,
          },
          equalRadii: Boolean(equalRadii),
          centersDiffer: centerGap > 1e-6,
          centerDistance: rnd(centerGap),
          areas: {
            arbelos: rnd(g.arbelosArea), circleOnCD: rnd(g.brotherArea),
            enclosing: rnd(g.enclosingArea),
          },
          note: equalRadii
            ? `The enclosing circle and the circle on CD both have radius ${rnd(g.brother.radius)} = t + d/2 = sqrt(r1*r2) = CD/2, but their centres are ${rnd(centerGap)} apart: the claim is about size, not place. The applet's BigCircle used radius |AB| = 2r, so its computed circles were at least 8/3 times too big; the page's geometry gives this equality.`
            : "The enclosing circle and the circle on CD do not have equal radii here; drag C back between A and B and try again.",
        };
      },
    },
    arbelos_and_twins: {
      describe:
        "For the arbelos on AB with join C, report Archimedes' two equal twins (each tangent to the upright CD, its small arc and the big arc, with radius r1*r2/(r1+r2) where r1 = AC/2 and r2 = CB/2), the upright CD = sqrt(AC*CB), and Book of Lemmas Proposition 4: the arbelos area equals the area of the circle on diameter CD, both pi*r1*r2. Reports each radius and area so the identities can be checked at the chosen position.",
      args: '{ "ax": 84, "bx": 420, "cx": 318 }',
      run: (args) => {
        const C = core();
        const line = readLine(args, C);
        const g = C.geometry(line);
        if (g.a <= 0 || g.b <= 0) return invalid(line, C);
        const twinsEqual = near(g.leftTwin.radius, g.rightTwin.radius, 1e-9);
        const prop4 = near(g.arbelosArea, g.brotherArea, 1e-9);
        return {
          valid: true,
          ax: line.ax, bx: line.bx, cx: line.cx,
          A: g.A, B: g.B, C: g.C, D: g.D,
          r1: rnd(g.r1), r2: rnd(g.r2), r: rnd(g.r),
          AC: rnd(g.a), CB: rnd(g.b),
          twinRadius: rnd(g.t), twinsEqual: Boolean(twinsEqual),
          twinCenters: { left: g.leftTwin.center, right: g.rightTwin.center },
          CD: rnd(g.height), CDfromSqrt: rnd(Math.sqrt(g.a * g.b)),
          circleOnCD: { radius: rnd(g.brother.radius), center: g.brother.center },
          areas: {
            arbelos: rnd(g.arbelosArea), circleOnCD: rnd(g.brotherArea),
            pi_r1r2: rnd(Math.PI * g.r1 * g.r2),
          },
          proposition4Holds: Boolean(prop4),
          note: `Both twins have radius ${rnd(g.t)} = r1*r2/(r1+r2) and touch CD, their small arc and the big arc. CD = sqrt(AC*CB) = ${rnd(g.height)}, and the arbelos and the circle on CD both have area ${rnd(g.brotherArea)} = pi*r1*r2, as Proposition 4 says.`,
        };
      },
    },
  };
}

/** Echo the saved fields and add what the core derives from the three x's. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const A = savedPoint(state.A);
  const Cc = savedPoint(state.C);
  const B = savedPoint(state.B);
  const line = C.start({
    ax: A ? A.x : C.START_AX,
    cx: Cc ? Cc.x : C.START_CX,
    bx: B ? B.x : C.START_BX,
  });
  const g = C.geometry(line);
  const read = C.position(line);
  const d = dist(g.leftTwin.center, g.rightTwin.center);
  const centerGap = dist(g.enclosing.center, g.brother.center);
  const radiiMatch = near(Number(read.enclosingRadius), Number(read.brotherRadius), 1e-6);
  return {
    stateVersion,
    A, C: Cc, B,
    r1: savedNum(state.r1), r2: savedNum(state.r2), r: savedNum(state.r),
    twinRadius: savedNum(state.twinRadius),
    brotherRadius: savedNum(state.brotherRadius),
    enclosingRadius: savedNum(state.enclosingRadius),
    arbelosArea: savedNum(state.arbelosArea),
    brotherArea: savedNum(state.brotherArea),
    coreReading: {
      r1: read.r1, r2: read.r2, r: read.r,
      twinRadius: read.twinRadius,
      brotherRadius: read.brotherRadius,
      enclosingRadius: read.enclosingRadius,
      arbelosArea: read.arbelosArea,
      brotherArea: read.brotherArea,
    },
    twinCenterSeparation: rnd(d),
    tPlusHalfD: rnd(g.t + d / 2),
    sqrt_r1r2: rnd(Math.sqrt(Math.max(0, g.r1 * g.r2))),
    CD: rnd(g.height), halfCD: rnd(g.height / 2),
    equalRadii: Boolean(radiiMatch),
    centersDiffer: centerGap > 1e-6,
    centerDistance: rnd(centerGap),
    note: radiiMatch
      ? `At this saved position the enclosing circle and the circle on CD both have radius ${read.brotherRadius} = t + d/2 = sqrt(r1*r2) = CD/2, but their centres differ, so the equality is of size, not position.`
      : "The saved arbelos is collapsed or the numbers do not match the core; drag C between A and B and try again.",
  };
}
