/*
 * run_game_logic actions and saved-position reader for Two Touching Circles
 * (Bogomolny's applet TwoTouchingCircles).
 *
 * The real core is two-touching-circles/two-touching-circles-core.js, copied
 * into src/generated/cores/ at build time; every number below is measured by
 * it. Coordinates are board units of the page's 450 x 400 SVG, with y down.
 *
 * Two circles have centres P and Q and touch at A, on the line of centres
 * between them. A line through A meets the first circle again at B and the
 * second again at C, and the claim is BP || CQ. The proof on the page: PA =
 * PB and QA = QC are radii, so triangles BAP and CAQ are isosceles; the
 * angles BAP and CAQ at A are vertical angles, so the base angles ABP and
 * ACQ are equal alternate interior angles for the transversal BC, which
 * makes BP parallel to CQ. The same fact in one step: the homothety about A
 * with ratio -QA/PA flips P to Q and B to C, and a flip and resize sends a
 * line to a parallel line. The two flattened turns of the cross line still
 * obey the claim: along the line of centres both joins lie on that line,
 * and along the common tangent B = C = A and the joins are PA and QA.
 *
 * The core's start() is the builder used here: it clamps P, Q and aim onto
 * the board, keeps an explicit A as given (so an action can pose A off the
 * line of centres, where the claim can fail; the page's own drag of A
 * projects it back onto line PQ), and derives coefA from A when A is given,
 * or places A by coefA*P + (1-coefA)*Q when only coef is given. This is an
 * illustration with no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  P: Pt; Q: Pt; A: Pt; aim: Pt;
  coef: number;
  showNames: boolean; showStatement: boolean; showHint: boolean;
  moves: number; explored: boolean;
};
type StartOptions = {
  P?: Pt; Q?: Pt; A?: Pt; aim?: Pt; coef?: number;
  showNames?: boolean; showStatement?: boolean; showHint?: boolean;
};
type Angles = {
  BAP: number; CAQ: number; ABP: number; ACQ: number; BPA: number; CQA: number;
};
type Computed = {
  P: Pt; Q: Pt; A: Pt; aim: Pt;
  r1: number; r2: number;
  between: boolean; onCentreLine: boolean;
  valid: boolean; reason: string | null;
  B: Pt | null; C: Pt | null; u?: Pt;
  cross: number | null; parallel: boolean | null;
  angles: Angles | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; NO_DRAW_R: number;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  touchFor(coef: number, P: Pt, Q: Pt): Pt;
  coefFor(A: Pt, P: Pt, Q: Pt): number | null;
  start(options?: StartOptions): State;
  move(state: State, m: { type: "point"; name: string; point: Pt }): State | null;
  compute(state: State): Computed;
  centreSegment(state: State): [Pt, Pt] | null;
  position(state: State): unknown;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["two-touching-circles"].TwoTouchingCirclesCore as unknown as Core;

const OPTION_KEYS = ["showNames", "showStatement", "showHint"] as const;
/** How far from A the sweep places its aiming point (before board clamping). */
const AIM_DISTANCE = 130;
const DEMO =
  "This is an illustration, so there is no win or loss; the tracker records it once explored.";

