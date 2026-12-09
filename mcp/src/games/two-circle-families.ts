/*
 * run_game_logic actions and saved-position reader for Two Circle Families,
 * Bogomolny's applet.
 *
 * Two foci F1 and F2 carry families of concentric circles of radius
 * 1, 2, 3, ... units. A crossing of one circle from each family is at
 * distances exactly equal to the two radii from the foci, so pairing the
 * radii by a constant sum or a constant (signed) difference puts every
 * crossing on an ellipse or on one branch of a hyperbola, while crossing
 * the left family with vertical lines placed a radius from a directrix
 * puts every crossing equidistant from F1 and from the directrix: a
 * parabola. The real core is two-circle-families/two-circle-families-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it on the applet's 400 by 300 virtual canvas.
 *
 * The constants are the bytecode's, not the applet page's wording: the
 * ellipse radii add to Dist + Shift units (not 2·Shift, which at the
 * defaults would be 10 units across foci 20 units apart and could never
 * meet), and the hyperbola radii differ right-minus-left by Shift (not
 * 2·|Shift|). The maths section on the page makes the same correction.
 * Shift never moves the foci, so each mode traces a confocal family.
 *
 * This is a demo illustration, so there is no win or loss: result() is
 * "done" once the picture has been explored. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Which = "ellipse" | "parabola" | "hyperbola";
type Pt = { x: number; y: number };
type State = {
  unit: number;
  dist: number;
  shift: number;
  which: Which;
  explored: boolean;
};
type Bounds = { minX: number; maxX: number; minY: number; maxY: number };
type Pair = {
  leftIndex: number;
  rightIndex: number | null;
  lineIndex: number | null;
  leftRadius: number;
  rightRadius: number | null;
  lineX: number | null;
  points: Pt[];
};
type Layout = {
  width: number;
  height: number;
  x1: number;
  x2: number;
  y0: number;
  distPx: number;
  maxRadiusPx: number;
  leftCentre: Pt;
  rightCentre: Pt;
  radiiPx: number[];
  lineXs: number[];
  focusIndex: number;
  sign: number;
  directrixIndex: number;
  directrixX: number;
  pairs: Pair[];
  points: Pt[];
  bounds: Bounds;
};
type CurveInfo = {
  which: Which;
  code: number;
  fociDistUnits: number;
  sumUnits: number;
  diffUnits: number;
  absDiffUnits: number;
  ellipseAUnits: number;
  hyperbolaAUnits: number;
  halfFociUnits: number;
  directrixOffsetUnits: number;
  focusDirectrixUnits: number;
};
type Core = {
  MIN_UNIT: number;
  MAX_UNIT: number;
  DEFAULT_UNIT: number;
  MIN_DIST: number;
  MAX_DIST: number;
  DEFAULT_DIST: number;
  MIN_SHIFT: number;
  MAX_SHIFT: number;
  DEFAULT_SHIFT: number;
  ELLIPSE: number;
  PARABOLA: number;
  HYPERBOLA: number;
  WHICHES: Which[];
  VIRTUAL_WIDTH: number;
  VIRTUAL_HEIGHT: number;
  start(options?: {
    unit?: number;
    dist?: number;
    shift?: number;
    which?: string;
    explored?: boolean;
  }): State;
  layout(state: State, width?: number, height?: number): Layout;
  curveInfo(state: State, lay?: Layout): CurveInfo;
  distinctPoints(lay: Layout): Pt[];
  describe(state: State, lay?: Layout): string;
  result(state: State): string | null;
  distance(p: Pt, q: Pt): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoCircleFamiliesCore: Core }>)[
    "two-circle-families"
  ].TwoCircleFamiliesCore;

const NO_GAME =
  "This is a demo illustration, so there is no win or loss; the tracker records it as done once the picture has been explored.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v)
    ? null
    : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;

const isPlain = (v: unknown): v is Json =>
  !!v && typeof v === "object" && !Array.isArray(v);

function checkUnknown(
  o: Json,
  allowed: readonly string[],
  label: string,
): void {
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) {
      throw new Error(`${label} has an unknown field "${k}"`);
    }
  }
}

function exactFields(
  o: Json,
  allowed: readonly string[],
  label: string,
): void {
  checkUnknown(o, allowed, label);
  for (const k of allowed) {
    if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
  }
}

/** A finite panel number, rounded to a whole step and kept in the panel range. */
function panelInt(
  raw: unknown,
  label: string,
  lo: number,
  hi: number,
): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(
      `${label} must be a finite number, got ${JSON.stringify(raw)}`,
    );
  }
  const n = Math.round(raw);
  if (n < lo || n > hi) {
    throw new Error(
      `${label} must round to a whole panel step between ${lo} and ${hi}, got ${JSON.stringify(raw)}`,
    );
  }
  return n;
}

