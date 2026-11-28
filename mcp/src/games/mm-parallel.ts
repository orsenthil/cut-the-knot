/*
 * run_game_logic actions and saved-position reader for MM Parallel.
 *
 * The real core is mm-parallel/mm-parallel-core.js ("A Versatile Theorem"),
 * copied into src/generated/cores/ at build time. E slides on line AD and F on
 * line BC; with K = AF ∩ CE and H = BE ∩ DF the page claims HK ∥ AB when ABCD
 * is a rectangle, and still when ABCD is any parallelogram. In general H, K
 * and AB ∩ CD are collinear (Pappus), so AB, CD and HK meet at one point, or
 * are all parallel when AB ∥ CD.
 *
 * The core keeps two applet quirks verbatim: GeoSDoub.Intersect returns NaN
 * when |det| < 1 (not merely when det is zero), and init() sets C.y = width -
 * D.y rather than height - D.y. Every number below comes from the real core.
 * See _shared.ts for the module shape. This is an illustration: no win or loss.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Options = { showNames: boolean; keepParallel: boolean };
type State = {
  A: Point; B: Point; C: Point; D: Point; E: Point; F: Point;
  options: Options; explored: boolean;
};
type Claims = {
  wellDefined: boolean; parallelogram: boolean; hkParallelAB: boolean;
  concurrent: boolean; eOnAD: boolean; fOnBC: boolean;
};
type Geometry = {
  A: Point; B: Point; C: Point; D: Point; E: Point; F: Point; H: Point; K: Point;
  KH: Point[];
  lines: Record<string, Point[]>;
  segments: Record<string, Point[]>;
  measures: {
    skew: number; parallelError: number; concurrencyError: number;
    onAD: number; onBC: number;
  };
  claims: Claims;
  tol: number;
};
interface Core {
  VIEW: { x: number; y: number; width: number; height: number };
  PAD: number;
  HANDLES: string[];
  finite(p: Point | null | undefined): boolean;
  dist(p: Point, q: Point): number;
  cross(p: Point, q: Point): number;
  sub(p: Point, q: Point): Point;
  intersect(p1: Point, p2: Point, p3: Point, p4: Point): Point;
  initialPoints(width?: number, height?: number): Record<string, Point>;
  start(options?: Partial<Options>): State;
  move(state: State, name: string, p: Point): State;
  setOption(state: State, name: keyof Options, on: boolean): State;
  compute(state: State): Geometry | null;
  describe(state: State): string;
}

const core = (): Core =>
  cores["mm-parallel"].MmParallelCore as unknown as Core;

/** Only printed values are rounded; the core itself runs at full precision. */
const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? round(v) : null;
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    x = Number(raw[0]); y = Number(raw[1]);
  } else if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    x = num(o, "x"); y = num(o, "y");
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y`);
  }
  return { x, y };
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

function readOptionBool(opts: Json, key: string, fallback: boolean, where: string): boolean {
  const v = opts[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`${where}.${key} must be true or false`);
  return v;
}

/** The six draggable points and two boxes that Track.state saves, validated. */
function readSaved(raw: unknown, where: string): State {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${where} must be the position object Track.state saves`);
  }
  const o = raw as Json;
  const opts = o.options && typeof o.options === "object" && !Array.isArray(o.options)
    ? o.options as Json : {};
  return {
    A: readPoint(o.A, `${where}.A`),
    B: readPoint(o.B, `${where}.B`),
    C: readPoint(o.C, `${where}.C`),
    D: readPoint(o.D, `${where}.D`),
    E: readPoint(o.E, `${where}.E`),
    F: readPoint(o.F, `${where}.F`),
    options: {
      showNames: readOptionBool(opts, "showNames", false, `${where}.options`),
      keepParallel: readOptionBool(opts, "keepParallel", true, `${where}.options`),
    },
    explored: true,
  };
}

/** Either the saved figure verbatim, or the opening figure with supplied drags. */
function buildState(C: Core, args: Json): State {
  if (args.state !== undefined && args.state !== null) {
    return readSaved(args.state, 'argument "state"');
  }
  let s = C.start({
    showNames: readBool(args, "showNames", false),
    keepParallel: readBool(args, "keepParallel", true),
  });
  for (const name of C.HANDLES) {
    if (args[name] !== undefined && args[name] !== null) {
      s = C.move(s, name, readPoint(args[name], `argument "${name}"`));
    }
  }
  return s;
}

