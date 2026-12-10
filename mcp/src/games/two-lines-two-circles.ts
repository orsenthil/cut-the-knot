/*
 * run_game_logic actions and saved-position reader for Two Lines Two Circles.
 *
 * The real core is two-lines-two-circles/two-lines-two-circles-core.js, copied
 * into src/generated/cores/ at build time; every point and distance below is
 * measured by it. Coordinates are board units of the page's 560 x 400 SVG,
 * with y down.
 *
 * Two solid circles meet at X and Y: C(E) through X, Y and R, and C(F) through
 * X, Y and P. The line through P and E meets C(F) again at Q, and the line
 * through R and F meets C(E) again at S. The two dashed circles are the
 * circumcircles of PRQ and PRS; the page calls the picture "finished" (the
 * core's result is "done") when their centres are less than 0.6 units apart,
 * i.e. when P, Q, R and S are (within that tolerance) concyclic. Then, by the
 * 2009 USA Mathematical Olympiad theorem on the page, the common centre O
 * lies on line XY, and PQ and RS are two altitudes of triangle EFO meeting at
 * its orthocentre H, the radical centre of the three circles. This is a demo
 * illustration with nothing to win or lose. See _shared.ts for the module
 * shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Mode = "movePoints" | "adjustCircles";
type Name = "X" | "Y" | "P" | "R";
type Circle = { c: Pt; r: number };
type State = {
  X: Pt; Y: Pt; P: Pt; R: Pt;
  mode: Mode; showNames: boolean; showHint: boolean; moves: number;
};
type Geom = {
  valid: boolean; reason: string | null;
  X?: Pt; Y?: Pt; P?: Pt; R?: Pt; Q?: Pt; S?: Pt; E?: Pt; F?: Pt;
  circleE?: Circle; circleF?: Circle; circlePRQ?: Circle; circlePRS?: Circle;
  U?: Pt | null; V?: Pt | null; W?: Pt | null; H?: Pt | null; O?: Pt;
  centreDistance?: number; finished?: boolean;
};
type Core = {
  VIEW: { width: number; height: number };
  MARGIN: number; MIN_SEP: number; FINISH_EPS: number;
  MODES: string[]; OPTION_KEYS: string[];
  start(options?: {
    X?: Pt; Y?: Pt; P?: Pt; R?: Pt;
    mode?: string; showNames?: boolean; showHint?: boolean;
  }): State;
  movePoint(s: State, name: string, point: Pt): State;
  compute(s: State): Geom;
  result(s: State): string | null;
  describe(g: Geom, s: State): string;
  distToLineXY(p: Pt, X: Pt, Y: Pt): number;
  dist(p: Pt, q: Pt): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoLinesTwoCirclesCore: Core }>)[
    "two-lines-two-circles"
  ].TwoLinesTwoCirclesCore;

const NAMES: Name[] = ["X", "Y", "P", "R"];
const NO_WIN =
  "This is a demo illustration with nothing to win or lose: the core reports \"done\" only when the two dashed circles coalesce within the page's 0.6-unit tolerance, which the tracker records as explored, not as a win.";
const TOLERANCE_NOTE =
  "That 0.6-unit finished test is a screen tolerance, not exact geometry: at a declared coincidence S can still be up to about 1.2 units off the PRQ circle (twice the centre distance), and O up to about a centre distance from line XY. Exact coincidence is the case of the theorem.";

const round = (v: number, digits = 6): number | null =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x) ?? 0, y: round(p.y) ?? 0 } : null;
const circleView = (circ: Circle | undefined): { centre: Pt | null; radius: number | null } => ({
  centre: pt(circ?.c),
  radius: circ ? round(circ.r) : null,
});

/** One coordinate: a finite number (or numeric string), never null/boolean. */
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
    throw new Error(`${label} is required and must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readMode(raw: unknown, label: string): Mode {
  if (raw === undefined || raw === null) return "movePoints";
  if (raw === "movePoints" || raw === "adjustCircles") return raw;
  throw new Error(`${label} must be "movePoints" or "adjustCircles", got ${JSON.stringify(raw)}`);
}

function readBool(raw: unknown, label: string): boolean {
  if (raw === undefined || raw === null) return false;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be a boolean, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * The page's starting diagram with any given points replaced (the core's
 * start() clamps every point to the 560 x 400 board and rounds it, exactly
 * as a drag on the page does). Omitted points keep the opening picture.
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with X, Y, P, R points and optional mode");
  }
  const seed = C.start({});
  const override = {} as Record<Name, Pt>;
  for (const name of NAMES) {
    override[name] = args[name] === undefined || args[name] === null
      ? seed[name]
      : readPoint(args[name], `argument "${name}"`, seed[name]);
  }
  return C.start({
    X: override.X, Y: override.Y, P: override.P, R: override.R,
    mode: readMode(args.mode, 'argument "mode"'),
    showNames: readBool(args.showNames, 'argument "showNames"'),
    showHint: readBool(args.showHint, 'argument "showHint"'),
  });
}

/**
 * The smaller angle (0 to 90 degrees) between the lines ab and cd, and the
 * absolute normalised dot product of their directions (0 means perpendicular).
 */
function lineAngle(a: Pt | null, b: Pt | null, c: Pt | null, d: Pt | null): number | null {
  if (!a || !b || !c || !d) return null;
  const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
  const den = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (den <= 0 || !Number.isFinite(den)) return null;
  const cos = Math.min(1, Math.max(-1, Math.abs((ux * vx + uy * vy) / den)));
  return round(Math.acos(cos) * 180 / Math.PI, 4);
}
function normDot(a: Pt | null, b: Pt | null, c: Pt | null, d: Pt | null): number | null {
  if (!a || !b || !c || !d) return null;
  const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - c.x, vy = d.y - c.y;
  const den = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (den <= 0 || !Number.isFinite(den)) return null;
  return sig(Math.abs((ux * vx + uy * vy) / den));
}

type Reading = ReturnType<typeof reading>;

/** One compute() call on a state, shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const base = {
    valid: g.valid,
    reason: g.reason,
    mode: s.mode,
    showNames: s.showNames,
    showHint: s.showHint,
    points: { X: pt(s.X), Y: pt(s.Y), P: pt(s.P), R: pt(s.R) },
    Q: null as Pt | null, S: null as Pt | null,
    E: null as Pt | null, F: null as Pt | null, O: null as Pt | null,
    H: null as Pt | null, U: null as Pt | null, V: null as Pt | null, W: null as Pt | null,
    solidCircles: {
      throughXYR: { centre: null as Pt | null, radius: null as number | null },
      throughXYP: { centre: null as Pt | null, radius: null as number | null },
    },
    dashedCircles: {
      PRQ: { centre: null as Pt | null, radius: null as number | null },
      PRS: { centre: null as Pt | null, radius: null as number | null },
    },
    centreDistance: null as number | null,
    finishToleranceUnits: C.FINISH_EPS,
    finished: false,
    result: C.result(s),
    oDistanceToXY: null as number | null,
    hDistanceToXY: null as number | null,
    chordLengths: { PQ: null as number | null, RS: null as number | null },
    radiiDifference: null as number | null,
    sDistanceOffPrqCircle: null as number | null,
    qDistanceOffPrsCircle: null as number | null,
    anglesDegrees: {
      PQtoFO: null as number | null, RStoEO: null as number | null,
      OHtoEF: null as number | null, EFtoXY: null as number | null,
    },
    perpendicularResiduals: {
      PQvsFO: null as number | null, RSvsEO: null as number | null,
      OHvsEF: null as number | null, EFvsXY: null as number | null,
    },
    powersAtH: {
      inCircleThroughXYR: null as number | null,
      inCircleThroughXYP: null as number | null,
      inDashedCircle: null as number | null,
      spread: null as number | null,
    },
    statusLine: C.describe(g, s),
  };
  if (!g.valid) return base;

  const Q = pt(g.Q), S = pt(g.S), E = pt(g.E), F = pt(g.F), O = pt(g.O);
  const H = pt(g.H), U = pt(g.U), V = pt(g.V), W = pt(g.W);
  const power = (
    p: Pt | null, circ: Circle | undefined,
  ): number | null =>
    p && circ ? round(C.dist(p, circ.c) ** 2 - circ.r ** 2) : null;
  const pE = power(H, g.circleE), pF = power(H, g.circleF), pO = power(H, g.circlePRQ);
  const spread = pE !== null && pF !== null && pO !== null
    ? round(Math.max(pE, pF, pO) - Math.min(pE, pF, pO)) : null;
  const sOff = g.circlePRQ && g.S
    ? round(Math.abs(C.dist(g.circlePRQ.c, g.S) - g.circlePRQ.r)) : null;
  const qOff = g.circlePRS && g.Q
    ? round(Math.abs(C.dist(g.circlePRS.c, g.Q) - g.circlePRS.r)) : null;

  return {
    ...base,
    Q, S, E, F, O, H, U, V, W,
    solidCircles: {
      throughXYR: circleView(g.circleE),
      throughXYP: circleView(g.circleF),
    },
    dashedCircles: {
      PRQ: circleView(g.circlePRQ),
      PRS: circleView(g.circlePRS),
    },
    centreDistance: round(g.centreDistance ?? NaN),
    finished: g.finished === true,
    oDistanceToXY: O ? round(C.distToLineXY(O, s.X, s.Y)) : null,
    hDistanceToXY: H ? round(C.distToLineXY(H, s.X, s.Y)) : null,
    chordLengths: {
      PQ: Q ? round(C.dist(s.P, Q)) : null,
      RS: S ? round(C.dist(s.R, S)) : null,
    },
    radiiDifference: g.circlePRQ && g.circlePRS
      ? round(Math.abs(g.circlePRQ.r - g.circlePRS.r)) : null,
    sDistanceOffPrqCircle: sOff,
    qDistanceOffPrsCircle: qOff,
    anglesDegrees: {
      PQtoFO: lineAngle(s.P, Q, F, O),
      RStoEO: lineAngle(s.R, S, E, O),
      OHtoEF: lineAngle(O, H, E, F),
      EFtoXY: lineAngle(E, F, s.X, s.Y),
    },
    perpendicularResiduals: {
      PQvsFO: normDot(s.P, Q, F, O),
      RSvsEO: normDot(s.R, S, E, O),
      OHvsEF: normDot(O, H, E, F),
      EFvsXY: normDot(E, F, s.X, s.Y),
    },
    powersAtH: {
      inCircleThroughXYR: pE,
      inCircleThroughXYP: pF,
      inDashedCircle: pO,
      spread,
    },
  };
}

function invalidNote(C: Core, r: Reading): string {
  const why = r.reason === "too-close"
    ? `Two of X, Y, P and R are within ${C.MIN_SEP} units of each other, and the core's guard stops the drawing there`
    : r.reason === "no-circle"
      ? "three points meant to define a circle are collinear (or coincide), so there is no circumcentre and no circle to draw"
      : r.reason === "no-second-point"
        ? "a line through a centre misses its circle or has no direction, so there is no second point Q or S"
        : "the points cannot be used";
  return `This configuration cannot be drawn: ${why}. ${NO_WIN}`;
}

