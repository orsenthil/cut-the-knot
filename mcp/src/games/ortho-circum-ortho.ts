/*
 * run_game_logic actions and saved-position reader for Ortho Circum Ortho.
 *
 * The real core is ortho-circum-ortho/ortho-circum-ortho-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 400 x 300 view, y down.
 *
 * Nagel's theorem: with D, E, F the feet of the altitudes from A, B, C (the
 * orthic triangle), the side DE is perpendicular to CO, where O is the
 * circumcenter; likewise EF is perpendicular to AO and FD to BO. K = DE ∩ CO
 * carries the page's right-angle mark. The proof is that O and H (the
 * orthocenter) are isogonal conjugates: reflecting an altitude in the angle
 * bisector at a corner gives the radius to O, and the orthic sides are
 * antiparallels of the opposite sides. An altitude is square to the side it
 * meets, so after both reflections each orthic side is square to the matching
 * radius.
 *
 * This is the fixed-O picture of the OrthoCircumOrtho page. It is NOT the
 * OrthoCircum page, where a point P moves and its pedal triangle is compared
 * with the triangle cut by its cevians on the circumcircle. This is a demo, so
 * there is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Geometry = {
  degenerate: boolean;
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt;
  H: Pt; O: Pt; r: number; circle: Circle; K: Pt;
};
type Residuals = {
  nagel: number; orthic: number; rightAtK: number; KOnDE: number; KOnCO: number;
  circle: number; altitudes: number; feet: number; isogonal: number;
  antiparallel: number; equalAngles: number;
};
type State = {
  A: Pt; B: Pt; C: Pt;
  showNames: boolean; showHint: boolean; showStatement: boolean;
  moves: number; explored: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; NAMES: string[]; OPTION_KEYS: string[];
  add(p: Pt, q: Pt): Pt; sub(p: Pt, q: Pt): Pt; dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number; dist(p: Pt, q: Pt): number;
  unit(p: Pt): Pt; finite(p: Pt): boolean;
  twiceArea(a: Pt, b: Pt, c: Pt): number;
  perpResidual(p: Pt, q: Pt, r: Pt, s: Pt): number;
  onLine(K: Pt, p: Pt, q: Pt): number;
  parallelResidual(d: Pt, p: Pt, q: Pt): number;
  angleAt(v: Pt, p: Pt, q: Pt): number;
  isogonalDirection(v: Pt, p: Pt, q: Pt, d: Pt): Pt;
  start(options?: Json): State;
  compute(state: State): Geometry;
  residuals(g: Geometry): Residuals | null;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["ortho-circum-ortho"].OrthoCircumOrthoCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (finite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && finite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && finite(p.x) && finite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const deg = (rad: number): number => r6((rad * 180) / Math.PI);
/* Residuals are normalised (dimensionless); this is the "holds" cut-off. */
const HOLDS = 1e-6;

const DISTINCTION_NOTE =
  "This is Nagel's theorem on the OrthoCircumOrtho page: O and H are fixed by ABC, and every side of the orthic triangle is square to the radius at the opposite corner. " +
  "It is not the OrthoCircum page, where a moving point P's pedal triangle is compared with the triangle its cevians cut on the circumcircle. " +
  "This is an illustration, so there is no win or loss.";

/** The picture the live page saved, from porting/live-fixtures/ortho-circum-ortho.json. */
const FIXTURE: Json = {
  A: { x: 83, y: 80 }, B: { x: 200, y: 240 }, C: { x: 320, y: 90 },
  showNames: true, showHint: true, showStatement: false, moves: 1, explored: true,
};
const EXAMPLE_ARGS = JSON.stringify({ A: FIXTURE.A, B: FIXTURE.B, C: FIXTURE.C });

/** A board point as [x, y] or { x, y }, with finite coordinates. */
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

function flag(args: Json, key: string, fallback: boolean): boolean {
  const raw = args[key];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** A real core state from the supplied corners and checkboxes. */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with A, B and C points");
  const seed = C.start({});
  const defaults: Record<string, boolean> = {
    showNames: seed.showNames, showHint: seed.showHint, showStatement: seed.showStatement,
  };
  const opts: Json = {};
  for (const name of C.NAMES) {
    if (args[name] !== undefined && args[name] !== null) opts[name] = readPoint(args[name], name);
  }
  for (const key of C.OPTION_KEYS) opts[key] = flag(args, key, defaults[key] ?? false);
  return C.start(opts);
}

