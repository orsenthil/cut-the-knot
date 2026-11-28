/*
 * run_game_logic actions and saved-position reader for Monge Desargues.
 *
 * The real core is monge-desargues/monge-desargues-core.js, copied verbatim
 * into src/generated/cores/ at build time; every number below comes from it.
 * Three circles have two outer tangents per pair. The two tangents of a pair
 * meet at the external homothety centre X_ij = (r_i O_j − r_j O_i)/(r_i − r_j),
 * which divides the line of centres externally in the ratio r_i : r_j. The
 * three centres X, Y, Z are collinear (Monge). This page proves it by taking
 * two corresponding points on each circle: A_iB_i are all parallel, so the
 * triangles A1A2A3 and B1B2B3 are perspective from a point at infinity, and
 * their corresponding sides meet at the homothety centres; Desargues then
 * gives the line. The sibling Monge Theorem page uses the tangent triangle
 * and its incenter for the (finite) perspective point instead.
 *
 * Coordinates are the applet's 400 x 300 board, y downward. See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Line = { a: Point; b: Point };
type TangentPair = { lines: Line[]; ri: number; rj: number; ok: boolean };
type Options = Record<string, boolean>;
type State = { c: Point[]; a: Point[]; b: Point[]; options: Options; moves: number; explored: boolean };
type Compute = {
  radii: number[];
  tangents: TangentPair[];
  selected: Line[];
  centres: Point[];
  axis: Point[];
  tangentCrossings: Point[];
  triangles: { A: Point[]; B: Point[] };
  diameters: [Point, Point][];
};
type Residuals = { centres: Point[]; collinearity: number; radii: number[] };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MARGIN: number;
  MIN_RADIUS: number;
  PAIRS: [number, number][];
  CENTRE_NAMES: string[];
  OPTIONS: string[];
  START: { c: Point[]; a: Point[]; b: Point[] };
  RADII: number[];
  start(o?: Record<string, unknown>): State;
  result(s: State): string | null;
  compute(s: State): Compute;
  residuals(s: State): Residuals;
  intersectExact(a: Point, b: Point, c: Point, d: Point): Point | null;
  dist(a: Point, b: Point): number;
  finite(p: Point | null | undefined): boolean;
};

const core = (): Core => cores["monge-desargues"].MongeDesarguesCore as unknown as Core;

/* Only what we print is rounded; the core keeps full precision. */
const EXACT_TOL = 1e-6; // ideal construction, before the page rounds a drag
const BOARD_TOL = 1e-2; // a saved drag is clamped/rounded to 0.001 board units
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(2)) : NaN);
const pt = (p: Point | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const val = (v: number): number | null => (Number.isFinite(v) ? sig(v) : null);
const cross = (a: Point, b: Point): number => a.x * b.y - a.y * b.x;
const vec = (a: Point, b: Point): Point => ({ x: b.x - a.x, y: b.y - a.y });
const len = (v: Point): number => Math.hypot(v.x, v.y);
const copy = (p: Point): Point => ({ x: p.x, y: p.y });
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Tool arguments accept [x, y] or { x, y }; saved positions use { x, y }. */
function readPoint(v: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isObj(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function readTriple(v: unknown, key: string, fallback: Point[]): Point[] {
  if (v === undefined || v === null) return fallback.map(copy);
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error(`argument "${key}" must be an array of three points`);
  }
  return v.map((p, i) => readPoint(p, `${key}[${i}]`));
}

/** Optional radii r build b_i = c_i + (0, r_i) and a_i = c_i − (0, r_i). */
function readRadii(C: Core, args: Json): number[] | null {
  const v = args.r === undefined ? args.radii : args.r;
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error('argument "r" must be an array of three positive radii');
  }
  return v.map((raw, i) => {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= C.MIN_RADIUS) {
      throw new Error(`r[${i}] must be a radius greater than ${C.MIN_RADIUS}`);
    }
    return n;
  });
}

