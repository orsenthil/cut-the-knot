/*
 * run_game_logic actions and saved-position reader for Sliding Pythagoras.
 *
 * The real core is pyth-69-pww/pyth-69-pww-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are the page's 450 x 378 SVG board, y downward. ABC is right-
 * angled at C (the applet builds C from the 30-degree angle at A and 60 at B).
 * Pressing Move slides three copies of ABC by one rigid translation each:
 * yellow by B-C (length a), pink by A-C (length b), bluish by Ap-A (length c).
 * The pentagon A-B-Cq-Mq-Cp holds (the two leg squares + three copies) at one
 * end and (the hypotenuse square + the same three copies) at the other, which
 * is the dissection proof of a² + b² = c². There is no win or loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; angle: number;
  moveIn: boolean; running: boolean; step: number; mstep: number;
  anim: { mstep: number; triangles: { V: Pt[]; Target: Pt[] }[] } | null;
  showNames: boolean; complete: boolean; moves: number; explored: boolean;
};
type Geometry = {
  Cq: Pt; Aq: Pt; Bq: Pt; Cp: Pt; Ap: Pt; Bp: Pt;
  M: Pt; Mp: Pt; Mq: Pt; Cr: Pt; noDraw: boolean;
};
type Facts = {
  a: number; b: number; c: number; triangleArea: number;
  squareLegs: number; squareHyp: number; frameArea: number;
  rightDot: number; noDraw: boolean;
};
type Triangle = { name: string; V: Pt[]; Target: Pt[] };
type Core = {
  WIDTH: number; HEIGHT: number; ANGLE_A: number; HALF_PI: number;
  PARALLEL_EPS: number; EDGE: number;
  OPEN: { plain: { A: Pt; B: Pt }; complete: { A: Pt; B: Pt } };
  COLOURS: string[]; TRIANGLE_NAMES: string[];
  add: (p: Pt, q: Pt) => Pt;
  sub: (p: Pt, q: Pt) => Pt;
  dist: (p: Pt, q: Pt) => number;
  finite: (p: Pt | null | undefined) => boolean;
  start: (options?: Json) => State;
  legalMoves: (state: State) => Json[];
  move: (state: State, m: Json) => State | null;
  result: (state: State) => string | null;
  geometry: (state: State) => Geometry;
  triangleSet: (state: State, moveIn: boolean) => Triangle[];
  slideAt: (anim: NonNullable<State["anim"]>, step: number) => Pt[][];
  frame: (state: State) => Pt[];
  facts: (state: State) => Facts;
};

const core = (): Core => cores["pyth-69-pww"].Pyth69PWWCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* The page's saved picture (porting/live-fixtures/pyth-69-pww.json). */
const SAVED_A: Pt = { x: 121.42105263157896, y: 330.75 };
const SAVED_B: Pt = { x: 331.57894736842104, y: 330.75 };
const SAVED_C: Pt = { x: 279.0394736842105, y: 239.74896217601938 };
const SAVED_ANGLE = 0.5235987755982988;
const SAVED_ARGS =
  '{"A":{"x":121.42105263157896,"y":330.75},' +
  '"B":{"x":331.57894736842104,"y":330.75},' +
  '"C":{"x":279.0394736842105,"y":239.74896217601938},' +
  '"angle":0.5235987755982988,"moveIn":true,"moves":1,"explored":true,' +
  '"showNames":false,"complete":false}';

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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function movesArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real, non-degenerate core state rebuilt from optional corners and options. */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const angle = args.angle === undefined || args.angle === null ? SAVED_ANGLE : Number(args.angle);
  if (!Number.isFinite(angle) || angle < 0 || angle > C.HALF_PI) {
    throw new Error(`argument "angle" must be between 0 and pi/2 radians, got ${JSON.stringify(args.angle)}`);
  }
  const s = C.start({
    A: pointArg(args, "A", SAVED_A),
    B: pointArg(args, "B", SAVED_B),
    angle,
    complete: boolArg(args, "complete", false),
    showNames: boolArg(args, "showNames", false),
  });
  // start() derives C from the angle at A; honour an explicitly supplied C.
  s.C = pointArg(args, "C", s.C);
  s.moveIn = boolArg(args, "moveIn", s.moveIn);
  s.moves = movesArg(args, "moves", s.moves);
  s.explored = boolArg(args, "explored", s.explored);
  const g = C.geometry(s);
  const f = C.facts(s);
  if (!C.finite(s.C) || g.noDraw || !Number.isFinite(f.frameArea) || f.triangleArea <= 0) {
    throw new Error(`${where}: that corner angle collapses the intersection; move the corners apart`);
  }
  return { s, g, f };
}

