/*
 * run_game_logic actions and saved-position reader for Semicircles.
 *
 * The real core is semicircles/semicircles-core.js (global SemicirclesCore),
 * copied into src/generated/cores/ at build time; it does not need the page's
 * assets/geom.js. AB and CD are upright chords of the circle (O), each with a
 * half-disc on it, and the two half-discs touch at P on the level diameter.
 * The position is p = OP/R, from -1 (left end) to 1 (right end). a is the
 * radius on AB, b the radius on CD, M and N the midpoints of the chords.
 *
 * What the two areas make together, and why, is what the reader is meant to
 * think about, so position() and place_point leave out the shares, their sum
 * and the relation between a, b and R; check_hint goes part of the way, and
 * measure_areas and largest_lunes are the actions that tell. See _shared.ts
 * for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { p: number; showHint: boolean; showNames: boolean; explored: boolean };
type Figure = {
  R: number; O: Pt; P: Pt; A: Pt; B: Pt; C: Pt; D: Pt; M: Pt; N: Pt; a: number; b: number;
  leftShare: number; rightShare: number; sumShare: number; lunes: number;
};
type Core = {
  SIZE: number; CENTER: Pt; RADIUS: number; START_P: number;
  start(options?: Json): State;
  dragged(p0: number, dx: number): number;
  geometry(state: State): Figure;
  result(state: State): string | null;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SemicirclesCore: Core }>)["semicircles"].SemicirclesCore;

const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function objectArgs(args: Json): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

/** A value of p = OP/R on the diameter. */
function onDiameter(v: unknown, name: string): number {
  if (!isNumber(v)) throw new Error(`${name} must be a finite number, got ${JSON.stringify(v)}`);
  if (v < -1 || v > 1) throw new Error(`${name} must be from -1 (left end of the diameter) to 1 (right end), got ${v}`);
  return v;
}

function placesArg(args: Json, fallback: number[]): number[] {
  const v = objectArgs(args).places;
  if (v === undefined || v === null) return fallback;
  if (!Array.isArray(v) || v.length < 1 || v.length > 20) {
    throw new Error('argument "places" must be an array of 1 to 20 values of p');
  }
  return v.map((x, i) => onDiameter(x, `places[${i}]`));
}

/** Where P is, in words. */
function whereText(p: number): string {
  if (p === 0) return "P is at the centre O.";
  if (p === 1) return "P is at the right end of the diameter: the half-disc on CD has shrunk to a point and the chord AB runs through O.";
  if (p === -1) return "P is at the left end of the diameter: the half-disc on AB has shrunk to a point and the chord CD runs through O.";
  const percent = Number((Math.abs(p) * 100).toFixed(4));
  return `P is ${percent}% of the radius to the ${p > 0 ? "right" : "left"} of the centre O.`;
}

/** The figure at one place, without anything about the areas. */
function figure(C: Core, s: State) {
  const g = C.geometry(s);
  return {
    p: r6(s.p),
    where: whereText(s.p),
    points: {
      O: pt(g.O), P: pt(g.P), A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), M: pt(g.M), N: pt(g.N),
    },
    radiusOfBigCircle: g.R,
    radiusOnAB: r6(g.a),
    radiusOnCD: r6(g.b),
    largerHalfDisc: s.p > 0 ? "the left one, on AB" : s.p < 0 ? "the right one, on CD" : "neither: they are equal",
  };
}

/** What the hint's lines and triangles measure at one place. */
function hintMeasures(C: Core, p: number) {
  const g = C.geometry(C.start({ p }));
  const tilt = (from: Pt, to: Pt) =>
    r6((Math.atan2(Math.abs(to.y - from.y), Math.abs(to.x - from.x)) * 180) / Math.PI);
  /** The angle at P between PX and PY, or null when X or Y is P itself. */
  const atP = (x: Pt, y: Pt): number | null => {
    const u = { x: x.x - g.P.x, y: x.y - g.P.y };
    const v = { x: y.x - g.P.x, y: y.y - g.P.y };
    if (Math.hypot(u.x, u.y) < 1e-6 || Math.hypot(v.x, v.y) < 1e-6) return null;
    return r6((Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y) * 180) / Math.PI);
  };
  return {
    p: r6(p),
    MP: r6(dist(g.M, g.P)), MA: r6(dist(g.M, g.A)),
    NP: r6(dist(g.N, g.P)), ND: r6(dist(g.N, g.D)),
    degreesBetweenLineADAndDiameter: tilt(g.A, g.D),
    degreesBetweenLineBCAndDiameter: tilt(g.B, g.C),
    angleAPD: atP(g.A, g.D),
    angleAPC: atP(g.A, g.C),
    MO: r6(dist(g.M, g.O)),
    NO: r6(dist(g.N, g.O)),
  };
}

/** The areas at one place. */
function areas(C: Core, p: number) {
  const g = C.geometry(C.start({ p }));
  return {
    p: r6(p),
    a: r6(g.a), b: r6(g.b),
    aSquaredPlusBSquared: r6(g.a * g.a + g.b * g.b),
    RSquared: g.R * g.R,
    leftShareOfBigCircle: r6(g.leftShare),
    rightShareOfBigCircle: r6(g.rightShare),
    togetherShareOfBigCircle: r6(g.sumShare),
    areaOfTheTwoLunes: r6(g.lunes),
  };
}

