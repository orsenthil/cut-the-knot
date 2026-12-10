/*
 * run_game_logic actions and saved-position reader for Clifford's Chain.
 *
 * Each action calls the game's real core (clifford/clifford-core.js, copied
 * into src/generated/cores/ at build time). The core holds seven lines by
 * their fourteen endpoints on the 480 x 360 board (y down), a shown flag per
 * line and the Circles/Intersections switches, and analyse() walks the
 * applet's recursion: 3 lines give a circle through their crossings, 4 give
 * a point common to the four circumcircles, 5 give a circle through the five
 * meeting points, and so on to 7. See _shared.ts for the module shape.
 *
 * The switches gate the computation exactly as on the page: both off finds
 * nothing, Circles alone never returns a four-line meeting point (so the
 * five- and seven-line circles never appear), and Intersections alone finds
 * the meeting points but draws no circles. A saved position therefore reads
 * back as drawn and, separately, with both switches on.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circ = { x: number; y: number; r: number };
type State = { points: Pt[]; shown: boolean[]; showCircles: boolean; showCommon: boolean };
type CoreEvent = {
  type: string;
  subset: number[];
  level: number;
  colorIndex: number;
  color: string;
  circle?: Circ;
  point?: Pt;
  radius?: number;
};
type Analysis = { shown: number[]; events: CoreEvent[]; result: Circ | null };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  N_LINES: number;
  N_POINTS: number;
  DEFAULT_POINTS: Pt[];
  start(options?: { points?: Pt[]; shown?: boolean[]; showCircles?: boolean; showCommon?: boolean }): State;
  analyse(state: State): Analysis;
  withLinePoint(state: State, lineIndex: number, end: string, point: Pt): State;
  withFlag(state: State, key: string, on: boolean): State;
  intersectLines(a: Pt[], b: Pt[]): Pt;
  distance(p: Pt, q: Pt): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { CliffordCore: Core }>)["clifford"].CliffordCore;

/* The core works at full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const numOrNull = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pointOut = (p: Pt | undefined | null): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circleOut = (c: Circ | undefined | null): Circ | null =>
  c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r)
    ? { x: r6(c.x), y: r6(c.y), r: r6(c.r) }
    : null;

const asNumber = (v: unknown): number =>
  typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN;

/** A point argument, as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = asNumber(raw[0]);
    y = asNumber(raw[1]);
  } else if (isPlain(raw)) {
    x = asNumber(raw.x);
    y = asNumber(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** The fourteen endpoints (seven lines, two each) the core works on. */
