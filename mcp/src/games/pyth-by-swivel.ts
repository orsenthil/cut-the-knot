/*
 * run_game_logic actions and saved-position reader for Pyth By Swivel.
 *
 * The real core is pyth-by-swivel/pyth-by-swivel-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 450 x 400 SVG (y downward). Step
 * walks the four pictures of Bottcher's swivel dissection, the dashed axis is
 * the perpendicular bisector of EF (a half turn in space about it swaps E/F,
 * D/D', G/G', C/C' and L/M), and the last picture tiles the square on AB.
 * Dragging C across AB keeps the right angle but stops the pieces fitting.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  width: number; height: number; A: Pt; B: Pt; C: Pt; angle: number;
  stage: number; running: boolean; istep: number; mstep: number;
  showNames: boolean; moves: number; explored: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt; G: Pt;
  Cp: Pt; Dp: Pt; Gp: Pt; L: Pt; M: Pt; Mp: Pt; Lp: Pt;
  Axis: { a: Pt; b: Pt }; circle: { centre: Pt; radius: number };
};
type Measurements = {
  a: number; b: number; c: number; a2b2: number; c2: number;
  rightAngle: number; angleAtA: number;
  squareArea: number; piecesArea: number; redArea: number; blueArea: number;
};
type TurnedGroup = { centre: Pt; polys: Pt[][] };
type Core = {
  WIDTH: number; HEIGHT: number; START_ANGLE: number; RIGHT: number; STAGES: number;
  pt(x: number, y: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  turn(p: Pt, c: Pt, angle: number): Pt;
  orientation(p: Pt, q: Pt, r: Pt): number;
  start(options?: Json): State;
  geometry(state: State): Geometry;
  slidingTargets(g: Geometry): { from: Pt[]; to: Pt[] }[];
  slidingPolys(state: State, t: number): Pt[][];
  fillPolys(g: Geometry): Pt[][];
  turnedPolys(state: State, angle: number): TurnedGroup[];
  step(state: State): State | null;
  frame(state: State): number;
  tick(state: State): State | null;
  finish(state: State): State;
  names(state: State): string[];
  namedPoints(state: State): Record<string, Pt>;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  measurements(state: State): Measurements;
  result(state: State): string | null;
};

const core = (): Core => cores["pyth-by-swivel"].PythBySwivelCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= 1e-6 * Math.max(1, scale);
const scaleOf = (...values: number[]): number =>
  Math.max(1, ...values.map((v) => Math.abs(v)));
const samePoint = (p: Pt, q: Pt): boolean =>
  close(p.x, q.x, scaleOf(p.x, q.x)) && close(p.y, q.y, scaleOf(p.y, q.y));

function numArg(args: Json, key: string, fallback: number, min = -Infinity, max = Infinity): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a number from ${min} to ${max}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const n = numArg(args, key, fallback, min, max);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A point as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt | null): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return fallback ? { ...fallback } : null;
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

/** A real core state: the page's Track.state fields, validated and rebuilt. */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of points and options`);
  const o: Json = {
    width: numArg(args, "width", C.WIDTH, 1, 10000),
    height: numArg(args, "height", C.HEIGHT, 1, 10000),
    angle: numArg(args, "angle", C.START_ANGLE, 1e-9, Math.PI - 1e-9),
    showNames: boolArg(args, "showNames", false),
  };
  for (const name of ["A", "B", "C"] as const) {
    const p = pointArg(args, name, null);
    if (p) o[name] = p;
  }
  const s0 = C.start(o);
  return {
    ...s0,
    stage: intArg(args, "stage", s0.stage, 0, C.STAGES - 1),
    running: boolArg(args, "running", s0.running),
    istep: intArg(args, "istep", s0.istep, -1, 100000),
    mstep: intArg(args, "mstep", s0.mstep, -1, 100000),
    moves: intArg(args, "moves", s0.moves, 0, 1000000),
    explored: boolArg(args, "explored", s0.explored),
  };
}

function measured(C: Core, s: State): { g: Geometry; m: Measurements } {
  const m = C.measurements(s);
  const needed = [m.a, m.b, m.c, m.a2b2, m.c2, m.rightAngle, m.angleAtA,
    m.squareArea, m.piecesArea, m.redArea, m.blueArea];
  if (!needed.every(Number.isFinite)) {
    throw new Error("the construction has no finite lengths or areas; move C off the parallel position");
  }
  return { g: C.geometry(s), m };
}

/** What every action and position() says about one picture. */
function reading(C: Core, s: State, m: Measurements) {
  const blueTarget = m.a * m.b;
  const redTarget = m.c * m.c - blueTarget;
  return {
    board: { width: s.width, height: s.height },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(m.a), b: r6(m.b), c: r6(m.c),
      angleAtA: r6(m.angleAtA), angleAtADegrees: r6(m.angleAtA * 180 / Math.PI),
      rightAngleCos: r6(m.rightAngle),
    },
    pythagoras: {
      a2PlusB2: r6(m.a2b2), c2: r6(m.c2),
      error: r6(Math.abs(m.a2b2 - m.c2)),
      holds: close(m.a2b2, m.c2, Math.max(1, m.c2)),
    },
    square: { side: r6(m.c), area: r6(m.squareArea) },
    pieces: {
      blueArea: r6(m.blueArea), aTimesB: r6(blueTarget),
      redArea: r6(m.redArea), restOfSquare: r6(redTarget),
      totalPiecesArea: r6(m.piecesArea),
      fillsSquare: close(m.piecesArea, m.squareArea, Math.max(1, m.squareArea)),
    },
    animation: {
      stage: s.stage, running: s.running, istep: s.istep, mstep: s.mstep,
      frame: r6(C.frame(s)), names: C.names(s),
    },
    result: C.result(s),
  };
}

const STAGES_NOTE =
  "Step starts an animation of trunc(|AB| / 2) frames, the button is locked while it runs, and each finished animation advances the stage 0 -> 1 -> 2 -> 3 -> 0. Stage 0 slides the two half-squares, stage 1 recolours eight triangles, stage 2 turns two pieces a quarter turn, and stage 3 is the finished square on AB with no point labels.";
const SWIVEL_NOTE =
  "EF's perpendicular bisector is the axis: in three dimensions a half turn about it swaps E with F, D with D', G with G', C with C' and L with M, so each pair's midpoint lies on the axis and its segment is perpendicular to it. The applet then turns two pieces by 90 degrees about D' and A; with the fixed directions of the applet F lands on C', M on M', B on G', G' on B, E on C and L on L'.";
const AREA_NOTE =
  "C rides on the circle with diameter AB, so the angle at C is right and a² + b² = c². The six pieces have total area a·b + (c² − a·b) = c², which is the area of the square AB D' G' on the hypotenuse.";
const MIRROR_NOTE =
  "The applet's turn directions are fixed, so the dissection only tiles while C stays on the side of AB where the picture starts. Reflect C across AB and the right angle (and a² + b² = c²) survives, but the pieces overlap instead of filling the square.";

/** Example: the saved position from porting/live-fixtures/pyth-by-swivel.json. */
const SAVED_ARGS =
  '{"width":450,"height":400,"A":{"x":121.42105263157896,"y":320},' +
  '"B":{"x":331.57894736842104,"y":320},' +
  '"C":{"x":173.96052631578956,"y":228.9989621760194},' +
  '"angle":1.0471975511965976,"stage":0,"running":false,"istep":0,"mstep":-1,' +
  '"showNames":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    four_stages: {
      describe:
        "Walk all four Step pictures with the real core. A, B, C, angle, width, height, showNames and the animation fields are optional and validated as in area_tiling; the picture must be still (running false). The action reports each stage's frame count, the stage it reaches, the names shown and the move count, then whether four Steps return to the opening stage.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        let s = readState(C, args, "argument");
        if (s.running) throw new Error("four_stages needs a still picture: set running to false");
        const startingStage = s.stage;
        const steps = [];
        for (let i = 0; i < C.STAGES; i++) {
          const started = C.step(s);
          if (!started) throw new Error(`four_stages: the core refused Step from stage ${s.stage}`);
          const done = C.finish(started);
          steps.push({
            fromStage: s.stage,
            animationFrames: started.mstep,
            firstFrame: r6(C.frame(started)),
            finishedStage: done.stage,
            names: C.names(done),
            moves: done.moves,
            result: C.result(done),
          });
          s = done;
        }
        return {
          startingStage,
          stages: steps,
          cycleReturnsToStart: s.stage === startingStage,
          movesAfterFourSteps: s.moves,
          note: STAGES_NOTE,
        };
      },
    },

    swivel_transforms: {
      describe:
        "Measure the two moves that rearrange the pieces with the real core: the half turn about the axis through the midpoint of EF, and the 90-degree turns about D' and A. A, B, C and the other picture fields are optional and validated as in area_tiling; degrees is optional and defaults to 90 (between -360 and 360). The action reports each half-turn pair's midpoint on the axis and perpendicular segment, and where each turned point lands against its target.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const { g } = measured(C, s);
        const degrees = numArg(args, "degrees", 90, -360, 360);
        const angle = degrees * Math.PI / 180;
        const direction = C.sub(g.Axis.b, g.Axis.a);
        const axisScale = Math.max(1, C.dist(g.Axis.a, g.Axis.b));
        const pair = (name: string, from: Pt, to: Pt) => {
          const mid = C.midpoint(from, to);
          const along = Math.abs(C.cross(direction, C.sub(mid, g.Axis.a)));
          const across = Math.abs(C.dot(C.sub(to, from), direction));
          return {
            name, from: pt(from), to: pt(to), midpoint: pt(mid),
            midpointOnAxis: along <= 1e-6 * axisScale * scaleOf(mid.x, mid.y),
            segmentPerpendicularToAxis:
              across <= 1e-6 * axisScale * scaleOf(C.dist(from, to)),
          };
        };
        const halfTurnPairs = [
          pair("E-F", g.E, g.F),
          pair("D-D'", g.D, g.Dp),
          pair("G-G'", g.G, g.Gp),
          pair("C-C'", g.C, g.Cp),
          pair("L-M", g.L, g.M),
        ];
        const landings = [
          { name: "F about D' to C'", from: g.F, centre: g.Dp, target: g.Cp },
          { name: "M about D' to M'", from: g.M, centre: g.Dp, target: g.Mp },
          { name: "B about D' to G'", from: g.B, centre: g.Dp, target: g.Gp },
          { name: "G' about A to B", from: g.Gp, centre: g.A, target: g.B },
          { name: "E about A to C", from: g.E, centre: g.A, target: g.C },
          { name: "L about A to L'", from: g.L, centre: g.A, target: g.Lp },
        ].map((t) => {
          const actual = C.turn(t.from, t.centre, angle);
          return {
            name: t.name, actual: pt(actual), target: pt(t.target),
            matches: samePoint(actual, t.target),
          };
        });
        return {
          axis: {
            a: pt(g.Axis.a), b: pt(g.Axis.b),
            midpointOfEF: pt(C.midpoint(g.E, g.F)),
            direction: pt(direction),
            throughMidpointOfEF: samePoint(g.Axis.a, C.midpoint(g.E, g.F)),
          },
          halfTurnPairs,
          everyPairSwapped: halfTurnPairs.every((p) => p.midpointOnAxis && p.segmentPerpendicularToAxis),
          quarterTurn: {
            degrees: r6(degrees),
            centres: { Dp: pt(g.Dp), A: pt(g.A) },
            landings,
            allLandOnTarget: landings.every((t) => t.matches),
          },
          turnedPieces: C.turnedPolys(s, angle).map((group) => ({
            centre: pt(group.centre), pieces: group.polys.map((poly) => poly.length),
          })),
          eightPieces: C.fillPolys(g).length,
          note: SWIVEL_NOTE,
        };
      },
    },

    area_tiling: {
      describe:
        "Rebuild the saved right triangle with the real core and check the area proof behind a² + b² = c². Optional A, B, C accept { x, y } or [x, y]; width, height and angle (radians) must be finite, stage is 0 to 3, and running, istep, mstep, showNames, moves and explored have their saved types. The action returns the two leg lengths and hypotenuse, a² + b² against c², the blue area against a·b, the red area against c² − a·b, and whether all pieces fill the square on AB.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const { g, m } = measured(C, s);
        return {
          ...reading(C, s, m),
          blueMatchesAB: close(m.blueArea, m.a * m.b, Math.max(1, m.a * m.b)),
          redMatchesRest: close(m.redArea, m.c * m.c - m.a * m.b, Math.max(1, m.c * m.c)),
          eightPieces: C.fillPolys(g).length,
          note: AREA_NOTE,
        };
      },
    },

    mirrored_side: {
      describe:
        "Drag C to the other side of AB with the real core and compare the two pictures. A, B, C and the other picture fields are optional and validated as in area_tiling; targetC is an optional { x, y } or [x, y] destination (by default C reflected across the line AB). The action reports which side of AB C is on, the right-angle cosine, a² + b² against c², and the square's area against the pieces' area before and after.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const { m: before } = measured(C, s);
        const v = C.sub(s.B, s.A);
        const len2 = v.x * v.x + v.y * v.y;
        if (!Number.isFinite(len2) || len2 <= 0) throw new Error("mirrored_side: A and B coincide");
        const t = ((s.C.x - s.A.x) * v.x + (s.C.y - s.A.y) * v.y) / len2;
        const foot = C.add(s.A, { x: t * v.x, y: t * v.y });
        const reflected = { x: 2 * foot.x - s.C.x, y: 2 * foot.y - s.C.y };
        const target = pointArg(args, "targetC", reflected);
        if (!target) throw new Error("mirrored_side: no target for C");
        const moved = C.move(s, { type: "point", name: "C", point: target });
        if (!moved) throw new Error("mirrored_side: the core refused the drag of C");
        const { m: after } = measured(C, moved);
        const sideOf = (state: State) => C.orientation(state.A, state.B, state.C);
        const report = (m: Measurements, state: State) => ({
          C: pt(state.C),
          side: sideOf(state),
          rightAngleCos: r6(m.rightAngle),
          a2PlusB2: r6(m.a2b2), c2: r6(m.c2),
          pythagorasHolds: close(m.a2b2, m.c2, Math.max(1, m.c2)),
          squareArea: r6(m.squareArea), piecesArea: r6(m.piecesArea),
          fillsSquare: close(m.piecesArea, m.squareArea, Math.max(1, m.squareArea)),
        });
        return {
          targetC: pt(target),
          before: report(before, s),
          after: {
            ...report(after, moved),
            angleAtADegrees: r6(after.angleAtA * 180 / Math.PI),
            moves: moved.moves, result: C.result(moved),
          },
          crossedAB: sideOf(s) !== sideOf(moved),
          note: MIRROR_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-by-swivel state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  const { m } = measured(C, s);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    saved: {
      width: s.width, height: s.height,
      A: pt(s.A), B: pt(s.B), C: pt(s.C), angle: r6(s.angle),
      stage: s.stage, running: s.running, istep: s.istep, mstep: s.mstep,
      showNames: s.showNames, moves: s.moves, explored: s.explored,
    },
    result: C.result(s),
    reading: {
      ...reading(C, s, m),
      note:
        "Track.state saves the board size, the three triangle corners, the stored angle at A and the Step animation fields. The core rebuilds C on Thales' circle, measures the two legs and the hypotenuse, and checks the areas of the six pieces against the square on AB. "
        + `${STAGES_NOTE} ${SWIVEL_NOTE} ${AREA_NOTE} ${MIRROR_NOTE}`,
    },
  };
}
