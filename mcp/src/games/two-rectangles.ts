/*
 * run_game_logic actions and saved-position reader for Two Rectangles,
 * Bogomolny's applet TwoRectangles.
 *
 * The real core is two-rectangles/two-rectangles-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 400 x 300 SVG, with y down. The
 * four bottom dots M and N slide sideways only along y = 270 (the core's
 * Fix(2) points), and the area slider na (10 to 90) fixes the one area the
 * two rectangles share: ((400*300*na)/100)/3 with integer division at each
 * step, which the core's commonAreaFor reproduces.
 *
 * The maths the picture shows: call the rectangles' shorter sides s0 and s1.
 * Each rectangle is cut along a long side by the *other* rectangle's short
 * side, so every corner piece is a right triangle with legs s0 and s1 and
 * hypotenuse sqrt(s0^2 + s1^2). Removing the two corner triangles from a
 * rectangle leaves a parallelogram of area commonArea - s0*s1 on that common
 * slanted side, so both middle pieces also have the same area and the same
 * distance between their slanted sides (the distances the page's hint
 * perpendiculars measure). When both rectangles are the same square the
 * middle piece collapses onto the diagonal with area 0; when a pair of dots
 * coincides the width is 0 and the height would run away to infinity, which
 * the core flags as degenerate. This is an illustration, so there is no win
 * or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  M: Pt[]; N: Pt[];
  na: number; colorful: boolean; hint: boolean; explored: boolean;
};
type Mark = { from: Pt; to: Pt; ticks: number; length: number };
type Triangle = { points: Pt[]; area: number; marks: Mark[] };
type Perp = { from: Pt; foot: Pt; lineFrom: Pt; lineTo: Pt; distance: number };
type Segment = [Pt, Pt];
type Central = {
  points: Pt[]; area: number; slantedLength: number;
  otherSideLength: number; distance: number;
  slantedSides: Segment[]; otherSides: Segment[];
};
type Rect = {
  index: number; A: Pt; B: Pt; C: Pt; D: Pt;
  width: number; height: number; shortSide: number; longSide: number;
  square: boolean; hisLonger: boolean; degenerate: boolean;
  otherDist: number; p: Pt | null; q: Pt | null;
  triangles: Triangle[]; central: Central | null;
  cuts: Segment[]; perps: Perp[];
  centralArea: number; slantedLength: number; centralDistance: number;
  otherSideLength?: number; offBoard?: boolean;
};
type Computed = {
  commonArea: number; rects: Rect[]; degenerate: boolean; squarePair: boolean;
  shortSides: number[]; slantedBase: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; BASE_Y: number;
  NA_MIN: number; NA_MAX: number; NA_START: number;
  start(options?: { na?: number; colorful?: boolean; hint?: boolean }): State;
  movePoint(s: State, name: string, p: Pt): State;
  setNA(s: State, na: number): State;
  compute(s: State): Computed;
  describe(s: State): string;
  result(s: State): null;
  commonAreaFor(na: number): number;
  areaOf(pts: Pt[]): number;
  dist(p: Pt, q: Pt): number;
};

const core = (): Core => {
  const entry = (cores as unknown as Record<string, Record<string, unknown>>)["two-rectangles"];
  if (!entry || !entry.TwoRectanglesCore) {
    throw new Error(
      'the two-rectangles core is not registered in the generated cores; ' +
      'add "two-rectangles/two-rectangles-core.js": ["TwoRectanglesCore"] to CORE_GLOBALS and rebuild',
    );
  }
  return entry.TwoRectanglesCore as unknown as Core;
};

const NO_GAME =
  "This is an illustration (a demo), so there is no win or loss; the tracker records exploration once the dots have been moved.";

const r6 = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toFixed(6));
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(4));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x) as number, y: r6(p.y) as number } : null;
const close = (a: number | null | undefined, b: number | null | undefined): boolean =>
  a !== null && a !== undefined && b !== null && b !== undefined &&
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function finiteNumber(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

/** A dot's saved point, as the page saves it ({x, y}) or a short [x, y]. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be { x, y } or [x, y]`);
    return { x: finiteNumber(raw[0], label), y: finiteNumber(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: finiteNumber(o.x, label), y: finiteNumber(o.y, label) };
  }
  throw new Error(`${label} must be { x, y } or [x, y], got ${JSON.stringify(raw)}`);
}

/** The four dot x coordinates, defaulting to the applet's opening picture. */
function dotXs(C: Core, args: Json): { m0: number; n0: number; m1: number; n1: number } {
  const seed = C.start({});
  const wanted: Array<["m0" | "n0" | "m1" | "n1", number]> = [
    ["m0", seed.M[0].x], ["n0", seed.N[0].x], ["m1", seed.M[1].x], ["n1", seed.N[1].x],
  ];
  const out = {} as { m0: number; n0: number; m1: number; n1: number };
  for (const [key, fallback] of wanted) {
    const raw = args[key];
    if (raw === undefined || raw === null) {
      out[key] = fallback;
      continue;
    }
    const x = finiteNumber(raw, `argument "${key}"`);
    if (x < C.MARGIN || x > C.WIDTH - C.MARGIN) {
      throw new Error(
        `argument "${key}" must be a dot x between ${C.MARGIN} and ${C.WIDTH - C.MARGIN} on the ` +
        `page's ${C.WIDTH} x ${C.HEIGHT} board (the dots slide only sideways along y = ${C.BASE_Y}), got ${JSON.stringify(raw)}`,
      );
    }
    out[key] = x;
  }
  return out;
}

