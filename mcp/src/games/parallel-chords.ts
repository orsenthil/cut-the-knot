/*
 * run_game_logic actions and saved-position reader for Parallel Chords.
 *
 * The real core is parallel-chords/parallel-chords-core.js, copied into
 * src/generated/cores/ at build time. Six points ride on one circle (centre
 * (200,150), radius 45 on the page's 400 x 300 board), chords AB and CD are
 * kept parallel, and X = BP ∩ CQ, Y = AQ ∩ DP. The page asks why XY is
 * parallel to both chords; the same three crossings X, Y and Z = AB ∩ CD are
 * the opposite-side crossings of Pascal's hexagon A B P D C Q, so they are
 * collinear (with Z at infinity in the parallel case). The inscribed angles
 * in the proof are equal as directed angles modulo 180 degrees; as ordinary
 * unsigned angles they can instead be supplementary. Every number below is
 * measured by that core, including its exact intersections for the residuals.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; P: Pt; Q: Pt;
  hold: boolean; names: boolean; hint: boolean;
  moves: number; explored: boolean;
};
type Angles = {
  AQC: number; BPD: number; CQP: number; CDP: number; XYP: number; XQP: number;
};
type Residuals = {
  exact: { X: Pt | null; Y: Pt | null; Z: Pt | null };
  xyParallel: number;
  cdParallel: number;
  pascal: number | null;
  angles: Angles;
  scale: number;
};
type Compute = {
  X: Pt; Y: Pt; Z: Pt;
  xNan: boolean; yNan: boolean; zNan: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  CENTRE: Pt;
  RADIUS: number;
  PARALLEL_EPS: number;
  HANDLES: string[];
  OPTIONS: string[];
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  compute(s: State): Compute;
  exact(s: State): Residuals["exact"];
  residuals(s: State): Residuals;
  sub(p: Pt, q: Pt): Pt;
  cross(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  result(s: State): string | null;
  circlePoint(t: number): Pt;
};

const core = (): Core => cores["parallel-chords"].ParallelChordsCore as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const TOLERANCE = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const deg = (v: number): number => r6((v * 180) / Math.PI);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const HANDLES: (keyof Pick<State, "A" | "B" | "C" | "D" | "P" | "Q">)[] =
  ["A", "B", "C", "D", "P", "Q"];
const SWITCHES: (keyof Pick<State, "hold" | "names" | "hint">)[] = ["hold", "names", "hint"];

const SAVED_ARGS =
  '{"A":[179.05031630227904,110.17399401188408],"B":[213.90576474687262,107.20245676671809],' +
  '"C":[155,150],"D":[244.3505908023817,142.38257947336655],' +
  '"P":[177.5,188.97114317029974],"Q":[222.5,188.97114317029974],"hold":true}';

const PARALLEL_NOTE =
  "With AB || CD, arcs AC and BD are equal. The core intersects BP with CQ and AQ with DP exactly, then measures |sin of the angle| between XY and the chords divided by the circle's radius: zero confirms XY || AB || CD. The drawn crossings use the applet's pixel-scale intersection test, so a nearly parallel pair can send Z off the board while the exact residual is still at round-off level.";
const PASCAL_NOTE =
  "In the hexagon A B P D C Q the opposite sides meet at Z = AB ∩ CD, X = BP ∩ CQ and Y = AQ ∩ DP. Pascal's theorem makes those three points collinear. The core measures the perpendicular distance from Y to the line ZX, divided by the radius; below tolerance confirms the theorem. When the chords are locked parallel, Z is the point at infinity in their direction (the drawn Z is NaN, the exact Z is enormous) and the same residual tends to zero: XY points along that direction. Unlock the chords and move D to bring Z onto the board.";
const ANGLE_NOTE =
  "Equal arcs AC and BD give ∠AQC = ∠BPD; then P, X, Y, Q are concyclic, so ∠XYP = ∠XQP, while ∠CQP = ∠CDP in the original circle; transitivity gives ∠CDP = ∠XYP and hence XY || CD. The core's angleAt returns unsigned angles in [0, π], which may be supplementary (summing to π) when an inscribed angle stands on the major arc. The directed angles are compared modulo π, which is what the proof means; a pair can fail the unsigned equality and still satisfy the directed one. Angles involving X use the core's exact crossing.";
const DRAG_NOTE =
  "The page's Hold chords parallel box is the core's hold flag. With it on, dragging A or B re-places D, and dragging C or D re-places B, through the applet's UpdatePoint: a line through the fixed end is drawn parallel to the moving chord and cut again on the circle. With it off the free end stays put, the chords stop being parallel and Z moves in from infinity. A drag onto the circle's centre or a chord midpoint can be refused by the core; the page keeps its last good picture.";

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

/** A real core state; omitted handles and switches keep the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and switches");
  const opening = C.start({});
  const options: Json = {};
  for (const name of HANDLES) options[name] = pointArg(args, name, opening[name]);
  for (const key of SWITCHES) {
    const v = args[key];
    if (v === undefined || v === null) continue;
    if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
    options[key] = v;
  }
  const s = C.start(options);
  const moves = args.moves === undefined || args.moves === null ? 0 : Number(args.moves);
  if (!Number.isFinite(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative number, got ${JSON.stringify(args.moves)}`);
  }
  if (args.explored !== undefined && args.explored !== null && typeof args.explored !== "boolean") {
    throw new Error(`argument "explored" must be a boolean, got ${JSON.stringify(args.explored)}`);
  }
  s.moves = Math.trunc(moves);
  s.explored = args.explored === true;
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const parallel = r.xyParallel < TOLERANCE && r.cdParallel < TOLERANCE;
  const collinear = r.pascal !== null && r.pascal < TOLERANCE;
  return {
    handles: Object.fromEntries(HANDLES.map((name) => [name, pt(s[name])])),
    switches: { hold: s.hold, names: s.names, hint: s.hint },
    crossings: {
      X: { drawn: pt(g.X), exact: pt(r.exact.X) },
      Y: { drawn: pt(g.Y), exact: pt(r.exact.Y) },
      Z: { drawn: pt(g.Z), exact: pt(r.exact.Z), offBoard: g.zNan === true || !C.finite(g.Z) },
    },
    residuals: {
      xyToChords: sig(r.xyParallel),
      cdToChords: sig(r.cdParallel),
      pascal: sig(r.pascal),
      scale: r6(r.scale),
    },
    anglesRadians: Object.fromEntries(
      Object.entries(r.angles).map(([name, v]) => [name, r6(v)]),
    ) as Record<keyof Angles, number>,
    anglesDegrees: Object.fromEntries(
      Object.entries(r.angles).map(([name, v]) => [name, deg(v)]),
    ) as Record<keyof Angles, number>,
    tolerance: TOLERANCE,
    parallel,
    collinear,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** Directed angle from ray v→p to ray v→q, modulo π and in [0, π). */