/** What every action says about one legal picture. */
function reading(C: Core, s: State, f: Facts) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(f.a), b: r6(f.b), c: r6(f.c),
      angleAtA: r6(s.angle), rightAngleAt: "C",
      rightDot: r6(f.rightDot),
    },
    options: {
      moveIn: s.moveIn, moves: s.moves, explored: s.explored,
      showNames: s.showNames, complete: s.complete,
    },
    result: C.result(s),
  };
}

/** Run all ticks of one Move until the applet's Step loop stops. */
function finish(C: Core, s: State): State {
  let cur = s;
  let guard = 0;
  while (cur.running && guard++ < 1e5) {
    const next = C.move(cur, { type: "tick" });
    if (!next) break;
    cur = next;
  }
  return cur;
}

/* Explanation shared by the action descriptions and the position reading. */
const SLIDE_NOTE =
  "The core starts a slide with m = floor(|AB|/4) frames and puts each copy's corner at V + (k/m)(T - V) for k = 0..m. The same offset is used at all three corners, so each copy is translated rigidly, never turned: yellow by B-C (length a), pink by A-C (length b), bluish by Ap-A (length c). The action measures the three offsets and their drift across the frames.";
const FRAME_NOTE =
  "The black frame is the pentagon A-B-Cq-Mq-Cp. It holds the two leg squares plus three copies of ABC at one end of the slide and the hypotenuse square plus the same three copies at the other. Since a translation keeps area, a² + b² + 3(ab/2) = c² + 3(ab/2), hence a² + b² = c². The action measures the frame against both fillings and checks the identity.";
const CYCLE_NOTE =
  "Move flips the slide direction and restarts the frame counter at floor(|AB|/4); Step ticks until the counter passes m. A second Move slides the three copies back, so after two presses the derived triangle positions match the opening picture exactly.";
const QUIRK_NOTE =
  "Two quirks of the applet are kept: m is truncated, so a hypotenuse shorter than 4 gives m = 0 and the interpolation divides by zero (NaN frames); and GeoSDoub.Intersect calls a line pair parallel when |det| < 1, so a collapsed angle returns NaN corners and no drawing.";

