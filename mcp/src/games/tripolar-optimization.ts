/*
 * run_game_logic actions and saved-position reader for Tripolar Optimization.
 *
 * The real core is tripolar-optimization/tripolar-optimization-core.js
 * (global TripolarOptimizationCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of
 * the page's 400 x 300 board, y down.
 *
 * A, B and C are each a fixed distance from P. In "move" mode a dragged
 * vertex stays on its circle about P; in "adjust" mode its radius changes
 * instead. While one vertex's circle is tracked, the core compares the two
 * angles at that vertex made by the segment to P: when they agree within
 * half a degree AP bisects the angle, the circle is tangent to the ellipse
 * through the vertex with the other two vertices as foci, and the perimeter
 * is locally largest for that vertex. The page is a demo: a tangency is a
 * "done", never a win or a loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Vertex = "A" | "B" | "C";
type PointName = Vertex | "P";
type Radii = Record<Vertex, number>;
type Mode = "move" | "adjust";
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  radii: Radii;
  mode: Mode;
  showNames: boolean;
  showHint: boolean;
  active: PointName | null;
  circle: Vertex | null;
  pr1: number;
};
type Circum = { center: Pt; radius: number };
type EllipseMember = { k: number; center: Pt; rotation: number; a: number; b: number; through: boolean };
type Ellipse = {
  foci: [Pt, Pt]; center: Pt; rotation: number; focal: number; major: number; minor: number;
  distance: number; family: EllipseMember[];
};
type Compute = {
  perimeter: number;
  circum: Circum;
  angle1: number | null;
  angle2: number | null;
  finished: boolean;
  tangent: { p: Pt; q: Pt } | null;
  ellipse: Ellipse | null;
  vertex: Vertex | null;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  VERTICES: Vertex[];
  POINTS: PointName[];
  TOLERANCE: number;
  start(options?: { mode?: string; showNames?: boolean; showHint?: boolean }): State;
  option(s: State, name: string, value: unknown): State;
  press(s: State, name: string, p?: Pt): State;
  move(s: State, name: string, p: Pt): State;
  release(s: State): State;
  compute(s: State): Compute;
  result(s: State): string | null;
  describe(s: State): string;
  others(name: Vertex): [Vertex, Vertex];
  dist(p: Pt, q: Pt): number;
  angle(p: Pt, q: Pt, r: Pt): number;
};

const VERTICES: Vertex[] = ["A", "B", "C"];
const POINT_NAMES: PointName[] = ["A", "B", "C", "P"];
const STATE_FIELDS = ["A", "B", "C", "P", "radii", "mode", "showNames", "showHint", "active", "circle", "pr1"] as const;
const BASE_ARG_FIELDS = ["A", "B", "C", "P", "mode", "showNames", "showHint"] as const;
const DEMO_NOTE =
  "This is a demo with no win or loss; a tangency is recorded as \"done\". " +
  "The drawn tangent second point comes from the applet's Perp helper (ten times the perpendicular offset from the midpoint of the radius), about 2.9 degrees from the true perpendicular to the radius; the tangency decision uses the two angles, not that drawing.";

const core = (): Core =>
  (cores as unknown as Record<string, { TripolarOptimizationCore: Core }>)["tripolar-optimization"]
    .TripolarOptimizationCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const numOrNull = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : r6(v);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const degOrNull = (radians: number | null | undefined): number | null =>
  radians === null || radians === undefined || !Number.isFinite(radians) ? null : r6((radians * 180) / Math.PI);

function checkUnknown(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  }
}

function exactFields(o: Json, allowed: readonly string[], label: string): void {
  checkUnknown(o, allowed, label);
  for (const k of allowed) {
    if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
  }
}

function coord(raw: unknown, label: string, lo: number, hi: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < lo || raw > hi) {
    throw new Error(`${label} must be a finite number in ${lo}..${hi}, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** A point argument: { x, y } or [x, y] on the 400 x 300 board. */
function argPoint(C: Core, raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return {
      x: coord(raw[0], `${label}[0]`, 0, C.WIDTH),
      y: coord(raw[1], `${label}[1]`, 0, C.HEIGHT),
    };
  }
  if (!isPlain(raw)) throw new Error(`${label} must be [x, y] or { x, y }`);
  exactFields(raw, ["x", "y"], label);
  return {
    x: coord(raw.x, `${label}.x`, 0, C.WIDTH),
    y: coord(raw.y, `${label}.y`, 0, C.HEIGHT),
  };
}

