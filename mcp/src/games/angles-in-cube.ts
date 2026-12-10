/*
 * run_game_logic actions and saved-position reader for Angles In Cube.
 *
 * The real core is angles-in-cube/angles-in-cube-core.js, copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 * The page is an illustration with two pictures hidden in a cube:
 *
 *   sixty: three corners joined pairwise. Each join is a face diagonal of
 *   length side*sqrt(2), so the triangle is equilateral. At the featured
 *   corner the two direction vectors have dot product side^2 and length
 *   side*sqrt(2) each, so cos = 1/2 and every angle is 60 degrees.
 *
 *   hundredtwenty: the midpoints of six edges joined in order. The six
 *   points lie in the plane x - y - z = -1/2 in a unit cube, every join has
 *   length side*sqrt(2)/2, and at the featured point the cosine is -1/2, so
 *   every angle of the flat regular hexagon is 120 degrees.
 *
 * Turning, tilting and zooming only change the projection on the page, never
 * a length, a dot product or a true angle in the cube.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["angles-in-cube"].AnglesInCubeCore;
type Core = ReturnType<typeof core>;
type Vec = { x: number; y: number; z: number };
type State = ReturnType<Core["start"]>;
type Geometry = NonNullable<ReturnType<Core["geometry"]>>;

const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
/** Non-finite measurements are reported as null rather than NaN in JSON. */
const maybe = (v: number): number | null => (Number.isFinite(v) ? round(v) : null);
const vec = (p: Vec | null | undefined): { x: number; y: number; z: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)
    ? { x: round(p.x), y: round(p.y), z: round(p.z) }
    : null;

/** A vector may be written [x, y, z] or {x, y, z}; nothing else is accepted. */
function readVec(raw: unknown, label: string): Vec {
  if (Array.isArray(raw)) {
    if (raw.length !== 3) throw new Error(`argument "${label}" must be [x, y, z] or {x, y, z}`);
    const x = Number(raw[0]), y = Number(raw[1]), z = Number(raw[2]);
    if (![x, y, z].every(Number.isFinite)) throw new Error(`argument "${label}" has a non-finite coordinate`);
    return { x, y, z };
  }
  if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    return { x: num(o, "x"), y: num(o, "y"), z: num(o, "z") };
  }
  throw new Error(`argument "${label}" must be [x, y, z] or {x, y, z}, got ${JSON.stringify(raw)}`);
}

/** Build the core's state from a picture, a cube side and the view. */
function readState(C: Core, args: Json): State {
  const seed = C.start();
  const picture = args.picture === undefined || args.picture === null
    ? seed.picture : String(args.picture);
  if (!(C.PICTURES as readonly string[]).includes(picture)) {
    throw new Error(
      `argument "picture" must be one of ${C.PICTURES.join(", ")}, got ${JSON.stringify(args.picture)}`);
  }
  const segmentMode = args.segmentMode === undefined || args.segmentMode === null
    ? seed.segmentMode : String(args.segmentMode);
  if (!(C.SEGMENT_MODES as readonly string[]).includes(segmentMode)) {
    throw new Error(
      `argument "segmentMode" must be one of ${C.SEGMENT_MODES.join(", ")}, got ${JSON.stringify(args.segmentMode)}`);
  }
  let transparent = seed.transparent;
  if (args.transparent !== undefined && args.transparent !== null) {
    if (typeof args.transparent !== "boolean") {
      throw new Error(`argument "transparent" must be true or false, got ${JSON.stringify(args.transparent)}`);
    }
    transparent = args.transparent;
  }
  const side = num(args, "side", seed.side);
  if (side < C.SIDE_MIN || side > C.SIDE_MAX) {
    throw new Error(`argument "side" must be between ${C.SIDE_MIN} and ${C.SIDE_MAX}, got ${side}`);
  }
  return C.start({
    picture, segmentMode, transparent, side,
    yaw: num(args, "yaw", seed.yaw),
    pitch: num(args, "pitch", seed.pitch),
    zoom: num(args, "zoom", seed.zoom),
  });
}

function readGeometry(C: Core, args: Json): { s: State; g: Geometry } {
  const s = readState(C, args);
  const g = C.geometry(s);
  if (!g) throw new Error("The picture and side do not give a usable picture of the cube.");
  return { s, g };
}

