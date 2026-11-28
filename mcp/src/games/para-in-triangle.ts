/*
 * run_game_logic actions and saved-position reader for Para In Triangle.
 *
 * The real core is para-in-triangle/para-in-triangle-core.js, copied into
 * src/generated/cores/ at build time. Four handles A, B, C and O make three
 * lines through O parallel to the sides; the little corner triangles BOL,
 * COM and AON have areas ac*S, ab*S and bc*S when O has barycentric
 * coefficients a, b, c and the big triangle has area S. They are equal only
 * at the centroid (a = b = c = 1/3), which the page marks as a target and
 * uses to gate its Hint checkbox. Every number below is measured by that
 * core (Heron areas, intersections, distances and its own Hint move), never
 * copied from the page's prose. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; O: Pt;
  a: number; b: number; c: number;
  T: Pt; atTarget: boolean; inside: boolean;
  names: boolean; hint: boolean; moves: number; explored: boolean;
};
type Compute = {
  A: Pt; B: Pt; C: Pt; O: Pt; T: Pt;
  points: Record<string, Pt>;
  visible: Record<string, boolean>;
  triangles: Record<string, Pt[]>;
  atTarget: boolean; inside: boolean; hint: boolean; names: boolean;
};
type Areas = { S: number; BOL: number; COM: number; AON: number; COLp: number };
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; HIT: number;
  PARALLEL_EPS: number; RAY: number;
  START_COEFS: { a: number; b: number; c: number };
  HANDLES: string[]; OPTIONS: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  areas(s: State): Areas;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  describe(s: State): string;
  dist(p: Pt, q: Pt): number;
  heron(p: Pt, q: Pt, r: Pt): number;
  centroid(s: State): Pt;
  coefficients(s: State): { a: number; b: number; c: number } | null;
};

const core = (): Core => cores["para-in-triangle"].ParaInTriangleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const relError = (measured: number, expected: number): number =>
  Number.isFinite(measured) && Number.isFinite(expected)
    ? Math.abs(measured - expected) / Math.max(1, Math.abs(expected))
    : NaN;
const equalWithin = (values: number[], tol = 1e-6): boolean => {
  if (!values.every((v) => Number.isFinite(v))) return false;
  const hi = Math.max(...values);
  return hi - Math.min(...values) <= tol * Math.max(1, Math.abs(hi));
};
const fraction = (area: number, total: number): number | null =>
  Number.isFinite(area) && Number.isFinite(total) && total !== 0 ? r6(area / total) : null;

const AREA_NOTE =
  "The line through O parallel to BC meets AB at L, the one parallel to CA meets BC at M, and the one parallel to AB meets AC at N. Give O barycentric coefficients a, b, c with a+b+c=1 and call the area of ABC S: the applet's algebra gives Area(BOL)=ac*S, Area(COM)=ab*S and Area(AON)=bc*S. This action rebuilds the picture with the real core, measures the three corner areas with the applet's unsigned Heron formula, and prints both the measured areas and the product formulas beside them, with their relative errors.";
const CENTROID_NOTE =
  "For a point strictly inside ABC all three coefficients are positive, so ac=ab=bc happens exactly when a=b=c=1/3, the centroid. The vertex case is the boundary exception the page's word 'inside' rules out: two coefficients are zero, so all three products and all three corner areas vanish even though O is not the centroid. The core also measures OL and OL': the page's proof uses OL=OL', which holds when b=c, and that is checked here on each picture.";
const HINT_NOTE =
  "The applet disables its Hint checkbox until O is within HIT board units of the marked centroid T (the test is strict, so a distance of exactly HIT still fails). A move of type option named hint is accepted by the core only at the target; once accepted, compute() reveals the primed triangles O-L'-C, O-M'-A and O-N'-B used in the page's proof. At the centroid O is also the midpoint of LL', MM' and NN'.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted handles and options keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles, coefficients and options");
  const home = C.start();
  const opts: Json = {
    A: pointArg(args, "A", home.A),
    B: pointArg(args, "B", home.B),
    C: pointArg(args, "C", home.C),
    names: boolArg(args, "names", home.names),
    hint: boolArg(args, "hint", false),
  };
  const given = ["a", "b", "c"].filter((k) => args[k] !== undefined && args[k] !== null);
  if (given.length) {
    // The page's UpgradeO keeps the coefficients when a corner is dragged,
    // so coefficients take precedence over a saved O, as in the core.
    for (const k of given) opts[k] = numArg(args, k, home[k as "a" | "b" | "c"]);
  } else {
    opts.O = pointArg(args, "O", home.O);
  }
  const s = C.start(opts);
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Everything the actions and position() say about one rebuilt picture. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  const ar = C.areas(s);
  const productNames = ["a x c", "a x b", "b x c"];
  const products = [s.a * s.c, s.a * s.b, s.b * s.c];
  const measured = [ar.BOL, ar.COM, ar.AON];
  const names = ["BOL", "COM", "AON"] as const;
  const corners = names.map((name, i) => ({
    triangle: name,
    corner: ["B", "C", "A"][i],
    product: productNames[i],
    productArea: r6(products[i] * ar.S),
    measuredArea: r6(measured[i]),
    fractionOfS: fraction(measured[i], ar.S),
    relativeError: sig(relError(measured[i], products[i] * ar.S)),
  }));
  const primedTri = (name: string): number => {
    const tri = g.triangles[name];
    return tri && tri.length === 3 ? C.heron(tri[0], tri[1], tri[2]) : NaN;
  };
  return {
    vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    innerPoint: pt(s.O),
    target: pt(s.T),
    coefficients: { a: r6(s.a), b: r6(s.b), c: r6(s.c), sum: r6(s.a + s.b + s.c) },
    distanceToTarget: r6(C.dist(s.O, s.T)),
    atTarget: s.atTarget,
    inside: s.inside,
    totalArea: r6(ar.S),
    cornerAreas: corners,
    primedAreas: {
      COLp: {
        measuredArea: r6(ar.COLp), fractionOfS: fraction(ar.COLp, ar.S),
        product: "a x b", productArea: r6(s.a * s.b * ar.S),
        relativeError: sig(relError(ar.COLp, s.a * s.b * ar.S)),
      },
      AOMp: { measuredArea: r6(primedTri("AOMp")), fractionOfS: fraction(primedTri("AOMp"), ar.S) },
      BONp: { measuredArea: r6(primedTri("BONp")), fractionOfS: fraction(primedTri("BONp"), ar.S) },
    },
    equalCornerAreas: equalWithin(measured),
    equalProducts: equalWithin(products),
    visible: {
      L: g.visible.L, M: g.visible.M, N: g.visible.N,
      Lp: g.visible.Lp, Mp: g.visible.Mp, Np: g.visible.Np,
    },
    hintShown: g.hint,
    result: C.result(s),
    description: C.describe(s),
  };
}

/** The picture saved by the real page in porting/live-fixtures/para-in-triangle.json. */
const SAVED_ARGS =
  '{"A":[91,320],"B":[405,320],"C":[360,160],"a":0.3,"b":0.3,"c":0.4}';

