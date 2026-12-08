/*
 * run_game_logic actions and saved-position reader for Three Similar Triangles.
 *
 * The real core is three-similar-triangles/three-similar-triangles-core.js
 * (global ThreeSimilarTrianglesCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 400 x 250 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: A, B, C lie on a horizontal line and X lies off the line.
 * Triangle BCY is built on BC directly similar to ABX (same orientation), and
 * triangle XYZ is built on XY oppositely similar to ABX (reversed orientation,
 * with X, Y corresponding to A, B). Then Z always lands on the line through
 * A, B, C, and points B, X, Y, Z are always concyclic.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type HandleName = "A" | "B" | "C" | "X";
type BaseName = "A" | "B" | "C";
type FlagName = "showNames" | "showHint";
type Flags = {
  showNames: boolean;
  showHint: boolean;
};
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
  X: Pt;
} & Flags;
type Angles = {
  ABX: [number, number, number];
  BCY: [number, number, number];
  XYZ: [number, number, number];
  XBY: number;
};
type Facts = {
  A: Pt;
  B: Pt;
  C: Pt;
  X: Pt;
  Y: Pt | null;
  Z: Pt | null;
  lineY: number;
  valid: boolean;
  reason: "AB-coincident" | "X-on-line" | "BC-coincident" | null;
  cyclicCircle: Circle | null;
  angles: Angles | null;
  collinearError: number | null;
  bBetweenAC: boolean;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  findApex(A: Pt, B: Pt, X: Pt, P: Pt, Q: Pt, dir: number): Pt | null;
  signedAngle(origin: Pt, p: Pt, q: Pt): number;
  rotate(p: Pt, q: Pt, theta: number, dir: number): Pt;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle | null;
  signedArea2(a: Pt, b: Pt, c: Pt): number;
  triangleAngles(p: Pt, q: Pt, r: Pt): [number, number, number];
  distance(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
};

const BASE_POINTS: readonly BaseName[] = ["A", "B", "C"];
const HANDLES: readonly HandleName[] = ["A", "B", "C", "X"];
const FLAGS: readonly FlagName[] = ["showNames", "showHint"];
const STATE_FIELDS: readonly string[] = [...HANDLES, ...FLAGS];
const TOL = 1e-6;
const ANGLE_TOL_DEG = 1e-4;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeSimilarTrianglesCore: Core }>)["three-similar-triangles"]
    .ThreeSimilarTrianglesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const toDeg = (rad: number): number => (rad * 180) / Math.PI;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  c === null ? null : { center: pt(c.center), radius: r6(c.radius) };

function finitePoint(value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must be {x,y} with finite numbers`);
  }
  return { x, y };
}

/** The page clamps draggable points inside its 400 x 250 board with the core's 4-unit margin. */
function boardPoint(C: Core, value: unknown, label: string): Pt {
  const p = finitePoint(value, label);
  const { margin, width, height } = C.APPLET;
  if (p.x < margin || p.x > width - margin || p.y < margin || p.y > height - margin) {
    throw new Error(
      `${label} must be {x,y} with x in ${margin}..${width - margin} and y in ${margin}..${height - margin}`,
    );
  }
  return p;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's state with the core's own withPoint/withFlag after strict validation. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, STATE_FIELDS, label);
  const A = boardPoint(C, source.A, `${label} A`);
  const B = boardPoint(C, source.B, `${label} B`);
  const Cpt = boardPoint(C, source.C, `${label} C`);
  const X = boardPoint(C, source.X, `${label} X`);
  if (Math.abs(B.y - A.y) > TOL || Math.abs(Cpt.y - A.y) > TOL) {
    throw new Error(`${label} points A, B, and C must lie on the same horizontal line`);
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
  }
  let s = C.start();
  s = C.withPoint(s, "A", A);
  s = C.withPoint(s, "B", B);
  s = C.withPoint(s, "C", Cpt);
  s = C.withPoint(s, "X", X);
  for (const flag of FLAGS) s = C.withFlag(s, flag, source[flag] as boolean);
  return s;
}

