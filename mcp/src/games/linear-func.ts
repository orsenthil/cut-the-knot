/*
 * run_game_logic actions and saved-position reader for Equations of a Line.
 *
 * Everything is computed with the game's real core
 * (linear-func/linear-func-core.js, copied into src/generated/cores/ at build
 * time as cores["linear-func"]). The page draws a draggable line on a
 * coordinate plane, and the core writes that line's equation in the applet's
 * eight forms, in Choice order: Two points, General, Normalized, Intercepts,
 * Point-slope, Slope-intercept, Parametric and Implicit. Normalized divides
 * A, B and C by sqrt(A^2 + B^2) and prints each coefficient with
 * MoveableLine$Format.CutDigits to two decimals and no leading zero
 * ("-.55x + .83y + 0 = 0"). The Reduce switch first divides the coefficients
 * by their common factor.
 *
 * Degenerate lines keep the applet's own behaviour. A vertical line prints
 * "x = c" in the forms that are not Two points, General, Normalized or
 * Intercepts, and a horizontal one prints "y = c"; the vertical test comes
 * first, so a line whose endpoints coincide prints "x = c". Where a form
 * would divide by gcd(x, y) = 0 (coincident points with Reduce on, say) the
 * core returns null, exactly where the applet's formatter throws. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Line { p1: Pt; p2: Pt; }
interface Axes { originX: number; originY: number; tick: number; minTick: number; }
interface Intercepts { x: number | null; y: number | null; }

interface State {
  lines: Line[];
  selected: number | null;
  type: number;
  reduced: boolean;
  duplicate: boolean;
  showGrid: boolean;
  trace: boolean;
  axes: Axes;
}

interface LinearFuncCoreType {
  TYPES: string[];
  POINT_POINT: number; GENERAL: number; NORMALIZED: number; INTERCEPT: number;
  POINT_SLOPE: number; SLOPE_INTERCEPT: number; PARAMETRIC: number; IMPLICIT: number;
  idiv(a: number, b: number): number;
  gcd(a: number, b: number): number;
  cutDigits(value: number, digits: number): string;
  equation(line: Line, type: number, reduced: boolean): string | null;
  selectedEquation(state: State): string | null;
  start(): State;
  selectLine(state: State, index: number): State;
  duplicateLine(state: State): State;
  removeLastLine(state: State): State;
  moveEndpoint(state: State, index: number, which: "p1" | "p2", dx: number, dy: number): State;
  moveLine(state: State, index: number, dx: number, dy: number): State;
  setLine(state: State, index: number, p1: Pt, p2: Pt): State;
  setOption(state: State, name: string, value: unknown): State;
  modelToReal(axes: Axes, p: Pt): Pt;
  nearest(axes: Axes, q: Pt): Pt;
  toModel(axes: Axes, q: Pt): Pt;
  slope(line: Line): number | null;
  intercepts(line: Line): Intercepts;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LinearFuncCoreType => {
  const entry = (cores as unknown as Record<string, { LinearFuncCore: LinearFuncCoreType } | undefined>)["linear-func"];
  if (!entry?.LinearFuncCore) {
    throw new Error(
      'the generated cores have no "linear-func" entry yet: add ' +
      '"linear-func/linear-func-core.js": ["LinearFuncCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LinearFuncCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const roundOrNull = (v: number | null): number | null => (v === null ? null : r6(v));
const roundIntercepts = (i: Intercepts): Intercepts => ({ x: roundOrNull(i.x), y: roundOrNull(i.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The endpoints snapped to the grid, as the page and the core's formatter keep them. */
function gridLine(p1: Pt, p2: Pt): Line {
  return {
    p1: { x: Math.round(p1.x), y: Math.round(p1.y) },
    p2: { x: Math.round(p2.x), y: Math.round(p2.y) },
  };
}

