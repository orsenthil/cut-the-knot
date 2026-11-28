/*
 * run_game_logic actions and saved-position reader for Pairs Of Homologous Lines.
 *
 * One triangle A1A2A3 is turned twice about two centres of similitude (a dial
 * each, with an angle and a scale) into triangles B and C. The crossing points
 * of matching side lines give two triangles D and D'. The page claims three
 * things, all measured here by the game's real core
 * (pairs-of-homologous-lines/pairs-of-homologous-lines-core.js, copied into
 * src/generated/cores/ at build time): D and D' are directly similar about a
 * spiral centre M, and M together with the two perspective points V and W
 * (where D, D' are perspective to the three centres of similitude) all lie on
 * the circle through those three centres. Coordinates are the applet's board
 * units, y downward; the sample states are the opening picture saved in
 * porting/live-fixtures/pairs-of-homologous-lines.json and the degenerate
 * "near" picture from porting/check-pairs-of-homologous-lines.mjs.
 *
 * The one old-applet quirk kept is Other(): it treats crossings less than one
 * unit apart as the same. When a true spiral centre falls within one unit of a
 * side crossing, both circle crossings pass that test and Other() can return
 * the crossing itself instead of the centre, pulling M off the circle while V
 * and W stay on it. The second action reproduces that exactly.
 *
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Dial = { angle: number; scale: number };
type Circle = { c: Pt; r: number };
type State = { A: Pt[]; centres: Pt[]; dials: Dial[] };
type Geometry = {
  valid: boolean;
  shapes?: Pt[][];
  D?: Pt[][];
  spiral?: Pt[];
  O?: Pt[];
  Main?: Pt;
  circle?: Circle;
  littleCircles?: Circle[];
  V?: Pt;
  W?: Pt;
  perspective?: ([Pt, Pt] | null)[][];
};
type Core = {
  DIAL_RADIUS: number;
  ANGLE_MIN: number; ANGLE_MAX: number;
  SCALE_MIN: number; SCALE_MAX: number;
  start(): State;
  geometry(s: State): Geometry;
  describe(s: State, g: Geometry): string;
  setDial(s: State, index: number, angle: number, scale: number): State;
  movePoint(s: State, name: string, p: Pt): State;
  centroid(points: Pt[]): Pt;
  controlPoint(s: State, index: number): Pt;
  dist(p: Pt, q: Pt): number;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  getCircle(a: Pt, b: Pt, c: Pt): Circle;
  circleCrossings(c1: Circle, c2: Circle): Pt[] | null;
  getSpiSim(p: Pt, pPrime: Pt, q: Pt, qPrime: Pt, x: Pt): Pt | null;
  applySpiral(centre: Pt, angleDeg: number, scale: number, p: Pt): Pt;
};

const core = (): Core =>
  cores["pairs-of-homologous-lines"].PairsOfHomologousLinesCore as unknown as Core;

/** The state the live page saved (fixture), and the logic test's quirk picture. */
const OPENING: State = {
  A: [{ x: 264, y: 120 }, { x: 350, y: 180 }, { x: 240, y: 260 }],
  centres: [{ x: 220, y: 220 }, { x: 300, y: 220 }],
  dials: [{ angle: 30, scale: 1 }, { angle: 30, scale: 1 }],
};
const NEAR: State = {
  A: [{ x: 260, y: 120 }, { x: 350, y: 180 }, { x: 240, y: 260 }],
  centres: [{ x: 130, y: 300 }, { x: 390, y: 100 }],
  dials: [{ angle: 30, scale: 1 }, { angle: 60, scale: 1 }],
};

const clone = (s: State): State => ({
  A: s.A.map((p) => ({ x: p.x, y: p.y })),
  centres: s.centres.map((p) => ({ x: p.x, y: p.y })),
  dials: s.dials.map((d) => ({ ...d })),
});
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const maxErr = (a: Pt, b: Pt): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
/** Normalised cross product: the distance of p from the line ab, in board units. */
const lineMiss = (a: Pt, b: Pt, p: Pt): number => {
  const len = dist(a, b);
  return len > 0
    ? Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len
    : dist(a, p);
};
const sides = (tri: Pt[]): number[] => tri.map((p, i) => r6(dist(p, tri[(i + 1) % tri.length])));
/** The angle (degrees) and scale of the direct similarity u->u2, v->v2. */
const similarityFrom = (u: Pt, v: Pt, u2: Pt, v2: Pt): { angle: number; scale: number } => {
  const ax = v.x - u.x, ay = v.y - u.y, bx = v2.x - u2.x, by = v2.y - u2.y;
  return {
    angle: Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * 180 / Math.PI,
    scale: Math.hypot(bx, by) / Math.hypot(ax, ay),
  };
};

