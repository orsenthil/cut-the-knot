/*
 * run_game_logic actions and saved-position reader for Fifteen Bars.
 *
 * Everything is computed with the game's real core
 * (fifteen-bars/fifteen-bars-core.js): ten joints, fifteen bars, three small
 * triangles hinged at point 7 and three parallelograms between them. A
 * position also keeps the set-up triangle (its signed angles and the arrow
 * base = B - A), so each small triangle can be written as that triangle
 * stretched and turned by one complex number u, v or w. The parallelograms
 * then give B - A = (u+v+w)(b-a) and C - A = (u+v+w)(c-a), as on the page.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
type Points = Record<string, Pt>;
type Mode = "setup" | "swivel";

interface State {
  mode: Mode;
  color: boolean; colorABC: boolean; outline: boolean; names: boolean;
  last: string | null;
  points: Points;
  angles: { A: number; B: number; C: number };
  base: Pt;
}

interface Measure { scale: number; turn: number; midpoints: Pt[]; flat: boolean; }

interface Core {
  NAMES: string[];
  BARS: [string, string][];
  SETUP_POINTS: string[];
  SWIVEL_POINTS: string[];
  start(): State;
  setMode(state: State, mode: Mode): State | null;
  move(state: State, name: string, to: Pt): State | null;
  turn(state: State, joint: string, radians: number): State | null;
  measure(state: State): Measure;
  weights(points: Points): number[] | null;
}

/* Cast through Record so this typechecks with or without the generated entry. */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, { FifteenBarsCore: Core } | undefined>)["fifteen-bars"];
  if (!entry?.FifteenBarsCore) {
    throw new Error(
      'the generated cores have no "fifteen-bars" entry: add "fifteen-bars/fifteen-bars-core.js": ["FifteenBarsCore"] ' +
      "to scripts/build-index.mjs and rebuild",
    );
  }
  return entry.FifteenBarsCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const roundPt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p: Pt, q: Pt): Pt => ({ x: p.x + q.x, y: p.y + q.y });
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
/** Complex product and quotient of two arrows. */
const times = (p: Pt, q: Pt): Pt => ({ x: p.x * q.x - p.y * q.y, y: p.x * q.y + p.y * q.x });
const over = (p: Pt, q: Pt): Pt => {
  const d = q.x * q.x + q.y * q.y;
  return { x: (p.x * q.x + p.y * q.y) / d, y: (p.y * q.x - p.x * q.y) / d };
};
const degreesOf = (p: Pt): number => (Math.atan2(p.y, p.x) * 180) / Math.PI;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The set-up triangle's sides as arrows, rebuilt from its angles and B - A. */
function setUpSides(s: State): { ab: Pt; bc: Pt; ca: Pt; ac: Pt } {
  const ratio = Math.sin(s.angles.B) / Math.sin(s.angles.C); // |AC| / |AB|, law of sines
  const ac = times(s.base, { x: ratio * Math.cos(s.angles.A), y: ratio * Math.sin(s.angles.A) });
  return { ab: s.base, ac, bc: sub(ac, s.base), ca: { x: -ac.x, y: -ac.y } };
}

/** u, v, w: how triangles 127, 347 and 567 are stretched and turned. */
function multipliers(s: State): [Pt, Pt, Pt] {
  const { ab, bc, ca } = setUpSides(s);
  const p = s.points;
  return [
    over(sub(p["1"], p["7"]), ab),
    over(sub(p["3"], p["7"]), bc),
    over(sub(p["5"], p["7"]), ca),
  ];
}

