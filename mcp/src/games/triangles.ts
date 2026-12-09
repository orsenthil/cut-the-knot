/*
 * run_game_logic actions and saved-position reader for Triangles.
 *
 * The real core is triangles/triangles-core.js (global TrianglesCore), copied
 * into src/generated/cores/ at build time. Every number reported here comes
 * from it, in board units of the 400 x 250 board, y down. See _shared.ts for
 * the module shape.
 *
 * The page names a triangle twice, by its sides and by its angles, and
 * claims only seven of the nine pairs occur. The core classifies by the
 * applet's own tolerances (classify) and exactly from squared side lengths
 * (exactClass), which is what the seven-kinds action enumerates.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { pts: Pt[]; selected: number | null };
type Classified = {
  side: number[];
  angle: number[];
  sideMark: boolean[];
  angleMark: boolean[];
  sideType: number;
  angleType: number;
  sideName: string;
  angleName: string;
};
type Guide = { kind: string; line: Pt[] };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  EPS: number;
  SIDE_TOL: number;
  SIDE_NAMES: string[];
  ANGLE_NAMES: string[];
  CORNERS: string[];
  start(): State;
  classify(state: State): Classified;
  withPoint(state: State, i: number, p: Pt): State;
  select(state: State, i: number): State;
  guides(state: State): Guide[];
  exactClass(a2: number, b2: number, c2: number): { sideType: number; angleType: number } | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TrianglesCore: Core }>)["triangles"].TrianglesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const deg = (r: number): number => r6((r * 180) / Math.PI);

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** The board keeps each corner inside these limits (the core's withPoint). */
const limits = (C: Core) => ({ xMin: 3, xMax: C.WIDTH - 1, yMin: 1, yMax: C.HEIGHT - 3 });

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const L = limits(C);
  if (typeof x !== "number" || !Number.isFinite(x) || x < L.xMin || x > L.xMax) {
    throw new Error(`${label}.x must be a finite number in ${L.xMin}..${L.xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < L.yMin || y > L.yMax) {
    throw new Error(`${label}.y must be a finite number in ${L.yMin}..${L.yMax}`);
  }
  return { x, y };
}

function pointsValue(C: Core, value: unknown, label: string): Pt[] {
  if (!Array.isArray(value) || value.length !== 3) throw new Error(`${label} must be an array of 3 corners A, B, C`);
  return value.map((p, i) => pointValue(C, p, `${label}[${C.CORNERS[i]}]`));
}

function selectedValue(value: unknown, label: string): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 2) {
    throw new Error(`${label} must be null or an integer 0, 1 or 2`);
  }
  return value;
}

function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["pts", "selected"], label);
  const pts = pointsValue(C, source.pts, `${label} pts`);
  const selected = selectedValue(source.selected, `${label} selected`);
  return { pts, selected };
}

/** Tool arguments: start from the opening triangle; pts and selected may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (k !== "pts" && k !== "selected") throw new Error(`unknown argument "${k}"`);
  }
  const s = C.start();
  const pts = "pts" in args ? pointsValue(C, args.pts, 'argument "pts"') : s.pts;
  const selected = "selected" in args ? selectedValue(args.selected, 'argument "selected"') : null;
  return { pts, selected };
}

const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });

function report(C: Core, s: State) {
  const k = C.classify(s);
  const guides = C.guides(s);
  const label = (i: number) => C.CORNERS[i];
  return {
    corners: s.pts.map((p, i) => ({ corner: label(i), ...pt(p) })),
    selected: s.selected === null ? null : label(s.selected),
    sidesOppositeABC: k.side.map(r6),
    anglesDegreesABC: k.angle.map(deg),
    angleSumDegrees: r6(k.angle.reduce((u, v) => u + v, 0) * 180 / Math.PI),
    sideName: k.sideName,
    angleName: k.angleName,
    name: `${k.sideName} and ${k.angleName}`,
    markedEqualSides: k.sideMark.map((m, i) => (m ? `side opposite ${label(i)}` : null)).filter((v) => v !== null),
    markedAngles: k.angleMark.map((m, i) => (m ? label(i) : null)).filter((v) => v !== null),
    guideLines: guides.map((g) => ({ kind: g.kind, through: g.line.map(pt) })),
    tolerances: { equalSidesWithin: C.SIDE_TOL, rightAngleWithinRadians: C.EPS },
  };
}

function exactClassOf(C: Core, a2: number, b2: number, c2: number) {
  for (const [n, v] of [["a2", a2], ["b2", b2], ["c2", c2]] as const) {
    if (!Number.isInteger(v) || v < 1 || v > 1e6) throw new Error(`argument "${n}" must be a whole number in 1..1000000`);
  }
  const e = C.exactClass(a2, b2, c2);
  if (e === null) {
    return {
      squaredSides: [a2, b2, c2],
      triangle: false,
      note: "The three lengths sqrt(a2), sqrt(b2), sqrt(c2) cannot close up into a triangle: the longest is not shorter than the other two together.",
    };
  }
  const [x, y, z] = [a2, b2, c2].sort((u, v) => u - v);
  return {
    squaredSides: [a2, b2, c2],
    triangle: true,
    sideName: C.SIDE_NAMES[e.sideType],
    angleName: C.ANGLE_NAMES[e.angleType],
    name: `${C.SIDE_NAMES[e.sideType]} and ${C.ANGLE_NAMES[e.angleType]}`,
    twoShorterSquaresSumMinusLongest: x + y - z,
    note: "Exact: sides by equality of the squares, the angle name by the sign of the sum of the two shorter squares minus the longest square.",
  };
}

/** Enumerate every triangle whose squared sides are whole numbers up to max, with the core's exact test. */
function sevenKinds(C: Core, max: number) {
  const seen = new Map<string, { sideName: string; angleName: string; count: number; example: number[] }>();
  let triangles = 0;
  for (let a = 1; a <= max; a++) {
    for (let b = a; b <= max; b++) {
      for (let c = b; c <= max; c++) {
        const e = C.exactClass(a, b, c);
        if (e === null) continue;
        triangles++;
        const key = `${e.sideType}/${e.angleType}`;
        const cur = seen.get(key);
        if (cur) cur.count++;
        else seen.set(key, { sideName: C.SIDE_NAMES[e.sideType], angleName: C.ANGLE_NAMES[e.angleType], count: 1, example: [a, b, c] });
      }
    }
  }
  const kinds = [...seen.values()].map((v) => ({
    name: `${v.sideName} and ${v.angleName}`,
    count: v.count,
    exampleSquaredSides: v.example,
  }));
  const missing: string[] = [];
  for (let s = 0; s < 3; s++) {
    for (let a = 0; a < 3; a++) {
      if (!seen.has(`${s}/${a}`)) missing.push(`${C.SIDE_NAMES[s]} and ${C.ANGLE_NAMES[a]}`);
    }
  }
  return {
    maxSquaredSide: max,
    trianglesChecked: triangles,
    kindsFound: kinds.length,
    kinds,
    missingPairs: missing,
    note: "Nine side/angle name pairs are possible in principle; the kinds that never occur are listed in missingPairs.",
  };
}

/** Does an isosceles or right triangle sit on the guide lines of the selected corner? */
function guideCheck(C: Core, s: State) {
  if (s.selected === null) throw new Error('argument "selected" must be 0, 1 or 2 to have guide lines');
  const g = C.guides(s);
  const dist = (p: Pt, line: Pt[]): number => {
    const dx = line[1].x - line[0].x, dy = line[1].y - line[0].y;
    return Math.abs((p.x - line[0].x) * dy - (p.y - line[0].y) * dx) / Math.hypot(dx, dy);
  };
  const p = s.pts[s.selected];
  const k = C.classify(s);
  return {
    selected: C.CORNERS[s.selected],
    guideLines: g.map((l) => ({
      kind: l.kind,
      through: l.line.map(pt),
      distanceFromSelectedCorner: r6(dist(p, l.line)),
    })),
    name: `${k.sideName} and ${k.angleName}`,
    angleAtSelectedDegrees: deg(k.angle[s.selected]),
    sidesOppositeABC: k.side.map(r6),
    note: "The two perpendicular guide lines and the bisector guide line are the applet's own; distanceFromSelectedCorner is 0 when the corner stands exactly on that line.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Measure a triangle on the 400 by 250 board (y down): side lengths, angles, the side name and angle name the applet gives it, the marked sides and angles, and the guide lines. Accepts optional pts (three { x, y } corners A, B, C inside 3..399 by 1..247) and selected (0, 1, 2 or null). Anything omitted uses the opening triangle.",
      args: '{ "pts": [{ "x": 200, "y": 50 }, { "x": 100, "y": 200 }, { "x": 300, "y": 200 }], "selected": 0 }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    exact_class: {
      describe:
        "Classify a triangle exactly from the squares of its three side lengths (whole numbers 1..1000000), with no rounding: scalene, isosceles or equilateral, and acute, right or obtuse. Says so when no triangle has those sides.",
      args: '{ "a2": 1, "b2": 1, "c2": 2 }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        for (const k of Object.keys(args)) if (!["a2", "b2", "c2"].includes(k)) throw new Error(`unknown argument "${k}"`);
        return exactClassOf(C, num(args, "a2"), num(args, "b2"), num(args, "c2"));
      },
    },
    seven_kinds: {
      describe:
        "Check which of the nine side-name and angle-name pairs actually occur, by classifying every triangle whose squared side lengths are whole numbers up to max (default 60, at most 150) with the core's exact test. Lists the kinds found, a count and example for each, and the pairs that never occur.",
      args: '{ "max": 150 }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        for (const k of Object.keys(args)) if (k !== "max") throw new Error(`unknown argument "${k}"`);
        const max = num(args, "max", 60);
        if (!Number.isInteger(max) || max < 1 || max > 150) throw new Error('argument "max" must be a whole number in 1..150');
        return sevenKinds(C, max);
      },
    },
    guide_lines: {
      describe:
        "For the selected corner, give the applet's guide lines (two perpendiculars to the opposite side for a right angle, and its perpendicular bisector for an isosceles triangle) and how far the corner is from each. Accepts pts and selected (0, 1 or 2, required).",
      args: '{ "pts": [{ "x": 200, "y": 50 }, { "x": 100, "y": 200 }, { "x": 300, "y": 200 }], "selected": 0 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        return guideCheck(C, s);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Triangles position");
  const opening = C.start();
  const openingTriangle = s.pts.every((p, i) => p.x === opening.pts[i].x && p.y === opening.pts[i].y);
  const r = report(C, s);
  return {
    stateVersion,
    kind: "demo",
    openingTriangle,
    ...r,
    note:
      "An interactive geometry demo with no win or loss. The three corners are rebuilt and measured with the same core the page draws with. Let the learner drag a corner and say when the two names change before asking whether every pair of names can occur.",
  };
}
