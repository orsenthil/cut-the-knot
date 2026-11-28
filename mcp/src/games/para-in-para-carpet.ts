/*
 * run_game_logic actions and saved-position reader for Para In Para Carpet.
 *
 * The real core is para-in-para-carpet/para-in-para-carpet-core.js, copied into
 * src/generated/cores/ at build time. A parallelogram ABCD has M on diagonal
 * BD; through M it draws MN parallel to AB (N on BC) and MP parallel to BC
 * (P on CD), then E = AN ∩ BD and F = AP ∩ BD. The applet paints AEF red and
 * BEN, DFP blue, and the two blue triangles always equal the red one. Every
 * point and area below is measured by that core, never hard-coded. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = {
  Am: Point; Bm: Point; Cm: Point; Dm: Point;
  coef: number; showNames: boolean; showHint: boolean; explored: boolean;
};
/** Every field here is one the core's compute() actually returns. */
type Picture = {
  A: Point; B: Point; C: Point; D: Point; M: Point; N: Point; P: Point; E: Point; F: Point;
  swapped: boolean; coef: number; finiteAll: boolean; insideBD: boolean; noDraw: boolean;
  redTriangle: number; redQuad: number; blueN: number; blueP: number; blue: number;
  para: number; half: number;
  abn: number; abc: number; adp: number; acd: number;
  ratioABN: number; ratioADP: number;
  bnBc: number; dpCd: number; bmBd: number; dmLd: number;
  trap1: number; trap2: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; COEF: number;
  pt(x: number, y: number): Point;
  dist(a: Point, b: Point): number;
  cross(a: Point, b: Point, c: Point): number;
  area(points: Point[]): number;
  intersect(p1: Point, p2: Point, p3: Point, p4: Point): Point;
  parallel(p: Point, q: Point, r: Point): Point;
  inside(p: Point, a: Point, b: Point): boolean;
  finite(p: Point): boolean;
  start(options?: Json): State;
  computeAt(s: State, mOverride: Point | null): Picture;
  compute(s: State): Picture;
  describe(s: State): string;
};

const core = (): Core => cores["para-in-para-carpet"].ParaInParaCarpetCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const n6 = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Point | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const close = (a: number, b: number, scale: number): boolean =>
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(scale));
const scaleOf = (g: Picture): number => Math.max(1, g.para);

const AREA_NOTE =
  "With M on the diagonal BD, the coloured pieces satisfy Area(AEF) = Area(BEN) + Area(DFP). The applet multiplies lines by 100 before intersecting them and takes absolute shoelace areas, so the equality holds for a slanted box too. The trapezoid check is the reason: in ABNM the triangles BEN and AEM have equal area, and in ADPM the triangles DFP and AMF do; since M lies on BD, AEM and AMF together are exactly the red triangle AEF.";
const RATIO_NOTE =
  "By similar triangles, Area(ABN)/Area(ABC) = BN/BC = BM/BD and Area(ADP)/Area(ACD) = DP/CD = DM/BD. Each diagonal halves the parallelogram, so adding the two identities gives Area(ABN) + Area(ADP) = Area(ABCD)/2: the two triangles are carpets that cover exactly half the box. The three numbers in each row are measured separately from the core's own points and intersections.";
const OFF_NOTE =
  "The applet fixes E = AN ∩ BD and F = AP ∩ BD; once M leaves BD its red triangle AEF no longer matches the blue sum. The page's wider claim needs the proof's crossings E = AN ∩ BM and F = AP ∩ DM: the red quadrilateral AEMF then equals the two blue triangles BEN and DFP again, and is a dart on the A/B side of BD and a kite on the D/C side. This action builds both readings from the same M and reports where they part company.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function readPoint(v: unknown, key: string): Point {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (v && typeof v === "object") {
    const o = v as Json;
    x = Number(o.x);
    y = Number(o.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback?: Point): Point {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return readPoint(v, key);
}

const savedPt = (v: unknown): { x: number; y: number } | null =>
  v === undefined || v === null ? null : pt(readPoint(v, "saved point"));

/** The four horizontal corner handles of a real core state; defaults are its opening picture. */
function readState(args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object of corner handles and a coefficient");
  }
  const C = core();
  const d = C.start();
  const s = C.start({
    Am: pointArg(args, "Am", d.Am),
    Bm: pointArg(args, "Bm", d.Bm),
    Cm: pointArg(args, "Cm", d.Cm),
    Dm: pointArg(args, "Dm", d.Dm),
    coef: num(args, "coef", d.coef),
    showNames: args.showNames === true,
    showHint: args.showHint === true,
  });
  s.explored = args.explored === true;
  return s;
}

/** Reject a collapsed box, where the core's intersector returns NaN. */
function picture(C: Core, s: State): Picture {
  const g = C.compute(s);
  if (!g.finiteAll || !(g.para > 1)) {
    throw new Error("the four corners do not make a drawable parallelogram; move them apart and try again");
  }
  return g;
}