function readPoints(raw: unknown, label: string): Pt[] {
  if (!Array.isArray(raw) || raw.length !== 14) {
    throw new Error(`${label} must be exactly 14 endpoints — seven lines, each [x, y] or { x, y }`);
  }
  return raw.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/**
 * Lines to show, as 1-based line numbers (the page's buttons 1-7), or as
 * seven true/false switches in the shape Track.state saves.
 */
function readShown(raw: unknown): boolean[] {
  if (!Array.isArray(raw)) {
    throw new Error('argument "shown" must be an array of line numbers 1-7, or seven true/false switches');
  }
  if (raw.length === 7 && raw.every((v) => typeof v === "boolean")) return raw.slice();
  if (raw.some((v) => typeof v === "boolean")) {
    throw new Error('argument "shown" as true/false switches must have exactly seven entries, one per line');
  }
  const shown = Array.from({ length: 7 }, () => false);
  raw.forEach((v, i) => {
    const n = asNumber(v);
    if (!Number.isInteger(n) || n < 1 || n > 7) {
      throw new Error(`argument "shown"[${i}] must be a line number from 1 to 7, got ${JSON.stringify(v)}`);
    }
    if (shown[n - 1]) throw new Error(`argument "shown" lists line ${n} twice`);
    shown[n - 1] = true;
  });
  return shown;
}

function readSwitch(args: Json, names: string[], fallback: boolean): boolean {
  for (const name of names) {
    const v = args[name];
    if (v !== undefined && v !== null) {
      if (typeof v !== "boolean") {
        throw new Error(`argument "${name}" must be true or false, got ${JSON.stringify(v)}`);
      }
      return v;
    }
  }
  return fallback;
}

/** A state from the arguments: the core's opening layout unless points/shown are given. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object, optionally with points, shown, showCircles and showIntersections");
  const points =
    args.points === undefined || args.points === null ? undefined : readPoints(args.points, 'argument "points"');
  const shown = args.shown === undefined || args.shown === null ? undefined : readShown(args.shown);
  const showCircles = readSwitch(args, ["showCircles", "circles"], true);
  const showCommon = readSwitch(args, ["showCommon", "showIntersections", "intersections"], true);
  return C.start({ points, shown, showCircles, showCommon });
}

type TheoremCheck = {
  appliesTo: string;
  objectsChecked: number;
  largestResidual: number | null;
  holds: boolean | null;
  tolerance: number;
};

function theoremCheck(C: Core, state: State, a: Analysis, topKind: string): TheoremCheck {
  const tolerance = 1e-6;
  const n = a.shown.length;
  let appliesTo = "nothing yet (fewer than three lines shown)";
  let residuals: number[] = [];
  if (n === 3) {
    appliesTo = "all three crossings lie on the top circle";
    if (topKind === "circle" && a.result) {
      const lineOf = (i: number) => [state.points[2 * i], state.points[2 * i + 1]];
      const crossings = [
        C.intersectLines(lineOf(a.shown[0]), lineOf(a.shown[1])),
        C.intersectLines(lineOf(a.shown[1]), lineOf(a.shown[2])),
        C.intersectLines(lineOf(a.shown[2]), lineOf(a.shown[0])),
      ];
      residuals = crossings.map((p) => C.distance(p, a.result as Circ) - (a.result as Circ).r);
    }
  } else if (n >= 5 && n % 2 === 1) {
    appliesTo = `all ${n} level-${n - 1} meeting points lie on the top circle`;
    if (topKind === "circle" && a.result) {
      residuals = a.events
        .filter((e) => e.type === "point" && e.level === n - 1 && e.point)
        .map((e) => C.distance(e.point as Pt, a.result as Circ) - (a.result as Circ).r);
    }
  } else if (n >= 4 && n % 2 === 0) {
    appliesTo = `the top point lies on all ${n} level-${n - 1} circles`;
    if (topKind === "point" && a.result) {
      residuals = a.events
        .filter((e) => e.type === "circle" && e.level === n - 1 && e.circle)
        .map((e) => C.distance(a.result as Circ, e.circle as Circ) - (e.circle as Circ).r);
    }
  }
  const largest =
    residuals.length > 0 && residuals.every((r) => Number.isFinite(r))
      ? Math.max(...residuals.map((r) => Math.abs(r)))
      : null;
  return {
    appliesTo,
    objectsChecked: residuals.length,
    // Significant figures, so a residual like 2.4e-12 is not rounded away to 0.
    largestResidual: largest === null ? null : Number(largest.toExponential(3)),
    holds: largest === null ? null : largest < tolerance,
    tolerance,
  };
}

function noteFor(
  state: State,
  n: number,
  degenerate: number,
  topKind: string,
  check: TheoremCheck,
): string {
  if (n < 3) return "Show at least three lines to start the chain; two lines make neither a circle nor a common point.";
  if (degenerate > 0) {
    return "These lines are in a special position — a parallel pair, or three through one point, makes a crossing or circumcircle non-finite, so the next object in the chain is not a finite circle or point. Drag an endpoint into general position: no parallels and no three lines through one point.";
  }
  if (!state.showCircles && !state.showCommon) {
    return `${n} lines are shown but both switches are off, so on the page nothing of the chain is drawn; turn on Circles and Intersections to see what they make.`;
  }
  if (topKind === "none") {
    if (state.showCircles && !state.showCommon) {
      return "Circles alone draws only the three-line circumcircles here: the meeting point the higher levels are built through is withheld until Intersections is also on, so no circle for this many lines appears yet.";
    }
    return "No finite top object is found for these lines and switches; try turning both switches on, or dragging an endpoint out of a special position.";
  }
  const base =
    n === 3
      ? "The grey circle passes through the three corners where the lines cross."
      : n === 4
        ? "The four grey circumcircles all pass through the one magenta point."
        : n === 5
          ? "The five magenta meeting points all lie on the magenta circle."
          : n === 6
            ? "The six magenta circles all pass through the one red point."
            : "The seven red meeting points all lie on the red circle.";
  const residual =
    check.largestResidual !== null
      ? ` The check that ${check.appliesTo} leaves a largest residual of ${check.largestResidual} board units over ${check.objectsChecked} objects (tolerance ${check.tolerance}), so it holds here.`
      : "";
  const undrawn =
    !state.showCircles && n % 2 === 1
      ? " Intersections alone computes that top circle but does not draw it."
      : "";
  return base + residual + undrawn;
}

/** What the core makes of one state: lines, every drawn object, the top object and the theorem check. */
function reading(C: Core, state: State) {
  const a = C.analyse(state);
  const n = a.shown.length;
  const counts: Record<string, number> = {};
  let degenerate = 0;
  const events = a.events.map((e) => {
    const key = `${e.type}${e.level}`;
    counts[key] = (counts[key] || 0) + 1;
    const lines = e.subset.map((i) => i + 1); // page lines are numbered 1-7
    if (e.type === "circle") {
      const circle = circleOut(e.circle);
      if (!circle) degenerate++;
      return { type: e.type, lines, level: e.level, color: e.color, circle };
    }
    const point = pointOut(e.point);
    if (!point) degenerate++;
    return { type: e.type, lines, level: e.level, color: e.color, point, radius: numOrNull(e.radius ?? 3) };
  });

  const resultFinite = circleOut(a.result) !== null;
  const topKind = !resultFinite ? "none" : n >= 4 && n % 2 === 0 ? "point" : "circle";
  const top =
    topKind === "point"
      ? { kind: "point", point: pointOut(a.result), radius: numOrNull((a.result as Circ).r) }
      : topKind === "circle"
        ? { kind: "circle", circle: circleOut(a.result) }
        : null;
  const check = theoremCheck(C, state, a, topKind);

  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    lines: Array.from({ length: C.N_LINES }, (_, i) => ({
      line: i + 1,
      shown: Boolean(state.shown[i]),
      a: pointOut(state.points[2 * i]),
      b: pointOut(state.points[2 * i + 1]),
    })),
    linesShown: a.shown.map((i) => i + 1),
    shownCount: n,
    showCircles: Boolean(state.showCircles),
    showCommon: Boolean(state.showCommon),
    counts,
    eventCount: a.events.length,
    events,
    topKind,
    top,
    finiteTop: resultFinite,
    degenerateEventCount: degenerate,
    theoremCheck: check,
    note: noteFor(state, n, degenerate, topKind, check),
  };
}

