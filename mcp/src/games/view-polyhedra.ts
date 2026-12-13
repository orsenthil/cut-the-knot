/*
 * run_game_logic actions and saved-position reader for the Polyhedra Viewer.
 *
 * The five Platonic solids are the applet's own .mkk model files, recovered
 * from the Internet Archive (cut-the-knot.org's polyhedraModels folder) and
 * embedded in the core as text. The loader reads a file's scale and vertices,
 * keeps one extra point at the end as the centre, and divides the vertex sum
 * by the vertex count PLUS ONE rather than the count: an applet quirk that
 * changes nothing for these five solids, whose vertices are symmetric about
 * the origin. A model is a list of vertices plus faces, each face a ring of
 * vertex numbers, so V - E + F = 2 for all five: 4-6+4, 8-12+6, 6-12+8,
 * 20-30+12, 12-30+20. The cube and octahedron are duals, as are the
 * dodecahedron and icosahedron, and the tetrahedron is its own dual.
 * Turning is one 3x3 rotation R = Rx*Ry*Rz applied to every vertex and face
 * normal; drawing is a perspective division, each point multiplied by
 * eye/(eye - z) with eye 3 (perspective on) or 10000 (off). Board units are
 * the page's SVG, 460 by 380, x to the right and y downwards. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface ModelGeom {
  points: number[][];
  faces: number[][];
  normals: number[][];
}

interface Counts {
  vertices: number;
  edges: number;
  faces: number;
}

interface PolyState {
  model: string;
  yaw: number;
  pitch: number;
  zoom: number;
  mode: string;
  frame: boolean;
  transparent: boolean;
  perspective: boolean;
  hidden: number[];
  explored: boolean;
}

interface FaceView {
  index: number;
  points: number[][];
  depth: number;
  normal: number[];
  front: boolean;
  brightness: number;
  hidden: boolean;
}

interface Projection {
  model: string;
  title: string;
  counts: Counts;
  euler: number;
  faces: FaceView[];
  order: number[];
  eye: number;
  scale: number;
}

/* The core's real exports, nothing more. */
interface ViewPolyhedraCoreType {
  MODEL_NAMES: string[];
  MODEL_TEXT: Record<string, string>;
  VIEW: { width: number; height: number };
  ZOOM_MIN: number;
  ZOOM_MAX: number;
  EYE_PERSPECTIVE: number;
  EYE_PARALLEL: number;
  modelNames(): string[];
  title(name: string): string;
  model(name: string): ModelGeom;
  parseModel(text: string): ModelGeom;
  matMul(a: number[][], b: number[][]): number[][];
  rotationMatrix(rx: number, ry: number, rz: number): number[][];
  applyMatrix(p: number[], R: number[][]): number[];
  edgeList(faces: number[][]): [number, number][];
  counts(geom: ModelGeom): Counts;
  euler(geom: ModelGeom): number;
  start(options?: { model?: string; yaw?: number; pitch?: number }): PolyState;
  setModel(state: PolyState, name: string): PolyState;
  setMode(state: PolyState, mode: string): PolyState;
  setFrame(state: PolyState, on: boolean): PolyState;
  setTransparent(state: PolyState, on: boolean): PolyState;
  setPerspective(state: PolyState, on: boolean): PolyState;
  rotate(state: PolyState, dx: number, dy: number): PolyState;
  zoomBy(state: PolyState, k: number): PolyState;
  toggleFace(state: PolyState, index: number): PolyState;
  showAllFaces(state: PolyState): PolyState;
  reset(state: PolyState): PolyState;
  project(state: PolyState): Projection;
  polygonContains(points: number[][], x: number, y: number): boolean;
  faceAt(projection: Projection, x: number, y: number): number;
  describe(state: PolyState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ViewPolyhedraCoreType => {
  const entry = (cores as unknown as Record<string, { ViewPolyhedraCore: ViewPolyhedraCoreType } | undefined>)["view-polyhedra"];
  if (!entry?.ViewPolyhedraCore) {
    throw new Error(
      'the generated cores have no "view-polyhedra" entry yet: add ' +
      '"view-polyhedra/view-polyhedra-core.js": ["ViewPolyhedraCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ViewPolyhedraCore;
};

const DUAL: Record<string, string> = {
  tetrahedron: "tetrahedron",
  cube: "octahedron",
  octahedron: "cube",
  dodecahedron: "icosahedron",
  icosahedron: "dodecahedron",
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const degrees = (radians: number): number => r3((radians * 180) / Math.PI);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const NOTE =
  "Board units are the page's SVG, 460 by 380: x to the right and y downwards. yaw turns the solid left-right and pitch " +
  "up-down, in radians (degrees are given too); pitch is clamped to just under a right angle. Perspective on divides each " +
  "point by (eye - z) with eye = 3, off with eye = 10000 (almost a parallel drawing). A face is front-facing when its " +
  "projected ring winds the front way, and the paint order lists faces far to near. V - E + F = 2 for every Platonic solid.";

const modelArg = (C: ViewPolyhedraCoreType, v: unknown): string => {
  if (typeof v !== "string" || C.MODEL_NAMES.indexOf(v) < 0) {
    throw new Error(`argument "model" must be one of ${C.MODEL_NAMES.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v;
};

const modeArg = (C: ViewPolyhedraCoreType, v: unknown): string => {
  if (v !== "frame" && v !== "solid") throw new Error(`argument "mode" must be "frame" or "solid", got ${JSON.stringify(v)}`);
  return v;
};

const boolArg = (args: Json, key: string): boolean | undefined => {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
};

const zoomArg = (C: ViewPolyhedraCoreType, v: unknown): number => {
  const zoom = Number(v);
  if (!Number.isFinite(zoom) || zoom < C.ZOOM_MIN || zoom > C.ZOOM_MAX) {
    throw new Error(`zoom must be a number from ${C.ZOOM_MIN} to ${C.ZOOM_MAX}, got ${JSON.stringify(v)}`);
  }
  return zoom;
};

/** Face numbers: whole, in range, no repeats. */
const hiddenList = (v: unknown, faceCount: number, where: string): number[] => {
  if (!Array.isArray(v)) throw new Error(`${where} must be an array of face numbers, got ${JSON.stringify(v)}`);
  const seen = new Set<number>();
  const out: number[] = [];
  v.forEach((x, i) => {
    if (!Number.isInteger(x) || (x as number) < 0 || (x as number) >= faceCount) {
      throw new Error(`${where}[${i}] must be a whole face number from 0 to ${faceCount - 1}, got ${JSON.stringify(x)}`);
    }
    const index = x as number;
    if (seen.has(index)) throw new Error(`${where}[${i}] repeats face ${index}`);
    seen.add(index);
    out.push(index);
  });
  return out.sort((a, b) => a - b);
};

/** The position the projection action describes, built through the core's own setters. */
function stateFrom(C: ViewPolyhedraCoreType, args: Json): PolyState {
  const model = args["model"] === undefined ? C.MODEL_NAMES[0] : modelArg(C, args["model"]);
  let s = C.rotate(C.start({ model, yaw: 0, pitch: 0 }), num(args, "yaw", 0.7), num(args, "pitch", -0.5));
  if (args["zoom"] !== undefined) s = C.zoomBy(s, zoomArg(C, args["zoom"]));
  if (args["mode"] !== undefined) s = C.setMode(s, modeArg(C, args["mode"]));
  const frame = boolArg(args, "frame");
  if (frame !== undefined) s = C.setFrame(s, frame);
  const transparent = boolArg(args, "transparent");
  if (transparent !== undefined) s = C.setTransparent(s, transparent);
  const perspective = boolArg(args, "perspective");
  if (perspective !== undefined) s = C.setPerspective(s, perspective);
  if (args["hidden"] !== undefined) {
    for (const index of hiddenList(args["hidden"], C.model(model).faces.length, 'argument "hidden"')) {
      s = C.toggleFace(s, index);
    }
  }
  return s;
}

/** Every vertex's screen point, read back from the projected faces (the core projects no separate vertex list). */
function projectedVertices(C: ViewPolyhedraCoreType, s: PolyState, p: Projection): Json[] {
  const geom = C.model(s.model);
  const screen: (number[] | null)[] = geom.points.slice(0, -1).map(() => null);
  for (const face of p.faces) {
    geom.faces[face.index].forEach((vertex, i) => {
      if (!screen[vertex]) screen[vertex] = face.points[i];
    });
  }
  return screen.map((v, i) => ({ vertex: i, x: v ? r3(v[0]) : null, y: v ? r3(v[1]) : null }));
}

/** The core's reading of a position: counts, Euler's sum, visibility and the projection. */
function view(C: ViewPolyhedraCoreType, s: PolyState) {
  const p = C.project(s);
  const base = {
    model: p.model,
    title: p.title,
    counts: p.counts,
    euler: p.euler,
    facesFront: p.faces.filter((f) => f.front).length,
    facesVisible: p.faces.filter((f) => f.front && !f.hidden).length,
    hidden: s.hidden.slice(),
    angles: {
      yaw: r3(s.yaw),
      pitch: r3(s.pitch),
      yawDegrees: degrees(s.yaw),
      pitchDegrees: degrees(s.pitch),
    },
    zoom: r3(s.zoom),
    options: { mode: s.mode, frame: s.frame, transparent: s.transparent, perspective: s.perspective },
    eye: p.eye,
    scale: r3(p.scale),
    status: C.describe(s),
  };
  return { p, base };
}

export function actions(): GameActions {
  return {
    counts: {
      describe:
        "Count the vertices, edges and faces of a Platonic solid from its model file and check Euler's formula V - E + F = 2, naming its dual. With no `model`, all five solids are counted.",
      args: '{ "model": "dodecahedron" }',
      run: (args) => {
        const C = core();
        const names = args["model"] === undefined ? C.modelNames() : [modelArg(C, args["model"])];
        const solids = names.map((name) => {
          const geom = C.model(name);
          const c = C.counts(geom);
          const chi = C.euler(geom);
          return {
            model: name,
            title: C.title(name),
            vertices: c.vertices,
            edges: c.edges,
            faces: c.faces,
            euler: chi,
            checksOut: chi === 2,
            dual: DUAL[name],
          };
        });
        return { solids, note: NOTE };
      },
    },

    projection: {
      describe:
        "Project one solid at chosen angles and report the picture: yaw and pitch in radians, zoom, perspective on or off, the rendering flags and any hidden faces. Returns each face's screen polygon in board units, which faces face the camera, the far-to-near paint order and every projected vertex.",
      args: '{ "model": "dodecahedron", "yaw": 0.9, "pitch": -0.4, "zoom": 1, "perspective": true }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const { p, base } = view(C, s);
        return {
          ...base,
          paintOrder: p.order,
          projectedVertices: projectedVertices(C, s, p),
          faces: p.faces.map((f) => ({
            index: f.index,
            front: f.front,
            hidden: f.hidden,
            brightness: r3(f.brightness),
            depth: r3(f.depth),
            points: f.points.map(([x, y]) => [r3(x), r3(y)]),
          })),
          note: NOTE,
        };
      },
    },

    hide_face: {
      describe:
        "Take one face away or put it back by its number (0 to F - 1), exactly as right-clicking it on the page does, and report the hidden faces and what is left facing you. Give `hidden` (an array of face numbers) to set several at once instead of `face`.",
      args: '{ "model": "cube", "face": 0 }',
      run: (args) => {
        const C = core();
        const model = args["model"] === undefined ? C.MODEL_NAMES[0] : modelArg(C, args["model"]);
        const faceCount = C.model(model).faces.length;
        if (args["hidden"] === undefined && args["face"] === undefined) throw new Error('give "face" or "hidden"');
        let s = C.start({ model });
        if (args["hidden"] !== undefined) {
          for (const index of hiddenList(args["hidden"], faceCount, 'argument "hidden"')) s = C.toggleFace(s, index);
        }
        if (args["face"] !== undefined) {
          const index = num(args, "face");
          if (!Number.isInteger(index) || index < 0 || index >= faceCount) {
            throw new Error(`argument "face" must be a whole number from 0 to ${faceCount - 1}, got ${JSON.stringify(args["face"])}`);
          }
          s = C.toggleFace(s, index);
        }
        const { base } = view(C, s);
        return { model, title: C.title(model), faceCount, hidden: s.hidden, facesVisible: base.facesVisible, status: base.status };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Polyhedra Viewer state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Polyhedra Viewer position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Polyhedra Viewer position: ${why}`);
  };
  const model = typeof state.model === "string" && C.MODEL_NAMES.indexOf(state.model) >= 0
    ? state.model
    : bad(`"model" must be one of ${C.MODEL_NAMES.join(", ")}, got ${JSON.stringify(state.model)}`);
  const faceCount = C.model(model).faces.length;
  const angle = (key: string): number => (finite(state[key]) ? (state[key] as number) : bad(`"${key}" must be a finite angle in radians, got ${JSON.stringify(state[key])}`));
  const yaw = angle("yaw");
  const pitch = angle("pitch");
  const zoom = finite(state.zoom) && state.zoom >= C.ZOOM_MIN && state.zoom <= C.ZOOM_MAX
    ? state.zoom
    : bad(`"zoom" must be a number from ${C.ZOOM_MIN} to ${C.ZOOM_MAX}, got ${JSON.stringify(state.zoom)}`);
  const mode = state.mode === "frame" || state.mode === "solid"
    ? state.mode
    : bad(`"mode" must be "frame" or "solid", got ${JSON.stringify(state.mode)}`);
  const flag = (key: string): boolean => (typeof state[key] === "boolean" ? (state[key] as boolean) : bad(`"${key}" must be true or false, got ${JSON.stringify(state[key])}`));
  const frame = flag("frame");
  const transparent = flag("transparent");
  const perspective = flag("perspective");
  const hidden = hiddenList(state.hidden, faceCount, 'saved "hidden"');
  if (state.explored !== undefined && typeof state.explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(state.explored)}`);
  const s: PolyState = { model, yaw, pitch, zoom, mode, frame, transparent, perspective, hidden, explored: state.explored === true };
  const { p, base } = view(C, s);
  return {
    valid: true,
    ...base,
    explored: s.explored,
    projectedVertices: projectedVertices(C, s, p),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: a picture to turn and take faces from. facesVisible counts the faces both " +
      "facing the camera and not hidden. " + NOTE,
  };
}
