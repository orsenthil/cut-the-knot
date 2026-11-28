/*
 * run_game_logic actions and saved-position reader for Ortho And Radical Center.
 *
 * Four points A, B, C, D lie on one circle with centre O. The circles (O, B, C)
 * and (O, A, D) meet again at K; L = AC ∩ BD and M = AB ∩ CD. The page claims
 * KO ⟂ KM, and its proof puts L on KM by making M the radical centre of the
 * circle through A, B, C, D and the circles through A, B, K, L and C, D, K, L.
 * The claim survives dropping the olympiad inequalities BM < AM, CM < DM and
 * letting AB stop being a diameter. The one bad frame is the applet's own
 * `Other` quirk: when the two auxiliary circles are nearly tangent at O both
 * crossings fall inside its one-pixel test, so it returns O itself.
 *
 * Every number below is measured by the game's real core
 * (ortho-and-radical-center/ortho-and-radical-center-core.js), copied into
 * src/generated/cores/ at build time. Coordinates are the applet's 450 x 400
 * board, y downward; the sample angles are degrees on the guide circle. The
 * saved fields are exactly what ortho-and-radical-center.js sends to
 * Track.state, as in porting/live-fixtures/ortho-and-radical-center.json.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Points = { A: Pt; B: Pt; C: Pt; D: Pt };
type State = {
  width: number; height: number; center: Pt; radius: number;
  points: Points; fixedAB: boolean;
};
type Result = {
  skipped: boolean; center: Pt;
  K: Pt | null; L: Pt | null; M: Pt | null;
  circleC: Circle | null; circleD: Circle | null;
};
type Core = {
  DEFAULT_WIDTH: number; DEFAULT_HEIGHT: number;
  OTHER_EPS: number; LINE_EPS: number; MIN_CHORD: number; MIN_DIAMETER: number;
  NAMES: string[];
  start(o?: { width?: number; height?: number }): State;
  fromCircle(center: Pt, radius: number, angle: number): Pt;
  setFixedAB(s: State, fixed: boolean): State;
  movePoint(s: State, name: string, target: Pt): State;
  compute(s: State): Result;
  dist(p: Pt, q: Pt): number;
  power(circle: Circle, p: Pt): number;
  intersectCircles(a: Circle, b: Circle): Pt[] | null;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle;
  cyclicError(a: Pt, b: Pt, c: Pt, d: Pt): number;
  rightAngleError(r: Result): number;
  collinearError(r: Result): number;
  position(s: State, r?: Result): Json;
};
const core = (): Core =>
  cores["ortho-and-radical-center"].OrthoAndRadicalCenterCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Coordinates and lengths keep six decimals; residuals keep three significant digits. */