function measureNote(C: Core, r: Reading): string {
  if (!r.valid) return invalidNote(C, r);
  const mag = r.finished
    ? `The dashed centres are ${r.centreDistance} units apart, below the ${C.FINISH_EPS}-unit finished tolerance, so the page treats the two dashed circles as one and P, Q, R, S as concyclic. ` +
      `S is ${r.sDistanceOffPrqCircle} units off the PRQ circle and the common centre O is ${r.oDistanceToXY} units from line XY. ` + TOLERANCE_NOTE + " "
    : `The dashed centres are ${r.centreDistance} units apart, above the ${C.FINISH_EPS}-unit finished tolerance, so the dashed circles have not coalesced yet. ` +
      `S is ${r.sDistanceOffPrqCircle} units off the PRQ circle (the page's bound is twice the centre distance, ${r.centreDistance === null ? "?" : round(2 * r.centreDistance)}), and O is ${r.oDistanceToXY} units from line XY. `;
  return (
    mag +
    `Line EF always makes ${r.anglesDegrees.EFtoXY} degrees with XY (E and F lie on the perpendicular bisector of XY), while the chords PQ and RS make ` +
    `${r.anglesDegrees.PQtoFO} and ${r.anglesDegrees.RStoEO} degrees with FO and EO; the chords reach 90 degrees against FO and EO only at an exact coalescence. ${NO_WIN}`
  );
}

