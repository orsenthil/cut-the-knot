/*
 * run_game_logic actions and saved-position reader for Radius of a Circle by
 * Paper Folding.
 *
 * The real core is radius-by-paper-folding/radius-by-paper-folding-core.js,
 * copied into src/generated/cores/ at build time. A unit square has A bottom
 * left, B bottom right, C top right and D top left (y downward). X slides on
 * BC and k = BX/BC; folding A onto X makes the old edge AD land on XP, whose
 * end P is on CD and whose protruding flap is NP. For that fold
 * CP = 2k/(1+k), XP = (1+k^2)/(1+k), NP = k(1-k)/(1+k), the triangle XCP has
 * perimeter 2 and the fold keeps XN = AD = 1. When a circle of radius r in
 * corner C touches XP, it is the incircle of XCP, so r = NP; the largest
 * radius any fold can measure is 3 - 2 sqrt(2), at k = sqrt(2) - 1.
 * Every number below is measured by the core (or by the closed forms beside
 * its measurements), never taken from the page's prose.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { k: number; r: number; showNames: boolean; showHint: boolean };
type Measure = {
  k: number; r: number; cp: number; xp: number; np: number; xc: number;
  inradius: number; perimeter: number; xN: number; dm: number; nm: number;
  xb: number; pd: number; xk: number; pk: number; tangentRadius: number;
};
type Compute = {
  valid: boolean;
  points: Record<string, Pt>;
  circle: { center: Pt; radius: number };
  lines: Pt[][];
  fatLines: Pt[][];
  emphasize: boolean;
  gap: number;
  measure: Measure;
};
type Core = {
  SIDE: number; K_MIN: number; R_MAX: number; MAX_RADIUS: number;
  A: Pt; B: Pt; C: Pt; D: Pt;
  start(options?: Json): State;
  withPoint(state: State, name: string, p: Pt): State;
  withOption(state: State, name: string, value: boolean): State;
  compute(state: State, side?: number): Compute;
  result(state: State): string | null;
  tangencyRadius(k: number): number;
  tangencyParameters(r: number): number[];
};

const core = (): Core => cores["radius-by-paper-folding"].RadiusByPaperFoldingCore as unknown as Core;

/** The page maps unit square coordinates to board pixels with this origin. */
const ORIGIN = { x: 80, y: 45 };
const toScreen = (p: Pt, side: number): Pt => ({ x: ORIGIN.x + side * p.x, y: ORIGIN.y + side * p.y });
const toUnit = (p: Pt, side: number): Pt => ({ x: (p.x - ORIGIN.x) / side, y: (p.y - ORIGIN.y) / side });

/* The core works at full precision; only what we print is rounded. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-9): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < tol;

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A point as { x, y } or [x, y], with finite coordinates; null if omitted. */
function pointArg(args: Json, key: string): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return null;
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * The page's core state: k and r are clamped by start(), exactly as the page
 * clamps a dragged handle, and the flags say when an argument was clamped.
 */
function startFromArgs(C: Core, args: Json): { s: State; clamped: { k: boolean; r: boolean } } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const base = C.start();
  const k = numArg(args, "k", base.k);
  const r = numArg(args, "r", base.r);
  const s = C.start({
    k,
    r,
    showNames: boolArg(args, "showNames", base.showNames),
    showHint: boolArg(args, "showHint", base.showHint),
  });
  return { s, clamped: { k: !close(s.k, k), r: !close(s.r, r) } };
}

/**
 * A state saved by the page: X and O are board pixels, k and r are the core's
 * own parameters. When the pixel handles are present they rebuild k and r;
 * otherwise the saved parameters are used.
 */
function readSaved(C: Core, args: Json): { s: State; X: Pt | null; O: Pt | null; savedK: number; savedR: number } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const base = C.start();
  const savedK = numArg(args, "k", base.k);
  const savedR = numArg(args, "r", base.r);
  let s = C.start({
    k: savedK,
    r: savedR,
    showNames: boolArg(args, "showNames", base.showNames),
    showHint: boolArg(args, "showHint", base.showHint),
  });
  const X = pointArg(args, "X");
  const O = pointArg(args, "O");
  if (X) s = C.withPoint(s, "X", toUnit(X, C.SIDE));
  if (O) s = C.withPoint(s, "O", toUnit(O, C.SIDE));
  return { s, X, O, savedK, savedR };
}