function sliderNa(C: Core, raw: unknown, label: string): number {
  const na = finiteNumber(raw, label);
  if (na < C.NA_MIN || na > C.NA_MAX) {
    throw new Error(
      `${label} must be an area-slider value between ${C.NA_MIN} and ${C.NA_MAX} ` +
      `(the slider's declared maximum of 100 is unreachable: the visible amount is subtracted), got ${JSON.stringify(raw)}`,
    );
  }
  return na;
}

function boolArg(args: Json, key: string): boolean {
  const v = args[key];
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function checkArgs(args: Json): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with dot x coordinates m0, n0, m1, n1 and optional na, colorful and hint");
  }
  return args;
}

/** Rebuild a diagram the way the page does: start, then slide each dot by x. */
function buildState(C: Core, args: Json, withSlider: boolean): State {
  const xs = dotXs(C, args);
  const na = withSlider
    ? (args.na === undefined || args.na === null ? C.NA_START : sliderNa(C, args.na, 'argument "na"'))
    : C.NA_START;
  let s = C.start({ na, colorful: boolArg(args, "colorful"), hint: boolArg(args, "hint") });
  const y = s.M[0].y;
  s = C.movePoint(s, "M0", { x: xs.m0, y });
  s = C.movePoint(s, "N0", { x: xs.n0, y });
  s = C.movePoint(s, "M1", { x: xs.m1, y });
  s = C.movePoint(s, "N1", { x: xs.n1, y });
  return s;
}

