/*
 * run_game_logic actions and saved-position reader for Pyth Hex Lattice.
 *
 * The real core is pyth-hex-lattice/pyth-hex-lattice-core.js, copied into
 * src/generated/cores/ at build time. It is Bogomolny's Proof #38: one lattice
 * with steps u = (-a, b) and v = (a + b, a) carries two tessellations whose
 * hexagons both have area a^2 + ab + b^2. The straight hexagon is a c-square
 * plus two ab/2 triangles; the skewed one is an a-square, a b-square and the
 * same two triangles, so equal areas give c^2 = a^2 + b^2. Every number below
 * is measured by that core, including its rounded pixel legs and its integer
 * lattice span. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  a: number;
  b: number;
  mode: string;
  triangle: Pt[];
  offset: Pt;
  visits: Record<string, boolean>;
  adjustments: number;
  moves: number;
  explored: boolean;
};
type Claims = {
  a: number; b: number; straight: number; skewed: number; cell: number;
  a2: number; b2: number; c2: number; triangles: number;
  straightSquare: number; skewedSquares: number[];
  straightDecomposition: number; skewedDecomposition: number;
  straightParahexagon: boolean; skewedParahexagon: boolean;
  straightSideLengths: number[]; skewedSideLengths: number[];
};
type Decomposition = { hex: Pt[]; squares: Pt[][]; triangles: Pt[][] };
type LatticeCell = { i: number; j: number; x: number; y: number; even: boolean; hex: Pt[] };
type Lattice = {
  kind: string;
  N: number;
  basis: { u: Pt; v: Pt };
  origin: Pt;
  cells: LatticeCell[];
};
type Legs = { a: number; b: number };
type Core = {
  WIDTH: number; HEIGHT: number; INITIAL_A: number; INITIAL_B: number;
  MODES: string[]; MODE_CODES: Record<string, number>; CENTER: Pt;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  triangleFromLegs(a: number, b: number, width?: number, height?: number): Pt[];
  legsFromTriangle(T: Pt[]): Legs | null;
  selectVertex(T: Pt[], x: number, y: number): number;
  updateTriangle(T: Pt[], index: number, dx: number, dy: number): Pt[] | null;
  dragVertex(T: Pt[], index: number, target: Pt): Pt[] | null;
  straightHex(x: number, y: number, a: number, b: number): Pt[];
  skewedHex(x: number, y: number, a: number, b: number): Pt[];
  latticeSpan(a: number, b: number, width?: number): number;
  lattice(a: number, b: number, kind: string, origin?: Pt, width?: number, height?: number): Lattice;
  polygonArea(points: Pt[]): number;
  decomposition(kind: string, a: number, b: number): Decomposition;
  claims(s: State): Claims;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  cross(p: Pt, q: Pt): number;
  distance(p: Pt, q: Pt): number;
  javaDiv(n: number, d: number): number;
  finite(p: Pt | null | undefined): boolean;
  near(x: number, y: number, tol?: number): boolean;
  nearPoint(p: Pt, q: Pt, tol?: number): boolean;
  copy(p: Pt): Pt;
};

const core = (): Core => cores["pyth-hex-lattice"].PythHexLatticeCore as unknown as Core;

/* Only what we print is rounded; all comparisons use the core's own numbers. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const polygon = (points: Pt[]): Pt[] => points.map((p) => pt(p) as Pt);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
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

function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return readPoint(v, `argument "${key}"`);
}

function legArgs(C: Core, args: Json, max = 200): Legs {
  const a = num(args, "a", C.INITIAL_A);
  const b = num(args, "b", C.INITIAL_B);
  if (!Number.isInteger(a) || a < 1 || a > max) {
    throw new Error(`argument "a" must be a whole number from 1 to ${max}, got ${JSON.stringify(args.a)}`);
  }
  if (!Number.isInteger(b) || b < 1 || b > max) {
    throw new Error(`argument "b" must be a whole number from 1 to ${max}, got ${JSON.stringify(args.b)}`);
  }
  return { a, b };
}

function kindArg(args: Json): "straight" | "skewed" {
  const v = args.kind === undefined || args.kind === null ? "straight" : args.kind;
  if (v !== "straight" && v !== "skewed") {
    throw new Error(`argument "kind" must be "straight" or "skewed", got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A real core state; omitted fields keep the page's opening picture. */
