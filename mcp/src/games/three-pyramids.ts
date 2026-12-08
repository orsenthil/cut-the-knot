/*
 * run_game_logic actions and saved-position reader for Three Pyramids are
 * Better Than Two.
 *
 * The real core is three-pyramids/three-pyramids-core.js (global
 * ThreePyramidsCore), copied into src/generated/cores/ at build time. Every
 * geometric measurement reported here comes from it. See _shared.ts for the
 * module shape.
 *
 * The puzzle (1980 PSAT / Peter Winkler): glue a regular tetrahedron of edge a
 * to an equilateral square pyramid of the same edge a along a matching
 * triangular face. Naively 5 + 4 - 2 = 7 faces, yet the interior dihedral
 * angles of the square pyramid's side faces (acos(-1/3) ≈ 109.4712°) and the
 * regular tetrahedron (acos(1/3) ≈ 70.5288°) sum to 180°, so the front pair
 * and back pair of triangles are coplanar and merge into two rhombi, leaving
 * 5 faces. Gluing a second square pyramid to the opposite side of the
 * tetrahedron merges three triangles on each side into two trapezoids — still
 * 5 faces — and gives a 2 : 1 volume ratio between square pyramid and
 * tetrahedron.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Vec3 = { x: number; y: number; z: number };
type ProjectedPt = { x: number; y: number; depth: number };

type FaceDef = {
  role: string;
  verts: number[];
  shared: boolean;
  coplanarGroup: string | null;
};

type EdgeDef = {
  a: number;
  b: number;
  seam: boolean;
};

type AssembledPyramid = {
  id: string;
  kind: "square" | "tetra";
  label: string;
  vertices: Vec3[];
  faces: FaceDef[];
  edges: EdgeDef[];
};

type ProjectedFace = {
  pyramidId: string;
  role: string;
  verts: number[];
  points: ProjectedPt[];
  depth: number;
  normal: Vec3;
  facingCamera: boolean;
  shade: number;
  shared: boolean;
  coplanarGroup: string | null;
};

type ProjectedEdge = {
  pyramidId: string;
  a: number;
  b: number;
  p1: ProjectedPt;
  p2: ProjectedPt;
  depth: number;
  seam: boolean;
};

type ProjectedPyramid = {
  id: string;
  kind: "square" | "tetra";
  label: string;
  vertices: Vec3[];
  projected: ProjectedPt[];
  faces: ProjectedFace[];
  edges: ProjectedEdge[];
  handlePos: ProjectedPt;
};

type Summary = {
  count: 2 | 3;
  combined: boolean;
  gap: number;
  transparent: boolean;
  naiveFaces: number;
  actualFaces: number;
  coplanarPlanes: number;
  dihedralSquareBase: number;
  dihedralSquareSides: number;
  dihedralTetra: number;
  dihedralSum: number;
  frontAngleDiff01: number;
  backAngleDiff01: number;
  frontAngleDiff12: number;
  backAngleDiff12: number;
  volumeSquare: number;
  volumeTetra: number;
  volumeRatio: number;
  totalVolumeInTetras: number;
};

type State = {
  count: 2 | 3;
  combined: boolean;
  gap: number;
  transparent: boolean;
  yaw: number;
  pitch: number;
  zoom: number;
  explored: boolean;
};

type StartOptions = {
  count?: 2 | 3;
  combined?: boolean;
  gap?: number;
  transparent?: boolean;
  yaw?: number;
  pitch?: number;
  zoom?: number;
};

type Core = {
  SIDE: number;
  H_TETRA: number;
  H_SQUARE: number;
  INRADIUS: number;
  TILT_ANGLE: number;
  VIEW: { x: number; y: number; width: number; height: number };
  DEFAULT_YAW: number;
  DEFAULT_PITCH: number;
  DEFAULT_ZOOM: number;
  DEFAULT_GAP: number;
  GAP_MAX: number;
  ZOOM_MIN: number;
  ZOOM_MAX: number;
  buildAssembledPyramids(side?: number): AssembledPyramid[];
  faceNormal(verts: Vec3[], indices: number[]): Vec3;
  pyramidVolume(pyr: AssembledPyramid): number;
  interiorDihedral(n1: Vec3, n2: Vec3): number;
  start(options?: StartOptions): State;
  reset(): State;
  setCount(state: State, count: number): State;
  setCombined(state: State, combined: boolean): State;
  setGap(state: State, gap: number): State;
  setTransparent(state: State, transparent: boolean): State;
  setView(state: State, delta?: { yaw?: number; pitch?: number; zoom?: number; dYaw?: number; dPitch?: number; zoomFactor?: number }): State;
  project(state: State, p: Vec3): ProjectedPt;
  geometry(state: State): { pyramids: ProjectedPyramid[]; summary: Summary };
  dist(p: Vec3, q: Vec3): number;
};

const TOLERANCE = 1e-6;
const GAP_SNAP = 1e-4;
const PITCH_MAX = Math.PI / 2;
const SAVED_FIELDS = ["count", "combined", "gap", "transparent", "yaw", "pitch", "zoom", "actualFaces"] as const;
const ASSEMBLY_ARGS = ["count", "combined", "gap", "transparent", "yaw", "pitch", "zoom"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreePyramidsCore: Core }>)["three-pyramids"].ThreePyramidsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const vec3 = (v: Vec3): Vec3 => ({ x: r6(v.x), y: r6(v.y), z: r6(v.z) });

function angleBetweenDeg(u: Vec3, v: Vec3): number {
  const d = Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y + u.z * v.z));
  return (Math.acos(d) * 180) / Math.PI;
}

function findFace(pyr: AssembledPyramid, role: string): FaceDef {
  const f = pyr.faces.find((face) => face.role === role);
  if (!f) throw new Error(`pyramid "${pyr.id}" is missing face "${role}"`);
  return f;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function allowedArgs(o: Json, allowed: readonly string[]): void {
  if (!isPlain(o)) throw new Error("arguments must be an object");
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
}

function countValue(value: unknown, label: string): 2 | 3 {
  if (value !== 2 && value !== 3) throw new Error(`${label} must be 2 or 3`);
  return value;
}

function boolValue(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
  return value;
}

function finiteInRange(value: unknown, lo: number, hi: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < lo || value > hi) {
    throw new Error(`${label} must be a finite number in ${lo}..${hi}`);
  }
  return value;
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  return value;
}

function sideValue(C: Core, args: Json): number {
  if (!("side" in args)) return C.SIDE;
  const v = args.side;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
    throw new Error('argument "side" must be a positive finite number');
  }
  return v;
}

/** Rebuild the page's saved state with the core's own start(), enforcing exact fields and invariants. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, SAVED_FIELDS, label);

  const count = countValue(source.count, `${label} count`);
  const combined = boolValue(source.combined, `${label} combined`);
  const gap = finiteInRange(source.gap, 0, C.GAP_MAX, `${label} gap`);
  if (combined && gap !== 0) {
    throw new Error(`${label} gap must be 0 when combined is true`);
  }
  if (!combined && gap <= GAP_SNAP) {
    throw new Error(`${label} gap must be greater than ${GAP_SNAP} when combined is false`);
  }
  const transparent = boolValue(source.transparent, `${label} transparent`);
  const yaw = finiteNumber(source.yaw, `${label} yaw`);
  const pitch = finiteInRange(source.pitch, -PITCH_MAX, PITCH_MAX, `${label} pitch`);
  const zoom = finiteInRange(source.zoom, C.ZOOM_MIN, C.ZOOM_MAX, `${label} zoom`);

  const actualFaces = source.actualFaces;
  const expectedActualFaces = combined ? 5 : count === 3 ? 14 : 9;
  if (typeof actualFaces !== "number" || !Number.isInteger(actualFaces) || actualFaces !== expectedActualFaces) {
    throw new Error(
      `${label} actualFaces must be ${expectedActualFaces} for count=${count}, combined=${String(combined)}`,
    );
  }

  return C.start({ count, combined, gap, transparent, yaw, pitch, zoom });
}

/** Tool arguments start from the opening configuration; any assembly option may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  allowedArgs(args, ASSEMBLY_ARGS);
  const opening = C.start();
  const opts: StartOptions = {
    count: "count" in args ? countValue(args.count, 'argument "count"') : opening.count,
    transparent: "transparent" in args ? boolValue(args.transparent, 'argument "transparent"') : opening.transparent,
    yaw: "yaw" in args ? finiteNumber(args.yaw, 'argument "yaw"') : opening.yaw,
    pitch: "pitch" in args ? finiteInRange(args.pitch, -PITCH_MAX, PITCH_MAX, 'argument "pitch"') : opening.pitch,
    zoom: "zoom" in args ? finiteInRange(args.zoom, C.ZOOM_MIN, C.ZOOM_MAX, 'argument "zoom"') : opening.zoom,
  };

  const hasCombined = "combined" in args;
  const hasGap = "gap" in args;
  if (hasCombined && hasGap) {
    const combined = boolValue(args.combined, 'argument "combined"');
    const gap = finiteInRange(args.gap, 0, C.GAP_MAX, 'argument "gap"');
    if (combined && gap !== 0) throw new Error('argument "gap" must be 0 when "combined" is true');
    if (!combined && gap <= GAP_SNAP) {
      throw new Error(`argument "gap" must be greater than ${GAP_SNAP} when "combined" is false`);
    }
    opts.combined = combined;
    opts.gap = gap;
  } else if (hasCombined) {
    opts.combined = boolValue(args.combined, 'argument "combined"');
  } else if (hasGap) {
    opts.gap = finiteInRange(args.gap, 0, C.GAP_MAX, 'argument "gap"');
  } else {
    opts.combined = opening.combined;
    opts.gap = opening.gap;
  }

  return C.start(opts);
}

/** Full assembly and face-count report from the core's geometry(). */
function assemblyReport(C: Core, s: State) {
  const g = C.geometry(s);
  const sum = g.summary;
  const individualTotal = s.count === 3 ? 14 : 9;
  const hiddenGluedFaces = s.combined ? (s.count === 3 ? 4 : 2) : 0;
  return {
    count: sum.count,
    combined: sum.combined,
    gap: r6(sum.gap),
    transparent: sum.transparent,
    view: { yaw: r6(s.yaw), pitch: r6(s.pitch), zoom: r6(s.zoom) },
    pyramids: g.pyramids.map((p) => ({
      id: p.id,
      kind: p.kind,
      label: p.label,
      vertexCount: p.vertices.length,
      faceCount: p.faces.length,
      edgeCount: p.edges.length,
    })),
    faceCounts: {
      individualTotal,
      hiddenGluedFaces,
      naiveFaces: sum.naiveFaces,
      actualFaces: sum.actualFaces,
      coplanarPlanes: sum.coplanarPlanes,
      mergedTrianglesPerPlane: s.combined ? s.count : 0,
    },
    dihedralSumDeg: r6(sum.dihedralSum),
    volumeRatio: r6(sum.volumeRatio),
    totalVolumeInTetras: sum.totalVolumeInTetras,
    note: s.combined
      ? s.count === 3
        ? "Three pyramids glued along two shared faces have 5 faces, not 10: all three front triangles lie on one plane and all three back triangles on another, forming two trapezoids."
        : "Two pyramids glued along one shared face have 5 faces, not 7: the front pair and back pair of triangles are coplanar and merge into two rhombi."
      : `The ${s.count} pyramids are separated (gap ${r6(sum.gap)} × side), showing all ${sum.actualFaces} individual faces.`,
  };
}

