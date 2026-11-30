/*
 * run_game_logic actions and saved-position reader for Rhombi Rhombi.
 *
 * The real core is rhombi-rhombi/rhombi-rhombi-core.js, copied into
 * src/generated/cores/ at build time. N points sit on the base line y = 150;
 * over every neighbouring pair an isosceles triangle of equal legs 2R rises,
 * each row of apexes becomes the next row of bases, and the reflected lower
 * ridge completes a rhombus whose four extremes are top, bottom and the two
 * ends. Thus the last peak is equidistant from the two end points and sits
 * over their midpoint. Every number here is measured by that core, including
 * its two faithful applet quirks: a failed circle intersection adds 1 to R
 * and recomputes, and two centres within one unit in both coordinates are
 * returned as two copies of the first centre. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  n: number; percent: number; radius: number; points: Pt[];
  showStatement: boolean; showHint: boolean; moves: number; explored: boolean;
};
type Built = { c: Pt[][]; l: Pt[][]; radius: number; retries: number };
type Geometry = Built & {
  n: number; baseY: number; top: Pt; bottom: Pt; left: Pt; right: Pt;
  sides: number[]; equalSides: number; peakError: number; centered: number;
  edgesPerSide: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; BASE_Y: number;
  N_DEFAULT: number; N_MIN: number; N_MAX: number;
  PERCENT_DEFAULT: number; PERCENT_MIN: number; PERCENT_MAX: number;
  HANDLE_RADIUS: number; GAP_MIN: number; GAP_MAX_FACTOR: number; NEAR_CENTER: number;
  dist(a: Pt, b: Pt): number;
  clampN(v: number): number;
  clampPercent(v: number): number;
  circleIntersections(a: Pt, b: Pt, r: number): Pt[] | null;
  topVertex(a: Pt, b: Pt, r: number): Pt | null;
  bottomVertex(a: Pt, b: Pt, r: number): Pt | null;
  compute(points: Pt[], radius: number): Built;
  geometry(s: State): Geometry;
  start(options?: Record<string, unknown>): State;
  legalMoves(s: State): Json[];
  dragX(points: Pt[], index: number, x: number, radius: number): Pt[] | null;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, Record<string, unknown>>)["rhombi-rhombi"].RhombiRhombiCore as unknown as Core;

/** Full precision inside the core; only values we print are rounded. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const CLOSE = 1e-6;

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

function intInRange(v: number, key: string, min: number, max: number): number {
  if (!Number.isInteger(v) || v < min || v > max) {
    throw new Error(`argument "${key}" must be an integer from ${min} to ${max}, got ${v}`);
  }
  return v;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/**
 * Base points as x coordinates (the page fixes y on the base line) or as
 * { x, y } / [x, y] pairs. The core itself projects every y onto BASE_Y.
 */
function pointsArg(args: Json, key: string, count: number, baseY: number): Pt[] {
  const v = args[key];
  if (!Array.isArray(v) || v.length < count) {
    throw new Error(`argument "${key}" must be an array of at least ${count} base points`);
  }
  return v.slice(0, count).map((item, i) => {
    let x: number;
    let y = baseY;
    if (typeof item === "number" || typeof item === "string") {
      x = Number(item);
    } else if (Array.isArray(item) && item.length === 2) {
      x = Number(item[0]);
      y = Number(item[1]);
    } else if (isPlain(item)) {
      x = Number(item.x);
      if (item.y !== undefined && item.y !== null) y = Number(item.y);
    } else {
      throw new Error(`${key}[${i}] must be an x number or a point, got ${JSON.stringify(item)}`);
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`${key}[${i}] needs finite coordinates`);
    }
    return { x, y };
  });
}

/** A real core state; omitted points are randomized as on the page. */
function stateFromArgs(C: Core, args: Json, strict: boolean) {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const nAsked = numArg(args, "n", C.N_DEFAULT);
  const percentAsked = numArg(args, "percent", C.PERCENT_DEFAULT);
  const n = strict ? intInRange(nAsked, "n", C.N_MIN, C.N_MAX) : C.clampN(nAsked);
  const percent = strict ? intInRange(percentAsked, "percent", C.PERCENT_MIN, C.PERCENT_MAX) : C.clampPercent(percentAsked);
  const points = args.points === undefined || args.points === null
    ? undefined
    : pointsArg(args, "points", n, C.BASE_Y);
  const s = C.start({
    n, percent, points,
    showStatement: boolArg(args, "showStatement", false),
    showHint: boolArg(args, "showHint", false),
  });
  return {
    s,
    requested: { n: nAsked, percent: percentAsked },
    clamped: { n: s.n !== nAsked, percent: s.percent !== percentAsked, pointsSupplied: !!points },
  };
}

