/*
 * run_game_logic actions and saved-position reader for No Pedal Collinearity.
 *
 * A transversal meets the sides BC, CA and AB at P, Q and R. For any point O
 * off the sides, the cevians AO, BO, CO meet them at A', B', C', and then
 *   X = AP ∩ B'C',  Y = BQ ∩ C'A',  Z = CR ∩ A'B'
 * are collinear — whatever the triangle, O and the transversal. This is the
 * applet's own construction, not the earlier Griffiths pedal-circle picture;
 * no circumcenter is needed and O need not lie on the transversal.
 *
 * In homogeneous coordinates A=(1,0,0), B=(0,1,0), C=(0,0,1), O=(1,1,1) and
 * the line x/a+y/b+z/c=0 give X=(b-c,b,-c), Y=(a,a-c,-c), Z=(a,-b,a-b), whose
 * determinant is exactly zero for every integer a, b, c. The `integer_identity`
 * action checks that determinant with exact BigInt arithmetic and checks the
 * same three points with the real core in the board's affine coordinates.
 *
 * Every geometrical number below is measured by the real core
 * (no-pedal-collinearity/no-pedal-collinearity-core.js, copied into
 * src/generated/cores/ at build time). Coordinates are board units of the
 * page's 500 x 400 viewBox, y downward; the example arguments are the points
 * saved by the live page in porting/live-fixtures/no-pedal-collinearity.json.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = [Pt, Pt];
type Options = { names: boolean };
type State = {
  A: Pt; B: Pt; C: Pt; O: Pt;
  line: Line;
  options: Options;
  explored: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; O: Pt; line: Line;
  P: Pt | null; Q: Pt | null; R: Pt | null;
  Ap: Pt | null; Bp: Pt | null; Cp: Pt | null;
  X: Pt | null; Y: Pt | null; Z: Pt | null;
  collinear: Line | null;
  options: Options;
};
type Core = {
  VIEW: { width: number; height: number };
  add(p: Pt, q: Pt): Pt;
  mul(p: Pt, t: number): Pt;
  cross(a: Pt, b: Pt, c: Pt): number;
  distance(a: Pt, b: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  clipLine(a: Pt, b: Pt): Line | null;
  start(o?: Partial<State>): State;
  geometry(s: State): Geometry;
  result(s: State): string | null;
  describe(s: State): string;
};

const core = (): Core =>
  cores["no-pedal-collinearity"].NoPedalCollinearityCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (finite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && finite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && finite(p.x) && finite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const seg = (l: Line | null | undefined): [Pt | null, Pt | null] | null =>
  l ? [pt(l[0]), pt(l[1])] : null;

/** A point as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** The transversal is two distinct points on the same straight line. */
function readLine(raw: unknown, label: string): Line {
  if (!Array.isArray(raw) || raw.length !== 2) {
    throw new Error(`"${label}" must be two points, [[x, y], [x, y]]`);
  }
  const a = readPoint(raw[0], `${label}[0]`);
  const b = readPoint(raw[1], `${label}[1]`);
  if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-9) {
    throw new Error(`"${label}" needs two distinct points`);
  }
  return [a, b];
}

/** The picture the live page saved, used as the default for the first action. */
const FIXTURE: Json = {
  A: { x: 252.66403821589688, y: 120.0341117566796 },
  B: { x: 197.70851033091105, y: 260.54419962463425 },
  C: { x: 327.2272654463528, y: 242.18944739716986 },
  O: { x: 250, y: 200 },
  line: [{ x: 10, y: 360 }, { x: 490, y: 40 }],
  options: { names: false },
};

/** A core state from the supplied handles; omitted ones keep the applet's start. */
function buildState(C: Core, args: Json): State {
  const home = C.start({});
  const A = args.A === undefined || args.A === null ? home.A : readPoint(args.A, "A");
  const B = args.B === undefined || args.B === null ? home.B : readPoint(args.B, "B");
  const Cc = args.C === undefined || args.C === null ? home.C : readPoint(args.C, "C");
  const O = args.O === undefined || args.O === null ? home.O : readPoint(args.O, "O");
  const line = args.line === undefined || args.line === null
    ? home.line
    : readLine(args.line, "line");
  if (Math.abs(C.cross(A, B, Cc)) < 1e-9) {
    throw new Error("A, B and C must be distinct and not collinear");
  }
  for (const [u, v] of [[B, Cc], [Cc, A], [A, B]] as [Pt, Pt][]) {
    if (C.distanceToLine(O, u, v) < 1e-9) {
      throw new Error("O lies on a side of the triangle, so one cevian is not defined");
    }
  }
  const clipped = C.clipLine(line[0], line[1]);
  if (!clipped) throw new Error("the crossing line misses the board; move an end");
  return {
    A, B, C: Cc, O,
    line: clipped,
    options: { names: isPlain(args.options) ? args.options.names === true : false },
    explored: true,
  };
}

