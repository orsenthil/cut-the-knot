/*
 * run_game_logic actions and saved-position reader for Pappus Pyth.
 *
 * The real core is pappus-pyth/pappus-pyth-core.js, copied into
 * src/generated/cores/ at build time. A, B, C are a triangle; D and F set two
 * parallelograms on AC and BC. The core's E = D + C - A and G = F + C - B
 * close those parallelograms, their far edges DE and FG meet at H, and the
 * parallelogram on AB is A-B-M-L. Pressing Move shears the two shapes; every
 * number below is measured by that core (shoelace areas, frames and
 * intersections), never by a formula copied from the page's prose.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  width: number; height: number;
  A: Pt; B: Pt; C: Pt; D: Pt; F: Pt;
  stage: number;
  showNames: boolean;
  running: boolean;
  step: number; steps: number;
  moves: number; explored: boolean;
};
type Compute = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt; G: Pt; H: Pt;
  L: Pt; M: Pt; R: Pt; S: Pt; U: Pt; V: Pt;
  t1: Pt[][]; t2: Pt[][]; third: Pt[];
  finite: boolean;
  areaOne: number; areaTwo: number; areaThird: number;
};
type Frame = { one: Pt[]; two: Pt[]; t: number; g: Compute };
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; PARALLEL_EPS: number;
  HANDLES: string[]; STAGES: number[];
  T1_NAMES: string[][]; T2_NAMES: string[][];
  SLIDE_FROM: number[]; SLIDE_TO: number[]; REST: number[];
  start(options?: Json): State;
  compute(s: State): Compute;
  stepCount(s: State): number;
  frame(s: State): Frame;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  polygonArea(points: Pt[]): number;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
};

const core = (): Core => cores["pappus-pyth"].PappusPythCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const near = (a: number, b: number, tol = TOL): number | false =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b)) ? a : false;
const nearPoly = (a: Pt[], b: Pt[], tol = TOL): boolean =>
  a.length === b.length && a.every((p, i) =>
    Number.isFinite(p.x) && Number.isFinite(b[i].x) &&
    Math.abs(p.x - b[i].x) <= tol * Math.max(1, Math.abs(p.x), Math.abs(b[i].x)) &&
    Math.abs(p.y - b[i].y) <= tol * Math.max(1, Math.abs(p.y), Math.abs(b[i].y)));

const AREA_NOTE =
  "Pappus' generalisation of Euclid I.47 needs neither a right angle nor squares: any two parallelograms on AC and BC will do. With E = D + C - A and G = F + C - B and the far edges meeting at H, the core measures the signed shoelace areas of A-C-E-D, B-F-G-C and A-B-M-L. Their signed sum is zero because the first two quadrilaterals are walked in the opposite direction to the third; when both parallelograms stand outward their ordinary areas add to the one on AB, just as in the Pythagorean theorem. Drag a handle so one turns over and the ordinary sum becomes a difference, but the signed identity still holds.";
const SHEAR_NOTE =
  "The Move button shears each parallelogram: its base stays put while the opposite edge slides along itself, which keeps its area. The applet's Step advances Stage before the thread starts, so the running frame at stage k interpolates T1[SLIDE_FROM[k]] to T1[SLIDE_TO[k]] (and likewise T2) while the resting picture at stage k is T1/T2[REST[k]]. The core's frames are sampled at the first, middle and last frame of all four slides and their shoelace areas compared; the last frame is also checked against the stage's target quadrilateral.";
const DEGENERATE_NOTE =
  "When C is dragged onto AB the two far edges DE and FG are parallel, so the applet's GeoSDoub.Intersect returns NaN and the crossing H is not drawn. The core's exact intersection agrees that there is no finite crossing. This is the degenerate case the page mentions; the area identity cannot be read from a picture with no H.";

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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted handles and options keep the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles and options");
  const width = numArg(args, "width", C.WIDTH);
  const height = numArg(args, "height", C.HEIGHT);
  if (!(width > 0) || !(height > 0)) throw new Error(`"width" and "height" must be positive, got ${width} and ${height}`);
  const base = C.start({ width, height });
  const stage = intArg(args, "stage", 0);
  if (!C.STAGES.includes(stage)) {
    throw new Error(`argument "stage" must be one of ${C.STAGES.join(", ")}, got ${stage}`);
  }
  const s = C.start({
    width, height,
    A: pointArg(args, "A", base.A), B: pointArg(args, "B", base.B),
    C: pointArg(args, "C", base.C), D: pointArg(args, "D", base.D),
    F: pointArg(args, "F", base.F),
    stage, showNames: boolArg(args, "showNames", false),
  });
  s.running = boolArg(args, "running", false);
  s.step = intArg(args, "step", 0);
  s.steps = intArg(args, "steps", 0);
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const f = C.frame(s);
  const signedSum = g.areaOne + g.areaTwo + g.areaThird;
  const outward = g.areaOne * g.areaTwo > 0 && g.areaOne * g.areaThird < 0;
  const ordinarySum = Math.abs(g.areaOne) + Math.abs(g.areaTwo);
  const ordinaryThird = Math.abs(g.areaThird);
  return {
    stage: s.stage,
    running: s.running,
    finite: g.finite,
    frame: { step: s.step, steps: s.steps, t: r6(f.t) },
    drawn: {
      one: f.one.map(pt),
      two: f.two.map(pt),
      shapeOne: C.T1_NAMES[s.running ? C.SLIDE_FROM[s.stage] : C.REST[s.stage]].join("-"),
      shapeTwo: C.T2_NAMES[s.running ? C.SLIDE_FROM[s.stage] : C.REST[s.stage]].join("-"),
    },
    derived: {
      E: pt(g.E), G: pt(g.G), H: pt(g.H), L: pt(g.L), M: pt(g.M),
      R: pt(g.R), S: pt(g.S), U: pt(g.U), V: pt(g.V),
    },
    areas: {
      onAC: sig(g.areaOne), onBC: sig(g.areaTwo), onAB: sig(g.areaThird),
      signedSum: sig(signedSum),
      ordinarySum: sig(ordinarySum), ordinaryOnAB: sig(ordinaryThird),
    },
    signedIdentityHolds: g.finite && near(signedSum, 0) !== false,
    outwardParallelograms: outward,
    ordinarySumHolds: outward && near(ordinarySum, ordinaryThird) !== false,
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"width":400,"height":300,' +
  '"A":{"x":108.26315789473685,"y":200},"B":{"x":294.7368421052631,"y":200},' +
  '"C":{"x":181,"y":120},"D":{"x":39.26315789473685,"y":163},' +
  '"F":{"x":360.7368421052631,"y":163},"stage":0,"showNames":false,' +
  '"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    signed_area_identity: {
      describe:
        "Measure Pappus' generalisation of Euclid I.47 on the five draggable handles A, B, C, D, F of the 400 x 300 board (each {x, y} or [x, y]; omit any for the page's opening picture). The core closes the two parallelograms A-C-E-D and B-F-G-C, meets their far edges at H, builds A-B-M-L on the third side and reports the signed shoelace area of each quadrilateral. The signed identity area(ACED) + area(BFGC) + area(ABML) = 0 always holds; the ordinary magnitudes add when both parallelograms are outward, and a flipped one turns the sum into a difference. Non-finite points and bad options are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), F: pt(s.F) },
          quadrilaterals: {
            onAC: { vertices: C.T1_NAMES[0], points: C.compute(s).t1[0].map(pt) },
            onBC: { vertices: C.T2_NAMES[0], points: C.compute(s).t2[0].map(pt) },
            onAB: { vertices: ["A", "B", "M", "L"], points: C.compute(s).third.map(pt) },
          },
          ...reading(C, s),
          note: AREA_NOTE,
        };
      },
    },

    four_shear_stages: {
      describe:
        "Walk the applet's four Move stages on the same five handles and check that each shear preserves area. For each stage the core's rest frame and the first, middle and last frame of its slide are measured with the shoelace formula; the final frame is compared with the stage's target quadrilateral, and ticking to the end is compared with the picture left on screen. The stage, shape names, from/to table indices, frame count, sampled areas and three pass flags are reported. The core advances Stage before a slide, so the frame's from/to indices are one step ahead of the resting shape, exactly as in the applet's Step().",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s0 = readState(C, args);
        const g = C.compute(s0);
        let state = { ...s0, running: false, step: 0, steps: 0 };
        const stages = [];
        for (let i = 0; i < C.STAGES.length; i++) {
          const stage = state.stage;
          const rest = C.frame(state);
          const running = C.move(state, { type: "move" });
          if (!running) throw new Error(`the core refused to start the slide at stage ${stage}`);
          // Step() advances the stage before the slide, so the frame's tables
          // are indexed by the stage the core is now in, not the resting one.
          const slideStage = running.stage;
          const from = C.SLIDE_FROM[slideStage], to = C.SLIDE_TO[slideStage];
          const first = C.frame({ ...running, step: 0 });
          const firstOne = C.polygonArea(first.one);
          const firstTwo = C.polygonArea(first.two);
          const rawSamples = [0, Math.floor(running.steps / 2), running.steps].map((frame) => {
            const f = C.frame({ ...running, step: frame });
            return { frame, t: frame / running.steps, one: C.polygonArea(f.one), two: C.polygonArea(f.two) };
          });
          const samples = rawSamples.map((s) => ({
            frame: s.frame, t: r6(s.t), oneArea: sig(s.one), twoArea: sig(s.two),
          }));
          const last = C.frame({ ...running, step: running.steps });
          let stopped = running;
          for (let frame = 0; frame <= running.steps; frame++) {
            const next = C.move(stopped, { type: "tick" });
            if (!next) break;
            stopped = next;
          }
          const after = C.frame(stopped);
          stages.push({
            stage,
            slideStage,
            restingShapes: {
              one: C.T1_NAMES[C.REST[stage]].join("-"),
              two: C.T2_NAMES[C.REST[stage]].join("-"),
              oneArea: sig(C.polygonArea(rest.one)),
              twoArea: sig(C.polygonArea(rest.two)),
            },
            slide: {
              fromShapes: [C.T1_NAMES[from].join("-"), C.T2_NAMES[from].join("-")],
              toShapes: [C.T1_NAMES[to].join("-"), C.T2_NAMES[to].join("-")],
              frames: running.steps + 1,
              samples,
              areasPreserved: near(C.polygonArea(last.one), firstOne) !== false &&
                near(C.polygonArea(last.two), firstTwo) !== false &&
                rawSamples.every((s) =>
                  near(s.one, firstOne) !== false && near(s.two, firstTwo) !== false),
              endsAtTarget: nearPoly(last.one, g.t1[to]) && nearPoly(last.two, g.t2[to]),
              stopMatchesFirstFrame: !stopped.running &&
                nearPoly(after.one, first.one) && nearPoly(after.two, first.two),
            },
          });
          state = { ...running, running: false, step: 0, steps: 0 };
        }
        return {
          board: { width: s0.width, height: s0.height },
          framesPerSlide: C.stepCount(s0) + 1,
          stages,
          allAreasPreserved: stages.every((s) => s.slide.areasPreserved),
          allEndAtTarget: stages.every((s) => s.slide.endsAtTarget),
          allStopAtFirstFrame: stages.every((s) => s.slide.stopMatchesFirstFrame),
          note: SHEAR_NOTE,
        };
      },
    },

    parallel_far_edges: {
      describe:
        "Put C on side AB (or pass a C point) and measure the degenerate picture the page warns about: DE and FG are parallel, so the applet's intersection gives NaN and H is not drawn. The core also runs its exact intersection to confirm there is no finite crossing, and reports the areas it can still measure. The five handles take {x, y} or [x, y] and are clamped to the board; bad points are rejected.",
      args: '{"C":[200,200]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const midpoint = { x: (s.A.x + s.B.x) / 2, y: (s.A.y + s.B.y) / 2 };
        const c = pointArg(args, "C", midpoint);
        const moved = C.move(s, { type: "point", name: "C", point: c });
        if (!moved) throw new Error("the core refused that position for C");
        const g = C.compute(moved);
        const exact = C.intersectExact(g.D, g.E, g.F, g.G);
        return {
          handles: {
            A: pt(moved.A), B: pt(moved.B), C: pt(moved.C),
            D: pt(moved.D), F: pt(moved.F),
          },
          crossingH: pt(g.H),
          crossingDrawn: g.finite,
          exactIntersection: exact === null ? null : pt(exact),
          areas: {
            onAC: sig(g.areaOne), onBC: sig(g.areaTwo), onAB: sig(g.areaThird),
          },
          moves: moved.moves,
          result: C.result(moved),
          note: DEGENERATE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pappus Pyth state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saves with Track.state(state).
    width: s.width, height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), F: pt(s.F),
    stage: s.stage,
    showNames: s.showNames,
    running: s.running,
    step: s.step, steps: s.steps,
    moves: s.moves, explored: s.explored,
    // The core's reading of the very same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the board size, the five draggable handles, the current stage and slide frame, the names checkbox, the move count and the explored flag; the core rebuilds E, G, H, L, M, R, S, U and V from those spots and measures the three quadrilateral areas and the picture drawn at this stage. "
        + `${AREA_NOTE} ${SHEAR_NOTE}`,
    },
  };
}