/** A saved panel number: the page writes whole steps, so nothing is rounded here. */
function savedInt(raw: unknown, label: string, lo: number, hi: number): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(
      `${label} must be a finite number, got ${JSON.stringify(raw)}`,
    );
  }
  if (!Number.isInteger(raw)) {
    throw new Error(
      `${label} must be a whole panel step, got ${JSON.stringify(raw)}`,
    );
  }
  if (raw < lo || raw > hi) {
    throw new Error(
      `${label} must be between ${lo} and ${hi}, got ${JSON.stringify(raw)}`,
    );
  }
  return raw;
}

function whichValue(raw: unknown, label: string): Which {
  if (raw !== "ellipse" && raw !== "parabola" && raw !== "hyperbola") {
    throw new Error(
      `${label} must be "ellipse", "parabola" or "hyperbola", got ${JSON.stringify(raw)}`,
    );
  }
  return raw;
}

function argInt(
  C: Core,
  args: Json,
  key: "unit" | "dist" | "shift",
): number {
  if (!(key in args)) {
    return key === "unit"
      ? C.DEFAULT_UNIT
      : key === "dist"
        ? C.DEFAULT_DIST
        : C.DEFAULT_SHIFT;
  }
  const [lo, hi] =
    key === "unit"
      ? [C.MIN_UNIT, C.MAX_UNIT]
      : key === "dist"
        ? [C.MIN_DIST, C.MAX_DIST]
        : [C.MIN_SHIFT, C.MAX_SHIFT];
  return panelInt(args[key], `argument "${key}"`, lo, hi);
}

/**
 * Build an explored picture through the core's own start(), so the panel
 * ranges and defaults are the applet's. `mode` overrides `which` for the
 * comparison action, which runs all three modes at the same settings.
 */
function buildState(
  C: Core,
  args: Json,
  allowed: readonly string[],
  mode?: Which,
): State {
  if (!isPlain(args)) {
    throw new Error("arguments must be an object with unit, dist, shift and which");
  }
  checkUnknown(args, allowed, "arguments");
  return C.start({
    unit: argInt(C, args, "unit"),
    dist: argInt(C, args, "dist"),
    shift: argInt(C, args, "shift"),
    which:
      mode ??
      ("which" in args ? whichValue(args.which, 'argument "which"') : "ellipse"),
    explored: true,
  });
}

/**
 * The saved position is exactly the core state the page passes to
 * Track.state: unit, dist, shift, which and explored, nothing else.
 */
function readSavedState(C: Core, state: Json): State {
  if (!isPlain(state)) {
    throw new Error(
      "saved Two Circle Families position must be an object with unit, dist, shift, which and explored",
    );
  }
  exactFields(
    state,
    ["unit", "dist", "shift", "which", "explored"],
    "saved Two Circle Families position",
  );
  if (typeof state.explored !== "boolean") {
    throw new Error(
      `saved "explored" must be true or false, got ${JSON.stringify(state.explored)}`,
    );
  }
  return C.start({
    unit: savedInt(state.unit, 'saved "unit"', C.MIN_UNIT, C.MAX_UNIT),
    dist: savedInt(state.dist, 'saved "dist"', C.MIN_DIST, C.MAX_DIST),
    shift: savedInt(state.shift, 'saved "shift"', C.MIN_SHIFT, C.MAX_SHIFT),
    which: whichValue(state.which, 'saved "which"'),
    explored: state.explored,
  });
}

type Reading = ReturnType<typeof reading>;

/**
 * One layout() call, shaped for the model, with every crossing measured
 * against the constant its mode holds fixed (distances in units: virtual
 * pixels divided by Unit, measured with the core's own distance).
 */
