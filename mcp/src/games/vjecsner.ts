/*
 * run_game_logic actions and saved-position reader for Vjecsner's
 * angle trisection.
 *
 * The real core is vjecsner/vjecsner-core.js, copied into
 * src/generated/cores/ at build time. B is the corner of the angle, A is on
 * one side of it and M is the sliding point. D is where the ray from A
 * through M meets the circle centred at A with radius AB (so AD = AB), and
 * C is the second meeting of the circle centred at D with radius DB with
 * the line BM (so DC = DB). When M slides onto C the triangles ABD and BDM
 * are isosceles and the exterior-angle theorem gives ABD = 2 * DBC — but
 * only when D lies between A and M and BD lies inside angle ABC. A meeting
 * of M and C without those side conditions does not trisect, and for an
 * angle of 135 degrees or more there is no non-degenerate meeting on the
 * ray BM at all.
 *
 * Coordinates are board units in the page's 360 x 240 viewBox, y downward.
 * The page saves { A, B, M, C, D, gap, finished, trisects, angleDeg,
 * thirdDeg } with Track.state; position() below rebuilds A, B and M from
 * that and recomputes everything else with the core. See _shared.ts for
 * the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

const core = () => cores["vjecsner"].VjecsnerCore;
type Core = ReturnType<typeof core>;
type Point = { x: number; y: number };
type Points = { A: Point; B: Point; M: Point };

/** The core's compute() result, narrowed to the fields this reader reports. */
interface Figure {
  valid: boolean;
  reason: string | null;
  C?: Point;
  D?: Point;
  rAB?: number;
  rDB?: number;
  am?: number;
  bm?: number;
  gap?: number;
  finished?: boolean;
  between?: boolean;
  inside?: boolean;
  trisects?: boolean;
  angles?: Record<string, number>;
}

const INVALID_TEXT: Record<string, string> = {
  AB: "A and B are on top of each other, so the first circle (centre A, radius AB) has shrunk to a point. Move one of them.",
  AM: "A and M are on top of each other, so the ray from A through M is not drawn. Move one of them.",
  BM: "B and M are on top of each other, so the line BM has no direction for the second circle to meet. Move one of them.",
  DB: "D has landed on B, so the second circle (centre D, radius DB) has shrunk to a point. Move a point and the picture comes back.",
  invalid: "One of the points A, B or M is missing or not finite, so D and C cannot be built.",
};

const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  v === null || v === undefined ? null : round(v);
const pt = (p: Point | null | undefined): { x: number; y: number } | null =>
  p ? { x: round(p.x), y: round(p.y) } : null;
const degOf = (C: Core, radians: number | undefined): number | null =>
  radians === undefined ? null : round(C.deg(radians));