/** A point as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]); y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x); y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readPoints(raw: unknown, count: number, label: string): Pt[] {
  if (!Array.isArray(raw) || raw.length !== count) {
    throw new Error(`"${label}" must be an array of ${count} points`);
  }
  return raw.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/**
 * A full saved position (A, centres, dials) or named fields with the same
 * shape; omitted fields use the opening picture. Dial numbers are validated
 * and then normalised by the core's own setDial (angle wraps at +/-180, scale
 * is clamped to 0.25..3), so every state handed to geometry() is a real one.
 */
function readState(C: Core, args: Json): State {
  const seed = C.start();
  const src: Json = isPlain(args.state) ? args.state as Json : args;
  const A = src.A === undefined || src.A === null ? seed.A : readPoints(src.A, 3, "A");
  const centres = src.centres === undefined || src.centres === null
    ? seed.centres : readPoints(src.centres, 2, "centres");
  let s: State = clone({ A, centres, dials: seed.dials });

  if (src.dials !== undefined && src.dials !== null) {
    if (!Array.isArray(src.dials) || src.dials.length !== 2) {
      throw new Error('"dials" must be an array of two { angle, scale } objects');
    }
    src.dials.forEach((raw, i) => {
      if (!isPlain(raw)) throw new Error(`dials[${i}] must be an object with angle and scale`);
      const angle = num(raw, "angle");
      const scale = num(raw, "scale");
      if (scale <= 0) throw new Error(`dials[${i}].scale must be positive`);
      s = C.setDial(s, i, angle, scale);
    });
  }
  // Convenience overrides so a tutor can turn either dial directly.
  ([["angle0", "scale0"], ["angle1", "scale1"]] as const).forEach(([ak, sk], i) => {
    if (args[ak] === undefined && args[sk] === undefined) return;
    const angle = args[ak] === undefined ? s.dials[i].angle : num(args, ak);
    const scale = args[sk] === undefined ? s.dials[i].scale : num(args, sk);
    if (scale <= 0) throw new Error(`"${sk}" must be positive`);
    s = C.setDial(s, i, angle, scale);
  });
  return clone(s);
}