function areaReading(C: Core, s: State, g: Picture) {
  const scale = scaleOf(g);
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    crossings: { M: pt(g.M), N: pt(g.N), P: pt(g.P), E: pt(g.E), F: pt(g.F) },
    coefficient: r6(s.coef),
    swappedCorners: g.swapped,
    drawable: !g.noDraw,
    areas: {
      redTriangle: n6(g.redTriangle),
      redQuadrilateral: n6(g.redQuad),
      blueBEN: n6(g.blueN),
      blueDFP: n6(g.blueP),
      blueSum: n6(g.blue),
      parallelogram: n6(g.para),
      half: n6(g.half),
    },
    equality: {
      equation: "Area(AEF) = Area(BEN) + Area(DFP)",
      redMinusBlue: n6(g.redTriangle - g.blue),
      holds: close(g.redTriangle, g.blue, scale),
    },
    trapezoidStep: {
      equation: "Area(AEM) = Area(BEN) and Area(AMF) = Area(DFP)",
      firstResidual: n6(g.trap1),
      secondResidual: n6(g.trap2),
      holds: close(g.trap1, 0, scale) && close(g.trap2, 0, scale),
    },
    status: C.describe(s),
  };
}

function ratioReading(C: Core, s: State, g: Picture) {
  const scale = scaleOf(g);
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    crossings: { M: pt(g.M), N: pt(g.N), P: pt(g.P) },
    firstRatio: {
      equation: "Area(ABN)/Area(ABC) = BN/BC = BM/BD",
      areaOverArea: n6(g.ratioABN),
      lengthOverLength: n6(g.bnBc),
      alongDiagonal: n6(g.bmBd),
      holds: close(g.ratioABN, g.bnBc, 1) && close(g.bnBc, g.bmBd, 1),
    },
    secondRatio: {
      equation: "Area(ADP)/Area(ACD) = DP/CD = DM/BD",
      areaOverArea: n6(g.ratioADP),
      lengthOverLength: n6(g.dpCd),
      alongDiagonal: n6(g.dmLd),
      holds: close(g.ratioADP, g.dpCd, 1) && close(g.dpCd, g.dmLd, 1),
    },
    carpets: {
      equation: "Area(ABN) + Area(ADP) = Area(ABCD)/2",
      ABN: n6(g.abn),
      ADP: n6(g.adp),
      sum: n6(g.abn + g.adp),
      half: n6(g.half),
      holds: close(g.abn + g.adp, g.half, scale),
    },
    status: C.describe(s),
  };
}

/* The four corners and coefficient of the position saved by the real page. */
const SAVED_CORNERS =
  '{"Am":[94,320],"Bm":[270,320],"Cm":[360,80],"Dm":[184,80],"coef":0.6}';

