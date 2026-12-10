/*
 * run_game_logic actions and saved-position reader for Two Homotheties in a
 * Parallelogram (TwoHomothetiesInPara).
 *
 * The real core is two-homotheties-in-para/two-homotheties-in-para-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 450 x 400 board
 * (opening picture A(90,320), B(270,320), C(360,80), D(180,80)).
 *
 * M lies a fraction coef of the way from B to D along diagonal BD. The lines
 * through M parallel to the sides meet AD at N and CD at P, making the small
 * parallelogram NMPD in the D corner. A homothety centred at D with factor
 * k = 1 - coef sends A -> N, B -> M and C -> P (Euclid VI.24, about the same
 * diameter BD, VI.26). Translating NMPD by A - N lands it as ATUS at A, where
 * the same factor about A sends B -> T, C -> U and D -> S, so U lies on the
 * other diagonal AC, at fraction k of the way from A to C. Past B or D the
 * algebra still puts U on the line AC, but outside the segment, N and P fall
 * on side extensions, the small copy is hidden and the slide is refused.
 *
 * This is an illustration, so there is no win or loss. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type SlideState = { from: Pt[]; steps: number; step: number; t: number; done: boolean };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  coef: number;
  showNames: boolean;
  slide: SlideState | null;
  explored: boolean;
};
type Landed = { S: Pt; T: Pt; U: Pt; points: Pt[]; uParam: number; crossAUC: number };
type Slid = { points: Pt[]; S: Pt; T: Pt; U: Pt; t: number; step: number; steps: number; done: boolean };
type Computed = {
  A: Pt; B: Pt; C: Pt; D: Pt; M: Pt; N: Pt; P: Pt;
  coef: number; k: number;
  finite: boolean; finiteM: boolean; finiteN: boolean; finiteP: boolean;
  insideM: boolean; noDraw: boolean; slideEnabled: boolean;
  landed: Landed | null; slid: Slid | null;
  bigArea: number; smallArea: number;
  showNames: boolean; explored: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; MIN_SIDE: number;
  start(options?: { coef?: number; showNames?: boolean }): State;
  setOption(s: State, key: string, value: unknown): State;
  movePoint(s: State, name: string, p: Pt): State;
  compute(s: State): Computed;
  slideSteps(s: State): number;
  startSlide(s: State): State;
  slideStep(s: State): State;
  slideFinish(s: State): State;
  describe(s: State): string;
  result(s: State): null;
  dist(p: Pt, q: Pt): number;
  cross2(a: Pt, b: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  scale(p: Pt, k: number): Pt;
  coefOnLine(p: Pt, a: Pt, b: Pt): number;
  inside(p: Pt, a: Pt, b: Pt): boolean;
  areaOf(pts: Pt[]): number;
  finitePt(p: Pt): boolean;
};

const core = (): Core =>
  cores["two-homotheties-in-para"].TwoHomothetiesInParaCore as unknown as Core;

const NO_GAME = "This is an illustration, so there is no win or loss; the tracker records exploration.";
const HOMOTHETY_NOTE =
  "Two homotheties explain the picture. With coef the fraction from B to D and k = 1 - coef, the homothety centred at D with factor k sends A to N, B to M and C to P, so NMPD is similar to ABCD about the same diameter BD (Euclid VI.24 and VI.26) and its area is k^2 times the big area. Translating NMPD by A - N lands it as ATUS, and the homothety centred at A with the same factor k sends B to T, C to U and D to S, so U lies on AC at fraction k from A. ";
const SLIDE_NOTE =
  "Pressing 'Slide parallelogram' starts the core's slide of NMPD by A - N (trunc(|A.y - N.y| / 2) animation steps) and this action jumps to the landed position with slideFinish, as the page does under reduced motion. The landed far corner is U, on diagonal AC. ";
const DRAG_NOTE =
  "A corner drag moves that corner sideways only (its y is ignored), the opposite corner follows in x so ABCD stays a parallelogram, and the x is clamped to the board with a minimum side. Dragging M instead projects the pointer onto line BD without clamping, so coef can leave [0, 1]; past B or D the small parallelogram is hidden and the slide is switched off. Any drag clears a slide. ";

const r6 = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, scale = 1): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(scale));

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`${label} is missing: give it as [x, y] or { x, y }`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (isPlain(raw)) {
    x = coord(raw.x, label); y = coord(raw.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v === "boolean") throw new Error(`argument "${key}" must be a number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a finite number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** ABCD must be the non-degenerate parallelogram the page keeps. */