export function actions(): GameActions {
  return {
    slide_translations: {
      describe:
        "Start a slide with the real core and measure the three rigid translations and the frame count m = floor(|AB|/4). Optional A, B, C are { x, y } or [x, y] on the 450 x 378 board, with angle, complete, showNames, moveIn, moves and explored as options; defaults are the saved page position. Each coloured copy reports its offset vector and length against a, b and c, plus the largest drift among its three corners and three sample frames.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f } = readState(C, args, "argument");
        const started = C.move(s, { type: "move" });
        if (!started || !started.anim) throw new Error("the core refused to start a slide from that picture");
        const anim = started.anim;
        const mstep = Math.floor(C.dist(s.A, s.B) / 4);
        const tol = 1e-6 * Math.max(1, f.c);
        const expected = [f.a, f.b, f.c];
        const translations = anim.triangles.map((tri, i) => {
          const d = C.sub(tri.Target[0], tri.V[0]);
          let drift = 0;
          for (let k = 0; k < tri.V.length; k++) {
            const dk = C.sub(tri.Target[k], tri.V[k]);
            drift = Math.max(drift, Math.abs(dk.x - d.x), Math.abs(dk.y - d.y));
          }
          const length = C.dist(tri.V[0], tri.Target[0]);
          return {
            name: C.TRIANGLE_NAMES[i],
            vector: { x: r6(d.x), y: r6(d.y) },
            length: r6(length),
            targetLength: r6(expected[i]),
            drift: r6(drift),
            isRigid: drift < tol && Math.abs(length - expected[i]) < tol,
          };
        });
        const sampleFrames = [0, Math.floor(mstep / 2), mstep].map((k) => ({
          frame: k, t: r6(anim.mstep === 0 ? NaN : k / anim.mstep),
          yellowCorners: C.slideAt(anim, k)[0].map(pt),
        }));
        return {
          ...reading(C, s, f),
          slide: {
            mstep, coreMstep: anim.mstep, direction: s.moveIn ? "in" : "out",
            moving: started.running, stepsAtStart: started.step,
          },
          translations,
          allRigid: translations.every((t) => t.isRigid),
          sampleFrames,
          tolerance: tol,
          note: SLIDE_NOTE,
        };
      },
    },

    frame_area_proof: {
      describe:
        "Measure the pentagon frame and both of its fillings with the real core, then check a² + b² = c². Optional A, B, C, angle and the option flags are validated as in slide_translations. The action reports a, b, c, the triangle area, the three copies' total area, the two leg squares, the hypotenuse square and the frame against each filling.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f } = readState(C, args, "argument");
        const a2 = f.a * f.a;
        const b2 = f.b * f.b;
        const threeCopies = 3 * f.triangleArea;
        const legsPlusCopies = f.squareLegs + threeCopies;
        const hypPlusCopies = f.squareHyp + threeCopies;
        const tol = 1e-6 * Math.max(1, f.frameArea);
        return {
          ...reading(C, s, f),
          dissection: {
            a2: r6(a2), b2: r6(b2), a2PlusB2: r6(f.squareLegs),
            c2: r6(f.squareHyp),
            triangleArea: r6(f.triangleArea), threeCopies: r6(threeCopies),
            legsPlusCopies: r6(legsPlusCopies),
            hypPlusCopies: r6(hypPlusCopies),
            frameArea: r6(f.frameArea),
            frameAreaGapFromLegs: r6(f.frameArea - legsPlusCopies),
            frameAreaGapFromHyp: r6(f.frameArea - hypPlusCopies),
          },
          pythagoras: Math.abs(f.squareLegs - f.squareHyp) < tol,
          frameFilledBothWays:
            Math.abs(f.frameArea - legsPlusCopies) < tol &&
            Math.abs(f.frameArea - hypPlusCopies) < tol,
          tolerance: tol,
          note: FRAME_NOTE,
        };
      },
    },

    move_cycle: {
      describe:
        "Press Move twice with the real core, stepping each slide to its end, and verify the copies return to their opening positions. Optional A, B, C, angle and the option flags are validated as in slide_translations. The action reports m, the ticks per slide, the move count added and the largest difference between the opening and the twice-slid triangle corners.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f } = readState(C, args, "argument");
        const before = C.triangleSet(s, s.moveIn).map((tri) => tri.V);
        const first = C.move(s, { type: "move" });
        if (!first) throw new Error("the core refused the first Move press");
        const afterFirst = finish(C, first);
        const second = C.move(afterFirst, { type: "move" });
        if (!second) throw new Error("the core refused the second Move press");
        const afterSecond = finish(C, second);
        const after = C.triangleSet(afterSecond, afterSecond.moveIn).map((tri) => tri.V);
        let drift = 0;
        for (let i = 0; i < before.length; i++) {
          for (let k = 0; k < before[i].length; k++) {
            drift = Math.max(drift,
              Math.abs(before[i][k].x - after[i][k].x),
              Math.abs(before[i][k].y - after[i][k].y));
          }
        }
        const tol = 1e-6 * Math.max(1, f.c);
        return {
          ...reading(C, s, f),
          cycle: {
            mstep: Math.floor(C.dist(s.A, s.B) / 4),
            ticksPerSlide: afterFirst.step,
            firstDirection: s.moveIn ? "in" : "out",
            movesAdded: afterSecond.moves - s.moves,
            moveInRestored: afterSecond.moveIn === s.moveIn,
            animationCleared: afterSecond.anim === null,
            maxDrift: r6(drift),
          },
          restoredStart: drift < tol && afterSecond.moveIn === s.moveIn,
          tolerance: tol,
          note: CYCLE_NOTE,
        };
      },
    },

    animation_quirks: {
      describe:
        "Reproduce the applet's two faithful quirks with the real core: a hypotenuse shorter than 4 makes m = floor(|AB|/4) zero so the interpolated frames are not finite, and an angle at the endpoint of the valid range makes the line intersection return NaN corners and no drawing. The optional hypotenuse argument must be between 0 and 4; defaults to the saved triangle's short 3-pixel case.",
      args: '{"hypotenuse":3}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("argument must be an object with an optional hypotenuse");
        const v = args.hypotenuse === undefined || args.hypotenuse === null ? 3 : Number(args.hypotenuse);
        if (!Number.isFinite(v) || v <= 0 || v >= 4) {
          throw new Error(`argument "hypotenuse" must be greater than 0 and less than 4, got ${JSON.stringify(args.hypotenuse)}`);
        }
        const tiny = C.start({ A: { x: 100, y: 100 }, B: { x: 100 + v, y: 100 } });
        const mstep = Math.floor(C.dist(tiny.A, tiny.B) / 4);
        const started = C.move(tiny, { type: "move" });
        if (!started || !started.anim) throw new Error("the core refused to start the short slide");
        const firstFrame = C.slideAt(started.anim, 0)[0][0];
        const collapsed = C.start({ A: { x: 100, y: 330 }, B: { x: 350, y: 330 }, angle: 0 });
        const g = C.geometry(collapsed);
        const f = C.facts(collapsed);
        return {
          shortHypotenuse: {
            c: r6(v), mstep, coreMstep: started.anim.mstep,
            firstFrameFinite: C.finite(firstFrame),
            firstCorner: pt(firstFrame),
          },
          collapsedAngle: {
            angle: r6(collapsed.angle),
            C: pt(collapsed.C), intersection: pt(g.Mq),
            noDraw: g.noDraw, frameAreaFinite: Number.isFinite(f.frameArea),
          },
          bothQuirksHold:
            mstep === 0 && !C.finite(firstFrame) &&
            g.noDraw && !Number.isFinite(f.frameArea),
          note: QUIRK_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-69-pww state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  const anim = startedAnimation(s);
  const mstep = Math.floor(C.dist(s.A, s.B) / 4);
  const tris = C.triangleSet(s, s.moveIn);
  const translations = tris.map((tri, i) => ({
    name: C.TRIANGLE_NAMES[i],
    length: r6(C.dist(tri.V[0], tri.Target[0])),
    targetLength: r6([f.a, f.b, f.c][i]),
  }));
  const tol = 1e-6 * Math.max(1, f.c);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), angle: r6(s.angle),
    moveIn: s.moveIn, running: s.running, step: s.step, mstep: s.mstep,
    anim, showNames: s.showNames, complete: s.complete,
    moves: s.moves, explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, f),
      geometry: {
        M: pt(g.M), Mp: pt(g.Mp), Mq: pt(g.Mq),
        Ap: pt(g.Ap), Bp: pt(g.Bp), Cq: pt(g.Cq), noDraw: g.noDraw,
      },
      dissection: {
        frameArea: r6(f.frameArea),
        legsPlusCopies: r6(f.squareLegs + 3 * f.triangleArea),
        hypPlusCopies: r6(f.squareHyp + 3 * f.triangleArea),
        pythagoras: Math.abs(f.squareLegs - f.squareHyp) < tol,
        frameFilledBothWays:
          Math.abs(f.frameArea - (f.squareLegs + 3 * f.triangleArea)) < tol &&
          Math.abs(f.frameArea - (f.squareHyp + 3 * f.triangleArea)) < tol,
      },
      slide: { mstep, direction: s.moveIn ? "in" : "out", translations },
      note:
        "Track.state saves the three corners, the 30-degree angle at A, the slide flags and the page's two switches and counters. The core rebuilds C from that angle, erects the squares on all three sides, builds the pentagon frame and measures the three rigid translations. "
        + `${SLIDE_NOTE} ${FRAME_NOTE} ${CYCLE_NOTE} ${QUIRK_NOTE}`,
    },
  };
}

/** The saved page holds no in-flight animation; report it without replaying it. */
function startedAnimation(s: State): { mstep: number; triangles: number } | null {
  return s.anim ? { mstep: s.anim.mstep, triangles: s.anim.triangles.length } : null;
}
