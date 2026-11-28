/*
 * run_game_logic actions and saved-position reader for Pascal in Ellipse.
 *
 * Six dots A..F on the ellipse form a hexagon. Its opposite sides meet at
 *   P = AB ∩ DE,   Q = FA ∩ CD,   R = EF ∩ BC,
 * and Pascal's theorem puts those three crossings on one line, the blue line
 * the applet draws through P and Q. The real core is
 * pascal-in-ellipse/pascal-in-ellipse-core.js, copied into
 * src/generated/cores/ at build time: it keeps the applet's |det| < 1 parallel
 * cut-off, its 0.1-unit stale-line guard and its 10-pixel centre guard. Every
 * number below is measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p: Pt; q: Pt };
type View = { width: number; height: number };
type Ellipse = { center: Pt; inf: Pt; A: number; B: number };
type State = {
  view: View;
  V: Pt[];
  P: Record<string, Pt>;
  names: boolean;
  explored: boolean;
  moves: number;
  lastLine: Line | null;
};
type Geometry = {
  ellipse: Ellipse;
  sides: Line[];
  P: Pt; Q: Pt; R: Pt;
  pascalLine: Line | null;
  freshLine: boolean;
  stale: boolean;
  nan: boolean;
};
type Claims = { geometry: Geometry; collinear: boolean; tol: number; crossingsFinite: boolean };
type Core = {
  VIEW: View;
  EPS: number;
  PARALLEL_EPS: number;
  LINE_MIN: number;
  CENTRE_GUARD: number;
  CORNER_NAMES: string[];
  POINT_NAMES: string[];
  CROSS_NAMES: string[];
  HANDLES: string[];
  START_ANGLES: number[];
  SIDES: string[][];
  ellipseFrom(V: Pt[]): Ellipse;
  pointAt(e: Ellipse, t: number): Pt;
  keepOnEllipse(e: Ellipse, p: Pt): Pt;
  keepAllOnEllipse(e: Ellipse, p: Record<string, Pt>): Record<string, Pt>;
  dist(a: Pt, b: Pt): number;
  distToLine(p: Pt, a: Pt, b: Pt): number;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  start(options?: Json): State;
  legalMoves(state: State): { type: string; name: string; point?: Pt }[];
  move(state: State, name: string, p?: Pt): State | null;
  geometry(state: State, previous?: Line | null): Geometry;
  claims(state: State, previous?: Line | null): Claims;
  describe(state: State): string;
  position(state: State): Json;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["pascal-in-ellipse"].PascalInEllipseCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: r6(p.x), y: r6(p.y) }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finitePt = (p: Pt | null | undefined): boolean =>
  !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

const THEOREM_NOTE =
  "Pascal's theorem: for any six points on a conic the opposite-side crossings P = AB ∩ DE, Q = FA ∩ CD and R = EF ∩ BC are collinear. distanceROnPQ is the core's perpendicular distance from R to the line PQ; tolerance is 1e-5 times the picture's scale. The core declares a crossing NaN when |det| < 1 for a pair of sides, and keeps the previous blue line when P and Q are 0.1 units apart or less, so a hidden crossing is not the same as a failed theorem.";
const DRAG_NOTE =
  "A corner drag mirrors the other three corners about the ellipse's fixed centre and snaps all six dots back onto the new ellipse; a dot drag slides only that dot along the ellipse. Within the core's 10-pixel centre guard a corner drag is refused. The status line still says the three crossings are collinear after an ordinary drag, and the blue line can be stale when P and Q collide.";
const PROJECTIVE_NOTE =
  "A projective map sends a conic to another conic and preserves incidences, so the three opposite-side crossings of the six image points stay collinear. The matrix is row-major (x, y, 1); the core rebuilds and measures the picture from the image points themselves, which are plain data and are not snapped onto an ellipse. A singular matrix or a point sent to infinity is rejected.";
const QUIRK_NOTE =
  "The parallel preset puts A+B and D+E at the same ellipse parameter sum, making AB parallel to DE; the core's determinant cut-off then returns NaN for P and the status says a pair of opposite sides is nearly parallel. The coincident preset drags A onto D, so P and Q land on top of each other and the applet keeps the previous blue line on screen instead of drawing through the coincident crossings.";
const POSITION_NOTE =
  "Track.state saves the plain core state: the board size, the four rectangle corners, the six dots, the two display flags, the move count and the last blue line. The core rebuilds the six sides and three crossings from the corners and dots, re-measures the distance from R to PQ and checks the saved line against the one it draws now.";

/** A point as [x, y] or { x, y } with finite coordinates. */
function readPoint(value: unknown, name: string): Pt {
  let x: number, y: number;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`argument "${name}" must be [x, y] or { x, y }`);
    x = Number(value[0]);
    y = Number(value[1]);
  } else if (isPlain(value)) {
    x = Number(value.x);
    y = Number(value.y);
  } else {
    throw new Error(`argument "${name}" must be [x, y] or { x, y }, got ${JSON.stringify(value)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${name}" needs finite numeric x and y, got ${JSON.stringify(value)}`);
  }
  return { x, y };
}