function reading(C: Core, state: State) {
  const lay = C.layout(state);
  const info = C.curveInfo(state, lay);
  const distinct = C.distinctPoints(lay);

  let maxError: number | null = null;
  for (const pair of lay.pairs) {
    for (const p of pair.points) {
      const d1 = C.distance(lay.leftCentre, p) / state.unit;
      const d2 = C.distance(lay.rightCentre, p) / state.unit;
      const err =
        state.which === "ellipse"
          ? Math.abs(d1 + d2 - info.sumUnits)
          : state.which === "hyperbola"
            ? Math.abs(d2 - d1 - info.diffUnits)
            : Math.abs(d1 - Math.abs(p.x - lay.directrixX) / state.unit);
      maxError = maxError === null ? err : Math.max(maxError, err);
    }
  }

  const samplePairs = lay.pairs.slice(0, 6).map((pair) => ({
    leftRadiusUnits: round(pair.leftRadius / state.unit),
    rightRadiusUnits:
      pair.rightRadius === null ? null : round(pair.rightRadius / state.unit),
    sumUnits:
      pair.rightRadius === null
        ? null
        : round((pair.leftRadius + pair.rightRadius) / state.unit),
    rightMinusLeftUnits:
      pair.rightRadius === null
        ? null
        : round((pair.rightRadius - pair.leftRadius) / state.unit),
    lineX: pair.lineX,
    distanceToDirectrixUnits:
      pair.lineX === null
        ? null
        : round(Math.abs(pair.lineX - lay.directrixX) / state.unit),
    points: pair.points.map(pt),
  }));

  const invariant =
    state.which === "ellipse"
      ? `|F1P| + |F2P| = ${info.sumUnits} units`
      : state.which === "hyperbola"
        ? `|F2P| - |F1P| = ${info.diffUnits} units (one signed branch)`
        : "|F1P| = distance from P to the vertical directrix";

  return {
    state: { ...state },
    curve: info,
    foci: {
      F1: pt(lay.leftCentre),
      F2: pt(lay.rightCentre),
      distanceUnits: state.dist,
      distancePx: lay.distPx,
      midlineY: lay.y0,
    },
    directrix: {
      xPx: lay.directrixX,
      offsetUnitsFromLeftFocus: round(info.directrixOffsetUnits),
      focusDirectrixDistanceUnits: round(info.focusDirectrixUnits),
      side:
        lay.directrixX < lay.x1
          ? "left of F1"
          : lay.directrixX > lay.x1
            ? "right of F1"
            : "through F1",
    },
    virtualCanvas: { width: lay.width, height: lay.height },
    counts: {
      radii: lay.radiiPx.length,
      verticalLines: lay.lineXs.length,
      pairs: lay.pairs.length,
      points: lay.points.length,
      distinctDots: distinct.length,
    },
    bounds: { ...lay.bounds },
    status: C.describe(state, lay),
    result: C.result(state),
    checks: {
      invariant,
      crossingsChecked: lay.points.length,
      maxErrorUnits: maxError === null ? null : sig(maxError),
      holds: maxError !== null && maxError <= 1e-6,
      samplePairs,
    },
  };
}

function noteFor(r: Reading): string {
  const { state, curve, counts, checks } = r;
  let lead: string;
  if (state.which === "ellipse") {
    lead =
      state.shift < 0
        ? `The paired radii would add to ${curve.sumUnits} units, below the ${state.dist} units between the foci, so the circles cannot meet in this finite picture; an ellipse needs Shift above 0.`
        : state.shift === 0
          ? `Shift 0 makes the radii add to exactly the ${state.dist} units between the foci, so every crossing collapses onto the segment between them.`
          : `Each crossing is ${curve.sumUnits} units in total from F1 and F2, which are ${state.dist} units apart, so 2a = ${curve.sumUnits}, a = ${curve.ellipseAUnits} and c = ${curve.halfFociUnits}.`;
  } else if (state.which === "hyperbola") {
    lead =
      state.shift === 0
        ? `Shift 0 makes every crossing equally far from both foci, so the dots lie on the perpendicular bisector halfway between them.`
        : `Each crossing's distances differ right-minus-left by ${curve.diffUnits} units, so this fixed Shift sign shows one branch only; flipping Shift's sign jumps to the other branch.`;
  } else {
    lead =
      state.shift === 0
        ? `Shift 0 puts the directrix through the focus F1, so the parabola has collapsed to tangent points on the axis.`
        : `Each crossing is the same distance from the left focus F1 and from the thick vertical directrix, ${curve.focusDirectrixUnits} units from F1.`;
  }
  const checkSentence =
    counts.points === 0
      ? "The core drew no crossings for these settings on its 400 by 300 canvas."
      : `The core measured all ${counts.points} crossing points against that rule: maximum error ${checks.maxErrorUnits} units, holds ${checks.holds}.`;
  const correction =
    state.which === "parabola"
      ? `The directrix offset from F1 is ${curve.directrixOffsetUnits} units, about -2·Shift up to the applet's rounding of the focus to a whole line.`
      : "The applet page phrases these constants as 2·Shift and 2·|Shift|, but its code pairs radii adding to Dist+Shift and differing right-minus-left by Shift, as the curve constants show.";
  return `${lead} ${checkSentence} ${correction} ${NO_GAME}`;
}