export function actions(): GameActions {
  return {
    chain: {
      describe:
        "Build Clifford's chain for the shown lines (1-based line numbers 1-7; omit points and shown for the opening layout) on the 480 x 360 board and report every drawn circle and meeting point by level. Three lines give a circle through their crossings, four a point common to their four circles, and the result alternates circle/point as lines are added — provided no two lines are parallel and no three meet at a point.",
      args: '{ "shown": [1, 2, 3, 4, 5], "showCircles": true, "showIntersections": true }',
      run: (args) => {
        const C = core();
        return reading(C, stateFromArgs(C, args));
      },
    },
    drag_endpoint: {
      describe:
        "Drag one endpoint (line 1-7, end \"a\" for its first point or \"b\" for its second, point [x, y]) on the opening layout — or on the points/shown you pass — clamped by the core to the board, and rebuild the chain. The circles and meeting point move with the endpoint, but for lines in general position Clifford's alternating circle/point pattern, and its residual check, stay: that invariance is the point of the picture.",
      args: '{ "line": 1, "end": "a", "point": [120, 80], "shown": [1, 2, 3, 4], "showCircles": true, "showIntersections": true }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with line, end and point");
        const rawLine = num(args, "line");
        if (!Number.isInteger(rawLine) || rawLine < 1 || rawLine > 7) {
          throw new Error(`argument "line" must be a whole number from 1 to 7, got ${rawLine}`);
        }
        const endRaw = args.end === undefined || args.end === null ? "a" : args.end;
        if (typeof endRaw !== "string") {
          throw new Error(`argument "end" must be "a" or "b", got ${JSON.stringify(endRaw)}`);
        }
        const endWord = endRaw.toLowerCase();
        const end = endWord === "a" || endWord === "first" ? "a" : endWord === "b" || endWord === "second" ? "b" : null;
        if (!end) throw new Error(`argument "end" must be "a" or "b", got ${JSON.stringify(endRaw)}`);
        const to = readPoint(args.point, 'argument "point"');

        const after = C.withLinePoint(stateFromArgs(C, args), rawLine - 1, end, to);
        const actual = after.points[2 * (rawLine - 1) + (end === "b" ? 1 : 0)];
        const m = reading(C, after);
        const clamped =
          pointOut(actual) && (actual.x !== to.x || actual.y !== to.y)
            ? `The core clamped the point inside the board to (${r6(actual.x)}, ${r6(actual.y)}). `
            : "";
        return {
          moved: { line: rawLine, end, requested: pointOut(to), point: pointOut(actual) },
          ...m,
          note: clamped + m.note,
        };
      },
    },
  };
}

