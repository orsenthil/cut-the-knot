/*
 * run_game_logic actions and saved-position reader for Acute Angle Bisectors
 * in a Right Triangle.
 *
 * The core (ff-angle-in-right-triangle-core.js) stores A, B and the angle at
 * A and computes C from them, so the angle at C is always a right angle. Its
 * figure() gives P and Q (where the bisectors from A and B meet the opposite
 * sides), M and N (feet of the perpendiculars from P and Q to AB), H (foot of
 * the height from C) and L (circumcentre of CMN). Every angle and length
 * reported here is measured from those points. Coordinates are board units,
 * 550 by 418, y downwards. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const SLUG = "ff-angle-in-right-triangle";
const NAME = "Acute Angle Bisectors in a Right Triangle";

interface Pt { x: number; y: number; }

interface Show { names: boolean; premises: boolean; hint: boolean; extra: boolean; }

interface State {
  show: Show; moved: boolean; looked: boolean;
  A: Pt; B: Pt; C: Pt; angleA: number;
}

interface Figure {
  A: Pt; B: Pt; C: Pt; P: Pt; Q: Pt; M: Pt; N: Pt; H: Pt; L: Pt; radius: number;
}

interface Core {
  WIDTH: number; HEIGHT: number; MARGIN: number; MIN_AB: number; MIN_ANGLE: number; MAX_ANGLE: number;
  start(): State;
  figure(state: State): Figure;
  apex(A: Pt, B: Pt, angleA: number): Pt;
  moveEnd(state: State, which: string, to: Pt): State;
  moveC(state: State, to: Pt): State;
  result(state: State): string | null;
}

/* Cast through Record so this typechecks before the generated cores have the entry. */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, { FfAngleInRightTriangleCore: Core } | undefined>)[SLUG];
  if (!entry?.FfAngleInRightTriangleCore) {
    throw new Error(
      `the generated cores have no "${SLUG}" entry: add "${SLUG}/${SLUG}-core.js": ` +
      '["FfAngleInRightTriangleCore"] to CORE_GLOBALS in scripts/build-index.mjs and rebuild',
    );
  }
  return entry.FfAngleInRightTriangleCore;
};

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const pt = (p: Pt): Pt => ({ x: r4(p.x), y: r4(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** The angle at v between the rays to p and q, in degrees. */
function angle(v: Pt, p: Pt, q: Pt): number {
  const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
  return r4(degrees(Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by)));
}

/** Distance from p to the line through a and b. */
const toLine = (p: Pt, a: Pt, b: Pt): number =>
  Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / dist(a, b);

function measure(C: Core, state: State) {
  const f = C.figure(state);
  const points = {
    A: pt(f.A), B: pt(f.B), C: pt(f.C), P: pt(f.P), Q: pt(f.Q),
    M: pt(f.M), N: pt(f.N), H: pt(f.H), L: pt(f.L),
  };
  return {
    points,
    anglesDegrees: {
      A: angle(f.A, f.B, f.C), B: angle(f.B, f.A, f.C), ACB: angle(f.C, f.A, f.B),
      MCN: angle(f.C, f.M, f.N), MLN: angle(f.L, f.M, f.N),
      HCM: angle(f.C, f.H, f.M), BCM: angle(f.C, f.B, f.M),
      HCN: angle(f.C, f.H, f.N), ACN: angle(f.C, f.A, f.N),
    },
    lengths: {
      AB: r4(dist(f.A, f.B)), AC: r4(dist(f.A, f.C)), AM: r4(dist(f.A, f.M)),
      BC: r4(dist(f.B, f.C)), BN: r4(dist(f.B, f.N)),
      PC: r4(dist(f.P, f.C)), PM: r4(dist(f.P, f.M)),
      QC: r4(dist(f.Q, f.C)), QN: r4(dist(f.Q, f.N)),
      MN: r4(dist(f.M, f.N)),
    },
    circleCMN: {
      centre: pt(f.L), radius: r4(f.radius),
      distanceFromCentreToSides: {
        AB: r4(toLine(f.L, f.A, f.B)), BC: r4(toLine(f.L, f.B, f.C)), CA: r4(toLine(f.L, f.C, f.A)),
      },
    },
  };
}

/** The opening picture reshaped to the given angle at A (degrees). */
function shaped(C: Core, angleDegrees: number): State {
  const min = degrees(C.MIN_ANGLE), max = degrees(C.MAX_ANGLE);
  if (angleDegrees < min - 1e-9 || angleDegrees > max + 1e-9) {
    throw new Error(`argument "angleA" is in degrees and must be from ${r4(min)} to ${r4(max)}, got ${angleDegrees}`);
  }
  const s = C.start();
  const angleA = Math.min(C.MAX_ANGLE, Math.max(C.MIN_ANGLE, (angleDegrees * Math.PI) / 180));
  return { ...s, angleA, C: C.apex(s.A, s.B, angleA) };
}

export function actions(): GameActions {
  return {
    measure_triangle: {
      describe:
        "Build the right triangle with the given angle at A (degrees, 1 to 89) on the opening hypotenuse and measure it with the real core: the points, angle MCN and the other angles of the proof, the matching lengths, and the circle through C, M and N with its centre's distance to each side.",
      args: '{ "angleA": 30 }',
      run: (args) => {
        const C = core();
        const angleA = num(args, "angleA");
        return {
          angleA,
          ...measure(C, shaped(C, angleA)),
          note:
            "Measured from the core's points, in board units. Compare MCN across several values of angleA. AM matches AC and PM matches PC because the right triangles CAP and MAP are congruent (likewise at B). The centre of the circle through C, M and N is equally far from all three sides, so it is the incentre of ABC.",
        };
      },
    },

    drag_corner: {
      describe:
        "Drag corner \"A\", \"B\" or \"C\" of the opening picture to board point (x, y) through the core's own rules, and measure before and after. Dragging A or B keeps the angle at A; dragging C slides it round the circle on diameter AB.",
      args: '{ "corner": "C", "x": 200, "y": 150 }',
      run: (args) => {
        const C = core();
        const corner = typeof args.corner === "string" ? args.corner.toUpperCase() : "";
        if (corner !== "A" && corner !== "B" && corner !== "C") {
          throw new Error(`argument "corner" must be "A", "B" or "C", got ${JSON.stringify(args.corner)}`);
        }
        const to = { x: num(args, "x"), y: num(args, "y") };
        const before = C.start();
        const after = corner === "C" ? C.moveC(before, to) : C.moveEnd(before, corner, to);
        const changed = after !== before;
        const namesSwapped = corner === "C" && changed && dist(after.A, before.B) < 1e-9;
        return {
          corner,
          requested: to,
          changed,
          namesSwapped,
          before: measure(C, before),
          after: measure(C, after),
          note:
            (corner === "C"
              ? "C goes to the point of the circle on AB in the direction of the drag, with the acute angles kept at least one degree from 0 and 90; if that crosses the line AB, the names A and B change places. A drag that would put C off the picture is refused."
              : `Corner ${corner} follows the drag, with the angle at A unchanged, as far as the limits allow: all corners on the picture and AB at least ${C.MIN_AB} units.`) +
            (changed ? "" : " This drag changed nothing."),
        };
      },
    },
  };
}

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const bad = (what: string): never => {
  throw new Error(`saved ${NAME} position ${what}`);
};

function savedPoint(state: Json, key: string): Pt {
  const v = state[key];
  if (!isPlain(v) || typeof v.x !== "number" || !Number.isFinite(v.x) ||
      typeof v.y !== "number" || !Number.isFinite(v.y)) {
    return bad(`needs "${key}" as a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

function savedBool(state: Json, key: string, label = key): boolean {
  const v = state[key];
  if (typeof v !== "boolean") return bad(`"${label}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function savedState(C: Core, state: Json): State {
  const show = state.show;
  if (!isPlain(show)) return bad(`needs "show" with the four tick boxes, got ${JSON.stringify(show)}`);
  const angleA = state.angleA;
  if (typeof angleA !== "number" || !(angleA >= C.MIN_ANGLE - 1e-9 && angleA <= C.MAX_ANGLE + 1e-9)) {
    return bad(`"angleA" must be in radians, from ${r4(C.MIN_ANGLE)} to ${r4(C.MAX_ANGLE)}, got ${JSON.stringify(angleA)}`);
  }
  const s: State = {
    show: {
      names: savedBool(show, "names", "show.names"),
      premises: savedBool(show, "premises", "show.premises"),
      hint: savedBool(show, "hint", "show.hint"),
      extra: savedBool(show, "extra", "show.extra"),
    },
    moved: savedBool(state, "moved"),
    looked: savedBool(state, "looked"),
    A: savedPoint(state, "A"),
    B: savedPoint(state, "B"),
    C: savedPoint(state, "C"),
    angleA,
  };
  for (const key of ["A", "B", "C"] as const) {
    const p = s[key];
    if (p.x < C.MARGIN - 1e-6 || p.x > C.WIDTH - C.MARGIN + 1e-6 ||
        p.y < C.MARGIN - 1e-6 || p.y > C.HEIGHT - C.MARGIN + 1e-6) {
      bad(`corner "${key}" is off the picture at (${p.x}, ${p.y})`);
    }
  }
  if (dist(s.A, s.B) < C.MIN_AB - 1e-6) bad(`has A and B closer than ${C.MIN_AB} units`);
  if (dist(C.apex(s.A, s.B, s.angleA), s.C) > 1e-6) {
    bad('"C" does not agree with "A", "B" and "angleA"');
  }
  if ((s.show.hint || s.show.extra) && !s.looked) bad('has the hint or extra ticked but "looked" is false');
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported ${NAME} state version ${stateVersion}`);
  if (!isPlain(state)) return bad("must be an object");
  const C = core();
  const s = savedState(C, state);
  const result = C.result(s);
  return {
    show: s.show,
    moved: s.moved,
    openedHintOrExtra: s.looked,
    result,
    finished: result === "done",
    angleADegrees: r4(degrees(s.angleA)),
    ...measure(C, s),
    note:
      "A demonstration with nothing to win or lose; it counts as explored once the triangle has been moved or reshaped and the hint or extra box has been ticked. " +
      "The question on screen is the size of angle MCN, so let the learner guess before quoting it. " +
      (s.show.names ? "The point names are showing" : "The point names are hidden") +
      (s.show.hint ? "; the hint (height CH and equal-angle arcs) is showing" : "; the hint is hidden") +
      (s.show.extra ? "; the circle through C, M and N is showing." : "; the circle through C, M and N is hidden."),
  };
}
