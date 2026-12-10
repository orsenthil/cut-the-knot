/*
 * run_game_logic actions and saved-position reader for Vecten Collinearity.
 *
 * The real core is vecten-collinearity/vecten-collinearity-core.js, copied
 * into src/generated/cores/ at build time. On each side of triangle ABC it
 * builds a square outward (away from the opposite vertex) or inward
 * (toward it); the centre of the square on the opposite side, joined to
 * each vertex, gives three cevians meeting in one point (Ceva's theorem):
 * the first Vecten point for the outward squares and the second for the
 * inward ones. The claim on the page is that those two points and the
 * centre of the nine-point circle (through the three side midpoints)
 * always lie on one straight line, which coordinates confirm: each square
 * centre is the side midpoint plus half the side vector turned through a
 * right angle, and the determinant of the three points expands to 0.
 *
 * Two exceptions matter and are reported, not hidden. A flat triangle
 * (corners on one line) has no nine-point circle at all, and for some
 * genuine triangles the three inward cevians are parallel or coincident,
 * so there is no single second Vecten point (for (0,0), (0,1), (1,0) they
 * all lie on x + y = 1). For an equilateral triangle all three points
 * coincide. Coordinates are the page's 400 x 300 board units, y downward;
 * actions accept any finite plane coordinates, as the theorem is
 * coordinate-free. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Square = {
  side: string;
  from: string;
  to: string;
  opposite: string;
  vertices: Point[];
  center: Point;
};
type NinePointCircle = {
  center: Point;
  radius: number;
  midpoints: { a: Point; b: Point; c: Point };
} | null;
type Collinearity = {
  outer: Point | null;
  inner: Point | null;
  nineCenter: Point | null;
  nine: NinePointCircle;
  defined: boolean;
  collinear: boolean;
  area2: number | null;
  allCoincide: boolean;
};
type State = {
  width: number;
  height: number;
  A: Point;
  B: Point;
  C: Point;
  showOuter: boolean;
  showInner: boolean;
  showNinePoint: boolean;
};
interface Core {
  WIDTH: number;
  HEIGHT: number;
  start(options?: {
    A?: Point;
    B?: Point;
    C?: Point;
    showOuter?: boolean;
    showInner?: boolean;
    showNinePoint?: boolean;
  }): State;
  squares(state: State, kind: "outer" | "inner"): Square[];
  collinearity(state: State): Collinearity;
  isDegenerate(state: State): boolean;
  distance(a: Point, b: Point): number;
  doubledArea(a: Point, b: Point, c: Point): number;
  result(): null;
}

/*
 * Cast through a record of the one entry this module needs: the generated
 * cores index is written by the build, and this keeps the module compiling
 * before and after that entry is added, while still reading the real core
 * verbatim through cores["vecten-collinearity"].
 */
const core = (): Core =>
  (cores as unknown as Record<string, { VectenCollinearityCore: Core }>)[
    "vecten-collinearity"
  ].VectenCollinearityCore;