function readPoints(value: unknown, count: number, name: string): Pt[] {
  if (!Array.isArray(value) || value.length !== count) {
    throw new Error(`argument "${name}" must be an array of exactly ${count} finite points`);
  }
  return value.map((p, i) => readPoint(p, `${name}[${i}]`));
}

function readPointMap(value: unknown, names: string[], name: string): Record<string, Pt> {
  if (!isPlain(value)) throw new Error(`argument "${name}" must be an object of named points`);
  return Object.fromEntries(names.map((n) => [n, readPoint(value[n], `${name}.${n}`)]));
}

function readLine(value: unknown, name: string): Line {
  if (!isPlain(value)) throw new Error(`argument "${name}" must be { p, q }`);
  return { p: readPoint(value.p, `${name}.p`), q: readPoint(value.q, `${name}.q`) };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be finite, got ${JSON.stringify(v)}`);
  return n;
}

/** The real core state: either the page's saved state or a freshly built hexagon. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, options and flags");
  const view = isPlain(args.view) ? args.view : args;
  const width = numArg(view, "width", C.VIEW.width);
  const height = numArg(view, "height", C.VIEW.height);
  if (width < 50 || width > 5000 || height < 50 || height > 5000) {
    throw new Error("width and height must be between 50 and 5000");
  }
  const seed = C.start({ width, height });
  const V = args.V === undefined || args.V === null ? seed.V : readPoints(args.V, 4, "V");
  const e = C.ellipseFrom(V);
  let points: Record<string, Pt>;
  if (args.angles !== undefined && args.angles !== null) {
    if (!Array.isArray(args.angles) || args.angles.length !== C.POINT_NAMES.length) {
      throw new Error(`argument "angles" must be an array of ${C.POINT_NAMES.length} radian values`);
    }
    const angles = args.angles.map((v, i) => {
      const n = Number(v);
      if (!Number.isFinite(n)) throw new Error(`angles[${i}] must be a finite number of radians`);
      return n;
    });
    points = Object.fromEntries(C.POINT_NAMES.map((n, i) => [n, C.pointAt(e, angles[i])]));
  } else if (args.points !== undefined && args.points !== null) {
    points = readPointMap(args.points, C.POINT_NAMES, "points");
  } else if (args.P !== undefined && args.P !== null) {
    points = readPointMap(args.P, C.POINT_NAMES, "P");
  } else {
    points = V === seed.V ? { ...seed.P } : C.keepAllOnEllipse(e, seed.P);
  }
  const names = args.names === true;
  const s = C.start({ width, height, V, points, names });
  s.explored = args.explored === true;
  s.moves = Math.trunc(numArg(args, "moves", 0));
  if (args.lastLine !== undefined && args.lastLine !== null) {
    s.lastLine = readLine(args.lastLine, "lastLine");
  }
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const c = C.claims(s, s.lastLine);
  const g = c.geometry;
  const finite = finitePt(g.P) && finitePt(g.Q) && finitePt(g.R);
  const residual = finite ? C.distToLine(g.R, g.P, g.Q) : NaN;
  const onDisplayed = finite && finitePt(g.pascalLine?.p) && finitePt(g.pascalLine?.q)
    ? C.distToLine(g.R, g.pascalLine!.p, g.pascalLine!.q)
    : null;
  const definitions: Record<string, string> = { P: "AB ∩ DE", Q: "FA ∩ CD", R: "EF ∩ BC" };
  return {
    view: { width: s.view.width, height: s.view.height },
    ellipse: {
      center: pt(g.ellipse.center),
      semiMajor: r6(Math.abs(g.ellipse.A)),
      semiMinor: r6(Math.abs(g.ellipse.B)),
    },
    corners: s.V.map((p, i) => ({ name: C.CORNER_NAMES[i], point: pt(p) })),
    sides: C.SIDES.map(([u, v]) => ({
      name: `${u}${v}`, from: pt(s.P[u]), to: pt(s.P[v]),
    })),
    crossings: Object.fromEntries(C.CROSS_NAMES.map((n) => [
      n,
      { definition: definitions[n], point: pt(n === "P" ? g.P : n === "Q" ? g.Q : g.R) },
    ])),
    pascalLine: g.pascalLine ? { p: pt(g.pascalLine.p), q: pt(g.pascalLine.q) } : null,
    distanceROnPQ: sig(residual),
    distanceROnDisplayedLine: onDisplayed === null ? null : sig(onDisplayed),
    tolerance: sig(c.tol),
    collinear: c.collinear,
    crossingsFinite: c.crossingsFinite,
    freshLine: g.freshLine,
    staleLine: g.stale,
    nanCrossing: g.nan,
    names: s.names,
    explored: s.explored,
    moves: s.moves,
    status: C.describe(s),
    result: C.result(s),
  };
}

/** The hexagon parameter angles that make AB parallel to DE on an ellipse. */
const PARALLEL_ANGLES = [
  -3 * Math.PI / 4, Math.PI / 2, Math.PI / 6, -Math.PI / 6, -Math.PI / 12, Math.PI / 3,
];
const DEFAULT_MATRIX = [1.2, 0.1, -20, -0.05, 0.9, 30, 0.001, -0.0005, 1];
const OPENING_ARGS =
  '{"angles":[-2.356194490192345,1.5707963267948966,-0.5235987755982988,' +
  '2.356194490192345,-1.5707963267948966,1.0471975511965976],"explored":true,"moves":0}';

function readMatrix(value: unknown): number[] {
  if (value === undefined || value === null) return DEFAULT_MATRIX.slice();
  if (!Array.isArray(value) || value.length !== 9) {
    throw new Error('argument "matrix" must be nine numbers: [a,b,c,d,e,f,g,h,i]');
  }
  return value.map((v, i) => {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`matrix[${i}] must be finite`);
    return n;
  });
}

function det3(m: number[]): number {
  return m[0] * (m[4] * m[8] - m[5] * m[7])
    - m[1] * (m[3] * m[8] - m[5] * m[6])
    + m[2] * (m[3] * m[7] - m[4] * m[6]);
}

function mapPoint(p: Pt, m: number[], name: string): Pt {
  const w = m[6] * p.x + m[7] * p.y + m[8];
  if (Math.abs(w) < 1e-12) {
    throw new Error(`the projective map sends ${name} to infinity; choose another matrix`);
  }
  const q = {
    x: (m[0] * p.x + m[1] * p.y + m[2]) / w,
    y: (m[3] * p.x + m[4] * p.y + m[5]) / w,
  };
  if (!finitePt(q)) throw new Error(`the projective map sends ${name} to a non-finite point`);
  return q;
}

export function actions(): GameActions {
  return {
    pascal_line: {
      describe:
        "Build the hexagon from six ellipse angles (`angles`, radians, the applet's opening angles by default), named points (`points` or `P`) or a saved state (`V` and `P`), then measure the opposite-side crossings P = AB ∩ DE, Q = FA ∩ CD and R = EF ∩ BC with the real core and report the distance from R to the line PQ against the core's tolerance. Optional `width`, `height` (50–5000), `names`, `moves`, `explored` and `lastLine` are the page's own state; a stale blue line and a hidden NaN crossing are reported as the applet draws them, not as a failed theorem.",
      args: OPENING_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: THEOREM_NOTE };
      },
    },

    drag_and_check: {
      describe:
        "Drag handle `handle` (V0–V3 or A–F) to `to` as [x, y] or { x, y } and compare the Pascal picture before and after with the real core: a corner mirrors the other three about the centre and resnaps all six dots, a dot slides along the ellipse, and a corner within the core's 10-pixel centre guard is refused. The other options are as in pascal_line; the result reports the new crossings, the distance from R to PQ, the snap error and whether the rectangle corners still mirror about the same centre.",
      args: '{"handle":"V0","to":[90,340]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const legal = C.legalMoves(s)
          .filter((m) => m.type === "handle")
          .map((m) => m.name);
        const handle = args.handle === undefined || args.handle === null ? "V0" : String(args.handle);
        if (!legal.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${legal.join(", ")}`);
        }
        const to = readPoint(args.to, "to");
        const moved = C.move(s, handle, to);
        const before = reading(C, s);
        const centre = C.ellipseFrom(s.V).center;
        if (!moved) {
          return {
            handle,
            applied: false,
            requested: pt(to),
            centre: pt(centre),
            reason: `The core refuses a corner drag within ${C.CENTRE_GUARD} pixels of the centre.`,
            before,
            note: DRAG_NOTE,
          };
        }
        const after = reading(C, moved);
        const mirrorError = Math.max(...[0, 1].map((i) =>
          2 * C.dist({
            x: (moved.V[i].x + moved.V[i + 2].x) / 2,
            y: (moved.V[i].y + moved.V[i + 2].y) / 2,
          }, centre)));
        const e = C.ellipseFrom(moved.V);
        const snapError = Math.max(...C.POINT_NAMES.map((n) =>
          C.dist(moved.P[n], C.keepOnEllipse(e, moved.P[n]))));
        return {
          handle,
          applied: true,
          cornerDrag: handle[0] === "V",
          requested: pt(to),
          centre: pt(centre),
          before,
          after,
          oppositeCornerMidpointError: sig(mirrorError),
          maxSnapErrorFromEllipse: sig(snapError),
          note: DRAG_NOTE,
        };
      },
    },

    projective_image: {
      describe:
        "Apply a projective map to all six dots and re-measure Pascal's crossings with the real core, to check that collinearity survives a change of conic. `matrix` is nine row-major numbers [a,b,c,d,e,f,g,h,i] mapping (x,y) to ((ax+by+c)/(gx+hy+i), (dx+ey+f)/(gx+hy+i)); without it a fixed perspective map is used. The source hexagon and board are chosen as in pascal_line; singular matrices and points mapped to infinity are rejected.",
      args: '{"matrix":[1.2,0.1,-20,-0.05,0.9,30,0.001,-0.0005,1]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const matrix = readMatrix(args.matrix);
        const determinant = det3(matrix);
        if (Math.abs(determinant) < 1e-12) {
          throw new Error("the projective matrix is singular; choose an invertible one");
        }
        const image = Object.fromEntries(C.POINT_NAMES.map((n) =>
          [n, mapPoint(s.P[n], matrix, n)])) as Record<string, Pt>;
        const mapped = C.start({
          width: s.view.width, height: s.view.height, V: s.V, points: image, names: s.names,
        });
        mapped.explored = s.explored;
        mapped.moves = s.moves;
        const before = reading(C, s);
        const after = reading(C, mapped);
        return {
          matrix: matrix.map(r6),
          determinant: sig(determinant),
          imageDots: Object.fromEntries(C.POINT_NAMES.map((n) => [n, pt(image[n])])),
          before,
          after,
          note: PROJECTIVE_NOTE,
        };
      },
    },

    applet_quirks: {
      describe:
        "Show the applet's two declared-crossing quirks with the real core: `preset` = `parallel` chooses six ellipse angles whose opposite sides AB and DE are parallel, so the core's |det| < 1 cut-off gives a NaN crossing; `coincident` drags A onto D so P and Q collide and the previous blue line stays on screen; `opening` (default) is the fresh applet picture. All other arguments are as in pascal_line; the report gives the crossings and the distance from R to both PQ and the line actually displayed.",
      args: '{"preset":"parallel"}',
      run: (args) => {
        const C = core();
        const preset = args.preset === undefined || args.preset === null
          ? "opening" : String(args.preset);
        if (!["opening", "parallel", "coincident"].includes(preset)) {
          throw new Error(`argument "preset" must be one of opening, parallel, coincident`);
        }
        const base = readState(C, args);
        let s = base;
        let angles: number[] | null = null;
        if (preset === "parallel") {
          angles = PARALLEL_ANGLES.slice();
          const e = C.ellipseFrom(base.V);
          const points = Object.fromEntries(C.POINT_NAMES.map((n, i) =>
            [n, C.pointAt(e, angles![i])]));
          s = C.start({
            width: base.view.width, height: base.view.height,
            V: base.V, points, names: base.names,
          });
          s.explored = base.explored;
          s.moves = base.moves;
          s.lastLine = base.lastLine;
        } else if (preset === "coincident") {
          const moved = C.move(base, "A", base.P.D);
          if (!moved) throw new Error("the core refused the drag of A onto D; choose another state");
          s = moved;
        }
        const before = reading(C, base);
        const after = reading(C, s);
        return {
          preset,
          angles: angles === null ? null : angles.map(r6),
          before,
          after,
          parallelCutoff: C.PARALLEL_EPS,
          staleLineCutoff: C.LINE_MIN,
          note: QUIRK_NOTE,
        };
      },
    },
  };
}

