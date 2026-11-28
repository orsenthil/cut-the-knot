/*
 * run_game_logic actions and saved-position reader for Pivot.
 *
 * The real core is pivot/pivot-core.js, copied into src/generated/cores/ at
 * build time. Three corners A, B, C and one point on each side (D on BC, E on
 * AC, F on AB) give three circles (A,E,F), (B,D,F) and (C,D,E). The Pivot
 * theorem (a case of Miquel's theorem) says they share one more point. Every
 * number below is measured by that core: its riders, exact circumcentres,
 * circle crossings, pivot residual, projections and distance to a line. The
 * inscribed-angle action uses the core's own sub/dot/cross helpers on those
 * points to check the converse argument the page prints. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type SideName = "D" | "E" | "F";
type VertexName = "A" | "B" | "C";
type TParams = Record<SideName, number>;
type State = {
  A: Pt; B: Pt; C: Pt;
  t: TParams;
  D: Pt; E: Pt; F: Pt;
  moves: number;
  explored: boolean;
  marks: boolean;
};
type Circle = {
  name: string;
  through: string[];
  center: Pt;
  radius: number;
  exactCenter: Pt | null;
  exactRadius: number;
  finite: boolean;
  distinct: boolean;
};
type Pair = { names: string[]; shared: string; crossings: Pt[] };
type Compute = {
  points: Record<string, Pt>;
  sides: { name: string; a: Pt; b: Pt; point: Pt }[];
  circles: Circle[];
  pairs: Pair[];
  pivot: Pt | null;
  pivotError: number;
};
type Residuals = {
  pivot: Pt | null;
  scale: number;
  error: number;
  pairErrors: number[];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  START: Pt[];
  VERTEX_NAMES: VertexName[];
  SIDE_NAMES: SideName[];
  SIDES: { name: SideName; first: VertexName; second: VertexName }[];
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  compute(s: State): Compute;
  residuals(s: State): Residuals;
  riders(s: State): Record<SideName, Pt>;
  along(p: Pt, q: Pt, t: number): Pt;
  projectParameter(p: Pt, first: Pt, second: Pt): number | null;
  clampPoint(p: Pt): Pt;
  eligible(p: Pt): boolean;
  circumcenterExact(p: Pt, q: Pt, r: Pt): Pt | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
};

const core = (): Core => cores["pivot"].PivotCore as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const THEOREM_NOTE =
  "Pivot: with D on BC, E on AC and F on AB, the circles through (A,E,F), (B,D,F) and (C,D,E) pass through one further point. Each pair already shares its side point; the core takes the other crossing of the A and C circles and accepts it as the pivot only when it lies on all three exact circles to within 1e-6 of the board's scale. pivotError is that largest scaled distance, so a tiny value confirms the theorem for the picture you sent.";
const DEGENERATE_NOTE =
  "The page says 'the' circle through three points, which needs three different, non-collinear points. If a side point is dragged onto one of its side's corners, that corner's circle has only two distinct points, so the core marks it not finite and hides it; without three circles there is no extra point to mark. The applet clamps a side point at the corner and this port reports the honest exception rather than drawing a circle through a repeated point.";
const DRAG_NOTE =
  "Dragging a side point does not move it freely: the core projects the pointer onto that point's side and clamps the parameter to [0,1], so the point stops at a corner. Dragging a corner instead keeps every side-point parameter and carries the two neighbouring side points with it; the three circles are rebuilt from the new picture each time.";
const ANGLE_NOTE =
  "The page's converse proof uses inscribed angles: points on one circle see the same chord under the same angle from the same side, and under a supplementary angle from opposite sides. Here the core measures the angle at the pivot and at A over chord EF, at B over FD, and at C over ED, using its own points and vector helpers. Since E, F, D lie on the sides, the three angles at A, B, C add to 180 degrees, so the pivot sees chord ED exactly as C does; by the converse of the inscribed-angle fact the pivot lies on the circle through C, D and E.";

/** A point argument as { x, y } or [x, y], with finite board coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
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

function tValue(v: unknown, label: string): number {
  if (v === undefined || v === null) return 0.5;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${label}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** The three side parameters as D, E, F; the core clamps each into [0, 1]. */