/** The full construction plus several independent readings of its collinearity. */
function measure(C: Core, s: State) {
  const g = C.geometry(s);
  const { X, Y, Z } = g;
  const twiceArea = X && Y && Z ? C.cross(X, Y, Z) : null;
  /* Divide by a squared side so the residual is scale-free. */
  const scale = Math.max(1, C.distance(s.A, s.B) ** 2);
  const relative = twiceArea === null ? null : twiceArea / scale;
  const allPresent = !!(g.P && g.Q && g.R && g.Ap && g.Bp && g.Cp && X && Y && Z && g.collinear);
  const collinear = allPresent && relative !== null && Math.abs(relative) < 1e-9;
  return {
    geometry: g,
    crossings: { P: pt(g.P), Q: pt(g.Q), R: pt(g.R) },
    cevianFeet: { Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
    meetings: { X: pt(X), Y: pt(Y), Z: pt(Z) },
    collinearLine: seg(g.collinear),
    twiceSignedArea: sig(twiceArea),
    relativeSignedArea: sig(relative),
    distanceFromXYLine: {
      X: X && Y && Z ? sig(C.distanceToLine(X, Y, Z)) : null,
      Y: X && Y && Z ? sig(C.distanceToLine(Y, X, Z)) : null,
      Z: X && Y && Z ? sig(C.distanceToLine(Z, X, Y)) : null,
    },
    collinear,
    describe: C.describe(s),
  };
}

/** The determinant of three homogeneous rows, as text (BigInt keeps it exact). */
function det3(r1: bigint[], r2: bigint[], r3: bigint[]): bigint {
  return r1[0] * (r2[1] * r3[2] - r2[2] * r3[1])
    - r1[1] * (r2[0] * r3[2] - r2[2] * r3[0])
    + r1[2] * (r2[0] * r3[1] - r2[1] * r3[0]);
}

export function actions(): GameActions {
  return {
    collinearity: {
      describe:
        "Build the picture for a triangle ABC (each point {x,y} or [x,y] in the 500 by 400 board, y downward), a point O off its sides and a crossing line given by two points; omit any handle to keep the applet's start. The real core finds P=BC∩line, Q=CA∩line, R=AB∩line, the cevian feet A', B', C' through O and the meetings X=AP∩B'C', Y=BQ∩C'A', Z=CR∩A'B', then measures how far those three are from one straight line. Reports every constructed point, the green line, the twice signed area of XYZ and each point's distance to the line through the other two.",
      args: JSON.stringify(FIXTURE),
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const { geometry: g, ...reading } = measure(C, s);
        if (!g.P || !g.Q || !g.R) {
          throw new Error(
            "the crossing line is parallel to a side, so P, Q or R does not exist; move a line end",
          );
        }
        if (!g.X || !g.Y || !g.Z) {
          throw new Error(
            "two construction lines are parallel here, so X, Y or Z is missing; move O or a line end",
          );
        }
        return {
          board: C.VIEW,
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          O: pt(s.O),
          transversal: seg(s.line),
          ...reading,
          note:
            `P, Q, R are ${JSON.stringify(reading.crossings)} and the cevian feet are ${JSON.stringify(reading.cevianFeet)}. `
            + `The three meetings X, Y, Z have twice signed area ${reading.twiceSignedArea} (relative ${reading.relativeSignedArea}), `
            + `and each is ${JSON.stringify(reading.distanceFromXYLine)} board units from the line through the other two. `
            + "That single green line fits all three for any triangle, any O off the sides and any transversal that meets them; the old applet's pedal circles and circumcenter play no part.",
        };
      },
    },

    integer_identity: {
      describe:
        "Take three distinct nonzero integers a, b, c (defaults 2, 3, 5) for the homogeneous line x/a+y/b+z/c=0 with A=(1,0,0), B=(0,1,0), C=(0,0,1) and O=(1,1,1). It computes the determinant of X=(b-c,b,-c), Y=(a,a-c,-c), Z=(a,-b,a-b) with exact integer arithmetic, then places the same three points in the core's real triangle by barycentric coordinates and re-measures their collinearity with the core.",
      args: JSON.stringify({ a: 2, b: 3, c: 5 }),
      run: (args) => {
        const C = core();
        const a = num(args, "a");
        const b = num(args, "b");
        const c = num(args, "c");
        for (const [name, v] of [["a", a], ["b", b], ["c", c]] as [string, number][]) {
          if (!Number.isInteger(v)) throw new Error(`"${name}" must be an integer, got ${v}`);
          if (v === 0) throw new Error(`"${name}" must be nonzero`);
          if (Math.abs(v) > 1000) throw new Error(`"${name}" must be between -1000 and 1000`);
        }
        if (new Set([a, b, c]).size !== 3) {
          throw new Error("a, b and c must be pairwise distinct so P, Q, R and X, Y, Z are finite points");
        }

        const [ai, bi, ci] = [BigInt(a), BigInt(b), BigInt(c)];
        const Xh = [bi - ci, bi, -ci];
        const Yh = [ai, ai - ci, -ci];
        const Zh = [ai, -bi, ai - bi];
        const det = det3(Xh, Yh, Zh);

        /* Barycentric coordinates in the core's opening triangle: the theorem is
         * affine, so (x,y,z) maps to (xA+yB+zC)/(x+y+z). The core's own vector
         * helpers do the arithmetic, and its geometry re-derives the points. */
        const home = C.start({});
        const bary = (x: number, y: number, z: number): Pt => {
          const sum = x + y + z;
          if (Math.abs(sum) < 1e-12) throw new Error("a homogeneous triple has zero coordinate sum");
          return C.mul(C.add(C.add(C.mul(home.A, x), C.mul(home.B, y)), C.mul(home.C, z)), 1 / sum);
        };
        const O = bary(1, 1, 1);
        const P0 = bary(0, b, -c);
        const Q0 = bary(a, 0, -c);
        const predicted = {
          P: P0, Q: Q0, R: bary(a, -b, 0),
          X: bary(b - c, b, -c),
          Y: bary(a, a - c, -c),
          Z: bary(a, -b, a - b),
        };
        const line = C.clipLine(P0, Q0);
        if (!line) throw new Error("the chosen line does not cross the board");
        const s: State = { ...home, O, line, explored: true };
        const { geometry: g, ...reading } = measure(C, s);
        const tol = 1e-5 * Math.max(1, C.distance(home.A, home.B));
        const near = (p: Pt | null, q: Pt): boolean => !!p && C.distance(p, q) < tol;
        const keys = ["P", "Q", "R", "X", "Y", "Z"] as const;
        const matches: Record<string, boolean> = {};
        for (const key of keys) matches[key] = near(g[key], predicted[key]);

        const triple = (v: bigint[]): string => `(${v.join(",")})`;
        return {
          line: { a, b, c, homogeneousEquation: `x/${a} + y/${b} + z/${c} = 0` },
          homogeneous: {
            vertices: { A: "(1,0,0)", B: "(0,1,0)", C: "(0,0,1)" },
            O: "(1,1,1)",
            crossings: {
              P: triple([0n, bi, -ci]), Q: triple([ai, 0n, -ci]), R: triple([ai, -bi, 0n]),
            },
            cevianFeet: { Ap: "(0,1,1)", Bp: "(1,0,1)", Cp: "(1,1,0)" },
            meetings: { X: triple(Xh), Y: triple(Yh), Z: triple(Zh) },
            determinant: det.toString(),
            determinantIsZero: det === 0n,
          },
          affineCheck: {
            triangle: { A: pt(home.A), B: pt(home.B), C: pt(home.C) },
            O: pt(O),
            transversal: seg(line),
            predicted: {
              P: pt(predicted.P), Q: pt(predicted.Q), R: pt(predicted.R),
              X: pt(predicted.X), Y: pt(predicted.Y), Z: pt(predicted.Z),
            },
            ...reading,
            matchesHomogeneousPoints: keys.every((key) => matches[key]),
            perPointMatch: matches,
          },
          note:
            `For a=${a}, b=${b}, c=${c} the determinant of ${triple(Xh)}, ${triple(Yh)}, ${triple(Zh)} is exactly ${det.toString()}, `
            + "and column operations (subtract the first two columns from the third, then add half of it to each of the others) make it cancel for every a, b, c. "
            + `In the core's triangle the same barycentric points have twice signed area ${reading.twiceSignedArea}, `
            + `so the core places them on one line (${JSON.stringify(reading.collinearLine)}). `,
        };
      },
    },
  };
}