/** Coplanarity check on the front and back faces of the assembled pyramids. */
function coplanarityCheck(C: Core, count: 2 | 3, side: number) {
  const [sq0, tet, sq2] = C.buildAssembledPyramids(side);
  const nSq0Front = C.faceNormal(sq0.vertices, findFace(sq0, "front").verts);
  const nSq0Back = C.faceNormal(sq0.vertices, findFace(sq0, "back").verts);
  const nTetFront = C.faceNormal(tet.vertices, findFace(tet, "front").verts);
  const nTetBack = C.faceNormal(tet.vertices, findFace(tet, "back").verts);
  const nSq2Front = C.faceNormal(sq2.vertices, findFace(sq2, "front").verts);
  const nSq2Back = C.faceNormal(sq2.vertices, findFace(sq2, "back").verts);

  const front01 = angleBetweenDeg(nSq0Front, nTetFront);
  const back01 = angleBetweenDeg(nSq0Back, nTetBack);
  const front12 = angleBetweenDeg(nTetFront, nSq2Front);
  const back12 = angleBetweenDeg(nTetBack, nSq2Back);

  const frontDiffs = count === 3 ? [front01, front12] : [front01];
  const backDiffs = count === 3 ? [back01, back12] : [back01];
  const maxAngleDiffDeg = Math.max(...frontDiffs, ...backDiffs);
  const frontCoplanar = frontDiffs.every((d) => d < TOLERANCE);
  const backCoplanar = backDiffs.every((d) => d < TOLERANCE);

  return {
    count,
    side: r6(side),
    frontNormals:
      count === 3
        ? { left: vec3(nSq0Front), middle: vec3(nTetFront), right: vec3(nSq2Front) }
        : { left: vec3(nSq0Front), middle: vec3(nTetFront) },
    backNormals:
      count === 3
        ? { left: vec3(nSq0Back), middle: vec3(nTetBack), right: vec3(nSq2Back) }
        : { left: vec3(nSq0Back), middle: vec3(nTetBack) },
    angleDiffsDeg:
      count === 3
        ? { front01: r6(front01), back01: r6(back01), front12: r6(front12), back12: r6(back12) }
        : { front01: r6(front01), back01: r6(back01) },
    maxAngleDiffDeg: r6(maxAngleDiffDeg),
    toleranceDeg: TOLERANCE,
    frontCoplanar,
    backCoplanar,
    allCoplanar: frontCoplanar && backCoplanar,
    naiveFaces: count === 3 ? 10 : 7,
    actualFacesWhenCombined: 5,
    mergedSideShape: count === 3 ? "trapezoid" : "rhombus",
    note:
      "Outward unit normals of adjacent front triangles and adjacent back triangles coincide within floating-point precision, so those triangles fuse into two flat planes.",
  };
}