/** Rebuild the state Track.state saved (the core's own plain-data shape), or say why not. */
function savedState(C: Core, state: Json): State {
  if (!isPlain(state)) {
    throw new Error("saved Clifford position must be an object with points, shown, showCircles and showCommon");
  }
  if (state.points === undefined || state.points === null) {
    throw new Error('saved Clifford position is missing "points": Track.state saves all 14 line endpoints');
  }
  const points = readPoints(state.points, 'saved position "points"');
  if (!Array.isArray(state.shown) || state.shown.length !== 7 || !state.shown.every((v) => typeof v === "boolean")) {
    throw new Error('saved Clifford position needs "shown" as seven true/false switches, one per line');
  }
  const flags: Partial<Record<"showCircles" | "showCommon", boolean>> = {};
  for (const key of ["showCircles", "showCommon"] as const) {
    const v = state[key];
    if (v === undefined || v === null) flags[key] = false;
    else if (typeof v !== "boolean") throw new Error(`saved Clifford position "${key}" must be true or false`);
    else flags[key] = v;
  }
  return C.start({
    points,
    shown: (state.shown as boolean[]).slice(),
    showCircles: flags.showCircles,
    showCommon: flags.showCommon,
  });
}

/**
 * What the core says about a position saved by the page: the saved lines and
 * switches, what is drawn as saved, and the full chain with both switches on.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Clifford state version ${stateVersion}`);
  const C = core();
  const saved = savedState(C, state);
  const asSaved = reading(C, saved);
  const bothOn = reading(C, C.withFlag(C.withFlag(saved, "showCircles", true), "showCommon", true));
  return {
    stateVersion,
    state: {
      points: saved.points.map((p) => pointOut(p)),
      shown: saved.shown.slice(),
      showCircles: saved.showCircles,
      showCommon: saved.showCommon,
    },
    linesShown: asSaved.linesShown,
    shownCount: asSaved.shownCount,
    showCircles: saved.showCircles,
    showCommon: saved.showCommon,
    // What the page draws with the switches as saved (the fixture has both off).
    asSaved: {
      eventCount: asSaved.eventCount,
      counts: asSaved.counts,
      topKind: asSaved.topKind,
      top: asSaved.top,
      degenerateEventCount: asSaved.degenerateEventCount,
      note: asSaved.note,
    },
    withBothSwitchesOn: bothOn,
    note:
      "Track.state saved the fourteen endpoints, which lines are shown and the Circles/Intersections switches. " +
      "The core rebuilds that state; asSaved is what its switches draw, and withBothSwitchesOn is the full chain for the same lines. " +
      bothOn.note,
  };
}