/** A saved point: exactly the { x, y } the page's state holds. */
function savedPoint(C: Core, raw: unknown, label: string): Pt {
  if (!isPlain(raw)) throw new Error(`${label} must be a saved { x, y } point`);
  exactFields(raw, ["x", "y"], label);
  return {
    x: coord(raw.x, `${label}.x`, 0, C.WIDTH),
    y: coord(raw.y, `${label}.y`, 0, C.HEIGHT),
  };
}

function modeValue(raw: unknown, label: string): Mode {
  if (raw !== "move" && raw !== "adjust") {
    throw new Error(`${label} must be "move" or "adjust", got ${JSON.stringify(raw)}`);
  }
  return raw;
}

function vertexValue(raw: unknown, label: string): Vertex {
  if (raw !== "A" && raw !== "B" && raw !== "C") {
    throw new Error(`${label} must be "A", "B" or "C", got ${JSON.stringify(raw)}`);
  }
  return raw;
}

function pointNameValue(raw: unknown, label: string): PointName {
  if (!POINT_NAMES.includes(raw as PointName)) {
    throw new Error(`${label} must be "A", "B", "C" or "P", got ${JSON.stringify(raw)}`);
  }
  return raw as PointName;
}

function boolValue(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined) return fallback;
  if (typeof raw !== "boolean") throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  return raw;
}

type FigureConfig = {
  points: Partial<Record<PointName, Pt>>;
  mode: Mode;
  showNames: boolean;
  showHint: boolean;
};

function parseFigure(C: Core, args: Json, extraAllowed: readonly string[], label: string): FigureConfig {
  if (!isPlain(args)) throw new Error(`${label} arguments must be an object`);
  checkUnknown(args, [...BASE_ARG_FIELDS, ...extraAllowed], label);
  const points: Partial<Record<PointName, Pt>> = {};
  for (const name of POINT_NAMES) {
    if (name in args) points[name] = argPoint(C, args[name], `${label} "${name}"`);
  }
  return {
    points,
    mode: "mode" in args ? modeValue(args.mode, `${label} "mode"`) : "move",
    showNames: boolValue(args.showNames, `${label} "showNames"`, false),
    showHint: boolValue(args.showHint, `${label} "showHint"`, false),
  };
}

/**
 * Build a figure through the core's own moves: start in Adjust circles so
 * each given point can be placed freely (its radius follows), then switch to
 * the requested mode, exactly as the mode buttons do. Points not given stay
 * where the applet opens; their radii follow P if P moves.
 */
function buildFigure(C: Core, cfg: FigureConfig): State {
  let s = C.start({ mode: "adjust", showNames: cfg.showNames, showHint: cfg.showHint });
  if (cfg.points.P) s = C.move(s, "P", cfg.points.P);
  for (const name of VERTICES) {
    if (cfg.points[name]) s = C.move(s, name, cfg.points[name]!);
  }
  if (cfg.mode === "move") s = C.option(s, "mode", "move");
  return s;
}

function assertDistinct(C: Core, s: State, label: string): void {
  for (let i = 0; i < POINT_NAMES.length; i++) {
    for (let j = i + 1; j < POINT_NAMES.length; j++) {
      const a = POINT_NAMES[i], b = POINT_NAMES[j];
      if (C.dist(s[a], s[b]) === 0) {
        throw new Error(`${label}: points ${a} and ${b} coincide, so an angle at ${a} or ${b} is undefined. Move one of them apart.`);
      }
    }
  }
}

function isDegenerate(C: Core, s: State): boolean {
  if (POINT_NAMES.some((a, i) => POINT_NAMES.some((b, j) => j > i && C.dist(s[a], s[b]) === 0))) return true;
  const cross = (s.B.x - s.A.x) * (s.C.y - s.A.y) - (s.B.y - s.A.y) * (s.C.x - s.A.x);
  return Math.abs(cross) < 1e-9;
}