function handleReading(C: Core, s: State): { X: Pt; O: Pt; k: number; r: number } {
  const p = C.compute(s, C.SIDE).points;
  return { X: pt(toScreen(p.X, C.SIDE))!, O: pt(toScreen(p.O, C.SIDE))!, k: r6(s.k), r: r6(s.r) };
}

/** Everything the actions and position() say about one fold of the square. */
function reading(C: Core, s: State) {
  const g = C.compute(s, C.SIDE);
  const m = g.measure;
  const cpFormula = 2 * s.k / (1 + s.k);
  const xpFormula = (1 + s.k * s.k) / (1 + s.k);
  const npFormula = s.k * (1 - s.k) / (1 + s.k);
  const P = g.points.P, N = g.points.N, M = g.points.M;
  const rightAngleResidual = (M.x - N.x) * (P.x - N.x) + (M.y - N.y) * (P.y - N.y);
  return {
    drawing: {
      valid: g.valid,
      square: { A: pt(C.A)!, B: pt(C.B)!, C: pt(C.C)!, D: pt(C.D)! },
      points: Object.fromEntries(Object.entries(g.points).map(([name, p]) => [name, pt(p)])),
      circle: { center: pt(g.circle.center), radius: r6(g.circle.radius) },
      emphasizedLines: g.fatLines.map(([u, v]) => [pt(u), pt(v)]),
    },
    measure: {
      k: r6(m.k), r: r6(m.r), cp: r6(m.cp), xp: r6(m.xp), np: r6(m.np),
      xc: r6(m.xc), inradius: r6(m.inradius), perimeter: r6(m.perimeter),
      xN: r6(m.xN), dm: r6(m.dm), nm: r6(m.nm), xb: r6(m.xb), pd: r6(m.pd),
      xk: r6(m.xk), pk: r6(m.pk), tangentRadius: r6(m.tangentRadius),
    },
    formulas: {
      cp: r6(cpFormula), xp: r6(xpFormula), np: r6(npFormula),
      cpMatchesMeasured: close(m.cp, cpFormula),
      xpMatchesMeasured: close(m.xp, xpFormula),
      npMatchesMeasured: close(m.np, npFormula),
      flapMatchesCoreTangencyRadius: close(m.np, m.tangentRadius),
    },
    identities: {
      perimeterIsTwo: close(m.perimeter, 2),
      foldedEdgeKeepsSideLength: close(m.xN, 1),
      triangleInradiusIsTheFlap: close(m.inradius, m.np),
      nmEqualsDm: close(m.nm, m.dm),
      rightAngleAtN: close(rightAngleResidual, 0),
      rightAngleResidual: r6(rightAngleResidual),
      flapEqualsCircleRadius: close(m.np, s.r),
    },
    tangency: {
      gap: r6(g.gap),
      emphasized: g.emphasize,
      tolerance: r6(0.5 / C.SIDE),
    },
    result: C.result(s),
  };
}

const GEOMETRY_NOTE =
  "CP = 2k/(1+k) and XP = (1+k^2)/(1+k) are measured in the small right triangle XCP with XC = 1-k and CP along CD. Its inradius is (XC + CP - XP)/2 = k(1-k)/(1+k), which is the protruding flap NP. The fold takes the whole side AD onto XN, so XN = 1 and XCP's perimeter is CD + BC = 2; the core also confirms NM = DM and a right angle at N in NMP.";
const TANGENCY_NOTE =
  "The circle in corner C is the incircle of XCP exactly when the folded edge XP touches it: the core's gap is then zero, its half-pixel emphasis fires, and NP equals r. tangencyParameters(r) solves r = k(1-k)/(1+k) for k, so a radius below the maximum has two folds, the maximum one, and a larger radius none.";
const MAX_NOTE =
  "NP = k(1-k)/(1+k) peaks where its derivative vanishes, at k = sqrt(2)-1, giving 3-2*sqrt(2) of a side. The core's MAX_RADIUS holds that value; its tangencyParameters returns no fold for a larger circle, so such a radius cannot be read off by this construction.";