/** A real core position from validated arguments, with default page options. */
function buildState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object");
  const c = readTriple(args.c, "c", C.START.c);
  const r = readRadii(C, args);
  const radius = r || C.RADII;
  const up = c.map((p, i) => ({ x: p.x, y: p.y - radius[i] }));
  const down = c.map((p, i) => ({ x: p.x, y: p.y + radius[i] }));
  const a = readTriple(args.a, "a", up);
  const b = readTriple(args.b, "b", down);
  const options: Options = {};
  for (const name of C.OPTIONS) {
    const raw = isObj(args.options) ? args.options[name] : undefined;
    const short = args[name];
    if (short !== undefined && raw === undefined) options[name] = short === true;
    if (raw !== undefined) {
      if (typeof raw !== "boolean") throw new Error(`argument "options.${name}" must be a boolean`);
      options[name] = raw;
    }
    if (short !== undefined && typeof short !== "boolean") {
      throw new Error(`argument "${name}" must be a boolean`);
    }
  }
  let moves = 0;
  if (args.moves !== undefined && args.moves !== null) {
    moves = num(args, "moves");
    if (!Number.isInteger(moves) || moves < 0) throw new Error('argument "moves" must be a non-negative integer');
  }
  const s = C.start({ c, a, b, options });
  s.moves = moves;
  s.explored = moves > 0 || args.explored === true;
  return s;
}

/** The core's whole picture at one position, in tutor-friendly units. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const pairs = C.PAIRS.map(([i, j], k) => {
    const t = g.tangents[k];
    return {
      name: C.CENTRE_NAMES[k],
      circles: [`c${i}`, `c${j}`],
      radii: { [`c${i}`]: r6(t.ri), [`c${j}`]: r6(t.rj) },
      dividesLineOfCentresInRatio: `${r6(t.ri)} : ${r6(t.rj)}`,
      outerTangents: t.lines.map((l) => ({ from: pt(l.a), to: pt(l.b) })),
      tangentsConstructed: t.ok,
      chosenTangent: { from: pt(g.selected[k].a), to: pt(g.selected[k].b) },
      centreFromTangents: pt(g.centres[k]),
      centreFromHomothety: pt(r.centres[k]),
      parallelTangents: !t.ok || !C.finite(g.centres[k]),
    };
  });

  // Equal radii: that pair's tangents are parallel and its centre is at
  // infinity; the other two centres then lie along that pair's line of centres.
  const equalPairs = C.PAIRS.map(([i, j], k) =>
    Math.abs(g.radii[i] - g.radii[j]) < C.MIN_RADIUS ? { i, j, k } : null,
  ).filter((p): p is { i: number; j: number; k: number } => p !== null).map(({ i, j, k }) => {
    const kCircle = [0, 1, 2].find((x) => x !== i && x !== j)!;
    const others = C.PAIRS.map((pair, idx) => ({ pair, idx }))
      .filter(({ pair }) => pair.includes(kCircle))
      .map(({ idx }) => r.centres[idx]);
    let parallelResidual: number | null = null;
    if (others.length === 2 && others.every(C.finite)) {
      const along = vec(others[0], others[1]);
      const centresLine = vec(s.c[i], s.c[j]);
      const scale = len(along) * len(centresLine);
      parallelResidual = scale > 0 ? val(cross(along, centresLine) / scale) : null;
    }
    return {
      circles: [`c${i}`, `c${j}`],
      centreIndex: k,
      tangentsParallel: true,
      centreAtInfinity: true,
      otherTwoCentres: others.map(pt),
      parallelResidual,
      otherTwoParallelToEqualPairCentres:
        parallelResidual !== null && Math.abs(parallelResidual) < BOARD_TOL,
    };
  });

  const finiteThird = Number.isFinite(r.collinearity);
  const lineHolds = finiteThird && Math.abs(r.collinearity) < EXACT_TOL;
  return {
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    options: { ...s.options },
    radii: g.radii.map(r6),
    circles: s.c.map((c, i) => ({ centre: pt(c), radius: r6(g.radii[i]) })),
    pairs,
    centres: Object.fromEntries(pairs.map((p) => [p.name, p.centreFromTangents])),
    axis: {
      from: pt(g.axis[0]),
      to: pt(g.axis[1]),
      shown: g.axis.every(C.finite),
    },
    collinearity: {
      expression: "distance(Z, line(XY))",
      distance: finiteThird ? sig(r.collinearity) : null,
      tolerance: EXACT_TOL,
      holds: lineHolds,
    },
    equalRadiiPairs: equalPairs,
  };
}

/** Desargues' two triangles: parallel joins and side crossings at X, Y, Z. */
function desarguesReading(C: Core, s: State, g: Compute, r: Residuals) {
  const A = g.triangles.A;
  const B = g.triangles.B;
  const joins = [0, 1, 2].map((i) => ({
    segment: `A${i + 1}B${i + 1}`,
    from: pt(A[i]),
    to: pt(B[i]),
    vector: { x: r6(B[i].x - A[i].x), y: r6(B[i].y - A[i].y) },
    length: r6(len(vec(A[i], B[i]))),
  }));
  const parallelResiduals = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => {
    const vi = vec(A[i], B[i]);
    const vj = vec(A[j], B[j]);
    const scale = len(vi) * len(vj);
    const residual = scale > 0 ? cross(vi, vj) / scale : NaN;
    return {
      segments: [`A${i + 1}B${i + 1}`, `A${j + 1}B${j + 1}`],
      cross: val(cross(vi, vj)),
      normalizedCross: val(residual),
      parallel: Number.isFinite(residual) && Math.abs(residual) < BOARD_TOL,
      parallelExactly: Number.isFinite(residual) && Math.abs(residual) < EXACT_TOL,
    };
  });
  const sideCrossings = C.PAIRS.map(([i, j], k) => {
    const q = C.intersectExact(A[i], A[j], B[i], B[j]);
    const exact = r.centres[k];
    const d = q && C.finite(exact) ? C.dist(q, exact) : NaN;
    return {
      name: C.CENTRE_NAMES[k],
      sides: [`A${i + 1}A${j + 1}`, `B${i + 1}B${j + 1}`],
      point: pt(q),
      homothetyCentre: pt(exact),
      distanceToHomothetyCentre: val(d),
      matchesExactly: Number.isFinite(d) && d < EXACT_TOL,
      matches: Number.isFinite(d) && d < BOARD_TOL,
    };
  });
  const perspectiveFromInfinity = parallelResiduals.every((p) => p.parallel);
  const crossingsAreCentres = sideCrossings.every((c) => c.matches);
  return {
    triangles: { A: A.map(pt), B: B.map(pt) },
    joiningSegments: joins,
    joiningParallelResiduals: parallelResiduals,
    perspectiveFromInfinity,
    sideCrossings,
    crossingsAreHomothetyCentres: crossingsAreCentres,
    crossingsAreExact: sideCrossings.every((c) => c.matchesExactly),
    roundingNote:
      sideCrossings.some((c) => c.matches && !c.matchesExactly)
        ? "The page rounds a drag to 0.001 board units, so the drawn side crossings differ from the ideal homothety centres by about a thousandth; that is drawing precision, not a failure of the theorem."
        : null,
    desargues: {
      perspectiveFrom: perspectiveFromInfinity
        ? "a point at infinity (the three A_iB_i are parallel)"
        : "not yet a single point: A_iB_i are not parallel",
      perspectiveFromLine: crossingsAreCentres,
      theoremApplies: perspectiveFromInfinity && crossingsAreCentres,
    },
  };
}