/** The two angles the core compares at one vertex, in degrees. */
function vertexReading(C: Core, s: State, name: Vertex) {
  const [u, v] = C.others(name);
  const a1 = C.angle(s[name], s[u], s.P);
  const a2 = C.angle(s[name], s.P, s[v]);
  const both = Number.isFinite(a1) && Number.isFinite(a2);
  const diff = both ? Math.abs(a1 - a2) : NaN;
  return {
    vertex: name,
    others: [u, v],
    angle1Degrees: degOrNull(a1),
    angle1Between: `${name}${u} and ${name}P`,
    angle2Degrees: degOrNull(a2),
    angle2Between: `${name}P and ${name}${v}`,
    differenceDegrees: degOrNull(diff),
    toleranceDegrees: r6((C.TOLERANCE * 180) / Math.PI),
    withinTolerance: both && diff < C.TOLERANCE,
  };
}

function ellipseSummary(e: Ellipse | null) {
  if (!e) return null;
  return {
    foci: e.foci.map((p) => pt(p)),
    center: pt(e.center),
    rotationDegrees: degOrNull(e.rotation),
    focalHalfDistance: numOrNull(e.focal),
    majorSemiAxis: numOrNull(e.major),
    minorSemiAxis: numOrNull(e.minor),
    distanceFromVertexToFocalLine: numOrNull(e.distance),
    family: e.family.map((m) => ({
      k: numOrNull(m.k),
      majorSemiAxis: numOrNull(m.a),
      minorSemiAxis: numOrNull(m.b),
      throughDraggedVertex: m.through,
    })),
  };
}

function tangencyReading(C: Core, s: State, f: Compute) {
  if (!f.vertex) return null;
  const v = vertexReading(C, s, f.vertex);
  return {
    vertex: f.vertex,
    others: v.others,
    angle1Degrees: degOrNull(f.angle1),
    angle1Between: v.angle1Between,
    angle2Degrees: degOrNull(f.angle2),
    angle2Between: v.angle2Between,
    differenceDegrees: degOrNull(
      f.angle1 !== null && f.angle2 !== null && Number.isFinite(f.angle1) && Number.isFinite(f.angle2)
        ? Math.abs(f.angle1 - f.angle2)
        : NaN,
    ),
    toleranceDegrees: v.toleranceDegrees,
    finished: f.finished,
    tangent: f.tangent ? { from: pt(f.tangent.p), to: pt(f.tangent.q) } : null,
    ellipse: ellipseSummary(f.ellipse),
  };
}

/** Perimeter, sides and circumcircle of a figure, measured by the core. */
function figureSummary(C: Core, s: State) {
  const f = C.compute(s);
  return {
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P) },
    radii: { A: r6(s.radii.A), B: r6(s.radii.B), C: r6(s.radii.C) },
    sides: {
      AB: numOrNull(C.dist(s.A, s.B)),
      BC: numOrNull(C.dist(s.B, s.C)),
      CA: numOrNull(C.dist(s.C, s.A)),
    },
    perimeter: numOrNull(f.perimeter),
    circumcenter: pt(f.circum.center),
    circumradius: numOrNull(f.circum.radius),
    degenerate: isDegenerate(C, s),
  };
}

function allVertices(C: Core, s: State) {
  const vertices = VERTICES.map((name) => vertexReading(C, s, name));
  return { vertices, allThreeWithinTolerance: vertices.every((v) => v.withinTolerance) };
}

