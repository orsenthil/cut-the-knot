/*
 * run_game_logic actions and saved-position reader for Three Isosceles Triangles.
 *
 * The real core is three-isosceles-triangles/three-isosceles-triangles-core.js
 * (global ThreeIsoscelesTrianglesCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 400 x 250 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: A, B, C lie on a horizontal line, and X lies on the
 * perpendicular bisector of AB so triangle ABX is isosceles with apex X.
 * Triangle BCY is built on BC directly similar to ABX, and triangle XYZ is
 * built on XY with the same apex angle and opposite orientation. The third
 * apex Z always lands back on the line through A, B, and C.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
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
type Facts = {
  A: Pt;
  B: Pt;
  C: Pt;
  X: Pt;
  Y: Pt | null;
  Z: Pt | null;
  baseY: number;
  apexAngleDeg: number | null;
  baseAngleDeg: number | null;
  k: number | null;
  collinearError: number | null;
  zInView: boolean;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  distance(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  signedAngle(p: Pt, q: Pt, r: Pt): number;
  unsignedAngle(v: Pt, p: Pt, q: Pt): number | null;
  rotate(p: Pt, q: Pt, theta: number, dir: number): Pt;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt | null;
  findApex(A: Pt, B: Pt, X: Pt, P: Pt, Q: Pt): Pt | null;
  complexCombine(P: Pt, Q: Pt, c: { re: number; im: number }): Pt;
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, value: boolean): State;
  compute(state: State): Facts;
};

const BASE_POINTS: readonly BaseName[] = ["A", "B", "C"];
const HANDLES: readonly HandleName[] = ["A", "B", "C", "X"];
const FLAGS: readonly FlagName[] = ["showNames", "showHint"];
const STATE_FIELDS: readonly string[] = [...HANDLES, ...FLAGS];
const TOL = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeIsoscelesTrianglesCore: Core }>)["three-isosceles-triangles"]
    .ThreeIsoscelesTrianglesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const fmt = (n: number): string => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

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

/** The page clamps draggable points inside its 400 x 250 board with the core's 8-unit margin. */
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
  const midAB = (A.x + B.x) / 2;
  if (Math.abs(X.x - midAB) > TOL) {
    throw new Error(`${label} X.x must equal (A.x + B.x) / 2 (${midAB})`);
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

function statusMessage(C: Core, s: State, g: Facts): string {
  if (!g.Y || !g.Z || g.apexAngleDeg === null) {
    if (C.distance(g.A, g.B) < 0.1) {
      return "Points A and B are on top of each other, so triangle ABX has collapsed. Drag A or B apart.";
    }
    if (C.distance(g.B, g.C) < 0.1) {
      return "Points B and C are on top of each other, so triangle BCY has collapsed. Drag B or C apart.";
    }
    return "Apex X lies on the base line, so the triangles are flat. Drag X up or down off the line.";
  }
  let msg = `Shared apex angle ${fmt(g.apexAngleDeg)}°. Z (${fmt(g.Z.x)}, ${fmt(g.Z.y)}) lies on the line y = ${fmt(g.baseY)} through A, B, and C.`;
  if (!g.zInView) {
    msg += " Z is off the edge of the board along that same line — drag X closer to the line to bring it into view.";
  }
  if (s.showHint) {
    msg += " Matching tick marks show the equal legs of each triangle, and the double arcs mark the three equal apex angles.";
  }
  return msg;
}

/** The whole picture from one compute(); null means the applet drew nothing there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const trianglesDrawn = Boolean(g.Y && g.Z);
  return {
    points: {
      A: pt(g.A),
      B: pt(g.B),
      C: pt(g.C),
      X: pt(g.X),
      Y: pt(g.Y),
      Z: pt(g.Z),
    },
    baseY: r6(g.baseY),
    apexAngleDeg: g.apexAngleDeg === null ? null : r6(g.apexAngleDeg),
    baseAngleDeg: g.baseAngleDeg === null ? null : r6(g.baseAngleDeg),
    slopeRatioK: g.k === null ? null : r6(g.k),
    collinearError: g.collinearError === null ? null : r6(g.collinearError),
    zOnBaseLine: g.collinearError !== null && g.collinearError < TOL,
    zInView: g.zInView,
    trianglesDrawn,
    shown: shownFlags(s),
    says: statusMessage(C, s, g),
    note:
      "A, B, and C sit on one horizontal line, and X sits on the perpendicular bisector of AB. The core builds BCY directly similar to ABX and XYZ on XY with opposite orientation; Z lands back on the base line whenever ABX and BCY are non-degenerate.",
  };
}

/** Check that Z lies on the base line and matches the real affine formula in A, B, C. */
function collinearityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.Y || !g.Z || g.k === null || g.collinearError === null) {
    return {
      found: false,
      note: "At least one triangle collapsed (A = B, B = C, or X lies on the base line), so Z is not drawn.",
    };
  }
  const k = g.k;
  const wA = 0.25 + k * k;
  const wB = 0.5 - 2 * k * k;
  const wC = 0.25 + k * k;
  const affineZ: Pt = {
    x: wA * g.A.x + wB * g.B.x + wC * g.C.x,
    y: wA * g.A.y + wB * g.B.y + wC * g.C.y,
  };
  const formulaError = C.distance(g.Z, affineZ);
  return {
    found: true,
    Z: pt(g.Z),
    baseY: r6(g.baseY),
    collinearError: r6(g.collinearError),
    zOnBaseLine: g.collinearError < TOL,
    zInView: g.zInView,
    slopeRatioK: r6(k),
    affineWeights: { A: r6(wA), B: r6(wB), C: r6(wC) },
    affineZ: pt(affineZ),
    formulaError: r6(formulaError),
    formulaAgrees: formulaError < TOL,
    note:
      "With c = 1/2 + k*i, the core's construction yields Z = (1/4 + k^2)A + (1/2 - 2k^2)B + (1/4 + k^2)C, whose real weights sum to 1 so Z always lies on the line through A, B, and C.",
  };
}

