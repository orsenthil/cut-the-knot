/*
 * run_game_logic actions and saved-position reader for Occluder Importance.
 *
 * Both the actions and position() call the game's real core
 * (occluder-importance/ in the site), copied into src/generated/cores/ at
 * build time. The core fixes the geometry: a regular n-gon is translated by
 * Inradius*(cos phi, sin phi), phi = 2*pi*frame/100, behind stationary m-gon
 * occluders whose fill is a shade mix of dark green with the background.
 * The page's "loses its identity" / "segments appropriate their endpoints"
 * claims are about what the eye sees, so they are reported verbatim with
 * `perceived: null` rather than tested. This is NOT Occluded Wheel: that
 * sibling applet is Roget's Palisade illusion, a rotating wheel behind a
 * horizontally moving picket fence. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["occluder-importance"].OccluderImportanceCore;
type Core = ReturnType<typeof core>;
type State = {
  side: number;
  delay: number;
  shade: number;
  rotShape: number;
  occluderShape: number;
  frame: number;
  running: boolean;
  touches: number;
};
type Point = { x: number; y: number };
type Colour = { r: number; g: number; b: number };
type Geometry = {
  center: Point;
  radius: number;
  fixed: Point[];
  occluders: Point[][];
  inradius: number;
  angle: number;
  offset: Point;
  object: Point[];
  objectSides: number;
  occluderSides: number;
  color: Colour;
  interval: number;
  shadeFraction: number;
};

const SAVED_FIELDS = [
  "side", "delay", "shade", "rotShape", "occluderShape", "frame", "running", "touches",
] as const;

const round = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Point): Point => ({ x: round(p.x), y: round(p.y) });
const colourHex = (c: Colour): string =>
  `#${[c.r, c.g, c.b].map((v) => clampByte(v).toString(16).padStart(2, "0")).join("")}`;
const clampByte = (v: number): number => Math.max(0, Math.min(255, Math.trunc(v)));

/** The page hands the core FCOLOR/BCOLOR without a leading '#'. */
function readBackground(args: Json): string {
  const v = args.background;
  if (v === undefined || v === null) return "#ffffff";
  if (typeof v !== "string" || !/^#?[0-9a-fA-F]{6}$/.test(v)) {
    throw new Error('"background" must be a six-digit hex colour such as "#ffffff"');
  }
  return v.startsWith("#") ? v : `#${v}`;
}

function readShape(C: Core, args: Json, key: "rotShape" | "occluderShape", fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const codes = C.SHAPE_CODES as Record<string, number>;
  if (typeof v === "string") {
    if (!Object.prototype.hasOwnProperty.call(codes, v)) {
      throw new Error(`"${key}" must be one of ${C.SHAPE_NAMES.join(", ")} or a code 0-3`);
    }
    return codes[v];
  }
  const n = num(args, key);
  if (!Number.isInteger(n) || n < 0 || n >= C.SHAPE_NAMES.length) {
    throw new Error(`"${key}" must be a shape code from 0 to ${C.SHAPE_NAMES.length - 1}`);
  }
  return n;
}

/**
 * Validate the caller's options and let the real core build/change the state.
 * Out-of-range scrollbar values are rejected instead of being silently
 * clipped by the core, so a tutor cannot ask for a picture the page cannot show.
 */
function readState(C: Core, args: Json, base?: State): State {
  let s: State = { ...(base ?? (C.start() as State)) };
  for (const name of ["side", "delay", "shade"] as const) {
    if (args[name] === undefined || args[name] === null) continue;
    const value = num(args, name);
    const [lo, hi] = C.LIMITS[name];
    if (!Number.isInteger(value) || value < lo || value > hi) {
      throw new Error(`"${name}" must be an integer from ${lo} to ${hi}`);
    }
    s = C.setParam(s, name, value) as State;
  }
  if (args.frame !== undefined && args.frame !== null) {
    const value = num(args, "frame");
    if (!Number.isInteger(value) || value < 0 || value >= C.FRAMES) {
      throw new Error(`"frame" must be an integer from 0 to ${C.FRAMES - 1}`);
    }
    s = C.setParam(s, "frame", value) as State;
  }
  for (const which of ["rotShape", "occluderShape"] as const) {
    const code = readShape(C, args, which, s[which]);
    s = C.setShape(s, which, code) as State;
  }
  if (args.running !== undefined && args.running !== null) {
    if (typeof args.running !== "boolean") throw new Error('"running" must be true or false');
    s = C.setRunning(s, args.running) as State;
  }
  return s;
}

/** A saved position must contain all fields the page writes with Track.state. */
function readSaved(C: Core, state: Json): State {
  for (const key of SAVED_FIELDS) {
    if (state[key] === undefined || state[key] === null) {
      throw new Error(`saved position is missing "${key}"`);
    }
  }
  const touches = num(state, "touches");
  if (!Number.isInteger(touches) || touches < 0) {
    throw new Error('"touches" must be a non-negative integer');
  }
  return readState(C, state, C.start() as State);
}

