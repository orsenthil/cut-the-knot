/*
 * run_game_logic actions and saved-position reader for Parallel Chords in Ellipse.
 *
 * The real core is parallel-chords-in-ellipse/parallel-chords-in-ellipse-core.js,
 * copied into src/generated/cores/ at build time. It draws an ellipse in a
 * draggable rectangle on a 560 x 500 board and cuts two parallel blue lines
 * into chords AB and CD with its own circle transform; M and N are the chord
 * midpoints and the red line MN passes through the centre O. The affine map
 * (u,v) -> (a·u, b·v) from the unit circle explains the claim: it keeps
 * straight lines, midpoints and the ratios in which a point divides a chord.
 * Every number below is measured by that core. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { a: Pt; b: Pt };
type Segment = { p1: Pt; p2: Pt };
type Ellipse = { center: Pt; a: number; b: number };
type Geometry = {
  ellipse: Ellipse;
  A: Pt[] | null;
  B: Pt[] | null;
  M: (Pt | null)[];
  midline: Line | null;
  freshMidline: Line | null;
  L1: Segment;
  L2: Segment;
  V: Pt[];
};
type State = {
  center: Pt; a: number; b: number; V: Pt[];
  L1: Segment; L2: Segment; showNames: boolean;
  moves: number; lastMidline: Line | null;
};
type Move = { type: string; name?: string; point?: Pt; value?: boolean };
type Core = {
  WIDTH: number; HEIGHT: number; SQUEEZE_PAD: number; PARALLEL_EPS: number;
  MIDLINE_MIN: number; CENTRE_GUARD: number; CIRCLE_R: number;
  CORNERS: string[]; LINE_HANDLES: string[]; HANDLES: string[];
  start(options?: Json): State;
  move(s: State, m: Move): State | null;
  legalMoves(s: State): Move[];
  result(s: State): string | null;
  geometry(s: State, previous?: Line | null): Geometry;
  handlePoint(s: State, name: string): Pt | null;
  lineCoefs(p1: Pt, p2: Pt): [number, number, number];
  ellipseIntersect(line: [number, number, number], ellipse: Ellipse): Pt[] | null;
  squeezeLine(p: Pt, q: Pt, width: number, height: number): Pt[];
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  lineCircle(p: Pt, q: Pt, radius: number): Pt[] | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  clampPoint(p: Pt): Pt | null;
  copy(p: Pt): Pt;
};

const core = (): Core => cores["parallel-chords-in-ellipse"].ParallelChordsInEllipseCore as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const TOLERANCE = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const seg = (s: Segment) => ({ p1: pt(s.p1), p2: pt(s.p2) });
const lineOut = (l: Line | null | undefined) => (l ? { a: pt(l.a), b: pt(l.b) } : null);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const MIDLINE_NOTE =
  "The core cuts each blue line against the ellipse using CTKEllipse.Intersect (a radius-1000 circle scaled by the half-axes), averages the two ends of each chord to get M and N, and measures the perpendicular distance from the centre O to the line MN. A distance below 1e-8 board units confirms the midline passes through O. The two blue lines are parallel because KeepLinesParallel copies the dragged line's direction into its partner; the |sin| of the angle between their line coefficients is reported as a separate residual.";
const AFFINE_NOTE =
  "Stretching the unit circle by (u,v) -> (a·u, b·v) sends a circle chord to an ellipse chord. The core's chord ends, mapped back by dividing by the half-axes, should sit on the unit circle; the mapped circle midpoint, stretched back, should be the ellipse midpoint; and a point at a fixed fraction t along the circle chord should divide the ellipse chord in the same ratio. Those three residuals are measured here. A centred hyperbola has the same midline-through-centre claim; a parabola's centre is at infinity and its midlines come out parallel to the axis. The core only cuts the ellipse the page draws, so it supplies no numbers for those extensions.";
const TWO_DIRECTIONS_NOTE =
  "One family of parallel chords gives one midline, and two families give two midlines meeting at the centre. For each slope the core cuts two equal-slope lines with its own lineCoefs and ellipseIntersect, averages each pair of ends with midpoint, and measures the centre's distance to that midline. It then crosses the two midlines with its own intersect routine. A horizontal line, or a line through the centre, makes ellipseIntersect return null, so the chord is hidden; choose a non-zero slope and a small offset to see both families.";
const DEGENERATE_NOTE =
  "These are the applet's own edge cases, exercised through the core's move and geometry. PointIsGood refuses a corner dragged within 10 px of O, and MaintainRect mirrors the other three corners about a centre that never moves. A horizontal blue line (or one through O) makes the 0/0 circle transform return null, so the chord is hidden. When M and N come within MIDLINE_MIN = 2 px, Compute leaves the previous red line on screen instead of drawing a new one.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

function numberArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a number, got ${JSON.stringify(v)}`);
  return n;
}

function segmentArg(args: Json, key: string, fallback: Segment): Segment {
  const v = args[key];
  if (v === undefined || v === null) return { p1: { ...fallback.p1 }, p2: { ...fallback.p2 } };
  if (!isPlain(v)) throw new Error(`argument "${key}" must be { p1, p2 }, got ${JSON.stringify(v)}`);
  return { p1: pointArg(v, "p1", fallback.p1), p2: pointArg(v, "p2", fallback.p2) };
}

function cornersArg(args: Json, key: string, fallback: Pt[]): Pt[] {
  const v = args[key];
  if (v === undefined || v === null) return fallback.map((p) => ({ ...p }));
  if (!Array.isArray(v) || v.length !== 4) throw new Error(`argument "${key}" must be four points`);
  return v.map((item, i) => {
    if (!isPlain(item)) throw new Error(`${key}[${i}] must be [x, y] or { x, y }`);
    return pointArg({ p: item }, "p", fallback[i]);
  });
}

/** The saved red line, or null. */
function midlineArg(args: Json, key: string): Line | null {
  const v = args[key];
  if (v === undefined || v === null) return null;
  if (!isPlain(v) || v.a === undefined || v.b === undefined) {
    throw new Error(`argument "${key}" must be { a, b } or null, got ${JSON.stringify(v)}`);
  }
  return { a: pointArg(v, "a", { x: 0, y: 0 }), b: pointArg(v, "b", { x: 0, y: 0 }) };
}

