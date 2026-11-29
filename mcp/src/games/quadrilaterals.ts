/*
 * run_game_logic actions and saved-position reader for Quadrilaterals.
 *
 * The real core is quadrilaterals/quadrilaterals-core.js, copied into
 * src/generated/cores/ at build time. It is a direct transcription of the
 * applet's classification: four side vectors, the smaller angle at each corner,
 * unit directions of opposite sides, and the meeting points of the side and
 * corner bisectors. Tolerances are the applet's own: 1 board unit for equal
 * sides and bisector meetings, 0.01 rad for a right angle, 0.005 for parallel
 * unit vectors, and a one-pixel determinant cut-off for an intersection.
 *
 * The applet prints only the most specific name ("square", not "square,
 * rectangle, rhombus, ...") and clears the broader flags as it does so; the
 * actions below report both that printed label and the raw measurements.
 * angle() is the smaller angle at its first argument, so the reflex supplement
 * at a concave corner is recovered with the core's cross() and the signed area.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CornerName = "A" | "B" | "C" | "D";
type Corners = Record<CornerName, Pt>;
type Flags = {
  square: boolean;
  rectangle: boolean;
  rhombus: boolean;
  parallelogram: boolean;
  isoTrap: boolean;
  trapezoid: boolean;
  cyclic: boolean;
  inscriptible: boolean;
  kiteSides: boolean;
  crossOnAC: boolean;
  crossOnBD: boolean;
  allRight: boolean;
  allSidesEqual: boolean;
  parallel02: boolean;
  parallel13: boolean;
};
type Circle = { kind: string; center: Pt; radius: number };
type Compute = {
  labels: string[];
  name: string;
  points: { incenter: Pt | null; circumcenter: Pt | null; diagonal: Pt };
  diagonalsRight: boolean;
  crossOnAC: boolean;
  crossOnBD: boolean;
  sides: { a: Pt; b: Pt }[];
  angles: [Pt, Pt, Pt][];
  circles: Circle[];
  flags: Flags;
};
type State = Corners & {
  show: { diagonals: boolean; angleBisectors: boolean; perpBisectors: boolean };
  moves: number;
  explored: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  NAMES: string[];
  SIDE_KEYS: string[];
  TOGGLES: string[];
  START: Corners;
  EPS: number;
  EPS_LINE: number;
  EPS_ANGLE: number;
  EPS_VEC: number;
  PARALLEL_DET: number;
  start(options?: Json): State;
  compute(state: State): Compute;
  result(state: State): string | null;
  angle(a: Pt, b: Pt, c: Pt): number;
  cross(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
};

const core = (): Core => cores["quadrilaterals"].QuadrilateralsCore as unknown as Core;

/* The core keeps full precision; only what we hand to the tutor is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const deg = (rad: number): number => r6((rad * 180) / Math.PI);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const CORNER_KEYS: readonly CornerName[] = ["A", "B", "C", "D"];
const ANGLE_TOL = 1e-6; // degrees, only for the printed 360° check

/** A point argument as { x, y } or [x, y], y downward on the applet's board. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number;
  let y: number;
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

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean`);
  return v;
}

/** A real core state from optional corners and the three Show toggles. */
function stateFrom(K: Core, args: Json, defaults?: Corners): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with corners A, B, C, D");
  const corners: Corners = {
    A: pointArg(args, "A", (defaults ?? K.START).A),
    B: pointArg(args, "B", (defaults ?? K.START).B),
    C: pointArg(args, "C", (defaults ?? K.START).C),
    D: pointArg(args, "D", (defaults ?? K.START).D),
  };
  const s = K.start({ ...corners, show: showFrom(args) });
  s.moves = Math.max(0, Math.trunc(numArg(args, "moves", 0)));
  s.explored = boolArg(args, "explored", false);
  return s;
}

function showFrom(args: Json): State["show"] {
  const raw = isPlain(args.show) ? args.show : {};
  return {
    diagonals: boolArg(raw, "diagonals", false),
    angleBisectors: boolArg(raw, "angleBisectors", false),
    perpBisectors: boolArg(raw, "perpBisectors", false),
  };
}