function segment(C: Core, seg: Segment) {
  return { from: pt(seg[0]), to: pt(seg[1]), length: r6(C.dist(seg[0], seg[1])) };
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model, with the page's claims checked. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const rectangles = g.rects.map((r) => ({
    index: r.index,
    corners: { A: pt(r.A), B: pt(r.B), C: pt(r.C), D: pt(r.D) },
    width: r6(r.width),
    height: r6(r.height),
    shortSide: r6(r.shortSide),
    longSide: r6(r.longSide),
    square: r.square,
    widerThanTall: r.hisLonger,
    otherShortSide: r6(r.otherDist),
    degenerate: r.degenerate,
    offBoard: r.offBoard === true,
    cutPoints: { p: pt(r.p), q: pt(r.q) },
    triangles: r.triangles.map((t) => ({
      points: t.points.map((p) => pt(p)),
      area: r6(t.area),
      sideLengths: t.marks.map((mk) => r6(mk.length)),
      marks: t.marks.map((mk) => ({ from: pt(mk.from), to: pt(mk.to), ticks: mk.ticks, length: r6(mk.length) })),
    })),
    central: r.central ? {
      points: r.central.points.map((p) => pt(p)),
      area: r6(r.central.area),
      slantedLength: r6(r.central.slantedLength),
      otherSideLength: r6(r.central.otherSideLength),
      distance: r6(r.central.distance),
      slantedSides: r.central.slantedSides.map((seg) => segment(C, seg)),
      otherSides: r.central.otherSides.map((seg) => segment(C, seg)),
    } : null,
    centralArea: r6(r.centralArea),
    slantedLength: r6(r.slantedLength),
    centralDistance: r6(r.centralDistance),
    perps: r.perps.map((pp) => ({
      from: pt(pp.from), foot: pt(pp.foot),
      lineFrom: pt(pp.lineFrom), lineTo: pt(pp.lineTo),
      distance: r6(pp.distance),
    })),
  }));

  const [s0, s1] = g.shortSides;
  const expectedCentralArea = Number.isFinite(s0) && Number.isFinite(s1) ? g.commonArea - s0 * s1 : null;
  const allTriangles = g.rects.flatMap((r) => r.triangles);
  const sortedSides = (t: Triangle) => [
    C.dist(t.points[0], t.points[1]), C.dist(t.points[1], t.points[2]), C.dist(t.points[2], t.points[0]),
  ].sort((a, b) => a - b);
  const trianglesCongruent = allTriangles.length === 4 && allTriangles.every((t) => {
    const mine = sortedSides(t), first = sortedSides(allTriangles[0]);
    return mine.every((v, i) => close(v, first[i])) && close(t.area, allTriangles[0].area);
  });
  const partitions = g.rects.every((r) => !r.degenerate && r.central !== null &&
    close(r.triangles.reduce((sum, t) => sum + t.area, 0) + r.centralArea, C.areaOf([r.A, r.B, r.C, r.D])));
  const checks = {
    bothRectanglesHaveCommonArea: !g.degenerate &&
      g.rects.every((r) => close(C.areaOf([r.A, r.B, r.C, r.D]), g.commonArea)),
    fourTrianglesCongruent: trianglesCongruent,
    triangleLegsAreTheShortSides: trianglesCongruent &&
      allTriangles.every((t) => {
        const sides = sortedSides(t);
        return close(sides[0], Math.min(s0, s1)) && close(sides[1], Math.max(s0, s1)) &&
          close(sides[2], g.slantedBase);
      }),
    piecesPartitionRectangles: partitions,
    centralAreasEqual: close(g.rects[0].centralArea, g.rects[1].centralArea),
    centralAreaFormulaHolds:
      g.rects.every((r) => close(r.centralArea, expectedCentralArea)),
    slantedSidesEqualAndMatchHypotenuse:
      close(g.rects[0].slantedLength, g.rects[1].slantedLength) &&
      close(g.slantedBase, g.rects[0].slantedLength) &&
      Number.isFinite(s0) && Number.isFinite(s1) &&
      close(g.slantedBase, Math.sqrt(s0 * s0 + s1 * s1)),
    slantedDistancesEqual: close(g.rects[0].centralDistance, g.rects[1].centralDistance),
    hintPerpsMatchCentralDistance: g.rects.every((r) => r.perps.length === 2 &&
      r.perps.every((pp) => close(pp.distance, r.centralDistance))),
    shortSidesCrossed: close(g.rects[0].otherDist, s1) && close(g.rects[1].otherDist, s0),
    inequalities: {
      short0AtMostLong1: s0 <= g.rects[1].longSide,
      short1AtMostLong0: s1 <= g.rects[0].longSide,
      strictUnlessBothSquares: g.squarePair ||
        (s0 < g.rects[1].longSide && s1 < g.rects[0].longSide),
    },
  };
  const allPiecesMatch = !g.degenerate &&
    checks.bothRectanglesHaveCommonArea && checks.fourTrianglesCongruent &&
    checks.triangleLegsAreTheShortSides && checks.piecesPartitionRectangles &&
    checks.centralAreasEqual && checks.centralAreaFormulaHolds &&
    checks.slantedSidesEqualAndMatchHypotenuse && checks.slantedDistancesEqual &&
    checks.hintPerpsMatchCentralDistance && checks.shortSidesCrossed &&
    checks.inequalities.short0AtMostLong1 && checks.inequalities.short1AtMostLong0 &&
    checks.inequalities.strictUnlessBothSquares;

  return {
    checks, allPiecesMatch,
    dots: {
      M0: pt(s.M[0]), N0: pt(s.N[0]), M1: pt(s.M[1]), N1: pt(s.N[1]),
    },
    na: s.na, colorful: s.colorful, hint: s.hint,
    commonArea: r6(g.commonArea),
    commonAreaFromSlider: r6(C.commonAreaFor(s.na)),
    degenerate: g.degenerate,
    squarePair: g.squarePair,
    shortSides: [r6(s0), r6(s1)],
    slantedBase: r6(g.slantedBase),
    expectedCentralArea: r6(expectedCentralArea),
    centralAreas: g.rects.map((r) => r6(r.centralArea)),
    centralAreaResiduals: g.rects.map((r) => sig(Number.isFinite(r.centralArea) && expectedCentralArea !== null ? r.centralArea - expectedCentralArea : NaN)),
    centralDistances: g.rects.map((r) => r6(r.centralDistance)),
    rectangles,
    description: C.describe(s),
    result: C.result(s),
  };
}

