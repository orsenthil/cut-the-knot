/*
 * run_game_logic actions and saved-position reader for the Necker cube.
 *
 * The real core is necker/necker-core.js, copied into src/generated/cores/ at
 * build time. It holds the whole picture: the eight projected vertices, the
 * twelve cube edges, the six face polygons, the three paint orders, and the
 * snapshot Track.state saves. The maths is that an oblique (orthographic)
 * projection draws the far square as an exact translate of the near one, so
 * there is no size or convergence cue to say which square is in front; shading
 * one of the two connecting walls tips the reading. There is no win or loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Vec = { x: number; y: number };
type State = { mode: number; vertex: number; width: number; height: number };
type Op = { fill?: string; edge?: number[]; color: string };
type Plate = {
  width: number; height: number; side: number; a: number; b: number; x0: number; y0: number;
  V: Vec[]; faces: Record<string, Vec[]>;
};
interface Core {
  MARGIN: number;
  MODES: number[];
  START_MODE: number;
  WIDTH: number;
  HEIGHT: number;
  start(o?: Json): State;
  legalMoves(): number[];
  edges(): number[][];
  facePolygons(): Record<string, number[]>;
  drawing(mode: number): Op[];
  description(s: State): string;
  layout(width: number, height: number): Plate;
}

const core = (): Core => cores.necker.NeckerCore as unknown as Core;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A finite, bounded number argument; a missing value falls back. */
function finiteNum(raw: unknown, key: string, fallback: number, min: number, max = 1e4): number {
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(raw)}`);
  }
  if (n < min || n > max) {
    throw new Error(`argument "${key}" must be between ${min} and ${max}, got ${n}`);
  }
  return n;
}

/** One of the applet's three radio buttons, checked against the real core. */
function modeArg(C: Core, raw: unknown, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || !C.legalMoves().includes(n)) {
    throw new Error(`argument "mode" must be one of ${C.legalMoves().join(", ")}, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A corner index into the eight projected vertices. */