const samePoint = (C: Core, a: Point | null, b: Point | null): boolean | null => {
  if (!a || !b) return null;
  const fa = C.finite(a), fb = C.finite(b);
  if (!fa && !fb) return true;             // both erased by the |det| < 1 rule
  if (!fa || !fb) return false;
  return C.dist(a, b) < 1e-6;
};

/** Everything the real core measures at one figure, in tutor-friendly units. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  if (!g) {
    return {
      claims: null as Claims | null,
      status: C.describe(s),
      note: "Drag a point to build the picture; the core has no finite figure yet.",
    };
  }
  const P = C.intersect(s.A, s.B, s.C, s.D); // AB ∩ CD
  const finiteP = C.finite(P);
  const finiteHK = C.finite(g.H) && C.finite(g.K) && C.finite(g.KH[0]) && C.finite(g.KH[1]);
  const shape = g.claims.parallelogram
    ? "parallelogram (AB ∥ CD, so AB ∩ CD is at infinity)"
    : finiteP
      ? "general quadrilateral (AB meets CD at a finite point)"
      : "AB ∥ CD without the parallelogram partner rule";
  const verdict = !g.claims.wellDefined || !finiteHK
    ? "HK is undefined: two crossing lines coincide here; move E or F off a corner."
    : g.claims.parallelogram
      ? "HK ∥ AB (the parallelogram case). AB ∥ CD as well, so AB, CD and HK meet only at infinity: hkParallelAB is true while concurrent is false."
      : finiteP
        ? "AB, CD and HK pass through one point (Pappus): the concurrency error is essentially zero although HK is not parallel to AB."
        : "AB ∥ CD and HK ∥ AB, but ABCD is not a parallelogram.";
  const m = g.measures;
  return {
    board: C.VIEW,
    vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    sliders: { E: pt(s.E), F: pt(s.F) },
    crossing: { H: pt(g.H), K: pt(g.K), KH: g.KH.map(pt) },
    abIntersectCd: finiteP ? pt(P) : null,
    shape,
    options: { ...s.options },
    measures: {
      skew: maybe(m.skew),
      parallelError: maybe(m.parallelError),
      concurrencyError: maybe(m.concurrencyError), // null: P at infinity or HK undefined
      distanceEToAD: maybe(m.onAD),
      distanceFToBC: maybe(m.onBC),
      tolerance: g.tol,
    },
    claims: { ...g.claims },
    verdict,
    status: C.describe(s),
  };
}

const THEOREM_NOTE =
  "Both figures are built with the game's real core (start / setOption / move) and measured with compute. " +
  "HK joins K = AF ∩ CE to H = BE ∩ DF while E and F slide on lines AD and BC. " +
  "For a parallelogram the three lines are parallel (hkParallelAB true, concurrent false because AB ∩ CD is at infinity); " +
  "for a general quadrilateral Pappus makes AB, CD and HK concur (concurrencyError ≈ 0, hkParallelAB false). " +
  "The residuals are distances in board units (400 x 320, y downward), checked against the core's own tolerance.";
const QUIRKS_NOTE =
  "Both quirks come straight from the applet's Java methods. GeoSDoub.Intersect rejects any crossing with |det| < 1, " +
  "so nearly parallel lines lose K or H well before they are truly parallel; MMParallelCanvas.init sets C.y = width - D.y, " +
  "which puts C below the board's height on the 400 x 320 viewBox.";
const POSITION_NOTE =
  "Track.state saved the six draggable points, the optional H and K, the two checkboxes and the page's claim flags. " +
  "The core recomputes H, K, the KH line and every residual from A–F, so matchesSaved shows whether those saved extras still agree.";

export function actions(): GameActions {
  return {
    theorem: {
      describe:
        "Measure MM Parallel's figure with the real core: from a starting picture (or the corners A, B, C, D and sliders E, F you supply as [x, y] or {x, y}, a keepParallel/showNames box, or a saved `state`) it reports K = AF ∩ CE, H = BE ∩ DF, the line HK, the residuals and the page's claim flags. With no arguments it shows two figures side by side: the opening parallelogram, where HK ∥ AB and the three lines meet only at infinity, and a free-mode quadrilateral after dragging C, where Pappus makes AB, CD and HK pass through one point. Coordinates are board units (400 x 320, y downward).",
      args: '{ "keepParallel": false, "C": [150, 260] }',
      run: (args) => {
        const C = core();
        // Validate option arguments even when the default two-figure demo runs.
        readBool(args, "showNames", false);
        readBool(args, "keepParallel", true);
        const explicit = (args.state !== undefined && args.state !== null) ||
          C.HANDLES.some((k) => args[k] !== undefined && args[k] !== null);
        if (explicit) {
          return { note: THEOREM_NOTE, figure: reading(C, buildState(C, args)) };
        }
        const opening = C.start();
        const broken = C.move(C.setOption(C.start(), "keepParallel", false), "C", { x: 150, y: 260 });
        return {
          note: THEOREM_NOTE,
          openingParallelogram: reading(C, opening),
          generalPappus: reading(C, broken),
        };
      },
    },

    quirks: {
      describe:
        "Reproduce the two applet quirks with the real core. Intersect returns NaN whenever |det| < 1, so two lines only 0.5 board units apart in determinant have no crossing (erase H or K), while a determinant of 2 does; pass `gap` (0 < gap ≤ 50) to change the near-parallel separation at x = 100. It also shows that initialPoints sets C.y = width - D.y, not height - D.y; pass width and height to try another board. Reports the determinants, finite/NaN intersections and the opening six points.",
      args: '{}',
      run: (args) => {
        const C = core();
        const width = args.width === undefined ? C.VIEW.width : num(args, "width");
        const height = args.height === undefined ? C.VIEW.height : num(args, "height");
        if (!(width > 0) || !(height > 0)) throw new Error('arguments "width" and "height" must be positive');
        const gap = args.gap === undefined ? 0.005 : num(args, "gap");
        if (!(gap > 0 && gap <= 50)) throw new Error('argument "gap" must be greater than 0 and at most 50');

        const initial = C.initialPoints(width, height);
        const Dy = initial.D.y;
        const cInit = {
          board: { width, height },
          points: Object.fromEntries(["A", "B", "C", "D", "E", "F"].map((k) => [k, pt(initial[k])])),
          CdotY: maybe(initial.C.y),
          widthMinusDy: maybe(width - Dy),
          heightMinusDy: maybe(height - Dy),
          matchesWidthMinusDy: Math.abs(initial.C.y - (width - Dy)) < 1e-9,
          note: `init() uses width - D.y = ${round(width - Dy)} rather than height - D.y = ${round(height - Dy)} for C.y (${round(initial.C.y)}).`,
        };

        // p1-p2 is the x-axis; p3-p4 rises by `gap` at x = 100, so det = 100*gap.
        const p1 = { x: 0, y: 0 }, p2 = { x: 100, y: 0 };
        const slope = (g: number): Point => ({ x: 100, y: g });
        const smallGap = Math.min(gap, 0.005); // det = 0.5 (or smaller): must be NaN
        const largeGap = 0.02;                 // det = 2: clear crossing
        const near = C.intersect(p1, p2, p1, slope(smallGap));
        const crossing = C.intersect(p1, p2, p1, slope(largeGap));
        const detThreshold = {
          nearParallel: {
            gapAtX100: smallGap, determinant: round(100 * smallGap),
            intersection: pt(near), finite: C.finite(near),
          },
          clearCrossing: {
            gapAtX100: largeGap, determinant: round(100 * largeGap),
            intersection: pt(crossing), finite: C.finite(crossing),
          },
          note: "Intersect returns NaN for |det| < 1 even when the lines are not exactly parallel; a NaN K or H makes compute() report wellDefined false and the page hides the KH line.",
        };
        return { note: QUIRKS_NOTE, cInitQuirk: cInit, detThreshold };
      },
    },
  };
}

/** Echo the saved fields, plus a fresh core reading of that same figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported MM Parallel state version ${stateVersion}`);
  const C = core();
  const s = readSaved(state, "saved state");
  const g = C.compute(s);
  const r = reading(C, s);

  const savedH = state.H === undefined || state.H === null ? null : readPoint(state.H, "saved H");
  const savedK = state.K === undefined || state.K === null ? null : readPoint(state.K, "saved K");
  const claims = state.claims && typeof state.claims === "object" && !Array.isArray(state.claims)
    ? state.claims as Json : null;
  const matchClaims = claims && g
    ? Object.fromEntries(Object.keys(g.claims).map((k) => [k, claims[k] === (g.claims as unknown as Json)[k]]))
    : null;

  return {
    stateVersion,
    saved: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), E: pt(s.E), F: pt(s.F),
      H: pt(savedH), K: pt(savedK),
      options: { ...s.options },
      claims: claims,
    },
    matchesSaved: {
      H: g ? samePoint(C, savedH, g.H) : null,
      K: g ? samePoint(C, savedK, g.K) : null,
      claims: matchClaims,
    },
    reading: r,
    note: POSITION_NOTE,
  };
}