function compareNote(modes: {
  ellipse: Reading;
  parabola: Reading;
  hyperbola: Reading;
}): string {
  const e = modes.ellipse.curve;
  const h = modes.hyperbola.curve;
  const p = modes.parabola.directrix;
  return (
    `All three modes share the same foci, ${e.fociDistUnits} units apart, because Shift never moves them: ` +
    `the ellipse constant is Dist+Shift = ${e.sumUnits} units (a = ${e.ellipseAUnits}), ` +
    `the hyperbola's signed difference is Shift = ${h.diffUnits} units (a = ${h.hyperbolaAUnits}, one branch for this sign), ` +
    `and the parabola's directrix is ${p.focusDirectrixDistanceUnits} units from F1 (${p.side}). ` +
    "The applet page's 2·Shift wording is not what its code does — at Dist 20 and Shift 5, for example, the ellipse radii add to 25 units, not 10. " +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build one Two Circle Families picture on the applet's 400 by 300 virtual canvas from Unit (5 to 25, default 10), Dist (1 to 50, default 20), Shift (-40 to 40, default 5) and which ('ellipse', 'parabola' or 'hyperbola', default 'ellipse', fractional settings rounded to whole panel steps), all run through the real core. It returns the foci and directrix, the curve constants (ellipse radii add to Dist+Shift units, hyperbola right-minus-left radii differ by Shift, parabola crosses a vertical line a radius from the directrix), counts of radii, lines, pairs and distinct dots, the core's status sentence, and a check of every crossing against its constant with sample pairs.",
      args: '{"unit":10,"dist":20,"shift":5,"which":"ellipse"}',
      run: (args) => {
        const C = core();
        const state = buildState(C, args, ["unit", "dist", "shift", "which"]);
        const r = reading(C, state);
        return { ...r, note: noteFor(r) };
      },
    },

    compare_modes: {
      describe:
        "For the same Unit, Dist and Shift (defaults 10, 20 and 5; no which argument, because all three modes are run), run ellipse, parabola and hyperbola on the 400 by 300 virtual canvas and compare their constants, pair and distinct-dot counts, status sentences and maximum crossing-check errors. It shows the shared foci, the ellipse sum Dist+Shift, the hyperbola's one signed branch for a fixed Shift sign, and the parabola directrix about 2·Shift units from F1 up to the applet's whole-line rounding.",
      args: '{"unit":10,"dist":20,"shift":5}',
      run: (args) => {
        const C = core();
        const ellipse = reading(
          C,
          buildState(C, args, ["unit", "dist", "shift"], "ellipse"),
        );
        const parabola = reading(
          C,
          buildState(C, args, ["unit", "dist", "shift"], "parabola"),
        );
        const hyperbola = reading(
          C,
          buildState(C, args, ["unit", "dist", "shift"], "hyperbola"),
        );
        const modes = { ellipse, parabola, hyperbola };
        const summarise = (r: Reading) => ({
          curve: r.curve,
          counts: r.counts,
          status: r.status,
          result: r.result,
          checks: r.checks,
        });
        return {
          unit: ellipse.state.unit,
          dist: ellipse.state.dist,
          shift: ellipse.state.shift,
          virtualCanvas: ellipse.virtualCanvas,
          foci: ellipse.foci,
          directrix: ellipse.directrix,
          modes: {
            ellipse: summarise(ellipse),
            parabola: summarise(parabola),
            hyperbola: summarise(hyperbola),
          },
          note: compareNote(modes),
        };
      },
    },
  };
}

/** Echo the saved settings, then rebuild the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(
      `unsupported Two Circle Families state version ${stateVersion}`,
    );
  }
  const C = core();
  const saved = readSavedState(C, state);
  const r = reading(C, saved);
  return {
    ...state,
    stateVersion,
    unit: saved.unit,
    dist: saved.dist,
    shift: saved.shift,
    which: saved.which,
    explored: saved.explored,
    curve: r.curve,
    foci: r.foci,
    directrix: r.directrix,
    virtualCanvas: r.virtualCanvas,
    counts: r.counts,
    bounds: r.bounds,
    status: r.status,
    result: r.result,
    checks: r.checks,
    note:
      "Track.state saved exactly Unit, Dist, Shift, which and explored; the real core rebuilds the foci, families, crossings and constants from those settings on its 400 by 300 virtual canvas (the page only zooms that picture to fit). " +
      noteFor(r),
  };
}