const round = (v: number, digits = 6): number =>
  (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const deg = (radians: number): number => round((radians * 180) / Math.PI);

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`${label} is required: give it as [x, y] or { "x": ..., "y": ... }`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (typeof raw === "object") {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readFinite(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

function readBoolean(raw: unknown, label: string): boolean {
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

function readCount(args: Json): number {
  const raw = args.count;
  if (raw === undefined || raw === null) return 12;
  if (typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`argument "count" must be an integer between 1 and 72, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 72) {
    throw new Error(`argument "count" must be an integer between 1 and 72, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/**
 * Start at the applet's opening picture and lay in the given points, coef
 * and switches through the core's own start(). Centres and aim come back
 * clamped onto the 450 x 400 board; an explicit A is kept as given and
 * takes its coefA from the core.
 */
function buildState(C: Core, args: Json): { s: State; coefRequested: number | null } {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with P, Q, A, aim, coef and switches");
  }
  const seed = C.start({});
  const options: StartOptions = {};
  for (const name of ["P", "Q", "A", "aim"] as const) {
    const raw = args[name];
    if (raw !== undefined && raw !== null) {
      options[name] = readPoint(raw, `argument "${name}"`, seed[name]);
    }
  }
  let coefRequested: number | null = null;
  if (args.coef !== undefined && args.coef !== null) {
    coefRequested = readFinite(args.coef, 'argument "coef"');
    options.coef = coefRequested;
  }
  for (const key of OPTION_KEYS) {
    if (args[key] !== undefined && args[key] !== null) {
      options[key] = readBoolean(args[key], `argument "${key}"`);
    }
  }
  return { s: C.start(options), coefRequested };
}

/** One compute() call on a built state, shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const pq = C.dist(s.P, s.Q);
  const pb = g.B ? C.dist(g.B, s.P) : null;
  const qc = g.C ? C.dist(g.C, s.Q) : null;
  const normalized =
    g.cross !== null && pb !== null && qc !== null && pb > 0 && qc > 0
      ? sig(g.cross / (pb * qc))
      : null;
  const anglesDegrees = g.angles
    ? {
        BAP: deg(g.angles.BAP), CAQ: deg(g.angles.CAQ),
        ABP: deg(g.angles.ABP), ACQ: deg(g.angles.ACQ),
        BPA: deg(g.angles.BPA), CQA: deg(g.angles.CQA),
      }
    : null;
  const diff = (x: number, y: number): number | null => sig(deg(x - y));
  const angleDifferencesDegrees = g.angles
    ? {
        BAPminusCAQ: diff(g.angles.BAP, g.angles.CAQ),
        ABPminusACQ: diff(g.angles.ABP, g.angles.ACQ),
        BPAminusCQA: diff(g.angles.BPA, g.angles.CQA),
      }
    : null;
  const close = (x: number, y: number): boolean | null =>
    g.angles ? Math.abs(deg(x - y)) < 1e-4 : null;
  let homothety: { ratio: number | null; residual: number | null; holds: boolean | null } =
    { ratio: null, residual: null, holds: null };
  if (g.B && g.C && g.r1 > 0) {
    const k = -g.r2 / g.r1;
    const imageOfB = C.add(s.A, C.mul(C.sub(g.B, s.A), k));
    const residual = C.dist(g.C, imageOfB);
    homothety = { ratio: round(k, 9), residual: sig(residual), holds: residual < 1e-7 };
  }
  const seg = C.centreSegment(s);
  const bEqualsA = g.B ? C.dist(g.B, s.A) < 1e-9 : null;
  const cEqualsA = g.C ? C.dist(g.C, s.A) < 1e-9 : null;
  return {
    centres: { P: pt(s.P), Q: pt(s.Q) },
    touchingPoint: pt(s.A),
    aimingPoint: pt(s.aim),
    coef: round(s.coef, 9),
    radii: {
      PA: round(g.r1),
      QA: round(g.r2),
      PQ: round(pq),
      PB: pb === null ? null : round(pb),
      QC: qc === null ? null : round(qc),
      PAsumQA: round(g.r1 + g.r2),
      absQAMinusPA: round(Math.abs(g.r2 - g.r1)),
    },
    valid: g.valid,
    reason: g.reason,
    between: g.between,
    onCentreLine: g.onCentreLine,
    distanceFromAToCentreLine: sig(C.distanceToLine(s.A, s.P, s.Q)),
    B: pt(g.B),
    C: pt(g.C),
    parallel: g.parallel,
    cross: sig(g.cross),
    normalizedCross: normalized,
    anglesDegrees,
    angleDifferencesDegrees,
    angleChecks: g.angles
      ? {
          verticalAnglesEqual: close(g.angles.BAP, g.angles.CAQ),
          baseAnglesEqual: close(g.angles.ABP, g.angles.ACQ),
          apexAnglesEqual: close(g.angles.BPA, g.angles.CQA),
        }
      : null,
    radiiResiduals:
      pb === null || qc === null
        ? null
        : { PAminusPB: sig(g.r1 - pb), QAminusQC: sig(g.r2 - qc) },
    homothety,
    lineThroughA: {
      directionDegrees: g.u ? round((Math.atan2(g.u.y, g.u.x) * 180) / Math.PI) : null,
      isCentreLine: g.valid && pq > 1e-12 && C.distanceToLine(s.aim, s.P, s.Q) < 1e-9,
      isCommonTangent: bEqualsA === true && cEqualsA === true,
      bEqualsA,
      cEqualsA,
    },
    centreSegment: seg ? { from: pt(seg[0]), to: pt(seg[1]) } : null,
    switches: {
      showNames: s.showNames,
      showStatement: s.showStatement,
      showHint: s.showHint,
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

function noteFor(C: Core, r: Reading): string {
  if (!r.valid) {
    return (
      (r.reason === "aim"
        ? "The aiming point sits on A, so the line through A has no direction and the core draws no B or C. "
        : `A radius is under ${C.NO_DRAW_R} board units (PA=${r.radii.PA}, QA=${r.radii.QA}), so the core draws no B or C. `) +
      "Move A away from both centres and the aiming point away from A. " + DEMO
    );
  }
  const a = r.anglesDegrees!;
  let out =
    `The radii pairs are PA=${r.radii.PA}, PB=${r.radii.PB} and QA=${r.radii.QA}, QC=${r.radii.QC}, ` +
    `with B=(${r.B!.x}, ${r.B!.y}) and C=(${r.C!.x}, ${r.C!.y}). `;
  if (r.parallel) {
    out +=
      `BP is parallel to CQ (normalized cross ${r.normalizedCross}): the vertical angles ` +
      `BAP=${a.BAP}° and CAQ=${a.CAQ}° are equal, so the base angles ABP=${a.ABP}° and ACQ=${a.ACQ}° ` +
      `are equal alternate interior angles for the transversal BC. `;
    if (r.between) {
      out +=
        `A lies between P and Q, so PQ=${r.radii.PQ} = PA+QA=${r.radii.PAsumQA} and the circles ` +
        `touch externally at A only. `;
    } else if (r.onCentreLine) {
      out +=
        `A is on the line of centres extended but outside segment PQ, so PQ=${r.radii.PQ} = ` +
        `|QA-PA|=${r.radii.absQAMinusPA}: one circle lies inside the other and they overlap ` +
        `instead of just touching, yet BP and CQ are still parallel. `;
    }
    if (r.lineThroughA.isCommonTangent) {
      out +=
        "Here the line through A is the common tangent at A: B=C=A, the two triangles are flat, " +
        "and the joins are PA and QA, the same line. ";
    } else if (r.lineThroughA.isCentreLine) {
      out +=
        "Here the line through A is the line of centres itself: B and C are the points opposite " +
        "A on their circles, both joins lie on that line, and the triangles are flat, but the " +
        "claim still holds. ";
    }
    if (r.homothety.ratio !== null) {
      out +=
        `Equivalently, the homothety about A with ratio ${r.homothety.ratio} (-QA/PA) sends B to C ` +
        `(residual ${r.homothety.residual}). `;
    }
  } else {
    out +=
      `BP is not parallel to CQ here (normalized cross ${r.normalizedCross}): A is ` +
      `${r.distanceFromAToCentreLine} board units off the line of centres PQ. The claim needs A ` +
      `on that line; the page's drag of A keeps it there, so this off-line picture can be posed ` +
      `with an explicit A here but not dragged to on the page. `;
  }
  return out + DEMO;
}

export function actions(): GameActions {
  return {
    parallel_joins: {
      describe:
        "For centres P and Q, touching point A and aiming point aim (each [x, y] or {x, y} in the page's 450 x 400 board, y down; omit any for the opening picture, or give coef instead of A), run the real core and report the radii PA, QA, PB and QC, the second meets B and C, all six angles in degrees with their differences, the cross product and normalized cross of BP and CQ, whether BP is parallel to CQ, and the centre segment the page draws. The claim is BP || CQ when A lies on the line of centres: PA = PB and QA = QC, the vertical angles BAP and CAQ are equal, so the base angles ABP and ACQ are equal alternate interior angles; A off that line can break the claim, and a radius under 1.5 board units draws no B or C.",
      args: '{"P":[90,200],"Q":[270,200],"A":[144,200],"aim":[430,20]}',
      run: (args) => {
        const C = core();
        const { s, coefRequested } = buildState(C, args);
        const r = reading(C, s);
        return {
          ...r,
          options: {
            requestedCoef: coefRequested,
            showNames: s.showNames,
            showStatement: s.showStatement,
            showHint: s.showHint,
          },
          note: noteFor(C, r),
        };
      },
    },

    line_sweep: {
      describe:
        "For centres P and Q and touching point A (arguments as in parallel_joins, aim ignored in favour of the sweep; count turns the line through A through that many equal steps over a full turn, 1 to 72, default 12, all angles measured relative to the line of centres), run the real core for every turn and report each turn's requested and effective relative angle, B, C and parallel verdict, with a summary count of drawable and parallel turns. Rotating the line — including the centre line itself and the common tangent, where the triangles flatten — never breaks BP || CQ as long as A lies on the line of centres, while A off that line can fail on some turns.",
      args: '{"P":[90,200],"Q":[270,200],"A":[144,200],"count":12}',
      run: (args) => {
        const C = core();
        const { s: s0, coefRequested } = buildState(C, args);
        const count = readCount(args);
        const pqVec = C.sub(s0.Q, s0.P);
        const pqLen = C.dist(s0.P, s0.Q);
        const base = Math.atan2(pqVec.y, pqVec.x);
        const turns: unknown[] = [];
        let validTurns = 0;
        let parallelTurns = 0;
        for (let i = 0; i < count; i++) {
          const requested = (i * 360) / count;
          const rad = base + (i * 2 * Math.PI) / count;
          const aimRaw = {
            x: s0.A.x + AIM_DISTANCE * Math.cos(rad),
            y: s0.A.y + AIM_DISTANCE * Math.sin(rad),
          };
          const moved = C.move(s0, { type: "point", name: "aim", point: aimRaw });
          if (!moved) throw new Error("the core refused an aiming point on its own board");
          const g = C.compute(moved);
          const pb = g.B ? C.dist(g.B, moved.P) : null;
          const qc = g.C ? C.dist(g.C, moved.Q) : null;
          let effective: number | null = null;
          if (g.u && pqLen > 1e-12) {
            let d = (Math.atan2(C.cross(pqVec, g.u), C.dot(pqVec, g.u)) * 180) / Math.PI;
            if (d < 0) d += 360;
            effective = round(d);
          }
          if (g.valid) validTurns++;
          if (g.parallel === true) parallelTurns++;
          turns.push({
            requestedRelativeDegrees: round(requested),
            effectiveRelativeDegrees: effective,
            valid: g.valid,
            reason: g.reason,
            parallel: g.parallel,
            B: pt(g.B),
            C: pt(g.C),
            onCentreLine: g.valid && pqLen > 1e-12 && C.distanceToLine(moved.aim, moved.P, moved.Q) < 1e-9,
            bEqualsA: g.B ? C.dist(g.B, s0.A) < 1e-9 : null,
            cEqualsA: g.C ? C.dist(g.C, s0.A) < 1e-9 : null,
            normalizedCross:
              g.cross !== null && pb !== null && qc !== null && pb > 0 && qc > 0
                ? sig(g.cross / (pb * qc))
                : null,
          });
        }
        const r = reading(C, s0);
        const summary = {
          turnsRequested: count,
          validTurns,
          parallelTurns,
          invalidTurns: count - validTurns,
          allValidTurnsParallel: validTurns > 0 && parallelTurns === validTurns,
        };
        let note: string;
        if (validTurns === 0) {
          note =
            `No turn could be drawn (${r.reason === "tiny" ? `a radius is under ${C.NO_DRAW_R} board units` : "no usable direction from A"}; ` +
            `PA=${r.radii.PA}, QA=${r.radii.QA}), so there is no B or C to check on any turn. `;
        } else if (!r.onCentreLine) {
          note =
            `A is ${r.distanceFromAToCentreLine} board units off the line of centres PQ, so the claim need not hold: ` +
            `${parallelTurns} of ${validTurns} drawable turns give BP parallel to CQ. `;
        } else {
          note =
            `Every drawable turn gives BP parallel to CQ (${parallelTurns} of ${validTurns}): turning the line ` +
            `through A never breaks the claim while A lies on the line of centres. `;
        }
        const turnList = turns as Array<{
          onCentreLine: boolean; bEqualsA: boolean | null; cEqualsA: boolean | null;
        }>;
        if (turnList.some((t) => t.onCentreLine)) {
          note +=
            "At the centre-line turn(s) B and C are the points opposite A on their circles and both joins lie on that same line. ";
        }
        if (turnList.some((t) => t.bEqualsA === true && t.cEqualsA === true)) {
          note +=
            "At the common-tangent turn(s) B=C=A and the joins are PA and QA, again the same line. ";
        }
        note +=
          "Turns 180 degrees apart are the same line seen from the opposite side, so B and C repeat; " +
          "effective angles are the ones the core used after clamping the aiming point onto the board. " + DEMO;
        return {
          centres: r.centres,
          touchingPoint: r.touchingPoint,
          coef: r.coef,
          requestedCoef: coefRequested,
          radii: r.radii,
          between: r.between,
          onCentreLine: r.onCentreLine,
          distanceFromAToCentreLine: r.distanceFromAToCentreLine,
          turns,
          summary,
          note,
        };
      },
    },
  };
}

/** Echo the saved fields, then re-read the picture with the same core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Touching Circles state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      "saved Two Touching Circles position must be an object with P, Q, A and aim points",
    );
  }
  const C = core();
  const P = readPoint(state.P, "saved P");
  const Q = readPoint(state.Q, "saved Q");
  const A = readPoint(state.A, "saved A");
  const aim = readPoint(state.aim, "saved aim");
  const options: StartOptions = { P, Q, A, aim };
  let savedCoef: number | null = null;
  if (state.coef !== undefined) {
    savedCoef = readFinite(state.coef, 'saved "coef"');
    options.coef = savedCoef;
  }
  for (const key of OPTION_KEYS) {
    if (state[key] !== undefined) options[key] = readBoolean(state[key], `saved "${key}"`);
  }
  let moves = 0;
  if (state.moves !== undefined) {
    moves = readFinite(state.moves, 'saved "moves"');
    if (!Number.isInteger(moves) || moves < 0) {
      throw new Error(`saved "moves" must be a non-negative integer, got ${JSON.stringify(state.moves)}`);
    }
  }
  let explored = false;
  if (state.explored !== undefined) {
    explored = readBoolean(state.explored, 'saved "explored"');
  }
  const built = C.start(options);
  const s: State = { ...built, moves, explored };
  const derivedCoef = C.coefFor(A, P, Q);
  const coefMatchesSaved =
    savedCoef === null || derivedCoef === null
      ? null
      : Math.abs(savedCoef - derivedCoef) < 1e-6;
  const r = reading(C, s);
  const saved = { P: pt(P), Q: pt(Q), A: pt(A), aim: pt(aim) };
  return {
    ...state,
    stateVersion,
    P: saved.P,
    Q: saved.Q,
    A: saved.A,
    aim: saved.aim,
    saved,
    savedCoef: savedCoef === null ? null : round(savedCoef, 9),
    coefMatchesSaved,
    ...r,
    note:
      "Track.state saved the whole core state (P, Q, A, aim, coef, the three switches, moves and explored); " +
      "it is rebuilt here with the same core (start takes coefA from the saved A, then compute). " +
      (coefMatchesSaved === false
        ? `The saved coef ${savedCoef} disagrees with the saved A (the core derives ${derivedCoef === null ? null : round(derivedCoef, 9)} from A), so the reading follows the points. `
        : "") +
      noteFor(C, r),
  };
}