function coalescenceNote(C: Core, r: Reading): string {
  if (!r.valid) return invalidNote(C, r);
  if (!r.finished) {
    return (
      `Not coalesced: the dashed centres are ${r.centreDistance} units apart (finished needs less than ${C.FINISH_EPS}). ` +
      `The altitude statements are exact-coincidence statements, so here PQ makes ${r.anglesDegrees.PQtoFO} degrees with FO and RS makes ${r.anglesDegrees.RStoEO} degrees with EO, ` +
      `and the powers of H in the three circles spread by ${r.powersAtH.spread}; none of that contradicts the theorem, it just says the common centre does not exist yet. ${NO_WIN}`
    );
  }
  return (
    `Coalesced within tolerance: the dashed centres are ${r.centreDistance} units apart (finished needs less than ${C.FINISH_EPS}), with radii differing by ${r.radiiDifference}. ` +
    `PQ makes ${r.anglesDegrees.PQtoFO} degrees with FO and RS makes ${r.anglesDegrees.RStoEO} degrees with EO — the two altitudes of triangle EFO — and OH makes ${r.anglesDegrees.OHtoEF} degrees with EF, the third altitude at the orthocentre H. ` +
    `H has powers ${r.powersAtH.inCircleThroughXYR}, ${r.powersAtH.inCircleThroughXYP} and ${r.powersAtH.inDashedCircle} in the three circles (spread ${r.powersAtH.spread}), so H is the radical centre and lies ${r.hDistanceToXY} units from XY. ` +
    `The common centre O is ${r.oDistanceToXY} units from line XY, as the olympiad theorem promises. ${TOLERANCE_NOTE} ${NO_WIN}`
  );
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Measure one Two Lines Two Circles diagram with the real core. Give X, Y, P and R as [x, y] or { x, y } in the page's 560 x 400 board (y down), omit a point for the opening picture, and optionally set mode to \"movePoints\" (default) or \"adjustCircles\". Returns the solid centres E and F and their circles, the second points Q and S, both dashed circles (PRQ and PRS) with their centres, the distance between the dashed centres against the 0.6-unit finished tolerance, whether it is finished and the core result, the distance from O to line XY, the chord lengths PQ and RS, how far S and Q sit off the other dashed circle, and the angle EF makes with XY. An undrawable configuration (points closer than 2 units, or a collinear triple) is reported with the core's reason instead of failing.",
      args: '{"X":[280,240],"Y":[305,320],"P":[168,280],"R":[308,160]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return { ...r, note: measureNote(C, r) };
      },
    },

    drag_point: {
      describe:
        "Drag one point of the diagram the way the page does, then measure the result. Give which (\"X\", \"Y\", \"P\" or \"R\") and to ([x, y] or { x, y }); the other points and mode are as in measure, defaulting to the opening picture in \"movePoints\" mode. In \"movePoints\" mode P and R are projected radially onto their fixed solid circles (X and Y are always free), and in \"adjustCircles\" mode P and R move freely and their circles follow; every landing is clamped to the board. Returns the requested target, where the point actually landed, the full before and after readings, and the change in the dashed-centre distance. Dragging P by default from the opening picture towards [238, 235] lands near [238.1, 225.8] and brings the centres from about 138.3 to about 28.0 units apart.",
      args: '{"which":"P","to":[238,235]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        if (typeof args.which !== "string" || !(NAMES as string[]).includes(args.which)) {
          throw new Error(`argument "which" must be one of "X", "Y", "P" or "R", got ${JSON.stringify(args.which)}`);
        }
        const which = args.which as Name;
        const target = readPoint(args.to, 'argument "to"');
        const before = reading(C, s);
        const afterState = C.movePoint(s, which, target);
        const after = reading(C, afterState);
        const landed = pt(afterState[which]);
        const change = before.centreDistance !== null && after.centreDistance !== null
          ? round(after.centreDistance - before.centreDistance) : null;
        const modeNote = s.mode === "movePoints" && (which === "P" || which === "R")
          ? `In "movePoints" mode ${which} was projected radially onto its fixed solid circle, then clamped to the board, so it lands at ${landed ? `(${landed.x}, ${landed.y})` : "an unreadable point"} rather than at the requested target (${target.x}, ${target.y}).`
          : s.mode === "adjustCircles" && (which === "P" || which === "R")
            ? `In "adjustCircles" mode ${which} moves freely and its solid circle follows it.`
            : `${which} is always free, and moving it reshapes both solid circles.`;
        const note = !after.valid
          ? `${modeNote} After the drag the diagram cannot be drawn: ${invalidNote(C, after)}`
          : `${modeNote} The dashed centres moved from ${before.centreDistance} to ${after.centreDistance} units apart (change ${change}); finished needs less than ${C.FINISH_EPS}. ${NO_WIN}`;
        return {
          which,
          requestedTarget: pt(target),
          landedPoint: landed,
          mode: s.mode,
          before,
          after,
          centreDistanceChange: change,
          note,
        };
      },
    },

    coalescence_check: {
      describe:
        "Check the olympiad theorem on one diagram, the same points and mode arguments as in measure. When the two dashed circles have coalesced (centres closer than the 0.6-unit tolerance) it reports the hint points U, V, W and H, the angles PQ makes with FO, RS with EO and OH with EF (90 degrees is perpendicular: the two altitudes of triangle EFO and the third altitude to the orthocentre H), the powers of H in the solid and dashed circles and their spread, the distance of H and of the common centre O from line XY, and the radii difference. The example is a coalescence for the opening X and Y, with centres about 0.001 units apart and O about 0.0004 units from XY — near-exact, illustrating the tolerance rather than proving equality. Before coalescence the same angles and powers are reported as they are, since the altitude and radical-centre statements belong to the exact-coincidence case.",
      args: '{"X":[280,240],"Y":[305,320],"P":[224.29,227.03],"R":[337.15,132.2]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return {
          valid: r.valid,
          reason: r.reason,
          finished: r.finished,
          result: r.result,
          centreDistance: r.centreDistance,
          finishToleranceUnits: r.finishToleranceUnits,
          points: r.points,
          Q: r.Q, S: r.S,
          centres: { E: r.E, F: r.F, dashedPRQ: r.dashedCircles.PRQ.centre, dashedPRS: r.dashedCircles.PRS.centre, O: r.O },
          solidCircles: r.solidCircles,
          dashedCircles: r.dashedCircles,
          hintPoints: { U: r.U, V: r.V, W: r.W, H: r.H },
          oDistanceToXY: r.oDistanceToXY,
          hDistanceToXY: r.hDistanceToXY,
          anglesDegrees: r.anglesDegrees,
          perpendicularResiduals: r.perpendicularResiduals,
          powersAtH: r.powersAtH,
          radiiDifference: r.radiiDifference,
          sDistanceOffPrqCircle: r.sDistanceOffPrqCircle,
          qDistanceOffPrsCircle: r.qDistanceOffPrsCircle,
          statusLine: r.statusLine,
          note: coalescenceNote(C, r),
        };
      },
    },
  };
}