function readList(args: Json, key: string, fallback: number[], lo: number, hi: number): number[] {
  const v = args[key];
  if (v === undefined || v === null) return fallback.slice();
  const values = numArray(args, key);
  if (values.length === 0 || values.length > 20) {
    throw new Error(`"${key}" must be an array of 1 to 20 integers`);
  }
  for (const value of values) {
    if (!Number.isInteger(value) || value < lo || value > hi) {
      throw new Error(`every "${key}" entry must be an integer from ${lo} to ${hi}`);
    }
  }
  return values;
}

const sideLengths = (points: Point[]): number[] =>
  points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    return round(Math.hypot(q.x - p.x, q.y - p.y));
  });

/** The moving object must be the fixed polygon plus one common vector. */
function translation(fixed: Point[], object: Point[], offset: Point) {
  let worst = 0;
  for (let i = 0; i < fixed.length; i++) {
    worst = Math.max(
      worst,
      Math.abs(object[i].x - fixed[i].x - offset.x),
      Math.abs(object[i].y - fixed[i].y - offset.y),
    );
  }
  return { worstDeviation: round(worst), pureTranslation: worst < 1e-9 };
}

const notOccludedWheel =
  "Occluder Importance is a translating regular n-gon behind stationary m-gon occluders; " +
  "Occluded Wheel is a different applet: Roget's Palisade illusion, a rotating wheel behind " +
  "a horizontally moving picket fence.";

export function actions(): GameActions {
  return {
    wobble_geometry: {
      describe:
        "Rebuild one frame of Occluder Importance from the real core: the fixed regular n-gon, the stationary m-gon occluders around its vertices, the inradius translation of the moving object, and the occluder fill mixed from the background and shade. It also quotes the page's two perception claims (with perceived null) — the core can check the picture, not what the eye binds; this is not the rotating-wheel Occluded Wheel illusion.",
      args: '{ "rotShape": "square", "occluderShape": "pentagon", "side": 40, "frame": 25, "shade": 0, "background": "#ffffff" }',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const background = readBackground(args);
        const g = C.geometry(s, background) as Geometry;

        const built = translation(g.fixed, g.object, g.offset);
        const fixedSides = sideLengths(g.fixed);
        const objectSides = sideLengths(g.object);
        const shapeKept = fixedSides.every((v, i) => Math.abs(v - objectSides[i]) < 1e-9);
        const directInradius = C.pointLineDistance(g.fixed[0], g.occluders[0][0], g.occluders[0][1]) - 5;
        const still = C.geometry({ ...s, frame: 0 }, background) as Geometry;
        const sameOccluders =
          JSON.stringify(g.occluders.map((row) => row.map(pt))) ===
          JSON.stringify(still.occluders.map((row) => row.map(pt)));

        return {
          settings: { ...s },
          background,
          shapes: {
            object: C.SHAPE_NAMES[s.rotShape],
            occluder: C.SHAPE_NAMES[s.occluderShape],
            objectSides: g.objectSides,
            occluderSides: g.occluderSides,
          },
          geometry: {
            center: pt(g.center),
            radius: g.radius,
            fixed: g.fixed.map(pt),
            occluders: g.occluders.map((row) => row.map(pt)),
            inradius: round(g.inradius),
            angleRadians: round(g.angle),
            offset: pt(g.offset),
            object: g.object.map(pt),
          },
          checks: {
            pureTranslation: built.pureTranslation,
            worstDeviation: built.worstDeviation,
            objectSideLengthsUnchanged: shapeKept,
            sideLengths: objectSides,
            inradiusFromFirstOccluderSide: round(directInradius),
            inradiusMatches: Math.abs(directInradius - g.inradius) < 1e-9,
            occludersDoNotMoveWithFrame: sameOccluders,
            shadeFraction: g.shadeFraction,
            occluderColour: { ...g.color, hex: colourHex(g.color) },
            occludersMatchBackground: colourHex(g.color) === background.toLowerCase(),
            sleepMilliseconds: g.interval,
          },
          perception: {
            ...(C.claims() as { pageClaim1: string; pageClaim2: string; wheelClaim: string; perceived: null }),
            perceived: null,
            note:
              "The object is exactly the same polygon at every frame; whether it nonetheless looks like disconnected segments is a claim about the observer, not about these coordinates.",
          },
          outcome: C.result(),
          notOccludedWheel,
        };
      },
    },

    shade_and_frames: {
      describe:
        "Sweep the shade slider and the 100-frame wobble with the real core: show the exact occluder fill at each shade (at shade 0 it equals the background, so the occluders vanish), and show that stepping frames only translates the object around a circle of radius Inradius while the occluders stay put. The eye's motion binding is not computed.",
      args: '{ "rotShape": "triangle", "occluderShape": "square", "side": 40, "background": "#ffffff", "shades": [0, 25, 50, 100], "frames": [0, 25, 50, 75] }',
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const background = readBackground(args);
        const shades = readList(args, "shades", [0, 25, 50, 100], C.LIMITS.shade[0], C.LIMITS.shade[1]);
        const frames = readList(args, "frames", [0, 25, 50, 75], 0, C.FRAMES - 1);

        const shadeRows = shades.map((shade) => {
          const g = C.geometry(C.setParam(base, "shade", shade) as State, background) as Geometry;
          return {
            shade,
            fraction: g.shadeFraction,
            colour: { ...g.color, hex: colourHex(g.color) },
            equalsBackground: colourHex(g.color) === background.toLowerCase(),
          };
        });
        const frameRows = frames.map((frame) => {
          const g = C.geometry(C.setParam(base, "frame", frame) as State, background) as Geometry;
          return {
            frame,
            angleRadians: round(g.angle),
            offset: pt(g.offset),
            firstObjectVertex: pt(g.object[0]),
            firstOccluderVertex: pt(g.occluders[0][0]),
            sideLengths: sideLengths(g.object),
          };
        });
        const signatures = frameRows.map((row) => JSON.stringify(row.sideLengths));
        const occluderPoints = frames.map((frame) => {
          const g = C.geometry(C.setParam(base, "frame", frame) as State, background) as Geometry;
          return JSON.stringify(g.occluders.map((row) => row.map(pt)));
        });

        return {
          settings: { ...base },
          background,
          shades: shadeRows,
          frames: frameRows,
          checks: {
            shadeZeroInvisible: shadeRows.filter((row) => row.shade === 0).every((row) => row.equalsBackground),
            objectShapeUnchangedAcrossFrames: new Set(signatures).size === 1,
            occludersStationaryAcrossFrames: new Set(occluderPoints).size === 1,
            cycleLength: C.FRAMES,
          },
          note:
            "SetOccludingColor mixes each channel as trunc(f*darkGreen + (1-f)*background), so at f = 0 the occluders are exactly the background. Every frame adds the same vector to every vertex of the object, so its side lengths never change; whether the segments seem to appropriate their endpoints is perception.",
          notOccludedWheel,
        };
      },
    },
  };
}