/** A flat triangle has no altitudes to speak of; the applet draws nothing. */
function requireTriangle(C: Core, s: State): void {
  if (Math.abs(C.twiceArea(s.A, s.B, s.C)) < 1e-9) {
    throw new Error("A, B and C must be three distinct, non-collinear corners of a triangle");
  }
}

/** Which corner, if any, holds a right angle (A or B changes how K behaves). */
function rightAngleAt(C: Core, s: State): "A" | "B" | "C" | null {
  const cosAt = (v: Pt, p: Pt, q: Pt): number => {
    const u = C.sub(p, v), w = C.sub(q, v);
    const l = C.dist(p, v) * C.dist(q, v) || 1;
    return Math.abs(C.dot(u, w)) / l;
  };
  const pairs: Array<["A" | "B" | "C", number]> = [
    ["A", cosAt(s.A, s.B, s.C)],
    ["B", cosAt(s.B, s.A, s.C)],
    ["C", cosAt(s.C, s.A, s.B)],
  ];
  const smallest = pairs.reduce((a, b) => (b[1] < a[1] ? b : a));
  return smallest[1] < 1e-9 ? smallest[0] : null;
}

/**
 * Every claim on the page, measured by the same core the live page draws with.
 * A right angle at C makes D = E = C, so K = DE ∩ CO does not exist and the
 * applet stops drawing; a right angle at A or B still draws, but K lands on a
 * foot and the little right-angle corner has no second ray to measure.
 */
function measure(C: Core, s: State) {
  const rightAngle = rightAngleAt(C, s);
  const g = C.compute(s);
  if (g.degenerate) {
    return {
      degenerate: true as const,
      rightAngle,
      degenerateNote: rightAngle === "C"
        ? "The right angle is at C, so the altitude feet D and E both collapse onto C and K = DE ∩ CO cannot be formed: the applet stops drawing. Drag C off the right angle to see Nagel's theorem."
        : "The construction collapsed (a non-finite foot or radial line), so the applet draws nothing; move a corner.",
    };
  }
  const r = C.residuals(g)!;
  const A = g.A, B = g.B, Cc = g.C, D = g.D, E = g.E, F = g.F, O = g.O;
  const rawEFAO = C.perpResidual(E, F, O, A);
  const rawFDBO = C.perpResidual(F, D, O, B);
  const perpDECO = sig(r.nagel);
  const perpEFAO = sig(rawEFAO);
  const perpFDBO = sig(rawFDBO);
  const equalAngles = {
    atC: { ACO: deg(C.angleAt(Cc, A, O)), BCF: deg(C.angleAt(Cc, B, F)) },
    atA: { ABO: deg(C.angleAt(A, B, O)), ACD: deg(C.angleAt(A, Cc, D)) },
    atB: { BCO: deg(C.angleAt(B, Cc, O)), BAE: deg(C.angleAt(B, A, E)) },
    maxResidual: sig(r.equalAngles),
    holds: r.equalAngles < HOLDS,
  };
  const isogonalByVertex = {
    A: sig(C.parallelResidual(C.isogonalDirection(A, B, Cc, C.unit(C.sub(D, A))), O, A)),
    B: sig(C.parallelResidual(C.isogonalDirection(B, A, Cc, C.unit(C.sub(E, B))), O, B)),
    C: sig(C.parallelResidual(C.isogonalDirection(Cc, A, B, C.unit(C.sub(F, Cc))), O, Cc)),
  };
  const antiparallelByVertex = {
    A: sig(C.parallelResidual(C.isogonalDirection(A, B, Cc, C.unit(C.sub(F, E))), B, Cc)),
    B: sig(C.parallelResidual(C.isogonalDirection(B, A, Cc, C.unit(C.sub(D, F))), Cc, A)),
    C: sig(C.parallelResidual(C.isogonalDirection(Cc, A, B, C.unit(C.sub(E, D))), A, B)),
  };
  return {
    degenerate: false as const,
    rightAngle,
    triangle: { A: pt(A), B: pt(B), C: pt(Cc) },
    feet: {
      D: { from: "A", on: "BC", point: pt(D) },
      E: { from: "B", on: "AC", point: pt(E) },
      F: { from: "C", on: "AB", point: pt(F) },
    },
    circumcenter: pt(O),
    orthocenter: pt(g.H),
    circumradius: r6(g.r),
    K: {
      point: pt(g.K),
      onDE: sig(r.KOnDE),
      onCO: sig(r.KOnCO),
      rightAngleAtK: sig(r.rightAtK),
      distanceToD: sig(C.dist(g.K, g.D)),
      distanceToE: sig(C.dist(g.K, g.E)),
      fallsOnFoot: C.dist(g.K, g.D) < 1e-6 || C.dist(g.K, g.E) < 1e-6,
    },
    orthicPerpendicular: {
      DE_perp_CO: { residual: perpDECO, holds: r.nagel < HOLDS },
      EF_perp_AO: { residual: perpEFAO, holds: rawEFAO < HOLDS },
      FD_perp_BO: { residual: perpFDBO, holds: rawFDBO < HOLDS },
      maxResidual: sig(r.orthic),
      allHold: r.orthic < HOLDS,
    },
    equalAngles,
    isogonal: { byVertex: isogonalByVertex, maxResidual: sig(r.isogonal), holds: r.isogonal < HOLDS },
    antiparallel: {
      byVertex: antiparallelByVertex, maxResidual: sig(r.antiparallel), holds: r.antiparallel < HOLDS,
    },
    construction: {
      altitudesConcurrent: sig(r.altitudes),
      feetPerpendicular: sig(r.feet),
      circumcircleEqualRadii: sig(r.circle),
    },
    allClaimsHold: Object.values(r).every((v) => v < HOLDS),
    tolerance: HOLDS,
  };
}

