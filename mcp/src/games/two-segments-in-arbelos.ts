/*
 * run_game_logic actions and saved-position reader for Two Segments In
 * Arbelos, Bogomolny's TwoSegmentsInArbelos applet.
 *
 * The real core is two-segments-in-arbelos/two-segments-in-arbelos-core.js,
 * copied into src/generated/cores/ at build time; every point and length
 * below is measured by it, never recomputed here. Coordinates are board
 * units of the page's 400 x 300 SVG, with y down: A = (70, 260) and
 * B = (330, 260) are fixed, C is the one draggable point on the baseline
 * AB, and the page holds C at least 10 units in from either end.
 *
 * Semicircles on AB, AC and BC (all above the baseline) make the arbelos.
 * L is the upright line through C. To its right sits the largest circle S
 * that fits in that lobe: tangent to L, externally tangent to the BC
 * semicircle at D, and internally tangent to the big semicircle at T. Its
 * centre is F and its radius r. Extending the line G-F (G is the BC
 * semicircle's centre, so G-D-F-E are collinear) meets L at E, and the
 * claim is DE = AC. Pythagoras in triangles FGM and FHM forces
 * r = a*b/(a+b) (with a = AC/2, b = BC/2, R = AB/2 = a+b) and centre height
 * FM = 2*sqrt(b*r); similar triangles FGM and ECG then give
 * (b+r)/(b-r) = (b+w)/b for w = DE, and the two expressions for r agree
 * only when w = 2*a, i.e. DE = AC, wherever C sits between A and B. The
 * left-hand lobe holds Archimedes' twin: the same radius r, tangent to L,
 * the AC semicircle and the big semicircle, but centre height
 * 2*sqrt(a*r), so the twins stand at the same height only when a = b
 * (C at the midpoint of AB). This is an illustration, not a game: there is
 * no win or loss, and the tracker records exploration. See _shared.ts for
 * the module shape.
 *
 * What the page saves (Track.state in two-segments-in-arbelos.js) is the
 * whole construction: A, B, C, the centres K, G, H, the twin centres
 * F and FLeft, M, D, E, T, the lengths a, b, R, r, w, y, the five circles,
 * and options { names, hint }. Only A, B and C are needed to rebuild it:
 * F, D, E, T and the rest all follow from where C sits on AB.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Construction = {
  A: Pt; B: Pt; C: Pt; K: Pt; G: Pt; H: Pt;
  a: number; b: number; R: number; r: number;
  F: Pt; FLeft: Pt; M: Pt; D: Pt; E: Pt; T: Pt;
  w: number; y: number;
  circles: { big: Circle; left: Circle; right: Circle; twin: Circle; twinLeft: Circle };
};
type State = { C: Pt; names: boolean; hint: boolean; explored: boolean };
type Core = {
  VIEW: { width: number; height: number };
  BASE_Y: number; A: Pt; B: Pt; GAP: number; START_X: number;
  start(): State;
  move(s: State, p: Pt): State;
  project(p: Pt): Pt | null;
  construct(a: Pt, b: Pt, c: Pt): Construction | null;
  geometry(s: State): Construction | null;
  describe(s: State): string;
  distance(p: Pt, q: Pt): number;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["two-segments-in-arbelos"].TwoSegmentsInArbelosCore as unknown as Core;

const NO_GAME =
  "This is a demo picture, not a win-or-loss game: dragging C is exploration, and the tracker records the drawing as done once C has moved.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const near = (x: number, y: number): boolean =>
  Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs a finite numeric coordinate, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs a finite numeric coordinate, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({ x, y }) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/**
 * The requested C for an action: a bare number is its x on the baseline, a
 * point is [x, y] or { x, y }, and omitting it gives the applet's opening
 * position. The core's own project() then puts it on the baseline and
 * clamps it GAP units in from A and B, exactly as a drag on the page does.
 */