function tArg(args: Json): TParams {
  const v = args.t;
  if (v === undefined || v === null) return { D: 0.5, E: 0.5, F: 0.5 };
  if (Array.isArray(v)) {
    if (v.length !== 3) throw new Error('argument "t" must be [tD, tE, tF] or { D, E, F }');
    return {
      D: tValue(v[0], "t[0]"),
      E: tValue(v[1], "t[1]"),
      F: tValue(v[2], "t[2]"),
    };
  }
  if (!isPlain(v)) throw new Error(`argument "t" must be [tD, tE, tF] or { D, E, F }, got ${JSON.stringify(v)}`);
  return {
    D: tValue(v.D, "t.D"),
    E: tValue(v.E, "t.E"),
    F: tValue(v.F, "t.F"),
  };
}

function sideArg(C: Core, args: Json): SideName {
  const v = args.side;
  const name = String(v);
  if (!C.SIDE_NAMES.includes(name as SideName)) {
    throw new Error(`argument "side" must be one of ${C.SIDE_NAMES.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return name as SideName;
}

/** A real core state; omitted corners and parameters keep the applet's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners, side parameters and options");
  const s = C.start({
    A: pointArg(args, "A", C.START[0]),
    B: pointArg(args, "B", C.START[1]),
    C: pointArg(args, "C", C.START[2]),
    t: tArg(args),
  });
  const moves = args.moves === undefined || args.moves === null ? 0 : Number(args.moves);
  if (!Number.isFinite(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative number, got ${JSON.stringify(args.moves)}`);
  }
  s.moves = Math.trunc(moves);
  if (args.explored !== undefined && args.explored !== null && typeof args.explored !== "boolean") {
    throw new Error(`argument "explored" must be a boolean, got ${JSON.stringify(args.explored)}`);
  }
  if (args.marks !== undefined && args.marks !== null && typeof args.marks !== "boolean") {
    throw new Error(`argument "marks" must be a boolean, got ${JSON.stringify(args.marks)}`);
  }
  s.explored = args.explored === true;
  s.marks = args.marks === true;
  return s;
}

/** Everything the three actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const circles = g.circles.map((c) => ({
    name: c.name,
    through: c.through,
    drawnCenter: pt(c.center),
    drawnRadius: sig(c.radius),
    exactCenter: pt(c.exactCenter),
    exactRadius: sig(c.exactRadius),
    finite: c.finite,
    distinct: c.distinct,
  }));
  const pairs = g.pairs.map((pair, i) => {
    const shared = g.points[pair.shared];
    const other = pair.crossings.find((p) => C.dist(p, shared) > 1e-7 * r.scale) ?? null;
    return {
      circles: pair.names,
      shared: pair.shared,
      sharedPoint: pt(shared),
      otherCrossing: pt(other),
      otherIsPivot: !!other && !!r.pivot && C.dist(other, r.pivot) < 1e-6 * r.scale,
      scaledError: sig(r.pairErrors[i]),
    };
  });
  return {
    vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    sidePointParameters: { D: r6(s.t.D), E: r6(s.t.E), F: r6(s.t.F) },
    sidePoints: { D: pt(s.D), E: pt(s.E), F: pt(s.F) },
    circles,
    pairs,
    pivot: pt(r.pivot),
    pivotFound: r.pivot !== null,
    pivotError: sig(r.error),
    scale: r6(r.scale),
    allThreeCirclesFinite: g.circles.every((c) => c.finite),
    moves: s.moves,
    explored: s.explored,
    marks: s.marks,
    result: C.result(s),
  };
}

/* An ordinary (0 to 180 degree) angle at a core point, in board units. */
function angleAt(C: Core, vertex: Pt, a: Pt, b: Pt): number {
  const u = C.sub(a, vertex);
  const v = C.sub(b, vertex);
  const den = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  if (!Number.isFinite(den) || den === 0) {
    throw new Error("the three points must be distinct to measure an angle here");
  }
  const cos = Math.max(-1, Math.min(1, C.dot(u, v) / den));
  return Math.acos(cos) * 180 / Math.PI;
}

/* Which side of the directed chord a-b a point lies on, by the core's cross product. */
function chordSide(C: Core, p: Pt, a: Pt, b: Pt): number {
  return Math.sign(C.cross(C.sub(b, a), C.sub(p, a)));
}

