/*
 * run_game_logic actions and saved-position reader for Bogomolny's Pythagorean
 * Droodle.
 *
 * The real core is pyth-droodle/pyth-droodle-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 550 x 500 SVG, y downward. The
 * gadget carries a square on each side of a right triangle and spins about the
 * (integer) midpoint of its hypotenuse, the circumcentre of a right triangle.
 * The three square areas, a², b² and c², and the right angle at B survive the
 * turn; the water Hint paints what lies below the fixed horizontal line through
 * the pivot, and its total is not conserved. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Mode = "triangle" | "go" | "stop";
type State = {
  A: Pt; B: Pt; C: Pt;
  mode: Mode; demo: boolean; rt: boolean; running: boolean;
  water: boolean; step: number; moves: number; explored: boolean; last: string;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; center: Pt; angle: number; step: number;
  sine: number; cosine: number; R: number;
  base: Pt[]; rotated: Pt[]; squares: Pt[][]; water: Pt[][]; branches: string[];
  finiteGeometry: boolean; waterLevel: number; triangle: Pt[];
  demo: boolean; showWater: boolean; sideNames: string[];
};
type Facts = {
  a: number; b: number; c: number;
  squareAreas: number[]; waterAreas: number[]; waterTotal: number;
  identity: number; rightDot: number; center: Pt; waterLevel: number;
  R: number; angle: number; step: number; branches: string[];
  demo: boolean; running: boolean; water: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; A_OFFSET: number; B_OFFSET: number; EDGE: number;
  STEP_ANGLE: number; START: { A: Pt; B: Pt; C: Pt };
  MODES: Mode[]; SQUARE_NAMES: string[];
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  facts(state: State): Facts | null;
};

const core = (): Core => cores["pyth-droodle"].PythDroodleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, scale);
const rightAtB = (dot: number, scale = 1): boolean => Math.abs(dot) <= TOL * Math.max(1, scale);

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function modeArg(args: Json, key: string, fallback: Mode): Mode {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (v !== "triangle" && v !== "go" && v !== "stop") {
    throw new Error(`argument "${key}" must be "triangle", "go" or "stop", got ${JSON.stringify(v)}`);
  }
  return v;
}

function intArg(args: Json, key: string, fallback: number, hi = 1e6): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > hi) {
    throw new Error(`argument "${key}" must be an integer from 0 to ${hi}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function strArg(args: Json, key: string, fallback: string): string {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string") throw new Error(`argument "${key}" must be a string, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * A real core state. Corners, mode, Hint, step and the saved options are all
 * validated; `demo` is honoured when saved, since pressing Stop from Triangle
 * leaves the old Demo flag alone. Degenerate or non-finite triangles are refused.
 */
function readState(C: Core, args: Json, where: string, defaultMode: Mode = "triangle"): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    mode: modeArg(args, "mode", defaultMode),
    water: boolArg(args, "water", false),
  });
  s.step = intArg(args, "step", 0);
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  s.last = strArg(args, "last", "");
  if (args.demo !== undefined && args.demo !== null) s.demo = boolArg(args, "demo", s.demo);
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !g.finiteGeometry || !f) {
    throw new Error(`${where}: the three corners give no finite squares; move them apart`);
  }
  return { s, g, f };
}

/** The distances of the three corners from the pivot, before and after a turn. */
const radii = (g: Geometry): number[] =>
  g.rotated.map((p) => Math.hypot(p.x - g.center.x, p.y - g.center.y));

/** The right-angle dot product measured on the rotated corners. */
function rotatedDot(points: Pt[]): number {
  const [a, b, c] = points;
  return (a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y);
}

/** What every action and position() says about one legal picture. */
function reading(C: Core, s: State, g: Geometry, f: Facts) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(f.a), b: r6(f.b), c: r6(f.c),
      rightAngleAtB: rightAtB(f.rightDot, Math.max(1, f.a * f.b)),
      rightDot: r6(f.rightDot),
    },
    options: {
      mode: s.mode, demo: s.demo, rt: s.rt, running: s.running,
      water: s.water, step: s.step, moves: s.moves, explored: s.explored, last: s.last,
    },
    result: C.result(s),
    pivot: {
      center: pt(g.center), R: r6(f.R), waterLevel: r6(f.waterLevel),
      angleDegrees: r6(f.angle * 180 / Math.PI), drawnStep: g.step,
    },
    squares: Object.fromEntries(C.SQUARE_NAMES.map((name, i) => [name, {
      area: r6(f.squareAreas[i]),
      waterArea: r6(f.waterAreas[i]),
      branch: f.branches[i],
    }])),
  };
}

const IDENTITY_NOTE =
  "The applet erects a square outwards on each side of the triangle. The core measures each square by the shoelace formula: on AB it is a², on BC it is b² and on CA it is c². With the right angle at B, a² + b² = c² — for the opening legs 50 and 90 that is 2500 + 8100 = 10600. Drag B off the right angle and the dot product at B stops being zero and the identity fails.";
