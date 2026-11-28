/*
 * run_game_logic actions and saved-position reader for Possible Impossible.
 *
 * The real core is possible-impossible/possible-impossible-core.js, copied into
 * src/generated/cores/ at build time. It follows the applet's WrapPieces and
 * FlatPiece bytecode: a 24x24 grid cut into five flat parity-coloured patches,
 * the two upright arms turned -90 and +90 degrees about the x axis, the whole
 * scene scaled by 0.4 and drawn by an orthographic projection with a 45-degree
 * roll. Every number below is measured by that core (only the printing is
 * rounded), so the tutor cannot drift from the page. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Vec = { x: number; y: number; z: number };
type Projected = Pt & { depth: number };
type Quad = Vec[];
type Spec = { name: string; rotX: number; rect: number[] };
type Tile = { piece: number; name: string; color: string; corners: Quad };
type ScreenTile = { piece: number; name: string; color: string; points: Projected[]; depth: number };
type View = { yaw: number; pitch: number; zoom: number; transparent: boolean };
type State = View & {
  moves: number;
  explored: boolean;
  seenTransparent: boolean;
  seenOpaque: boolean;
};
type Range = { min: number; max: number };
type Dial = { y: number; x0: number; x1: number; key: "yaw" | "pitch"; range: Range };
type Core = {
  N_SIZE: number; HALF: number; QUARTER: number; SCENE_SCALE: number;
  ROLL: number; CENTRE: Pt; PIXELS: number;
  RANGES: { yaw: Range; pitch: Range; zoom: Range };
  DIALS: { Turn: Dial; Tilt: Dial };
  DEFAULT: View;
  PIECE_SPECS: Spec[];
  GROUPS: Array<{ name: string; pieces: number[] }>;
  tileColor(i: number, j: number): string;
  pieceTiles(x0: number, x1: number, y0: number, y1: number): { blue: Quad[]; green: Quad[] };
  rotateX(p: Vec, theta: number): Vec;
  sceneTiles(): Tile[];
  project(p: Vec, s: State): Projected;
  tilesOnScreen(s: State): ScreenTile[];
  describe(s: State): string;
  start(options?: Json): State;
  normalize(options?: Json): State;
  legalMoves(): Json[];
  dialPoint(name: string, s: State): Pt | null;
  angleFromDial(name: string, point: Pt | null): number | null;
  adjust(s: State, patch: Json): State;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["possible-impossible"].PossibleImpossibleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function asPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v) && v.length === 2) {
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function vecArg(args: Json, key: string, fallback: Vec): Vec {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  if (!isPlain(v)) throw new Error(`argument "${key}" must be { x, y, z }`);
  const coord = (name: string): number => {
    const n = Number(v[name]);
    if (!Number.isFinite(n)) throw new Error(`argument "${key}.${name}" must be a finite number`);
    return n;
  };
  return { x: coord("x"), y: coord("y"), z: coord("z") };
}

const vec = (p: Vec) => ({ x: r6(p.x), y: r6(p.y), z: r6(p.z) });
const pt = (p: Pt | null | undefined) =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;

/** A real core state; omitted view fields keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a JSON object");
  const moves = Math.trunc(numArg(args, "moves", 0));
  if (moves < 0) throw new Error('argument "moves" must not be negative');
  const options: Json = {
    yaw: numArg(args, "yaw", C.DEFAULT.yaw),
    pitch: numArg(args, "pitch", C.DEFAULT.pitch),
    zoom: numArg(args, "zoom", C.DEFAULT.zoom),
    transparent: boolArg(args, "transparent", C.DEFAULT.transparent),
    moves,
    explored: boolArg(args, "explored", false),
  };
  // Let the core derive the seen flags when the page did not save them.
  if (args.seenTransparent !== undefined && args.seenTransparent !== null) {
    options.seenTransparent = boolArg(args, "seenTransparent", false);
  }
  if (args.seenOpaque !== undefined && args.seenOpaque !== null) {
    options.seenOpaque = boolArg(args, "seenOpaque", true);
  }
  return C.start(options);
}

/** Exactly the fields Track.state saves, rounded only for display. */
const stateOut = (C: Core, s: State) => ({
  yaw: r6(s.yaw), pitch: r6(s.pitch), zoom: r6(s.zoom),
  transparent: s.transparent === true,
  moves: s.moves,
  explored: s.explored === true,
  seenTransparent: s.seenTransparent === true,
  seenOpaque: s.seenOpaque === true,
});

