/*
 * run_game_logic actions and saved-position reader for Phantom Circle.
 *
 * The real core is phantom-circle/phantom-circle-core.js, copied into
 * src/generated/cores/ at build time. A and B slide on the vertical line
 * through O = (240, 350) of a 480 x 400 board (y downward), and P slides on
 * the circle k with AB as a diameter. AP meets the x-axis at Q. Though no
 * circle is drawn through B, O, P and Q, the right angles at P and O make BQ
 * a diameter of their "phantom" circle, so angle BQP = angle BOP. Every
 * number below is measured by that core, including its GetCircle radius and
 * the degenerate placements. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Show = { names: boolean; statement: boolean; hint: boolean };
type State = {
  A: Pt; B: Pt; P: Pt;
  show: Show;
  explored: boolean;
  moves: number;
};
type Circle = { center: Pt; r: number };
type Compute = {
  O: Pt; REF: Pt;
  circle: Circle | null;
  Q: Pt;
  qOk: boolean;
  phantom: { center: Pt; r: number };
  C: Pt;
  lines: { AP: { a: Pt; b: Pt }; BQ: { a: Pt; b: Pt }; PO: { a: Pt; b: Pt } };
  degenerate: boolean;
};
type Claims = {
  BQP: number; BOP: number; BOQ: number; BPQ: number;
  BQ: number; phantomR: number; midpointGap: number;
  equalGap: number; sameArc: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; O: Pt; REF: Pt;
  EDGE: number; START_ANGLE: number; TOGGLES: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  mathPoints(s: State): { A: Pt; B: Pt; P: Pt; Q: Pt; O: Pt };
  claims(s: State): Claims;
  circleOf(s: State): Circle | null;
  onCircle(p: Pt, k: Circle): Pt | null;
  move(s: State, m: Json): State | null;
  dist(p: Pt, q: Pt): number;
  result(s: State): string | null;
};

const core = (): Core => cores["phantom-circle"].PhantomCircleCore as unknown as Core;

const RAD = 180 / Math.PI;     // radians to degrees
const EQ_TOL = 1e-8;           // radians, for the equal and the two right angles
const CONCYCLIC_TOL = 1e-6;    // board units, for the phantom circle's radius

/* The core keeps full precision; only what we print is rounded. */
const rn = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 1e6) / 1e6;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const deg = (v: number): number | null => rn(v * RAD);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: rn(p.x)!, y: rn(p.y)! } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function samplesArg(args: Json): number {
  const v = args.samples;
  if (v === undefined || v === null) return 1;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 36) {
    throw new Error('argument "samples" must be a whole number from 1 to 36');
  }
  return n;
}