/** The three page claims, each measured on one constructible picture. */
function coreReading(C: Core, s: State, g: Geometry) {
  const status = C.describe(s, g);
  if (!g.valid || !g.shapes || !g.D || !g.spiral || !g.O || !g.Main || !g.circle || !g.V || !g.W) {
    return {
      constructible: false,
      dials: s.dials.map((d) => ({ angle: r6(d.angle), scale: r6(d.scale) })),
      status,
      note: "The core could not construct this figure (a side crossing or circle crossing is at infinity). Move a point away from a straight line or turn a dial to bring it back.",
    };
  }
  const circle = g.circle;
  const on = (p: Pt) => Math.abs(dist(p, circle.c) - circle.r);
  const relative = (p: Pt) => on(p) / circle.r;
  const onCircle = (p: Pt) => on(p) < Math.max(0.02, circle.r * 1e-4); // the core's own tolerance
  const sim = similarityFrom(g.D[0][0], g.D[0][1], g.D[1][0], g.D[1][1]);
  const mapError = g.D[0].reduce((worst, p, i) =>
    Math.max(worst, maxErr(C.applySpiral(g.Main!, sim.angle, sim.scale, p), g.D![1][i])), 0);

  const sightLines = [0, 1].flatMap((t) => [0, 1, 2].map((i) => {
    const line: [Pt, Pt] | null = g.perspective ? g.perspective[t][i] : null;
    const meet = t ? g.W! : g.V!;
    return {
      triangle: t ? "D′" : "D",
      vertex: i + 1,
      fromCentre: pt(g.O![i]),
      toCrossing: pt(g.D![t][i]),
      passesThrough: pt(meet),
      miss: line ? sig(lineMiss(line[0], line[1], meet)) : null,
      drawn: line !== null,
    };
  }));

  return {
    constructible: true,
    dials: s.dials.map((d) => ({ angle: r6(d.angle), scale: r6(d.scale) })),
    triangles: g.shapes.map((tri, i) => ({
      name: ["A", "B", "C"][i] + "1" + ["A", "B", "C"][i] + "2" + ["A", "B", "C"][i] + "3",
      vertices: tri.map(pt),
      sides: sides(tri),
    })),
    crossingTriangles: {
      D: g.D[0].map(pt),
      Dprime: g.D[1].map(pt),
    },
    spiralCentresAC: {
      fromSidePair12: pt(g.spiral[0]),
      fromSidePair13: pt(g.spiral[1]),
      separation: r6(dist(g.spiral[0], g.spiral[1])),
      agree: maxErr(g.spiral[0], g.spiral[1]) < 1e-6,
    },
    similarityD_to_Dprime: {
      angleDeg: r6(sim.angle),
      scale: r6(sim.scale),
      centre: pt(g.Main),
      mappingError: sig(mapError),
      mapsDontoDprime: maxErr(
        C.applySpiral(g.Main, sim.angle, sim.scale, g.D[0][0]), g.D[1][0]) < 1e-4,
    },
    centresOfSimilitude: g.O.map(pt),
    circleOfSimilitude: { centre: pt(circle.c), radius: r6(circle.r) },
    main: {
      point: pt(g.Main),
      distanceFromCircle: sig(on(g.Main)),
      relativeResidual: sig(relative(g.Main)),
      onCircle: onCircle(g.Main),
    },
    perspective: {
      V: { point: pt(g.V), distanceFromCircle: sig(on(g.V)),
        relativeResidual: sig(relative(g.V)), onCircle: onCircle(g.V) },
      W: { point: pt(g.W), distanceFromCircle: sig(on(g.W)),
        relativeResidual: sig(relative(g.W)), onCircle: onCircle(g.W) },
      sightLines,
    },
    status,
    note: "D and D' are the triangles of crossing points of matching sides; the core finds M as the common centre of the three spiral similarities D_i -> D'_i and checks that applying that one similarity about M maps D onto D'. O1, O2, O3 are the centres of similitude and their circle is the circle of similitude; V and W are where the sight lines O_i D_i and O_i D'_i meet. All three special points M, V, W should lie on that circle.",
  };
}

/** Other()'s one-unit test on each of the three spiral-centre estimates. */
function quirkEstimates(C: Core, g: Geometry) {
  if (!g.valid || !g.D || !g.Main) return null;
  return ([ [0, 1], [1, 2], [2, 0] ] as const).map(([i, j]) => {
    const x = C.intersect(g.D![0][i], g.D![0][j], g.D![1][i], g.D![1][j]);
    const crossings = C.circleCrossings(
      C.getCircle(g.D![0][i], g.D![1][i], x), C.getCircle(g.D![0][j], g.D![1][j], x));
    const chosen = C.getSpiSim(g.D![0][i], g.D![1][i], g.D![0][j], g.D![1][j], x);
    const distances = crossings ? crossings.map((p) => dist(p, x)) : null;
    const genuine = crossings && crossings.length === 2
      ? (dist(crossings[0], x) >= dist(crossings[1], x) ? crossings[0] : crossings[1]) : null;
    const chosenAtCrossing = !!chosen && dist(chosen, x) < 1e-6;
    const passedOverGenuine = !!genuine && chosenAtCrossing && dist(genuine, x) < 1
      && dist(genuine, chosen!) > 1e-3;
    return {
      pair: `${i + 1},${j + 1}`,
      sideCrossingX: pt(x),
      circleCrossings: crossings ? crossings.map(pt) : null,
      distancesFromX: distances ? distances.map(r6) : null,
      bothWithinOneUnit: !!distances && distances.every((d) => d < 1),
      chosen: pt(chosen),
      chosenDistanceFromX: chosen ? r6(dist(chosen, x)) : null,
      passedOverGenuineCentre: passedOverGenuine,
    };
  });
}