/** Exact interior dihedral angles from the core's 3-D face normals. */
function dihedralCheck(C: Core, side: number) {
  const [sq0, tet] = C.buildAssembledPyramids(side);
  const nSq0Base = C.faceNormal(sq0.vertices, findFace(sq0, "base").verts);
  const nSq0Front = C.faceNormal(sq0.vertices, findFace(sq0, "front").verts);
  const nSq0Right = C.faceNormal(sq0.vertices, findFace(sq0, "right").verts);
  const nTetLeft = C.faceNormal(tet.vertices, findFace(tet, "left").verts);
  const nTetFront = C.faceNormal(tet.vertices, findFace(tet, "front").verts);

  const squareBaseDeg = C.interiorDihedral(nSq0Base, nSq0Front);
  const squareSidesDeg = C.interiorDihedral(nSq0Front, nSq0Right);
  const tetraDeg = C.interiorDihedral(nTetFront, nTetLeft);
  const sumDeg = squareSidesDeg + tetraDeg;
  const errorFrom180Deg = Math.abs(sumDeg - 180);

  return {
    side: r6(side),
    squareBaseDeg: r6(squareBaseDeg),
    squareSidesDeg: r6(squareSidesDeg),
    tetraDeg: r6(tetraDeg),
    sumDeg: r6(sumDeg),
    errorFrom180Deg: r6(errorFrom180Deg),
    toleranceDeg: TOLERANCE,
    supplementary: errorFrom180Deg < TOLERANCE,
    note:
      "The square pyramid's side-to-side dihedral angle is acos(-1/3) ≈ 109.4712° and the regular tetrahedron's is acos(1/3) ≈ 70.5288°. Their cosines are opposite, so they sum to exactly 180°.",
  };
}