/**
 * Echo the fields Track.state saved (from no-pedal-collinearity.js's render)
 * and re-measure that same picture with the core. The page saves A, B, C, O,
 * the two ends of the transversal and the derived points; only the first five
 * are inputs, so the derived ones are rebuilt and checked, not trusted.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported No Pedal Collinearity state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved No Pedal Collinearity position must be an object");
  }
  const C = core();
  const src = state;
  let s: State | null = null;
  try {
    s = {
      A: readPoint(src.A, "A"),
      B: readPoint(src.B, "B"),
      C: readPoint(src.C, "C"),
      O: readPoint(src.O, "O"),
      line: readLine(src.line, "line"),
      options: isPlain(src.options) ? { names: src.options.names === true } : { names: false },
      explored: true,
    };
    if (Math.abs(C.cross(s.A, s.B, s.C)) < 1e-9) throw new Error("saved triangle is degenerate");
    for (const [u, v] of [[s.B, s.C], [s.C, s.A], [s.A, s.B]] as [Pt, Pt][]) {
      if (C.distanceToLine(s.O, u, v) < 1e-9) throw new Error("saved O is on a side");
    }
  } catch {
    s = null;
  }
  const valid = s !== null;
  if (!s) s = C.start({});

  const { geometry: g, ...reading } = measure(C, s);
  const maybePoint = (raw: unknown): Pt | null => {
    if (raw === undefined || raw === null) return null;
    try {
      return readPoint(raw, "saved point");
    } catch {
      return null;
    }
  };
  const pointMatches = (raw: unknown, computed: Pt | null): boolean => {
    const saved = maybePoint(raw);
    if (!saved || !computed) return !saved && !computed;
    return C.distance(saved, computed) < 1e-4;
  };
  const segMatches = (raw: unknown, computed: Line | null): boolean => {
    if (!computed) return raw === undefined || raw === null;
    if (!Array.isArray(raw) || raw.length !== 2) return false;
    const u = maybePoint(raw[0]), v = maybePoint(raw[1]);
    if (!u || !v) return false;
    const forward = C.distance(u, computed[0]) + C.distance(v, computed[1]);
    const backward = C.distance(u, computed[1]) + C.distance(v, computed[0]);
    return Math.min(forward, backward) < 1e-3;
  };
  const savedPointsMatch: Record<string, boolean> = {};
  for (const key of ["P", "Q", "R", "Ap", "Bp", "Cp", "X", "Y", "Z"] as const) {
    savedPointsMatch[key] = pointMatches(src[key], g[key]);
  }

  return {
    ...src,
    stateVersion,
    valid,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), O: pt(s.O),
    line: seg(s.line),
    options: s.options,
    ...reading,
    savedCollinearLine: src.collinear ?? null,
    savedPointsMatch,
    savedCollinearLineMatches: segMatches(src.collinear, g.collinear),
    result: C.result(s),
    note: !valid
      ? "Some saved handles could not be read, so the core's opening picture is shown and re-measured below. "
        + (reading.collinear
          ? "There P, Q, R and A', B', C' exist and X, Y, Z share one green line."
          : "There the construction is degenerate.")
      : `Track.state saved the triangle, O, the two ends of the crossing line and the nine derived points. The core rebuilds ${Object.keys(savedPointsMatch).filter((k) => savedPointsMatch[k]).length}/9 of those derived points from the five inputs, ${reading.collinear ? "finds X, Y, Z on one line" : "cannot draw a line through X, Y, Z here"}, and reports twice signed area ${reading.twiceSignedArea}. This is an illustration with no win or loss.`,
  };
}
