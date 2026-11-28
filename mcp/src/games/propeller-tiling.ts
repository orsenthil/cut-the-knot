/*
 * run_game_logic actions and saved-position reader for Propeller Tiling.
 *
 * The real core is propeller-tiling/propeller-tiling-core.js, copied into
 * src/generated/cores/ at build time. Starting with a triangle A0 A1 A2 and
 * three points P_i, the core applies to P_i the direct similarity centred at
 * A_i that sends A_(i+1) to A_(i+2), giving L_i; M_i is the midpoint of
 * P_(i+1) and L_i. One cell is those twelve points plus their half-turn about
 * M1, and eight more cells come from the translations v1 = 2(M1-M0) and
 * v2 = 2(M2-M0), with v3 = v2-v1. The black dots M0, M0+v2 and M0-v1 form a
 * triangle directly similar to A, and the red dots bisect its sides. Every
 * number below is measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  width: number;
  height: number;
  randoms: number[];
  A: Pt[];
  P: Pt[];
  showNames: boolean;
  showTiling: boolean;
  moves: number;
  explored: boolean;
};
type Segment = { a: Pt; b: Pt };
type Guide = Segment & { kind: string; cell: number; shape: number };
type Geometry = {
  A: Pt[];
  P: Pt[];
  L: Pt[];
  M: Pt[];
  v1: Pt;
  v2: Pt;
  v3: Pt;
  cells: Pt[][][];
  guides: Guide[];
  theoremLines: Segment[];
  centres: Pt[];
  redCentres: Pt[];
  triangles: Pt[][][][];
  TRIANGLE_INDEX: number[][];
  THEOREM_INDEX: number[][];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  HANDLES: string[];
  TOGGLES: string[];
  TRIANGLE_INDEX: number[][];
  THEOREM_INDEX: number[][];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mid(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  pointAway(a: Pt, b: Pt, c: Pt): Pt;
  rotate(centre: Pt, point: Pt, angle: number, direction: number): Pt;
  signedAngle(a: Pt, b: Pt, c: Pt): number;
  updatePoint(p: Pt, a: Pt, b: Pt, c: Pt): Pt;
  start(options?: Json): State;
  compute(state: State): Geometry | null;
  result(state: State): string | null;
};

const core = (): Core => cores["propeller-tiling"].PropellerTilingCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const deg = (v: number): number | null => (Number.isFinite(v) ? r6((v * 180) / Math.PI) : null);
const near = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= TOL * Math.max(1, Math.abs(a), Math.abs(b));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* The fixture's opening seed; the applet's jittered triangle is fixed by it. */
const OPENING_RANDOMS = [0.12, 0.41, 0.77, 0.33, 0.58, 0.88];
const SAVED_ARGS = `{"randoms":[${OPENING_RANDOMS.join(",")}]}`;

const UNIT_NOTE =
  "For each i the core's updatePoint applies the direct similarity about A_i that sends A_(i+1) to A_(i+2); the image of P_i is L_i and M_i = midpoint(P_(i+1), L_i). The similarity's angle and scale are measured against the angle and side ratio of the original triangle. On a fresh start P_i is the reflection of the centroid in A_i (pointAway), but the page lets P be dragged on its own, so centroidMatch is a diagnostic and not an invariant.";
const HALF_TURN_NOTE =
  "The orange cell is the image of the yellow one under a half-turn about M1, the midpoint of P2 and L1: the core rotates all twelve points of the home cell by pi and compares them with its inverted cell. A half-turn keeps lengths and reverses orientation, which is why the paired hexagons have opposite sides parallel and equal.";
const PERIOD_NOTE =
  "v1 = 2(M1-M0) and v2 = 2(M2-M0) are the applet's two independent translation steps; v3 = v2-v1 is their difference, so the tiling has three periodicities but only two generators. The core's cross product checks independence, its nine cells are checked against those translations, and each blue cross-cell segment's displacement is expressed in the (v1, v2) basis: the coefficients come out as whole numbers.";
const CENTRES_NOTE =
  "The black dots are M0 in the home cell, in the cell shifted by v2 and in the cell shifted by -v1. Their triangle is directly similar to A0 A1 A2: the core builds the similarity that sends A0 to the first dot and A1 to the second, then checks where A2 lands. Each red dot is the midpoint of two black dots, so the red triangle is the medial triangle of the black one, similar to the original with half the scale; its vertex order is A2, A0, A1.";

function readPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArray(args: Json, key: string, length: number): Pt[] | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length !== length) {
    throw new Error(`argument "${key}" must be ${length} points`);
  }
  return v.map((p, i) => readPoint(p, `${key}[${i}]`));
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  }
  return v;
}

function boardSize(args: Json, key: string, fallback: number): number {
  const v = num(args, key, fallback);
  if (!(v > 0)) throw new Error(`argument "${key}" must be a positive number, got ${v}`);
  return v;
}

/** A real core state: omit the points to keep the seeded opening triangle. */
function picture(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const options: Json = {
    width: boardSize(args, "width", C.WIDTH),
    height: boardSize(args, "height", 420),
  };
  if (args.randoms !== undefined && args.randoms !== null) {
    const a = numArray(args, "randoms");
    if (a.length < 6) throw new Error('argument "randoms" needs at least six numbers');
    options.randoms = a.slice(0, 6);
  }
  const s = C.start(options);
  const A = pointArray(args, "A", 3);
  const P = pointArray(args, "P", 3);
  return {
    ...s,
    ...(A ? { A } : {}),
    ...(P ? { P } : {}),
    showNames: boolArg(args, "showNames", s.showNames),
    showTiling: boolArg(args, "showTiling", s.showTiling),
  };
}

function geometry(C: Core, s: State): Geometry {
  const g = C.compute(s);
  if (!g) throw new Error("the core cannot draw this picture: the triangle has a zero side or a point is not finite");
  return g;
}

function unitCell(C: Core, s: State, g: Geometry) {
  const similarities = [0, 1, 2].map((i) => {
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    const mappedNext = C.updatePoint(g.A[j], g.A[i], g.A[j], g.A[k]);
    const imageAngle = C.signedAngle(g.A[i], g.P[i], g.L[i]);
    const sideAngle = C.signedAngle(g.A[i], g.A[j], g.A[k]);
    const fromP = C.dist(g.A[i], g.P[i]);
    const imageScale = fromP > 0 ? C.dist(g.A[i], g.L[i]) / fromP : NaN;
    const sideScale = C.dist(g.A[i], g.A[k]) / C.dist(g.A[i], g.A[j]);
    const midError = C.dist(g.M[i], C.mid(g.P[j], g.L[i]));
    const angleError = Math.abs(imageAngle - sideAngle);
    const scaleError = Math.abs(imageScale - sideScale);
    const mapsNextError = C.dist(mappedNext, g.A[k]);
    return {
      i,
      angleDeg: deg(imageAngle),
      angleBetweenSidesDeg: deg(sideAngle),
      scale: Number.isFinite(imageScale) ? r6(imageScale) : null,
      sideRatio: r6(sideScale),
      angleError: sig(angleError),
      scaleError: sig(scaleError),
      mapsNextCornerError: sig(mapsNextError),
      midpointError: sig(midError),
      holds: near(imageAngle, sideAngle) && near(imageScale, sideScale) &&
        near(mapsNextError, 0) && near(midError, 0),
    };
  });
  const seeded = C.start({ width: s.width, height: s.height, randoms: s.randoms });
  const centroid = [0, 1, 2].map((i) => {
    const reflected = C.pointAway(g.A[i], g.A[(i + 1) % 3], g.A[(i + 2) % 3]);
    const error = C.dist(reflected, g.P[i]);
    return { i, reflected: pt(reflected), error: sig(error), centroidMatch: near(error, 0) };
  });
  return {
    A: g.A.map(pt),
    P: g.P.map(pt),
    L: g.L.map(pt),
    M: g.M.map(pt),
    similarities,
    seededP: {
      P: seeded.P.map(pt),
      matches: centroid.every((c) => c.centroidMatch),
      perPoint: centroid,
    },
    allSimilaritiesHold: similarities.every((u) => u.holds),
  };
}

function halfTurn(C: Core, g: Geometry) {
  const centre = g.M[1];
  const original = g.cells[0][0];
  const inverted = g.cells[0][1];
  const errors = original.map((p, i) => C.dist(C.rotate(centre, p, Math.PI, 1), inverted[i]));
  const triangles = g.triangles[0][0].map((tri, t) => ({
    t,
    vertices: tri.map(pt),
    errors: tri.map((p, j) => sig(C.dist(C.rotate(centre, p, Math.PI, 1), g.triangles[0][1][t][j]))),
  }));
  const maxError = Math.max(...errors);
  return {
    centre: pt(centre),
    pointCount: original.length,
    maxError: sig(maxError),
    allPointsMatch: errors.every((e) => near(e, 0)),
    triangles,
    cells: g.cells.length,
    shapesPerCell: g.cells[0].length,
  };
}

