/*
 * run_game_logic actions and saved-position reader for vecten-points.
 *
 * Each action calls the game's real core (vecten-points/ in the site, copied
 * into src/generated/cores/ at build time). The page saves the triangle
 * corners plus the centres and Vecten point it drew; position() rebuilds
 * the same picture from A, B, C with the core and checks the saved values.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["vecten-points"].VectenPointsCore;

type Point = { x: number; y: number };

function readPoint(value: unknown, label: string): Point {
  const p = value as Json | null;
  if (!p || typeof p !== "object" || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) {
    throw new Error(`${label} must have numeric x and y`);
  }
  return { x: Number(p.x), y: Number(p.y) };
}

function readTriangle(source: Json): { A: Point; B: Point; C: Point } {
  return {
    A: readPoint(source.A, "A"),
    B: readPoint(source.B, "B"),
    C: readPoint(source.C, "C"),
  };
}

/** Side lengths, area and the equilateral test, from the core's distance. */
function triangleFacts(tri: { A: Point; B: Point; C: Point }) {
  const V = core();
  const BC = V.dist(tri.B, tri.C);
  const CA = V.dist(tri.C, tri.A);
  const AB = V.dist(tri.A, tri.B);
  const sides = [BC, CA, AB];
  const longest = Math.max(...sides);
  return {
    sideLengths: { BC, CA, AB },
    area: Math.abs(V.cross(V.sub(tri.B, tri.A), V.sub(tri.C, tri.A))) / 2,
    equilateral: longest > 0 && longest - Math.min(...sides) < 1e-7 * longest,
  };
}

/** What the core computed for one orientation of the triangle. */
function summarise(g: any, tri: { A: Point; B: Point; C: Point }) {
  const V = core();
  const facts = triangleFacts(tri);
  const onCvian = (p: Point) =>
    Math.max(
      V.distanceToLine(p, tri.A, g.Ta),
      V.distanceToLine(p, tri.B, g.Tb),
      V.distanceToLine(p, tri.C, g.Tc),
    );
  return {
    outward: g.outward as boolean,
    whichPoint: g.vecten ? (g.outward ? "first Vecten point" : "second Vecten point") : null,
    vecten: g.vecten as Point | null,
    sideCentres: { Ta: g.Ta, Tb: g.Tb, Tc: g.Tc },
    cornerCentres: { Na: g.Na, Nb: g.Nb, Nc: g.Nc },
    sideLengths: facts.sideLengths,
    area: facts.area,
    equilateral: facts.equilateral,
    concurrencyError: g.vecten
      ? onCvian(g.vecten)
      : null,
    cornerCentresError: g.vecten
      ? Math.max(
          V.distanceToLine(g.Na, tri.A, g.Ta),
          V.distanceToLine(g.Nb, tri.B, g.Tb),
          V.distanceToLine(g.Nc, tri.C, g.Tc),
        )
      : null,
    note: V.describe({ A: tri.A, B: tri.B, C: tri.C, explored: true }) as string,
  };
}

/** Whether the centres the page saved agree with a fresh core computation. */
function savedMatchesCore(state: Json, g: any): boolean {
  const V = core();
  if (!g) {
    return ["Ta", "Tb", "Tc", "Na", "Nb", "Nc", "vecten", "outward"].every(
      (k) => state[k] === undefined,
    );
  }
  const close = (saved: unknown, rebuilt: Point) => {
    if (saved === undefined) return true;
    try {
      return V.dist(readPoint(saved, "saved centre"), rebuilt) < 1e-6;
    } catch {
      return false;
    }
  };
  if (
    !close(state.Ta, g.Ta) ||
    !close(state.Tb, g.Tb) ||
    !close(state.Tc, g.Tc) ||
    !close(state.Na, g.Na) ||
    !close(state.Nb, g.Nb) ||
    !close(state.Nc, g.Nc)
  ) {
    return false;
  }
  if (state.vecten !== undefined) {
    if (g.vecten === null) {
      if (state.vecten !== null) return false;
    } else if (state.vecten === null || !close(state.vecten, g.vecten)) {
      return false;
    }
  }
  if (state.outward !== undefined && state.outward !== g.outward) return false;
  return true;
}