/** What the camera and the 576 projected quads say about one view. */
function viewReading(C: Core, s: State) {
  const origin = C.project({ x: 0, y: 0, z: 0 }, s);
  const drawn = C.tilesOnScreen(s);
  const depths = drawn.map((t) => t.depth);
  return {
    description: C.describe(s),
    dialHandles: { Turn: pt(C.dialPoint("Turn", s)), Tilt: pt(C.dialPoint("Tilt", s)) },
    centreOfScene: { x: r6(origin.x), y: r6(origin.y), depth: r6(origin.depth) },
    tiles: drawn.length,
    depthRange: { farthest: r6(Math.min(...depths)), nearest: r6(Math.max(...depths)) },
    paintOrderFarToNear: drawn.every((t, i) => i === 0 || drawn[i - 1].depth <= t.depth),
    result: C.result(s),
  };
}

const PATCHES_NOTE =
  "The five rects replay the applet's five CreatePiece calls: 144 + 72 + 144 + 72 + 144 = 576 unit squares, split evenly by the parity of i + j (Java's remainder rule also makes negative indices alternate). The 'plane' column is measured from the transformed corners of each patch, not assumed: the two arms lie in z = 0 and the middle strip in y = 0, so one flat sheet can draw three apparent rings. This is a demo, so there is no win or loss — the first exploration simply ends the play as done.";
const TURNS_NOTE =
  "Transform3D.rotX(-90 degrees) sends (x, y, z) to (x, z, -y) and rotX(+90 degrees) sends it to (x, -z, y); both keep y = 0 quads in the plane z = 0, while the unturned middle strip stays in y = 0. The plane column is measured from every transformed corner of all 576 tiles, so an unexpected tilt would show up as 'tilted' rather than being hidden by the story.";
const PROJECT_NOTE =
  "The core rotates by yaw about y, then pitch about x, then rolls the screen 45 degrees and scales by PIXELS times zoom about the view-box centre; depth is the rotated z and is used only to paint far tiles first. Because zoom multiplies the offsets from the centre, it changes the size but not a single join, which is why turning the paper dissolves the 'linked rings' illusion.";
const CONTROL_NOTE =
  "The page keeps one plain state and every control calls the core's move(): a real change counts as one move, sets explored, and remembers whether transparency was seen. 'done' is the core's only result because this is a demo, and an unknown or badly typed move is rejected instead of being silently applied.";