/** Inscribed-angle reading for one chord: equal from one side, supplementary from the other. */
function chordReading(C: Core, pivot: Pt, vertex: Pt, a: Pt, b: Pt, label: string) {
  const atPivot = angleAt(C, pivot, a, b);
  const atVertex = angleAt(C, vertex, a, b);
  const sidePivot = chordSide(C, pivot, a, b);
  const sideVertex = chordSide(C, vertex, a, b);
  if (sidePivot === 0 || sideVertex === 0) {
    throw new Error(`the pivot and ${label} must be off their chord to compare inscribed angles`);
  }
  const sameSide = sidePivot === sideVertex;
  const gap = sameSide ? Math.abs(atPivot - atVertex) : Math.abs(atPivot + atVertex - 180);
  return {
    vertex: label,
    chord: label === "A" ? "EF" : label === "B" ? "FD" : "ED",
    angleAtPivot: r6(atPivot),
    angleAtVertex: r6(atVertex),
    sameSideOfChord: sameSide,
    relation: sameSide ? "equal" : "supplementary",
    gap: r6(gap),
    holds: gap < 1e-4,
  };
}

const SAVED_ARGS =
  '{"A":[136.33333333333334,62.5],"B":[266.6666666666667,62.5],"C":[200,187.5],' +
  '"t":{"D":0.5,"E":0.5,"F":0.5}}';