/** The four interior angles. A concave vertex gets the reflex supplement. */
function angleReport(K: Core, s: State) {
  const p = CORNER_KEYS.map((name) => s[name]);
  const area = p.reduce((sum, q, i) => sum + K.cross(q, p[(i + 1) % 4]), 0) / 2;
  const corners = p.map((v, i) => {
    const previous = p[(i + 3) % 4];
    const next = p[(i + 1) % 4];
    const smaller = K.angle(v, previous, next);
    if (!Number.isFinite(smaller)) {
      throw new Error(`the angle at ${CORNER_KEYS[i]} is not measurable (corners must be distinct)`);
    }
    const turn = K.cross(K.sub(v, previous), K.sub(next, v));
    const reflex = Math.sign(turn) === -Math.sign(area);
    const interior = reflex ? 2 * Math.PI - smaller : smaller;
    return {
      corner: CORNER_KEYS[i],
      smallerDeg: deg(smaller),
      interiorDeg: deg(interior),
      reflex,
    };
  });
  const smallerSumDeg = r6(corners.reduce((sum, a) => sum + a.smallerDeg, 0));
  const interiorSumDeg = r6(corners.reduce((sum, a) => sum + a.interiorDeg, 0));
  const flags = K.compute(s).flags;
  const simple = flags.crossOnAC && flags.crossOnBD;
  return {
    corners,
    smallerSumDeg,
    interiorSumDeg,
    addsTo360: Math.abs(interiorSumDeg - 360) < ANGLE_TOL,
    simple,
    tolerance: ANGLE_TOL,
  };
}

/** The common report for one picture, measured only by the real core. */
function reading(K: Core, s: State) {
  const g = K.compute(s);
  return {
    corners: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    },
    printedName: g.name,
    printedLabels: [...g.labels],
    flags: { ...g.flags },
    sides: g.sides.map((side, i) => ({
      side: K.SIDE_KEYS[i],
      from: pt(side.a),
      to: pt(side.b),
      length: r6(K.dist(side.a, side.b)),
    })),
    angles: angleReport(K, s),
    centres: {
      incenter: pt(g.points.incenter),
      circumcenter: pt(g.points.circumcenter),
      diagonal: pt(g.points.diagonal),
    },
    circles: g.circles.map((c) => ({ kind: c.kind, center: pt(c.center), radius: r6(c.radius) })),
    diagonalsRight: g.diagonalsRight,
    moves: s.moves,
    explored: s.explored,
    result: K.result(s),
  };
}

const tolerances = (K: Core) => ({
  equalSidesAndBisectorMeetingUnits: K.EPS_LINE,
  rightAngleRadians: K.EPS_ANGLE,
  parallelUnitVectors: K.EPS_VEC,
  intersectionDeterminantPixels: K.PARALLEL_DET,
});

const FIXTURE_CORNERS: Corners = {
  A: { x: 83, y: 50 },
  B: { x: 66, y: 208 },
  C: { x: 333, y: 200 },
  D: { x: 266, y: 62 },
};

const DART_CORNERS: Corners = {
  A: { x: 200, y: 40 },
  B: { x: 100, y: 140 },
  C: { x: 200, y: 100 },
  D: { x: 300, y: 140 },
};

const SQUARE: Corners = {
  A: { x: 100, y: 50 }, B: { x: 200, y: 50 }, C: { x: 200, y: 150 }, D: { x: 100, y: 150 },
};
const RECTANGLE: Corners = {
  A: { x: 100, y: 50 }, B: { x: 240, y: 50 }, C: { x: 240, y: 160 }, D: { x: 100, y: 160 },
};
const RHOMBUS: Corners = {
  A: { x: 200, y: 50 }, B: { x: 280, y: 100 }, C: { x: 200, y: 150 }, D: { x: 120, y: 100 },
};
const PARALLELOGRAM: Corners = {
  A: { x: 100, y: 50 }, B: { x: 240, y: 50 }, C: { x: 280, y: 160 }, D: { x: 140, y: 160 },
};
const TRAPEZOID: Corners = {
  A: { x: 100, y: 160 }, B: { x: 280, y: 160 }, C: { x: 200, y: 60 }, D: { x: 140, y: 60 },
};
const KITE: Corners = {
  A: { x: 200, y: 40 }, B: { x: 100, y: 140 }, C: { x: 200, y: 220 }, D: { x: 300, y: 140 },
};