export function actions(): GameActions {
  return {
    corner_areas: {
      describe:
        "With A, B, C the triangle corners (each {x,y} or [x,y], y downward, on the page's 450 x 400 board) and O the inner point, measure the three corner triangles BOL, COM and AON with the real core and print their areas beside the barycentric product formulas ac*S, ab*S and bc*S, with relative errors and fractions of the total area S. Give O as {x,y}/[x,y] to have the core measure its coefficients by Heron, or give a, b, c to place O at that barycentric mix as the page does when a corner is dragged (coefficients then win over O). Also reports the three primed hint triangles, whether the corner areas and products agree, the distance to the marked centroid, and whether the Hint picture is shown.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { note: AREA_NOTE, ...measure(C, s) };
      },
    },

    centroid_characterisation: {
      describe:
        "Using the same triangle and inner point, compare four pictures with the real core: the current coefficients, the centroid a=b=c=1/3, a point with b=c but not a=b=c, and vertex A. For each, print the corner areas as fractions of S, whether ac, ab and bc agree, the distance to the centroid, and the core-measured lengths OL and OL'. This shows that equal corner areas mean the centroid for a point strictly inside the triangle, that a vertex is the zero-area boundary exception, and that the page's OL=OL' step needs b=c.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const shapes = [
          { label: "current picture", a: base.a, b: base.b, c: base.c },
          { label: "centroid", a: 1 / 3, b: 1 / 3, c: 1 / 3 },
          { label: "b equals c, not the centroid", a: 0.2, b: 0.4, c: 0.4 },
          { label: "vertex A", a: 1, b: 0, c: 0 },
        ];
        const cases = shapes.map(({ label, a, b, c }) => {
          const s = C.start({ A: base.A, B: base.B, C: base.C, a, b, c });
          const reading = measure(C, s);
          const g = C.compute(s);
          const OL = C.dist(g.O, g.points.L);
          const OLp = C.dist(g.O, g.points.Lp);
          const bEqualsC = Math.abs(s.b - s.c) <= 1e-9;
          return {
            label,
            coefficients: reading.coefficients,
            innerPoint: reading.innerPoint,
            distanceToTarget: reading.distanceToTarget,
            atTarget: s.atTarget,
            cornerFractionsOfS: Object.fromEntries(reading.cornerAreas.map((row) => [row.triangle, row.fractionOfS])),
            equalCornerAreas: reading.equalCornerAreas,
            equalProducts: reading.equalProducts,
            OL: r6(OL), OLprime: r6(OLp),
            OLequalsOLprime: Math.abs(OL - OLp) <= 1e-6 * Math.max(1, Math.abs(OL)),
            bEqualsC,
            agreesWithBEqualsC:
              Math.abs(OL - OLp) <= 1e-6 * Math.max(1, Math.abs(OL)) === bEqualsC,
          };
        });
        const centroid = cases[1];
        const onlyCentroidInside = cases
          .filter((row) => row.label !== "vertex A")
          .every((row) => row.equalCornerAreas === (row.label === "centroid"));
        return {
          note: CENTROID_NOTE,
          hitRadius: C.HIT,
          cases,
          onlyCentroidInsideHasEqualAreas: onlyCentroidInside,
          centroidCornerFraction: centroid.cornerFractionsOfS.BOL,
          centroidOLequalsOLprime: centroid.OLequalsOLprime,
        };
      },
    },

    hint_gating: {
      describe:
        "Test the applet's Hint gate with the core's own option/hint move on four pictures: the current one, O one pixel from the marked target T, O exactly at T (a=b=c=1/3), and O two pixels away. Prints O, T, their distance, the atTarget flag, whether the Hint move is accepted, and whether Hint is then drawn; for the accepted case it prints the primed triangles from the page's proof with their measured areas. The gate is strict, so a distance of exactly two board units still refuses the tick.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const cornerOpts = { A: base.A, B: base.B, C: base.C };
        const shapes = [
          { label: "current picture", opts: { ...cornerOpts, a: base.a, b: base.b, c: base.c } },
          { label: "one pixel from the ring", opts: { ...cornerOpts, O: { x: base.T.x + 1, y: base.T.y } } },
          { label: "on the ring", opts: { ...cornerOpts, a: 1 / 3, b: 1 / 3, c: 1 / 3 } },
          { label: "two pixels from the ring", opts: { ...cornerOpts, O: { x: base.T.x + C.HIT, y: base.T.y } } },
        ];
        const cases = shapes.map(({ label, opts }) => {
          const s = C.start({ ...opts, hint: false });
          const ticked = C.move(s, { type: "option", name: "hint", value: true });
          const shown = C.compute(ticked ?? s).hint;
          const row: Json = {
            label,
            innerPoint: pt(s.O),
            target: pt(s.T),
            distanceToTarget: r6(C.dist(s.O, s.T)),
            atTarget: s.atTarget,
            hintTickAccepted: ticked !== null,
            hintShown: shown,
          };
          if (ticked) {
            const g = C.compute(ticked);
            const tri = (name: string) => {
              const vertices = g.triangles[name];
              return vertices ? vertices.map((p) => pt(p)) : null;
            };
            const visibleKey: Record<string, string> = { COLp: "Lp", AOMp: "Mp", BONp: "Np" };
            row.primedTriangles = Object.fromEntries(["COLp", "AOMp", "BONp"].map((name) => {
              const vertices = g.triangles[name];
              return [name, {
                vertices: tri(name),
                area: vertices && vertices.length === 3 ? r6(C.heron(vertices[0], vertices[1], vertices[2])) : null,
                visible: g.visible[visibleKey[name]],
              }];
            }));
            row.OLequalsOLprime = Math.abs(C.dist(g.O, g.points.L) - C.dist(g.O, g.points.Lp)) < 1e-6;
          }
          return row;
        });
        return { note: HINT_NOTE, hitRadius: C.HIT, hintOption: "option/hint", cases };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Para In Triangle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const reading = measure(C, s);
  const savedT = state.T === undefined || state.T === null ? null : pointArg(state, "T", s.T);
  const savedAtTarget = state.atTarget === undefined || state.atTarget === null
    ? s.atTarget : boolArg(state, "atTarget", s.atTarget);
  const savedInside = state.inside === undefined || state.inside === null
    ? s.inside : boolArg(state, "inside", s.inside);
  return {
    stateVersion,
    // The plain-data fields the page saves with Track.state.
    A: reading.vertices.A, B: reading.vertices.B, C: reading.vertices.C,
    a: reading.coefficients.a, b: reading.coefficients.b, c: reading.coefficients.c,
    O: reading.innerPoint,
    names: s.names, hint: s.hint, moves: s.moves, explored: s.explored,
    T: pt(savedT), atTarget: savedAtTarget, inside: savedInside,
    savedAgreesWithCore:
      (savedT === null || C.dist(savedT, s.T) < 1e-6) &&
      savedAtTarget === s.atTarget && savedInside === s.inside,
    // The core's reading of that same position.
    reading: {
      ...reading,
      note:
        "Track.state saves the four dragged points (A, B, C, O), the three barycentric coefficients, the Names and Hint checkboxes, the move count and the explored flag, plus the derived target T, atTarget and inside. The core rebuilds the picture from those fields: coefficients take precedence over the saved O, as when a corner is dragged, and T, atTarget and inside are re-derived. "
        + `${AREA_NOTE} ${HINT_NOTE}`,
    },
  };
}
