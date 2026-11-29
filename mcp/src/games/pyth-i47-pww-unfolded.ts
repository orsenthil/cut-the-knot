/*
 * run_game_logic actions and saved-position reader for Shearing and
 * Translation in Pythagorean Pants, the unfolded Proof 69 applet.
 *
 * The real core is pyth-i47-pww-unfolded/pyth-i47-pww-unfolded-core.js, copied
 * into src/generated/cores/ at build time. A right triangle ABC has its
 * hypotenuse AB horizontal and its right angle at C; the two leg squares are
 * drawn unfolded around it. Pressing Move walks through four phases: leg
 * squares -> parallelograms -> rectangles inside the hypotenuse square and
 * back, each a shear that keeps the area (Euclid I.35), so a² + b² = c².
 * Unlike Proof 69 the outward slides take 21 thread ticks and the inward ones
 * 41, and As/Bs are true intersections that land on Ap/Bp. Every number below
 * is measured by the core; position() reads the page's own Track.state payload.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Quad = Pt[];
type State = {
  A: Pt; B: Pt; C: Pt; angle: number;
  step: number; istep: number; mstep: number;
  moveIn: boolean; up: boolean;
  anim: { from: Quad[]; to: Quad[] } | null;
  showNames: boolean; lastDrag: string | null;
  explored: boolean; roundTrips: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; Ap: Pt; Bp: Pt; Aq: Pt; Bq: Pt; Cp: Pt; Cq: Pt;
  M: Pt; Mp: Pt; Mq: Pt; As: Pt; Bs: Pt;
  noDraw: boolean; midValid: boolean;
  outer: Quad[]; mid: Quad[]; innerSlide: Quad[]; innerRest: Quad[];
  squares: Quad[]; unfold: Quad[]; guides: Quad[]; dotNames: string[];
  triangle: Pt[];
  area: {
    hyp: number; legB: number; legA: number;
    midB: number; midA: number; rectB: number; rectA: number;
  };
};
type Core = {
  WIDTH: number; HEIGHT: number; ANGLE_A: number; QUARTER: number;
  OUT_TICKS: number; IN_TICKS: number; EDGE: number;
  start(options?: Json): State;
  reset(state: State): State;
  compute(state: State): Geometry;
  shapes(state: State): Quad[];
  busy(state: State): boolean;
  move(state: State, action: Json): State;
  result(state: State): string | null;
  describe(state: State): string;
  rotate(p: Pt, q: Pt, angle: number, flag: number): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  orientation(a: Pt, b: Pt, c: Pt): number;
  computeAngle(a: Pt, b: Pt, c: Pt): number;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt;
  computeC(a: Pt, b: Pt, angle: number): Pt;
  area(points: Pt[]): number;
  finite(p: Pt | null | undefined): boolean;
  copy(p: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  clamp(v: number, lo: number, hi: number): number;
};

const core = (): Core =>
  cores["pyth-i47-pww-unfolded"].PythI47PWWUnfoldedCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const near = (a: number, b: number, tol = 1e-8): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < tol;
const relNear = (a: number, b: number, scale = 1): boolean => near(a, b, 1e-6 * Math.max(1, scale));

/** A point as { x, y } or [x, y], with finite coordinates. */
function asPoint(v: unknown, where: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${where} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}
const pointArg = (args: Json, key: string): Pt => asPoint(args[key], `argument "${key}"`);