function requestedC(C: Core, args: Json): Pt {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with an optional "C" (an x, [x, y] or { x, y })');
  }
  const raw = args.C;
  if (raw === undefined || raw === null) return { ...C.start().C };
  if (typeof raw === "number" || typeof raw === "string") {
    return { x: coord(raw, 'argument "C"'), y: C.BASE_Y };
  }
  return readPoint(raw, 'argument "C"');
}

/** Build the construction for the page's fixed A and B and the requested C. */
function liveConstruction(C: Core, args: Json) {
  const requested = requestedC(C, args);
  const projected = C.project(requested);
  if (!projected) {
    throw new Error(`argument "C" must be a finite point, got ${JSON.stringify(requested)}`);
  }
  const g = C.construct(C.A, C.B, projected);
  if (!g) {
    throw new Error(
      `C must lie strictly between A (${C.A.x}, ${C.A.y}) and B (${C.B.x}, ${C.B.y}) on the baseline; ` +
      `the core projects the drag onto the baseline and clamps it ${C.GAP} units in from each end, so this should not happen`,
    );
  }
  return { g, requested, projected };
}

type Reading = ReturnType<typeof reading>;

/** One construct() call, measured and checked with the core's own distances. */
function reading(C: Core, g: Construction) {
  const dist = (p: Pt, q: Pt): number => C.distance(p, q);
  const AC = dist(g.A, g.C), BC = dist(g.C, g.B), AB = dist(g.A, g.B);
  const GF = dist(g.G, g.F), FH = dist(g.H, g.F), GM = dist(g.G, g.M);
  const GE = dist(g.G, g.E), GC = dist(g.C, g.G);
  const leftFoot: Pt = { x: g.FLeft.x, y: g.A.y };
  const leftHeight = dist(g.FLeft, leftFoot);
  const rFormula = g.a * g.b / (g.a + g.b);
  const rightHeightFormula = 2 * Math.sqrt(g.b * g.r);
  const leftHeightFormula = 2 * Math.sqrt(g.a * g.r);
  const ratioGF_GM = GF / GM, ratioGE_GC = GE / GC;
  const ratioFormula1 = (g.b + g.r) / (g.b - g.r);
  const ratioFormula2 = (g.b + g.w) / g.b;
  const tangenciesHold =
    near(GF, g.b + g.r) && near(FH, g.R - g.r) &&
    near(dist(g.C, g.M), g.r) && near(dist(g.G, g.M), g.b - g.r) &&
    near(dist(g.G, g.D), g.b) && near(dist(g.F, g.D), g.r) &&
    near(dist(g.H, g.T), g.R) && near(dist(g.F, g.T), g.r) &&
    near(dist(g.K, g.FLeft), g.a + g.r) && near(dist(g.H, g.FLeft), g.R - g.r);
  const pageEndpoints =
    near(dist(g.A, C.A), 0) && near(dist(g.B, C.B), 0);
  return {
    g,
    points: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), K: pt(g.K), G: pt(g.G), H: pt(g.H),
      F: pt(g.F), FLeft: pt(g.FLeft), M: pt(g.M), D: pt(g.D), E: pt(g.E), T: pt(g.T),
    },
    circles: {
      big: { centre: pt(g.circles.big.c), radius: round(g.circles.big.r) },
      left: { centre: pt(g.circles.left.c), radius: round(g.circles.left.r) },
      right: { centre: pt(g.circles.right.c), radius: round(g.circles.right.r) },
      twin: { centre: pt(g.circles.twin.c), radius: round(g.circles.twin.r) },
      twinLeft: { centre: pt(g.circles.twinLeft.c), radius: round(g.circles.twinLeft.r) },
    },
    lengths: {
      a_ACover2: round(g.a), b_BCover2: round(g.b), R_ABover2: round(g.R),
      r: round(g.r), FM_centreHeight: round(g.y), DE_w: round(g.w),
      AC: round(AC), BC: round(BC), AB: round(AB),
    },
    cFractionAlongAB: round((g.C.x - g.A.x) / (g.B.x - g.A.x)),
    formula: {
      r: round(g.r),
      rFromAB: round(rFormula),
      rResidual: sig(g.r - rFormula),
      centreHeight: round(g.y),
      twoSqrtBr: round(rightHeightFormula),
      centreHeightResidual: sig(g.y - rightHeightFormula),
      leftCentreHeight: round(leftHeight),
      twoSqrtAr: round(leftHeightFormula),
      leftCentreHeightResidual: sig(leftHeight - leftHeightFormula),
    },
    deVsAc: {
      DE: round(g.w), AC: round(AC), twoA: round(2 * g.a),
      residual: sig(g.w - AC), equal: near(g.w, AC),
    },
    tangencies: {
      rightTwin: {
        GF: round(GF), bPlusR: round(g.b + g.r),
        FH: round(FH), RminusR: round(g.R - g.r),
        GD: round(dist(g.G, g.D)), FD: round(dist(g.F, g.D)),
        HT: round(dist(g.H, g.T)), FT: round(dist(g.F, g.T)),
        CM: round(dist(g.C, g.M)),
      },
      leftTwin: {
        KFLeft: round(dist(g.K, g.FLeft)), aPlusR: round(g.a + g.r),
        HFLeft: round(dist(g.H, g.FLeft)), RminusR: round(g.R - g.r),
        horizontalGapFromL: round(Math.abs(g.FLeft.x - g.C.x)),
      },
      eOnUpright: {
        Ex: round(g.E.x), Cx: round(g.C.x), residual: sig(g.E.x - g.C.x),
        onLine: near(g.E.x, g.C.x),
      },
      similarRatios: {
        GFoverGM: round(ratioGF_GM), GEoverGC: round(ratioGE_GC),
        bPlusRoverBMinusR: round(ratioFormula1), bPlusWoverB: round(ratioFormula2),
        hold: near(ratioGF_GM, ratioGE_GC) && near(ratioGF_GM, ratioFormula1) && near(ratioGF_GM, ratioFormula2),
      },
      holds: tangenciesHold,
    },
    twins: {
      right: { centre: pt(g.F), radius: round(g.r), centreHeight: round(g.y) },
      left: { centre: pt(g.FLeft), radius: round(g.circles.twinLeft.r), centreHeight: round(leftHeight) },
      sameRadius: near(g.circles.twin.r, g.circles.twinLeft.r),
      sameHeight: near(g.y, leftHeight),
      heightDifference: sig(g.y - leftHeight),
    },
    holds: {
      deEqualsAc: near(g.w, AC),
      radiusFormula: near(g.r, rFormula),
      centreHeightFormula: near(g.y, rightHeightFormula) && near(leftHeight, leftHeightFormula),
      tangencies: tangenciesHold,
      eOnUpright: near(g.E.x, g.C.x),
      twinsSameRadius: near(g.circles.twin.r, g.circles.twinLeft.r),
      aPlusBEqualsR: near(g.a + g.b, g.R),
    },
    pageStatus: pageEndpoints
      ? C.describe({ C: g.C, names: true, hint: true, explored: false })
      : null,
  };
}