/** A real core state; omitted page fields keep the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of ellipse and line fields");
  const opening = C.start({});
  const options: Json = {
    center: pointArg(args, "center", opening.center),
    a: numberArg(args, "a", opening.a),
    b: numberArg(args, "b", opening.b),
    L1: segmentArg(args, "L1", opening.L1),
    L2: segmentArg(args, "L2", opening.L2),
  };
  if (args.showNames !== undefined && args.showNames !== null && typeof args.showNames !== "boolean") {
    throw new Error(`argument "showNames" must be a boolean, got ${JSON.stringify(args.showNames)}`);
  }
  options.showNames = args.showNames === undefined || args.showNames === null
    ? opening.showNames : args.showNames;
  if (args.V !== undefined && args.V !== null) cornersArg(args, "V", opening.V);
  const moves = args.moves === undefined || args.moves === null ? 0 : Number(args.moves);
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(args.moves)}`);
  }
  const s = C.start(options);
  s.moves = moves;
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State, g: Geometry) {
  const e = g.ellipse;
  const M = g.M[0], N = g.M[1];
  const offset = M && N ? C.distanceToLine(e.center, M, N) : null;
  const l1 = C.lineCoefs(s.L1.p1, s.L1.p2);
  const l2 = C.lineCoefs(s.L2.p1, s.L2.p2);
  const den = Math.hypot(l1[0], l1[1]) * Math.hypot(l2[0], l2[1]);
  const parallelError = den > 0 ? sig(Math.abs(l1[0] * l2[1] - l1[1] * l2[0]) / den) : null;
  return {
    ellipse: { center: pt(e.center), a: r6(e.a), b: r6(e.b) },
    chords: {
      AB: g.A ? g.A.map(pt) : null,
      CD: g.B ? g.B.map(pt) : null,
      lengthAB: g.A && C.finite(g.A[0]) && C.finite(g.A[1]) ? r6(C.dist(g.A[0], g.A[1])) : null,
      lengthCD: g.B && C.finite(g.B[0]) && C.finite(g.B[1]) ? r6(C.dist(g.B[0], g.B[1])) : null,
    },
    midpoints: {
      M: pt(M), N: pt(N),
      separation: M && N ? r6(C.dist(M, N)) : null,
    },
    midline: lineOut(g.midline),
    freshMidline: g.freshMidline !== null,
    midlineOffsetFromCentre: sig(offset),
    passesThroughCentre: offset !== null && offset < TOLERANCE,
    parallelError,
    parallel: parallelError !== null && parallelError < TOLERANCE,
    moves: s.moves,
    result: C.result(s),
    tolerance: TOLERANCE,
  };
}

type AffineChord = {
  name: string;
  hidden: boolean;
  unitEnds: (Pt | null)[] | null;
  unitRadiusError: number | null;
  midpointError: number | null;
  divider: Pt | null;
  distanceRatio: number | null;
  expectedRatio: number;
  ratioError: number | null;
};

/** Map the drawn chords back to the circle and check the affine claims. */
function affineReading(C: Core, g: Geometry, t: number) {
  const e = g.ellipse;
  const toUnit = (p: Pt): Pt => ({ x: (p.x - e.center.x) / e.a, y: (p.y - e.center.y) / e.b });
  const toBoard = (p: Pt): Pt => ({ x: e.center.x + e.a * p.x, y: e.center.y + e.b * p.y });
  const chords: AffineChord[] = [g.A, g.B].map((chord, i) => {
    const name = i === 0 ? "AB" : "CD";
    if (!chord || !C.finite(chord[0]) || !C.finite(chord[1])) {
      return { name, hidden: true, unitEnds: null, unitRadiusError: null, midpointError: null,
        divider: null, distanceRatio: null, expectedRatio: t, ratioError: null };
    }
    const u = chord.map(toUnit);
    const radiusError = Math.max(
      Math.abs(Math.hypot(u[0].x, u[0].y) - 1),
      Math.abs(Math.hypot(u[1].x, u[1].y) - 1),
    );
    const mappedMidpoint = toBoard(C.midpoint(u[0], u[1]));
    const midpointError = C.dist(C.midpoint(chord[0], chord[1]), mappedMidpoint);
    const divider = toBoard({
      x: u[0].x + t * (u[1].x - u[0].x),
      y: u[0].y + t * (u[1].y - u[0].y),
    });
    const ratio = C.dist(chord[0], divider) / C.dist(chord[0], chord[1]);
    return {
      name, hidden: false, unitEnds: u.map(pt),
      unitRadiusError: sig(radiusError),
      midpointError: sig(midpointError),
      divider: pt(divider), distanceRatio: r6(ratio), expectedRatio: t,
      ratioError: sig(ratio - t),
    };
  });
  return {
    halfAxes: { a: r6(e.a), b: r6(e.b) },
    circleRadius: C.CIRCLE_R,
    parameter: t,
    chords,
    preserved: chords.every((c) => !c.hidden &&
      c.unitRadiusError !== null && c.unitRadiusError < TOLERANCE &&
      c.midpointError !== null && c.midpointError < TOLERANCE &&
      c.ratioError !== null && c.ratioError < TOLERANCE),
    tolerance: TOLERANCE,
  };
}