/** Tool arguments start from the opening picture; any of A, B, C, X and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!STATE_FIELDS.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  let baseY: number | null = null;
  const parsedBase: Partial<Record<BaseName, Pt>> = {};
  for (const name of BASE_POINTS) {
    if (name in args) {
      const p = boardPoint(C, args[name], `argument "${name}"`);
      if (baseY !== null && Math.abs(p.y - baseY) > TOL) {
        throw new Error("arguments A, B, and C must share the same y coordinate");
      }
      baseY = p.y;
      parsedBase[name] = p;
    }
  }
  let s = C.start();
  for (const name of BASE_POINTS) {
    const p = parsedBase[name];
    if (p) s = C.withPoint(s, name, p);
  }
  if ("X" in args) {
    s = C.withPoint(s, "X", boardPoint(C, args.X, 'argument "X"'));
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showHint: s.showHint,
  };
}

function roundAnglesDeg(angles: Angles | null) {
  if (!angles) return null;
  return {
    ABX: { A: r6(toDeg(angles.ABX[0])), B: r6(toDeg(angles.ABX[1])), X: r6(toDeg(angles.ABX[2])) },
    BCY: { B: r6(toDeg(angles.BCY[0])), C: r6(toDeg(angles.BCY[1])), Y: r6(toDeg(angles.BCY[2])) },
    XYZ: { X: r6(toDeg(angles.XYZ[0])), Y: r6(toDeg(angles.XYZ[1])), Z: r6(toDeg(angles.XYZ[2])) },
    XBY: r6(toDeg(angles.XBY)),
  };
}

/** The whole picture from one compute(); null means the figure collapsed there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const zInView =
    g.Z !== null &&
    g.Z.x >= 0 &&
    g.Z.x <= C.APPLET.width &&
    g.Z.y >= 0 &&
    g.Z.y <= C.APPLET.height;
  const zOnCircleError =
    g.valid && g.Z && g.cyclicCircle
      ? Math.abs(C.distance(g.cyclicCircle.center, g.Z) - g.cyclicCircle.radius)
      : null;
  return {
    points: {
      A: pt(g.A),
      B: pt(g.B),
      C: pt(g.C),
      X: pt(g.X),
      Y: pt(g.Y),
      Z: pt(g.Z),
    },
    lineY: r6(g.lineY),
    valid: g.valid,
    reason: g.reason,
    bBetweenAC: g.bBetweenAC,
    collinearError: g.collinearError === null ? null : r6(g.collinearError),
    zOnBaseLine: g.collinearError !== null && g.collinearError < TOL,
    zInView,
    anglesDeg: roundAnglesDeg(g.angles),
    cyclicCircle: circle(g.cyclicCircle),
    zOnCircleError: zOnCircleError === null ? null : r6(zOnCircleError),
    bxyzConcyclic: zOnCircleError !== null && zOnCircleError < TOL,
    shown: shownFlags(s),
    note:
      "A, B, C sit on a horizontal line and X sits off the line. Triangle BCY is directly similar to ABX and triangle XYZ is oppositely similar to ABX; Z always lands back on line ABC, and B, X, Y, Z are concyclic.",
  };
}

function measureTriangle(C: Core, p: Pt, q: Pt, r: Pt, anglesRad: [number, number, number]) {
  const pq = C.distance(p, q);
  const qr = C.distance(q, r);
  const rp = C.distance(r, p);
  const area2 = C.signedArea2(p, q, r);
  return {
    sides: { base: r6(pq), second: r6(qr), third: r6(rp) },
    anglesDeg: [r6(toDeg(anglesRad[0])), r6(toDeg(anglesRad[1])), r6(toDeg(anglesRad[2]))] as [number, number, number],
    orientationSign: area2 > 1e-6 ? 1 : area2 < -1e-6 ? -1 : 0,
  };
}

/** Verify that BCY is directly similar to ABX and XYZ is oppositely similar to ABX. */
function similarityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.Y || !g.Z || !g.angles) {
    return {
      found: false,
      reason: g.reason,
      note:
        g.reason === "AB-coincident"
          ? "Points A and B coincide, so triangle ABX has no base and neither BCY nor XYZ can be built."
          : "Point X lies on line ABC, so triangle ABX is flat and neither BCY nor XYZ can be built.",
    };
  }
  if (g.reason === "BC-coincident") {
    return {
      found: false,
      reason: g.reason,
      note: "Points B and C coincide, so triangle BCY collapses to point B and its angles are undefined.",
    };
  }
  const abx = measureTriangle(C, g.A, g.B, g.X, g.angles.ABX);
  const bcy = measureTriangle(C, g.B, g.C, g.Y, g.angles.BCY);
  const xyz = measureTriangle(C, g.X, g.Y, g.Z, g.angles.XYZ);
  if (abx.orientationSign === 0 || bcy.orientationSign === 0 || xyz.orientationSign === 0) {
    return {
      found: false,
      reason: "degenerate-triangle",
      note: "One of ABX, BCY, or XYZ collapsed to zero area, so all three similar triangles cannot be compared.",
    };
  }
  const maxAngleDiffDeg = Math.max(
    ...[0, 1, 2].flatMap((i) => [
      Math.abs(abx.anglesDeg[i] - bcy.anglesDeg[i]),
      Math.abs(abx.anglesDeg[i] - xyz.anglesDeg[i]),
    ]),
  );
  const scaleBCY = C.distance(g.B, g.C) / C.distance(g.A, g.B);
  const scaleXYZ = C.distance(g.X, g.Y) / C.distance(g.A, g.B);
  const bcyDirectlySimilar =
    abx.orientationSign === bcy.orientationSign &&
    Math.max(...[0, 1, 2].map((i) => Math.abs(abx.anglesDeg[i] - bcy.anglesDeg[i]))) < ANGLE_TOL_DEG;
  const xyzOppositelySimilar =
    abx.orientationSign === -xyz.orientationSign &&
    Math.max(...[0, 1, 2].map((i) => Math.abs(abx.anglesDeg[i] - xyz.anglesDeg[i]))) < ANGLE_TOL_DEG;
  return {
    found: true,
    triangles: { ABX: abx, BCY: bcy, XYZ: xyz },
    scaleFactors: { BCY: r6(scaleBCY), XYZ: r6(scaleXYZ) },
    maxAngleDiffDeg: r6(maxAngleDiffDeg),
    toleranceDeg: ANGLE_TOL_DEG,
    bcyDirectlySimilar,
    xyzOppositelySimilar,
    note:
      "Comparing corresponding interior angles and signed areas confirms BCY ~ ABX with the same orientation and XYZ ~ ABX with reversed orientation.",
  };
}