/** Express d = a*v1 + b*v2 in the core's two translation directions. */
function latticePair(C: Core, g: Geometry, d: Pt): { a: number; b: number } | null {
  const det = g.v1.x * g.v2.y - g.v1.y * g.v2.x;
  if (!Number.isFinite(det) || Math.abs(det) <= TOL) return null;
  return {
    a: (d.x * g.v2.y - d.y * g.v2.x) / det,
    b: (g.v1.x * d.y - g.v1.y * d.x) / det,
  };
}

function translations(C: Core, g: Geometry) {
  let cellError = 0;
  for (let k = 0; k < 3; k++) {
    for (let shape = 0; shape < 2; shape++) {
      for (let i = 0; i < g.cells[0][0].length; i++) {
        const p = g.cells[k][shape][i];
        cellError = Math.max(
          cellError,
          C.dist(g.cells[3 + k][shape][i], C.add(p, g.v2)),
          C.dist(g.cells[6 + k][shape][i], C.sub(p, g.v2)),
        );
      }
    }
  }
  for (let shape = 0; shape < 2; shape++) {
    for (let i = 0; i < g.cells[0][0].length; i++) {
      const p = g.cells[0][shape][i];
      cellError = Math.max(
        cellError,
        C.dist(g.cells[1][shape][i], C.add(p, g.v1)),
        C.dist(g.cells[2][shape][i], C.sub(p, g.v1)),
      );
    }
  }
  const determinant = g.v1.x * g.v2.y - g.v1.y * g.v2.x;
  const blue = g.THEOREM_INDEX.map((ix, i) => {
    const d = C.sub(g.cells[ix[3]][ix[4]][ix[5]], g.cells[ix[0]][ix[1]][ix[2]]);
    const ab = latticePair(C, g, d);
    const integral = ab !== null && near(ab.a, Math.round(ab.a)) && near(ab.b, Math.round(ab.b));
    return {
      i,
      indices: ix,
      displacement: pt(d),
      alongV1: ab ? r6(ab.a) : null,
      alongV2: ab ? r6(ab.b) : null,
      integral,
    };
  });
  return {
    v1: pt(g.v1),
    v2: pt(g.v2),
    v3: pt(g.v3),
    determinant: sig(determinant),
    independent: Number.isFinite(determinant) && Math.abs(determinant) > TOL,
    v3IsV2MinusV1: near(C.dist(g.v3, C.sub(g.v2, g.v1)), 0),
    cells: {
      count: g.cells.length,
      pointsPerShape: g.cells[0][0].length,
      trianglesPerShape: g.TRIANGLE_INDEX.length,
      guides: g.guides.length,
      maxTranslationError: sig(cellError),
      followsLattice: near(cellError, 0),
    },
    blueSegments: { count: blue.length, rows: blue, allIntegral: blue.every((row) => row.integral) },
  };
}

function similarCentres(C: Core, g: Geometry) {
  const a = g.A;
  const c = g.centres;
  const red = g.redCentres;
  const toSecond = C.add(a[0], C.sub(c[1], c[0]));
  const fittedC = C.add(C.updatePoint(a[2], a[0], a[1], toSecond), C.sub(c[0], a[0]));
  const fitError = C.dist(fittedC, c[2]);
  const scale = C.dist(c[0], c[1]) / C.dist(a[0], a[1]);
  const sides = [0, 1, 2].map((i) => {
    const j = (i + 1) % 3;
    const k = (i + 2) % 3;
    return {
      i,
      sideRatio: r6(C.dist(c[i], c[j]) / C.dist(a[i], a[j])),
      angleDeg: deg(C.signedAngle(c[i], c[j], c[k])),
      angleOfADeg: deg(C.signedAngle(a[i], a[j], a[k])),
      angleError: sig(Math.abs(C.signedAngle(c[i], c[j], c[k]) - C.signedAngle(a[i], a[j], a[k]))),
    };
  });
  // The medial triangle's order is A2, A0, A1, not A0, A1, A2.
  const toSecondRed = C.add(a[2], C.sub(red[1], red[0]));
  const fittedRed = C.add(C.updatePoint(a[1], a[2], a[0], toSecondRed), C.sub(red[0], a[2]));
  const medialFitError = C.dist(fittedRed, red[2]);
  const medial = [0, 1, 2].map((i) => {
    const j = (i + 1) % 3;
    return {
      i,
      sideRatio: r6(C.dist(red[i], red[j]) / C.dist(a[(i + 2) % 3], a[i])),
      angleDeg: deg(C.signedAngle(red[i], red[j], red[(i + 2) % 3])),
      angleOfADeg: deg(C.signedAngle(a[(i + 2) % 3], a[i], a[(i + 1) % 3])),
    };
  });
  const midpointErrors = red.map((p, i) => C.dist(p, C.mid(c[i], c[(i + 1) % 3])));
  const scaleView = Number.isFinite(scale) ? r6(scale) : null;
  const halfView = Number.isFinite(scale) ? r6(scale / 2) : null;
  return {
    centres: c.map(pt),
    redCentres: red.map(pt),
    scale: scaleView,
    fitError: sig(fitError),
    similar: scaleView !== null && near(fitError, 0) &&
      sides.every((s) => near(s.sideRatio, scaleView) && near(s.angleError!, 0)),
    sides,
    medial: {
      scale: halfView,
      fitError: sig(medialFitError),
      midpointErrors: midpointErrors.map(sig),
      similar: halfView !== null && near(medialFitError, 0) &&
        midpointErrors.every((e) => near(e, 0)) &&
        medial.every((m) => near(m.sideRatio, halfView)),
      sides: medial,
    },
  };
}