export function actions(): GameActions {
  return {
    area_equality: {
      describe:
        "For a parallelogram with corner handles Am, Bm, Cm, Dm (each {x, y} or [x, y] in the page's 450 x 400 board; omit to use the page's opening picture) and a coefficient placing M along the diagonal BD (0 to 1 keeps M on the segment; outside that range hides the coloured pieces as in the applet), measure the red triangle AEF and the two blue triangles BEN and DFP. Reports each area, the blue sum against the red triangle, and the two trapezoid equalities [AEM] = [BEN] and [AMF] = [DFP] that explain why they match. Bad points, a collapsed box and a non-finite coefficient are rejected.",
      args: SAVED_CORNERS,
      run: (args) => {
        const C = core();
        const s = readState(args);
        return { ...areaReading(C, s, picture(C, s)), note: AREA_NOTE };
      },
    },

    ratio_identities: {
      describe:
        "On the same parallelogram, measure each of the page's two ratio chains: Area(ABN)/Area(ABC) = BN/BC = BM/BD and Area(ADP)/Area(ACD) = DP/CD = DM/BD. The core computes the areas and the lengths separately, then the action checks that Area(ABN) + Area(ADP) is half the parallelogram, so the two triangles cover exactly half the box. Takes the same corner handles and coefficient as area_equality, with the same validation.",
      args: SAVED_CORNERS,
      run: (args) => {
        const C = core();
        const s = readState(args);
        return { ...ratioReading(C, s, picture(C, s)), note: RATIO_NOTE };
      },
    },

    off_diagonal_dart_kite: {
      describe:
        "Put M off the diagonal BD at a required point M ({x, y} or [x, y]) and compare the applet's picture with the page's wider claim. The applet keeps E = AN ∩ BD and F = AP ∩ BD, so its red triangle AEF differs from the blue sum there; rebuilding with the proof's crossings E = AN ∩ BM and F = AP ∩ DM makes the red quadrilateral AEMF equal the blue triangles again, a dart on the A/B side of BD and a kite on the D/C side. Corner handles and coef are optional as in the other actions; a non-finite M or nearly parallel lines are rejected.",
      args: '{"Am":[94,320],"Bm":[270,320],"Cm":[360,80],"Dm":[184,80],"coef":0.6,"M":[280,150]}',
      run: (args) => {
        const C = core();
        const s = readState(args);
        const g = picture(C, s);
        const M = pointArg(args, "M");
        const a = C.computeAt(s, M);
        if (!a.finiteAll || !(a.para > 1)) {
          throw new Error("M makes the construction degenerate; move it away from the parallel lines");
        }
        const { A, B, N, P } = a;
        /* The proof uses the lines through M, not the applet's fixed BD. */
        const E2 = C.intersect(A, N, B, M);
        const F2 = C.intersect(A, P, a.D, M);
        if (!C.finite(E2) || !C.finite(F2)) {
          throw new Error("AN with BM or AP with DM is nearly parallel; move M and try again");
        }
        const quad = C.area([A, E2, M, F2]);
        const blue2 = C.area([B, E2, N]) + C.area([a.D, F2, P]);
        const scale = scaleOf(a);
        const poly = [A, E2, M, F2];
        const signs = poly.map((p, i) =>
          Math.sign(C.cross(p, poly[(i + 1) % 4], poly[(i + 2) % 4])));
        const convex = signs.every((v) => v === signs[0]);
        const side = C.cross(B, a.D, M);
        const shape = Math.abs(side) < 1e-6 ? "on the diagonal" : side < 0 ? "dart" : "kite";
        const matchesPage = Math.abs(side) < 1e-6 || (side < 0 ? !convex : convex);
        return {
          M: pt(M),
          coefficient: r6(s.coef),
          applet: {
            E: pt(a.E), F: pt(a.F),
            redTriangle: n6(a.redTriangle),
            blueSum: n6(a.blue),
            blueMinusRed: n6(a.blue - a.redTriangle),
            differs: !close(a.blue, a.redTriangle, scale),
            noDraw: a.noDraw,
          },
          proof: {
            N: pt(N), P: pt(P), E: pt(E2), F: pt(F2),
            redQuadrilateral: n6(quad),
            blueSum: n6(blue2),
            equal: close(quad, blue2, scale),
            sideOfBD: n6(side),
            convex,
            shape,
            matchesPage,
          },
          note: OFF_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Para In Para Carpet state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("a saved position must be an object");
  }
  const C = core();
  const d = C.start();
  /* The page saves the drawn corners, not the raw handles; in the ordinary
   * corner order they are the same points. */
  const s = C.start({
    Am: pointArg(state, "A", d.Am),
    Bm: pointArg(state, "B", d.Bm),
    Cm: pointArg(state, "C", d.Cm),
    Dm: pointArg(state, "D", d.Dm),
    coef: num(state, "coef", d.coef),
    showNames: state.showNames === true,
    showHint: state.showHint === true,
  });
  const g = C.compute(s);
  const scale = scaleOf(g);
  const same = (saved: unknown, rebuilt: Point | null): boolean => {
    if (saved === undefined || saved === null || rebuilt === null) {
      return saved === undefined || saved === null ? rebuilt === null : false;
    }
    return C.dist(readPoint(saved, "saved point"), rebuilt) <= 1e-2;
  };
  return {
    stateVersion,
    // The fields the page saved with Track.state, rounded for display.
    A: savedPt(state.A), B: savedPt(state.B), C: savedPt(state.C), D: savedPt(state.D),
    M: savedPt(state.M), N: savedPt(state.N), P: savedPt(state.P),
    E: savedPt(state.E), F: savedPt(state.F),
    coef: r6(s.coef),
    showNames: s.showNames,
    showHint: s.showHint,
    red: n6(num(state, "red", g.redTriangle)),
    blueN: n6(num(state, "blueN", g.blueN)),
    blueP: n6(num(state, "blueP", g.blueP)),
    blue: n6(num(state, "blue", g.blue)),
    noDraw: state.noDraw === true,
    reading: {
      ...ratioReading(C, s, g),
      ...areaReading(C, s, g),
      matchesSaved: {
        points: ["A", "B", "C", "D", "M", "N", "P", "E", "F"].every((k) =>
          same(state[k], g[k as keyof Picture] as Point)),
        red: close(num(state, "red", g.redTriangle), g.redTriangle, scale),
        blue: close(num(state, "blue", g.blue), g.blue, scale),
        noDraw: state.noDraw === undefined || state.noDraw === g.noDraw,
      },
      note:
        "Track.state saves the drawn corners, M and the four crossings, the coefficient, the two checkboxes, the painted areas and the hide flag; the core rebuilds the same construction from the saved corners and coefficient and measures it again. " +
        `${AREA_NOTE} ${RATIO_NOTE}`,
    },
  };
}
