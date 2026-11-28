/*
 * run_game_logic actions and saved-position reader for Nine Point Bradley.
 *
 * The real core is nine-point-bradley/nine-point-bradley-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the applet's 480 x 360 canvas, y downward.
 *
 * Let F be the point obtained by the applet's fixed 60-degree turns (the
 * Fermat point when every corner is under 120 degrees, otherwise the isogonic
 * point). For the triangle made by F and the side opposite A[i], take its
 * nine-point centre T[i] and its centroid G[i]. The page claims: the Euler
 * line T[i]-G[i] is parallel to the cevian A[i]F, all three pass through the
 * centroid G of ABC, the T[i] form an equilateral triangle, and F, G and the
 * three T[i] lie on a circle whose diameter is FG. The proof uses that T[i]F
 * is perpendicular to A[i]F.
 *
 * This is Bradley's Fermat-point configuration, NOT the ordinary nine-point
 * circle of one triangle (nine-point-circle): three *different* nine-point
 * circles are built with F and their centres are what lie on the big circle.
 * It is an illustration, so there is no win or loss. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Circle = { center: Point; radius: number };
type State = {
  A: Point; B: Point; C: Point;
  showNames: boolean; showPremise: boolean; showStatement: boolean;
};
type Measure = {
  A: Point[]; Ap: Point[]; F: Point; Gr: Point;
  M: Point[]; N: Point[]; G: Point[]; T: Circle[];
  Euler: Array<{ p: Point; q: Point }>; Circle: Circle;
};
type Claims = {
  usable: boolean;
  parallel: number[]; throughG: number[]; equilateral: number;
  concyclic: number[]; feet: number[];
  fAngles: number[]; cornerAngles: number[];
  circleCenter: Point; circleRadius: number;
  eulerParallel: boolean; eulerConcurrent: boolean; tEquilateral: boolean;
  fiveConcyclic: boolean; feetOfPerpendiculars: boolean; isFermat: boolean;
};
type Core = {
  TURN: number; WIDTH: number; HEIGHT: number; START: { A: Point; B: Point; C: Point };
  start(options?: Json): State;
  withPoint(state: State, name: string, p: Point): State;
  withOptions(state: State, options: Json): State;
  measure(state: State): Measure;
  claims(state: State): Claims;
  distance(p: Point, q: Point): number;
  finite(p: Point): boolean;
};

const core = (): Core => cores["nine-point-bradley"].NinePointBradleyCore as unknown as Core;

/* The core keeps full precision; only the numbers we print are rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
/** Tiny residuals are the interesting part: keep their size in scientific form. */
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const maybe = (v: number | null | undefined): number | null => (Number.isFinite(v) ? r6(v!) : null);
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const deg = (radians: number | null | undefined): number | null =>
  radians !== null && radians !== undefined && Number.isFinite(radians)
    ? r6((radians * 180) / Math.PI) : null;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const NAMES = ["Ta", "Tb", "Tc"] as const;
const CORNERS = ["A", "B", "C"] as const;

const DISTINCTION_NOTE =
  "This is Bradley's Fermat-point configuration on three nine-point circles (one built with F and each side of ABC), not the ordinary nine-point circle of a single triangle. " +
  "It is an illustration with no win or loss.";

const THEOREM_NOTE =
  "The three Euler lines of the triangles FBC, FCA and FAB are parallel to AF, BF and CF respectively and meet at G, the centroid of ABC; their nine-point centres Ta, Tb, Tc form an equilateral triangle, and F, G, Ta, Tb, Tc lie on one circle with FG as a diameter. " +
  "The fixed 60-degree turn always produces the isogonic point; it is the distance-minimising Fermat point only while all three corner angles are below 120 degrees, so a wide corner keeps the four claims but loses the Fermat interpretation.";