export function actions(): GameActions {
  return {
    build_unit_cell: {
      describe:
        "Build one propeller cell from a triangle A0 A1 A2 and three points P0 P1 P2 (supply A and P as arrays of [x, y], or six seed randoms from the fixture, or nothing for the opening picture). The core applies the direct similarity about each A_i sending the next corner to the one after it, reports the images L_i and midpoints M_i, and checks each similarity's angle and scale against the triangle's, plus whether P_i is still the reflection of the centroid in A_i.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...unitCell(C, s, g),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: UNIT_NOTE,
        };
      },
    },

    half_turn_partner: {
      describe:
        "Check the inverted half of a unit cell: the core rotates every one of the twelve points of the yellow home cell by pi about M1, the midpoint of P2 and L1, and compares them with its orange partner. It reports the centre, the largest point error and the errors for the four coloured triangles of the half-turn copy; the same arguments as build_unit_cell select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...halfTurn(C, g),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: HALF_TURN_NOTE,
        };
      },
    },

    translation_periods: {
      describe:
        "Measure the tiling's periodicities v1 = 2(M1-M0), v2 = 2(M2-M0) and v3 = v2-v1, and check that the core's nine cells really are the home cell translated by them. It also solves each blue cross-cell segment's displacement in the (v1, v2) basis, so the three periodicities can be seen as whole-number steps in two independent directions; the same arguments as build_unit_cell select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...translations(C, g),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: PERIOD_NOTE,
        };
      },
    },

    similar_centres: {
      describe:
        "Compare the triangle of the three black dots (M0 in the home cell, in the +v2 cell and in the -v1 cell) with the original triangle A0 A1 A2. The core builds the direct similarity sending A0 to the first dot and A1 to the second and checks A2's image, then verifies that the three red dots bisect its sides and form its medial triangle, similar to the original at half the scale; the same arguments as build_unit_cell select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...similarCentres(C, g),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: CENTRES_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Propeller Tiling state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Propeller Tiling position must be an object");
  const C = core();
  const s = picture(C, state);
  const moves = Math.trunc(num(state, "moves", s.moves));
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved "moves" must be a non-negative integer, got ${JSON.stringify(state.moves)}`);
  }
  s.moves = moves;
  s.explored = boolArg(state, "explored", s.explored);
  const g = geometry(C, s);
  return {
    stateVersion,
    // The fields the page passes to Track.state.
    width: r6(s.width),
    height: r6(s.height),
    randoms: s.randoms.map(r6),
    A: s.A.map(pt),
    P: s.P.map(pt),
    showNames: s.showNames,
    showTiling: s.showTiling,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    reading: {
      unitCell: unitCell(C, s, g),
      halfTurn: halfTurn(C, g),
      translations: translations(C, g),
      similarCentres: similarCentres(C, g),
      note:
        "Track.state saves the six draggable points, the six seed randoms, the board size, the two display flags and the move and explored counters; the core rebuilds L, M, the half-turn cell and the lattice from those points. " +
        `${UNIT_NOTE} ${PERIOD_NOTE} ${CENTRES_NOTE}`,
    },
  };
}