/** Finite numbers and booleans only; a boolean is not a number here. */
function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}
function intArg(args: Json, key: string, lo: number, hi: number, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${n}`);
  }
  return n;
}

/** The core's opening picture, with any requested corners or angle filled in. */
function picture(C: Core, args: Json, where: string): { s: State; g: Geometry } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const s = C.start();
  const hasPoint = args.A != null || args.B != null || args.C != null;
  if (args.A != null) s.A = pointArg(args, "A");
  if (args.B != null) s.B = pointArg(args, "B");
  if (args.C != null) s.C = pointArg(args, "C");
  if (args.angle != null) {
    s.angle = numArg(args, "angle");
    if (s.angle <= 0 || s.angle >= Math.PI) {
      throw new Error(`argument "angle" must be between 0 and pi radians, got ${s.angle}`);
    }
  }
  // The applet rebuilds C from the angle only when A or B is dragged; a
  // caller-supplied C stays where it was, just as on the page.
  if (args.C == null && (hasPoint || args.angle != null)) {
    const c = C.computeC(s.A, s.B, s.angle);
    if (!C.finite(c)) throw new Error(`${where}: those corners give no right triangle`);
    s.C = c;
  }
  const g = C.compute(s);
  if (g.noDraw || !g.midValid || !C.finite(g.C) || !C.finite(g.Mq) ||
      !C.finite(g.As) || !C.finite(g.Bs)) {
    throw new Error(`${where}: the far edges are parallel here, so the unfolded slide cannot be drawn; move a corner`);
  }
  for (const v of Object.values(g.area)) {
    if (!Number.isFinite(v)) throw new Error(`${where}: the core measured an undefined area`);
  }
  return { s, g };
}

/** What every action and position() says about one real picture. */
function reading(C: Core, s: State, g: Geometry) {
  const angleC = C.computeAngle(s.C, s.A, s.B);
  const scale = Math.max(1, C.dist(s.A, s.B));
  return {
    board: {
      width: C.WIDTH, height: C.HEIGHT,
      openingAngleDeg: r6((C.ANGLE_A * 180) / Math.PI),
      outwardTicks: C.OUT_TICKS + 1, inwardTicks: C.IN_TICKS + 1,
    },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      AB: r6(C.dist(s.A, s.B)), AC: r6(C.dist(s.A, s.C)), BC: r6(C.dist(s.B, s.C)),
      angleA: r6(C.computeAngle(s.A, s.C, s.B)),
      angleB: r6(C.computeAngle(s.B, s.A, s.C)),
      angleC: sig(angleC),
      rightAngleAtC: near(angleC, Math.PI / 2),
    },
    areas: {
      hyp: r6(g.area.hyp), legB: r6(g.area.legB), legA: r6(g.area.legA),
      parallelogramB: r6(g.area.midB), parallelogramA: r6(g.area.midA),
      rectangleB: r6(g.area.rectB), rectangleA: r6(g.area.rectA),
    },
    unfolded: {
      Mq: pt(g.Mq), As: pt(g.As), Bs: pt(g.Bs), Ap: pt(g.Ap), Bp: pt(g.Bp),
      asMeetsAp: relNear(C.dist(g.As, g.Ap), 0, scale),
      bsMeetsBp: relNear(C.dist(g.Bs, g.Bp), 0, scale),
    },
    phase: s.step,
    busy: C.busy(s),
    status: C.describe(s),
    result: C.result(s),
  };
}

const SHEAR_NOTE =
  "Euclid I.35 says parallelograms on the same base and between the same parallels have equal area. Each colored shape keeps its leg as base while its far edge slides along a parallel line: unfolded square, parallelogram and final rectangle therefore have the same area. The core measures all three on each leg; the yellow shape stands on BC and the pink one on AC.";

const PYTH_NOTE =
  "The two rectangles inside the square on AB have the areas of the two leg squares, so together they fill c²: a² + b² = c². The core's computeC builds the right triangle at the same angle at A on the page's board; the sweep changes that angle to check the identity away from the saved picture too.";

const CYCLE_NOTE =
  "The panel alternates Step1 and Step2 with its Up flag; Step2 flips MoveIn and the four presses return the pieces to the unfolded leg squares. This applet's thread runs 21 ticks on the outward slides (MStep = 20) and 41 on the inward ones (MStep = 40), and a second press is ignored until it finishes.";

/** Example: the saved position from porting/live-fixtures/pyth-i47-pww-unfolded.json. */
const SAVED_ARGS =
  '{"A":[184,200],"B":[270,200],' +
  '"C":[248.50000000000003,162.7609076372692],"angle":0.5235987755982988}';

export function actions(): GameActions {
  return {
    euclid_i35_areas: {
      describe:
        "Rebuild the unfolded right triangle and measure its two leg squares, the intermediate parallelograms and the final rectangles with the real core (Euclid I.35). Optional A, B, C are { x, y } or [x, y] on the 450 x 400 board and angle is in radians; a changed corner or angle without a new C rebuilds C at a right angle. Returns each leg's three areas against the square of its side, whether As and Bs land on Ap and Bp, and whether the two rectangles fill the hypotenuse square.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g } = picture(C, args, "argument");
        const legs = [
          {
            leg: "BC", color: "yellow", side: r6(C.dist(s.B, s.C)),
            squareOfSide: r6(C.sqDist(s.B, s.C)),
            square: r6(g.area.legB), parallelogram: r6(g.area.midB), rectangle: r6(g.area.rectB),
            squareMinusParallelogram: r6(g.area.legB - g.area.midB),
            parallelogramMinusRectangle: r6(g.area.midB - g.area.rectB),
          },
          {
            leg: "AC", color: "pink", side: r6(C.dist(s.A, s.C)),
            squareOfSide: r6(C.sqDist(s.A, s.C)),
            square: r6(g.area.legA), parallelogram: r6(g.area.midA), rectangle: r6(g.area.rectA),
            squareMinusParallelogram: r6(g.area.legA - g.area.midA),
            parallelogramMinusRectangle: r6(g.area.midA - g.area.rectA),
          },
        ];
        const together = g.area.rectB + g.area.rectA;
        return {
          ...reading(C, s, g),
          shears: {
            legs,
            allEqualArea: legs.every((l) =>
              relNear(l.square, l.parallelogram, g.area.legA + g.area.legB) &&
              relNear(l.parallelogram, l.rectangle, g.area.legA + g.area.legB)),
            rectanglesTogether: r6(together),
            hypSquare: r6(g.area.hyp),
            fillsHypSquare: relNear(together, g.area.hyp, g.area.hyp),
          },
          tolerance: 1e-6,
          note: SHEAR_NOTE,
        };
      },
    },

    pythagoras_check: {
      describe:
        "Sample right triangles by changing the angle at A on the page's board (default 8 angles from about 7 to 83 degrees; samples must be 2 to 60) and verify a² + b² = c² with the real core's computed triangle and rectangles. Returns every angle's squared legs, hypotenuse and rectangle sum with their errors, plus the worst error and how many samples hold.",
      args: '{"samples":8}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const samples = intArg(args, "samples", 2, 60, 8);
        const rows = [];
        let worstAbsolute = 0;
        let worstRelative = 0;
        let held = 0;
        for (let i = 0; i < samples; i++) {
          const angle = 0.12 + (i * (1.45 - 0.12)) / (samples - 1);
          const s = C.start();
          s.angle = angle;
          s.C = C.computeC(s.A, s.B, angle);
          if (!C.finite(s.C)) throw new Error("the core could not build a right triangle at that angle");
          const g = C.compute(s);
          const a2 = C.sqDist(s.A, s.C);
          const b2 = C.sqDist(s.B, s.C);
          const c2 = C.sqDist(s.A, s.B);
          const error = Math.abs(a2 + b2 - c2);
          const rectError = Math.abs(g.area.rectB + g.area.rectA - g.area.hyp);
          const rightError = Math.abs(C.computeAngle(s.C, s.A, s.B) - Math.PI / 2);
          worstAbsolute = Math.max(worstAbsolute, error);
          worstRelative = Math.max(worstRelative, error / c2);
          if (error < 1e-6 * c2) held++;
          rows.push({
            angleDeg: r6((angle * 180) / Math.PI),
            a2: r6(a2), b2: r6(b2), a2PlusB2: r6(a2 + b2), c2: r6(c2),
            error: sig(error), holds: error < 1e-6 * c2,
            rectanglesTogether: r6(g.area.rectB + g.area.rectA),
            rectanglesFillHyp: relNear(rectError, 0, c2),
            rightAngleAtC: near(rightError, 0),
          });
        }
        return {
          samples, triangles: rows, held, allHold: held === samples,
          worstAbsoluteError: sig(worstAbsolute), worstRelativeError: sig(worstRelative),
          tolerance: 1e-6,
          note: PYTH_NOTE,
        };
      },
    },

    move_cycle: {
      describe:
        "Press Move four times from the opening picture, letting the applet's thread finish after each press, and report each phase's step, flags, tick count, status and the two areas on screen. Optional A, B, C and angle set the triangle; limit (default 41) caps how many ticks to allow per press. A second press while the button is disabled is shown to be ignored, and the four steps return the pieces to the leg squares after one round trip with 21, 41, 41 and 21 ticks.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s } = picture(C, args, "argument");
        const limit = intArg(args, "limit", 1, 1000, C.IN_TICKS + 1);
        let st = s;
        const presses = [];
        const phases = [
          "unfolded squares to parallelograms", "parallelograms to rectangles in the hypotenuse square",
          "rectangles back to parallelograms", "parallelograms back to unfolded squares",
        ];
        for (let press = 0; press < 4; press++) {
          const before = st;
          st = C.move(st, { type: "move" });
          const busyAfterPress = C.busy(st);
          // The panel ignores a press while the animation thread is running.
          const ignoredWhileBusy = busyAfterPress ? C.move(st, { type: "move" }) === st : null;
          let run = 0;
          while (C.busy(st) && run < limit) {
            st = C.move(st, { type: "tick" });
            run++;
          }
          const quads = C.shapes(st);
          presses.push({
            press: press + 1, phase: phases[st.step] ?? "unknown", step: st.step,
            mstep: st.mstep, changed: st !== before,
            busyAfterPress, ignoredWhileBusy, ticksRun: run, istep: st.istep,
            busyAfterTicks: C.busy(st),
            shapeAreas: quads.map((q) => r6(C.area(q))),
            status: C.describe(st),
          });
        }
        const g = C.compute(st);
        const finalAreas = C.shapes(st).map((q) => C.area(q));
        return {
          ...reading(C, st, g),
          cycle: {
            outwardTicks: C.OUT_TICKS + 1, inwardTicks: C.IN_TICKS + 1, tickLimit: limit,
            presses, steps: presses.map((p) => p.step).join(","),
            ticks: presses.map((p) => p.ticksRun).join(","),
            roundTrips: st.roundTrips,
            fullCycle: presses.every((p) => p.changed) && st.step === 3 && st.roundTrips === s.roundTrips + 1,
            allAreasConserved: presses.every((p) =>
              relNear(p.shapeAreas[0], g.area.legB, g.area.hyp) &&
              relNear(p.shapeAreas[1], g.area.legA, g.area.hyp)),
            backAtLegSquares: relNear(finalAreas[0], g.area.legB, g.area.hyp) &&
              relNear(finalAreas[1], g.area.legA, g.area.hyp),
          },
          note: CYCLE_NOTE,
        };
      },
    },
  };
}

/* The fields Track.state saved, each checked against the core's own types. */
function savedState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved state must be an object");
  const s = C.start();
  s.A = asPoint(state.A, "saved A");
  s.B = asPoint(state.B, "saved B");
  s.C = asPoint(state.C, "saved C");
  s.angle = numArg(state, "angle");
  if (s.angle <= 0 || s.angle >= Math.PI) {
    throw new Error(`saved angle must be between 0 and pi radians, got ${s.angle}`);
  }
  s.step = intArg(state, "step", -1, 3, -1);
  s.istep = intArg(state, "istep", 0, 1e6, 0);
  s.mstep = intArg(state, "mstep", -1, 1e6, 0);
  s.moveIn = boolArg(state, "moveIn", true);
  s.up = boolArg(state, "up", true);
  s.showNames = boolArg(state, "showNames", false);
  s.explored = boolArg(state, "explored", false);
  s.roundTrips = intArg(state, "roundTrips", 0, 1e6, 0);
  const last = state.lastDrag;
  if (last !== undefined && last !== null && !["A", "B", "C"].includes(String(last))) {
    throw new Error(`saved lastDrag must be "A", "B", "C" or null, got ${JSON.stringify(last)}`);
  }
  s.lastDrag = last === undefined || last === null ? null : String(last);
  const anim = state.anim;
  if (anim === undefined || anim === null) {
    s.anim = null;
  } else {
    if (!isPlain(anim) || !Array.isArray(anim.from) || !Array.isArray(anim.to) ||
        anim.from.length !== 2 || anim.to.length !== 2) {
      throw new Error("saved anim must be null or { from: [quad, quad], to: [quad, quad] }");
    }
    const quads = (v: unknown[]): Quad[] => v.map((q, i) => {
      if (!Array.isArray(q) || q.length !== 4) {
        throw new Error(`saved anim quad ${i} must have four points`);
      }
      return q.map((p, k) => asPoint(p, `saved anim quad ${i} point ${k}`));
    });
    s.anim = { from: quads(anim.from), to: quads(anim.to) };
  }
  if (!C.finite(s.A) || !C.finite(s.B) || !C.finite(s.C)) {
    throw new Error("saved corners must be finite points");
  }
  return s;
}

/** Finite booleans only; a number is not a boolean here. */
function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-i47-pww-unfolded state version ${stateVersion}`);
  }
  const C = core();
  const s = savedState(C, state);
  const g = C.compute(s);
  if (g.noDraw || !g.midValid || !C.finite(g.C) || !C.finite(g.Mq) ||
      !C.finite(g.As) || !C.finite(g.Bs)) {
    throw new Error("saved picture has no unfolded middle slide; the core cannot measure it");
  }
  const a2 = C.sqDist(s.A, s.C);
  const b2 = C.sqDist(s.B, s.C);
  const c2 = C.sqDist(s.A, s.B);
  const together = g.area.rectB + g.area.rectA;
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), angle: r6(s.angle),
    step: s.step, istep: s.istep, mstep: s.mstep, moveIn: s.moveIn, up: s.up,
    anim: s.anim
      ? { from: s.anim.from.map((q) => q.map((p) => pt(p))), to: s.anim.to.map((q) => q.map((p) => pt(p))) }
      : null,
    showNames: s.showNames, lastDrag: s.lastDrag, explored: s.explored, roundTrips: s.roundTrips,
    result: C.result(s),
    reading: {
      ...reading(C, s, g),
      shapes: C.shapes(s).map((q) => q.map((p) => pt(p))),
      slide: s.anim
        ? { mstep: s.mstep, progress: s.mstep > 0 ? r6(Math.min(s.istep, s.mstep) / s.mstep) : null }
        : null,
      pythagoras: {
        a2: r6(a2), b2: r6(b2), a2PlusB2: r6(a2 + b2), c2: r6(c2),
        holds: relNear(a2 + b2, c2, c2),
        rectanglesTogether: r6(together),
        rectanglesFillHypSquare: relNear(together, c2, c2),
      },
      note:
        "Track.state saves the three corners, the angle at A, the four-phase Move flags (step, istep, mstep, moveIn, up), the frozen animation quads, the Names box, the last dragged point and the explored flag. The core rebuilds the same triangle and re-measures the unfolded leg squares, the parallelograms and the rectangles, so the saved picture can be checked against a² + b² = c². "
        + `${SHEAR_NOTE} ${CYCLE_NOTE}`,
    },
  };
}