const r6 = (v: number): number => (finite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const len = (v: number): number | null => (finite(v) ? r6(v) : null);
const sci = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && finite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && finite(p.x) && finite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const point = (raw: unknown): Pt | null => {
  try {
    return readPoint(raw, "saved point");
  } catch {
    return null;
  }
};

/** A point as {x, y} or [x, y], with finite coordinates. */
function readPoint(v: unknown, where: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${where} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** The exact position object the page saves with Track.state. */
function readSaved(v: unknown, where: string): State {
  if (!isPlain(v)) throw new Error(`${where} must be the position object Track.state saves`);
  const width = num(v, "width"), height = num(v, "height"), radius = num(v, "radius");
  if (!(width > 0) || !(height > 0) || !(radius > 0)) {
    throw new Error(`${where}.width, .height and .radius must be positive`);
  }
  if (typeof v.fixedAB !== "boolean") throw new Error(`${where}.fixedAB must be true or false`);
  const raw = v.points;
  if (!isPlain(raw)) throw new Error(`${where}.points must hold A, B, C and D`);
  return {
    width, height, radius, fixedAB: v.fixedAB,
    center: readPoint(v.center, `${where}.center`),
    points: {
      A: readPoint(raw.A, `${where}.points.A`),
      B: readPoint(raw.B, `${where}.points.B`),
      C: readPoint(raw.C, `${where}.points.C`),
      D: readPoint(raw.D, `${where}.points.D`),
    },
  };
}

/** Four angles where both olympiad inequalities fail and AB is not a diameter. */
const BROKEN_INEQUALITIES = [316.15, 350.777, 155.259, 224.323];
/** Nearly tangent auxiliary circles: both crossings land inside Other's 1px test. */
const ONE_PIXEL = [0, 180, 22.918, 203.128];

/** Either a saved position verbatim, or a circle built from four angles in degrees. */
function readState(C: Core, args: Json): State {
  if (args.state !== undefined && args.state !== null) {
    return readSaved(args.state, 'argument "state"');
  }
  const width = args.width === undefined || args.width === null ? C.DEFAULT_WIDTH : num(args, "width");
  const height = args.height === undefined || args.height === null ? C.DEFAULT_HEIGHT : num(args, "height");
  if (!(width > 0) || !(height > 0) || width > 5000 || height > 5000) {
    throw new Error('arguments "width" and "height" must be positive and at most 5000');
  }
  const angles = numArray(args, "angles");
  if (angles.length !== 4) {
    throw new Error('argument "angles" must be four angles in degrees, for A, B, C and D');
  }
  for (const a of angles) {
    if (Math.abs(a) > 3600) throw new Error('each angle in "angles" must be between -3600 and 3600 degrees');
  }
  const home = C.start({ width, height });
  const points = { ...home.points };
  C.NAMES.forEach((name, i) => {
    points[name as keyof Points] = C.fromCircle(home.center, home.radius, angles[i] * Math.PI / 180);
  });
  let s: State = { ...home, points };
  if (args.fixedAB !== undefined && args.fixedAB !== null) {
    if (typeof args.fixedAB !== "boolean") throw new Error('argument "fixedAB" must be true or false');
    s = C.setFixedAB(s, args.fixedAB);
  }
  return s;
}

const circleInfo = (c: Circle | null): { center: Pt | null; radius: number | null } =>
  ({ center: pt(c && c.center), radius: c ? len(c.radius) : null });

/** Every claim the page makes about one picture, measured by the real core. */
function measure(C: Core, s: State) {
  const r = C.compute(s);
  const O = s.center;
  const { A, B, C: Cc, D } = s.points;
  const { K, L, M } = r;
  const drawn = !r.skipped && !!pt(K) && !!pt(L) && !!pt(M);
  const crossings = !r.skipped && r.circleC && r.circleD
    ? C.intersectCircles(r.circleC, r.circleD) : null;
  const dKO = K ? C.dist(K, O) : NaN;
  const otherIndex = crossings && pt(crossings[0])
    ? (C.dist(crossings[0], O) < C.OTHER_EPS ? 1 : 0) : null;
  const powers = drawn && K && M ? [
    C.power({ center: O, radius: s.radius }, M),
    C.power(C.circumcircle(A, B, K), M),
    C.power(C.circumcircle(Cc, D, K), M),
  ] : null;
  const spread = powers && powers.every(finite)
    ? (Math.max(...powers) - Math.min(...powers)) / (s.radius * s.radius) : null;
  const cyclic = drawn && K && L ? [
    C.cyclicError(A, B, L, K),
    C.cyclicError(Cc, D, K, L),
    C.cyclicError(A, D, K, O),
  ] : null;
  const distances = drawn && M ? {
    AM: C.dist(M, A), BM: C.dist(M, B), CM: C.dist(M, Cc), DM: C.dist(M, D),
  } : null;
  const rightAngle = C.rightAngleError(r), collinear = C.collinearError(r);
  /* The same two residuals from the raw points, independent of the core helpers. */
  const independent = drawn && K && L && M ? (() => {
    const u = { x: O.x - K.x, y: O.y - K.y }, v = { x: M.x - K.x, y: M.y - K.y };
    const un = Math.hypot(u.x, u.y), vn = Math.hypot(v.x, v.y);
    const angle = un > 0 && vn > 0 ? Math.abs((u.x * v.x + u.y * v.y) / (un * vn)) : NaN;
    const p = { x: K.x - M.x, y: K.y - M.y }, q = { x: L.x - M.x, y: L.y - M.y };
    const pn = Math.hypot(p.x, p.y), qn = Math.hypot(q.x, q.y);
    const line = pn > 0 && qn > 0 ? Math.abs((p.x * q.y - p.y * q.x) / (pn * qn)) : NaN;
    return { rightAngle: sci(angle), collinear: sci(line) };
  })() : null;
  const abLength = C.dist(A, B), diameter = 2 * s.radius;
  return {
    skipped: r.skipped,
    usable: drawn && finite(dKO) && dKO > 5 && finite(rightAngle) && finite(collinear),
    board: { width: s.width, height: s.height },
    center: pt(O), radius: len(s.radius),
    K: pt(K), L: pt(L), M: pt(M),
    auxiliaryCircles: {
      throughOBC: circleInfo(r.circleC),
      throughOAD: circleInfo(r.circleD),
    },
    other: {
      thresholdPixels: C.OTHER_EPS,
      crossings: crossings ? [pt(crossings[0]), pt(crossings[1])] : null,
      distancesFromO: crossings ? crossings.map((x) => len(C.dist(x, O))) : null,
      pickedIndex: otherIndex,
      pickedPoint: otherIndex !== null && crossings ? pt(crossings[otherIndex]) : pt(K),
    },
    distanceKtoO: len(dKO),
    collapsedOnO: finite(dKO) && dKO < C.OTHER_EPS,
    perpendicular: {
      error: sci(rightAngle), independent: independent ? independent.rightAngle : null,
      holds: finite(rightAngle) && rightAngle < 1e-7,
    },
    collinear: {
      error: sci(collinear), independent: independent ? independent.collinear : null,
      holds: finite(collinear) && collinear < 1e-7,
    },
    radicalCentre: {
      circles: ["ABCD", "ABKL", "CDKL"],
      powersAtM: powers ? powers.map(len) : null,
      spreadOverRadiusSquared: sci(spread),
      equal: spread !== null && spread < 1e-7,
    },
    cyclicErrors: {
      ABLK: sci(cyclic ? cyclic[0] : null),
      CDKL: sci(cyclic ? cyclic[1] : null),
      ADKO: sci(cyclic ? cyclic[2] : null),
    },
    distances: distances ? {
      AM: len(distances.AM), BM: len(distances.BM),
      CM: len(distances.CM), DM: len(distances.DM),
      BMlessThanAM: distances.BM < distances.AM,
      CMlessThanDM: distances.CM < distances.DM,
    } : null,
    diameter: {
      AB: len(abLength), guideDiameter: len(diameter),
      ABisDiameter: Math.abs(abLength - diameter) < 1e-6 * s.radius,
    },
  };
}

const IDENTITY =
  "This is OrthoAndRadicalCenter ('Cherchez le quadrilatère cyclique II'), not one of the other orthocentre applets.";

export function actions(): GameActions {
  return {
    perpendicular_and_radical: {
      describe:
        "Place the four vertices at angles A, B, C, D in degrees on the applet's 450 by 400 guide circle (y downward) and run the real core: K is the second crossing of the circles through (O,B,C) and (O,A,D), L = AC∩BD and M = AB∩CD. It reports KO ⟂ KM and K, L, M collinear (each checked twice), M's equal power in the circles ABCD, ABKL and CDKL, the three cyclic quadrilaterals, the old BM<AM and CM<DM inequalities, and whether K fell within one pixel of O. The default has AB not a diameter and both inequalities false, yet the right angle still holds; a saved `state` object may be passed instead of angles. " + IDENTITY,
      args: JSON.stringify({ angles: BROKEN_INEQUALITIES, fixedAB: false }),
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measure(C, s);
        const d = m.distances;
        return {
          anglesDeg: args.state === undefined || args.state === null ? numArray(args, "angles") : null,
          fixedAB: s.fixedAB,
          vertices: {
            A: pt(s.points.A), B: pt(s.points.B), C: pt(s.points.C), D: pt(s.points.D),
          },
          ...m,
          note:
            `The core puts K at ${JSON.stringify(m.K)}, L at ${JSON.stringify(m.L)} and M at ${JSON.stringify(m.M)}. `
            + `KO meets KM with residual ${m.perpendicular.error} (independent ${m.perpendicular.independent}) and K, L, M have collinearity residual ${m.collinear.error} (independent ${m.collinear.independent}); `
            + `M's powers in ABCD, ABKL and CDKL are ${JSON.stringify(m.radicalCentre.powersAtM)}, differing by only ${m.radicalCentre.spreadOverRadiusSquared} of the radius squared, which is why L lies on KM. `
            + `Here AB is ${m.diameter.ABisDiameter ? "" : "not "}a diameter and BM<AM / CM<DM are ${d ? `${d.BMlessThanAM} / ${d.CMlessThanDM}` : "undefined"}, so the dropped inequalities make no difference. `
            + "This is an illustration with no win or loss.",
        };
      },
    },

    other_quirk: {
      describe:
        "Reproduce the applet's one-pixel `Other` quirk with the real core: when the two auxiliary circles are nearly tangent at O, both of their crossings fall inside the applet's 1-pixel test, so Other returns the one at O and the picture collapses. Give four angles in degrees as in `perpendicular_and_radical` (the default makes the two circle centres almost collinear with O), or a saved `state`; the result lists both crossings, their distances from O, which one was picked and the resulting right-angle and collinearity residuals. Away from tangency the same test picks the genuine second crossing and both residuals vanish. " + IDENTITY,
      args: JSON.stringify({ angles: ONE_PIXEL }),
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = measure(C, s);
        if (!m.other.crossings || m.other.pickedIndex === null) {
          throw new Error("the two auxiliary circles do not give two crossings here; move the points apart");
        }
        const bothInside = m.other.distancesFromO?.every((d) => d !== null && d < C.OTHER_EPS);
        return {
          anglesDeg: args.state === undefined || args.state === null ? numArray(args, "angles") : null,
          centre: pt(s.center), radius: len(s.radius),
          auxiliaryCircleCentres: [
            m.auxiliaryCircles.throughOBC.center,
            m.auxiliaryCircles.throughOAD.center,
          ],
          crossings: m.other.crossings,
          distancesFromO: m.other.distancesFromO,
          pixelThreshold: C.OTHER_EPS,
          insidePixelTest: m.other.distancesFromO?.map((d) => d !== null && d < C.OTHER_EPS),
          pickedIndex: m.other.pickedIndex,
          K: m.K, distanceKtoO: m.distanceKtoO, collapsedOnO: m.collapsedOnO,
          rightAngleError: m.perpendicular.error,
          collinearError: m.collinear.error,
          cyclicABLK: m.cyclicErrors.ABLK,
          note:
            `Other keeps crossings[0] unless it is within ${C.OTHER_EPS} pixel of O, in which case it returns crossings[1]. `
            + `Here they sit ${JSON.stringify(m.other.distancesFromO)} pixels from O, both inside the test: ${bothInside === true}; `
            + `so index ${m.other.pickedIndex} is returned, K is ${m.distanceKtoO} pixels from O and the frame collapsed: ${m.collapsedOnO}. `
            + (m.collapsedOnO
              ? `The right-angle residual jumps to ${m.perpendicular.error} and the collinearity residual to ${m.collinear.error}: a degenerate frame counted separately by the logic test, not a counterexample to the theorem.`
              : "K is away from O, so the right angle and the collinearity hold as usual."),
        };
      },
    },
  };
}

