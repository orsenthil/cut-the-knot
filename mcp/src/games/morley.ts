/*
 * run_game_logic actions and saved-position reader for Morley -- the original
 * "adjacent sectors" applet. At each corner of a triangle the core cuts off
 * one n-th of the angle next to each side and intersects neighbouring rays.
 * For n = 3 the three crossings always form an equilateral triangle (Morley's
 * trisector theorem); for n = 4..30 they usually do not. Everything here runs
 * through morley/morley-core.js, copied into src/generated/cores/ at build
 * time. This is the plain Morley illustration, not the morley-cardi,
 * morley-circles or morley-final siblings. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type MorleyState = {
  n: number; vertices: Point[]; mode: string; showAngles: boolean; extras: boolean;
};
type Family = [Point, Point];
type MorleyCore = {
  WIDTH: number; HEIGHT: number; N_MIN: number; N_MAX: number; N_DEFAULT: number; MODES: string[];
  intersect: (a: Point, b: Point, c: Point, d: Point) => Point;
  start: (o?: Json) => MorleyState;
  derive: (s: MorleyState) => { morley: Point[]; spurious: Point[]; angles: number[] };
  displayAngles: (s: MorleyState) => number[];
  sideLengths: (s: MorleyState) => number[];
  families: (s: MorleyState) => Record<string, Family[]>;
  meetingPoint: (s: MorleyState) => Point;
};

const core = (): MorleyCore => cores.morley.MorleyCore as unknown as MorleyCore;

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const maybe = (v: number): number | null => (Number.isFinite(v) ? r4(v) : null);
const pt = (p: Point): { x: number | null; y: number | null } => ({ x: maybe(p.x), y: maybe(p.y) });

/* A fixed scalene triangle inside the applet's 400 x 250 board, so example
   arguments are reproducible (the page's Reset would use Math.random). */
const OPENING: Point[] = [{ x: 120, y: 70 }, { x: 280, y: 68 }, { x: 210, y: 224 }];

const IDENTITY =
  "This is the original Morley 'adjacent sectors' applet: the two rays next to the sides at each corner, n from 3 to 30, the Morley triangle and its extra-line families. It is not the morley-cardi (cardioid), morley-circles or morley-final (axes/final) siblings.";

/** A corner as the page saves it ({x, y}) or as a short [x, y]. */
function readPoint(v: unknown, where: string): Point {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y]`);
    const x = Number(v[0]); const y = Number(v[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${where} needs two finite numbers`);
    return { x, y };
  }
  if (v !== null && typeof v === "object") {
    const o = v as Json;
    return { x: num(o, "x"), y: num(o, "y") };
  }
  throw new Error(`${where} must be [x, y] or { "x": ..., "y": ... }`);
}