/** Exact pyramid volumes and the 2 : 1 square-pyramid-to-tetrahedron ratio. */
function volumeCheck(C: Core, count: 2 | 3, side: number) {
  const [sq0, tet, sq2] = C.buildAssembledPyramids(side);
  const volumeSquare = C.pyramidVolume(sq0);
  const volumeTetra = C.pyramidVolume(tet);
  const volumeRatio = volumeSquare / volumeTetra;
  const totalVolume = count === 3 ? volumeSquare + volumeTetra + C.pyramidVolume(sq2) : volumeSquare + volumeTetra;
  const totalVolumeInTetras = totalVolume / volumeTetra;
  const ratioErrorFrom2 = Math.abs(volumeRatio - 2);

  return {
    count,
    side: r6(side),
    volumeSquare: r6(volumeSquare),
    volumeTetra: r6(volumeTetra),
    volumeRatio: r6(volumeRatio),
    ratioErrorFrom2: r6(ratioErrorFrom2),
    tolerance: TOLERANCE,
    exactRatio2To1: ratioErrorFrom2 < TOLERANCE,
    totalVolume: r6(totalVolume),
    totalVolumeInTetras: r6(totalVolumeInTetras),
    note:
      "An equilateral square pyramid has volume (√2/6)a³ and a regular tetrahedron of the same edge a has volume (√2/12)a³, an exact 2 : 1 ratio. Two pyramids total 3 tetrahedra; three pyramids total 5.",
  };
}