/**
 * Echo the fields Track.state saved and re-measure that same figure with the
 * core. The page saves the board size, centre, radius, four vertices, the A/B
 * lock and the derived K, L, M; only the first five groups are inputs, so the
 * derived points are rebuilt and compared rather than trusted.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Ortho And Radical Center state version ${stateVersion}`);
  }
  const C = core();
  const s = readSaved(state, "saved state");
  const m = measure(C, s);
  const savedMatch: Record<string, boolean> = {};
  for (const key of ["K", "L", "M"] as const) {
    const saved = point(state[key]);
    const fresh = m[key];
    savedMatch[key] = !!saved && !!fresh ? C.dist(saved, fresh) < 1e-4 : !saved && !fresh;
  }
  return {
    ...state,
    stateVersion,
    core: {
      K: m.K, L: m.L, M: m.M,
      center: m.center, radius: m.radius,
      skipped: m.skipped, usable: m.usable,
      perpendicular: m.perpendicular,
      collinear: m.collinear,
      radicalCentre: m.radicalCentre,
      cyclicErrors: m.cyclicErrors,
      distances: m.distances,
      diameter: m.diameter,
      distanceKtoO: m.distanceKtoO,
      collapsedOnO: m.collapsedOnO,
      savedDerivedPointsMatch: savedMatch,
      note:
        "Track.state saved the size, centre, radius, four vertices, the Fix/Free A,B flag and K, L, M. "
        + `The core rebuilds all three derived points (match: ${JSON.stringify(savedMatch)}), finds KO ⟂ KM with residual ${m.perpendicular.error} and K, L, M on one line with residual ${m.collinear.error}, and gives M the same power in all three circles. `
        + "This is an illustration with no win or loss.",
    },
  };
}