const ROTATION_NOTE =
  "The wheel turns about the midpoint of the slanted side AC, the circumcentre of a right triangle. Turn it with the core's step move and the pivot stays put, every corner keeps its distance from the pivot, and the three square areas and the right angle at B do not change: it is a rigid rotation. The applet truncates the pivot to whole pixels, so the three corner radii need not be exactly equal to each other, but each one is preserved by the turn.";
const WATER_NOTE =
  "Hint paints the part of each square below the horizontal line through the pivot. At the opening angle the AB square is full, half of the BC square is under the line and a corner of the CA square is; it is tempting to guess that the water keeps its total as the wheel turns. It does not: the line stays fixed while the squares tilt, so the total changes by thousands of square units. The square areas and their sum never change.";
const CONTROLS_NOTE =
  "The core's drags follow RightTrianglePD.UpdateRef: dragging A moves B's row too, dragging B translates the whole triangle, and dragging C moves B's column. Triangle clears the Demo flag, Go starts the rotor, Stop only stops the running flag (so Stop from Triangle still shows the triangle), Hint toggles the water, Turn adds steps and Reset returns the corners to the opening while keeping the mode and Hint.";

/** Example: the saved position from porting/live-fixtures/pyth-droodle.json. */
const SAVED_ARGS =
  '{"A":{"x":255,"y":295},"B":{"x":300,"y":295},"C":{"x":300,"y":205}}';
const GO_ARGS =
  '{"A":{"x":255,"y":295},"B":{"x":300,"y":295},"C":{"x":300,"y":205},"mode":"go","water":true,"turns":20}';