export function actions(): GameActions {
  return {
    vecten_point: {
      describe:
        "Builds a square on each side of triangle ABC and reports the side centres T_a, T_b, T_c, the corner centres N_a, N_b, N_c, and the Vecten point where A T_a, B T_b and C T_c meet. Returns valid:false when A, B and C do not form a triangle.",
      args: '{ "A": {"x": 100, "y": 300}, "B": {"x": 380, "y": 300}, "C": {"x": 180, "y": 110} }',
      run: (args) => {
        const V = core();
        const tri = readTriangle(args);
        const g = V.compute(tri.A, tri.B, tri.C);
        if (!g) {
          return {
            A: tri.A,
            B: tri.B,
            C: tri.C,
            valid: false,
            note: V.describe({ ...tri, explored: true }),
          };
        }
        return { A: tri.A, B: tri.B, C: tri.C, valid: true, ...summarise(g, tri) };
      },
    },
    both_points: {
      describe:
        "Compares the first Vecten point (squares outward) with the second (squares inward) for triangle ABC, by computing the same construction for ABC and for the flipped triangle ACB. The two points coincide only for an equilateral triangle, and the inward point is missing for an inward right-angled isosceles triangle.",
      args: '{ "A": {"x": 100, "y": 300}, "B": {"x": 380, "y": 300}, "C": {"x": 180, "y": 110} }',
      run: (args) => {
        const V = core();
        const tri = readTriangle(args);
        const g = V.compute(tri.A, tri.B, tri.C);
        if (!g) {
          return {
            A: tri.A,
            B: tri.B,
            C: tri.C,
            valid: false,
            note: V.describe({ ...tri, explored: true }),
          };
        }
        // Swapping B and C flips the orientation, so the flipped triangle's
        // point is the other Vecten point of the same three corners.
        const flipped = V.compute(tri.A, tri.C, tri.B);
        const outwardG = g.outward ? g : flipped;
        const inwardG = g.outward ? flipped : g;
        const first = outwardG ? outwardG.vecten : null;
        const second = inwardG ? inwardG.vecten : null;
        const between = first && second ? V.dist(first, second) : null;
        const centres = (h: any) => (h ? { Ta: h.Ta, Tb: h.Tb, Tc: h.Tc } : null);
        return {
          A: tri.A,
          B: tri.B,
          C: tri.C,
          valid: true,
          firstVectenPoint: first,
          secondVectenPoint: second,
          firstSideCentres: centres(outwardG),
          secondSideCentres: centres(inwardG),
          pointsCoincide: between === null ? null : between < 1e-9,
          distanceBetweenPoints: between,
          equilateral: triangleFacts(tri).equilateral,
          note:
            between === null
              ? "One of the two constructions has no single common point for this triangle: the inward right-angled isosceles case."
              : between < 1e-9
                ? "For an equilateral triangle the two Vecten points are the same point, its centre."
                : "Outward squares give the first Vecten point; inward squares give the second.",
        };
      },
    },
  };
}

/**
 * What the core says about a position saved by the page. The page saves
 * A, B, C plus Ta, Tb, Tc, Na, Nb, Nc, vecten and outward (and only
 * A, B, C when the corners do not make a triangle); the reading rebuilds
 * the picture from A, B, C and reports whether the saved values agree.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Vecten Points state version ${stateVersion}`);
  }
  const V = core();
  const tri = readTriangle(state);
  const g = V.compute(tri.A, tri.B, tri.C);
  const matches = savedMatchesCore(state, g);
  if (!g) {
    const facts = triangleFacts(tri);
    return {
      A: tri.A,
      B: tri.B,
      C: tri.C,
      valid: false,
      stateVersion,
      squaresPoint: null,
      whichPoint: null,
      vecten: null,
      sideCentres: null,
      cornerCentres: null,
      sideLengths: facts.sideLengths,
      area: facts.area,
      equilateral: facts.equilateral,
      concurrencyError: null,
      cornerCentresError: null,
      savedMatchesCore: matches,
      note: V.describe({ ...tri, explored: true }),
    };
  }
  return {
    A: tri.A,
    B: tri.B,
    C: tri.C,
    valid: true,
    stateVersion,
    squaresPoint: g.outward ? "outward" : "inward",
    savedMatchesCore: matches,
    ...summarise(g, tri),
  };
}