/** Verify that Z lies on line ABC and matches the complex-coordinate affine formula. */
function collinearityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.Y || !g.Z || g.collinearError === null) {
    return {
      found: false,
      reason: g.reason,
      note:
        g.reason === "AB-coincident"
          ? "Points A and B coincide, so Z is not defined."
          : "Point X lies on line ABC, so triangle ABX is flat and Z is not defined.",
    };
  }
  const dx = g.B.x - g.A.x;
  const re = (g.X.x - g.A.x) / dx;
  const im = (g.X.y - g.A.y) / dx;
  const normSq = re * re + im * im;
  const wA = 1 - 2 * re + normSq;
  const wB = 2 * re - 2 * normSq;
  const wC = normSq;
  const affineZ: Pt = {
    x: wA * g.A.x + wB * g.B.x + wC * g.C.x,
    y: g.lineY,
  };
  const formulaError = C.distance(g.Z, affineZ);
  return {
    found: true,
    Z: pt(g.Z),
    lineY: r6(g.lineY),
    collinearError: r6(g.collinearError),
    tolerance: TOL,
    zOnBaseLine: g.collinearError < TOL,
    lambda: { re: r6(re), im: r6(im), normSq: r6(normSq) },
    affineWeights: { A: r6(wA), B: r6(wB), C: r6(wC) },
    affineZ: pt(affineZ),
    formulaError: r6(formulaError),
    formulaAgrees: formulaError < TOL,
    note:
      "With shape ratio lambda = (X - A) / (B - A), Z = (1 - 2 Re(lambda) + |lambda|^2)A + (2 Re(lambda) - 2|lambda|^2)B + |lambda|^2 C has real weights summing to 1, so Z always lands on line ABC.",
  };
}