export function actions(): GameActions {
  return {
    three_circles_and_pivot: {
      describe:
        "Given the triangle's corners A, B, C (each [x, y] or { x, y } in the page's 400 by 250 board; omit for the opening triangle) and side parameters t.D, t.E, t.F in [0, 1] (D on BC, E on AC, F on AB; omit for midpoints), build the three circles (A,E,F), (B,D,F), (C,D,E) with the real core. It reports their drawn and exact centres, the two crossings of each circle pair, and the extra point all three share, with pivotError as the core's largest scaled distance from that point to the three circles. A side point on a corner makes its circle degenerate and removes the pivot, which is the page's unstated exception.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: THEOREM_NOTE };
      },
    },

    inscribed_angle_proof: {
      describe:
        "For the same triangle and side points, check the page's converse proof with the core's own geometry: measure the three angles at A over chord EF, at B over FD and at C over ED, and compare each with the angle the core's pivot sees over the same chord. Because E, F, D sit on the sides, the angles at A, B, C add to 180 degrees; an inscribed angle is equal from one side of its chord and supplementary from the other, so the pivot's angle over ED forces it onto the circle through C, D and E. The action reports all six angles, their side-of-chord relations and the converse conclusion; it refuses a degenerate picture with no pivot.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const r = C.residuals(s);
        if (!r.pivot) {
          throw new Error("the three circles do not share an extra point here; move side points off the corners and try again");
        }
        const P = g.points;
        const atA = angleAt(C, P.A, P.E, P.F);
        const atB = angleAt(C, P.B, P.F, P.D);
        const atC = angleAt(C, P.C, P.E, P.D);
        const angleSum = atA + atB + atC;
        const chords = [
          chordReading(C, r.pivot, P.A, P.E, P.F, "A"),
          chordReading(C, r.pivot, P.B, P.F, P.D, "B"),
          chordReading(C, r.pivot, P.C, P.E, P.D, "C"),
        ];
        return {
          pivot: pt(r.pivot),
          pivotError: sig(r.error),
          triangleAngles: {
            atA: r6(atA), atB: r6(atB), atC: r6(atC),
            sum: r6(angleSum),
            addsTo180: Math.abs(angleSum - 180) < 1e-4,
          },
          chords,
          converseHolds: chords.every((c) => c.holds) && Math.abs(angleSum - 180) < 1e-4,
          note: ANGLE_NOTE,
        };
      },
    },

    degenerate_endpoint: {
      describe:
        "Put a named side point D, E or F right onto the first or second corner of its side (D joins B-C, E joins A-C, F joins A-B) and read the picture with the real core. The parameter is 1 at the first corner and 0 at the second, exactly as in the applet's midpoint formula; the circle through that corner and its two side points then has only two distinct points, is marked not finite, and there is no extra meeting point.",
      args: '{"side":"D","endpoint":"first"}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const side = sideArg(C, args);
        const endpoint = args.endpoint === undefined || args.endpoint === null ? "first" : String(args.endpoint);
        if (endpoint !== "first" && endpoint !== "second") {
          throw new Error(`argument "endpoint" must be "first" or "second", got ${JSON.stringify(args.endpoint)}`);
        }
        const edge = C.SIDES.find((q) => q.name === side)!;
        const t = { ...s.t, [side]: endpoint === "first" ? 1 : 0 };
        const rebuilt = C.start({ A: s.A, B: s.B, C: s.C, t });
        rebuilt.moves = s.moves;
        rebuilt.explored = s.explored;
        rebuilt.marks = s.marks;
        const readingNow = reading(C, rebuilt);
        const vertex = endpoint === "first" ? edge.first : edge.second;
        return {
          side,
          endpoint,
          sideEnds: [edge.first, edge.second],
          parameter: endpoint === "first" ? 1 : 0,
          corner: vertex,
          sidePoint: pt(rebuilt[side]),
          distanceToCorner: sig(C.dist(rebuilt[side], rebuilt[vertex])),
          ...readingNow,
          missingCircles: readingNow.circles.filter((c) => !c.finite).map((c) => c.name),
          note: DEGENERATE_NOTE,
        };
      },
    },

    place_side_point: {
      describe:
        "Drag a side point D, E or F by giving a pointer { x, y } or [x, y] inside the page's 400 by 250 board, with the triangle's corners and other side parameters as above. The real core projects the pointer onto that point's own side and clamps the parameter to [0, 1], so the point can stop at a corner; the action reports the pointer, the parameter before and after, the point on the side, its distance from the pointer's line, and the rebuilt circles and pivot.",
      args: '{"side":"F","point":[260,70]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const side = sideArg(C, args);
        if (args.point === undefined || args.point === null) {
          throw new Error('missing required argument "point"');
        }
        const target = pointArg(args, "point", s[side]);
        if (!C.eligible(target)) {
          throw new Error(`argument "point" must be strictly inside the ${C.WIDTH} by ${C.HEIGHT} board, got ${JSON.stringify(args.point)}`);
        }
        const edge = C.SIDES.find((q) => q.name === side)!;
        const projected = C.projectParameter(target, s[edge.first], s[edge.second]);
        if (projected === null) {
          throw new Error("that side has zero length, so there is no point to project onto it");
        }
        const next = C.move(s, { type: "point", name: side, point: target });
        if (!next) throw new Error("the core rejected that drag; give a point inside the board");
        return {
          side,
          sideEnds: [edge.first, edge.second],
          pointer: pt(target),
          parameterBefore: r6(s.t[side]),
          projectedParameter: r6(projected),
          parameterAfter: r6(next.t[side]),
          pointOnSide: pt(next[side]),
          distanceFromPointerToSideLine: sig(C.distanceToLine(target, s[edge.first], s[edge.second])),
          clampedToVertex: next.t[side] === 0 || next.t[side] === 1,
          reading: reading(C, next),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pivot state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const savedSidePoints = {
    D: pointArg(state, "D", s.D),
    E: pointArg(state, "E", s.E),
    F: pointArg(state, "F", s.F),
  };
  const riders = C.riders(s);
  const same = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-4;
  return {
    stateVersion,
    // The fields the page saved (D, E and F ride on the sides at t.D, t.E, t.F).
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    t: { D: r6(s.t.D), E: r6(s.t.E), F: r6(s.t.F) },
    D: pt(savedSidePoints.D), E: pt(savedSidePoints.E), F: pt(savedSidePoints.F),
    moves: s.moves,
    explored: s.explored,
    marks: s.marks,
    savedSidePointsMatchCore:
      same(savedSidePoints.D, riders.D) && same(savedSidePoints.E, riders.E) && same(savedSidePoints.F, riders.F),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three corners, the three side parameters, the derived side points, the move count, the explored flag and the mark flag; the core rebuilds the six spokes, three circles and their extra crossing from those numbers. "
        + `${THEOREM_NOTE} ${DEGENERATE_NOTE}`,
    },
  };
}