type Family = {
  m: Pt;
  n: Pt;
  slope: number;
  cut1: Pt[];
  cut2: Pt[];
  offset: number;
};

/** Cut two equal-slope chords with the core and keep their midpoints exact. */
function family(C: Core, e: Ellipse, slope: number, gap: number): Family {
  const base = e.center.y - slope * e.center.x;
  const cut1 = C.ellipseIntersect(
    C.lineCoefs({ x: 0, y: base - gap }, { x: 100, y: base - gap + 100 * slope }), e,
  );
  const cut2 = C.ellipseIntersect(
    C.lineCoefs({ x: 0, y: base + gap }, { x: 100, y: base + gap + 100 * slope }), e,
  );
  if (!cut1 || !cut2) {
    throw new Error(`a line of slope ${slope} at offset ${gap} misses the ellipse; try a smaller offset`);
  }
  const m = C.midpoint(cut1[0], cut1[1]);
  const n = C.midpoint(cut2[0], cut2[1]);
  return { m, n, slope, cut1, cut2, offset: C.distanceToLine(e.center, m, n) };
}

export function actions(): GameActions {
  return {
    midline_through_centre: {
      describe:
        "Measure the red midline MN of the ellipse picture: give the centre, half-axes a and b and the two blue lines (each {p1, p2}, as [x, y] or {x, y}); omit any field to keep the page's opening picture. The real core cuts both lines into chords AB and CD, averages their ends to get M and N, and reports the perpendicular distance from O to MN in board units, below 1e-8 here; it also checks the angle between the two blue lines, kept parallel by the applet. The chord ends and midpoints are reported rounded, and a hidden chord (a line through O or a horizontal one) is shown as null.",
      args: '{"center":[280,250],"a":182,"b":166,"L1":{"p1":[0,15.789474],"p2":[560,251.578947]},"L2":{"p1":[0,65.789474],"p2":[560,301.578947]}}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s, s.lastMidline);
        return { ...reading(C, s, g), note: MIDLINE_NOTE };
      },
    },

    affine_circle_proof: {
      describe:
        "Check why chord midpoints line up: stretch of the unit circle by (u,v) -> (a·u, b·v) turns circle chords into the drawn ellipse chords while keeping straight lines and midpoints. With the optional parameter t (default 0.25), the core maps the drawn chord ends back to the unit circle and measures the radius error, the midpoint error after stretching back, and how far t along a circle chord is from t along the ellipse chord; all three should be under 1e-8. The page's ellipse and blue lines can be overridden with the same fields as midline_through_centre; a centred hyperbola has the same midline claim and a parabola's midlines run parallel to its axis, but the core only cuts the ellipse on this page.",
      args: '{"a":182,"b":166,"t":0.25}',
      run: (args) => {
        const t = numberArg(args, "t", 0.25);
        if (!(t > 0 && t < 1)) throw new Error(`argument "t" must lie strictly between 0 and 1, got ${t}`);
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s, s.lastMidline);
        return { ...affineReading(C, g, t), note: AFFINE_NOTE };
      },
    },

    two_midlines_meet_at_centre: {
      describe:
        "Find the centre by crossing two midline families: give two distinct non-zero slopes (default [0.4, -0.9]) and an offset from the centre (default 60 board units), with optional centre and half-axes a, b. For each slope the core cuts two equal-slope chords with ellipseIntersect, averages each pair of ends into a midline, measures that midline's distance from the centre, and intersects the two midlines with its own intersect routine; the crossing should land on the centre to within 1e-8. A zero slope, a line through the centre, or a large offset makes the core hide a chord, so the action then asks for a smaller offset or another slope.",
      args: '{"center":[280,250],"a":182,"b":166,"slopes":[0.4,-0.9],"offset":60}',
      run: (args) => {
        const raw = args.slopes;
        if (!Array.isArray(raw) || raw.length !== 2) {
          throw new Error('argument "slopes" must be two numbers');
        }
        const slopes = [Number(raw[0]), Number(raw[1])];
        if (slopes.some((m) => !Number.isFinite(m) || m === 0)) {
          throw new Error('argument "slopes" must be finite and non-zero (a horizontal chord is hidden)');
        }
        if (Math.abs(slopes[0] - slopes[1]) < 1e-6) {
          throw new Error('argument "slopes" must be distinct, or the two midlines may coincide');
        }
        const C = core();
        const s = readState(C, args);
        const e = C.geometry(s, s.lastMidline).ellipse;
        const gap = numberArg(args, "offset", 60);
        if (!(gap > 0 && gap < Math.min(Math.abs(e.a), Math.abs(e.b)))) {
          throw new Error(`argument "offset" must lie between 0 and ${r6(Math.min(Math.abs(e.a), Math.abs(e.b)))}, got ${gap}`);
        }
        const families = slopes.map((m) => family(C, e, m, gap));
        const crossing = C.intersect(families[0].m, families[0].n, families[1].m, families[1].n);
        const distance = C.dist(crossing, e.center);
        return {
          ellipse: { center: pt(e.center), a: r6(e.a), b: r6(e.b) },
          offset: r6(gap),
          families: families.map((f) => ({
            slope: r6(f.slope),
            chords: { AB: f.cut1.map(pt), CD: f.cut2.map(pt) },
            midpoints: { M: pt(f.m), N: pt(f.n) },
            midline: { a: pt(f.m), b: pt(f.n) },
            offsetFromCentre: sig(f.offset),
            passesThroughCentre: f.offset < TOLERANCE,
          })),
          crossing: pt(crossing),
          crossingDistanceFromCentre: sig(distance),
          meetsAtCentre: distance < TOLERANCE,
          tolerance: TOLERANCE,
          note: TWO_DIRECTIONS_NOTE,
        };
      },
    },

    degenerate_cases: {
      describe:
        "Exercise the applet's edge cases on the real core: a corner drag within 10 px of O is refused, a drag further out keeps O fixed and only changes the half-axes, a horizontal line or one through O hides that chord, and two blue lines whose midpoints come within 2 px leave the previous red line on screen. Arguments are optional: corner (V0 to V3), cornerPoint (the accepted drag target) and gap (the small separation of the two lines, default 1). Each case reports the core's own residual or decision, with its constants, so the quirks are visible rather than assumed.",
      args: '{"corner":"V0","cornerPoint":[80,430],"gap":1}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const name = args.corner === undefined || args.corner === null ? "V0" : args.corner;
        if (typeof name !== "string" || !C.CORNERS.includes(name)) {
          throw new Error(`argument "corner" must be one of ${C.CORNERS.join(", ")}, got ${JSON.stringify(name)}`);
        }
        const index = C.CORNERS.indexOf(name);
        const corner = s.V[index];
        const outward = {
          x: corner.x + Math.sign(corner.x - s.center.x) * 14,
          y: corner.y + Math.sign(corner.y - s.center.y) * 14,
        };
        const target = pointArg(args, "cornerPoint", outward);
        const refused = C.move(s, { type: "corner", name, point: { x: s.center.x + 1, y: s.center.y + 1 } });
        const moved = C.move(s, { type: "corner", name, point: target });

        const left = { x: s.center.x - C.WIDTH / 2 + 30, y: s.center.y };
        const right = { x: s.center.x + C.WIDTH / 2 - 30, y: s.center.y };
        const horizontalState = C.start({
          center: s.center, a: s.a, b: s.b,
          L1: { p1: left, p2: right }, L2: s.L2,
        });
        const horizontalGeometry = C.geometry(horizontalState, horizontalState.lastMidline);
        const throughCentre = C.start({
          center: s.center, a: s.a, b: s.b,
          L1: { p1: { x: left.x, y: s.center.y - 100 }, p2: { x: right.x, y: s.center.y + 100 } },
          L2: s.L2,
        });
        const centreGeometry = C.geometry(throughCentre, throughCentre.lastMidline);

        const gap = numberArg(args, "gap", 1);
        if (!(gap > 0 && gap < C.MIDLINE_MIN)) {
          throw new Error(`argument "gap" must lie between 0 and ${C.MIDLINE_MIN}, got ${gap}`);
        }
        const closeState = C.start({
          center: s.center, a: s.a, b: s.b,
          L1: { p1: { x: left.x, y: s.center.y - 160 }, p2: { x: right.x, y: s.center.y + 40 } },
          L2: { p1: { x: left.x, y: s.center.y - 160 + gap }, p2: { x: right.x, y: s.center.y + 40 + gap } },
        });
        const previous = C.start({ center: s.center, a: s.a, b: s.b }).lastMidline;
        const closeGeometry = C.geometry(closeState, previous);
        const M = closeGeometry.M[0], N = closeGeometry.M[1];
        const retained = !!previous && !!closeGeometry.midline &&
          closeGeometry.freshMidline === null &&
          C.dist(closeGeometry.midline.a, previous.a) === 0 &&
          C.dist(closeGeometry.midline.b, previous.b) === 0;

        return {
          corner: {
            handle: name,
            requestedPoint: pt(target),
            nearCentreRefused: refused === null,
            accepted: moved !== null,
            centreUnchanged: moved ? C.dist(moved.center, s.center) : null,
            halfAxesBefore: { a: r6(s.a), b: r6(s.b) },
            halfAxesAfter: moved ? { a: r6(moved.a), b: r6(moved.b) } : null,
            guard: C.CENTRE_GUARD,
          },
          horizontal: {
            chordHidden: horizontalGeometry.A === null,
            centreLineChordHidden: centreGeometry.A === null,
          },
          closeLines: {
            gap: r6(gap),
            midpointSeparation: M && N ? r6(C.dist(M, N)) : null,
            minSeparation: C.MIDLINE_MIN,
            freshMidline: closeGeometry.freshMidline !== null,
            oldLineRetained: retained,
            midline: lineOut(closeGeometry.midline),
          },
          constants: {
            WIDTH: C.WIDTH, HEIGHT: C.HEIGHT,
            CENTRE_GUARD: C.CENTRE_GUARD, MIDLINE_MIN: C.MIDLINE_MIN,
            SQUEEZE_PAD: C.SQUEEZE_PAD, PARALLEL_EPS: C.PARALLEL_EPS, CIRCLE_R: C.CIRCLE_R,
          },
          note: DEGENERATE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parallel Chords in Ellipse state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("missing saved Parallel Chords in Ellipse state");
  const C = core();
  const opening = C.start({});
  const center = pointArg(state, "center", opening.center);
  const a = numberArg(state, "a", opening.a);
  const b = numberArg(state, "b", opening.b);
  const V = cornersArg(state, "V", opening.V);
  const L1 = segmentArg(state, "L1", opening.L1);
  const L2 = segmentArg(state, "L2", opening.L2);
  if (state.showNames !== undefined && state.showNames !== null && typeof state.showNames !== "boolean") {
    throw new Error(`saved "showNames" must be a boolean, got ${JSON.stringify(state.showNames)}`);
  }
  const showNames = state.showNames === undefined || state.showNames === null
    ? opening.showNames : state.showNames;
  const moves = state.moves === undefined || state.moves === null ? 0 : Number(state.moves);
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved "moves" must be a non-negative integer, got ${JSON.stringify(state.moves)}`);
  }
  const previous = midlineArg(state, "lastMidline");

  const s = C.start({ center, a, b, L1, L2, showNames });
  s.moves = moves;
  // Pass the saved red line as `previous`, so the under-2-px quirk is honoured.
  const g = C.geometry(s, previous ?? s.lastMidline);
  const agrees = (p: Pt, q: Pt): boolean => C.dist(p, q) < 1e-4;
  const savedLine = previous && g.midline &&
    agrees(previous.a, g.midline.a) && agrees(previous.b, g.midline.b);

  return {
    stateVersion,
    // The fields the page saved with Track.state, rounded for display.
    center: pt(center), a: r6(a), b: r6(b), V: V.map(pt),
    L1: seg(L1), L2: seg(L2), showNames, moves,
    lastMidline: lineOut(previous),
    agreement: {
      VMatchesCore: V.every((p, i) => agrees(p, s.V[i])),
      lastMidlineMatchesCore: previous === null || savedLine === true,
    },
    // A fresh measurement of the same picture by the page's own core.
    reading: reading(C, s, g),
    note:
      "Track.state saves the centre, the rectangle corners, the half-axes, the two blue lines, the names flag, the move count and the last red line. The core rebuilds the ellipse from the centre and half-axes (the page saves the corners too), re-cuts both chords and re-measures the midline through O. " +
      `${MIDLINE_NOTE} ${AFFINE_NOTE}`,
  };
}