/** Accept a corner as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback?: Point): Point {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isObj(raw)) {
    [x, y] = [Number(raw.x), Number(raw.y)];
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

/** A real core state: omitted corners keep the applet's opening triangle. */
function buildState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object with optional A, B and C points");
  const seed = C.start();
  return C.start({
    points: {
      A: readPoint(args.A, "A", seed.A),
      B: readPoint(args.B, "B", seed.B),
      C: readPoint(args.C, "C", seed.C),
    },
    showNames: flag(args, "showNames", seed.showNames),
    showPremise: flag(args, "showPremise", seed.showPremise),
    showStatement: flag(args, "showStatement", seed.showStatement),
  });
}

/** The core hides the construction when a corner is flat or an intersection escapes. */
function requireUsable(C: Core, s: State): { m: Measure; cl: Claims } {
  const m = C.measure(s);
  const cl = C.claims(s);
  if (!cl.usable) {
    throw new Error(
      "A, B and C must be three distinct, non-collinear corners ([x, y] or { x, y }) whose " +
      "fixed-turn cevians meet in finite points; the applet hides its construction here",
    );
  }
  return { m, cl };
}

/** The whole picture as the tutor should see it, measured by the real core. */
function reading(C: Core, s: State, m: Measure, cl: Claims) {
  const T = m.T.map((c) => c.center);
  const ninePointCircles = [0, 1, 2].map((i) => ({
    name: NAMES[i],
    ofTriangle: `F${CORNERS[(i + 1) % 3]}${CORNERS[(i + 2) % 3]}`,
    center: pt(T[i]),
    radius: maybe(m.T[i].radius),
    through: {
      sideMidpoint: pt(m.M[i]),
      FermatMidpoints: [pt(m.N[(i + 1) % 3]), pt(m.N[(i + 2) % 3])],
    },
  }));
  const eulerLines = [0, 1, 2].map((i) => ({
    corner: CORNERS[i],
    from: pt(T[i]),
    to: pt(m.G[i]),
    parallelToCevian: { from: pt(m.A[i]), to: pt(m.F) },
    parallelResidual: sig(cl.parallel[i]),
    throughCentroidResidual: sig(cl.throughG[i]),
    parallel: cl.parallel[i] <= 1e-9,
    throughCentroid: cl.throughG[i] <= 1e-9,
  }));
  const tSides = [C.distance(T[0], T[1]), C.distance(T[1], T[2]), C.distance(T[2], T[0])];

  return {
    board: { width: C.WIDTH, height: C.HEIGHT, turnRadians: C.TURN },
    triangle: { A: pt(m.A[0]), B: pt(m.A[1]), C: pt(m.A[2]) },
    sideLengths: {
      AB: r6(C.distance(m.A[0], m.A[1])),
      BC: r6(C.distance(m.A[1], m.A[2])),
      CA: r6(C.distance(m.A[2], m.A[0])),
    },
    options: {
      showNames: s.showNames, showPremise: s.showPremise, showStatement: s.showStatement,
    },
    fermatOrIsogonic: {
      point: pt(m.F),
      centroid: pt(m.Gr),
      anglesAtFDeg: cl.fAngles.map(deg),
      cornerAnglesDeg: cl.cornerAngles.map(deg),
      isDistanceMinimisingFermat: cl.isFermat,
      interpretation: cl.isFermat
        ? "All three angles at F are 120 degrees, so the fixed-turn point is the distance-minimising Fermat point."
        : "A corner is at least 120 degrees: F is the isogonic point from the fixed 60-degree turn, not the closest-point Fermat corner, but the four claims below still hold.",
    },
    ninePointCircles,
    equilateralCentres: {
      points: T.map(pt),
      sides: tSides.map(r6),
      sideSpread: sig(cl.equilateral),
      equilateral: cl.tEquilateral,
    },
    eulerLines,
    fivePointCircle: {
      center: pt(cl.circleCenter),
      radius: maybe(cl.circleRadius),
      diameter: { from: pt(m.F), to: pt(m.Gr) },
      centreOfCircleThroughT: pt(m.Circle.center),
      radiusOfCircleThroughT: maybe(m.Circle.radius),
      distanceResiduals: cl.concyclic.map(sig),
      concyclic: cl.fiveConcyclic,
    },
    perpendicularFootStep: {
      residuals: cl.feet.map(sig),
      holds: cl.feetOfPerpendiculars,
    },
    claims: {
      usable: cl.usable,
      eulerParallel: cl.eulerParallel,
      eulerConcurrent: cl.eulerConcurrent,
      tEquilateral: cl.tEquilateral,
      fiveConcyclic: cl.fiveConcyclic,
      feetOfPerpendiculars: cl.feetOfPerpendiculars,
      isFermat: cl.isFermat,
      allFourPageClaimsHold: cl.eulerParallel && cl.eulerConcurrent && cl.tEquilateral && cl.fiveConcyclic,
    },
    note: THEOREM_NOTE + " " + DISTINCTION_NOTE,
  };
}