/** What the core and the page's identities say about a linkage. */
function describe(C: Core, s: State) {
  const p = s.points;
  const m = C.measure(s);
  const [u, v, w] = multipliers(s);
  const sum = add(add(u, v), w);
  const sides = setUpSides(s);
  const small = (z: Pt, triangle: string) => ({
    triangle,
    stretch: r6(Math.hypot(z.x, z.y)),
    // The direction of the multiplier: a negative share at set-up reads as 180.
    turnDegrees: Math.hypot(z.x, z.y) < 1e-9 ? null : r6(degreesOf(z)),
  });
  const weights = C.weights(p);
  const midpointError = Math.max(
    ...[p.C, p.A, p.B].map((corner, i) =>
      gap(m.midpoints[i], { x: (corner.x + p["7"].x) / 2, y: (corner.y + p["7"].y) / 2 })),
  );
  return {
    joints: Object.fromEntries(C.NAMES.map((n) => [n, roundPt(p[n])])),
    barLengths: Object.fromEntries(C.BARS.map(([a, b]) => [a + b, r6(gap(p[a], p[b]))])),
    sides: { AB: r6(gap(p.A, p.B)), BC: r6(gap(p.B, p.C)), CA: r6(gap(p.C, p.A)) },
    abcScale: r6(m.scale),
    abcTurnDegrees: r6(m.turn),
    largestPossibleScale: r6([u, v, w].reduce((t, z) => t + Math.hypot(z.x, z.y), 0)),
    smallTriangles: [small(u, "127"), small(v, "347"), small(w, "567")],
    uPlusVPlusW: roundPt(sum),
    shapeError: r6(Math.max(
      gap(sub(p.B, p.A), times(sum, sides.ab)),
      gap(sub(p.C, p.A), times(sum, sides.ac)),
    )),
    midpointTriangle: m.midpoints.map(roundPt),
    midpointsAreHalfwayFrom7ToCAB: midpointError < 1e-6,
    abcTooSmallOrFlatForParallels: m.flat,
    point7Weights: weights ? weights.map(r6) : null,
  };
}

const NOTE =
  "abcScale is |AB| now over |AB| as set up, and equals |u+v+w|; abcTurnDegrees is positive clockwise on screen. " +
  "shapeError (board units) measures how far B-A and C-A are from (u+v+w) times the set-up sides. " +
  "Swivelling keeps each small triangle's stretch, so largestPossibleScale does not change until a new set-up. " +
  "abcTooSmallOrFlatForParallels is the core's area threshold, so it is also true of a correctly shaped but tiny ABC.";

function list(args: Json, key: string): Json[] {
  const v = args[key];
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 50 || !v.every(isPlain)) {
    throw new Error(`argument "${key}" must be an array of at most 50 objects`);
  }
  return v as Json[];
}

export function actions(): GameActions {
  return {
    bend: {
      describe:
        "From the opening linkage, first apply `setUp` drags (point \"A\", \"B\", \"C\" or \"7\" to board x, y; the board shows x 50..410, y 25..385), then `swings` (joint \"1\"..\"6\" turned about 7 by `degrees`, clockwise on screen). Returns the joints, the 15 bar lengths, ABC's scale and turn, and u, v, w with |u+v+w| = scale.",
      args: '{ "swings": [{ "joint": "5", "degrees": 180 }] }',
      run: (args) => {
        const C = core();
        let s = C.start();
        const drags = list(args, "setUp");
        if (drags.length) {
          s = C.setMode(s, "setup") as State;
          drags.forEach((d, i) => {
            const point = String(d.point);
            if (!C.SETUP_POINTS.includes(point)) {
              throw new Error(`setUp[${i}].point must be "A", "B", "C" or "7", got ${JSON.stringify(d.point)}`);
            }
            const x = num(d, "x");
            const y = num(d, "y");
            if (x < 50 || x > 410 || y < 25 || y > 385) {
              throw new Error(`setUp[${i}] must be on the board (x 50..410, y 25..385)`);
            }
            const next = C.move(s, point, { x, y });
            if (!next) throw new Error(`setUp[${i}] is refused: ABC would be flat there`);
            s = next;
          });
        }
        s = C.setMode(s, "swivel") as State;
        const setUpState = s;
        list(args, "swings").forEach((w, i) => {
          const joint = String(w.joint);
          if (!C.SWIVEL_POINTS.includes(joint)) {
            throw new Error(`swings[${i}].joint must be "1" to "6", got ${JSON.stringify(w.joint)}`);
          }
          const next = C.turn(s, joint, (num(w, "degrees") * Math.PI) / 180);
          if (!next) throw new Error(`swings[${i}] is refused: joint ${joint}'s triangle has no size (7 is on a side)`);
          s = next;
        });
        return { asSetUp: describe(C, setUpState), after: describe(C, s), note: NOTE };
      },
    },
  };
}