function readState(C: Core, state: Json, maxLeg = 200): State {
  if (!isPlain(state)) throw new Error("state must be an object");
  const { a, b } = legArgs(C, state, maxLeg);
  const mode = state.mode === undefined || state.mode === null ? C.MODES[0] : state.mode;
  if (typeof mode !== "string" || !C.MODES.includes(mode)) {
    throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(mode)}`);
  }
  let triangle: Pt[];
  if (state.triangle === undefined || state.triangle === null) {
    triangle = C.triangleFromLegs(a, b);
  } else {
    if (!Array.isArray(state.triangle) || state.triangle.length !== 3) {
      throw new Error('argument "triangle" must be three points');
    }
    triangle = state.triangle.map((p, i) => readPoint(p, `triangle[${i}]`));
  }
  const offset = state.offset === undefined || state.offset === null
    ? { x: 0, y: 0 }
    : readPoint(state.offset, 'argument "offset"');
  const visits: Record<string, boolean> = {};
  for (const name of C.MODES) {
    const v = state.visits !== undefined && state.visits !== null && isPlain(state.visits)
      ? state.visits[name]
      : undefined;
    if (v !== undefined && v !== null && typeof v !== "boolean") {
      throw new Error(`argument "visits.${name}" must be a boolean`);
    }
    visits[name] = v === true || (v === undefined && name === mode);
  }
  const adjustments = num(state, "adjustments", 0);
  const moves = num(state, "moves", 0);
  if (!Number.isInteger(adjustments) || adjustments < 0 || !Number.isInteger(moves) || moves < 0) {
    throw new Error('arguments "adjustments" and "moves" must be non-negative integers');
  }
  let explored = false;
  if (state.explored !== undefined && state.explored !== null) {
    if (typeof state.explored !== "boolean") throw new Error('argument "explored" must be a boolean');
    explored = state.explored;
  }
  return { a, b, mode, triangle, offset, visits, adjustments, moves, explored };
}

const AREA_NOTE =
  "Proof #38: the applet's lattice steps u = (-a,b) and v = (a+b,a) span a parallelogram of area a^2+ab+b^2, and both hexagon cells have that area. The core also measures the only parahexagon in the picture (the straight one), the two ab/2 triangles in each dissection, and the squares left after taking those triangles away; c^2 = a^2+b^2 is exactly the core's c-square against its two leg squares.";
const DISSECTION_NOTE =
  "These are the core's actual polygons: the straight hexagon splits into a square on the hypotenuse and two right triangles of area ab/2, while the skewed L-hexagon splits into the a-square, the b-square and two copies of the same triangle. polygonArea is the same shoelace routine the page uses, so the piece totals can be checked against the hexagon and the lattice cell.";
const LATTICE_NOTE =
  "The core's latticeSpan uses Java integer division b*b/a and a*a/b (truncating toward zero) and Math.round, then draws 2N by 2N cells (6N by 6N for the skewed overlay). Cells at i+j even are filled; stepping by u or v must leave the hexagon's shape unchanged and only translate it.";
const DRAG_NOTE =
  "The applet reads mouse positions as whole pixels, rounds the drag, and applies UpdateRef's corner-specific shift so the figure stays a right triangle with axis-parallel legs. The core's legsFromTriangle then reads the legs back as rounded pixel distances; a drag that would leave a leg below one pixel is rejected.";

export function actions(): GameActions {
  return {
    proof_38_areas: {
      describe:
        "For whole-number legs a and b (1 to 200, default 50 and 90), build the applet's shared lattice u = (-a, b), v = (a + b, a) and measure both hexagons with the real core. It reports the lattice cell's area a² + ab + b², the straight and skewed hexagon areas, the squares and the two ab/2 triangles from each dissection, and whether removing those triangles leaves a² + b² = c².",
      args: '{"a":48,"b":90}',
      run: (args) => {
        const C = core();
        const { a, b } = legArgs(C, args);
        const c = C.claims(C.start({ a, b }));
        const u = { x: -a, y: b };
        const v = { x: a + b, y: a };
        const legSquares = c.skewedSquares.reduce((x, y) => x + y, 0);
        return {
          a,
          b,
          basis: { u: pt(u), v: pt(v) },
          determinant: r6(Math.abs(C.cross(u, v))),
          areas: {
            cell: r6(c.cell),
            straightHexagon: r6(c.straight),
            skewedHexagon: r6(c.skewed),
            equal: C.near(c.straight, c.skewed),
          },
          squares: {
            c2: r6(c.c2),
            onHypotenuse: r6(c.straightSquare),
            a2: r6(c.a2),
            b2: r6(c.b2),
            onLegs: c.skewedSquares.map(r6),
            legTotal: r6(legSquares),
          },
          triangles: { areaOfEach: r6(c.triangles / 2), both: r6(c.triangles) },
          dissections: { straight: r6(c.straightDecomposition), skewed: r6(c.skewedDecomposition) },
          parahexagons: { straight: c.straightParahexagon, skewed: c.skewedParahexagon },
          sideLengths: { straight: c.straightSideLengths.map(r6), skewed: c.skewedSideLengths.map(r6) },
          pythagorasHolds:
            c.c2 === c.a2 + c.b2 &&
            C.near(c.straightSquare, c.c2) &&
            C.near(legSquares, c.c2) &&
            C.near(c.straight, c.skewed),
          note: AREA_NOTE,
        };
      },
    },

    hexagon_dissection: {
      describe:
        "Give a, b and kind = \"straight\" (default) or \"skewed\" to see the polygons the core actually cuts a hexagon into. It returns the six vertices, every square and triangle with its shoelace area, their total and the lattice cell area a² + ab + b², so you can watch the two ab/2 triangles cancel on the two sides of the proof.",
      args: '{"a":3,"b":4,"kind":"skewed"}',
      run: (args) => {
        const C = core();
        const { a, b } = legArgs(C, args);
        const kind = kindArg(args);
        const d = C.decomposition(kind, a, b);
        const squares = d.squares.map((poly) => ({ vertices: polygon(poly), area: r6(C.polygonArea(poly)) }));
        const triangles = d.triangles.map((poly) => ({ vertices: polygon(poly), area: r6(C.polygonArea(poly)) }));
        const total = squares.reduce((s, piece) => s + piece.area, 0) +
          triangles.reduce((s, piece) => s + piece.area, 0);
        const hexArea = C.polygonArea(d.hex);
        const cell = -a * a - b * (a + b);
        return {
          a,
          b,
          kind,
          hexagon: polygon(d.hex),
          hexagonArea: r6(hexArea),
          squares,
          triangles,
          pieceTotal: r6(total),
          cellArea: r6(Math.abs(cell)),
          piecesFillHexagon: C.near(total, hexArea),
          hexagonFillsCell: C.near(hexArea, Math.abs(cell)),
          note: DISSECTION_NOTE,
        };
      },
    },

    shared_lattice: {
      describe:
        "Show a small patch of one tessellation with the applet's own lattice loop: give a, b, kind = \"straight\" or \"skewed\", and an optional drawing width (50 to 2000, default 400). The core reports its integer lattice span N, the number of cells, a sample of cell centres with their even-parity fill, and a check that translating a cell by u or v keeps its hexagon shape exactly.",
      args: '{"a":48,"b":90,"kind":"straight"}',
      run: (args) => {
        const C = core();
        const { a, b } = legArgs(C, args);
        const kind = kindArg(args);
        const width = num(args, "width", C.WIDTH);
        if (!Number.isFinite(width) || width < 50 || width > 2000) {
          throw new Error(`argument "width" must be between 50 and 2000, got ${JSON.stringify(args.width)}`);
        }
        const span = C.latticeSpan(a, b, width);
        const N = span * (kind === "skewed" ? 3 : 1);
        if (N > 12) {
          throw new Error(
            `lattice span ${N} is too large to display (the skewed overlay uses 3N); use a larger width or legs closer together`,
          );
        }
        const u = { x: -a, y: b };
        const v = { x: a + b, y: a };
        const patch = C.lattice(a, b, kind, undefined, width);
        const shape = (i: number, j: number): Pt[] =>
          (kind === "skewed" ? C.skewedHex : C.straightHex)(i * u.x + j * v.x, i * u.y + j * v.y, a, b);
        const base = shape(0, 0);
        const movedU = shape(1, 0);
        const movedV = shape(0, 1);
        const translated = (expected: Pt[], step: Pt): boolean =>
          base.every((p, k) => C.nearPoint(C.add(p, step), expected[k]));
        const sample = patch.cells
          .filter((cell) => Math.abs(cell.i) <= 1 && Math.abs(cell.j) <= 1)
          .map((cell) => ({
            i: cell.i,
            j: cell.j,
            centre: { x: r6(cell.x), y: r6(cell.y) },
            filled: cell.even,
            hexagon: polygon(cell.hex),
          }));
        return {
          a,
          b,
          kind,
          width,
          basis: { u: pt(u), v: pt(v) },
          straightSpan: span,
          latticeN: N,
          cellCount: patch.cells.length,
          filledCells: patch.cells.filter((cell) => cell.even).length,
          cellArea: r6(Math.abs(C.cross(u, v))),
          sample,
          translation: { byU: translated(movedU, u), byV: translated(movedV, v) },
          note: LATTICE_NOTE,
        };
      },
    },

    drag_triangle: {
      describe:
        "Simulate one applet corner drag: give a corner index 0 to 2 and a target point in picture pixels, with optional legs a and b (defaults 50 and 90) or an explicit three-corner triangle. The core rounds the drag to whole pixels, applies UpdateRef's corner-specific shift, reads the legs back as rounded distances, and rejects a drag that leaves a leg below one pixel.",
      args: '{"a":50,"b":90,"index":2,"target":{"x":225,"y":115}}',
      run: (args) => {
        const C = core();
        const { a, b } = legArgs(C, args);
        const start = readState(C, { a, b, triangle: args.triangle ?? undefined } as Json);
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 0 || index > 2) {
          throw new Error(`argument "index" must be a corner number from 0 to 2, got ${JSON.stringify(args.index)}`);
        }
        const target = pointArg(args, "target");
        const before = C.legsFromTriangle(start.triangle);
        const dragged = C.dragVertex(start.triangle, index, target);
        if (!dragged) throw new Error("the core rejected that drag (a leg would be below one pixel)");
        const after = C.legsFromTriangle(dragged);
        const moved = C.move(start, { type: "vertex", index, point: target });
        if (!moved) throw new Error("the core rejected that vertex move");
        return {
          index,
          before: { a: before?.a ?? null, b: before?.b ?? null, triangle: polygon(start.triangle) },
          target: pt(target),
          integerDelta: { dx: Math.round(target.x - start.triangle[index].x), dy: Math.round(target.y - start.triangle[index].y) },
          after: {
            a: after?.a ?? null,
            b: after?.b ?? null,
            triangle: polygon(dragged),
            legsMatchSavedState: !!after && after.a === moved.a && after.b === moved.b,
            moves: moved.moves,
            adjustments: moved.adjustments,
            explored: moved.explored,
            result: C.result(moved),
          },
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pyth Hex Lattice state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, 100000);
  const c = C.claims(s);
  const legs = C.legsFromTriangle(s.triangle);
  const u = { x: -s.a, y: s.b };
  const v = { x: s.a + s.b, y: s.a };
  const legSquares = c.skewedSquares.reduce((x, y) => x + y, 0);
  return {
    stateVersion,
    // The fields the page saved.
    a: s.a,
    b: s.b,
    mode: s.mode,
    triangle: polygon(s.triangle),
    offset: pt(s.offset),
    visits: { ...s.visits },
    adjustments: s.adjustments,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      legsFromTriangle: legs ? { a: legs.a, b: legs.b } : null,
      savedLegsMatchTriangle: !!legs && legs.a === s.a && legs.b === s.b,
      basis: { u: pt(u), v: pt(v) },
      latticeSpan: C.latticeSpan(s.a, s.b),
      areas: {
        cell: r6(c.cell),
        straightHexagon: r6(c.straight),
        skewedHexagon: r6(c.skewed),
        equal: C.near(c.straight, c.skewed),
      },
      squares: {
        c2: r6(c.c2),
        onHypotenuse: r6(c.straightSquare),
        onLegs: c.skewedSquares.map(r6),
        legTotal: r6(legSquares),
      },
      triangles: { areaOfEach: r6(c.triangles / 2), both: r6(c.triangles) },
      parahexagons: { straight: c.straightParahexagon, skewed: c.skewedParahexagon },
      sideLengths: { straight: c.straightSideLengths.map(r6), skewed: c.skewedSideLengths.map(r6) },
      pythagorasHolds:
        c.c2 === c.a2 + c.b2 && C.near(c.straightSquare, c.c2) && C.near(legSquares, c.c2),
      viewsVisited: C.MODES.filter((name) => s.visits[name]),
      result: C.result(s),
      note:
        "Track.state saves the two whole-number legs, the three triangle corners, the view, the overlay offset, the four views visited, the adjustment and move counts and the explored flag. The core reads the legs back from the saved corners with its rounded-pixel rule, then re-measures the lattices, hexagon areas and Proof #38 dissection from those legs. "
        + `${AREA_NOTE} ${DRAG_NOTE}`,
    },
  };
}