const EXAMPLE_ARGS =
  '{"A":{"x":447,"y":288},"B":{"x":32,"y":25},"C":{"x":40,"y":324}}';
/* A wide corner (over 120 degrees) where the core's isFermat test is false. */
const WIDE_TRIANGLE = { A: { x: 200, y: 290 }, B: { x: 20, y: 300 }, C: { x: 380, y: 300 } };

export function actions(): GameActions {
  return {
    bradley_configuration: {
      describe:
        "For a triangle ABC (corners as [x, y] or { x, y } on the applet's 480x360 board, y downward; omit a corner for the opening triangle), run the real Nine Point Bradley core. It reports F from the fixed 60-degree turns, the centroid G, the three nine-point circles built with F and each side with their centres Ta, Tb, Tc, the three Euler lines parallel to AF/BF/CF and concurrent at G, the equilateral-triangle residual for TaTbTc, the circle through F, G, Ta, Tb, Tc whose diameter is FG, and the 120-degree test for whether F really is the distance-minimising Fermat point. Optional showNames, showPremise and showStatement mirror the page's checkboxes; a flat or collapsed triangle is refused. This is Bradley's three-circle theorem, not the ordinary nine-point circle of one triangle, and there is no win or loss.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const { m, cl } = requireUsable(C, s);
        const r = reading(C, s, m, cl);
        return {
          ...r,
          summary:
            `F = ${JSON.stringify(r.fermatOrIsogonic.point)} and G = ${JSON.stringify(r.fermatOrIsogonic.centroid)}; ` +
            `the Euler lines are ${r.claims.eulerParallel ? "parallel to AF, BF, CF and meet at G" : "not confirmed parallel and concurrent"}, ` +
            `TaTbTc is ${r.claims.tEquilateral ? "equilateral" : "not equilateral"}, and ` +
            `F, G, Ta, Tb, Tc are ${r.claims.fiveConcyclic ? "concyclic with FG a diameter" : "not confirmed concyclic"}. ` +
            `${r.fermatOrIsogonic.interpretation} ` + DISTINCTION_NOTE,
        };
      },
    },

    fermat_vs_isogonic: {
      describe:
        "Run the real core on one or more triangles and compare the four Bradley claims with the fixed-turn caveat. An optional 'triangles' array holds 1 to 6 entries, each with A, B and C as in bradley_configuration; by default it compares a triangle whose F passes the 120-degree Fermat test with one whose corner exceeds 120 degrees, where F is merely the isogonic point. For each triangle it reports the corner angles, the angles at F, whether F minimises distance, and every claim, showing that the Euler lines, equilateral centres and five-point circle survive even when the Fermat interpretation fails. This is not the ordinary nine-point circle and there is no win or loss.",
      args: `{"triangles":[{"A":{"x":447,"y":288},"B":{"x":32,"y":25},"C":{"x":40,"y":324}},{"A":{"x":200,"y":290},"B":{"x":20,"y":300},"C":{"x":380,"y":300}}]}`,
      run: (args) => {
        const C = core();
        const seed = C.start();
        const raw = isObj(args) ? args.triangles : undefined;
        const list: Json[] = raw === undefined
          ? [{ A: seed.A, B: seed.B, C: seed.C }, WIDE_TRIANGLE as unknown as Json]
          : Array.isArray(raw) ? raw as Json[] : (() => {
            throw new Error('argument "triangles" must be an array of 1 to 6 { A, B, C } objects');
          })();
        if (list.length < 1 || list.length > 6) {
          throw new Error('argument "triangles" must have between 1 and 6 entries');
        }
        const rows = list.map((entry, i) => {
          if (!isObj(entry)) throw new Error(`triangles[${i}] must be an object with A, B and C`);
          const corners = {
            A: readPoint(entry.A, `triangles[${i}].A`, seed.A),
            B: readPoint(entry.B, `triangles[${i}].B`, seed.B),
            C: readPoint(entry.C, `triangles[${i}].C`, seed.C),
          };
          const s = C.start({ points: corners });
          const { m, cl } = requireUsable(C, s);
          const r = reading(C, s, m, cl);
          return {
            triangle: r.triangle,
            cornerAnglesDeg: r.fermatOrIsogonic.cornerAnglesDeg,
            anglesAtFDeg: r.fermatOrIsogonic.anglesAtFDeg,
            isDistanceMinimisingFermat: cl.isFermat,
            interpretation: r.fermatOrIsogonic.interpretation,
            claims: r.claims,
            fermatPoint: r.fermatOrIsogonic.point,
            centroid: r.fermatOrIsogonic.centroid,
            circleDiameterFG: r.fivePointCircle.diameter,
          };
        });
        return {
          rows,
          allFourClaimsAlwaysHold: rows.every((row) => row.claims.allFourPageClaimsHold),
          note:
            "The fixed 60-degree turn defines an isogonic point for every usable triangle. " +
            "It is the closest-point Fermat point only when every corner is under 120 degrees; " +
            "the four geometric claims of the page hold in either case. " + DISTINCTION_NOTE,
        };
      },
    },
  };
}