/** Accept a point as [x, y] or { "x": ..., "y": ... }, with an optional default. */
function readPoint(args: Json, key: string, fallback?: Point): Point {
  const v = args[key];
  if (Array.isArray(v)) {
    const a = numArray(args, key);
    if (a.length !== 2) throw new Error(`argument "${key}" must be [x, y]`);
    return { x: a[0], y: a[1] };
  }
  if (v !== undefined && v !== null && typeof v === "object") {
    const o = v as Json;
    return { x: num(o, "x"), y: num(o, "y") };
  }
  if (v !== undefined && v !== null) {
    throw new Error(`argument "${key}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (fallback !== undefined) return fallback;
  throw new Error(`missing argument "${key}": give [x, y] or { "x": ..., "y": ... }`);
}

/**
 * The points A, B and M. With a fallback (the opening picture) omitted
 * points use it; without one, a missing or malformed point is an error.
 */
function readPoints(args: Json, fallback?: Points): Points {
  return {
    A: readPoint(args, "A", fallback?.A),
    B: readPoint(args, "B", fallback?.B),
    M: readPoint(args, "M", fallback?.M),
  };
}

/** A saved point as plain numbers, or null when it is not usable. */
function savedPoint(v: unknown): Point | null {
  if (Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && Number.isFinite(v[1])) {
    return { x: Number(v[0]), y: Number(v[1]) };
  }
  if (v !== null && typeof v === "object") {
    const o = v as { x?: unknown; y?: unknown };
    if (Number.isFinite(o.x) && Number.isFinite(o.y)) return { x: Number(o.x), y: Number(o.y) };
  }
  return null;
}

const savedNumber = (state: Json, key: string): number | null => {
  const v = state[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};
const savedBoolean = (state: Json, key: string): boolean | null => {
  const v = state[key];
  return typeof v === "boolean" ? v : null;
};

/** All the numbers behind the construction, in tutor-friendly units/degrees. */
function reading(C: Core, pts: Points) {
  const raw = C.compute(pts);
  const g = raw as unknown as Figure;
  if (!g.valid || !g.C || !g.D || !g.angles) {
    return {
      valid: false,
      reason: g.reason ?? "invalid",
      points: { A: pt(pts.A), B: pt(pts.B), M: pt(pts.M), C: null, D: null },
      gap: null,
      finished: false,
      trisects: false,
      between: null,
      inside: null,
      result: null,
      anglesDegrees: null,
      lengths: null,
      ratioABDoverDBC: null,
      residuals: null,
      note: INVALID_TEXT[g.reason ?? "invalid"] ?? INVALID_TEXT.invalid,
    };
  }
  const resRaw = C.residuals(raw) as Record<string, number> | null;
  const residuals = resRaw
    ? Object.fromEntries(Object.entries(resRaw).map(([k, v]) => [k, round(v)]))
    : null;
  const whole = g.angles.ABC;
  const small = g.angles.DBC;
  const wholeDeg = round(C.deg(whole));
  const note = g.trisects
    ? `M and C have met (gap ${round(g.gap ?? NaN)} < ${C.GAP_TOL} board unit) and D lies between A and M with BD inside angle ABC, so triangles ABD and BDM are isosceles and the exterior-angle theorem gives ABD = 2 x DBC and ABC = 3 x DBC: BD trisects the angle in the ratio 2 : 1.`
    : g.finished
      ? `M and C have met, but this meeting does not trisect the angle: ABD is ${round(C.deg(g.angles.ABD))} degrees and DBC is ${round(C.deg(small))} degrees, not ABD = 2 x DBC. Here D between A and M is ${g.between === true} and BD inside angle ABC is ${g.inside === true}${wholeDeg >= 135 ? "; at 135 degrees or more the only meeting on the ray BM is the collapsed M = B" : ""}. An angle under 45 degrees also has such a nearer, misleading meeting with M between A and D.`
      : `C is ${round(g.gap ?? NaN)} board units from M. Slide M onto C${g.between ? "." : " — first past D, on the far side from A."}`;
  return {
    valid: true,
    reason: null,
    points: { A: pt(pts.A), B: pt(pts.B), M: pt(pts.M), C: pt(g.C), D: pt(g.D) },
    gap: maybe(g.gap),
    finished: g.finished === true,
    trisects: g.trisects === true,
    between: g.between === true,
    inside: g.inside === true,
    result: C.result(pts),
    anglesDegrees: {
      ABC: degOf(C, whole),
      ABD: degOf(C, g.angles.ABD),
      DBC: degOf(C, small),
      ADB: degOf(C, g.angles.ADB),
      BDM: degOf(C, g.angles.BDM),
      BAD: degOf(C, g.angles.BAD),
      DMB: degOf(C, g.angles.DMB),
    },
    lengths: {
      AB: maybe(g.rAB),
      AD: round(C.dist(pts.A, g.D)),
      DB: maybe(g.rDB),
      DC: round(C.dist(g.D, g.C)),
      AM: maybe(g.am),
      BM: maybe(g.bm),
      DM: round(C.dist(g.D, pts.M)),
    },
    ratioABDoverDBC: small && small > 0 ? round(g.angles.ABD / small) : null,
    residuals,
    note,
  };
}

/** Repeatedly set M onto C, as sliding the point on the page does. */
function slide(C: Core, pts: Points, maxSteps: number) {
  const trajectory: { step: number; M: Point | null; C: Point | null; gap: number | null }[] = [];
  let current: Points = { A: pts.A, B: pts.B, M: pts.M };
  let finalFigure: Figure | null = null;
  for (let step = 0; step <= maxSteps; step++) {
    const g = C.compute(current) as unknown as Figure;
    finalFigure = g;
    trajectory.push({
      step,
      M: pt(current.M),
      C: g.valid && g.C ? pt(g.C) : null,
      gap: g.valid ? maybe(g.gap) : null,
    });
    if (!g.valid || !g.C) break;
    if ((g.gap ?? Infinity) < 1e-9) break;
    if ((g.bm ?? Infinity) < 1e-6) break; // M is collapsing onto B: the collapsed meeting, not a trisection
    if (step === maxSteps) break;
    current = { A: current.A, B: current.B, M: { x: g.C.x, y: g.C.y } };
  }
  const stepsTaken = Math.max(0, trajectory.length - 1);
  const finalReading = reading(C, current);
  const exactMeeting = finalFigure?.valid === true && (finalFigure?.gap ?? Infinity) < 1e-9;
  const wholeDeg = finalReading.anglesDegrees?.ABC ?? null;
  let note: string;
  if (finalFigure?.valid !== true) {
    note = `The slide stopped after ${stepsTaken} step(s): ${INVALID_TEXT[finalFigure?.reason ?? "invalid"] ?? INVALID_TEXT.invalid}`;
  } else if (finalReading.trisects) {
    note = `Setting M onto C ${stepsTaken} time(s) converged to an exact meeting, and the final reading trisects angle ABC in the ratio 2 : 1 (ABD = 2 x DBC), because D lies between A and M and BD lies inside the angle.`;
  } else if (wholeDeg !== null && wholeDeg >= 135) {
    note = `The slide did not trisect in ${stepsTaken} step(s). The angle at B is ${wholeDeg} degrees, at least 135, so there is no non-degenerate meeting on the ray BM (apart from the collapsed M = B) — the far split would need the angle at A of triangle ABD to be zero or negative. Instead M := C drives M towards B (final BM is ${finalReading.lengths?.BM}, gap ${finalReading.gap}), towards that collapsed meeting, which the page tolerance can count as met without trisecting.`;
  } else if (exactMeeting || finalFigure?.finished) {
    note = `Setting M onto C reached a meeting of M and C, but the final reading does not trisect: ABD is ${finalReading.anglesDegrees?.ABD} degrees and DBC is ${finalReading.anglesDegrees?.DBC} degrees (ratio ABD/DBC ${finalReading.ratioABDoverDBC}), not 2 : 1. Here D between A and M is ${finalReading.between === true} and BD inside angle ABC is ${finalReading.inside === true}; a meeting trisects only when the exterior-angle equalities ABD = 2 x DBC and ABC = 3 x DBC hold, as they do at the far meeting when D is between A and M.`;
  } else {
    note = `M had not met C after ${stepsTaken} slide(s) (final gap ${finalReading.gap}). Try a larger maxSteps, or start with M farther out on the ray BM.`;
  }
  return {
    valid: finalFigure?.valid === true,
    reason: finalFigure?.reason ?? null,
    stepsTaken,
    maxSteps,
    exactMeeting,
    metWithinPageTolerance: finalFigure?.finished === true,
    trisects: finalReading.trisects,
    trajectory,
    finalReading,
    note,
  };
}

export function actions(): GameActions {
  const C = core();
  const d = C.start();
  const opening: Points = { A: d.A, B: d.B, M: d.M };
  return {
    construction: {
      describe:
        "Build Vjecsner's two circles for the corner point B, a point A on one side and the sliding point M (board units; each point as [x, y] or {x, y}, omitted points use the opening picture). D is where the ray A->M meets the circle centred at A with radius AB, and C is the second meeting of the circle centred at D with radius DB with the line BM. Reports D, C, the gap |M-C|, whether M and C count as met (gap < 1), whether D lies between A and M and BD lies inside angle ABC, the seven angles in degrees, the lengths, the ratio ABD/DBC and the residuals. The split only trisects when M meets C and both side conditions hold.",
      args: '{ "A": [45, 80], "B": [72, 192], "M": [288, 192] }',
      run: (args) => reading(C, readPoints(args, opening)),
    },
    slide: {
      describe:
        "Repeatedly set the sliding point M onto C (the neusis slide M := C) starting from A, B and M as in construction, up to maxSteps times (default 200, maximum 1000). Returns each step's M, C and gap, whether the slide converged to an exact M = C meeting, and the final core reading. A meeting only trisects when D is between A and M and BD lies inside angle ABC, and for an angle of at least 135 degrees no non-degenerate meeting exists on the ray BM.",
      args: '{ "A": [45, 80], "B": [72, 192], "M": [288, 192], "maxSteps": 100 }',
      run: (args) => {
        const maxSteps = num(args, "maxSteps", 200);
        if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 1000) {
          throw new Error('argument "maxSteps" must be an integer between 1 and 1000');
        }
        return slide(C, readPoints(args, opening), maxSteps);
      },
    },
  };
}

/** The page's saved state, with the core's reading of that position. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Vjecsner state version ${stateVersion}`);
  }
  const C = core();
  const pts = readPoints(state);
  const g = C.compute(pts) as unknown as Figure;

  const savedC = savedPoint(state.C);
  const savedD = savedPoint(state.D);
  const saved = {
    A: pt(pts.A),
    B: pt(pts.B),
    M: pt(pts.M),
    C: pt(savedC),
    D: pt(savedD),
    gap: maybe(savedNumber(state, "gap")),
    finished: savedBoolean(state, "finished"),
    trisects: savedBoolean(state, "trisects"),
    angleDeg: maybe(savedNumber(state, "angleDeg")),
    thirdDeg: maybe(savedNumber(state, "thirdDeg")),
  };

  // Compare the figures the page saved with the ones the core recomputes.
  let savedMatchesCore: boolean | null = null;
  if (g.valid && g.C && g.D && g.angles) {
    const comparisons: boolean[] = [];
    if (savedC) comparisons.push(C.dist(savedC, g.C) < 1e-5);
    if (savedD) comparisons.push(C.dist(savedD, g.D) < 1e-5);
    const savedGap = savedNumber(state, "gap");
    if (savedGap !== null && g.gap !== undefined) comparisons.push(Math.abs(savedGap - g.gap) < 1e-5);
    const savedAngle = savedNumber(state, "angleDeg");
    if (savedAngle !== null) comparisons.push(Math.abs(savedAngle - C.deg(g.angles.ABC)) < 1e-5);
    const savedThird = savedNumber(state, "thirdDeg");
    if (savedThird !== null) comparisons.push(Math.abs(savedThird - C.deg(g.angles.DBC)) < 1e-5);
    const savedFinished = savedBoolean(state, "finished");
    if (savedFinished !== null) comparisons.push(savedFinished === (g.finished === true));
    const savedTrisects = savedBoolean(state, "trisects");
    if (savedTrisects !== null) comparisons.push(savedTrisects === (g.trisects === true));
    if (comparisons.length) savedMatchesCore = comparisons.every(Boolean);
  }

  return {
    stateVersion,
    ...saved,
    valid: g.valid,
    reason: g.reason ?? null,
    savedMatchesCore,
    reading: reading(C, pts),
    note: g.valid
      ? "A, B and M are the points the page saved; C, D, gap, finished, trisects, angleDeg and thirdDeg are the page's saved figures, checked against a fresh core computation from A, B and M. The reading is that recomputation."
      : `The saved position cannot be built: ${INVALID_TEXT[g.reason ?? "invalid"] ?? INVALID_TEXT.invalid}`,
  };
}
