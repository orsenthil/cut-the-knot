/*
 * run_game_logic actions and saved-position reader for Sum Of Arctangents.
 * Real core: sum-of-arctangents/sum-of-arctangents-core.js -> src/generated/cores/
 * at build time; sides, right angles, tangents and angles all come from
 * SumOfArctangentsCore. This file validates, reports and enumerates. See
 * _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = [number, number];
type S = { n: number; pts: Pt[] };
type Frac = { num: number; den: number } | null;
type Core = {
  MIN_N: number; MAX_N: number; NAMES: string[];
  sides(s: S): { ab: number; bc: number; ca: number };
  rightCorners(s: S): number[];
  isTriangle(s: S): boolean;
  tangent(s: S, i: number): Frac;
  angle(s: S, i: number): number | null;
  fraction(f: NonNullable<Frac>): string;
  isoscelesRight(c: Pt, u: number, v: number): { A: Pt; B: Pt; C: Pt };
};
const core = (): Core =>
  (cores as unknown as Record<string, { SumOfArctangentsCore: Core }>)["sum-of-arctangents"].SumOfArctangentsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;

function whole(v: unknown, lo: number, hi: number, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a whole number from ${lo} to ${hi}`);
  }
  return v;
}

/** A corner as [x, y] grid coordinates, 0..MAX_N. */
function corner(C: Core, v: unknown, label: string): Pt {
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`${label} must be [x, y]`);
  return [whole(v[0], 0, C.MAX_N, `${label} x`), whole(v[1], 0, C.MAX_N, `${label} y`)];
}

function triple(C: Core, v: unknown, label: string): Pt[] {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${label} must be three corners [[ax,ay],[bx,by],[cx,cy]]`);
  return v.map((p, i) => corner(C, p, `${label} ${C.NAMES[i]}`));
}

/** What the page says under the picture, from the core's answers. */
function says(C: Core, s: S): string {
  if (!C.isTriangle(s)) {
    const same = s.pts.some((p, i) => s.pts.some((q, j) => i < j && p[0] === q[0] && p[1] === q[1]));
    return same
      ? "Two corners are on the same point, so there is no triangle. Drag one away."
      : "A, B and C are in a straight line, so there is no triangle.";
  }
  const right = C.rightCorners(s);
  if (!right.length) return "No right angle yet. Move a corner.";
  const i = right[0], q = C.sides(s);
  const next = [q.ab, q.bc, q.ca];
  const pair = [[next[0], next[2]], [next[0], next[1]], [next[1], next[2]]][i];
  return `Right angle at ${C.NAMES[i]}` + (pair[0] === pair[1] ? ", and the two sides next to it are equal." : ".");
}

function report(C: Core, s: S) {
  const q = C.sides(s);
  return {
    gridSquares: s.n,
    corners: C.NAMES.map((name, i) => ({ name, x: s.pts[i][0], y: s.pts[i][1] })),
    isTriangle: C.isTriangle(s),
    squaredSides: { AB: q.ab, BC: q.bc, CA: q.ca },
    rightAngleAt: C.rightCorners(s).map((i) => C.NAMES[i]),
    angles: C.NAMES.map((name, i) => {
      const t = C.tangent(s, i), a = C.angle(s, i);
      return {
        corner: name,
        degrees: a === null ? null : r4(a),
        tangent: t === null ? null : C.fraction(t),
        isRight: t !== null && t.den === 0,
      };
    }),
    cornersOutsideGrid: C.NAMES.filter((_, i) => s.pts[i][0] > s.n || s.pts[i][1] > s.n),
    says: says(C, s),
  };
}

export function actions(): GameActions {
  return {
    triangle: {
      describe: "Measure triangle ABC on the grid with the core: squared sides, which corners are right angles (Pythagoras on integers), and each corner's tangent as a reduced fraction with its angle in degrees. points is [[ax,ay],[bx,by],[cx,cy]], whole numbers 0..100; n (3..100, default 10) is the grid size.",
      args: '{"points":[[4,7],[8,1],[1,2]],"n":10}',
      run: (args) => {
        const C = core();
        const n = args.n == null ? 10 : whole(args.n, C.MIN_N, C.MAX_N, 'argument "n"');
        return report(C, { n, pts: triple(C, args.points, 'argument "points"') });
      },
    },
    isosceles_right: {
      describe: "Build the right isosceles triangle the core makes from corner C and a vector (u, v): A = C + (u, v), B = C + (v, -u). Reports the triangle and checks the right angle and equal sides. c is [x,y]; u, v whole numbers; every corner must land on the grid points 0..100.",
      args: '{"c":[5,5],"u":2,"v":1}',
      run: (args) => {
        const C = core();
        const c = corner(C, args.c, 'argument "c"');
        const u = whole(args.u, -C.MAX_N, C.MAX_N, 'argument "u"'), v = whole(args.v, -C.MAX_N, C.MAX_N, 'argument "v"');
        const t = C.isoscelesRight(c, u, v);
        const pts = [t.A, t.B, t.C].map((p, i) => corner(C, p, `the built corner ${C.NAMES[i]}`));
        return report(C, { n: C.MAX_N, pts });
      },
    },
    count_right_triangles: {
      describe: "Count, with the core's right-angle test, every triangle on the points 0..n by 0..n (n from 3 to 8; each set of three points once, collinear sets skipped) that has a right angle, and how many of those are isosceles.",
      args: '{"n":4}',
      run: (args) => {
        const C = core();
        const n = whole(args.n, C.MIN_N, 8, 'argument "n"');
        const all: Pt[] = [];
        for (let x = 0; x <= n; x++) for (let y = 0; y <= n; y++) all.push([x, y]);
        let triangles = 0, right = 0, isosceles = 0;
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) for (let k = j + 1; k < all.length; k++) {
          const s: S = { n, pts: [all[i], all[j], all[k]] };
          if (!C.isTriangle(s)) continue;
          triangles++;
          const r = C.rightCorners(s);
          if (!r.length) continue;
          right++;
          const q = C.sides(s), side = [q.ab, q.bc, q.ca];
          const legs = [[side[0], side[2]], [side[0], side[1]], [side[1], side[2]]][r[0]];
          if (legs[0] === legs[1]) isosceles++;
        }
        return { gridSquares: n, points: all.length, triangles, rightTriangles: right, rightIsosceles: isosceles };
      },
    },
  };
}

/** Check the saved picture is one the page can reach, then measure it. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sum Of Arctangents state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Sum Of Arctangents position must be an object");
  const C = core();
  const n = whole(state.n, C.MIN_N, C.MAX_N, "saved n");
  const s: S = { n, pts: triple(C, state.pts, "saved corners") };
  return {
    stateVersion, kind: "demo",
    ...report(C, s),
    note: "A picture to explore, with no win or loss. " + says(C, s) + " Each tangent is |cross| / dot of the two sides leaving the corner, so a right angle has no tangent.",
  };
}