/**
 * A real picture built with the core's own start() and P glider move(). A and
 * B are set through start() (so their x is forced onto the y-axis), and P is
 * projected onto the current circle k by onCircle() and move(), exactly as a
 * drag of P works in the page. The opening picture is A_y = 270, B_y = 100,
 * P_angle = 45 degrees.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of A_y, B_y and P_angle");
  const opening = C.start();
  const aY = numArg(args, "A_y", opening.A.y);
  const bY = numArg(args, "B_y", opening.B.y);
  for (const [name, y] of [["A_y", aY], ["B_y", bY]] as const) {
    if (y < C.EDGE || y > C.HEIGHT - C.EDGE) {
      throw new Error(`argument "${name}" must lie between ${C.EDGE} and ${C.HEIGHT - C.EDGE}`);
    }
  }
  const angle = numArg(args, "P_angle", (C.START_ANGLE * 180) / Math.PI);
  const s0 = C.start({ A: { y: aY }, B: { y: bY } });
  const k = C.circleOf(s0);
  if (!k || !(k.r > 0)) {
    throw new Error("circle k has collapsed; use degenerate_cases for that picture");
  }
  const rad = (angle * Math.PI) / 180;
  const target = { x: k.center.x + k.r * Math.cos(rad), y: k.center.y + k.r * Math.sin(rad) };
  const projected = C.onCircle(target, k);
  if (!projected) throw new Error("could not place P on circle k");
  const s = C.move(s0, { type: "point", name: "P", point: projected });
  if (!s) throw new Error("the core refused that placement of P");
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const c = C.claims(s);
  const m = C.mathPoints(s);
  const distances = {
    B: pt(g.phantom.center) === null ? null : rn(C.dist(g.phantom.center, s.B)),
    Q: pt(g.phantom.center) === null ? null : rn(C.dist(g.phantom.center, g.Q)),
    O: pt(g.phantom.center) === null ? null : rn(C.dist(g.phantom.center, g.O)),
    P: pt(g.phantom.center) === null ? null : rn(C.dist(g.phantom.center, s.P)),
  };
  const values = Object.values(distances).filter((d): d is number => d !== null);
  const spread = values.length === 4 ? Math.max(...values) - Math.min(...values) : null;
  const halfBQ = rn(c.BQ / 2);
  const phantomR = rn(g.phantom.r);
  return {
    handles: { A: pt(s.A), B: pt(s.B), P: pt(s.P) },
    show: { ...s.show },
    circleK: g.circle ? { center: pt(g.circle.center), r: rn(g.circle.r) } : null,
    Q: pt(g.Q),
    qOk: g.qOk,
    // The page's own coordinates: O at the origin, y upward.
    points: { A: pt(m.A), B: pt(m.B), P: pt(m.P), Q: pt(m.Q), O: pt(m.O) },
    angles: {
      BQP: { rad: rn(c.BQP), deg: deg(c.BQP) },
      BOP: { rad: rn(c.BOP), deg: deg(c.BOP) },
      BOQ: { rad: rn(c.BOQ), deg: deg(c.BOQ) },
      BPQ: { rad: rn(c.BPQ), deg: deg(c.BPQ) },
    },
    equalAngles: Number.isFinite(c.equalGap) && c.equalGap < EQ_TOL,
    angleGap: sig(c.equalGap),
    rightAngles: {
      atO: Number.isFinite(c.BOQ) && Math.abs(c.BOQ - Math.PI / 2) < EQ_TOL,
      atP: Number.isFinite(c.BPQ) && Math.abs(c.BPQ - Math.PI / 2) < EQ_TOL,
    },
    sameArc: c.sameArc,
    phantomCircle: {
      center: pt(g.phantom.center),
      r: phantomR,
      midpointOfBQ: pt(g.C),
      midpointGap: sig(c.midpointGap),
      halfBQ,
      radiusIsHalfBQ: phantomR !== null && halfBQ !== null
        && Math.abs(phantomR - halfBQ) < CONCYCLIC_TOL,
      distancesFromCenter: distances,
      radiusSpread: sig(spread),
      concyclic: spread !== null && spread < CONCYCLIC_TOL
        && Number.isFinite(c.midpointGap) && c.midpointGap < CONCYCLIC_TOL,
    },
    degenerate: g.degenerate,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const PLACEMENT_NOTE =
  "A and B slide only on the page's vertical line x = 240 of a 480 x 400 board (y downward), with y from 1 to 399; P slides on circle k, the circle with AB as a diameter, at P_angle degrees measured clockwise from (k.center.x + 200, k.center.y). Q is where line AP meets the horizontal line y = 350 through O = (240, 350). Omitted arguments use the opening picture A_y = 270, B_y = 100, P_angle = 45.";
const EQUAL_NOTE =
  "The page asks us to prove angle BQP = angle BOP. AB is a diameter of k, so angle BPA = 90 degrees by Thales' theorem, and Q lies on AP, giving angle BPQ = 90 degrees; B and O are on the y-axis while Q is on the x-axis, giving angle BOQ = 90 degrees. Those two right angles put B, O, P and Q on one circle with BQ as diameter, and BQP and BOP are inscribed angles on the same arc BP, provided Q and O lie on the same side of BP (sameArc). angleGap is the core's absolute difference of the two angles in radians, and equalAngles is true below 1e-8; the equality survives swapping A and B, though the page states 0 < a < b.";
const PHANTOM_NOTE =
  "No circle is drawn through B, O, P and Q: the core's phantom circle is the circumcircle of those four points, found by intersecting two perpendicular bisectors. Its centre is the midpoint of BQ to within midpointGap (board units), so BQ is a diameter; its radius is GetCircle's mean of the three distances from that centre to B, Q and O, which is half of BQ up to rounding. concyclic checks that all four distances from the centre agree within 1e-6 board units.";
const DEGENERATE_NOTE =
  "Four placements probe the edges of the claim. 'swapped' exchanges A and B (so a > b in the page's coordinates): the two angles still agree, so the page's 0 < a < b is stronger than the geometry needs. 'A_at_O' puts A on the x-axis, so Q = O and the circumcircle is undefined (the centre, radius and midpointGap read null) though the two angles still agree. 'P_at_A' leaves AP with no second point, so Q is off the board (qOk false) and every angle at Q is undefined. 'A_equals_B' collapses circle k to radius zero: Q is finite but the two angles no longer agree. Every result comes from the same core the page runs.";

const CASES = ["swapped", "A_at_O", "P_at_A", "A_equals_B"] as const;
type CaseName = (typeof CASES)[number];

/** The named placements, built only from the core's start(), move() and onCircle(). */
function caseState(C: Core, name: CaseName): State {
  if (name === "swapped") return buildState(C, { A_y: 100, B_y: 270 });
  if (name === "A_at_O") return buildState(C, { A_y: 350, B_y: 100 });
  if (name === "P_at_A") return buildState(C, { P_angle: 90 });
  // move() refuses a zero-radius circle, but the page's core can start with
  // A = B: that is exactly the collapsed picture we want to inspect.
  return C.start({ A: { y: 100 }, B: { y: 100 } });
}