/** A state with one vertex's circle tracked, as a press in Move points mode leaves it. */
function trackedState(C: Core, s: State, name: Vertex): State {
  return C.press(C.option(s, "mode", "move"), name);
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Measure a Tripolar Optimization figure on the 400 x 300 board (y down) with the real core: points A, B, C and P (each [x, y] or { x, y }; anything omitted is the opening picture), mode \"move\" (default) or \"adjust\", and optional showNames/showHint flags. Reports the radii from P, the sides, perimeter and circumcircle, and — if track is \"A\", \"B\" or \"C\" — the two angles at that vertex made by its segment to P, their difference against the core's half-degree tolerance, whether it has finished, the drawn tangent, and the confocal ellipse through the vertex with the other two vertices as foci. Coincident points are refused.",
      args: '{"track":"A","P":[200,180],"A":[200,80],"B":[300,230],"C":[100,230]}',
      run: (args) => {
        const C = core();
        const cfg = parseFigure(C, args, ["track"], "measure");
        const track = "track" in args ? vertexValue(args.track, 'argument "track"') : null;
        let s = buildFigure(C, cfg);
        assertDistinct(C, s, "measure figure");
        if (track) s = trackedState(C, s, track);
        const f = C.compute(s);
        const tangency = tangencyReading(C, s, f);
        const note = tangency
          ? tangency.finished
            ? `At ${tangency.vertex} the segment to P bisects the angle to within ${tangency.differenceDegrees} degrees (tolerance ${tangency.toleranceDegrees}), so ${tangency.vertex}P is the common perpendicular: its circle about P is tangent to the ellipse through ${tangency.vertex} with ${tangency.others.join(" and ")} as foci, and the perimeter ${f.perimeter.toFixed(6)} is the largest reachable by moving ${tangency.vertex} alone with P and the other radii fixed. ${DEMO_NOTE}`
            : `At ${tangency.vertex} the two angles are ${tangency.angle1Degrees} and ${tangency.angle2Degrees} degrees, ${tangency.differenceDegrees} apart against a ${tangency.toleranceDegrees} degree tolerance, so the circle about P still crosses its ellipse: keep dragging ${tangency.vertex} round its circle. ${DEMO_NOTE}`
          : `No vertex is tracked, so there are no angles to compare yet; the perimeter is ${f.perimeter.toFixed(6)}. Pass track "A", "B" or "C" to test that vertex. ${DEMO_NOTE}`;
        return {
          ...figureSummary(C, s),
          mode: cfg.mode,
          trackedVertex: track,
          tangency,
          status: C.describe(s),
          result: C.result(s),
          note,
        };
      },
    },

    bisector_check: {
      describe:
        "Test all three vertices of a figure (same point, mode and flag arguments as measure; anything omitted is the opening picture) against the core's bisector test: for A, B and C in turn, the two angles made by the segment to P and whether they agree within half a degree. Reports the perimeter and circumcircle, and whether all three pass at once — the position the page names, where P is the incenter and the perimeter is the largest possible for these radii. Coincident points are refused.",
      args: '{"P":[200,170],"A":[200,70],"B":[286.60254,220],"C":[113.39746,220]}',
      run: (args) => {
        const C = core();
        const cfg = parseFigure(C, args, [], "bisector_check");
        const s = buildFigure(C, cfg);
        assertDistinct(C, s, "bisector_check figure");
        const { vertices, allThreeWithinTolerance } = allVertices(C, s);
        const away = vertices.filter((v) => !v.withinTolerance).map((v) => v.vertex);
        return {
          ...figureSummary(C, s),
          mode: cfg.mode,
          vertices,
          allThreeWithinTolerance,
          note: allThreeWithinTolerance
            ? `Every segment from P bisects its vertex angle to within half a degree, so P sits where the incenter sits and the perimeter ${C.compute(s).perimeter.toFixed(6)} is the largest these three radii allow. ${DEMO_NOTE}`
            : `Still apart by more than half a degree at ${away.join(", ")}: those vertices can still gain perimeter by sliding round their circles about P. Only when all three pass at once is P the incenter position. ${DEMO_NOTE}`,
        };
      },
    },

    drag: {
      describe:
        "Simulate one drag with the core's own press and move, as the page handles a pointer: required point (\"A\", \"B\", \"C\" or \"P\") and to ([x, y] or { x, y } on the 400 x 300 board), plus the figure arguments of measure (points, mode, flags; anything omitted is the opening picture). Reports where the point ends, its radius from P before and after, the perimeter before and after, and — for a vertex in Move points mode — the tracked angles and tangency verdict after the drag. In Adjust circles mode a vertex's radius changes instead; dragging P recomputes all three radii and untracks every circle.",
      args: '{"point":"A","to":[380,275]}',
      run: (args) => {
        const C = core();
        const cfg = parseFigure(C, args, ["point", "to"], "drag");
        if (!("point" in args)) throw new Error('argument "point" is required: "A", "B", "C" or "P"');
        if (!("to" in args)) throw new Error('argument "to" is required: [x, y] or { x, y }');
        const point = pointNameValue(args.point, 'argument "point"');
        const to = argPoint(C, args.to, 'argument "to"');
        const before = buildFigure(C, cfg);
        assertDistinct(C, before, "drag figure");
        const beforeCompute = C.compute(before);
        const dragged = C.release(C.move(C.press(before, point), point, to));
        assertDistinct(C, dragged, "drag result");
        const f = C.compute(dragged);
        const radiusBefore = point === "P" ? null : r6(before.radii[point]);
        const radiusAfter = point === "P" ? null : r6(dragged.radii[point]);
        const note =
          point === "P"
            ? `Dragging P moves the centre, so all three radii are recomputed (now A ${r6(dragged.radii.A)}, B ${r6(dragged.radii.B)}, C ${r6(dragged.radii.C)}) and no circle stays tracked. ${DEMO_NOTE}`
            : cfg.mode === "move"
              ? `In Move points mode ${point} is projected onto its circle about P, so its radius stays ${radiusAfter} while it slides round; the perimeter moves from ${beforeCompute.perimeter.toFixed(6)} to ${f.perimeter.toFixed(6)}. ${DEMO_NOTE}`
              : `In Adjust circles mode ${point} goes where the drag puts it, so its radius changes from ${radiusBefore} to ${radiusAfter}; no circle is tracked in this mode. ${DEMO_NOTE}`;
        return {
          point,
          requestedTo: pt(to),
          mode: cfg.mode,
          before: {
            point: pt(before[point]),
            radii: { A: r6(before.radii.A), B: r6(before.radii.B), C: r6(before.radii.C) },
            perimeter: numOrNull(beforeCompute.perimeter),
          },
          after: {
            point: pt(dragged[point]),
            radii: { A: r6(dragged.radii.A), B: r6(dragged.radii.B), C: r6(dragged.radii.C) },
            perimeter: numOrNull(f.perimeter),
            sides: {
              AB: numOrNull(C.dist(dragged.A, dragged.B)),
              BC: numOrNull(C.dist(dragged.B, dragged.C)),
              CA: numOrNull(C.dist(dragged.C, dragged.A)),
            },
            circumcenter: pt(f.circum.center),
            circumradius: numOrNull(f.circum.radius),
          },
          radiusOfDraggedPointBefore: radiusBefore,
          radiusOfDraggedPointAfter: radiusAfter,
          perimeterBefore: numOrNull(beforeCompute.perimeter),
          perimeterAfter: numOrNull(f.perimeter),
          perimeterChange: numOrNull(f.perimeter - beforeCompute.perimeter),
          trackedVertex: f.vertex,
          tangency: tangencyReading(C, dragged, f),
          finished: f.finished,
          status: C.describe(dragged),
          result: C.result(dragged),
          note,
        };
      },
    },
  };
}

