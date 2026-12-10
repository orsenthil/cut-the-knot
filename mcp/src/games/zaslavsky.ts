/*
 * run_game_logic actions and saved-position reader for Zaslavsky.
 *
 * The real core is zaslavsky/zaslavsky-core.js, copied into
 * src/generated/cores/ at build time. It reflects triangle ABC in a centre
 * P to A'B'C', draws one line through each reflected corner in a chosen
 * parallel direction, and meets the sidelines BC, CA, AB at X, Y, Z; the
 * theorem is that X, Y, Z are always collinear. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["zaslavsky"].ZaslavskyCore;
type Core = ReturnType<typeof core>;

type Point = { x: number; y: number };
type State = {
  A: Point; B: Point; C: Point; P: Point;
  dirCentre: Point; R: Point;
  showNames: boolean; showParallels: boolean; showLine: boolean; showExtras: boolean;
};
type Figure = ReturnType<Core["compute"]>;

const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : round(v);
const pt = (p: Point | null | undefined): Point | null =>
  p ? { x: round(p.x), y: round(p.y) } : null;
const close = (a: number | null, b: number | null): boolean =>
  a !== null && b !== null && Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));

function coord(value: unknown, label: string): number {
  if (typeof value !== "number" && typeof value !== "string") {
    throw new Error(`${label} must be a number, got ${JSON.stringify(value)}`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number, got ${JSON.stringify(value)}`);
  return n;
}

/** Accept a page {x, y} point or an [x, y] array; fall back when absent. */
function readPoint(args: Json, key: string, fallback?: Point): Point {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing argument "${key}": give [x, y] or { "x": ..., "y": ... }`);
  }
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] with exactly two numbers`);
    return { x: coord(v[0], `${key}[0]`), y: coord(v[1], `${key}[1]`) };
  }
  if (typeof v === "object") {
    const o = v as Json;
    return { x: coord(o.x, `${key}.x`), y: coord(o.y, `${key}.y`) };
  }
  throw new Error(`argument "${key}" must be [x, y] or { "x": ..., "y": ... }`);
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * A core position from tutor arguments or from the page's saved state.
 * Points default to the page's opening figure. The parallel direction is
 * given by `dir` (any nonzero [dx, dy], in which case R is put on the
 * core's direction circle) or, as the page saves it, by R against dirCentre.
 */
function readState(args: Json): State {
  const C = core();
  const fresh = C.start() as State;
  const A = readPoint(args, "A", fresh.A);
  const B = readPoint(args, "B", fresh.B);
  const Cpt = readPoint(args, "C", fresh.C);
  const P = readPoint(args, "P", fresh.P);
  const dirCentre = readPoint(args, "dirCentre", fresh.dirCentre);

  let R: Point;
  if (args.dir !== undefined && args.dir !== null) {
    const d = readPoint(args, "dir");
    const n = Math.hypot(d.x, d.y);
    if (n < 1e-12) throw new Error('argument "dir" must be a nonzero direction vector, e.g. [1, 0] for horizontal parallels');
    R = {
      x: dirCentre.x + (d.x / n) * C.DIR_RADIUS,
      y: dirCentre.y + (d.y / n) * C.DIR_RADIUS,
    };
  } else if (args.R !== undefined && args.R !== null) {
    R = readPoint(args, "R", fresh.R);
    if (Math.hypot(R.x - dirCentre.x, R.y - dirCentre.y) < 1e-12) {
      throw new Error('argument "R" must differ from "dirCentre": R - dirCentre is the parallel direction');
    }
  } else {
    R = { x: dirCentre.x + (fresh.R.x - fresh.dirCentre.x), y: dirCentre.y + (fresh.R.y - fresh.dirCentre.y) };
  }

  return {
    A, B, C: Cpt, P, dirCentre, R,
    showNames: readBool(args, "showNames", fresh.showNames),
    showParallels: readBool(args, "showParallels", fresh.showParallels),
    showLine: readBool(args, "showLine", fresh.showLine),
    showExtras: readBool(args, "showExtras", fresh.showExtras),
  };
}

type Ordinates = {
  tA: number | null; tB: number | null; tC: number | null;
  tAp: number | null; tBp: number | null; tCp: number | null;
  tX: number | null; tY: number | null; tZ: number | null;
};

function heightsOf(C: Core, f: Figure): { values: Ordinates; n: Point } {
  const o = C.ordinates(f);
  const pick = (v: number | null | undefined): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return {
    n: o.n as Point,
    values: {
      tA: pick(o.tA), tB: pick(o.tB), tC: pick(o.tC),
      tAp: pick(o.tAp), tBp: pick(o.tBp), tCp: pick(o.tCp),
      tX: pick(o.tX), tY: pick(o.tY), tZ: pick(o.tZ),
    },
  };
}

function roundedHeights(h: Ordinates) {
  return {
    tA: maybe(h.tA), tB: maybe(h.tB), tC: maybe(h.tC),
    tAp: maybe(h.tAp), tBp: maybe(h.tBp), tCp: maybe(h.tCp),
    tX: maybe(h.tX), tY: maybe(h.tY), tZ: maybe(h.tZ),
  };
}

/** Scaled collinearity verdict: |(Y-X) x (Z-X)| against |XY|.|XZ|. */
function collinearity(C: Core, f: Figure): boolean | null {
  const { X, Y, Z } = f;
  if (!X || !Y || !Z) return null;
  const cross = C.collinearCross(f) as number | null;
  if (cross === null) return null;
  const scale = Math.max(1, C.dist(X, Y) * C.dist(X, Z));
  return Math.abs(cross) <= 1e-7 * scale;
}

/** Everything the core computes about one figure, in tutor-friendly units. */
function reading(C: Core, s: State) {
  const f = C.compute(s) as Figure;
  const menelaus = C.menelaus(f) as number | null;
  const cross = C.collinearCross(f) as number | null;
  const { values: heights } = heightsOf(C, f);
  const missingPoints = (["X", "Y", "Z"] as const).filter((k) => !f[k]);
  const degenerateTriangle =
    Math.abs(C.cross(C.sub(s.B, s.A), C.sub(s.C, s.A))) < 1e-9;
  const collinear = collinearity(C, f);

  const note = degenerateTriangle
    ? "A, B and C lie on one line, so there is no genuine triangle and no sidelines for X, Y, Z to meet; move a corner off the line."
    : missingPoints.length
      ? `The direction is parallel to a sideline, so ${missingPoints.join(", ")} is not in the picture; turn dir away from every sideline to bring it back.`
      : "X, Y and Z are collinear and the Menelaus product (XB/XC)(YC/YA)(ZA/ZB) is 1, as the theorem promises for any centre P and any direction parallel to no sideline.";

  return {
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    dirCentre: pt(s.dirCentre), R: pt(s.R),
    showNames: s.showNames, showParallels: s.showParallels,
    showLine: s.showLine, showExtras: s.showExtras,
    direction: pt(f.dir),
    Ap: pt(f.Ap), Bp: pt(f.Bp), Cp: pt(f.Cp),
    X: pt(f.X), Y: pt(f.Y), Z: pt(f.Z),
    N: pt(f.N), K: pt(f.K), Zp: pt(f.Zp),
    missingPoints,
    degenerateTriangle,
    collinear,
    collinearCross: maybe(cross),
    menelausProduct: maybe(menelaus),
    heights: roundedHeights(heights),
    status: C.describe(f) as string,
    note,
  };
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "For triangle ABC, centre P and a parallel direction dir (a nonzero [dx, dy]; points may be [x, y] or {x, y} and omitted ones use the page's opening figure), reflect A, B, C in P and meet the sidelines BC, CA, AB at X, Y, Z, reporting the reflections, meeting points, Menelaus product and whether X, Y, Z are collinear. A direction parallel to a sideline leaves the matching meeting point null.",
      args: '{ "A": [0, 0], "B": [5, 0], "C": [2, 4], "P": [1, 1], "dir": [2, 1] }',
      run: (args) => {
        const C = core();
        return reading(C, readState(args));
      },
    },
    check_claims: {
      describe:
        "Test the page's heights proof for triangle ABC, centre P and direction dir: reflecting in P negates heights across the parallels, tX = -tA (cyclically), the Cabart ratios (tB + tA)/(tC + tA) etc. hold and telescope to a Menelaus product of 1, X, Y, Z are collinear, and the helper point Z' is the reflection of Z. Returns one boolean per claim and the names that fail.",
      args: '{ "A": [0, 0], "B": [5, 0], "C": [2, 4], "P": [1, 1], "dir": [2, 1] }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const f = C.compute(s) as Figure;
        const { values: h } = heightsOf(C, f);
        const finite = !!(f.X && f.Y && f.Z);
        const degenerateTriangle =
          Math.abs(C.cross(C.sub(s.B, s.A), C.sub(s.C, s.A))) < 1e-9;
        const neg = (a: number | null) => (a === null ? null : -a);

        const reflectionHeightsNegated =
          close(h.tAp, neg(h.tA)) && close(h.tBp, neg(h.tB)) && close(h.tCp, neg(h.tC));
        const meetingHeightsNegated =
          finite && close(h.tX, neg(h.tA)) && close(h.tY, neg(h.tB)) && close(h.tZ, neg(h.tC));

        // Directed ratios along the sidelines, and the heights prediction.
        const ratioOf = (param: number): number | null =>
          Number.isFinite(param) && param !== 1 ? param / (param - 1) : null;
        const sum = (a: number | null, b: number | null): number | null =>
          a === null || b === null ? null : a + b;
        const predictedXB_XC = (() => {
          const d = sum(h.tC, h.tA);
          const n1 = sum(h.tB, h.tA);
          return n1 === null || d === null || Math.abs(d) < 1e-12 ? null : n1 / d;
        })();
        const predictedYC_YA = (() => {
          const d = sum(h.tA, h.tB);
          const n1 = sum(h.tC, h.tB);
          return n1 === null || d === null || Math.abs(d) < 1e-12 ? null : n1 / d;
        })();
        const predictedZA_ZB = (() => {
          const d = sum(h.tB, h.tC);
          const n1 = sum(h.tA, h.tC);
          return n1 === null || d === null || Math.abs(d) < 1e-12 ? null : n1 / d;
        })();

        const xbXc = finite ? ratioOf(C.paramAlong(f.X as Point, s.B, s.C)) : null;
        const ycYa = finite ? ratioOf(C.paramAlong(f.Y as Point, s.C, s.A)) : null;
        const zaZb = finite ? ratioOf(C.paramAlong(f.Z as Point, s.A, s.B)) : null;
        const cabartRatiosHold =
          finite &&
          close(xbXc, predictedXB_XC) &&
          close(ycYa, predictedYC_YA) &&
          close(zaZb, predictedZA_ZB);

        const menelaus = C.menelaus(f) as number | null;
        const menelausIsOne = close(menelaus, 1);
        const collinear = collinearity(C, f) === true;
        const reflectedZ = f.Z ? C.reflect(f.Z, s.P) : null;
        const zpIsReflectionOfZ = reflectedZ && f.Zp
          ? C.dist(reflectedZ, f.Zp) <= 1e-7 * Math.max(1, C.dist(reflectedZ, f.Zp))
          : false;

        const claims = {
          allPointsFinite: finite,
          triangleNonDegenerate: !degenerateTriangle,
          reflectionHeightsNegated,
          meetingHeightsNegated,
          cabartRatiosHold,
          menelausIsOne,
          collinear,
          zpIsReflectionOfZ,
        };
        const failed = (Object.keys(claims) as (keyof typeof claims)[]).filter((k) => !claims[k]);
        const missingPoints = (["X", "Y", "Z"] as const).filter((k) => !f[k]);

        return {
          A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
          direction: pt(f.dir),
          ...claims,
          allHold: failed.length === 0,
          failed,
          missingPoints,
          ratios: {
            XB_XC: maybe(xbXc), YC_YA: maybe(ycYa), ZA_ZB: maybe(zaZb),
            predictedXB_XC: maybe(predictedXB_XC),
            predictedYC_YA: maybe(predictedYC_YA),
            predictedZA_ZB: maybe(predictedZA_ZB),
          },
          heights: roundedHeights(h),
          menelausProduct: maybe(menelaus),
          collinearCross: maybe(C.collinearCross(f) as number | null),
          note: failed.length
            ? degenerateTriangle
              ? "A, B and C lie on one line, so there is no genuine triangle to check; move a corner off the line."
              : missingPoints.length
                ? `The direction is parallel to a sideline, so ${missingPoints.join(", ")} is missing and the proof's ratios have nothing to act on; turn dir away from every sideline.`
                : "A claim failed at this figure; see \"failed\" for which step of the heights proof breaks."
            : "Every step holds: reflection and sliding along a parallel negate the heights, so tX = -tA (cyclically), the three Cabart ratios telescope to the Menelaus product 1, and X, Y, Z are collinear.",
        };
      },
    },
  };
}

/** What the core says about the figure saved by the page. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Zaslavsky state version ${stateVersion}`);
  const C = core();
  const s = readState(state);
  return {
    stateVersion,
    ...reading(C, s),
  };
}