/** Every measurement of one picture, recomputed by the core. */
function pictureReading(C: Core, s: State, g: Geometry) {
  return {
    picture: s.picture,
    label: s.picture === "sixty"
      ? "60° triangle of three face diagonals"
      : "120° hexagon through six edge midpoints",
    cubeSide: round(s.side),
    segmentMode: s.segmentMode,
    transparent: s.transparent,
    view: { yaw: round(s.yaw), pitch: round(s.pitch), zoom: round(s.zoom) },
    segmentsShown: g.visibleIndex.length,
    segmentsTotal: g.allSegments.length,
    visibleSegments: g.visibleIndex.map((i: number) => g.allSegments[i].name),
    pointNames: [...g.pointNames],
    points: g.points.map((p: Vec) => vec(p)),
    unitPoints: g.unitPoints.map((p: Vec) => vec(p)),
    joins: g.allSegments.map((seg: { name: string; aIndex: number; bIndex: number; a: Vec; b: Vec }) => ({
      name: seg.name,
      from: g.pointNames[seg.aIndex],
      to: g.pointNames[seg.bIndex],
      length: round(C.dist(seg.a, seg.b)),
    })),
    sides: g.sides.map((v: number) => round(v)),
    angles: g.angles.map((v: number) => round(v)),
    featured: {
      index: g.featured.index,
      vertex: vec(g.featured.vertex),
      angleDeg: round(g.featured.angleDeg),
      cosine: round(g.featured.cos),
    },
    featuredAngleDeg: round(g.featured.angleDeg),
    featuredCosine: round(g.featured.cos),
    expected: {
      angleDeg: g.measures.expectedDeg,
      joinLength: round(g.measures.expectedSide),
      featuredCosine: round(g.measures.featuredCos),
    },
    radii: g.radii.map((v: number) => round(v)),
    hexagonRadius: s.picture === "hundredtwenty" ? round(g.radius) : null,
    plane: s.picture === "hundredtwenty"
      ? {
          normal: vec(g.planeNormal),
          centredEquation: "x - y - z = 0",
          unitCubeEquation: "x - y - z = -1/2",
        }
      : null,
    claims: { ...g.claims },
    description: C.describe(s),
    note: s.picture === "sixty"
      ? "Each join is a face diagonal of length side*sqrt(2), so the three joins form an equilateral triangle. At the featured corner the two direction vectors have dot product side^2 and length side*sqrt(2) each, so cos = 1/2 and the angle is 60°."
      : "Each point is the midpoint of a cube edge and all six lie in the plane x - y - z = -1/2 in a unit cube (x - y - z = 0 about the centre). Each join has length side*sqrt(2)/2 and, at the featured point, cos = -1/2, so every angle of the flat regular hexagon is 120°.",
  };
}

const finiteNums = (raw: unknown): number[] | null => {
  if (!Array.isArray(raw)) return null;
  const out = raw.map((v) => Number(v));
  return out.every(Number.isFinite) ? out : null;
};

const asJson = (raw: unknown): Json | null =>
  raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw as Json : null;

/** Whether the page's saved measurements are the ones the core recomputes. */
function savedMatchesCore(g: Geometry, state: Json): boolean {
  const pointsOk = Array.isArray(state.points) && state.points.length === g.points.length &&
    state.points.every((p, i) => {
      try {
        const v = readVec(p, "points");
        const c = g.points[i];
        return Math.abs(v.x - c.x) <= 1e-6 && Math.abs(v.y - c.y) <= 1e-6 && Math.abs(v.z - c.z) <= 1e-6;
      } catch {
        return false;
      }
    });
  const angles = finiteNums(state.angles);
  const sides = finiteNums(state.sides);
  const featured = asJson(state.featured);
  const claims = asJson(state.claims);
  const segments = Array.isArray(state.segments) ? state.segments : null;
  return pointsOk &&
    angles !== null && angles.length === g.angles.length &&
    angles.every((a, i) => Math.abs(a - g.angles[i]) <= 1e-6) &&
    sides !== null && sides.length === g.sides.length &&
    sides.every((v, i) => Math.abs(v - g.sides[i]) <= 1e-6) &&
    featured !== null &&
    Math.abs(Number(featured.angleDeg) - g.featured.angleDeg) <= 1e-6 &&
    Math.abs(Number(featured.cos) - g.featured.cos) <= 1e-6 &&
    claims !== null && Object.entries(g.claims).every(([k, v]) => claims[k] === v) &&
    segments !== null && segments.length === g.segments.length &&
    segments.every((seg, i) => {
      const o = asJson(seg);
      const coreSeg = g.segments[i];
      return o !== null && o.name === coreSeg.name &&
        o.aIndex === coreSeg.aIndex && o.bIndex === coreSeg.bIndex;
    });
}