/** A diagram the core can actually cut up: no coincident dot pair. */
function live(C: Core, s: State): Reading {
  const r = reading(C, s);
  if (r.degenerate) {
    const which = s.M[0].x === s.N[0].x && s.M[1].x === s.N[1].x
      ? "both rectangles"
      : s.M[0].x === s.N[0].x ? "the first rectangle" : "the second rectangle";
    throw new Error(
      `${which} has coincident bottom dots, so its width is 0 and no rectangle of the shared area has that width: ` +
      "its height would run away to infinity and the core omits its pieces. Slide its two dots apart sideways.",
    );
  }
  return r;
}

function decomposeNote(r: Reading): string {
  const [a, b] = r.rectangles;
  const square = r.squarePair
    ? "Both rectangles are the same square, so the middle piece has collapsed to the diagonal and its area is 0. "
    : "";
  const offBoard = a.offBoard || b.offBoard
    ? "A top corner is off the board (the rectangles still check out as numbers). "
    : "";
  return (
    `Both rectangles have the common area ${r.commonArea}: ${a.width} by ${a.height} and ${b.width} by ${b.height}. ` +
    `Their short sides are ${r.shortSides[0]} and ${r.shortSides[1]}, and each rectangle is cut along a long side by the other's short side, ` +
    `so all four corner triangles have legs ${r.shortSides[0]} and ${r.shortSides[1]} and hypotenuse ${r.slantedBase}. ` +
    `Each middle parallelogram has area ${r.centralAreas[0]} (common area minus short0 x short1 = ${r.expectedCentralArea}) ` +
    `on that common slanted side, at distance ${r.centralDistances[0]} between its slanted sides, and the hint perpendiculars agree. ` +
    square + offBoard + NO_GAME
  );
}