/** Verify that B, X, Y, Z lie on one circle and compare the inscribed angles XBY and XZY. */
function concyclicityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.Y || !g.Z || !g.angles) {
    return {
      found: false,
      reason: g.reason,
      note: "Triangle ABX collapsed, so points Y and Z and the BXYZ circle are not formed.",
    };
  }
  if (!g.cyclicCircle) {
    return {
      found: false,
      reason: g.reason ?? "BXY-collinear",
      note: "Points B, X, and Y are collinear or coincident, so their circumcircle is undefined.",
    };
  }
  const c = g.cyclicCircle;
  const distancesFromCenter = {
    B: r6(C.distance(c.center, g.B)),
    X: r6(C.distance(c.center, g.X)),
    Y: r6(C.distance(c.center, g.Y)),
    Z: r6(C.distance(c.center, g.Z)),
  };
  const zOnCircleError = Math.abs(C.distance(c.center, g.Z) - c.radius);
  const angleXBYDeg = toDeg(g.angles.XBY);
  const angleXZYDeg = toDeg(g.angles.XYZ[2]);
  const anglesEqual = Math.abs(angleXBYDeg - angleXZYDeg) < ANGLE_TOL_DEG;
  const anglesSupplementary = Math.abs(angleXBYDeg + angleXZYDeg - 180) < ANGLE_TOL_DEG;
  return {
    found: true,
    cyclicCircle: circle(c),
    distancesFromCenter,
    zOnCircleError: r6(zOnCircleError),
    tolerance: TOL,
    bxyzConcyclic: zOnCircleError < TOL,
    bBetweenAC: g.bBetweenAC,
    inscribedAnglesDeg: {
      XBY: r6(angleXBYDeg),
      XZY: r6(angleXZYDeg),
      relation: anglesEqual ? "equal" : anglesSupplementary ? "supplementary" : "other",
    },
    note:
      "The core builds the circumcircle of B, X, Y and measures |dist(Z, center) - radius|. Because ∠XBY and ∠XZY subtend chord XY (equal on the same arc or supplementary on opposite arcs), B, X, Y, Z are always concyclic.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the Three Similar Triangles figure on the page's 400 by 250 board (y down) and report A, B, C, X, Y, Z, the interior angles of ABX, BCY, XYZ, the BXYZ circumcircle, and Z's distance from line ABC. A, B, C, X are {x,y} points inside the board margins (4..396, 4..246) with A, B, C sharing one y; showNames and showHint are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 70, "y": 214 }, "showHint": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    similarity_check: {
      describe:
        "Measure the sides, interior angles and orientations of triangles ABX, BCY and XYZ with the real core to verify that BCY is directly similar to ABX and XYZ is oppositely similar to ABX. Accepts the same A, B, C, X and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return similarityCheck(C, stateFromArgs(C, args));
      },
    },
    collinearity_check: {
      describe:
        "Check with the real core that Z lands on line ABC (y = lineY) and agrees with the complex-coordinate affine formula in A, B, C using shape ratio lambda = (X - A) / (B - A). Accepts the same A, B, C, X and show flags as picture.",
      args: '{ "X": { "x": 110, "y": 90 } }',
      run: (args) => {
        const C = core();
        return collinearityCheck(C, stateFromArgs(C, args));
      },
    },
    concyclicity_check: {
      describe:
        "Compute the circumcircle of B, X, Y with the real core, verify that Z lies on the same circle, and compare the inscribed angles ∠XBY and ∠XZY. Accepts the same A, B, C, X and show flags as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return concyclicityCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Similar Triangles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Similar Triangles position");
  const opening = C.start();
  const openingPicture =
    HANDLES.every(
      (name) => Math.abs(s[name].x - opening[name].x) < 1e-9 && Math.abs(s[name].y - opening[name].y) < 1e-9,
    ) && FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    similarityCheck: similarityCheck(C, s),
    collinearityCheck: collinearityCheck(C, s),
    concyclicityCheck: concyclicityCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved points are rebuilt with the same core the page draws with; collapsing A onto B or placing X on line ABC leaves Y and Z undrawn, and collapsing B onto C collapses triangle BCY and the BXYZ circle.",
  };
}