/** What the core says about the position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Occluder Importance state version ${stateVersion}`);
  }
  const C = core();
  try {
    const here = readSaved(C, state);
    const background = `#${C.PAGE_COLORS.background.toString(16).padStart(6, "0")}`;
    const g = C.geometry(here, background) as Geometry;
    const built = translation(g.fixed, g.object, g.offset);
    const claims = C.claims() as { pageClaim1: string; pageClaim2: string; wheelClaim: string; perceived: null };
    return {
      ...state,
      stateVersion,
      valid: true,
      side: here.side,
      delay: here.delay,
      shade: here.shade,
      rotShape: here.rotShape,
      occluderShape: here.occluderShape,
      frame: here.frame,
      running: here.running,
      touches: here.touches,
      objectShape: C.SHAPE_NAMES[here.rotShape],
      occluderShapeName: C.SHAPE_NAMES[here.occluderShape],
      objectSides: g.objectSides,
      occluderSides: g.occluderSides,
      occluderCount: g.fixed.length,
      frameOf: C.FRAMES,
      angleRadians: round(g.angle),
      angleDegrees: round((g.angle * 180) / Math.PI),
      inradius: round(g.inradius),
      offset: pt(g.offset),
      center: pt(g.center),
      shadeFraction: g.shadeFraction,
      occluderColour: { ...g.color, hex: colourHex(g.color) },
      occludersInvisible: here.shade === 0,
      sleepMilliseconds: g.interval,
      pureTranslation: built.pureTranslation,
      outcome: C.result(),
      perceptualClaims: {
        objectLosesIdentity: claims.pageClaim1,
        motionBinding: claims.pageClaim2,
        wheelClaim: claims.wheelClaim,
        perceived: null,
      },
      note:
        "Track.state saved the three scrollbar values, the two shape codes, the frame and whether the wobble is running. The core rebuilds the drawing from them: fixed m-gon occluders on each vertex of the n-gon and one pure translation per frame. There is no win or loss, and the perceptual claims are not computed.",
      notOccludedWheel,
    };
  } catch (err) {
    return {
      ...state,
      stateVersion,
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      note:
        "A saved Occluder Importance position needs side 0-80, delay 0-105, shade 0-105, shape codes 0-3, frame 0-99, a running flag and a touch count.",
    };
  }
}