function constructionNote(r: Reading): string {
  const L = r.lengths, F = r.formula;
  return (
    `With a = AC/2 = ${L.a_ACover2} and b = BC/2 = ${L.b_BCover2} (so R = AB/2 = ${L.R_ABover2}), the core's twin ` +
    `circle S has centre F = (${r.points.F!.x}, ${r.points.F!.y}) and radius r = ${L.r}; ` +
    `a*b/(a+b) = ${F.rFromAB} (residual ${F.rResidual}) and its centre height FM = ${L.FM_centreHeight} against ` +
    `2*sqrt(b*r) = ${F.twoSqrtBr}. It touches the BC semicircle at D = (${r.points.D!.x}, ${r.points.D!.y}) and the big ` +
    `semicircle at T = (${r.points.T!.x}, ${r.points.T!.y}), and the line G-D-F meets the upright through C at ` +
    `E = (${r.points.E!.x}, ${r.points.E!.y}). The measured DE = ${r.deVsAc.DE} equals AC = ${r.deVsAc.AC} ` +
    `(residual ${r.deVsAc.residual}), at C fraction ${r.cFractionAlongAB} along AB. ` + NO_GAME
  );
}

function twinsNote(r: Reading): string {
  const t = r.twins;
  return (
    `The right-hand twin S has centre F = (${t.right.centre!.x}, ${t.right.centre!.y}), radius ${t.right.radius} and ` +
    `centre height ${t.right.centreHeight} (= 2*sqrt(b*r)); the left-hand twin has centre ` +
    `FLeft = (${t.left.centre!.x}, ${t.left.centre!.y}), the same radius ${t.left.radius}, but centre height ` +
    `${t.left.centreHeight} (= 2*sqrt(a*r)). The heights differ by ${t.heightDifference} here; they are equal ` +
    `(sameHeight = ${t.sameHeight}) only when a = b, i.e. C is the midpoint of AB. ` +
    `Both are tangent to the upright line through C. ` + NO_GAME
  );
}