export function actions(): GameActions {
  return {
    pythagorean_identity: {
      describe:
        "Rebuild the Pythagorean Droodle with the real core and measure its three squares and its right angle. Optional A, B, C are { x, y } or [x, y] on the 550 x 500 board (y downward); with B at the meeting of A's row and C's column the corner at B is square, so a² + b² matches the area of the square on CA. The action returns a, b, c, each square's area, a² + b² against c², the core's identity a² + b² - c² and the dot product at B; drag B off the right angle to see it fail.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const a2 = f.a * f.a, b2 = f.b * f.b, c2 = f.c * f.c;
        return {
          ...reading(C, s, g, f),
          identity: {
            a2: r6(a2), b2: r6(b2), c2: r6(c2),
            a2PlusB2: r6(a2 + b2),
            holds: close(a2 + b2, c2, Math.max(1, c2)),
            coreIdentity: r6(f.identity),
            squaresMatchSides: {
              AB: close(f.squareAreas[0], a2, Math.max(1, a2)),
              BC: close(f.squareAreas[1], b2, Math.max(1, b2)),
              CA: close(f.squareAreas[2], c2, Math.max(1, c2)),
            },
          },
          note: IDENTITY_NOTE,
        };
      },
    },

    rigid_rotation: {
      describe:
        "Turn the wheel with the core's step move and check what a rigid rotation leaves alone. Corners and options are optional and validated as in pythagorean_identity; mode defaults to go (Triangle holds the wheel still) and turns defaults to 20 steps of about 1.75 degrees each. The action returns the pivot and radius before and after, each corner's distance from the pivot, the rotated corners, the right-angle dot product and the three square areas on both sides.",
      args: GO_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument", "go");
        const turns = intArg(args, "turns", 20);
        const moved = C.move(s, { type: "step", n: turns });
        if (!moved) throw new Error("rigid_rotation: the core refused the step move");
        const gm = C.compute(moved);
        const fm = C.facts(moved);
        if (!gm || !gm.finiteGeometry || !fm) throw new Error("rigid_rotation: the turned picture has no finite squares");
        const beforeR = radii(g), afterR = radii(gm);
        return {
          ...reading(C, s, g, f),
          rotation: {
            turns, addedStep: moved.step, moves: moved.moves, last: moved.last,
            angleDegrees: r6(fm.angle * 180 / Math.PI),
            pivotFixed: JSON.stringify([g.center.x, g.center.y]) === JSON.stringify([gm.center.x, gm.center.y]),
            centerBefore: pt(g.center), centerAfter: pt(gm.center),
            radiiBefore: beforeR.map(r6), radiiAfter: afterR.map(r6),
            radiiPreserved: beforeR.length === afterR.length && beforeR.every((v, i) => close(v, afterR[i], Math.max(1, v))),
            rotatedCorners: gm.rotated.map(pt),
            rightDotBefore: r6(rotatedDot(g.rotated)),
            rightDotAfter: r6(rotatedDot(gm.rotated)),
            squareAreasBefore: f.squareAreas.map(r6),
            squareAreasAfter: fm.squareAreas.map(r6),
            areasPreserved: f.squareAreas.every((v, i) => close(v, fm.squareAreas[i], Math.max(1, v))),
          },
          note: ROTATION_NOTE,
        };
      },
    },

    water_hint: {
      describe:
        "Paint the part of each square below the pivot line with Hint and compare the water at the opening angle with the water after turning. Corners and options are optional and validated as in pythagorean_identity; mode defaults to go and turns defaults to 20. The action returns each square's water area and the applet's fill branch on both sides, the water totals and their change, alongside the square areas that do not change.",
      args: GO_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument", "go");
        const turns = intArg(args, "turns", 20);
        const moved = C.move(s, { type: "step", n: turns });
        if (!moved) throw new Error("water_hint: the core refused the step move");
        const gm = C.compute(moved);
        const fm = C.facts(moved);
        if (!gm || !gm.finiteGeometry || !fm) throw new Error("water_hint: the turned picture has no finite squares");
        const bySquare = (areas: number[], branches: string[]) =>
          Object.fromEntries(C.SQUARE_NAMES.map((name, i) => [name, { waterArea: r6(areas[i]), branch: branches[i] }]));
        return {
          ...reading(C, s, g, f),
          water: {
            turns, angleDegrees: r6(fm.angle * 180 / Math.PI),
            openingTotal: r6(f.waterTotal), turnedTotal: r6(fm.waterTotal),
            change: r6(fm.waterTotal - f.waterTotal),
            conserved: close(fm.waterTotal, f.waterTotal, Math.max(1, f.waterTotal)),
            opening: bySquare(f.waterAreas, f.branches),
            turned: bySquare(fm.waterAreas, fm.branches),
            squareAreasBefore: f.squareAreas.map(r6),
            squareAreasAfter: fm.squareAreas.map(r6),
            waterLevel: r6(fm.waterLevel),
          },
          note: WATER_NOTE,
        };
      },
    },

    drag_and_modes: {
      describe:
        "Apply the core's own drags and controls and report exactly what each one changes. Corners and options are optional and validated as in pythagorean_identity; no extra arguments are needed. The action shows that dragging A keeps B's row, dragging B translates the whole triangle, dragging C keeps B's column, Stop from Triangle leaves the triangle visible, Hint toggles water, Turn ignores steps in Triangle mode, and Reset restores the opening corners.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const snap = (x: State) => ({
          A: pt(x.A), B: pt(x.B), C: pt(x.C),
          mode: x.mode, demo: x.demo, rt: x.rt, running: x.running,
          water: x.water, step: x.step, moves: x.moves, explored: x.explored,
          last: x.last, result: C.result(x),
        });
        const dragA = C.move(s, { type: "point", name: "A", point: { x: s.A.x + 10, y: s.A.y + 20 } });
        const dragB = C.move(s, { type: "point", name: "B", point: { x: s.B.x + 10, y: s.B.y - 20 } });
        const dragC = C.move(s, { type: "point", name: "C", point: { x: s.C.x + 20, y: s.C.y + 10 } });
        const go = C.move(s, { type: "mode", mode: "go" });
        const stop = C.move(s, { type: "mode", mode: "stop" });
        const water = C.move(s, { type: "water" });
        const step = C.move(s, { type: "step" });
        const reset = C.move(s, { type: "reset" });
        if (!dragA || !dragB || !dragC || !go || !stop || !water || !step || !reset) {
          throw new Error("drag_and_modes: the core refused a control");
        }
        return {
          ...reading(C, s, g, f),
          controls: {
            dragA: snap(dragA), dragB: snap(dragB), dragC: snap(dragC),
            go: snap(go), stopFromTriangle: snap(stop),
            hint: snap(water), turn: snap(step), reset: snap(reset),
            AKeepsBsRow: dragA.B.y === s.B.y + 20,
            BTranslatesTheTriangle: dragB.A.x === s.A.x + 10 && dragB.C.y === s.C.y - 20,
            CKeepsBsColumn: dragC.B.x === s.B.x + 20,
            stopKeepsTriangle: stop.mode === "stop" && stop.demo === false && stop.rt === false,
            hintTogglesWater: water.water !== s.water,
            turnIgnoredInTriangle: step.step === 0 && step.moves === 1,
            resetReturnsToStart: JSON.stringify([reset.A, reset.B, reset.C]) === JSON.stringify([C.START.A, C.START.B, C.START.C]),
          },
          legalMoves: C.legalMoves(s).map((m) => ({
            type: m.type, name: m.name ?? null, mode: m.mode ?? null,
          })),
          note: CONTROLS_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-droodle state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    mode: s.mode, demo: s.demo, water: s.water, step: s.step,
    result: C.result(s),
    reading: {
      ...reading(C, s, g, f),
      identity: {
        a2PlusB2: r6(f.a * f.a + f.b * f.b), c2: r6(f.c * f.c),
        holds: close(f.a * f.a + f.b * f.b, f.c * f.c, Math.max(1, f.c * f.c)),
      },
      note:
        "Track.state saves the three draggable corners, the mode, the Demo flag, the Hint flag and the wheel's step. The core rebuilds the same pivot, squares and water polygons and measures them afresh. "
        + `${IDENTITY_NOTE} ${ROTATION_NOTE} ${WATER_NOTE}`,
    },
  };
}