/** Validate the page's saved position field by field, as Track.state saved it. */
function readState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved Tripolar Optimization position must be an object");
  exactFields(state, STATE_FIELDS, "saved Tripolar Optimization position");
  const s: State = {
    A: savedPoint(C, state.A, "saved A"),
    B: savedPoint(C, state.B, "saved B"),
    C: savedPoint(C, state.C, "saved C"),
    P: savedPoint(C, state.P, "saved P"),
    radii: { A: 0, B: 0, C: 0 },
    mode: modeValue(state.mode, "saved mode"),
    showNames: boolValue(state.showNames, "saved showNames", false),
    showHint: boolValue(state.showHint, "saved showHint", false),
    active: null,
    circle: null,
    pr1: 0,
  };
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be true or false");
  if (typeof state.showHint !== "boolean") throw new Error("saved showHint must be true or false");
  if (!isPlain(state.radii)) throw new Error("saved radii must be an object { A, B, C }");
  exactFields(state.radii, VERTICES, "saved radii");
  for (const name of VERTICES) {
    const v = state.radii[name];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      throw new Error(`saved radii.${name} must be a finite number >= 0, got ${JSON.stringify(v)}`);
    }
    s.radii[name] = v;
  }
  if (state.active !== null) s.active = pointNameValue(state.active, "saved active");
  if (state.circle !== null) s.circle = vertexValue(state.circle, "saved circle");
  if (typeof state.pr1 !== "number" || !Number.isFinite(state.pr1) || state.pr1 < 0) {
    throw new Error(`saved pr1 must be a finite number >= 0, got ${JSON.stringify(state.pr1)}`);
  }
  s.pr1 = state.pr1;
  // Invariants the page's own press/move/option calls maintain.
  for (const name of VERTICES) {
    const actual = C.dist(s.P, s[name]);
    if (Math.abs(actual - s.radii[name]) > 1e-4) {
      throw new Error(
        `saved radii.${name} is ${s.radii[name]} but ${name} is ${actual.toFixed(6)} from P; the page keeps each radius equal to its distance from P`,
      );
    }
  }
  if (s.mode === "adjust" && s.circle !== null) {
    throw new Error("saved circle is tracked but mode is \"adjust\"; the page tracks a circle only in Move points mode");
  }
  if (s.active === "P" && s.circle !== null) {
    throw new Error("saved active is \"P\" but a circle is tracked; pressing or dragging P untracks every circle");
  }
  if (s.active !== null && s.active !== "P" && s.mode === "move" && s.circle !== s.active) {
    throw new Error(`saved active is "${s.active}" in Move points mode but circle is ${JSON.stringify(s.circle)}; a press tracks the pressed vertex`);
  }
  return s;
}