function point(args: Json, key: string): Pt {
  const v = args[key];
  if (!Array.isArray(v) || v.length !== 2) {
    throw new Error(`argument "${key}" must be [x, y], got ${JSON.stringify(v)}`);
  }
  const [x, y] = v as unknown[];
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" must be [x, y] with two finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function formIndex(C: LinearFuncCoreType, args: Json): number {
  const v = args.form;
  if (typeof v === "number") {
    if (!Number.isInteger(v) || v < 0 || v >= C.TYPES.length) {
      throw new Error(`argument "form" must be an index from 0 to ${C.TYPES.length - 1}, got ${JSON.stringify(v)}`);
    }
    return v;
  }
  if (typeof v === "string") {
    const wanted = v.trim().toLowerCase();
    const index = C.TYPES.findIndex((name) => name.toLowerCase() === wanted);
    if (index < 0) {
      throw new Error(
        `argument "form" must be one of ${C.TYPES.map((name) => `"${name}"`).join(", ")} (or 0 to 7), got ${JSON.stringify(v)}`,
      );
    }
    return index;
  }
  throw new Error(`argument "form" must be one of the eight form names or an index 0 to 7, got ${JSON.stringify(v)}`);
}

export function actions(): GameActions {
  return {
    equation: {
      describe:
        "The equation of the line through `p1` and `p2` in one named `form` (one of the eight names, or its index 0 to 7), with the Reduce switch `reduced` (default false), exactly as the page prints it. `p1` and `p2` are [x, y] grid points, snapped to whole grid points first. Returns the equation, or null where the applet's formatter divides by zero (both points the same with Reduce on, for example).",
      args: '{ "form": "Slope-intercept", "p1": [0, 2], "p2": [3, 5], "reduced": true }',
      run: (args) => {
        const C = core();
        const index = formIndex(C, args);
        const line = gridLine(point(args, "p1"), point(args, "p2"));
        const reduced = flag(args, "reduced", false);
        const equation = C.equation(line, index, reduced);
        return {
          form: C.TYPES[index],
          index,
          reduced,
          line,
          equation,
          defined: equation !== null,
          slope: roundOrNull(C.slope(line)),
          intercepts: roundIntercepts(C.intercepts(line)),
          note: "Normalized coefficients are cut to two decimals; Reduce divides the coefficients by their common factor first. null means this form is undefined for this line, the same place the applet's formatter divides by zero.",
        };
      },
    },

    all_equations: {
      describe:
        "All eight equations of the line through `p1` and `p2` with the Reduce switch `reduced` (default false), in the page's order: Two points, General, Normalized, Intercepts, Point-slope, Slope-intercept, Parametric and Implicit. Returns each form's equation (null where it is undefined) with the slope and intercepts; a vertical line prints x = c in most forms, a horizontal one y = c, and coincident points leave only the shortcut forms defined when Reduce is on.",
      args: '{ "p1": [0, 0], "p2": [3, 2] }',
      run: (args) => {
        const C = core();
        const line = gridLine(point(args, "p1"), point(args, "p2"));
        const reduced = flag(args, "reduced", false);
        const forms = C.TYPES.map((form, index) => {
          const equation = C.equation(line, index, reduced);
          return { index, form, equation, defined: equation !== null };
        });
        return {
          line,
          reduced,
          forms,
          undefinedForms: forms.filter((f) => !f.defined).map((f) => f.form),
          slope: roundOrNull(C.slope(line)),
          intercepts: roundIntercepts(C.intercepts(line)),
          note: "Vertical lines print x = c in Point-slope, Slope-intercept and Implicit, and horizontal ones y = c; the vertical test comes first, so a single point prints x = c. Intercepts of a line parallel to an axis give null for the missing one.",
        };
      },
    },
  };
}