export function actions(): GameActions {
  return {
    twin_circle: {
      describe:
        "Place C on the page's baseline AB (A = (70, 260), B = (330, 260) on the 400 x 300 board; C as an x number, [x, y] or { x, y }, omitted for the opening C at x = 213, projected onto the baseline and clamped 10 units in from each end as a drag is), then run the real core's construct() and report every point (centres K, G, H, twin centre F, M, touch points D and T, and E where line G-F meets the upright through C), the five circles, and the lengths a = AC/2, b = BC/2, R, r, FM and DE. It checks r = a*b/(a+b), FM = 2*sqrt(b*r), the tangencies and the similar-triangle ratios, and that DE equals AC. This is a demo drawing, not a game.",
      args: '{"C":{"x":218,"y":260}}',
      run: (args) => {
        const C = core();
        const { g, requested, projected } = liveConstruction(C, args);
        const r = reading(C, g);
        return {
          ...r,
          requestedC: pt(requested),
          projectedC: pt(projected),
          note: constructionNote(r),
        };
      },
    },

    archimedes_twins: {
      describe:
        "For the same placement of C as in twin_circle, compare the right-hand twin circle S with its left-hand twin across the upright line through C: both centres, the shared radius r, and the two centre heights 2*sqrt(b*r) and 2*sqrt(a*r) with their tangency distances to the upright, the AC and BC semicircles and the big semicircle. The radii are always equal; the heights are equal only when C is the midpoint of AB (a = b).",
      args: '{"C":{"x":218,"y":260}}',
      run: (args) => {
        const C = core();
        const { g, requested, projected } = liveConstruction(C, args);
        const r = reading(C, g);
        return {
          points: { A: r.points.A, B: r.points.B, C: r.points.C },
          lengths: r.lengths,
          twins: r.twins,
          tangencies: r.tangencies,
          deVsAc: r.deVsAc,
          holds: r.holds,
          requestedC: pt(requested),
          projectedC: pt(projected),
          note: twinsNote(r),
        };
      },
    },
  };
}

/** The display options the page saves: { names, hint } nested, or top-level names/hint. */
function readOptions(src: Json): { names?: boolean; hint?: boolean } {
  const boxes: { names?: boolean; hint?: boolean } = {};
  const from = (raw: unknown, label: string): void => {
    if (raw === undefined || raw === null) return;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`Two Segments In Arbelos: malformed position, ${label} must be an object, got ${JSON.stringify(raw)}`);
    }
    const o = raw as Json;
    for (const k of ["names", "hint"] as const) {
      if (o[k] !== undefined) {
        if (typeof o[k] !== "boolean") {
          throw new Error(`Two Segments In Arbelos: malformed position, saved ${k} must be true or false, got ${JSON.stringify(o[k])}`);
        }
        boxes[k] = o[k];
      }
    }
  };
  from(src.options, "saved options");
  from(src, "saved options");
  return boxes;
}