export function actions(): GameActions {
  return {
    homologous_and_circle: {
      describe:
        "Run the game's real core on a figure: two dials turn triangle A1A2A3 into B then C, matching side lines cross at the two triangles D and D', and the three centres of similitude lie on a circle. It reports the direct similarity that maps D onto D' about its centre M, the two perspective points V and W where the sight lines O_i D_i and O_i D'_i meet, and how far M, V and W sit from the circle of similitude (the page's three claims). Pass a full saved `state` (A, centres, dials) or named fields of that shape; omit them for the opening picture saved by the live page.",
      args: JSON.stringify({
        state: OPENING,
      }),
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s);
        const reading = coreReading(C, s, g);
        return {
          state: s,
          reading,
          result: null, // an illustration: no win or loss
          note: reading.constructible
            ? "This is an illustration with no win or loss. The measured mappingError and relative residuals are the core's own numbers; on a well-conditioned figure they are essentially zero. The cut-the-knot proof page ends with 'to be continued', so these measurements are the verification offered here."
            : reading.note,
        };
      },
    },

    other_quirk: {
      describe:
        "Reproduce the old applet's one-unit Other() quirk with the real core. With `case: \"quirk\"` (the default) a true spiral centre falls within one unit of a side crossing, so both circle crossings pass Other's test and it returns the crossing instead of the centre: M moves off the circle while V and W stay on it. With `case: \"generic\"` (or a supplied `state`) the crossings are far apart and all three special points lie on the circle. The output lists each of the three estimates, its two crossings and which one was picked.",
      args: '{ "case": "quirk" }',
      run: (args) => {
        const C = core();
        const kind = args.case === undefined || args.case === null ? "quirk" : String(args.case);
        if (kind !== "quirk" && kind !== "generic") {
          throw new Error('"case" must be "quirk" or "generic"');
        }
        const s = isPlain(args.state) ? readState(C, args) : clone(kind === "quirk" ? NEAR : OPENING);
        const g = C.geometry(s);
        if (!g.valid || !g.D) {
          throw new Error("this figure is not constructible; move a point away from a straight line");
        }
        const estimates = quirkEstimates(C, g);
        const reading = coreReading(C, s, g);
        if (!estimates || !reading.constructible || !reading.main || !reading.perspective) {
          throw new Error("the core could not finish the spiral-centre construction here");
        }
        const fired = estimates.filter((e) => e.passedOverGenuineCentre).length;
        const picked = estimates.map((e) => e.chosen ?? g.Main!);
        const spread = Math.max(maxErr(picked[0], picked[1]), maxErr(picked[1], picked[2]));
        return {
          case: isPlain(args.state) ? "state" : kind,
          state: s,
          estimates,
          quirkFired: fired > 0,
          estimateSpread: r6(spread),
          main: reading.main,
          sightingPoints: { V: reading.perspective.V, W: reading.perspective.W },
          status: C.describe(s, g),
          note: fired > 0
            ? `Other() keeps crossings[0] unless it is within one unit of the side crossing X, in which case it returns crossings[1]. In ${fired} of the three estimates both crossings are inside that test, so the crossing X was returned instead of the genuine spiral centre. The three estimates then differ by ${r6(spread)} board units, pulling M off the circle while V and W stay on it: a pixel-sized quirk of the old applet, not a failure of the theorem away from it.`
            : "Both crossings are well separated here, so Other() returns the genuine second crossing in all three estimates. They agree to machine precision, M is the common centre and M, V, W all lie on the circle of similitude.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that figure with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pairs Of Homologous Lines state version ${stateVersion}`);
  }
  const C = core();
  try {
    const s = readState(C, state);
    const g = C.geometry(s);
    const reading = coreReading(C, s, g);
    return {
      ...state,
      stateVersion,
      valid: true,
      core: {
        ...reading,
        note:
          "Track.state saved the three triangle vertices, the two centres of similitude and the two dials (turn and scale). The reader normalises the dials with the core's setDial, rebuilds the two crossing triangles and the three spiral-centre estimates, and measures how far M, V and W sit from the circle of similitude. This is an illustration with no win or loss.",
      },
    };
  } catch (err) {
    return {
      ...state,
      stateVersion,
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      note:
        "A saved Pairs Of Homologous Lines position needs A (three points), centres (two points) and dials (two { angle, scale } objects), each point as { x, y } or [x, y].",
    };
  }
}