function sliderNote(rows: Array<{ na: number; commonArea: number | null; centralArea: number | null }>): string {
  const first = rows[0], last = rows[rows.length - 1];
  return (
    `As na runs from ${first.na} to ${last.na} the common area runs from ${first.commonArea} to ${last.commonArea}, ` +
    `and each middle piece is that common area minus the product of the two short sides (${first.centralArea} at the first slider value shown). ` +
    "A rectangle's short side is whichever of its width and height is smaller, so widening the area can switch a short side from a width to a height and the pieces change in a way a fixed slice would not. " +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    decompose_rectangles: {
      describe:
        "Place the four bottom dots by their x coordinates (m0, n0 for the first rectangle and m1, n1 for the second; y is fixed at 270 because the dots only slide sideways, and omitted dots use the opening picture) and choose the area-slider value na from 10 to 90, then the real core builds both rectangles of that one common area and reports their corners, cut points, four corner triangles, middle parallelograms, hint perpendiculars, and checks that the pieces match. The two short sides are the legs of every corner triangle, the middle pieces have area commonArea − short0×short1 on the common slanted side √(short0²+short1²), and coincident dots in a pair are refused because that rectangle's height would be endless.",
      args: '{"m0":20,"n0":100,"m1":260,"n1":380,"na":50}',
      run: (args) => {
        const C = core();
        const s = buildState(C, checkArgs(args), true);
        const r = live(C, s);
        return { ...r, note: decomposeNote(r) };
      },
    },

    area_slider: {
      describe:
        "For the same four dot x coordinates (opening picture by default; this action takes no single na), run the core's setNA at each value in naValues (slider values from 10 to 90, default 10, 50 and 90) and report the common area, each rectangle's width by height, the two short sides, the slanted side, both middle-piece areas and their common distance between slanted sides. Watching a short side switch between a width and a height as the slider grows shows why the middle area is commonArea − short0×short1 rather than a fixed slice.",
      args: '{"m0":20,"n0":100,"m1":260,"n1":380,"naValues":[10,50,90]}',
      run: (args) => {
        const C = core();
        const a = checkArgs(args);
        const base = buildState(C, a, false);
        if (base.M[0].x === base.N[0].x || base.M[1].x === base.N[1].x) {
          return live(C, base); // throws the clear coincident-dots error
        }
        let values: number[];
        if (a.naValues === undefined || a.naValues === null) {
          values = [C.NA_MIN, C.NA_START, C.NA_MAX];
        } else {
          if (!Array.isArray(a.naValues) || a.naValues.length === 0 || a.naValues.length > 12) {
            throw new Error(
              `argument "naValues" must be an array of 1 to 12 area-slider values between ${C.NA_MIN} and ${C.NA_MAX}, got ${JSON.stringify(a.naValues)}`,
            );
          }
          values = a.naValues.map((v, i) => sliderNa(C, v, `argument "naValues[${i}]"`));
        }
        const rows = values.map((v) => {
          const s = C.setNA(base, v);
          const g = C.compute(s);
          return {
            na: s.na,
            commonArea: r6(g.commonArea),
            rectangles: g.rects.map((r) => ({ width: r6(r.width), height: r6(r.height) })),
            shortSides: [r6(g.shortSides[0]), r6(g.shortSides[1])],
            slantedBase: r6(g.slantedBase),
            centralAreas: g.rects.map((r) => r6(r.centralArea)),
            centralArea: r6(g.rects[0].centralArea),
            centralDistances: g.rects.map((r) => r6(r.centralDistance)),
            squarePair: g.squarePair,
            offBoard: g.rects.some((r) => r.offBoard === true),
          };
        });
        return {
          dots: { M: base.M.map((p) => pt(p)), N: base.N.map((p) => pt(p)) },
          rows,
          note: sliderNote(rows),
        };
      },
    },
  };
}