function validateParallelogram(C: Core, A: Pt, B: Pt, Cc: Pt, D: Pt, where: string): void {
  const residual = C.sub(C.sub(B, A), C.sub(Cc, D));
  const mag = C.dist(residual, { x: 0, y: 0 });
  const scale = Math.max(1, C.dist(B, A), C.dist(Cc, D));
  if (!(mag <= 1e-6 * scale)) {
    throw new Error(
      `${where}: A, B, C and D must form a parallelogram (B - A must equal C - D on the page's ` +
      `${C.WIDTH} x ${C.HEIGHT} board); the residual is (${r6(residual.x)}, ${r6(residual.y)}).`,
    );
  }
  if (!(C.areaOf([A, B, Cc, D]) > 1e-12)) {
    throw new Error(`${where}: A, B, C and D must form a non-degenerate parallelogram with positive area.`);
  }
}

/**
 * A core state from an action argument object: A, B, C, D, coef and showNames
 * may be given (points as [x, y] or {x, y}); anything omitted takes the
 * page's opening picture. The state is the plain data the core's compute()
 * consumes, the same shape the page's Track.state rebuilds from.
 */
function buildState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object with A, B, C, D points and optional coef and showNames`);
  const seed = C.start({});
  const coef = numArg(args, "coef", seed.coef, -2, 3);
  const showNames = boolArg(args, "showNames", seed.showNames);
  const A = readPoint(args.A, `${where} "A"`, seed.A);
  const B = readPoint(args.B, `${where} "B"`, seed.B);
  const Cc = readPoint(args.C, `${where} "C"`, seed.C);
  const D = readPoint(args.D, `${where} "D"`, seed.D);
  validateParallelogram(C, A, B, Cc, D, where);
  return { A, B, C: Cc, D, coef, showNames, slide: null, explored: false };
}

/** Parameter of p on line a->b and whether p lies on the segment, via the core. */
function segmentParam(C: Core, p: Pt, a: Pt, b: Pt): { param: number | null; onSegment: boolean } {
  if (!C.finitePt(p)) return { param: null, onSegment: false };
  const param = C.coefOnLine(p, a, b);
  const cross = C.cross2(C.sub(b, a), C.sub(p, a));
  const denom = Math.max(1, C.dist(a, b));
  const onSegment =
    Number.isFinite(param) && param >= -1e-9 && param <= 1 + 1e-9 && Math.abs(cross) <= 1e-6 * denom * denom;
  return { param: Number.isFinite(param) ? r6(param) : null, onSegment };
}

/** Everything the actions and position() say about one picture, all measured by the core. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const k = g.k;
  const tol = 1e-6 * Math.max(1, C.dist(g.D, g.A), C.dist(g.D, g.C), C.dist(g.B, g.D), C.dist(g.A, g.C));
  const homothetyImage = (centre: Pt, p: Pt): Pt => C.add(centre, C.scale(C.sub(p, centre), k));
  const residual = (pred: Pt, actual: Pt): number | null =>
    C.finitePt(pred) && C.finitePt(actual) ? r6(C.dist(pred, actual)) : null;

  const atDResiduals = g.finite
    ? {
        A_to_N: residual(homothetyImage(g.D, g.A), g.N),
        B_to_M: residual(homothetyImage(g.D, g.B), g.M),
        C_to_P: residual(homothetyImage(g.D, g.C), g.P),
      }
    : { A_to_N: null, B_to_M: null, C_to_P: null };
  const atDValues = Object.values(atDResiduals);
  const atDHolds = g.finite && atDValues.every((v) => v !== null && v <= tol);

  const atAResiduals = g.landed
    ? {
        B_to_T: residual(homothetyImage(g.A, g.B), g.landed.T),
        C_to_U: residual(homothetyImage(g.A, g.C), g.landed.U),
        D_to_S: residual(homothetyImage(g.A, g.D), g.landed.S),
      }
    : { B_to_T: null, C_to_U: null, D_to_S: null };
  const atAValues = Object.values(atAResiduals);
  const atAHolds = !!g.landed && atAValues.every((v) => v !== null && v <= tol);

  const sinOf = (u: Pt, v: Pt): number | null => {
    const den = C.dist(u, { x: 0, y: 0 }) * C.dist(v, { x: 0, y: 0 });
    if (!(den > 0) || !Number.isFinite(den)) return null;
    return sig(C.cross2(u, v) / den);
  };
  const sinMN = g.finite ? sinOf(C.sub(g.M, g.N), C.sub(g.B, g.A)) : null;
  const sinMP = g.finite ? sinOf(C.sub(g.P, g.M), C.sub(g.D, g.A)) : null;

  const ratio = (num: number, den: number): number | null =>
    Number.isFinite(num) && Number.isFinite(den) && den > 0 && g.finite ? r6(num / den) : null;
  const uSeg = g.landed ? segmentParam(C, g.landed.U, g.A, g.C) : { param: null, onSegment: false };

  const areaRatio = g.finite && g.bigArea > 0 && Number.isFinite(g.smallArea) ? r6(g.smallArea / g.bigArea) : null;

  const parResidual = C.sub(C.sub(g.B, g.A), C.sub(g.C, g.D));

  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    parallelogram: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
      isParallelogram: C.dist(parResidual, { x: 0, y: 0 }) <= tol,
      residualBAminusCD: pt(parResidual),
      area: r6(g.bigArea),
    },
    coef: r6(g.coef),
    k: r6(k),
    homothetyFactor: r6(k),
    points: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
      M: pt(g.M), N: pt(g.N), P: pt(g.P),
    },
    smallParallelogram: g.finite
      ? { order: "NMPD", points: [pt(g.N), pt(g.M), pt(g.P), pt(g.D)], area: r6(g.smallArea) }
      : null,
    landed: g.landed
      ? {
          S: pt(g.landed.S), T: pt(g.landed.T), U: pt(g.landed.U),
          pointsATUs: g.landed.points.map(pt),
          uParamFromAtoC: r6(g.landed.uParam),
          uExpectedParam: r6(k),
          uOnLineAC: Math.abs(g.landed.crossAUC) <= tol * Math.max(1, C.dist(g.A, g.C)),
          crossAUC: sig(g.landed.crossAUC),
          uOnSegmentAC: uSeg.onSegment,
        }
      : null,
    parameterChecks: {
      MfromBtoD: segmentParam(C, g.M, g.B, g.D),
      NfromAtoD: segmentParam(C, g.N, g.A, g.D),
      PfromDtoC: segmentParam(C, g.P, g.D, g.C),
      UfromAtoC: uSeg,
    },
    sideRatios: {
      DNoverDA: ratio(C.dist(g.D, g.N), C.dist(g.D, g.A)),
      DPoverDC: ratio(C.dist(g.D, g.P), C.dist(g.D, g.C)),
      DMoverDB: ratio(C.dist(g.D, g.M), C.dist(g.D, g.B)),
      expectedForDCorner: r6(k),
      ANoverAD: ratio(C.dist(g.A, g.N), C.dist(g.A, g.D)),
      CPoverCD: ratio(C.dist(g.C, g.P), C.dist(g.C, g.D)),
      expectedForNearSides: r6(g.coef),
    },
    homothetyAtD: {
      centre: pt(g.D), factor: r6(k),
      maps: { A: "N", B: "M", C: "P" },
      residuals: atDResiduals,
      holds: atDHolds,
    },
    homothetyAtA: g.landed
      ? {
          centre: pt(g.A), factor: r6(k),
          maps: { B: "T", C: "U", D: "S" },
          residuals: atAResiduals,
          holds: atAHolds,
          uLiesOnAC: Math.abs(g.landed.crossAUC) <= tol * Math.max(1, C.dist(g.A, g.C)) && close(g.landed.uParam, k, 1),
        }
      : null,
    parallels: {
      MNparallelAB: { sinOfAngle: sinMN, holds: sinMN !== null && Math.abs(sinMN) < 1e-7 },
      MPparallelAD: { sinOfAngle: sinMP, holds: sinMP !== null && Math.abs(sinMP) < 1e-7 },
    },
    areas: {
      big: r6(g.bigArea),
      small: g.finite ? r6(g.smallArea) : null,
      ratio: areaRatio,
      expectedRatioK2: r6(k * k),
      residualSmallMinusK2Big: g.finite ? sig(g.smallArea - k * k * g.bigArea) : null,
      holds: areaRatio !== null && close(areaRatio, k * k, Math.max(1, Math.abs(k * k))),
    },
    finite: g.finite,
    finiteM: g.finiteM, finiteN: g.finiteN, finiteP: g.finiteP,
    insideM: g.insideM,
    noDraw: g.noDraw,
    slideEnabled: g.slideEnabled,
    slideSteps: C.slideSteps(s),
    slid: g.slid
      ? {
          points: g.slid.points.map(pt),
          S: pt(g.slid.S), T: pt(g.slid.T), U: pt(g.slid.U),
          t: r6(g.slid.t), step: g.slid.step, steps: g.slid.steps, done: g.slid.done,
        }
      : null,
    showNames: g.showNames,
    explored: g.explored,
    description: C.describe(s),
    result: C.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

/** What changes at and past the ends of BD, in words for the model. */
function qualificationNote(r: Reading): string {
  if (Math.abs(r.coef) < 1e-12) {
    return "At coef = 0, M is B: the small copy is the whole parallelogram, U is C, and the slide has 0 steps so it lands at once. ";
  }
  if (Math.abs(r.coef - 1) < 1e-12) {
    return "At coef = 1, M is D: the small copy collapses to D, U is A, and k = 0. ";
  }
  if (r.coef < 0 || r.coef > 1) {
    return (
      `Here coef = ${r.coef} is outside [0, 1], so M is past ${r.coef < 0 ? "B" : "D"} on line BD: ` +
      "the core still puts landed U on line AC (uParam from A to C is " +
      `${r.landed?.uParamFromAtoC}, against k = ${r.k}), but outside the segment AC, N and P fall on side extensions, ` +
      "the page hides the small parallelogram (noDraw) and the slide is refused. "
    );
  }
  return "";
}

/** Build a state and require that the core's parallels actually meet. */
function live(C: Core, args: Json) {
  const s = buildState(C, args, "argument");
  const r = reading(C, s);
  if (!r.finite) {
    throw new Error(
      "A, B, C and D must form a non-degenerate parallelogram whose side parallels through M meet: " +
      "here the core's intersections N and P are not finite, so there is no small parallelogram to measure.",
    );
  }
  return { s, r };
}

const OPENING_ARGS = '{"A":[90,320],"B":[270,320],"C":[360,80],"D":[180,80],"coef":0.6}';

export function actions(): GameActions {
  return {
    homotheties: {
      describe:
        "For a parallelogram ABCD on the page's 450 x 400 board (points as [x, y] or {x, y}; omit any corner for the opening A(90,320), B(270,320), C(360,80), D(180,80)) and coef, the fraction of the way M lies from B to D along diagonal BD (default 0.6, allowed from -2 to 3), run the real core and report M, N and P, the small parallelogram NMPD, both homothety maps with residuals (at D with factor k = 1 - coef: A to N, B to M, C to P; at A after the slide: B to T, C to U, D to S), the landed U with its parameter along AC and whether it is on the segment, side ratios, parallelism checks, the area ratio against k^2, slideSteps and whether the slide is enabled. coef outside [0, 1] puts U on line AC but outside the segment and hides the small copy. A non-parallelogram or degenerate ABCD is refused. This is an illustration with no win or loss.",
      args: OPENING_ARGS,
      run: (args) => {
        const C = core();
        const { r } = live(C, args);
        return { ...r, note: HOMOTHETY_NOTE + qualificationNote(r) + NO_GAME };
      },
    },

    slide: {
      describe:
        "Press the page's 'Slide parallelogram' button with the real core for the same ABCD and coef arguments as homotheties: startSlide, then slideFinish (the page's reduced-motion jump), reporting the core's slide step count trunc(|A.y - N.y| / 2), the starting and finished slid points S, A, T, U, the landed copy ATUS and its U on diagonal AC, and the core's status line before and after. If M is outside segment BD the slide is refused (started is false) and the reading says why. With coef = 0 the step count is 0 and the slide lands at once with U = C.",
      args: OPENING_ARGS,
      run: (args) => {
        const C = core();
        const { s, r } = live(C, args);
        const startedState = C.startSlide(s);
        if (startedState === s) {
          return {
            started: false,
            coef: r.coef, k: r.k,
            slideSteps: r.slideSteps,
            slideEnabled: r.slideEnabled,
            noDraw: r.noDraw,
            points: r.points,
            landed: r.landed,
            description: C.describe(s),
            result: C.result(s),
            note:
              SLIDE_NOTE +
              "The core refused to start the slide here because M is not between B and D (noDraw), so the small parallelogram is hidden. " +
              qualificationNote(r) + NO_GAME,
          };
        }
        const finished = C.slideFinish(startedState);
        const fr = reading(C, finished);
        return {
          started: true,
          coef: r.coef, k: r.k,
          slideSteps: r.slideSteps,
          before: { points: r.points, description: r.description },
          slide: fr.slid,
          landed: r.landed,
          after: { points: fr.points, description: fr.description },
          description: fr.description,
          result: fr.result,
          note: SLIDE_NOTE + qualificationNote(r) + NO_GAME,
        };
      },
    },

    drag_point: {
      describe:
        "Apply one drag exactly as the page does, through the core's movePoint: give the starting ABCD, coef and showNames as in homotheties, plus drag as {\"name\": \"A\"|\"B\"|\"C\"|\"D\"|\"M\", \"point\": [x, y] or {x, y}}. A corner drag slides that corner sideways only (y ignored, opposite corner follows in x, clamped to the board); dragging M projects the point onto line BD unclamped, so coef may leave [0, 1] and past either end the small copy hides and the slide turns off. Any drag clears a slide. Reports coef, corners, M/N/P and landed U before and after, the effective point, and noDraw/slideEnabled after the drag; a drag the core refuses is an error.",
      args: '{"coef":0.6,"drag":{"name":"M","point":[150,40]}}',
      run: (args) => {
        const C = core();
        const { s, r } = live(C, args);
        const drag = args.drag;
        if (!isPlain(drag)) throw new Error('argument "drag" must be an object with "name" and "point"');
        const name = typeof drag.name === "string" ? drag.name : "";
        const handles = ["A", "B", "C", "D", "M"];
        if (!handles.includes(name)) {
          throw new Error(`argument "drag".name must be one of ${handles.join(", ")}, got ${JSON.stringify(drag.name)}`);
        }
        const point = readPoint(drag.point, 'argument "drag.point"');
        const next = C.movePoint(s, name, point);
        if (next === s) {
          throw new Error(`the core refused a drag of ${name} to ${JSON.stringify(point)} from this position`);
        }
        const after = reading(C, next);
        if (!after.finite) {
          throw new Error(`dragging ${name} there leaves parallels through M that do not meet, so there is no small parallelogram`);
        }
        const effectivePoint = name === "M" ? after.points.M : pt(next[name as keyof Pick<State, "A" | "B" | "C" | "D">]);
        return {
          handle: name,
          requestedPoint: pt(point),
          effectivePoint,
          coef: { before: r.coef, after: after.coef },
          k: { before: r.k, after: after.k },
          corners: {
            before: r.parallelogram,
            after: after.parallelogram,
          },
          pointsAfter: after.points,
          landedAfter: after.landed,
          noDrawAfter: after.noDraw,
          slideEnabledAfter: after.slideEnabled,
          insideMAfter: after.insideM,
          slideCleared: next.slide === null,
          exploredAfter: next.explored,
          descriptionAfter: after.description,
          result: after.result,
          note: DRAG_NOTE + qualificationNote(after) + NO_GAME,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Homotheties In Para state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error(
      "saved Two Homotheties In Para position must be an object with saved A, B, C, D points " +
      "and coef (the page's Track.state shape), got " + JSON.stringify(state),
    );
  }
  const C = core();
  const A = readPoint(state.A, "saved A");
  const B = readPoint(state.B, "saved B");
  const Cc = readPoint(state.C, "saved C");
  const D = readPoint(state.D, "saved D");
  validateParallelogram(C, A, B, Cc, D, "saved position");

  let coef: number;
  if (state.coef !== undefined && state.coef !== null) {
    if (typeof state.coef === "boolean") {
      throw new Error(`saved position "coef" must be a finite number, got ${JSON.stringify(state.coef)}`);
    }
    coef = Number(state.coef);
    if (!Number.isFinite(coef)) {
      throw new Error(`saved position "coef" must be a finite number, got ${JSON.stringify(state.coef)}`);
    }
  } else if (state.M !== undefined && state.M !== null) {
    const savedM = readPoint(state.M, "saved M");
    coef = C.coefOnLine(savedM, B, D);
    if (!Number.isFinite(coef)) {
      throw new Error('saved position "coef" is missing and saved M does not project onto line BD');
    }
  } else {
    throw new Error('saved position is missing "coef" (and no saved M to derive it from)');
  }

  let showNames = false;
  if (state.showNames !== undefined && state.showNames !== null) {
    if (typeof state.showNames !== "boolean") {
      throw new Error(`saved position "showNames" must be true or false, got ${JSON.stringify(state.showNames)}`);
    }
    showNames = state.showNames;
  }

  let s: State = {
    A, B, C: Cc, D, coef, showNames, slide: null,
    explored: typeof state.explored === "boolean" ? state.explored : false,
  };

  // The page saves only the slide's t and done; rebuild the slide from those.
  const savedSlide = state.slide ?? null;
  let slideRebuilt = false;
  if (savedSlide !== null) {
    if (!isPlain(savedSlide)) {
      throw new Error(`saved position "slide" must be null or an object with t and done, got ${JSON.stringify(savedSlide)}`);
    }
    if (savedSlide.done !== undefined && typeof savedSlide.done !== "boolean") {
      throw new Error(`saved position "slide.done" must be true or false, got ${JSON.stringify(savedSlide.done)}`);
    }
    let savedT: number | null = null;
    if (savedSlide.t !== undefined && savedSlide.t !== null) {
      if (typeof savedSlide.t === "boolean") {
        throw new Error(`saved position "slide.t" must be a number between 0 and 1, got ${JSON.stringify(savedSlide.t)}`);
      }
      savedT = Number(savedSlide.t);
      if (!Number.isFinite(savedT) || savedT < 0 || savedT > 1) {
        throw new Error(`saved position "slide.t" must be a number between 0 and 1, got ${JSON.stringify(savedSlide.t)}`);
      }
    }
    const started = C.startSlide(s);
    if (started !== s && started.slide) {
      slideRebuilt = true;
      if (savedSlide.done === true) {
        s = C.slideFinish(started);
      } else if (savedT !== null) {
        s = { ...started, explored: true, slide: { ...started.slide, t: savedT } };
      } else {
        s = { ...started, explored: true };
      }
    }
  }

  const r = reading(C, s);
  if (!r.finite) {
    throw new Error(
      "saved position is malformed for this core: A, B, C and D form a parallelogram, but the parallels " +
      "through M do not meet AD and CD, so N and P cannot be rebuilt",
    );
  }

  const matchesSaved = (raw: unknown, rebuilt: Pt | null): boolean | null => {
    if (raw === undefined || raw === null || !rebuilt) return null;
    try {
      const p = readPoint(raw, "saved derived point");
      return close(p.x, rebuilt.x, C.WIDTH) && close(p.y, rebuilt.y, C.HEIGHT);
    } catch {
      return false;
    }
  };
  const rebuiltM = pt(C.compute(s).M);
  const rebuiltN = r.points.N as Pt | null;
  const rebuiltP = r.points.P as Pt | null;
  const rebuiltU = r.landed?.U ?? null;

  return {
    ...state,
    stateVersion,
    saved: {
      A: pt(A), B: pt(B), C: pt(Cc), D: pt(D),
      coef: r6(coef), showNames,
      noDraw: typeof state.noDraw === "boolean" ? state.noDraw : null,
      slide: savedSlide,
      landedU: pt(state.landedU as Pt) ?? null,
    },
    valid: true,
    coef: r.coef,
    k: r.k,
    homothetyFactor: r.k,
    points: r.points,
    parallelogram: r.parallelogram,
    homothetyAtD: r.homothetyAtD,
    homothetyAtA: r.homothetyAtA,
    landed: r.landed,
    parameterChecks: r.parameterChecks,
    sideRatios: r.sideRatios,
    parallels: r.parallels,
    areas: r.areas,
    smallParallelogram: r.smallParallelogram,
    finite: r.finite,
    insideM: r.insideM,
    noDraw: r.noDraw,
    slideEnabled: r.slideEnabled,
    slideSteps: r.slideSteps,
    slide: r.slid,
    savedSlide,
    slideRebuilt,
    showNames: r.showNames,
    explored: r.explored,
    savedDerivedMatchesCore: {
      M: matchesSaved(state.M, rebuiltM),
      N: matchesSaved(state.N, rebuiltN),
      P: matchesSaved(state.P, rebuiltP),
      landedU: matchesSaved(state.landedU, rebuiltU as Pt | null),
    },
    savedNoDrawMatchesCore: typeof state.noDraw === "boolean" ? state.noDraw === r.noDraw : null,
    description: r.description,
    result: r.result,
    note:
      "Track.state saved the corners A, B, C, D, the computed M, N, P, landedU, coef, showNames, noDraw and the slide's t/done (not explored); " +
      "the core rebuilds M, N, P and landed U from the corners and coef, and the slide is rebuilt from the saved t/done where present. " +
      `Here coef = ${r.coef} and k = ${r.k}: the homothety at D holds=${r.homothetyAtD.holds}, at A holds=${r.homothetyAtA?.holds}, ` +
      `landed U is at parameter ${r.landed?.uParamFromAtoC} from A to C (on the segment: ${r.landed?.uOnSegmentAC}), ` +
      `and the small area is ${r.areas.ratio} of the big one against k^2 = ${r.areas.expectedRatioK2}. ` +
      HOMOTHETY_NOTE + qualificationNote(r) + NO_GAME,
  };
}