const BOWLER_TRIANGLE: Pick<Corners, "A" | "B" | "C"> = {
  A: { x: 200, y: 80 }, B: { x: 140, y: 200 }, C: { x: 260, y: 200 },
};

export function actions(): GameActions {
  return {
    classify: {
      describe:
        "Measure a quadrilateral ABCD with the real applet core (optional corners A, B, C, D as {x, y} or [x, y] on its 400 by 250 board; omit them for the page's saved picture). The core compares side lengths within 1 board unit, right angles within 0.01 radians, opposite directions within 0.005, and checks whether the four side bisectors or four corner bisectors meet within 0.5 units; it prints the single most specific label and clears the broader flags. The report also gives the side lengths, the four interior angles in degrees (summing to 360 for a simple quadrilateral), the circles the applet draws and its exact tolerances.",
      args:
        '{"A":{"x":83,"y":50},"B":{"x":66,"y":208},"C":{"x":333,"y":200},"D":{"x":266,"y":62}}',
      run: (args) => {
        const K = core();
        const s = stateFrom(K, args, FIXTURE_CORNERS);
        return {
          ...reading(K, s),
          tolerances: tolerances(K),
          note:
            "The applet says 'cyclic' when the perpendicular bisectors of the sides meet at one point and 'inscriptible' when the internal angle bisectors meet at one point; both tests use its 0.5-unit cut-off. Its print is exclusive: a square is labelled only square, although both circles are drawn.",
        };
      },
    },

    angle_sum: {
      describe:
        "Measure the four interior angles of ABCD with the core's angle() and cross() (optional corners as in classify; the default is a concave dart). angle() always returns the smaller angle, so at a reflex corner the supplement 360° minus that angle is used, decided by the signed area and the turn at the vertex. The smaller-angle sum and the interior-angle sum are both reported, and the 360° claim is checked only on the interior sum; a crossed quadrilateral is reported as not simple instead of being forced to fit.",
      args: '{"A":[200,40],"B":[100,140],"C":[200,100],"D":[300,140]}',
      run: (args) => {
        const K = core();
        const s = stateFrom(K, args, DART_CORNERS);
        const r = reading(K, s);
        return {
          corners: r.corners,
          printedName: r.printedName,
          angles: r.angles,
          diagonalsRight: r.diagonalsRight,
          note:
            "For a simple quadrilateral the four interior angles add to 360°. The applet measures the smaller angle at each corner, so a concave corner needs its reflex supplement: the dart's smaller angles alone fall short of 360°.",
        };
      },
    },

    family_tree: {
      describe:
        "Rebuild a square, rectangle, rhombus, parallelogram, trapezoid, kite and dart with the real core and compare the single name the applet prints with the inclusive families its measurements earn. A square has four right angles and four equal sides, so it is also a rectangle, a rhombus, a parallelogram and a trapezoid, and the core still draws both its circles even though it clears the cyclic and inscriptible flags; a parallelogram is also a trapezoid, and a kite is inscriptible. This shows the inclusive family tree behind the page's table and the applet's exclusive one-label habit.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object (no arguments needed)");
        const K = core();
        const shapes: { name: string; corners: Corners }[] = [
          { name: "square", corners: SQUARE },
          { name: "rectangle", corners: RECTANGLE },
          { name: "rhombus", corners: RHOMBUS },
          { name: "parallelogram", corners: PARALLELOGRAM },
          { name: "trapezoid", corners: TRAPEZOID },
          { name: "kite", corners: KITE },
          { name: "dart", corners: DART_CORNERS },
        ];
        const rows = shapes.map(({ name, corners }) => {
          const s = K.start({ ...corners });
          const r = reading(K, s);
          const f = r.flags;
          const inclusiveFamilies: string[] = [];
          if (f.allSidesEqual && f.allRight) inclusiveFamilies.push("square");
          if (f.allRight) inclusiveFamilies.push("rectangle");
          if (f.allSidesEqual && f.parallel02 && f.parallel13) inclusiveFamilies.push("rhombus");
          if (f.parallel02 && f.parallel13) inclusiveFamilies.push("parallelogram");
          if (f.parallel02 || f.parallel13) inclusiveFamilies.push("trapezoid");
          if (f.kiteSides) {
            inclusiveFamilies.push(f.crossOnAC && f.crossOnBD ? "kite" : f.crossOnAC !== f.crossOnBD ? "dart" : "butterfly");
          }
          const drawnCircles = r.circles.map((c) => c.kind);
          if (drawnCircles.includes("circum")) inclusiveFamilies.push("cyclic");
          if (drawnCircles.includes("in")) inclusiveFamilies.push("inscriptible");
          return {
            name,
            printedName: r.printedName,
            measurements: {
              allRight: f.allRight,
              allSidesEqual: f.allSidesEqual,
              parallel02: f.parallel02,
              parallel13: f.parallel13,
              kiteSides: f.kiteSides,
              diagonalsRight: r.diagonalsRight,
            },
            drawnCircles,
            inclusiveFamilies,
          };
        });
        const byName = Object.fromEntries(rows.map((row) => [row.name, row]));
        const has = (shape: string, family: string) => byName[shape].inclusiveFamilies.includes(family);
        const claims = {
          squareIsAlsoRectangleRhombusParallelogramTrapezoid:
            byName.square.printedName === "square" &&
            ["rectangle", "rhombus", "parallelogram", "trapezoid"].every((f) => has("square", f)),
          squareDrawsBothCircles:
            byName.square.drawnCircles.includes("in") && byName.square.drawnCircles.includes("circum"),
          rectangleIsAlsoParallelogramAndCyclic:
            has("rectangle", "parallelogram") && has("rectangle", "cyclic"),
          rhombusIsAlsoParallelogramAndInscriptible:
            has("rhombus", "parallelogram") && has("rhombus", "inscriptible"),
          parallelogramIsAlsoTrapezoid:
            byName.parallelogram.printedName === "parallelogram" && has("parallelogram", "trapezoid"),
          kiteAndDartAreInscriptible: has("kite", "inscriptible") && has("dart", "inscriptible"),
        };
        return {
          shapes: rows,
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          note:
            "The applet prints only one family name and resets the wider flags as it climbs the tree, so read allRight, allSidesEqual, parallel02 and parallel13 before it clears them. The page's inclusive table is still true for the shapes themselves: relaxing one property at a time leads from the square to the rectangle, rhombus, parallelogram and trapezoid.",
        };
      },
    },

    bowler_midpoint: {
      describe:
        "Follow Nathan Bowler's construction on the page with the real core: D lies on BC at a fraction f from B to C (default 0.5, from 0.05 to 0.95), and C' is the mirror of C in the perpendicular bisector of AD. Optional triangle corners A, B, C may be given as {x, y} or [x, y]. The core confirms that |AB| = |DC'| and the opposite angles at B and C' stay equal for every f, while ABCD' is a parallelogram only when D is the midpoint of BC. The page's 'midpoint of AB' is a slip, since D lies on BC.",
      args: '{"f":0.5}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const f = numArg(args, "f", 0.5);
        if (f < 0.05 || f > 0.95) {
          throw new Error(`argument "f" must be between 0.05 and 0.95, got ${f}`);
        }
        const A = pointArg(args, "A", BOWLER_TRIANGLE.A);
        const B = pointArg(args, "B", BOWLER_TRIANGLE.B);
        const C = pointArg(args, "C", BOWLER_TRIANGLE.C);
        const D = { x: B.x + (C.x - B.x) * f, y: B.y + (C.y - B.y) * f };
        // Reflect C across the perpendicular bisector of AD: it swaps A and D.
        const n = K.sub(D, A);
        const nn = K.dot(n, n);
        if (!(nn > 0)) throw new Error("A and D must be distinct for a perpendicular bisector");
        const m = K.midpoint(A, D);
        const t = K.dot(K.sub(C, m), n) / nn;
        const Cp = { x: C.x - 2 * t * n.x, y: C.y - 2 * t * n.y };
        if (!K.finite(Cp)) throw new Error("the reflected corner is not finite");
        const s = K.start({ A, B, C: D, D: Cp });
        const built = [s.A, s.B, s.C, s.D];
        if ([A, B, D, Cp].some((p, i) => K.dist(p, built[i]) > 1e-9)) {
          throw new Error("the construction falls outside the board and would be clipped");
        }
        const g = K.compute(s);
        const ab = K.dist(A, B);
        const dc = K.dist(D, Cp);
        const atB = K.angle(B, A, D);
        const atCp = K.angle(Cp, D, A);
        const equalOppositeSides = Math.abs(ab - dc) < 1e-9;
        const equalOppositeAngles = Number.isFinite(atB) && Number.isFinite(atCp) && Math.abs(atB - atCp) < 1e-9;
        const parallelogram = g.flags.parallel02 && g.flags.parallel13;
        const atMidpointOfBC = Math.abs(f - 0.5) < 1e-12;
        return {
          f: r6(f),
          triangle: { A: pt(A), B: pt(B), C: pt(C) },
          D: pt(D),
          reflectedC: pt(Cp),
          quadrilateral: { A: pt(A), B: pt(B), C: pt(D), D: pt(Cp) },
          equalOppositeSides: { AB: r6(ab), DCprime: r6(dc), holds: equalOppositeSides },
          equalOppositeAngles: { atB: deg(atB), atCprime: deg(atCp), holds: equalOppositeAngles },
          printedName: g.name,
          parallel02: g.flags.parallel02,
          parallel13: g.flags.parallel13,
          parallelogram,
          atMidpointOfBC,
          midpointClaimHolds: parallelogram === atMidpointOfBC,
          note:
            "The page says the quadrilateral stops being a parallelogram when D is not 'the midpoint of AB', but D lies on BC: the exceptional point is the midpoint of BC. Reflection in the bisector of AD swaps A and D, which keeps |AB| = |DC'| and the angle at B equal to the angle at C' for any position of D on BC.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Quadrilaterals state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Quadrilaterals position must be an object");
  const K = core();
  const saved: Corners = {
    A: pointArg(state, "A"),
    B: pointArg(state, "B"),
    C: pointArg(state, "C"),
    D: pointArg(state, "D"),
  };
  const show = showFrom(state);
  const moves = Math.max(0, Math.trunc(numArg(state, "moves", 0)));
  const explored = boolArg(state, "explored", false);
  const s = K.start({ ...saved, show });
  s.moves = moves;
  s.explored = explored;
  const r = reading(K, s);
  const savedCornersMatchCore = CORNER_KEYS.every((name) => K.dist(saved[name], s[name]) < 1e-9);
  return {
    stateVersion,
    // The fields the page passes to Track.state.
    corners: {
      A: pt(saved.A), B: pt(saved.B), C: pt(saved.C), D: pt(saved.D),
    },
    show,
    moves: s.moves,
    explored: s.explored,
    result: r.result,
    savedCornersMatchCore,
    reading: {
      printedName: r.printedName,
      printedLabels: r.printedLabels,
      flags: r.flags,
      sides: r.sides,
      angles: r.angles,
      centres: r.centres,
      circles: r.circles,
      diagonalsRight: r.diagonalsRight,
      tolerances: tolerances(K),
    },
    note:
      "Track.state saves the four corners, the three Show toggles, the move count and whether the picture has been explored. Corners outside the 400 by 250 board are clamped by the real core as on the page; savedCornersMatchCore says whether any clamping happened. Everything under reading is re-measured from those corners by the same core.",
  };
}