export function actions(): GameActions {
  return {
    nagel_perpendicular: {
      describe:
        "For triangle ABC (corners as [x, y] or { x, y } in the page's 400 x 300 board, y down; omit a corner for the opening picture), run the real OrthoCircumOrtho core and report Nagel's theorem: the orthic side DE is perpendicular to the radius CO, with the matching EF perpendicular to AO and FD perpendicular to BO. It finds D, E, F (altitude feet), O (circumcenter), H (orthocenter) and K = DE ∩ CO, then reports the residuals for each perpendicularity, K's residuals on both lines, the right angle at K and the circumradius. Optional showNames, showHint and showStatement mirror the page's checkboxes. A right angle at A or B puts K on a foot, so the little mark is not drawn but the theorem still holds; a right angle at C collapses D and E onto C and the applet stops drawing. This is the fixed-O orthic picture of this page, not the moving-point pedal-versus-cevian picture of ortho-circum; there is no win or loss.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        requireTriangle(C, s);
        const m = measure(C, s);
        const head = {
          board: { width: C.WIDTH, height: C.HEIGHT },
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          options: {
            showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement,
          },
        };
        if (m.degenerate) {
          return { ...head, degenerate: true, rightAngleAt: m.rightAngle, note: m.degenerateNote + " " + DISTINCTION_NOTE };
        }
        return {
          ...head,
          degenerate: false,
          feet: m.feet,
          circumcenter: m.circumcenter,
          orthocenter: m.orthocenter,
          circumradius: m.circumradius,
          intersectionK: m.K,
          rightAngleAt: m.rightAngle,
          orthicPerpendicular: m.orthicPerpendicular,
          note:
            `DE ⟂ CO has residual ${m.orthicPerpendicular.DE_perp_CO.residual}, EF ⟂ AO ${m.orthicPerpendicular.EF_perp_AO.residual} and FD ⟂ BO ${m.orthicPerpendicular.FD_perp_BO.residual}; zero means perpendicular. ` +
            `K = ${JSON.stringify(m.K.point)} sits ${m.K.onDE} off DE and ${m.K.onCO} off CO, so the right-angle corner at K measures ${m.K.rightAngleAtK}. ` +
            `D, E, F are ${JSON.stringify(m.feet)}; O = ${JSON.stringify(m.circumcenter)} and H = ${JSON.stringify(m.orthocenter)}. ` +
            (m.K.fallsOnFoot
              ? "K falls on a foot (a right angle at A or B), so the applet suppresses its little right-angle mark even though DE ⟂ CO holds. "
              : "") +
            `${m.allClaimsHold ? "All" : "Not all"} core claims hold here. ${DISTINCTION_NOTE}`,
        };
      },
    },

    isogonal_antiparallel: {
      describe:
        "For the same triangle (arguments as in nagel_perpendicular), check the core's proof of Nagel's theorem: O and H are isogonal conjugates, so reflecting each altitude in the angle bisector at A, B or C gives the radius to O; the equal angles at C (angle ACO = angle BCF) and their versions at A and B; and the orthic sides are antiparallels of the opposite sides (reflect EF in the bisector at A and it runs parallel to BC, and likewise at B and C). It reports each vertex's residual plus the altitude-foot, orthocenter and circumcircle checks. Because an altitude is square to the side it meets, the two reflections leave each orthic side square to the matching radius, which is why DE is perpendicular to CO. This is the fixed-O orthic picture of this page, not the moving-point pedal-versus-cevian comparison of ortho-circum; there is no win or loss.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        requireTriangle(C, s);
        const m = measure(C, s);
        const head = {
          board: { width: C.WIDTH, height: C.HEIGHT },
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          rightAngleAt: m.rightAngle,
        };
        if (m.degenerate) {
          return { ...head, degenerate: true, note: m.degenerateNote + " " + DISTINCTION_NOTE };
        }
        return {
          ...head,
          degenerate: false,
          feet: m.feet,
          equalAngles: m.equalAngles,
          isogonal: m.isogonal,
          antiparallel: m.antiparallel,
          construction: m.construction,
          allClaimsHold: m.allClaimsHold,
          note:
            `O and H are isogonal conjugates: reflecting the altitude at each corner into the bisector gives the radius to O, with parallel residuals ${JSON.stringify(m.isogonal.byVertex)} (largest ${m.isogonal.maxResidual}). ` +
            `At C, angle ACO = ${m.equalAngles.atC.ACO}° and angle BCF = ${m.equalAngles.atC.BCF}°; the largest difference across C, A and B is ${m.equalAngles.maxResidual}. ` +
            `The orthic sides are antiparallels of the opposite sides, with residuals ${JSON.stringify(m.antiparallel.byVertex)} (largest ${m.antiparallel.maxResidual}). ` +
            `An altitude is square to the side it meets, so these two reflections make each orthic side square to the matching radius: DE ⟂ CO has residual ${m.orthicPerpendicular.DE_perp_CO.residual}. ` +
            `${m.allClaimsHold ? "All" : "Not all"} core claims hold here. ${DISTINCTION_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Ortho Circum Ortho state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Ortho Circum Ortho position must be an object");
  }
  const C = core();
  let savedReadable = true;
  let s: State;
  try {
    s = buildState(C, state);
    s.moves = num(state, "moves", 0);
    s.explored = state.explored === true;
    requireTriangle(C, s);
  } catch {
    savedReadable = false;
    s = buildState(C, FIXTURE);
    s.moves = num(FIXTURE, "moves", 0);
    s.explored = true;
  }
  const result = C.result(s);
  const common = {
    ...state,
    stateVersion,
    savedReadable,
    saved: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      showNames: s.showNames, showHint: s.showHint, showStatement: s.showStatement,
      moves: s.moves, explored: s.explored,
    },
    result,
    done: result === "done",
  };
  const m = measure(C, s);
  if (m.degenerate) {
    return {
      ...common,
      degenerate: true,
      rightAngleAt: m.rightAngle,
      note:
        (!savedReadable
          ? "Some saved fields could not be read, so the live page's saved triangle was rebuilt. "
          : "") + m.degenerateNote + " " + DISTINCTION_NOTE,
    };
  }
  return {
    ...common,
    degenerate: false,
    feet: m.feet,
    circumcenter: m.circumcenter,
    orthocenter: m.orthocenter,
    circumradius: m.circumradius,
    intersectionK: m.K,
    rightAngleAt: m.rightAngle,
    nagelPerpendicular: m.orthicPerpendicular.allHold,
    nagelResidual: m.orthicPerpendicular.DE_perp_CO.residual,
    rightAngleAtK: m.K.rightAngleAtK,
    isogonalConjugates: m.isogonal.holds,
    antiparallelOrthicSides: m.antiparallel.holds,
    allClaimsHold: m.allClaimsHold,
    reading: {
      orthicPerpendicular: m.orthicPerpendicular,
      equalAngles: m.equalAngles,
      isogonal: m.isogonal,
      antiparallel: m.antiparallel,
      construction: m.construction,
      tolerance: m.tolerance,
    },
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below comes from the live page's saved triangle. "
        : "Track.state saved the three draggable corners A, B, C, the names/hint/statement switches and the move count; the core rebuilds the altitude feet, the circumcenter O, the orthocenter H and K = DE ∩ CO from them. ") +
      `DE is ${m.orthicPerpendicular.allHold ? "perpendicular" : "not perpendicular"} to CO (residual ${m.orthicPerpendicular.DE_perp_CO.residual}), ` +
      `O and H are ${m.isogonal.holds ? "isogonal conjugates" : "not isogonal conjugates here"}, and ` +
      `${m.allClaimsHold ? "all" : "not all"} core claims hold. ` + DISTINCTION_NOTE,
  };
}