/**
 * Echo the saved fields, then rebuild the diagram with the core and re-cut it.
 * The page saves M, N, na, colorful and hint plus derived readings (common
 * area and a slim copy of each rectangle) that are echoed but not trusted:
 * the recomputed reading (rectangles, checks, centralAreas, ...) overwrites
 * those derived fields and is built from the dots and slider alone.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Rectangles state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `malformed Two Rectangles state: expected an object with M, N and na saved by the page, got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const savedDots = (raw: unknown, label: string): Pt[] => {
    if (!Array.isArray(raw) || raw.length !== 2) {
      throw new Error(
        `malformed Two Rectangles state: ${label} must be an array of the two saved bottom dots ` +
        `({ x, y } points on the row y = ${C.BASE_Y}), got ${JSON.stringify(raw)}`,
      );
    }
    return raw.map((p, i) => {
      const dot = readPoint(p, `malformed Two Rectangles state ${label}[${i}]`);
      if (dot.x < C.MARGIN || dot.x > C.WIDTH - C.MARGIN) {
        throw new Error(
          `malformed Two Rectangles state: ${label}[${i}].x must be between ${C.MARGIN} and ${C.WIDTH - C.MARGIN}, got ${JSON.stringify(dot.x)}`,
        );
      }
      return dot;
    });
  };
  const M = savedDots(state.M, "M");
  const N = savedDots(state.N, "N");
  if (state.na === undefined || state.na === null) {
    throw new Error("malformed Two Rectangles state: na (the area-slider value) is missing");
  }
  const na = sliderNa(C, state.na, "malformed Two Rectangles state na");
  const boolField = (key: string): boolean => {
    const v = state[key];
    if (v === undefined || v === null) return false;
    if (typeof v !== "boolean") {
      throw new Error(`malformed Two Rectangles state: ${key} must be true or false, got ${JSON.stringify(v)}`);
    }
    return v;
  };

  let s = C.start({ na, colorful: boolField("colorful"), hint: boolField("hint") });
  s = C.movePoint(s, "M0", M[0]);
  s = C.movePoint(s, "N0", N[0]);
  s = C.movePoint(s, "M1", M[1]);
  s = C.movePoint(s, "N1", N[1]);

  const r = reading(C, s);
  const saved = {
    M: M.map((p) => pt(p)), N: N.map((p) => pt(p)),
    na: s.na, colorful: s.colorful, hint: s.hint,
  };
  const analysis = {
    dots: r.dots,
    commonArea: r.commonArea,
    commonAreaFromSlider: r.commonAreaFromSlider,
    degenerate: r.degenerate,
    squarePair: r.squarePair,
    shortSides: r.shortSides,
    slantedBase: r.slantedBase,
    expectedCentralArea: r.expectedCentralArea,
    centralAreas: r.centralAreas,
    centralAreaResiduals: r.centralAreaResiduals,
    centralDistances: r.centralDistances,
    rectangles: r.rectangles,
    checks: r.checks,
    allPiecesMatch: r.allPiecesMatch,
    description: r.description,
    result: r.result,
  };
  if (r.degenerate) {
    return {
      ...state, stateVersion, saved, valid: false, ...analysis,
      note:
        "One rectangle in the saved position has coincident bottom dots, so its width is 0 and its height would run away to infinity; " +
        "the core omits its pieces and the reading below shows that directly. " + NO_GAME,
    };
  }
  return {
    ...state,
    stateVersion,
    saved,
    valid: true,
    ...analysis,
    note:
      "Track.state saved the four bottom dots M and N, the area slider na, and the colorful/hint ticks " +
      `(plus derived readings that are echoed above but not trusted). ` +
      `The real core rebuilds both rectangles from those dots: common area ${r.commonArea}, ` +
      `dimensions ${r.rectangles[0].width} by ${r.rectangles[0].height} and ${r.rectangles[1].width} by ${r.rectangles[1].height}, ` +
      `short sides ${r.shortSides[0]} and ${r.shortSides[1]}, middle-piece area ${r.centralAreas[0]} on the slanted side ${r.slantedBase}. ` +
      decomposeNote(r),
  };
}