function measureTriangle(C: Core, P: Pt, Q: Pt, apex: Pt) {
  const leg1 = C.distance(apex, P);
  const leg2 = C.distance(apex, Q);
  const base = C.distance(P, Q);
  const apexRad = C.unsignedAngle(apex, P, Q);
  const baseRad = C.unsignedAngle(P, Q, apex);
  return {
    leg1: r6(leg1),
    leg2: r6(leg2),
    legDiff: r6(Math.abs(leg1 - leg2)),
    base: r6(base),
    apexAngleDeg: apexRad === null ? null : r6((apexRad * 180) / Math.PI),
    baseAngleDeg: baseRad === null ? null : r6((baseRad * 180) / Math.PI),
  };
}

/** Check that ABX, BCY, and XYZ are all isosceles with the same apex angle. */
function similarityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.Y || !g.Z) {
    return {
      found: false,
      note: "At least one triangle collapsed, so the three isosceles triangles cannot all be measured.",
    };
  }
  const ABX = measureTriangle(C, g.A, g.B, g.X);
  const BCY = measureTriangle(C, g.B, g.C, g.Y);
  const XYZ = measureTriangle(C, g.X, g.Y, g.Z);
  const all = [ABX, BCY, XYZ];
  const allIsosceles = all.every((t) => t.legDiff < 1e-4);
  const angles = all.map((t) => t.apexAngleDeg);
  const maxApexAngleDiffDeg =
    angles.some((a) => a === null)
      ? null
      : r6(
          Math.max(
            Math.abs((angles[0] as number) - (angles[1] as number)),
            Math.abs((angles[1] as number) - (angles[2] as number)),
            Math.abs((angles[2] as number) - (angles[0] as number)),
          ),
        );
  const allSameApexAngle = maxApexAngleDiffDeg !== null && maxApexAngleDiffDeg < 1e-4;
  return {
    found: true,
    triangles: { ABX, BCY, XYZ },
    allIsosceles,
    allSameApexAngle,
    maxApexAngleDiffDeg,
    note:
      "Each triangle's two legs are measured with the core's distance function and its apex angle with unsignedAngle.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the Three Isosceles Triangles figure on the page's 400 by 250 board (y down) and report A, B, C, X, Y, Z, the shared apex and base angles, the slope ratio k, Z's distance from the base line, and whether Z is in view. A, B, C, X are {x,y} points inside the board (with A, B, C sharing one y); showNames and showHint are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 70, "y": 214 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    collinearity_check: {
      describe:
        "Check with the real core that Z lies on the base line through A, B, C and agrees with the real affine formula Z = (1/4 + k^2)A + (1/2 - 2k^2)B + (1/4 + k^2)C. Accepts the same A, B, C, X and show flags as picture.",
      args: '{ "X": { "x": 116, "y": 240 } }',
      run: (args) => {
        const C = core();
        return collinearityCheck(C, stateFromArgs(C, args));
      },
    },
    similarity_check: {
      describe:
        "Measure the leg lengths, bases and apex angles of triangles ABX, BCY and XYZ with the real core to verify that all three are isosceles and mutually similar. Accepts the same A, B, C, X and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return similarityCheck(C, stateFromArgs(C, args));
      },
    },
    drag: {
      describe:
        "Drag one of the four handles (A, B, C, or X) to a target {x,y} point using the core's withPoint (which clamps to the board margins, keeps A, B, C on one horizontal line, and locks X.x to the midpoint of AB). Accepts optional A, B, C, X and show flags for the starting state.",
      args: '{ "handle": "A", "to": { "x": 500, "y": 180 } }',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const allowed = ["handle", "to", ...STATE_FIELDS];
        for (const k of Object.keys(args)) {
          if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
        }
        const handle = args.handle;
        if (typeof handle !== "string" || !(HANDLES as readonly string[]).includes(handle)) {
          throw new Error('argument "handle" must be one of "A", "B", "C", "X"');
        }
        const to = finitePoint(args.to, 'argument "to"');
        const rest: Json = {};
        for (const k of STATE_FIELDS) if (k in args) rest[k] = args[k];
        const C = core();
        const before = stateFromArgs(C, rest);
        const after = C.withPoint(before, handle, to);
        const placed = after[handle as HandleName];
        return {
          handle,
          requestedTo: pt(to),
          placedAt: pt(placed),
          before: report(C, before),
          after: report(C, after),
        };
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Isosceles Triangles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Isosceles Triangles position");
  const opening = C.start();
  const openingPicture =
    HANDLES.every((name) => Math.abs(s[name].x - opening[name].x) < 1e-9 && Math.abs(s[name].y - opening[name].y) < 1e-9) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    collinearityCheck: collinearityCheck(C, s),
    similarityCheck: similarityCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved points are rebuilt with the same core the page draws with; collapsing A onto B, B onto C, or X onto the base line leaves Y or Z undrawn and the checks report that they found nothing.",
  };
}