export function actions(): GameActions {
  return {
    five_patches: {
      describe:
        "The applet cuts a 24x24 sheet into five flat parity-coloured patches — a 12x12 and a 6x12 for each upright arm and a 12x12 middle strip — giving 576 unit squares, 288 blue and 288 green; a square at grid position (i, j) is blue when i+j is even and green when it is odd. Replay the five CreatePiece calls with the real core, count each patch and see where it lands; pass piece (0-4) to inspect one patch.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a JSON object");
        const C = core();
        const tiles = C.sceneTiles();
        let chosen: number[];
        if (args.piece === undefined || args.piece === null) {
          chosen = C.PIECE_SPECS.map((_, i) => i);
        } else {
          const n = Number(args.piece);
          if (!Number.isInteger(n) || n < 0 || n >= C.PIECE_SPECS.length) {
            throw new Error(`argument "piece" must be an integer from 0 to ${C.PIECE_SPECS.length - 1}, got ${JSON.stringify(args.piece)}`);
          }
          chosen = [n];
        }
        const patches = chosen.map((i) => {
          const spec = C.PIECE_SPECS[i];
          const rect = spec.rect;
          const parts = C.pieceTiles(rect[0], rect[1], rect[2], rect[3]);
          const corners = tiles.filter((t) => t.piece === i).flatMap((t) => t.corners);
          const maxY = Math.max(...corners.map((p) => Math.abs(p.y)));
          const maxZ = Math.max(...corners.map((p) => Math.abs(p.z)));
          return {
            index: i,
            name: spec.name,
            group: C.GROUPS.find((g) => g.pieces.includes(i))?.name ?? null,
            rect: rect.map((n) => r6(n)),
            rotXDegrees: r6((spec.rotX * 180) / Math.PI),
            blue: parts.blue.length,
            green: parts.green.length,
            squares: parts.blue.length + parts.green.length,
            planeInScene: maxZ < 1e-9 ? "z = 0" : maxY < 1e-9 ? "y = 0" : "tilted",
          };
        });
        const count = (colour: string) => tiles.filter((t) => t.color === colour).length;
        const paritySamples = [[0, 0], [1, 0], [-1, 0], [-1, -1]].map(([i, j]) => ({
          i, j, color: C.tileColor(i, j),
        }));
        return {
          grid: C.N_SIZE,
          sceneScale: C.SCENE_SCALE,
          selectedPiece: chosen.length === C.PIECE_SPECS.length ? null : chosen[0],
          patches,
          wholeScene: {
            tiles: tiles.length,
            blue: count("blue"),
            green: count("green"),
            groups: C.GROUPS.map((g) => g.name),
          },
          paritySamples,
          note: PATCHES_NOTE,
        };
      },
    },

    crease_turns: {
      describe:
        "One arm is turned -90 degrees and the other +90 degrees about the x axis — the two folds that make a flat sheet look like three linked rings — giving the maps (x,y,z) -> (x,z,-y) and (x,y,z) -> (x,-z,y). Apply the core's own rotX to a sample point (pass point {x,y,z} to choose one) and to all 576 tiles, and report which coordinate plane each patch ends in.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a JSON object");
        const C = core();
        const sample = vecArg(args, "point", { x: 1, y: 3, z: 2 });
        const clockwise = C.rotateX(sample, -Math.PI / 2);
        const counter = C.rotateX(sample, Math.PI / 2);
        const targetClockwise = { x: sample.x, y: sample.z, z: -sample.y };
        const targetCounter = { x: sample.x, y: -sample.z, z: sample.y };
        const same = (a: Vec, b: Vec) =>
          Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;
        const tiles = C.sceneTiles();
        const patches = C.PIECE_SPECS.map((spec, i) => {
          const corners = tiles.filter((t) => t.piece === i).flatMap((t) => t.corners);
          const maxY = Math.max(...corners.map((p) => Math.abs(p.y)));
          const maxZ = Math.max(...corners.map((p) => Math.abs(p.z)));
          return {
            index: i,
            name: spec.name,
            rotXDegrees: r6((spec.rotX * 180) / Math.PI),
            rotatedPoint: vec(C.rotateX(sample, spec.rotX)),
            plane: maxZ < 1e-9 ? "z = 0" : maxY < 1e-9 ? "y = 0" : "tilted",
            maxAbsY: sig(maxY),
            maxAbsZ: sig(maxZ),
          };
        });
        return {
          sample: vec(sample),
          maps: {
            clockwise: {
              rotXDegrees: -90, from: vec(sample), to: vec(clockwise),
              expected: vec(targetClockwise), holds: same(clockwise, targetClockwise),
            },
            counterclockwise: {
              rotXDegrees: 90, from: vec(sample), to: vec(counter),
              expected: vec(targetCounter), holds: same(counter, targetCounter),
            },
          },
          patches,
          tilesChecked: tiles.length,
          allInCoordinatePlanes: patches.every((p) => p.plane !== "tilted"),
          note: TURNS_NOTE,
        };
      },
    },

    project_view: {
      describe:
        "The drawing is an orthographic projection with a 45-degree roll: depth fixes the far-to-near paint order, and zoom only multiplies distances from the centre, never changing which edges meet. Project a probe point through the core at your Turn (yaw), Tilt (pitch), zoom and transparency — each clamped to the page's dial ranges — and report the dial handles, the spoken description and the painted tiles.",
      args: '{"yaw":-32,"pitch":20,"zoom":1,"transparent":false}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const probe: Vec = { x: 2, y: 3, z: 4 };
        const here = C.project(probe, s);
        const closer = C.move(s, { type: "zoom", delta: 1 });
        if (!closer) throw new Error("the core refused the zoom step");
        const there = C.project(probe, closer);
        const factor = closer.zoom / s.zoom;
        const scaled = {
          x: C.CENTRE.x + (here.x - C.CENTRE.x) * factor,
          y: C.CENTRE.y + (here.y - C.CENTRE.y) * factor,
        };
        const onlyScales =
          Math.abs(there.x - scaled.x) < 1e-6 &&
          Math.abs(there.y - scaled.y) < 1e-6 &&
          Math.abs(there.depth - here.depth) < 1e-9;
        return {
          view: stateOut(C, s),
          ...viewReading(C, s),
          ranges: { yaw: C.RANGES.yaw, pitch: C.RANGES.pitch, zoom: C.RANGES.zoom },
          rollDegrees: r6((C.ROLL * 180) / Math.PI),
          pixelsPerUnit: C.PIXELS,
          probe: vec(probe),
          projection: {
            at: { x: r6(here.x), y: r6(here.y), depth: r6(here.depth) },
            atCloserZoom: { x: r6(there.x), y: r6(there.y), depth: r6(there.depth) },
            zoomUsed: r6(closer.zoom),
            factor: r6(factor),
            onlyScales,
          },
          note: PROJECT_NOTE,
        };
      },
    },

    orbit_control: {
      describe:
        "A control change is a move in this demo: a dial drag (dial with name Turn or Tilt and a point), a zoom step (delta 1 or -1), a transparency switch (on true or false), an adjust patch or reset all rebuild the same saved state and count as one move once something changed. Apply one through the core and see the state before and after, the requested dial angle and the 'done' result; unknown moves and badly typed arguments are rejected.",
      args: '{"yaw":-32,"pitch":20,"zoom":1,"move":{"type":"zoom","delta":1}}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a JSON object");
        const C = core();
        const s = readState(C, args);
        const raw = args.move;
        if (!isPlain(raw)) throw new Error('argument "move" must be a JSON object naming one of the page\'s controls');
        const type = String(raw.type ?? "");
        const allowed = new Set([...C.legalMoves().map((m) => String(m.type)), "adjust"]);
        if (!allowed.has(type)) {
          throw new Error(`argument "move.type" must be one of ${[...allowed].join(", ")}, got ${JSON.stringify(raw.type)}`);
        }
        let move: Json;
        let requestedAngle: number | null = null;
        if (type === "dial") {
          const name = String(raw.name ?? "");
          if (name !== "Turn" && name !== "Tilt") {
            throw new Error(`argument "move.name" must be Turn or Tilt, got ${JSON.stringify(raw.name)}`);
          }
          const point = asPoint(raw.point, 'argument "move.point"');
          const angle = C.angleFromDial(name, point);
          if (angle === null || !Number.isFinite(angle)) {
            throw new Error(`the core cannot read an angle from that ${name} dial point`);
          }
          requestedAngle = angle;
          move = { type, name, point };
        } else if (type === "zoom") {
          const delta = numArg(raw, "delta", NaN);
          if (delta !== 1 && delta !== -1) {
            throw new Error(`argument "move.delta" must be 1 or -1, got ${JSON.stringify(raw.delta)}`);
          }
          move = { type, delta };
        } else if (type === "transparent") {
          if (typeof raw.on !== "boolean") {
            throw new Error(`argument "move.on" must be true or false, got ${JSON.stringify(raw.on)}`);
          }
          move = { type, on: raw.on };
        } else if (type === "adjust") {
          if (!isPlain(raw.patch)) throw new Error('argument "move.patch" must be a JSON object');
          const patch: Json = {};
          for (const key of ["yaw", "pitch", "zoom"]) {
            if (raw.patch[key] !== undefined && raw.patch[key] !== null) patch[key] = numArg(raw.patch, key, 0);
          }
          if (raw.patch.moves !== undefined && raw.patch.moves !== null) {
            const n = Math.trunc(numArg(raw.patch, "moves", 0));
            if (n < 0) throw new Error('argument "move.patch.moves" must not be negative');
            patch.moves = n;
          }
          for (const key of ["transparent", "explored", "seenTransparent", "seenOpaque"]) {
            if (raw.patch[key] !== undefined && raw.patch[key] !== null) patch[key] = boolArg(raw.patch, key, false);
          }
          if (Object.keys(patch).length === 0) throw new Error('argument "move.patch" needs at least one view field to adjust');
          move = { type, patch };
        } else {
          move = { type: "reset" };
        }
        const next = C.move(s, move);
        if (!next) throw new Error(`the core rejected that ${type} move`);
        const keys: Array<keyof State> = ["yaw", "pitch", "zoom", "transparent"];
        return {
          move: { ...move, requestedAngle: requestedAngle === null ? null : r6(requestedAngle) },
          before: { ...stateOut(C, s), description: C.describe(s) },
          after: { ...stateOut(C, next), description: C.describe(next) },
          changed: keys.filter((key) => s[key] !== next[key]),
          movesAdded: next.moves - s.moves,
          dialHandlesAfter: {
            Turn: pt(C.dialPoint("Turn", next)), Tilt: pt(C.dialPoint("Tilt", next)),
          },
          result: C.result(next),
          legalMoves: C.legalMoves(),
          note: CONTROL_NOTE,
        };
      },
    },
  };
}

/** Echo what Track.state saved, then re-measure that view with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported possible-impossible state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    ...stateOut(C, s),
    reading: {
      ...viewReading(C, s),
      grid: C.N_SIZE,
      sceneScale: C.SCENE_SCALE,
      patches: C.GROUPS.map((g) => ({ name: g.name, pieces: g.pieces })),
      legalMoves: C.legalMoves(),
      note:
        "Track.state saves the camera's yaw, pitch and zoom, the transparency switch, the move count, the explored flag and the two seen flags; the core rebuilds that view, projects all 576 tiles and paints them far to near. "
        + `${PROJECT_NOTE} ${PATCHES_NOTE}`,
    },
  };
}