export function actions(): GameActions {
  return {
    equal_angles: {
      describe:
        "Place A and B on the page's vertical line (A_y and B_y, defaults 270 and 100) and P on circle k at P_angle degrees (default 45), then measure angle BQP and angle BOP with the real core: they agree to 1e-8 radians. The action also reports the two right angles BPQ and BOQ, the sameArc flag that rules out supplementary angles, and the core's angle gap in radians (or null where a point has collapsed). With samples = 2..36 it sweeps P evenly around k instead and reports the largest gaps; a bad y, angle or sample count is rejected.",
      args: '{"A_y":270,"B_y":100,"P_angle":45}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const one = reading(C, s);
        const samples = samplesArg(args);
        if (samples === 1) return { ...one, note: `${EQUAL_NOTE} ${PLACEMENT_NOTE}` };
        const sweep = [];
        let worstGap = 0;
        let worstRight = 0;
        let allEqual = true;
        let allSameArc = true;
        for (let i = 0; i < samples; i++) {
          // Half-step angles avoid P = A or P = B, where AP or the circumcircle collapses.
          const angle = (360 * (i + 0.5)) / samples;
          const t = buildState(C, { ...args, P_angle: angle });
          const r = reading(C, t);
          const c = C.claims(t);
          if (Number.isFinite(c.equalGap)) {
            worstGap = Math.max(worstGap, c.equalGap);
            if (!(c.equalGap < EQ_TOL)) allEqual = false;
          } else {
            allEqual = false;
          }
          for (const a of [c.BOQ, c.BPQ]) {
            if (Number.isFinite(a)) worstRight = Math.max(worstRight, Math.abs(a - Math.PI / 2));
          }
          if (!c.sameArc) allSameArc = false;
          sweep.push({
            P_angle: rn(angle),
            P: r.handles.P,
            Q: r.Q,
            BQP: r.angles.BQP.rad,
            BOP: r.angles.BOP.rad,
            angleGap: r.angleGap,
            rightAngles: r.rightAngles,
            sameArc: r.sameArc,
          });
        }
        return {
          placement: { A_y: rn(s.A.y), B_y: rn(s.B.y), samples },
          sweep,
          worstAngleGap: sig(worstGap),
          worstRightAngleError: sig(worstRight),
          allEqual,
          allSameArc,
          note: `${EQUAL_NOTE} ${PLACEMENT_NOTE} The sweep samples P at the half-step angles shown, which keep AP and the phantom circle non-degenerate.`,
        };
      },
    },

    phantom_circle: {
      describe:
        "From the same A_y, B_y and P_angle, find Q where line AP meets the x-axis and then the hidden circle through B, O, P and Q. The core's circumcentre should be the midpoint of BQ, its GetCircle radius half of BQ up to rounding, and all four points the same distance from that centre. The action reports the centre, radius, midpoint gap and those four distances; a collapsed construction is flagged degenerate rather than given invented numbers.",
      args: '{"A_y":270,"B_y":100,"P_angle":45}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        return { ...reading(C, s), note: `${PHANTOM_NOTE} ${PLACEMENT_NOTE}` };
      },
    },

    degenerate_cases: {
      describe:
        "Inspect one of the four edge placements by name: 'swapped' (A and B exchanged), 'A_at_O' (A on the x-axis, so Q = O and the circumcircle is undefined), 'P_at_A' (AP has no second point, so Q is off the board) or 'A_equals_B' (circle k has radius zero). Each result shows the real core's qOk, degenerate flag, angles and phantom-circle reading, so you can see which claims survive and which disappear. An unknown case name is rejected.",
      args: '{"case":"swapped"}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object with a case name");
        const name = args.case;
        if (typeof name !== "string" || !CASES.includes(name as CaseName)) {
          throw new Error(`argument "case" must be one of ${CASES.join(", ")}, got ${JSON.stringify(name)}`);
        }
        const C = core();
        const s = caseState(C, name as CaseName);
        return {
          case: name,
          availableCases: [...CASES],
          ...reading(C, s),
          note: DEGENERATE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Phantom Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const C = core();
  const opening = C.start();
  const savedA = pointArg(state, "A", opening.A);
  const savedB = pointArg(state, "B", opening.B);
  const savedP = pointArg(state, "P", opening.P);
  const savedShow = isPlain(state.show) ? state.show : {};
  const show = { ...opening.show };
  for (const name of C.TOGGLES) {
    const key = name as keyof Show;
    if (typeof savedShow[name] === "boolean") show[key] = savedShow[name] as boolean;
  }
  const moves = Math.trunc(numArg(state, "moves", 0));
  if (moves < 0) throw new Error('saved "moves" must not be negative');
  const s = C.start({ A: savedA, B: savedB, P: savedP, show });
  s.moves = moves;
  s.explored = state.explored === true;
  return {
    stateVersion,
    // The fields the page saved (A and B keep x = O.x; P rides on circle k).
    A: pt(savedA),
    B: pt(savedB),
    P: pt(savedP),
    show: { ...show },
    moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three draggable points, the three show checkboxes, the move count and the explored flag; the core rebuilds circle k, finds Q on the x-axis and re-measures the angles and the hidden circle. "
        + `${EQUAL_NOTE} ${PHANTOM_NOTE}`,
    },
  };
}