const CENTRES_NOTE =
  "Each pair's two outer tangents meet at its external homothety centre X_ij = (r_i O_j − r_j O_i)/(r_i − r_j), dividing the line of centres externally in the ratio r_i : r_j; the core's tangent intersection and that exact formula agree, and the third centre lies on the line through the other two. Equal radii make that pair's tangents parallel and its centre a point at infinity, so the remaining two centres lie on a line parallel to the equal pair's line of centres.";
const DESARGUES_NOTE =
  "This page's proof puts two corresponding points on each circle, so A1B1, A2B2 and A3B3 are parallel — the two triangles are perspective from a point at infinity — and their corresponding sides meet at exactly the homothety centres X, Y, Z; Desargues then gives the Monge line. The sibling Monge Theorem page instead takes the tangent triangle and its incenter as a finite perspective point: same collinear conclusion, different Desargues point.";

export function actions(): GameActions {
  return {
    monge_centres: {
      describe:
        "For three circles, given by centres c0,c1,c2 (each [x, y] or {x, y} on the page's 400 x 300 board, y downward) and radii r0,r1,r2 (or by the three boundary-point triples a and b), run the real core's outer-tangent construction. Reports each pair's two tangents, the chosen tangent, the intersection X = c0c1, Y = c1c2, Z = c2c0 of the two outer tangents, the exact homothety centre for comparison, the ratio r_i : r_j it divides the line of centres in, the green Monge axis and the distance of the third centre from the line through the other two. Equal radii are allowed: that centre goes to infinity and the other two lie on a line parallel to the equal pair's line of centres. Points outside the board are clamped; non-finite points, non-positive radii or bad options are rejected.",
      args: '{"c":[[160,150],[220,170],[200,130]],"r":[18,12,26]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const m = reading(C, s);
        return {
          ...m,
          note: `${CENTRES_NOTE} Here the measured distance is ${m.collinearity.distance === null ? "undefined (a parallel pair)" : `${m.collinearity.distance} board units`}${m.collinearity.holds ? ", within tolerance" : ""}.`,
        };
      },
    },

    desargues_homothety: {
      describe:
        "Runs the real core on the same three circles and checks this page's Desargues proof instead of the incenter proof on the Monge Theorem page: the segments A1B1, A2B2, A3B3 are parallel, so triangles A1A2A3 and B1B2B3 are perspective from a point at infinity, and the side crossings A1A2∩B1B2, A2A3∩B2B3, A3A1∩B3B1 land on the three external homothety centres X, Y, Z. Reports the two triangles, the parallelism residuals, each side crossing with its distance to the homothety centre, and whether Desargues' hypothesis and Monge's collinearity both hold. The arguments are the same c, r (or a, b), options, moves and explored as monge_centres.",
      args: '{"c":[[160,150],[220,170],[200,130]],"r":[18,12,26],"options":{"hint":true}}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const g = C.compute(s);
        const r = C.residuals(s);
        const m = reading(C, s);
        const d = desarguesReading(C, s, g, r);
        return {
          radii: m.radii,
          circles: m.circles,
          options: m.options,
          ...d,
          collinearity: m.collinearity,
          axis: m.axis,
          note: `${DESARGUES_NOTE} Here the joins are ${d.perspectiveFromInfinity ? "parallel" : "not parallel"} and the side crossings ${d.crossingsAreHomothetyCentres ? "match" : "do not match"} the homothety centres.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure them with the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Monge Desargues state version ${stateVersion}`);
  const C = core();
  const raw: Json = isObj(state) ? state : {};
  let readable = true;

  const savedTriple = (key: "c" | "a" | "b"): Point[] => {
    const v = raw[key];
    if (!Array.isArray(v) || v.length !== 3) {
      readable = false;
      return C.START[key].map(copy);
    }
    return v.map((p, i) => {
      try {
        return readPoint(p, `${key}[${i}]`);
      } catch {
        readable = false;
        return copy(C.START[key][i]);
      }
    });
  };
  const c = savedTriple("c");
  const a = savedTriple("a");
  const b = savedTriple("b");

  const options: Options = { names: false, line: false, hint: false };
  for (const name of C.OPTIONS) {
    const v = isObj(raw.options) ? raw.options[name] : undefined;
    if (typeof v === "boolean") options[name] = v;
    else if (v !== undefined) readable = false;
  }
  const movesRaw = Number(raw.moves);
  const moves = Number.isInteger(movesRaw) && movesRaw >= 0 ? movesRaw : 0;
  if (raw.moves !== undefined && moves !== Number(raw.moves)) readable = false;
  const explored = raw.explored === true;

  const s = C.start({ c, a, b, options });
  s.moves = moves;
  s.explored = explored;
  const m = reading(C, s);
  const g = C.compute(s);
  const r = C.residuals(s);
  const d = desarguesReading(C, s, g, r);

  return {
    stateVersion,
    savedReadable: readable,
    c: c.map(pt),
    a: g.triangles.A.map(pt),
    b: g.triangles.B.map(pt),
    options: m.options,
    moves: m.moves,
    explored: m.explored,
    radii: m.radii,
    result: m.result,
    reading: {
      pairs: m.pairs,
      centres: m.centres,
      axis: m.axis,
      collinearity: m.collinearity,
      equalRadiiPairs: m.equalRadiiPairs,
      perspectiveFromInfinity: d.perspectiveFromInfinity,
      crossingsAreHomothetyCentres: d.crossingsAreHomothetyCentres,
      crossingsAreExact: d.crossingsAreExact,
      roundingNote: d.roundingNote,
      desargues: d.desargues,
      note:
        (readable
          ? "Track.state saved the three centres, the two boundary-point triples of the Desargues triangles, the three display boxes, the move count and whether the picture was changed. "
          : "Some saved fields could not be read, so the opening arrangement was reconstructed; the readings below come from it. ") +
        "The core rebuilds X, Y and Z from those circles, measures the Monge line and checks the parallel-joins Desargues picture; there is no win or loss, only a finished exploration.",
    },
  };
}