/** Whether the derived points the page saved agree with a core rebuild. */
function savedDerivedMatches(C: Core, src: Json, g: Geom): boolean | null {
  if (!g.valid) return null;
  let checked = 0;
  let worst = 0;
  const rebuilt: Record<string, Pt | null | undefined> = {
    Q: g.Q, S: g.S, E: g.E, F: g.F, O: g.O,
  };
  for (const name of ["Q", "S", "E", "F", "O"] as const) {
    const saved = src[name];
    const want = rebuilt[name];
    if (saved === undefined || saved === null || !want) continue;
    let have: Pt;
    try {
      have = readPoint(saved, `saved "${name}"`);
    } catch {
      continue;
    }
    worst = Math.max(worst, C.dist(have, want));
    checked++;
  }
  if (typeof src.centreDistance === "number" && Number.isFinite(src.centreDistance) && g.centreDistance !== undefined) {
    worst = Math.max(worst, Math.abs(src.centreDistance - g.centreDistance));
    checked++;
  }
  return checked === 0 ? null : worst < 1e-3;
}

/** Echo the saved fields, then re-measure the diagram with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Lines Two Circles state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      "saved Two Lines Two Circles position must be an object with X, Y, P and R points " +
      `and optional mode, showNames and showHint, got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const s = C.start({
    X: readPoint(state.X, 'saved point "X"'),
    Y: readPoint(state.Y, 'saved point "Y"'),
    P: readPoint(state.P, 'saved point "P"'),
    R: readPoint(state.R, 'saved point "R"'),
    mode: readMode(state.mode, 'saved "mode"'),
    showNames: readBool(state.showNames, 'saved "showNames"'),
    showHint: readBool(state.showHint, 'saved "showHint"'),
  });
  const g = C.compute(s);
  const r = reading(C, s);
  const matches = savedDerivedMatches(C, state, g);
  const savedCentreDistance =
    typeof state.centreDistance === "number" && Number.isFinite(state.centreDistance)
      ? state.centreDistance : null;
  const savedFinished = typeof state.finished === "boolean" ? state.finished : null;
  const agreement = matches === null
    ? "The page saved no derived points to compare against the rebuild. "
    : matches
      ? "The derived points and centre distance the page saved (Q, S, E, F, O) agree with the core rebuild. "
      : "Some derived points the page saved differ from the core rebuild by more than 0.001 units, so the saved diagram may have been edited afterwards. ";
  const note = (!r.valid
    ? "Track.state saved the four draggable points X, Y, P and R, the mode and the two display flags in the page's 560 x 400 board, plus the derived points when they could be drawn. " +
      invalidNote(C, r)
    : "Track.state saved the four draggable points X, Y, P and R (the core clamps and rounds them to the 560 x 400 board on rebuild), the mode and the two display flags, plus the derived points Q, S, E, F and O, the dashed-centre distance and whether the page called it finished; the page does not save the drag count. " +
      agreement + measureNote(C, r));
  return {
    ...state,
    ...r,
    stateVersion,
    savedCentreDistance,
    savedFinished,
    savedDerivedMatchesCore: matches,
    note,
  };
}