const MAX_COORD = 1e6;

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v)) {
    throw new Error(`saved Equations of a Line position: ${what} must be a point with x and y, got ${JSON.stringify(v)}`);
  }
  const x = v.x;
  const y = v.y;
  if (typeof x !== "number" || !Number.isInteger(x) || Math.abs(x) > MAX_COORD ||
      typeof y !== "number" || !Number.isInteger(y) || Math.abs(y) > MAX_COORD) {
    throw new Error(
      `saved Equations of a Line position: ${what} must be a grid point with whole x and y (|value| <= ${MAX_COORD}), got ${JSON.stringify(v)}`,
    );
  }
  return { x, y };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: LinearFuncCoreType, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`saved Equations of a Line position: ${why}`);
  };

  const rawLines = state.lines;
  if (!Array.isArray(rawLines) || rawLines.length === 0) {
    bad(`"lines" must be a non-empty array of lines, got ${JSON.stringify(rawLines)}`);
  }
  const lines: Line[] = (rawLines as unknown[]).map((raw, i) => {
    if (!isPlain(raw)) bad(`"lines"[${i}] must be an object with p1 and p2, got ${JSON.stringify(raw)}`);
    const line = raw as Json;
    return { p1: savedPt(line.p1, `lines[${i}].p1`), p2: savedPt(line.p2, `lines[${i}].p2`) };
  });

  const rawSelected = state.selected;
  if (rawSelected !== null &&
      (typeof rawSelected !== "number" || !Number.isInteger(rawSelected) || rawSelected < 0 || rawSelected >= lines.length)) {
    bad(`"selected" must be null or a line index from 0 to ${lines.length - 1}, got ${JSON.stringify(rawSelected)}`);
  }
  const selected = rawSelected as number | null;

  const rawType = state.type;
  if (typeof rawType !== "number" || !Number.isInteger(rawType) || rawType < 0 || rawType >= C.TYPES.length) {
    bad(`"type" must be an equation form index from 0 to ${C.TYPES.length - 1}, got ${JSON.stringify(rawType)}`);
  }
  const type = rawType as number;

  const bool = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };

  const rawAxes = state.axes;
  if (!isPlain(rawAxes)) {
    bad(`"axes" must be an object with originX, originY, tick and minTick, got ${JSON.stringify(rawAxes)}`);
  }
  const axes: Json = rawAxes as Json;
  const axesField = (key: string): number => {
    const v = axes[key];
    if (typeof v !== "number" || !Number.isInteger(v)) {
      bad(`"axes.${key}" must be a whole number, got ${JSON.stringify(v)}`);
    }
    return v as number;
  };
  const originX = axesField("originX");
  const originY = axesField("originY");
  const tick = axesField("tick");
  const minTick = axesField("minTick");
  if (!(tick > 0) || !(minTick > 0)) bad(`"axes.tick" and "axes.minTick" must be positive, got ${tick} and ${minTick}`);
  if (tick < minTick) bad(`"axes.tick" ${tick} is smaller than "axes.minTick" ${minTick}`);

  return {
    lines,
    selected,
    type,
    reduced: bool("reduced"),
    duplicate: bool("duplicate"),
    showGrid: bool("showGrid"),
    trace: bool("trace"),
    axes: { originX, originY, tick, minTick },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Equations of a Line state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Equations of a Line position must be an object with lines, selected, type, the switches and axes");
  }
  const C = core();
  const saved = savedState(C, state);
  const selectedIndex = saved.selected;
  const line: Line | null = selectedIndex === null ? null : saved.lines[selectedIndex];
  const equation = C.selectedEquation(saved);
  const rounded: Line | null = line === null
    ? null
    : { p1: { x: Math.round(line.p1.x), y: Math.round(line.p1.y) }, p2: { x: Math.round(line.p2.x), y: Math.round(line.p2.y) } };
  const isPoint = rounded !== null && rounded.p1.x === rounded.p2.x && rounded.p1.y === rounded.p2.y;
  const vertical = rounded !== null && rounded.p1.x === rounded.p2.x;
  const horizontal = rounded !== null && rounded.p1.y === rounded.p2.y;

  const degenerate = (() => {
    if (line === null) return null;
    const l: Line = line;
    return {
      isPoint,
      vertical,
      horizontal,
      equationUndefined: equation === null,
      formsUndefined: C.TYPES.filter((_, i) => C.equation(l, i, saved.reduced) === null),
    };
  })();

  return {
    valid: true,
    lineCount: saved.lines.length,
    lines: saved.lines.map((l, i) => ({ p1: l.p1, p2: l.p2, selected: i === saved.selected })),
    selected: saved.selected,
    selectedLine: line === null ? null : { p1: line.p1, p2: line.p2 },
    equation,
    form: { index: saved.type, name: C.TYPES[saved.type] },
    switches: { reduced: saved.reduced, duplicate: saved.duplicate, showGrid: saved.showGrid, trace: saved.trace },
    axes: saved.axes,
    slope: line === null ? null : roundOrNull(C.slope(line)),
    intercepts: line === null ? { x: null, y: null } : roundIntercepts(C.intercepts(line)),
    degenerate,
    finished: null,
    note: "This is a demo with nothing to win or lose: the page counts a visit as done once it has been explored, and the saved position does not record that, so finished is null (unknown), not false. The equation is the selected line's, in the saved form and with the saved Reduce switch; Normalized coefficients are cut to two decimals, and formsUndefined lists the forms the applet leaves undefined for this line.",
  };
}