export function actions(): GameActions {
  return {
    assembly: {
      describe:
        "Build the 2- or 3-pyramid assembly with the real core and report its face counts (actual vs naive), coplanar plane count, dihedral sum and volume ratio. Accepts optional count (2 or 3), combined (boolean), gap (0..0.9), transparent (boolean), yaw, pitch (-pi/2..pi/2) and zoom (0.6..1.8). Omitted fields use the opening view.",
      args: '{ "count": 3, "combined": true }',
      run: (args) => {
        const C = core();
        return assemblyReport(C, stateFromArgs(C, args));
      },
    },
    coplanarity: {
      describe:
        "Verify from the core's 3-D vertices and outward unit normals that the front triangles and back triangles of the glued pyramids lie on two flat planes (0° normal difference). Accepts optional count (2 or 3, default 2) and side (positive edge length, default 15).",
      args: '{ "count": 3 }',
      run: (args) => {
        allowedArgs(args, ["count", "side"]);
        const C = core();
        const count = "count" in args ? countValue(args.count, 'argument "count"') : 2;
        const side = sideValue(C, args);
        return coplanarityCheck(C, count, side);
      },
    },
    dihedral_angles: {
      describe:
        "Compute the interior dihedral angles of the square pyramid (base-to-side and side-to-side) and the regular tetrahedron from the core's face normals, and verify that side-to-side + tetrahedron = 180°. Accepts optional side (positive edge length, default 15).",
      args: "{}",
      run: (args) => {
        allowedArgs(args, ["side"]);
        const C = core();
        return dihedralCheck(C, sideValue(C, args));
      },
    },
    volumes: {
      describe:
        "Compute the exact volumes of the equilateral square pyramid and regular tetrahedron from the core's 3-D vertices, verify their 2 : 1 volume ratio, and report the total volume in tetrahedron units. Accepts optional count (2 or 3, default 2) and side (positive edge length, default 15).",
      args: '{ "count": 2, "side": 15 }',
      run: (args) => {
        allowedArgs(args, ["count", "side"]);
        const C = core();
        const count = "count" in args ? countValue(args.count, 'argument "count"') : 2;
        const side = sideValue(C, args);
        return volumeCheck(C, count, side);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Pyramids state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Pyramids position");
  const opening = C.start();
  const openingPicture =
    s.count === opening.count &&
    s.combined === opening.combined &&
    s.transparent === opening.transparent &&
    Math.abs(s.gap - opening.gap) < 1e-6 &&
    Math.abs(s.yaw - opening.yaw) < 1e-6 &&
    Math.abs(s.pitch - opening.pitch) < 1e-6 &&
    Math.abs(s.zoom - opening.zoom) < 1e-6;
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...assemblyReport(C, s),
    coplanarityCheck: coplanarityCheck(C, s.count, C.SIDE),
    dihedralCheck: dihedralCheck(C, C.SIDE),
    volumeCheck: volumeCheck(C, s.count, C.SIDE),
    note:
      "A 3-D demonstration to explore, with no win or loss. The saved assembly is rebuilt with the same core the page draws with; whether 2 or 3 pyramids are glued together, the solid has only 5 faces.",
  };
}