function readVertices(v: unknown, where: string): Point[] {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${where} must be three points`);
  return [readPoint(v[0], `${where}[0]`), readPoint(v[1], `${where}[1]`), readPoint(v[2], `${where}[2]`)];
}

function readN(C: MorleyCore, args: Json, key: string): number {
  const n = num(args, key, C.N_DEFAULT);
  if (!Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    throw new Error(`argument "${key}" must be an integer from ${C.N_MIN} to ${C.N_MAX}`);
  }
  return n;
}

function readMode(C: MorleyCore, v: unknown, where: string): string {
  const mode = String(v);
  if (C.MODES.indexOf(mode) < 0) {
    throw new Error(`${where} must be one of ${C.MODES.join(", ")}`);
  }
  return mode;
}

function readBool(v: unknown, where: string): boolean {
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") throw new Error(`${where} must be true or false`);
  return v;
}

/** The exact state Track.state saves on this page, validated before the core sees it. */
function readSaved(v: unknown, where: string, C: MorleyCore): MorleyState {
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    throw new Error(`${where} must be the position object Track.state saves`);
  }
  const o = v as Json;
  const n = num(o, "n");
  if (!Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    throw new Error(`${where}.n must be an integer from ${C.N_MIN} to ${C.N_MAX}`);
  }
  return {
    n,
    vertices: readVertices(o.vertices, `${where}.vertices`),
    mode: readMode(C, o.mode === undefined ? "plain" : o.mode, `${where}.mode`),
    showAngles: readBool(o.showAngles, `${where}.showAngles`),
    extras: readBool(o.extras, `${where}.extras`),
  };
}

/** Either a saved state, or a fresh one built by the real core from arguments. */
function buildState(C: MorleyCore, args: Json): MorleyState {
  if (args.state !== undefined && args.state !== null) {
    return C.start(readSaved(args.state, 'argument "state"', C));
  }
  const vertices = args.vertices === undefined || args.vertices === null
    ? OPENING.map((p) => ({ ...p }))
    : readVertices(args.vertices, 'argument "vertices"');
  return C.start({
    n: readN(C, args, "n"),
    vertices,
    mode: readMode(C, args.mode === undefined || args.mode === null ? "plain" : args.mode, 'argument "mode"'),
    showAngles: readBool(args.showAngles, 'argument "showAngles"'),
    extras: readBool(args.extras, 'argument "extras"'),
  });
}

/** All the core-derived measurements of the inner triangle at one position. */
function reading(C: MorleyCore, s: MorleyState) {
  const angles = C.displayAngles(s);
  const sides = C.sideLengths(s);
  const finite = angles.every(Number.isFinite) && sides.every(Number.isFinite);
  const spread = finite ? Math.max(...angles) - Math.min(...angles) : NaN;
  const sideSpread = finite ? Math.max(...sides) - Math.min(...sides) : NaN;
  const smallest = finite ? Math.min(...angles) : NaN;
  const equilateral = finite && spread < 1e-6 && sideSpread < 1e-6 &&
    Math.abs(Math.max(...angles) - 60) < 1e-6;
  return {
    morleyPoints: C.derive(s).morley.map(pt),
    angles: angles.map(maybe),
    angleSum: finite ? r4(angles[0] + angles[1] + angles[2]) : null,
    largestAngleSpread: maybe(spread),
    smallestAngle: maybe(smallest),
    sideLengths: sides.map(maybe),
    sideSpread: maybe(sideSpread),
    equilateral,
    clears35Degrees: finite && smallest > 35,
    clears53Degrees: finite && smallest > 53,
    finite,
  };
}

/** The status line the page writes under the picture (angles come from the core). */
function pageStatus(C: MorleyCore, s: MorleyState): string {
  let text = s.n === 3
    ? "n = 3: adjacent trisectors."
    : `n = ${s.n}: adjacent ${s.n}-sectors.`;
  if (s.showAngles) {
    const a = C.displayAngles(s);
    const shown = a.map((v) => (Number.isFinite(v) ? v.toFixed(2) : "NaN"));
    const sum = a.every(Number.isFinite) ? r4(a[0] + a[1] + a[2]).toFixed(2) : "NaN";
    text += ` Angles: ${shown[0]}° + ${shown[1]}° + ${shown[2]}° = ${sum}°.`;
  }
  return text;
}

/* The determinant the core's intersect() guards, written out for reporting:
   det = (b.x-a.x)(c.y-d.y) - (d.x-c.x)(a.y-b.y); |det| < 1 means NaN,NaN. */
const determinant = (a: Point, b: Point, c: Point, d: Point): number =>
  (b.x - a.x) * (c.y - d.y) - (d.x - c.x) * (a.y - b.y);

/** The applet's |det| < 1 NaN quirk, next to a well-conditioned intersection. */
function intersectGuard(C: MorleyCore) {
  const a = { x: 0, y: 0 }, b = { x: 100, y: 0 };
  const near = C.intersect(a, b, { x: 0, y: 0.005 }, { x: 100, y: 0.003 });
  const healthy = C.intersect(a, b, { x: 0, y: 50 }, { x: 100, y: 100 });
  return {
    nearParallel: {
      determinant: r4(determinant(a, b, { x: 0, y: 0.005 }, { x: 100, y: 0.003 })),
      intersection: pt(near),
    },
    wellConditioned: {
      determinant: r4(determinant(a, b, { x: 0, y: 50 }, { x: 100, y: 100 })),
      intersection: pt(healthy),
    },
    nanOnSmallDeterminant: Number.isNaN(near.x) && Number.isNaN(near.y),
    note: "The Java applet's GeoSDoub.Intersect returns NaN,NaN whenever |det| < 1, even for genuinely crossing but near-parallel lines. The port keeps that quirk rather than silently moving the crossing point.",
  };
}

/** Sweep triangle shapes by their angles, as the logic test does. */
function sweep(C: MorleyCore, stepDegrees: number) {
  let minAll = Infinity; let minFour = Infinity; let cases = 0; let skipped = 0;
  let worstAngleSumError = 0;
  const perN: { n: number; minAngle: number | null; nonEquilateralExample: boolean }[] = [];
  for (let n = C.N_MIN; n <= C.N_MAX; n++) {
    perN.push({ n, minAngle: null, nonEquilateralExample: false });
  }
  for (let aDeg = stepDegrees; aDeg <= 176; aDeg += stepDegrees) {
    for (let bDeg = stepDegrees; bDeg <= 178 - aDeg; bDeg += stepDegrees) {
      const a = (aDeg * Math.PI) / 180, b = (bDeg * Math.PI) / 180;
      const px = (Math.sin(b) * Math.cos(a)) / Math.sin(a + b);
      const py = (Math.sin(b) * Math.sin(a)) / Math.sin(a + b);
      const vertices = [
        { x: 200, y: 125 }, { x: 300, y: 125 },
        { x: 200 + 95 * px, y: 125 - 95 * py },
      ];
      for (let n = C.N_MIN; n <= C.N_MAX; n++) {
        const angles = C.displayAngles(C.start({ n, vertices }));
        if (!angles.every(Number.isFinite)) { skipped++; continue; }
        const smallest = Math.min(...angles);
        minAll = Math.min(minAll, smallest);
        if (n === 4) minFour = Math.min(minFour, smallest);
        worstAngleSumError = Math.max(worstAngleSumError, Math.abs(angles[0] + angles[1] + angles[2] - 180));
        const row = perN[n - C.N_MIN];
        row.minAngle = row.minAngle === null ? smallest : Math.min(row.minAngle, smallest);
        if (Math.max(...angles) - smallest > 1) row.nonEquilateralExample = true;
        cases++;
      }
    }
  }
  return {
    stepDegrees,
    shapesAndN: cases,
    skippedDegenerate: skipped,
    smallestAngleAnyN: maybe(minAll),
    smallestAngleAtN4: maybe(minFour),
    worstAngleSumError,
    perN: perN.map((r) => ({ ...r, minAngle: maybe(r.minAngle as number) })),
  };
}

export function actions(): GameActions {
  return {
    sectors: {
      describe:
        "Take the rays next to the two sides at each corner of a triangle, split the corner into n equal parts (3 to 30), and intersect neighbouring rays. Reports the real core's three inner-triangle angles, their sum, side lengths and equilateral verdict: at n = 3 Morley's miracle holds, at n = 4..30 it generally fails. Give three corners as [x, y] or {x, y}, or pass the saved `state`; corners and n default to a fixed scalene triangle and n = 3.",
      args: '{ "n": 3, "vertices": [[120, 70], [280, 68], [210, 224]] }',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const claim = !r.finite
          ? "A crossing ran off the board (the |det| < 1 guard returned NaN), so no verdict is possible."
          : r.equilateral
            ? "n = 3: the three angles are 60° and the three sides equal for this triangle, as Morley's trisector theorem promises."
            : `n = ${s.n}: the inner triangle is not equilateral, so the trisector miracle does not survive replacing thirds by ${s.n}-parts.`;
        return {
          n: s.n,
          vertices: s.vertices.map(pt),
          mode: s.mode,
          ...r,
          claim,
          note: IDENTITY,
        };
      },
    },
    bounds_and_guards: {
      describe:
        "Sweep triangle shapes over n = 3..30 with the real core and check the page's empirical claims: the smallest inner angle stays above 35° (above 53° at n = 4), the angles always add to 180°, and n > 3 is not equilateral. Also demonstrates the preserved |det| < 1 NaN guard of the applet's line intersection. `stepDegrees` (default 2) sets the shape grid; smaller is finer.",
      args: '{ "stepDegrees": 2 }',
      run: (args) => {
        const C = core();
        const stepDegrees = num(args, "stepDegrees", 2);
        if (!Number.isInteger(stepDegrees) || stepDegrees < 1 || stepDegrees > 30) {
          throw new Error('argument "stepDegrees" must be an integer from 1 to 30');
        }
        const s = sweep(C, stepDegrees);
        const n3 = reading(C, C.start({ n: 3, vertices: OPENING }));
        const claims = {
          n3Equilateral: n3.equilateral,
          everyN4To30HasCounterexample: s.perN.slice(1).every((r) => r.nonEquilateralExample),
          smallestAngleAbove35: s.smallestAngleAnyN !== null && s.smallestAngleAnyN > 35,
          n4SmallestAbove53: s.smallestAngleAtN4 !== null && s.smallestAngleAtN4 > 53,
          anglesSumTo180: s.worstAngleSumError < 1e-8,
        };
        return {
          ...s,
          claims,
          intersectionGuard: intersectGuard(C),
          note: `${IDENTITY} The minima are measured on a coarse angle grid, so they approach (and stay above) the page's ~37.6° and ~53.1° as the grid is refined; n = 4 being non-equilateral was proved by Kleven in 1978, which this illustration only lets you see.`,
        };
      },
    },
  };
}

/** The saved fields, echoed, plus the real core's reading of that position. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Morley state version ${stateVersion}`);
  const C = core();
  const s = readSaved(state, "saved state", C);
  const r = reading(C, s);
  return {
    stateVersion,
    n: s.n,
    vertices: s.vertices.map(pt),
    mode: s.mode,
    showAngles: s.showAngles,
    extras: s.extras,
    reading: {
      ...r,
      meetingPoint: s.extras && s.mode !== "plain" ? pt(C.meetingPoint(s)) : null,
      pageStatus: pageStatus(C, s),
      note: `${IDENTITY} This is an illustration: the core's result() is null, so there is no win, loss or "done" to report.`,
    },
  };
}