function vertexArg(raw: unknown, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 7) {
    throw new Error(`argument "vertex" must be an integer from 0 to 7, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** Validate every recognised field that is present, even if an action does not use it. */
function validateArgs(C: Core, args: Json): void {
  const minSide = 2 * C.MARGIN + 20;
  if (args.mode !== undefined && args.mode !== null) modeArg(C, args.mode, C.START_MODE);
  if (args.vertex !== undefined && args.vertex !== null) vertexArg(args.vertex, 0);
  if (args.width !== undefined && args.width !== null) finiteNum(args.width, "width", C.WIDTH, minSide);
  if (args.height !== undefined && args.height !== null) finiteNum(args.height, "height", C.HEIGHT, minSide);
}

/** Which way the same twelve lines are read under a given shading mode. */
function readsAs(mode: number): string {
  if (mode === 0) return "upper square nearest; the shaded wall below it recedes";
  if (mode === 2) return "lower square nearest; the shaded wall above it recedes";
  return "ambiguous: either square can be the near face";
}

/** The fills and edge strokes the core paints for a mode, in paint order. */
function paint(C: Core, mode: number) {
  const ops = C.drawing(mode);
  return {
    shadedFaces: ops.filter((o) => o.fill !== undefined).map((o) => ({ face: o.fill, color: o.color })),
    edgeStrokes: ops.filter((o) => o.edge !== undefined).length,
  };
}

/** Rebuild a core state from saved fields, validating every field. */
function readState(C: Core, src: Json): State {
  const minSide = 2 * C.MARGIN + 20;
  return {
    mode: modeArg(C, src.mode, C.START_MODE),
    vertex: vertexArg(src.vertex, 0),
    width: finiteNum(src.width, "width", C.WIDTH, minSide),
    height: finiteNum(src.height, "height", C.HEIGHT, minSide),
  };
}

export function actions(): GameActions {
  return {
    cube_graph: {
      describe:
        "With optional `width` and `height` (default 400 by 300), reports the real cube drawing: eight projected corners, the twelve edges, the degree of each corner and the six faces. The lower square is an exact translate of the upper one, so the two squares are the same size and nothing in the wireframe marks either as nearer.",
      args: '{ "width": 400, "height": 300 }',
      run: (args) => {
        const C = core();
        validateArgs(C, args);
        const width = finiteNum(args.width, "width", C.WIDTH, 2 * C.MARGIN + 20);
        const height = finiteNum(args.height, "height", C.HEIGHT, 2 * C.MARGIN + 20);
        const plate = C.layout(width, height);
        const edges = C.edges();
        const degrees = plate.V.map((_, i) => edges.filter((e) => e[0] === i || e[1] === i).length);
        const faces = C.facePolygons();
        const upper = faces.B.map((i) => plate.V[i]);
        const lower = faces.T.map((i) => plate.V[i]);
        const shifts = upper.map((p, k) => ({ x: lower[k].x - p.x, y: lower[k].y - p.y }));
        const oneShift = shifts.every((s) => s.x === shifts[0].x && s.y === shifts[0].y);
        return {
          vertices: plate.V.map((p, i) => ({ index: i, x: p.x, y: p.y })),
          edgeList: edges,
          edges: edges.length,
          cornerDegrees: degrees,
          isCubeGraph: degrees.length === 8 && degrees.every((d) => d === 3) && edges.length === 12,
          faces,
          upperSquare: faces.B,
          lowerSquare: faces.T,
          shiftFromUpperToLower: shifts[0],
          lowerIsTranslateOfUpper: oneShift,
          euler: { V: 8, E: edges.length, F: Object.keys(faces).length, characteristic: 8 - edges.length + Object.keys(faces).length },
          why:
            `The core draws ${plate.V.length} corners joined by ${edges.length} edges, three at every corner. ` +
            (oneShift
              ? `Each corner of the lower square is the matching upper corner shifted by (${shifts[0].x}, ${shifts[0].y}); a translate keeps the size, so there is no perspective clue to which square is in front.`
              : "The two squares do not line up as a translate."),
        };
      },
    },

    readings: {
      describe:
        "For optional `mode` 0, 1 or 2 (default 1), reports what the real core paints in all three shading modes. Every mode draws the same twelve lines; mode 1 is an unshaded wireframe that fits both readings, while modes 0 and 2 shade opposite connecting walls and so suggest the upper or the lower square as the near face. There is no winning move.",
      args: '{ "mode": 1 }',
      run: (args) => {
        const C = core();
        validateArgs(C, args);
        const mode = modeArg(C, args.mode, C.START_MODE);
        const modes = C.legalMoves().map((m) => ({
          mode: m,
          readsAs: readsAs(m),
          description: C.description(C.start({ mode: m })),
          ...paint(C, m),
        }));
        const selected = modes.find((m) => m.mode === mode)!;
        return {
          selectedMode: mode,
          selected,
          modes,
          bothReadingsFitTheSameLines: edgesAgree(C),
          note:
            `In every mode the core strokes the same ${C.edges().length} edges; only the fills change. ` +
            "With no shading (mode 1) the flat picture is ambiguous: the upper square or the lower square can equally be the face nearest you. " +
            "Shading the wall below the upper square (mode 0) or above the lower square (mode 2) is the only cue that selects one reading.",
        };
      },
    },
  };
}

/** Whether all three paint orders stroke exactly the core's twelve edges. */
function edgesAgree(C: Core): boolean {
  const want = C.edges().map((e) => e.join("-")).sort().join("|");
  return C.MODES.every((m) => {
    const got = C.drawing(m).filter((o) => o.edge !== undefined).map((o) => (o.edge as number[]).join("-")).sort().join("|");
    return got === want;
  });
}

/**
 * Echo the saved fields Track.state wrote, then re-read the drawing with the
 * core: recompute the projected corners, the description, the shading and the
 * degree of the inspected corner, and say which reading the mode suggests.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported necker state version ${stateVersion}`);
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let s: State;
  let savedReadable = true;
  try {
    s = readState(C, src);
  } catch {
    s = C.start({});
    savedReadable = false;
  }

  const plate = C.layout(s.width, s.height);
  const savedV = Array.isArray(src.V) ? src.V : null;
  const savedMatchesV = Boolean(savedV)
    && (savedV as unknown[]).length === plate.V.length
    && plate.V.every((p, i) => {
      const q = (savedV as unknown[])[i];
      return isPlain(q) && Number(q.x) === p.x && Number(q.y) === p.y;
    });
  const edges = C.edges();
  const degree = edges.filter((e) => e[0] === s.vertex || e[1] === s.vertex).length;

  return {
    ...src,
    stateVersion,
    savedReadable,
    savedMatchesCore: savedReadable && savedMatchesV,
    reading: {
      mode: s.mode,
      description: C.description(s),
      readsAs: readsAs(s.mode),
      inspectedCorner: s.vertex,
      cornerPoint: plate.V[s.vertex],
      edgesAtCorner: degree,
      wireframeEdges: edges.length,
      ...paint(C, s.mode),
      bothReadingsFitTheSameLines: edgesAgree(C),
      result: null, // an illustration has no win or loss
    },
    note:
      `Track.state saved mode ${s.mode}, inspection corner ${s.vertex} and a ${s.width} by ${s.height} plate. ` +
      `The core reads ${degree} edges at corner ${s.vertex} and paints ${edges.length} edges; ` +
      `${readsAs(s.mode)}. The same lines fit both cubes, so this is a demonstration with no win or loss; the record only notes that it was explored.`,
  };
}