const DRAG_NOTE =
  "The page saves the two draggable handles as board pixels with origin (80,45) and a 200-unit side: X stays on the right edge and O is projected back onto the diagonal AC. Rebuilding from those pixels recovers k = 1 - y_X and r = ((1 - x_O) + y_O)/2; moving X or O through the core's withPoint re-measures the whole fold.";

export function actions(): GameActions {
  return {
    fold_geometry: {
      describe:
        "In the unit square, take X on the right edge at k = BX/BC and a circle of radius r in corner C, then fold A onto X. The core draws the crease, the folded edge XP and the flap NP and measures CP = 2k/(1+k), XP = (1+k^2)/(1+k), NP = k(1-k)/(1+k), the perimeter 2 of XCP, the unit folded side XN, and the right triangle NMP with NM = DM. Out-of-range k and r are clamped as on the page, and the flags say when that happened.",
      args: '{"k":0.5,"r":0.125}',
      run: (args) => {
        const C = core();
        const { s, clamped } = startFromArgs(C, args);
        return { ...reading(C, s), clamped, note: GEOMETRY_NOTE };
      },
    },

    tangency: {
      describe:
        "For a chosen fold k and circle radius r, compare the current picture with the tangent one where r = k(1-k)/(1+k): the core's gap to the folded edge falls to zero, its half-pixel highlight fires, and the flap NP equals the circle's radius. It also solves the equation back with the core's tangencyParameters, listing the one or two values of k that measure the given radius.",
      args: '{"k":0.5,"r":0.125}',
      run: (args) => {
        const C = core();
        const { s, clamped } = startFromArgs(C, args);
        const tangentRadius = C.tangencyRadius(s.k);
        const tangentState = C.start({ k: s.k, r: tangentRadius, showNames: s.showNames, showHint: s.showHint });
        const now = reading(C, s);
        const tangent = reading(C, tangentState);
        const folds = C.tangencyParameters(s.r);
        return {
          k: r6(s.k),
          r: r6(s.r),
          clamped,
          current: {
            r: r6(s.r),
            np: now.measure.np,
            circleRadius: now.drawing.circle.radius,
            gap: now.tangency.gap,
            emphasized: now.tangency.emphasized,
            flapEqualsRadius: now.identities.flapEqualsCircleRadius,
          },
          atTangency: {
            r: r6(tangentRadius),
            np: tangent.measure.np,
            inradius: tangent.measure.inradius,
            perimeter: tangent.measure.perimeter,
            gap: tangent.tangency.gap,
            emphasized: tangent.tangency.emphasized,
            flapEqualsRadius: tangent.identities.flapEqualsCircleRadius,
          },
          foldsForThisRadius: folds.map(r6),
          measuredAtThoseFolds: folds.map((k) => {
            const g = C.compute(C.start({ k, r: s.r }), C.SIDE);
            return { k: r6(k), np: r6(g.measure.np), gap: r6(g.gap), emphasized: g.emphasize };
          }),
          note: TANGENCY_NOTE,
        };
      },
    },

    max_radius: {
      describe:
        "Maximise the measurable radius NP = k(1-k)/(1+k) over the fold range with the core: the largest value is 3 - 2 sqrt(2) of a side, reached at k = sqrt(2) - 1, and it agrees with the core's MAX_RADIUS and a fine sweep. A circle any larger has no k that makes the fold tangent, which the core's tangencyParameters confirms.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const steps = Math.trunc(numArg(args, "steps", 1000));
        if (steps < 10 || steps > 20000) throw new Error(`argument "steps" must be between 10 and 20000, got ${steps}`);
        let bestK = C.K_MIN;
        let bestRadius = C.tangencyRadius(bestK);
        for (let i = 1; i <= steps; i++) {
          const k = C.K_MIN + (1 - C.K_MIN) * i / steps;
          const radius = C.tangencyRadius(k);
          if (radius > bestRadius) {
            bestK = k;
            bestRadius = radius;
          }
        }
        const kStar = Math.SQRT2 - 1;
        const rStar = C.tangencyRadius(kStar);
        const best = reading(C, C.start({ k: bestK, r: bestRadius }));
        const tooBig = rStar + 0.01;
        const noFold = C.tangencyParameters(tooBig);
        return {
          closedForm: {
            k: r6(kStar),
            radius: r6(rStar),
            threeMinusTwoRootTwo: r6(3 - 2 * Math.SQRT2),
            coreMaxRadius: r6(C.MAX_RADIUS),
            agrees: close(rStar, C.MAX_RADIUS) && close(rStar, 3 - 2 * Math.SQRT2),
          },
          sweep: {
            samples: steps + 1,
            bestK: r6(bestK),
            bestRadius: r6(bestRadius),
            withinOneStepOfClosedForm: Math.abs(bestRadius - rStar) < (1 - C.K_MIN) / steps,
          },
          atTheBestFold: {
            r: best.measure.r,
            np: best.measure.np,
            perimeter: best.measure.perimeter,
            emphasized: best.tangency.emphasized,
            flapEqualsRadius: best.identities.flapEqualsCircleRadius,
          },
          tooBigRadius: {
            r: r6(tooBig),
            foldParameters: noFold.map(r6),
            cannotBeMeasured: noFold.length === 0,
          },
          note: MAX_NOTE,
        };
      },
    },

    drag_handles: {
      describe:
        "Rebuild the illustration from the two handles the page saves, X on the right edge and O on the diagonal in board pixels, and optionally move one of them with a pixel point {name: 'X' or 'O', point: {x, y}}. The core's withPoint keeps X on BC and projects O back onto AC, so the new k, r, crease, flap, perimeter and tangency all come from the real geometry; a bad handle name, a non-finite point or a non-boolean option is rejected.",
      args: '{"X":{"x":280,"y":145},"O":{"x":255,"y":70},"k":0.5,"r":0.125,"drag":{"name":"X","point":{"x":280,"y":105}}}',
      run: (args) => {
        const C = core();
        const saved = readSaved(C, args);
        const drag = args.drag;
        let s = saved.s;
        let moved: string | null = null;
        if (drag !== undefined && drag !== null) {
          if (!isPlain(drag)) throw new Error(`argument "drag" must be an object, got ${JSON.stringify(drag)}`);
          const name = drag.name;
          if (name !== "X" && name !== "O") throw new Error(`argument "drag.name" must be "X" or "O", got ${JSON.stringify(name)}`);
          const p = pointArg(drag, "point");
          if (!p) throw new Error('argument "drag.point" is required');
          s = C.withPoint(s, name, toUnit(p, C.SIDE));
          moved = name;
        }
        return {
          origin: { ...ORIGIN },
          side: C.SIDE,
          before: handleReading(C, saved.s),
          after: handleReading(C, s),
          savedParametersMatchHandles: close(saved.s.k, saved.savedK) && close(saved.s.r, saved.savedR),
          movedHandle: moved,
          reading: reading(C, s),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Radius by Paper Folding state version ${stateVersion}`);
  const C = core();
  const saved = readSaved(C, state);
  return {
    stateVersion,
    // The fields the page saved: two handles in board pixels, the core's k and
    // r, and the two checkbox states.
    X: pt(saved.X ?? toScreen(C.compute(saved.s, C.SIDE).points.X, C.SIDE)),
    O: pt(saved.O ?? toScreen(C.compute(saved.s, C.SIDE).points.O, C.SIDE)),
    k: r6(saved.savedK),
    r: r6(saved.savedR),
    showNames: saved.s.showNames,
    showHint: saved.s.showHint,
    // What the core makes of them.
    rebuiltFromHandles: {
      ...handleReading(C, saved.s),
      matchesSavedParameters: close(saved.s.k, saved.savedK) && close(saved.s.r, saved.savedR),
    },
    reading: {
      ...reading(C, saved.s),
      note: `Track.state saves the two draggable handles in board pixels together with k, r and the two checkbox states; the core rebuilds the fold from them. ${GEOMETRY_NOTE} ${TANGENCY_NOTE} ${MAX_NOTE}`,
    },
  };
}