function directed(C: Core, v: Pt | null, p: Pt | null, q: Pt | null): number | null {
  if (!v || !p || !q || !C.finite(v) || !C.finite(p) || !C.finite(q)) return null;
  const u = C.sub(p, v), w = C.sub(q, v);
  let a = Math.atan2(C.cross(u, w), C.dot(u, w)) % Math.PI;
  if (a < 0) a += Math.PI;
  if (Math.PI - a < 1e-12) a = 0;
  return a;
}

/** The four equalities the page's proof uses, both unsigned and directed. */
function anglePairs(C: Core, s: State) {
  const r = C.residuals(s);
  const X = r.exact.X, Y = r.exact.Y;
  const rows = [
    { name: "AQC = BPD", first: r.angles.AQC, second: r.angles.BPD,
      firstDirected: directed(C, s.Q, s.C, s.A), secondDirected: directed(C, s.P, s.B, s.D) },
    { name: "CQP = CDP", first: r.angles.CQP, second: r.angles.CDP,
      firstDirected: directed(C, s.Q, s.C, s.P), secondDirected: directed(C, s.D, s.C, s.P) },
    { name: "XYP = XQP", first: r.angles.XYP, second: r.angles.XQP,
      firstDirected: directed(C, Y, X, s.P), secondDirected: directed(C, s.Q, X, s.P) },
    { name: "XYP = CDP", first: r.angles.XYP, second: r.angles.CDP,
      firstDirected: directed(C, Y, X, s.P), secondDirected: directed(C, s.D, s.C, s.P) },
  ];
  return rows.map((row) => {
    const unsignedGap = Math.abs(row.first - row.second);
    const directedGap = row.firstDirected === null || row.secondDirected === null
      ? null
      : Math.abs(row.firstDirected - row.secondDirected);
    return {
      claim: row.name,
      unsignedDegrees: { first: deg(row.first), second: deg(row.second), gap: deg(unsignedGap) },
      unsignedEqual: Number.isFinite(unsignedGap) && unsignedGap < 1e-6,
      unsignedSupplementary: Number.isFinite(row.first + row.second) &&
        Math.abs(row.first + row.second - Math.PI) < 1e-6,
      directedDegrees: {
        first: row.firstDirected === null ? null : deg(row.firstDirected),
        second: row.secondDirected === null ? null : deg(row.secondDirected),
        gap: directedGap === null ? null : deg(directedGap),
      },
      directedAgrees: directedGap !== null && (directedGap < 1e-6 || Math.PI - directedGap < 1e-6),
    };
  });
}