export function actions(): GameActions {
  return {
    geometry: {
      describe:
        "Measurements for one picture (\"sixty\" or \"hundredtwenty\") in a cube of side `side` (0.25 to 4, default 1): all join lengths and angles, the featured angle at point 2 with its cosine, and the core's claims such as an equilateral face-diagonal triangle or a planar regular hexagon. `segmentMode` (\"two\" or \"all\", default \"two\") only chooses which joins are shown, and optional `yaw`, `pitch` and `zoom` turn the view without changing any length or angle.",
      args: '{ "picture": "sixty", "side": 2, "segmentMode": "all" }',
      run: (args) => {
        const C = core();
        const { s, g } = readGeometry(C, args);
        return pictureReading(C, s, g);
      },
    },
    angle_between: {
      describe:
        "The angle in degrees between two non-zero vectors `u` and `v`, each [x, y, z] or {x, y, z}, computed with the core's dot product: cos = (u·v)/(|u||v|). For the featured hexagon joins u = (-0.5, -0.5, 0) and v = (0.5, 0, 0.5) the cosine is -1/2, so the angle is 120°.",
      args: '{ "u": [-0.5, -0.5, 0], "v": [0.5, 0, 0.5] }',
      run: (args) => {
        const C = core();
        const u = readVec(args.u, "u");
        const v = readVec(args.v, "v");
        const lengthU = C.length(u);
        const lengthV = C.length(v);
        if (!Number.isFinite(lengthU) || lengthU <= 0) {
          throw new Error('argument "u" must be a non-zero vector');
        }
        if (!Number.isFinite(lengthV) || lengthV <= 0) {
          throw new Error('argument "v" must be a non-zero vector');
        }
        const cosine = C.cosBetween(u, v);
        const angleDeg = C.angleBetween(u, v);
        if (!Number.isFinite(cosine) || !Number.isFinite(angleDeg)) {
          throw new Error('arguments "u" and "v" are too short to define an angle');
        }
        return {
          u: vec(u),
          v: vec(v),
          lengthU: round(lengthU),
          lengthV: round(lengthV),
          dotProduct: round(C.dot(u, v)),
          cosine: round(cosine),
          angleDeg: round(angleDeg),
          note: "cos = (u·v)/(|u||v|), and the angle is arccos(cos) in degrees. Rescaling either vector, or turning both together, leaves the cosine and the angle unchanged.",
        };
      },
    },
  };
}

/** The drawing saved by Track.state, re-read with the same core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Angles In Cube state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state);
  const g = C.geometry(s);
  if (!g) {
    throw new Error("The saved Angles In Cube position does not make a usable picture of the cube.");
  }
  const reading = pictureReading(C, s, g);
  const featured = asJson(state.featured);
  const claims = asJson(state.claims);
  return {
    stateVersion,
    picture: s.picture,
    segmentMode: s.segmentMode,
    featuredAngleDeg: reading.featuredAngleDeg,
    featuredCosine: reading.featuredCosine,
    savedMatchesCore: savedMatchesCore(g, state),
    saved: {
      picture: typeof state.picture === "string" ? state.picture : s.picture,
      segmentMode: typeof state.segmentMode === "string" ? state.segmentMode : s.segmentMode,
      transparent: typeof state.transparent === "boolean" ? state.transparent : s.transparent,
      side: round(s.side),
      view: { yaw: round(s.yaw), pitch: round(s.pitch), zoom: round(s.zoom) },
      points: Array.isArray(state.points)
        ? state.points.map((p) => vec(p as Vec | undefined))
        : null,
      segments: Array.isArray(state.segments)
        ? state.segments.map((seg, i) => {
            const o = asJson(seg) ?? {};
            return {
              name: typeof o.name === "string" ? o.name : `S${i}`,
              aIndex: typeof o.aIndex === "number" ? o.aIndex : null,
              bIndex: typeof o.bIndex === "number" ? o.bIndex : null,
              a: vec(o.a as Vec | undefined),
              b: vec(o.b as Vec | undefined),
            };
          })
        : [],
      featured: featured === null
        ? null
        : { angleDeg: maybe(Number(featured.angleDeg)), cos: maybe(Number(featured.cos)) },
      angles: finiteNums(state.angles)?.map((v) => round(v)) ?? null,
      sides: finiteNums(state.sides)?.map((v) => round(v)) ?? null,
      claims: claims === null ? null : { ...claims },
    },
    reading,
    isIllustration: C.result() === null,
    description: C.describe(s),
    note:
      "Track.state saves the picture, whether two or all segments show, whether the cube is see-through, the view yaw, pitch and zoom and cube side, plus the points, visible segments, featured angle and cosine, all angles, sides and claims the page drew. The reading rebuilds the same position with the core and recomputes those measurements, and savedMatchesCore says whether the saved ones agree. Turning the cube changes only the drawing: every length and true angle stays the same. This is an illustration: there is no win or loss.",
  };
}