/* Reading a saved position must never throw on a damaged or older record. */
const savedPoint = (raw: unknown, fallback: Point): Point => {
  try { return readPoint(raw, "saved point", fallback); } catch { return { ...fallback }; }
};
const savedFlag = (raw: unknown, fallback: boolean): boolean =>
  typeof raw === "boolean" ? raw : fallback;

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Nine Point Bradley state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Nine Point Bradley position must be an object");
  }
  const C = core();
  const seed = C.start();
  const corners = {
    A: savedPoint(state.A, seed.A),
    B: savedPoint(state.B, seed.B),
    C: savedPoint(state.C, seed.C),
  };
  const savedReadable =
    isObj(state.A) && isObj(state.B) && isObj(state.C) &&
    typeof state.showNames === "boolean" &&
    typeof state.showPremise === "boolean" &&
    typeof state.showStatement === "boolean";
  const s = C.start({
    points: corners,
    showNames: savedFlag(state.showNames, seed.showNames),
    showPremise: savedFlag(state.showPremise, seed.showPremise),
    showStatement: savedFlag(state.showStatement, seed.showStatement),
  });
  const saved = {
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    showNames: s.showNames, showPremise: s.showPremise, showStatement: s.showStatement,
  };
  const common = {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    isIllustration: true,
    page: { slug: "nine-point-bradley", applet: "NinePointBradley", kind: "demo" },
  };
  const m = C.measure(s);
  const cl = C.claims(s);
  const r = reading(C, s, m, cl);
  return {
    ...common,
    usable: cl.usable,
    drawingPossible: cl.usable,
    fermatOrIsogonicPoint: pt(m.F),
    centroid: pt(m.Gr),
    isFermat: cl.isFermat,
    claims: r.claims,
    reading: r,
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below is of the applet's reconstructed opening triangle and default checkboxes. "
        : "Track.state saved the three draggable corners and the names/premises/statement checkboxes; the core rebuilds the Fermat point, the three nine-point circles with their centres Ta, Tb, Tc, the Euler lines and the circle through the five points. ") +
      (cl.usable ? "" : "The saved corners are flat or collapsed, so the applet would draw no construction here. ") +
      r.fermatOrIsogonic.interpretation + " " + DISTINCTION_NOTE,
  };
}