const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
/** Non-finite / missing measurements (an undefined point) are reported as null. */
const maybe = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? round(v) : null;
/** Keep significant digits for tiny signed areas, which are the interesting part. */
const small = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v)
    ? v !== 0 && Math.abs(v) < 1e-4
      ? Number(v.toPrecision(3))
      : round(v)
    : null;
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** Accept both the page's saved {x, y} and short [x, y] arguments. */
function asPoint(raw: unknown, label: string): Point {
  if (raw === undefined || raw === null) {
    throw new Error(`${label} is required and must be [x, y] or {x, y}`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or {x, y}`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (typeof raw === "object") {
    const o = raw as Json;
    [x, y] = [num(o, "x"), num(o, "y")];
  } else {
    throw new Error(`${label} must be [x, y] or {x, y}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} is not a finite point`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Point): Point {
  const raw = args[key];
  if (raw === undefined || raw === null) return { ...fallback };
  return asPoint(raw, `argument "${key}"`);
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/**
 * Build a core state. For tutor actions a missing corner keeps the page's
 * starting one and the show* layers are strictly boolean; for a saved
 * Track.state position the corners A, B, C are required and the layers are
 * read leniently, exactly as the page saved them.
 */
function readState(C: Core, args: Json, saved: boolean): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(
      saved
        ? 'saved Vecten Collinearity position must be an object with A, B, C points'
        : 'arguments must be an object with optional A, B, C points and optional boolean showOuter, showInner, showNinePoint layers',
    );
  }
  const seed = C.start({});
  const corner = (key: "A" | "B" | "C"): Point =>
    saved ? asPoint(args[key], `saved "${key}"`) : pointArg(args, key, seed[key]);
  const layer = (key: "showOuter" | "showInner" | "showNinePoint"): boolean =>
    saved ? args[key] === true : boolArg(args, key, seed[key]);
  return C.start({
    A: corner("A"),
    B: corner("B"),
    C: corner("C"),
    showOuter: layer("showOuter"),
    showInner: layer("showInner"),
    showNinePoint: layer("showNinePoint"),
  });
}

/** Square centres by side, for one kind ("outer" or "inner"). */
function squareCentres(C: Core, s: State, kind: "outer" | "inner"): Record<string, Point | null> {
  const out: Record<string, Point | null> = {};
  for (const sq of C.squares(s, kind)) out[sq.side] = pt(sq.center);
  return out;
}

/** Everything the core says about one triangle: the three points and their line. */
function reading(C: Core, s: State) {
  const col = C.collinearity(s);
  const degenerate = C.isDegenerate(s);
  const dist = (a: Point | null, b: Point | null): number | null =>
    a && b ? maybe(C.distance(a, b)) : null;
  const collinear: boolean | null = col.defined ? col.collinear : null;

  const note = degenerate
    ? "The three corners lie on one line, so there is no triangle and no nine-point circle: collinearity does not apply here and is reported as null. Drag a corner off the line."
    : !col.outer
      ? "For this triangle the three outward lines do not meet in one finite point, so there is no first Vecten point; the page says this does not happen for a genuine triangle."
      : !col.defined
        ? "The first Vecten point and the nine-point centre exist, but there is no single second Vecten point: the three inward cevians are parallel or coincident. The collinearity claim applies only when all three points exist."
        : col.allCoincide
          ? "All three points coincide (as they do for an equilateral triangle), so the line through them is not unique, but the collinearity claim holds trivially. Drag a corner to pull them apart."
          : "The first Vecten point, the second Vecten point and the centre of the nine-point circle are collinear: their signed double area is zero to numerical precision, however the triangle is dragged.";

  return {
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    board: { width: C.WIDTH, height: C.HEIGHT },
    shown: {
      showOuter: s.showOuter,
      showInner: s.showInner,
      showNinePoint: s.showNinePoint,
    },
    degenerate,
    vectenPoints: {
      firstOuter: pt(col.outer),
      secondInner: pt(col.inner),
    },
    ninePointCircle: col.nine
      ? {
          center: pt(col.nine.center),
          radius: maybe(col.nine.radius),
          midpoints: {
            a: pt(col.nine.midpoints.a),
            b: pt(col.nine.midpoints.b),
            c: pt(col.nine.midpoints.c),
          },
        }
      : null,
    squareCentres: {
      outer: squareCentres(C, s, "outer"),
      inner: squareCentres(C, s, "inner"),
    },
    collinearity: {
      defined: col.defined,
      collinear,
      allCoincide: col.allCoincide,
      signedDoubleArea: small(col.area2),
      distances: {
        outerToInner: dist(col.outer, col.inner),
        outerToNineCentre: dist(col.outer, col.nineCenter),
        innerToNineCentre: dist(col.inner, col.nineCenter),
      },
    },
    note,
  };
}

/**
 * How far a Vecten point sits from each of its three cevians, as a
 * dimensionless |sin| (doubled area over the product of the two lengths),
 * so the numbers are comparable at any scale. Null when there is no point.
 */
function cevianResiduals(
  C: Core,
  s: State,
  kind: "outer" | "inner",
  p: Point | null,
): number[] | null {
  if (!p) return null;
  return C.squares(s, kind).map((sq) => {
    const v = s[sq.opposite as "A" | "B" | "C"];
    const denom = C.distance(v, sq.center) * C.distance(v, p);
    return denom > 0 && Number.isFinite(denom)
      ? Math.abs(C.doubledArea(v, sq.center, p)) / denom
      : NaN;
  });
}

const concur = (residuals: number[] | null): boolean | null =>
  residuals === null || residuals.some((v) => !Number.isFinite(v))
    ? null
    : residuals.every((v) => v <= 1e-9);

export function actions(): GameActions {
  return {
    collinearity: {
      describe:
        "For a triangle with corners A, B, C (each {x, y} or [x, y] in plane coordinates, y downward on the page's 400 by 300 board; omit a corner to keep the page's starting one, and optionally give boolean showOuter/showInner/showNinePoint layers) run the real core and report the first (outward-square) and second (inward-square) Vecten points, the nine-point centre, radius and side midpoints, the six square centres by side, and whether the three points are collinear with their signed double area and pairwise distances. The example is the page's 3-4-5 triangle, whose points are (6/7, 6/7), (-6, 6) and (1, 3/4); a flat triangle, or one with no single second Vecten point, reports collinear as null rather than false.",
      args: '{ "A": [0, 0], "B": [4, 0], "C": [0, 3] }',
      run: (args) => {
        const C = core();
        return reading(C, readState(C, args, false));
      },
    },
    check_claims: {
      describe:
        "Test the page's claims for a triangle A, B, C (arguments as in collinearity): that a genuine triangle has a first Vecten point, that each Vecten point lies on all three of its vertex-to-square-centre cevians (reported as scale-free residuals), that the three points are collinear whenever all of them exist, and that they all coincide in the equilateral case. The two genuine exceptions are listed instead of counted as failures of the conditional claim: a flat triangle has no nine-point circle, and some genuine triangles have no single second Vecten point because the inward cevians are parallel or coincident. The example is the right-isosceles triangle (0, 0), (0, 1), (1, 0), whose three inward cevians all lie on the line x + y = 1.",
      args: '{ "A": [0, 0], "B": [0, 1], "C": [1, 0] }',
      run: (args) => {
        const C = core();
        const s = readState(C, args, false);
        const col = C.collinearity(s);
        const degenerate = C.isDegenerate(s);
        const outerRes = cevianResiduals(C, s, "outer", col.outer);
        const innerRes = cevianResiduals(C, s, "inner", col.inner);
        const shown = (rs: number[] | null): Array<number | null> | null =>
          rs === null ? null : rs.map(maybe);

        const exceptions: string[] = [];
        if (degenerate) {
          exceptions.push(
            "the corners are collinear, so there is no genuine triangle and no nine-point circle",
          );
        } else {
          if (!col.outer) {
            exceptions.push("there is no single first Vecten point");
          }
          if (!col.inner) {
            exceptions.push(
              "there is no single second Vecten point: the inward cevians are parallel or coincident",
            );
          }
          if (!col.nineCenter) {
            exceptions.push("there is no nine-point centre");
          }
        }

        const claims = {
          genuineTriangle: !degenerate,
          firstVectenPointExists: col.outer !== null,
          secondVectenPointExists: col.inner !== null,
          ninePointCentreExists: col.nineCenter !== null,
          allThreePointsDefined: col.defined,
          collinearWhenDefined: col.defined ? col.collinear : null,
          allThreeCoincide: col.allCoincide,
          outerCeviansConcur: concur(outerRes),
          innerCeviansConcur: concur(innerRes),
        };

        const note = degenerate
          ? "Flat triangle: there is no nine-point circle and no Vecten collinearity claim to test; drag a corner off the line."
          : !col.defined
            ? "Not every claim applies here: a point is missing (see exceptions), so collinearity is reported as null. The first Vecten point still exists for this genuine triangle, and each existing Vecten point lies on its three cevians."
            : col.allCoincide
              ? "Every applicable claim holds, trivially: all three points coincide, as for an equilateral triangle."
              : "Every page claim holds here: both Vecten points exist and lie on their cevians, the nine-point centre exists, and the three points are collinear.";

        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          degenerate,
          claims,
          cevianResiduals: { outer: shown(outerRes), inner: shown(innerRes) },
          exceptions,
          note,
        };
      },
    },
  };
}

/** The page's saved picture, rebuilt and re-measured with the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Vecten Collinearity state version ${stateVersion} (expected 1)`);
  }
  const C = core();
  const s = readState(C, state, true);
  const r = reading(C, s);

  const savedPt = (raw: unknown): Point | null => pt(raw as Point | null | undefined);
  const saved = {
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    showOuter: s.showOuter,
    showInner: s.showInner,
    showNinePoint: s.showNinePoint,
    outer: savedPt(state.outer),
    inner: savedPt(state.inner),
    nineCenter: savedPt(state.nineCenter),
    nineRadius:
      typeof state.nineRadius === "number" && Number.isFinite(state.nineRadius)
        ? round(state.nineRadius)
        : null,
    collinear: state.collinear === true ? true : state.collinear === false ? false : null,
  };

  const gap = (a: Point | null, b: Point | null): number | null =>
    a && b ? maybe(C.distance(a, b)) : a === null && b === null ? 0 : null;
  const coreNineRadius: number | null = r.ninePointCircle ? r.ninePointCircle.radius : null;
  const nineRadiusGap: number | null =
    saved.nineRadius !== null && coreNineRadius !== null
      ? maybe(Math.abs(saved.nineRadius - coreNineRadius))
      : saved.nineRadius === null && coreNineRadius === null
        ? 0
        : null;

  return {
    stateVersion,
    saved,
    reading: r,
    savedVsCore: {
      outerGap: gap(saved.outer, r.vectenPoints.firstOuter),
      innerGap: gap(saved.inner, r.vectenPoints.secondInner),
      nineCenterGap: gap(saved.nineCenter, r.ninePointCircle?.center ?? null),
      nineRadiusGap,
      collinearAgrees: saved.collinear === r.collinearity.collinear,
    },
    isIllustration: C.result() === null,
    note:
      "Track.state saves the three dragged corners, the three layer checkboxes, and the derived first and second Vecten points, nine-point centre, radius and collinear verdict. The reading rebuilds the picture from A, B, C alone with the page's own core, and savedVsCore shows how far the saved derived points are from the recomputed ones. This is an illustration: there is no win or loss.",
  };
}