const MAX = 1e6;

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !(Math.abs(v.x) <= MAX) || !(Math.abs(v.y) <= MAX)) {
    throw new Error(`saved Fifteen Bars position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

function savedState(C: Core, state: Json): State {
  const bad = (why: string) => new Error(`saved Fifteen Bars position: ${why}`);
  const mode = state.mode;
  if (mode !== "setup" && mode !== "swivel") throw bad(`"mode" must be "setup" or "swivel", got ${JSON.stringify(mode)}`);
  const flag = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") throw bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v;
  };
  const last = state.last;
  const movable = mode === "setup" ? C.SETUP_POINTS : C.SWIVEL_POINTS;
  if (last !== null && !(typeof last === "string" && movable.includes(last))) {
    throw bad(`"last" must be null or one of ${movable.join(", ")} in ${mode} mode, got ${JSON.stringify(last)}`);
  }
  const rawPoints = state.points;
  if (!isPlain(rawPoints)) throw bad('"points" must hold the ten joints A, B, C and 1 to 7');
  const points: Points = Object.fromEntries(C.NAMES.map((n) => [n, savedPt(rawPoints[n], `points["${n}"]`)]));
  const a = state.angles;
  if (!isPlain(a)) throw bad('"angles" must hold the set-up angles A, B, C');
  const angle = (key: string): number => {
    const v = a[key];
    if (typeof v !== "number" || !(Math.abs(v) > 0 && Math.abs(v) < Math.PI)) {
      throw bad(`angles.${key} must be a signed angle in radians between -pi and pi, not zero, got ${JSON.stringify(v)}`);
    }
    return v;
  };
  const angles = { A: angle("A"), B: angle("B"), C: angle("C") };
  if (Math.abs(Math.abs(angles.A + angles.B + angles.C) - Math.PI) > 1e-6) {
    throw bad('"angles" are not the angles of a triangle (they must add to pi or -pi)');
  }
  const base = savedPt(state.base, '"base"');
  if (!(Math.hypot(base.x, base.y) > 1e-6)) throw bad('"base" (the set-up arrow from A to B) must not be zero');

  const s: State = {
    mode, last, points, angles, base,
    color: flag("color"), colorABC: flag("colorABC"), outline: flag("outline"), names: flag("names"),
  };

  const p = points;
  const O = p["7"];
  const close = (x: Pt, y: Pt) => gap(x, y) < 1e-3;
  for (const [corner, j, k] of [["B", "1", "6"], ["C", "2", "3"], ["A", "4", "5"]]) {
    if (!close(p[corner], sub(add(p[j], p[k]), O))) throw bad(`${j}, 7, ${k}, ${corner} is not a parallelogram`);
  }
  const [u, v, w] = multipliers(s);
  const { ab, bc, ac } = setUpSides(s);
  const third: [string, Pt, Pt][] = [
    ["2", u, ac],
    ["4", v, { x: -ab.x, y: -ab.y }],
    ["6", w, { x: -bc.x, y: -bc.y }],
  ];
  for (const [joint, z, side] of third) {
    if (!close(sub(p[joint], O), times(z, side))) {
      throw bad(`the small triangle with joint ${joint} is not a copy of the set-up triangle`);
    }
  }
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Fifteen Bars state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Fifteen Bars position must be an object");
  const C = core();
  const s = savedState(C, state);
  return {
    valid: true,
    mode: s.mode,
    lastMoved: s.last,
    draggable: s.mode === "setup" ? C.SETUP_POINTS : C.SWIVEL_POINTS,
    shown: { color: s.color, colorABC: s.colorABC, outline: s.outline, names: s.names },
    ...describe(C, s),
    note: "This is an exploration with no win or loss. " + NOTE,
  };
}