/**
 * Echo the saved fields, then rebuild the construction from the saved
 * A, B and C with the core's construct() (the page's geometry() is the
 * special case with its fixed endpoints). Saved derived points and lengths
 * are audited against the rebuild, not trusted. A wrong version or a
 * malformed saved position is an Error, never a silent fallback.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Segments In Arbelos state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `Two Segments In Arbelos: malformed position, state must be the object saved by Track.state, got ${JSON.stringify(state)}`,
    );
  }
  const src = state;
  const C = core();
  if (src.C === undefined || src.C === null) {
    throw new Error('Two Segments In Arbelos: malformed position, saved state has no "C" point to rebuild from');
  }
  const savedC = readPoint(src.C, "saved C");
  const savedA = src.A === undefined || src.A === null ? { ...C.A } : readPoint(src.A, "saved A");
  const savedB = src.B === undefined || src.B === null ? { ...C.B } : readPoint(src.B, "saved B");
  const options = readOptions(src);

  const g = C.construct(savedA, savedB, savedC);
  if (!g) {
    throw new Error(
      "Two Segments In Arbelos: malformed position, saved A, B and C must be finite points on one horizontal line " +
      `with A.x < C.x < B.x (got A = ${JSON.stringify(savedA)}, B = ${JSON.stringify(savedB)}, C = ${JSON.stringify(savedC)}); ` +
      "the core builds no arbelos there",
    );
  }
  const r = reading(C, g);

  // Audit whatever derived points/lengths the page saved against the rebuild.
  const derivedPoints = ["K", "G", "H", "F", "FLeft", "M", "D", "E", "T"] as const;
  let maxDeviation: number | null = null;
  for (const key of derivedPoints) {
    if (src[key] === undefined || src[key] === null) continue;
    const saved = readPoint(src[key], `saved ${key}`);
    const dev = C.distance(saved, g[key]);
    maxDeviation = maxDeviation === null ? dev : Math.max(maxDeviation, dev);
  }
  const derivedLengths: Array<[string, number]> = [
    ["a", g.a], ["b", g.b], ["R", g.R], ["r", g.r], ["w", g.w], ["y", g.y],
  ];
  for (const [key, rebuilt] of derivedLengths) {
    if (src[key] === undefined || src[key] === null) continue;
    const saved = coord(src[key], `saved ${key}`);
    const dev = Math.abs(saved - rebuilt);
    maxDeviation = maxDeviation === null ? dev : Math.max(maxDeviation, dev);
  }
  const savedDerivedAgreesWithCore =
    maxDeviation === null ? null : maxDeviation <= 1e-6;

  return {
    ...src,
    stateVersion,
    saved: { A: pt(savedA), B: pt(savedB), C: pt(savedC) },
    options,
    savedDerivedAgreesWithCore,
    savedDerivedMaxDeviation: sig(maxDeviation),
    points: r.points,
    circles: r.circles,
    lengths: r.lengths,
    cFractionAlongAB: r.cFractionAlongAB,
    formula: r.formula,
    deVsAc: r.deVsAc,
    tangencies: r.tangencies,
    twins: r.twins,
    holds: r.holds,
    pageStatus: r.pageStatus,
    note:
      "Track.state saved the whole construction (A, B, C, centres, twin centres, touch points, lengths a, b, R, r, w, y, circles and options); " +
      `only A, B and C are needed to rebuild it, and the saved derived fields agree with the rebuild within 1e-6: ${savedDerivedAgreesWithCore}. ` +
      constructionNote(r) + " " + twinsNote(r),
  };
}
