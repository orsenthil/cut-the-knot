/*
 * run_game_logic actions and saved-position reader for Ortho Circum.
 *
 * Every number below is computed by the game's real core (ortho-circum/ in the
 * site, copied into src/generated/cores/ at build time): the pedal feet, the
 * second crossings of the cevians with the circumcircle, the similarity of
 * the pedal and circumcevian triangles, and the angle-bisector property at
 * the orthocenter. See _shared.ts for the shape of a game module.
 *
 * This is the circumcevian-angle claim. The sibling game ortho-circum-ortho
 * is Nagel's theorem (a side of the orthic triangle is perpendicular to the
 * radius to the opposite corner) and is a different statement.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["ortho-circum"].OrthoCircumCore;

type Point = { x: number; y: number };

const RAD_TO_DEG = 180 / Math.PI;

/* The core uses NaN for a construction that cannot be drawn; JSON cannot. */
function safeNum(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function deg(n: unknown): number | null {
  const v = safeNum(n);
  return v === null ? null : v * RAD_TO_DEG;
}

function safePoint(p: unknown): Point | null {
  if (!p || typeof p !== "object") return null;
  const q = p as Json;
  const x = safeNum(q.x);
  const y = safeNum(q.y);
  return x === null || y === null ? null : { x, y };
}

function readPoint(value: unknown, label: string): Point {
  const p = safePoint(value);
  if (!p) throw new Error(`${label} must have numeric x and y`);
  return p;
}

/** Build a full core position from optional point arguments and switches. */
function buildState(args: Json) {
  const C = core();
  let state = C.start({
    showNames: args.showNames === undefined ? true : Boolean(args.showNames),
    showPedal: args.showPedal === true,
    showCircum: args.showCircum === true,
    hint1: args.hint1 === true,
    hint2: args.hint2 === true,
  });
  for (const name of ["A", "B", "C", "P"] as const) {
    if (args[name] !== undefined && args[name] !== null) {
      state = C.withPoint(state, name, readPoint(args[name], name));
    }
  }
  return state;
}

export function actions(): GameActions {
  return {
    similar_triangles: {
      describe:
        "Extend AP, BP and CP to meet the circumcircle again at X_A, X_B, X_C (the circumcevian triangle) and drop perpendiculars from P to the sides for the pedal triangle. Reports both triangles' angles and matching side ratios from the real core: they are similar for every P, since corresponding angles agree and all three side ratios are equal.",
      args:
        '{ "A": {"x":161.5,"y":53.1}, "B": {"x":283,"y":125}, "C": {"x":158.5,"y":196.9}, "P": {"x":200,"y":125} }',
      run: (args) => {
        const C = core();
        const state = buildState(args);
        const d = C.compute(state);
        const corners = d.feet as Point[];
        const crossings = d.cross as Point[];
        const anglesOf = (v: Point[]) =>
          [0, 1, 2].map((i) => deg(C.angleAt(v[i], v[(i + 1) % 3], v[(i + 2) % 3])));
        const ratios = [0, 1, 2].map((i) => {
          const j = (i + 1) % 3;
          const pedalSide = C.dist(corners[i], corners[j]);
          const crossSide = C.dist(crossings[i], crossings[j]);
          return pedalSide > 1e-9 && Number.isFinite(crossSide) ? crossSide / pedalSide : null;
        });
        const maxAngleDeg = deg(C.similarityError(state));
        const ratioSpread = safeNum(C.sideRatioSpread(state));
        const similar =
          maxAngleDeg !== null && ratioSpread !== null &&
          maxAngleDeg < 1e-4 && ratioSpread < 1e-4;
        return {
          A: state.A, B: state.B, C: state.C, P: state.P,
          circle: state.circle,
          pedalFeet: d.feet,
          circumcevian: d.cross,
          pedalAnglesDeg: anglesOf(corners),
          circumcevianAnglesDeg: anglesOf(crossings),
          sideRatiosCircumcevianOverPedal: ratios,
          maxAngleDifferenceDeg: maxAngleDeg,
          sideRatioSpread: ratioSpread,
          similar,
          note: similar
            ? "The pedal triangle A[P]B[P]C[P] and the circumcevian triangle X_A X_B X_C are similar: their matching angles agree and all three side ratios are equal. Moving P keeps the agreement (unless the drawing degenerates)."
            : "The construction degenerates here (A, B, C nearly collinear, or P too close to a vertex or the circle), so the two triangles cannot be compared. Move the points apart.",
        };
      },
    },
    orthocenter_bisectors: {
      describe:
        "Put P at the orthocenter H and measure how far the three cevians are from bisecting the angles of the circumcevian triangle. When the triangle is obtuse H lies outside and the relevant bisector is exterior, so the smaller of the interior and exterior discrepancies is reported; this is the Ortho Circum claim, not the sibling Ortho Circum Ortho (Nagel) claim that a side of the orthic triangle is perpendicular to the radius to the opposite corner.",
      args:
        '{ "A": {"x":161.5,"y":53.1}, "B": {"x":283,"y":125}, "C": {"x":158.5,"y":196.9} }',
      run: (args) => {
        const C = core();
        const state = buildState(args);
        const H = C.orthocenter(state);
        const withH = C.withPoint(state, "P", H);
        const d = C.compute(withH);
        const triAngles = [0, 1, 2].map((i) =>
          deg(C.angleAt(d.V[i], d.V[(i + 1) % 3], d.V[(i + 2) % 3])));
        const obtuseIndex = triAngles.findIndex((a) => a !== null && a > 90);
        const atEach = [0, 1, 2].map((i) => {
          const j = (i + 1) % 3;
          const k = (i + 2) % 3;
          const left = C.angleAt(d.cross[i], d.cross[j], H);
          const right = C.angleAt(d.cross[i], H, d.cross[k]);
          const interior = Math.abs(left - right);
          const exterior = Math.abs(left + right - Math.PI);
          return {
            vertex: ["X_A", "X_B", "X_C"][i],
            angleToNeighbourDeg: deg(left),
            angleToHDeg: deg(right),
            interiorGapDeg: deg(interior),
            exteriorGapDeg: deg(exterior),
            bisects: Math.min(interior, exterior) < 1e-6,
            kind: interior <= exterior ? "interior" : "exterior",
          };
        });
        const worstDeg = deg(C.bisectorError(withH));
        const bisects = worstDeg !== null && worstDeg < 1e-4;
        let note = bisects
          ? "With P at the orthocenter H, each cevian X_iH bisects an angle of the circumcevian triangle."
          : "The drawing is degenerate, so the bisectors cannot be measured; move the triangle's corners apart.";
        if (obtuseIndex >= 0) {
          note += ` This triangle is obtuse at ${["A", "B", "C"][obtuseIndex]}, so H lies outside and is an excenter of the circumcevian triangle: two cevians bisect exterior angles, so the smaller interior/exterior gap is reported at each vertex.`;
        }
        note += " This is Ortho Circum's angle-bisector claim, distinct from Ortho Circum Ortho (Nagel), where a side of the orthic triangle is perpendicular to the radius drawn to the opposite corner.";
        return {
          A: state.A, B: state.B, C: state.C, P: H,
          orthocenter: H,
          triangleAnglesDeg: triAngles,
          obtuse: obtuseIndex >= 0,
          obtuseVertex: obtuseIndex >= 0 ? ["A", "B", "C"][obtuseIndex] : null,
          atEach,
          worstBisectorErrorDeg: worstDeg,
          bisects,
          note,
        };
      },
    },
  };
}

/** What the core says about the illustration currently saved on the page. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const here = buildState(state);
  const d = C.compute(here);
  const maxAngleDeg = deg(C.similarityError(here));
  const ratioSpread = safeNum(C.sideRatioSpread(here));
  const worstBisectorDeg = deg(C.bisectorError(here));
  const H = C.orthocenter(here);
  const atOrthocenter = C.dist(here.P, H) < 1e-6;
  const similar =
    maxAngleDeg !== null && ratioSpread !== null &&
    maxAngleDeg < 1e-4 && ratioSpread < 1e-4;

  let note: string;
  if (!similar || maxAngleDeg === null) {
    note = "The saved drawing is degenerate (A, B, C nearly collinear or P too close to a vertex), so the pedal and circumcevian triangles cannot be compared.";
  } else if (atOrthocenter && worstBisectorDeg !== null && worstBisectorDeg < 1e-4) {
    note = "The saved P is the orthocenter H: the pedal and circumcevian triangles are similar, and the cevians bisect the circumcevian angles (exterior bisectors when the triangle is obtuse).";
  } else {
    note = "The pedal and circumcevian triangles are similar here; the angle-bisector property only holds exactly when P is dragged onto the orthocenter H.";
  }

  return {
    stateVersion,
    A: here.A, B: here.B, C: here.C, P: here.P,
    circle: state.circle ?? here.circle,
    showNames: here.showNames,
    showPedal: here.showPedal,
    showCircum: here.showCircum,
    hint1: here.hint1,
    hint2: here.hint2,
    reading: {
      circumcenter: d.O,
      pedalFeet: d.feet,
      circumcevian: d.cross,
      orthocenter: H,
      pAtOrthocenter: atOrthocenter,
      maxAngleDifferenceDeg: maxAngleDeg,
      sideRatioSpread: ratioSpread,
      worstBisectorErrorDeg: worstBisectorDeg,
      similar,
    },
    note,
  };
}