export function actions(): GameActions {
  return {
    place_point: {
      describe:
        'Put P on the level diameter with the real core and get the points and the two radii, without the areas, so it is safe while the learner is still guessing. p = OP/R is from -1 (left end) to 1 (right end), 0.4 at the start. Optional dx then drags sideways by that many units of the 320 x 320 board (radius 135, y down), stopping at the ends as the page does.',
      args: '{"p":-0.5}',
      run: (args) => {
        const C = core();
        const a = objectArgs(args);
        let p = a.p === undefined || a.p === null ? C.START_P : C.start({ p: onDiameter(a.p, 'argument "p"') }).p;
        if (a.dx !== undefined && a.dx !== null) {
          if (!isNumber(a.dx)) throw new Error(`argument "dx" must be a finite number, got ${JSON.stringify(a.dx)}`);
          p = C.dragged(p, a.dx);
        }
        return figure(C, C.start({ p }));
      },
    },

    check_hint: {
      describe:
        'A step towards the reason, short of the areas: measure the page\'s "Show hint" lines and triangles at several places of P (places: 1 to 20 values of p). It does show how MO and NO compare with the radii, which is the key step of the proof, so let the learner look at the hint first. An angle is null where one of its arms has no length.',
      args: '{"places":[-0.6,0,0.4]}',
      run: (args) => {
        const places = placesArg(args, [-0.6, 0, 0.4, 0.8]);
        const C = core();
        return {
          rows: places.map((p) => hintMeasures(C, p)),
          note: "MP = MA and NP = ND are radii of the two half-discs. Compare MO with ND, and NO with MA.",
        };
      },
    },

    measure_areas: {
      describe:
        "This gives away the answer, so use it after the learner has guessed. For several places of P (places: 1 to 20 values of p, by default both ends and places between) the real core gives the two radii, a^2 + b^2 against R^2, each half-disc's share of the big circle, their sum, and the area of the two lunes (the parts of the whole circles on AB and CD that stick out of the big circle), in board units.",
      args: '{"places":[-1,0,0.4,1]}',
      run: (args) => {
        const places = placesArg(args, [-1, -0.5, 0, 0.4, 1]);
        const C = core();
        return {
          rows: places.map((p) => areas(C, p)),
          note:
            "a^2 + b^2 = R^2 wherever P is, because triangle BMO has legs a and b and long side R. So the two half-discs together have half the area of the big circle. The two lunes together have area 2ab.",
        };
      },
    },

    largest_lunes: {
      describe:
        "For the page's closing tip: find where the two lunes together are largest, sampled with the real core along the whole diameter. This answers the tip, so let the learner try first.",
      args: '{}',
      run: (args) => {
        objectArgs(args);
        const C = core();
        let best = C.geometry(C.start({ p: -1 }));
        let bestP = -1;
        for (let i = -999; i <= 1000; i++) {
          const g = C.geometry(C.start({ p: i / 1000 }));
          if (g.lunes > best.lunes) { best = g; bestP = i / 1000; }
        }
        return {
          sampledPlaces: 2001,
          p: bestP,
          a: r6(best.a), b: r6(best.b),
          areaOfTheTwoLunes: r6(best.lunes),
          shareOfBigCircle: r6(best.lunes / (Math.PI * best.R * best.R)),
          atTheEnds: r6(C.geometry(C.start({ p: 1 })).lunes),
          note:
            "The lunes have area 2ab with a^2 + b^2 = R^2, and 2ab = R^2 - (a - b)^2. So they are largest, R^2, when a = b, with P at O, and vanish at the ends.",
        };
      },
    },
  };
}

/** The saved picture, checked, then rebuilt by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Semicircles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const p = onDiameter(state.p, "saved p");
  const { showHint, showNames, explored } = state;
  if (typeof showHint !== "boolean" || typeof showNames !== "boolean" || typeof explored !== "boolean") {
    throw new Error("saved showHint, showNames and explored must be true or false");
  }
  const s: State = { p, showHint, showNames, explored };
  if (C.start(s as unknown as Json).p !== p) throw new Error("saved p must be rounded to six decimals, as the page keeps it");
  if (!explored && (p !== C.START_P || showHint || showNames)) {
    throw new Error("a saved picture that has not been explored must be the opening one");
  }
  const atAnEnd = Math.abs(p) === 1;
  return {
    ...figure(C, s),
    showHint, showNames, explored,
    result: C.result(s),
    namesOnScreen: showNames
      ? "The names O, A, B, C, D, M, N and P are shown."
      : 'No point is named on the picture; the "Show names" box shows the names.',
    hintOnScreen: showHint
      ? "The hint is shown: dashed lines AD and BC, which pass through P, and the triangles AMO, BMO, DNO and CNO" +
        (atAnEnd ? " (all four are flat with P at an end)" : "") + "; the half-discs are drawn unfilled."
      : null,
    forTheTutor:
      "The question is whether the combined area of the two half-discs changes as P slides. The page prints their shares under the picture; " +
      "this reading leaves the areas and the reason out. Ask the learner what they see as P moves, what happens with P at an end, " +
      "and why that should be so. " +
      (showHint
        ? "With the hint on, ask what angle the dashed lines make with the diameter, and which lengths in the triangles match the two radii."
        : 'The "Show hint" box draws two lines and four triangles to reason from.') +
      " check_hint goes part of the way; measure_areas gives the answer when they are ready.",
  };
}