/** Everything the core says about one ridge, with only printed values rounded. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const topLeft = g.sides[0];
  const topRight = g.sides[3];
  const mirrored = Math.abs(g.top.x - g.bottom.x) < CLOSE && Math.abs(g.centered) < CLOSE;
  return {
    picture: {
      width: C.WIDTH, height: C.HEIGHT, baseY: C.BASE_Y,
      n: s.n, percent: s.percent, radius: r6(s.radius), retries: g.retries,
      handleHitRadius: C.HANDLE_RADIUS,
      dragGapMin: C.GAP_MIN, dragGapMax: r6(C.GAP_MAX_FACTOR * s.radius),
    },
    basePoints: s.points.map(pt),
    ridge: {
      upperRows: g.c.map((row) => row.map(pt)),
      reflectedRows: g.l.map((row) => row.map(pt)),
      rowCounts: g.c.map((row) => row.filter(Boolean).length),
      rounds: s.n - 1,
      edgesPerSide: g.edgesPerSide,
      legLength: r6(2 * g.radius),
    },
    extremes: {
      top: pt(g.top), bottom: pt(g.bottom), left: pt(g.left), right: pt(g.right),
      sides: g.sides.map(r6),
      sideSpread: r6(g.equalSides),
      midpointX: r6((g.left.x + g.right.x) / 2),
      peakToLeft: r6(topLeft), peakToRight: r6(topRight),
      peakDistanceDifference: r6(Math.abs(topLeft - topRight)),
      peakError: r6(g.peakError),
      mirrorErrorX: r6(Math.abs(g.top.x - g.bottom.x)),
      mirrorErrorY: r6(g.centered),
    },
    claims: {
      peakEquidistant: Math.abs(topLeft - topRight) < CLOSE,
      rhombusOfExtremes: g.equalSides < CLOSE,
      peakOverMidpoint: g.peakError < CLOSE,
      mirrorSymmetric: mirrored,
      roundsAreNMinusOne: g.edgesPerSide === s.n - 1,
    },
    switches: { showStatement: s.showStatement, showHint: s.showHint },
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

const RIDGE_NOTE =
  "Over each gap stands an isosceles triangle whose two equal legs are 2R; the apexes of one row become the bases of the next, so N points leave one peak after N-1 rounds. Reflecting the ridge in the base line makes the four extreme points top, bottom and the two ends a rhombus: its diagonals are the base line and the vertical through the peak. Half of it is the isosceles triangle whose apex is therefore the same distance from both end points. No claim on the ported page was found false over the applet's own point ranges; the two changes on the page are presentation only — an added New ridge button for its reset, and dots drawn larger than the applet's five-unit hit spots so they stay touch-sized.";
const MIRROR_NOTE =
  "The core builds an upper triangular array and its reflected lower array from the same equal-radius circle intersections. Each upper apex has a lower apex at the same x and equally far below the base line, every leg in every row has length 2R, and each row has one fewer apex. Hint only draws that reflected half; Statement only draws the two equal-side marks, so neither switch changes the geometry.";
const DRAG_NOTE =
  "The page's drag rule nudges a point by just three units when a neighbouring gap falls below 3 or above 3.8R, then recomputes the ridge; if two circles then fail to meet the core's retry grows R by one. Through any legal drag the peak remains exactly over the midpoint of the two extreme base points — the tip suggested on the page.";
const QUIRK_NOTE =
  "Two faithful applet habits survive: when two equal circles do not meet, Compute() adds 1 to R and starts the whole ridge again; and GeoSDoub.Intersect() returns two copies of the first centre when both coordinate differences are at most one, collapsing that vertex onto the base line. Those close points lie outside the applet's three-unit drag gaps, so they do not contradict the page's equidistance claim for the pictures the applet itself generates.";
const OPTION_NOTE =
  "The applet offers N from 3 to 10 and a size from 5 to 105 percent. Changing percent only rescales the radius by new/old (50 to 105 multiplies by 2.1, 50 to 5 divides by ten); changing N or pressing reset returns the size to 50 and makes fresh random points. Toggles and drags end the demonstration as 'done'; there is no win or loss.";

/** A repeatable stand-in for Math.random so control moves can be demonstrated. */
function seeded(seed: number): () => number {
  let state = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function actions(): GameActions {
  return {
    peak_rhombus: {
      describe:
        "Build the ridge from N points on the base line (default: the four points saved by the page) and measure the final peak, the reflected rhombus and the equality behind the page's claim: the peak's distances to the two extreme base points agree, the four sides top-left-bottom-right agree, and the peak sits over the midpoint of the ends. Each round uses isosceles triangles with equal legs 2R; pass n, percent, points and the two checkbox switches to measure another picture. The two page additions are only presentational: New ridge (the applet's reset) and larger touch-sized dots; no page claim was false.",
      args: '{"n":4,"points":[107.39245755417461,143.3814043071378,183.87822413400286,234.9964934877237],"showStatement":true}',
      run: (args) => {
        const C = core();
        const { s, clamped } = stateFromArgs(C, args, true);
        return { ...reading(C, s), clamped, note: RIDGE_NOTE };
      },
    },

    reflected_half: {
      describe:
        "Build a five-point ridge and compare every upper apex with its mirror in the base line. The core's two triangular arrays have one fewer apex in each row, each leg has length 2R, and each lower vertex has the same x and an equally distant y on the other side of the line; top and bottom therefore share a vertical diagonal of the rhombus. Tick Hint to draw the reflected half or Statement to draw the equal-side marks; either switch changes only the drawing, not these measurements.",
      args: '{"n":5,"points":[100,140,180,220,260],"showHint":true,"showStatement":true}',
      run: (args) => {
        const C = core();
        const { s } = stateFromArgs(C, args, true);
        const r = reading(C, s);
        const g = C.geometry(s);
        let maxLegResidual = 0;
        for (let i = 1; i < g.n; i++) {
          for (let j = 0; j < g.n - i; j++) {
            const apex = g.c[i][j];
            maxLegResidual = Math.max(maxLegResidual,
              Math.abs(C.dist(apex, g.c[i - 1][j]) - 2 * g.radius),
              Math.abs(C.dist(apex, g.c[i - 1][j + 1]) - 2 * g.radius));
          }
        }
        return {
          n: s.n,
          rows: r.ridge.rowCounts,
          radius: r.picture.radius,
          legLength: r.ridge.legLength,
          maxLegResidual: r6(maxLegResidual),
          allLegsEqual: maxLegResidual < CLOSE,
          mirror: {
            maxXDifference: r.extremes.mirrorErrorX,
            maxYSumMinus2BaseY: r.extremes.mirrorErrorY,
            exactMirror: r.extremes.mirrorErrorX < CLOSE && r.extremes.mirrorErrorY < CLOSE,
          },
          top: r.extremes.top, bottom: r.extremes.bottom,
          peakOverMidpoint: r.claims.peakOverMidpoint,
          switches: r.switches,
          moves: r.moves, result: r.result,
          note: MIRROR_NOTE,
        };
      },
    },

    drag_end_point: {
      describe:
        "Drag one base point through the core's own move (default: the last of the page's four saved points out to x = 270) and compare the peak before and after. The core permits only one three-unit nudge when a gap is below 3 or above 3.8R, then rebuilds the ridge, growing R by one if two circles no longer meet; even so the peak stays exactly over the midpoint of the two end points. Pass index, x, n, points, percent and the switches to try another drag.",
      args: '{"n":4,"points":[107.39245755417461,143.3814043071378,183.87822413400286,234.9964934877237],"index":3,"x":270}',
      run: (args) => {
        const C = core();
        const { s } = stateFromArgs(C, args, true);
        const index = intInRange(numArg(args, "index"), "index", 0, s.n - 1);
        const x = numArg(args, "x");
        const nudged = C.dragX(s.points, index, x, s.radius);
        if (!nudged) throw new Error('argument "x" must be a finite number');
        const next = C.move(s, { type: "point", index, x });
        if (!next) throw new Error("the core refused that drag of a base point");
        const rebuilt = C.compute(nudged, s.radius);
        const before = reading(C, s);
        const after = reading(C, next);
        const neighbour = index > 0 ? nudged[index - 1].x : nudged[index + 1]?.x;
        const gapAfter = neighbour === undefined ? null : Math.abs(nudged[index].x - neighbour);
        return {
          requested: { index, x: r6(x) },
          drag: {
            index, xBefore: before.basePoints[index]?.x, xAfter: after.basePoints[index]?.x,
            gapAfter: gapAfter === null ? null : r6(gapAfter),
            maxGap: r6(C.GAP_MAX_FACTOR * s.radius),
            threeUnitNudge: Math.abs(nudged[index].x - x) === C.GAP_MIN,
            radiusBefore: before.picture.radius, radiusAfter: after.picture.radius,
            retriesForDraggedPicture: rebuilt.retries,
            radiusNeededForDraggedPicture: r6(rebuilt.radius),
          },
          beforePeak: before.extremes.top,
          beforeMidpointX: before.extremes.midpointX,
          afterPeak: after.extremes.top,
          afterMidpointX: after.extremes.midpointX,
          peakStillEquidistant: after.claims.peakEquidistant && after.claims.peakOverMidpoint,
          afterSides: after.extremes.sides,
          moves: after.moves, result: after.result,
          note: DRAG_NOTE,
        };
      },
    },

    applet_quirks: {
      describe:
        "Demonstrate the applet's two computational quirks with the real core. Starting from R = 20 with points 150, 150.5, 151, 300 the equal circles cannot meet, so the core adds 1 to R eighteen times before the ridge builds at R = 38; separately, two centres within one unit in both coordinates are returned as two copies of the first centre, and a ridge built from points 100, 100.2, 100.4 collapses with its peak on the base line. Pass points, radius, collapsePoints and probeRadius to measure other cases. Those close points are outside the applet's own three-unit drag gaps, so the page's equidistance claim is not false for the pictures it generates.",
      args: '{"points":[150,150.5,151,300],"radius":20,"collapsePoints":[100,100.2,100.4],"probeRadius":20}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const initial = numArg(args, "radius", 20);
        if (!(initial > 0)) throw new Error('argument "radius" must be positive');
        const probeRadius = numArg(args, "probeRadius", 20);
        if (!(probeRadius > 0)) throw new Error('argument "probeRadius" must be positive');
        if (!Array.isArray(args.points) || args.points.length < 3) {
          throw new Error('argument "points" must be an array of at least 3 base points');
        }
        const points = pointsArg(args, "points", args.points.length, C.BASE_Y);
        const built = C.compute(points, initial);
        let largestGap = 0;
        for (let i = 1; i < points.length; i++) largestGap = Math.max(largestGap, points[i].x - points[i - 1].x);
        const seededState = C.start({ n: points.length, points });

        const close = args.collapsePoints === undefined || args.collapsePoints === null
          ? [{ x: 100, y: C.BASE_Y }, { x: 100.2, y: C.BASE_Y }, { x: 100.4, y: C.BASE_Y }]
          : pointsArg({ collapsePoints: args.collapsePoints }, "collapsePoints", 3, C.BASE_Y);
        const a = { x: close[0].x, y: C.BASE_Y };
        const b = { x: a.x + 0.5, y: C.BASE_Y + 0.5 };
        const pair = C.circleIntersections(a, b, probeRadius);
        const top = C.topVertex(a, b, probeRadius);
        const bottom = C.bottomVertex(a, b, probeRadius);
        const collapsed = reading(C, C.start({ n: 3, points: close.slice(0, 3) }));
        return {
          retry: {
            initialRadius: r6(initial), finalRadius: r6(built.radius),
            retries: built.retries, added: r6(built.radius - initial),
            largestGap: r6(largestGap), radiusNeededForGap: r6(largestGap / 4),
            seededRadius: r6(seededState.radius),
            seededRetries: C.geometry(seededState).retries,
            growsUntilCirclesMeet: built.radius >= largestGap / 4,
          },
          centreCopy: {
            nearCentreTolerance: C.NEAR_CENTER,
            centres: [pt(a), pt(b)],
            intersections: pair ? pair.map(pt) : null,
            twoCopiesOfFirstCentre: !!pair && pair.length === 2 &&
              C.dist(pair[0], a) === 0 && C.dist(pair[1], a) === 0,
            topVertex: pt(top), bottomVertex: pt(bottom),
            bothVerticesAreTheCentre: !!top && !!bottom &&
              C.dist(top, a) === 0 && C.dist(bottom, a) === 0,
          },
          collapsedRidge: {
            basePoints: collapsed.basePoints,
            top: collapsed.extremes.top, bottom: collapsed.extremes.bottom,
            sides: collapsed.extremes.sides,
            sideSpread: collapsed.extremes.sideSpread,
            peakError: collapsed.extremes.peakError,
            rhombusOfExtremes: collapsed.claims.rhombusOfExtremes,
          },
          note: QUIRK_NOTE,
        };
      },
    },

    option_ranges: {
      describe:
        "Exercise the applet's controls with the real core: N is clamped to 3..10 and size to 5..105 percent; percent scales the radius by new/old with no new points, while changing N or pressing reset returns the size to 50 and makes new random points (a seed argument makes those reproducible here). Checkboxes and other changes end the illustration as 'done'. Pass n, percent, points and seed to try another setup.",
      args: '{"n":4,"percent":50,"points":[100,140,180,220,260,300,340,380,400,420],"seed":42}',
      run: (args) => {
        const C = core();
        const { s } = stateFromArgs(C, args, false);
        const seed = Math.trunc(numArg(args, "seed", 42));
        const p5 = C.move(s, { type: "percent", value: 5 });
        const p105 = C.move(s, { type: "percent", value: 105 });
        const n3 = C.move(s, { type: "n", value: 2, random: seeded(seed + 1) });
        const n10 = C.move(s, { type: "n", value: 999, random: seeded(seed + 2) });
        const statement = C.move(s, { type: "toggle", key: "statement" });
        const hint = statement && C.move(statement, { type: "toggle", key: "hint" });
        const reset = hint && C.move(hint, { type: "reset", random: seeded(seed + 3) });
        if (!p5 || !p105 || !n3 || !n10 || !statement || !hint || !reset) {
          throw new Error("the core refused one of the applet's controls");
        }
        const pointsUnchanged = p5.points.every((p, i) => p.x === s.points[i].x);
        return {
          ranges: {
            n: [C.N_MIN, C.N_MAX], percent: [C.PERCENT_MIN, C.PERCENT_DEFAULT, C.PERCENT_MAX],
            radiusAtStart: r6(s.radius), handleHitRadius: C.HANDLE_RADIUS,
            dragGapMin: C.GAP_MIN, dragGapMaxAtStart: r6(C.GAP_MAX_FACTOR * s.radius),
          },
          clamps: {
            nBelow: C.clampN(2), nAbove: C.clampN(999),
            percentBelow: C.clampPercent(-4), percentAbove: C.clampPercent(999),
          },
          size: {
            at5: { percent: p5.percent, radius: r6(p5.radius), factor: r6(p5.radius / s.radius) },
            at105: { percent: p105.percent, radius: r6(p105.radius), factor: r6(p105.radius / s.radius) },
            pointsUnchanged,
            retriesWhenRebuiltAtScaledRadius: C.geometry(p5).retries,
          },
          count: {
            from2: { n: n3.n, percent: n3.percent, radius: r6(n3.radius), points: n3.points.map((p) => r6(p.x)) },
            from999: { n: n10.n, percent: n10.percent, radius: r6(n10.radius), points: n10.points.map((p) => r6(p.x)) },
          },
          toggles: {
            statement: statement.showStatement, hint: hint.showHint,
            moves: hint.moves, result: C.result(hint),
          },
          reset: {
            n: reset.n, percent: reset.percent, radius: r6(reset.radius),
            points: reset.points.map((p) => r6(p.x)),
            switchesKept: reset.showStatement && reset.showHint,
            moves: reset.moves, result: C.result(reset),
          },
          legalMoves: C.legalMoves(s).map((m) => String(m.type)),
          note: OPTION_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that ridge with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Rhombi Rhombi state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("state must be an object");
  const C = core();
  const n = intInRange(numArg(state, "n"), "n", C.N_MIN, C.N_MAX);
  const percent = intInRange(numArg(state, "percent"), "percent", C.PERCENT_MIN, C.PERCENT_MAX);
  const savedRadius = numArg(state, "radius");
  if (!(savedRadius > 0)) throw new Error('state "radius" must be positive');
  const points = pointsArg(state, "points", n, C.BASE_Y);
  const showStatement = boolArg(state, "showStatement", false);
  const showHint = boolArg(state, "showHint", false);
  const moves = numArg(state, "moves", 0);
  if (!Number.isInteger(moves) || moves < 0) throw new Error('state "moves" must be a non-negative integer');
  const explored = boolArg(state, "explored", false);

  const s = C.start({ n, percent, points, showStatement, showHint });
  s.moves = moves;
  s.explored = explored;
  return {
    stateVersion,
    // Exactly what the page saved with Track.state(state).
    n, percent, radius: r6(savedRadius), points: points.map(pt),
    showStatement, showHint, moves, explored,
    reading: {
      ...reading(C, s),
      radiusFromCore: r6(s.radius),
      savedRadiusMatchesCore: r6(s.radius) === r6(savedRadius),
      note:
        "Track.state saves N, the size percent, the radius, the base points and the two checkbox flags with the move and explored counters; the core rebuilds the triangular ridge and its reflection from the point positions and re-measures the peak's equal distances, the rhombus of extremes and the mirror symmetry. "
        + `${RIDGE_NOTE} ${MIRROR_NOTE}`,
    },
  };
}