/** Echo the saved fields, then re-measure the figure with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Tripolar Optimization state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state);
  const f = C.compute(s);
  const { vertices, allThreeWithinTolerance } = allVertices(C, s);
  const away = vertices.filter((v) => !v.withinTolerance).map((v) => v.vertex);
  const tangency = tangencyReading(C, s, f);
  const noteParts = [
    `Track.state saved the whole core state: points A, B, C and P on the 400 x 300 board, their radii from P, mode "${s.mode}", active ${JSON.stringify(s.active)} and tracked circle ${JSON.stringify(s.circle)}.`,
  ];
  if (isDegenerate(C, s)) {
    noteParts.push("The points are coincident or A, B and C are collinear, so some angles or the circumcircle are undefined; the readings below show nulls there.");
  }
  if (tangency) {
    noteParts.push(
      tangency.finished
        ? `At the tracked vertex ${tangency.vertex} the two angles agree to within half a degree (${tangency.differenceDegrees} degrees apart), so its circle about P is tangent to its confocal ellipse: a tangency, recorded as "done".`
        : `At the tracked vertex ${tangency.vertex} the two angles are ${tangency.angle1Degrees} and ${tangency.angle2Degrees} degrees, ${tangency.differenceDegrees} apart against the ${tangency.toleranceDegrees} degree tolerance, so the circle still crosses its ellipse.`,
    );
  } else {
    noteParts.push("No vertex's circle is tracked in this saved position, so the core is not comparing angles at a vertex.");
  }
  noteParts.push(
    allThreeWithinTolerance
      ? "All three vertices pass the bisector test, so P is in the incenter position and this perimeter is the largest for these radii."
      : `The vertices still more than half a degree apart are ${away.join(", ") || "none"}; all three passing at once is the incenter position the page aims at.`,
  );
  noteParts.push(`pr1 (${s.pr1.toFixed(6)}) is the perimeter recorded when the current point was pressed, before it was dragged to where it now is (${f.perimeter.toFixed(6)}). ${DEMO_NOTE}`);
  return {
    stateVersion,
    kind: "demo",
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P) },
    radii: { A: r6(s.radii.A), B: r6(s.radii.B), C: r6(s.radii.C) },
    distancesFromP: {
      A: numOrNull(C.dist(s.P, s.A)),
      B: numOrNull(C.dist(s.P, s.B)),
      C: numOrNull(C.dist(s.P, s.C)),
    },
    mode: s.mode,
    showNames: s.showNames,
    showHint: s.showHint,
    active: s.active,
    circle: s.circle,
    perimeterWhenPointPressed: numOrNull(s.pr1),
    sides: {
      AB: numOrNull(C.dist(s.A, s.B)),
      BC: numOrNull(C.dist(s.B, s.C)),
      CA: numOrNull(C.dist(s.C, s.A)),
    },
    perimeter: numOrNull(f.perimeter),
    circumcenter: pt(f.circum.center),
    circumradius: numOrNull(f.circum.radius),
    degenerate: isDegenerate(C, s),
    trackedVertex: f.vertex,
    tangency,
    vertices,
    allThreeWithinTolerance,
    finished: f.finished,
    result: C.result(s),
    status: C.describe(s),
    note: noteParts.join(" "),
  };
}