export function actions(): GameActions {
  return {
    xy_parallel: {
      describe:
        "Place the six circle points A, B, C, D, P and Q (each {x, y} or [x, y] on the page's 400 x 300 board; omit any to keep the opening picture) and measure the line through X = BP ∩ CQ and Y = AQ ∩ DP against the parallel chords AB and CD. The real core projects the handles onto the circle, rebuilds the chords, reports the drawn crossings and the exact ones, and scales the |sin| angle residual by the circle's radius; a residual under 1e-8 confirms XY is parallel to both chords. With the chords locked, Z = AB ∩ CD is at infinity, so its drawn coordinates are not finite even though the exact Pascal residual is tiny.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: PARALLEL_NOTE,
        };
      },
    },

    pascal_collinearity: {
      describe:
        "Check Pascal's theorem on the hexagon A B P D C Q: the crossings Z = AB ∩ CD, X = BP ∩ CQ and Y = AQ ∩ DP lie on one line. Points default to the page's opening picture; with hold false and an optional drag {name, point} (a handle plus {x, y} or [x, y]) the chords stop being parallel and Z comes onto the board, while with hold true Z is the point at infinity in the chords' direction. The core's pascal residual is the distance from Y to the line ZX divided by the radius; report the drawn versus exact crossings so the degenerate parallel case is explicit.",
      args: '{"hold":false,"drag":{"name":"D","point":[250,130]}}',
      run: (args) => {
        const C = core();
        let s = readState(C, args);
        const drag = args.drag;
        let moved = null as string | null;
        if (drag !== undefined && drag !== null) {
          if (!isPlain(drag)) throw new Error('argument "drag" must be { name, point }');
          const name = drag.name;
          if (typeof name !== "string" || !C.HANDLES.includes(name)) {
            throw new Error(`argument "drag.name" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(name)}`);
          }
          const point = pointArg({ point: drag.point }, "point", s[name as keyof State] as Pt);
          const next = C.move(s, { type: "point", name, point });
          if (!next) throw new Error(`the core refused to drag ${name} to ${JSON.stringify(point)}; try another point`);
          s = next;
          moved = name;
        }
        const r = reading(C, s);
        return {
          ...r,
          draggedHandle: moved,
          exactZOnBoard: r.crossings.Z.exact !== null,
          note: PASCAL_NOTE,
        };
      },
    },

    angle_equalities: {
      describe:
        "Measure the inscribed angles behind the proof: ∠AQC = ∠BPD, ∠CQP = ∠CDP, ∠XYP = ∠XQP and the transitive ∠XYP = ∠CDP, using the six circle points (default: the opening picture). For each pair the core's unsigned angles in degrees are given alongside directed angles modulo 180 degrees computed from its own point differences, dot and cross products, with both gaps. The equalities hold as directed angles; unsigned angles can instead be supplementary when an inscribed angle stands on the major arc, and the report flags that case.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const pairs = anglePairs(C, s);
        return {
          ...reading(C, s),
          pairs,
          allDirectedAgree: pairs.every((p) => p.directedAgrees),
          supplementaryPairs: pairs.filter((p) => p.unsignedSupplementary).map((p) => p.claim),
          note: ANGLE_NOTE,
        };
      },
    },

    hold_drag: {
      describe:
        "Drag one of the six circle handles to a new point (given as {x, y} or [x, y]) with the real core's move method, first with Hold chords parallel on and then, if hold is false in the arguments, with it off, and report the picture before and after. With hold on, dragging A or B re-places D and dragging C or D re-places B so AB stays parallel to CD; with hold off the other end stays and Z moves in from infinity. Handles default to the opening picture and hold defaults to on; an impossible drag is rejected rather than silently ignored.",
      args: '{"handle":"A","point":[150,70]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const handle = args.handle;
        if (typeof handle !== "string" || !C.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(handle)}`);
        }
        const point = pointArg(args, "point", s[handle as keyof State] as Pt);
        // The core's move mutates the shared chord-end point, so read before first.
        const before = reading(C, s);
        const next = C.move(s, { type: "point", name: handle, point });
        if (!next) throw new Error(`the core refused to drag ${handle} to ${JSON.stringify(point)}; try another point`);
        const after = reading(C, next);
        return {
          handle,
          requestedPoint: pt(point),
          before,
          after,
          otherEnd: handle === "A" || handle === "B" ? "D" : handle === "C" || handle === "D" ? "B" : null,
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parallel Chords state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("missing saved Parallel Chords state");
  const opening = core().start({});
  const options: Json = {};
  for (const name of HANDLES) options[name] = pointArg(state, name, opening[name]);
  const savedOptions = state.options;
  if (savedOptions !== undefined && savedOptions !== null && !isPlain(savedOptions)) {
    throw new Error('saved "options" must be an object of hold, names and hint');
  }
  for (const key of SWITCHES) {
    const v = savedOptions && (savedOptions as Json)[key];
    if (v !== undefined && v !== null && typeof v !== "boolean") {
      throw new Error(`saved "options.${key}" must be a boolean, got ${JSON.stringify(v)}`);
    }
    if (typeof v === "boolean") options[key] = v;
  }
  const C = core();
  const s = C.start(options);
  const measured = reading(C, s);
  const savedCrossing = (key: "X" | "Y" | "Z"): Pt | null => {
    const v = state[key];
    if (v === undefined || v === null) return null;
    // The page writes { x: null, y: null } when the applet's crossing is NaN.
    if (isPlain(v) && (v.x === null || v.y === null)) return null;
    return pt(pointArg(state, key, { x: 0, y: 0 }));
  };
  const agrees = (saved: Pt | null, drawn: Pt | null): boolean | null => {
    if (!saved || !drawn) return saved === null && drawn === null;
    return Math.hypot(saved.x - drawn.x, saved.y - drawn.y) < 1e-4;
  };
  return {
    stateVersion,
    // The fields the page saved with Track.state, rounded for display.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), P: pt(s.P), Q: pt(s.Q),
    X: savedCrossing("X"), Y: savedCrossing("Y"), Z: savedCrossing("Z"),
    options: {
      hold: s.hold,
      names: s.names,
      hint: s.hint,
    },
    agreement: {
      XMatchesCore: agrees(savedCrossing("X"), measured.crossings.X.drawn),
      YMatchesCore: agrees(savedCrossing("Y"), measured.crossings.Y.drawn),
      ZMatchesCore: agrees(savedCrossing("Z"), measured.crossings.Z.drawn),
    },
    // A fresh measurement of the same picture by the page's own core.
    reading: measured,
    note:
      "Track.state saves the six circle points, the drawn crossings X, Y and Z, and the three checkboxes; the page does not save a move count or an explored flag. The core projects those points onto the circle, re-locks AB parallel to CD when hold is on, and recomputes the crossings and residuals. " +
      `${PARALLEL_NOTE} ${PASCAL_NOTE} ${ANGLE_NOTE}`,
  };
}