/** Echo what Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pascal in Ellipse state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    return {
      stateVersion,
      valid: false,
      saved: state ?? null,
      error: "the saved Pascal in Ellipse position must be an object",
      note: POSITION_NOTE,
    };
  }
  const C = core();
  try {
    const s = readState(C, state);
    const r = reading(C, s);
    const savedLine = s.lastLine;
    const drawn = r.pascalLine;
    const lineMatchesSaved = savedLine && drawn && drawn.p && drawn.q
      ? C.dist(savedLine.p, { x: drawn.p!.x, y: drawn.p!.y }) < 1e-6 &&
        C.dist(savedLine.q, { x: drawn.q!.x, y: drawn.q!.y }) < 1e-6
      : null;
    return {
      stateVersion,
      valid: true,
      saved: {
        view: s.view,
        V: s.V.map((p) => pt(p)),
        P: Object.fromEntries(C.POINT_NAMES.map((n) => [n, pt(s.P[n])])),
        names: s.names,
        explored: s.explored,
        moves: s.moves,
        lastLine: savedLine
          ? { p: pt(savedLine.p), q: pt(savedLine.q) }
          : null,
      },
      ...r,
      lastLineMatchesDrawnLine: lineMatchesSaved,
      note: POSITION_NOTE,
    };
  } catch (err) {
    return {
      stateVersion,
      valid: false,
      saved: { ...state },
      error: err instanceof Error ? err.message : String(err),
      note: POSITION_NOTE,
    };
  }
}
