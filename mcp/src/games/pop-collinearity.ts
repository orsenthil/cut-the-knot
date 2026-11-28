/*
 * run_game_logic actions and saved-position reader for Collinearity via
 * Concyclicity (the Java applet PoPCollinearity).
 *
 * The real core is pop-collinearity/pop-collinearity-core.js, copied into
 * src/generated/cores/ at build time. All coordinates are the applet's 650 x
 * 600 board units with y downward. A, B, C are the triangle; D rides on AB
 * and E on AC at the same fraction from A, so DE is parallel to BC. P is a
 * free point, F = DE cap BP, G = DE cap CP; the circles P,D,G and P,F,E meet
 * again at Q, and A, P, Q stay on one line. The core reproduces the applet's
 * own arithmetic, including its one-unit pixel tolerances and its habit of
 * writing a dragged rider's fraction into BOTH coefficients. See _shared.ts
 * for the module shape.
 */

import { cores as coreMap } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number };
type Show = { names: boolean; premises: boolean; statement: boolean; hint: boolean };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; P: Pt;
  coefB: number; coefC: number; show: Show; explored: boolean; moves: number;
};
type Geometry = {
  ok: boolean;
  F?: Pt; G?: Pt; Q?: Pt; M?: Pt; N?: Pt;
  circlePDG?: Circle; circlePFE?: Circle; hintCircle?: Circle;
};
type Claims = {
  APQ: number;
  powerAD: number; powerAE: number; powerAB: number; powerAC: number;
  ratioD: number; ratioE: number; parallel: number;
};
interface Core {
  WIDTH: number;
  HEIGHT: number;
  COEF: number;
  HANDLES: string[];
  TOGGLES: [string, string][];
  start(options?: Json): State;
  collinear(p: Pt, q: Pt, r: Pt): boolean;
  lineIntersectionExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  other(points: Pt[] | null, known: Pt): Pt | null;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle;
  circleCircle(c1: Circle, c2: Circle): Pt[];
  along(p: Pt, q: Pt, t: number): Pt;
  projectParameter(p: Pt, first: Pt, second: Pt): number | null;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  compute(s: State): Geometry;
  collinearResidual(a: Pt, p: Pt, q: Pt): number;
  claims(s: State, g?: Geometry): Claims | null;
  result(s: State): string | null;
}

/* The generated map has one key per game core; the cast keeps this reader
 * typechecking while the shared CORE_GLOBALS line is being added. */
const cores = coreMap as unknown as Record<string, Record<string, unknown>>;
const core = (): Core => cores["pop-collinearity"].PoPCollinearityCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circleView = (c: Circle | null | undefined) =>
  c && Number.isFinite(c.r) ? { centre: pt(c.center), radius: r6(c.r) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const CONSTRUCTION_NOTE =
  "The page's construction: D and E cut AB and AC at the same fraction, so DE is parallel to BC. BP and CP cut DE at F and G; the circumcircles of P,D,G and P,F,E meet again at Q, and A, P, Q are collinear. The core's pixel scale is 1 board unit: withinOneUnit compares the exact distance from Q to line AP with that tolerance. When P lies on BC or on DE, the applet returns without drawing, so ok is false.";
const POWER_NOTE =
  "If A, P, Q were one line, the secants from A would give AD×AM = AP×AQ = AE×AN; the page proves AD×AM = AE×AN by first showing that B, C, M, N, P are concyclic (AB×AM = AC×AN) and dividing by the parallel-segment ratio AD/AB = AE/AC. The gaps below are measured by the core, whose averaged circle radius lets near-tangent cuts drift slightly. The applet also copies a dragged rider's fraction to both AB and AC, which keeps DE parallel.";
const SWEEP_NOTE =
  "Each case is rebuilt with the core's own start() and compute(). A drawn case reports the exact residual from Q to line AP and the applet's one-unit verdict. The two excluded cases put P on the midpoint of DE and of the opening triangle's BC, where the applet skips the construction entirely.";

/** A point as the page saves it ({ x, y }) or as a tutor argument ([x, y]). */
function asPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return asPoint(v, `argument "${key}"`);
}

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number`);
  return n;
}

/** A rider fraction, which the page clamps to its segment. */
function coefArg(args: Json, key: string, fallback: number): number {
  const v = numArg(args, key, fallback);
  if (v < 0 || v > 1) throw new Error(`argument "${key}" must lie in [0, 1], got ${v}`);
  return v;
}

function showArg(args: Json, fallback: Show): Show {
  const raw = args.show;
  if (raw === undefined || raw === null) return { ...fallback };
  if (!isPlain(raw)) throw new Error('argument "show" must be an object of booleans');
  const out = { ...fallback };
  for (const key of Object.keys(out) as (keyof Show)[]) {
    const v = raw[key];
    if (v === undefined || v === null) continue;
    if (typeof v !== "boolean") throw new Error(`argument "show.${key}" must be true or false`);
    out[key] = v;
  }
  return out;
}

/** A real core state; omitted handles use the applet's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const open = C.start();
  const s = C.start({
    A: pointArg(args, "A", open.A),
    B: pointArg(args, "B", open.B),
    C: pointArg(args, "C", open.C),
    P: pointArg(args, "P", open.P),
    coefB: coefArg(args, "coefB", open.coefB),
    coefC: coefArg(args, "coefC", open.coefC),
    show: showArg(args, open.show),
    explored: args.explored === true,
    moves: Math.trunc(numArg(args, "moves", 0)),
  });
  if (!Number.isInteger(s.moves) || s.moves < 0) {
    throw new Error('argument "moves" must be a non-negative integer');
  }
  return s;
}

/** Only a finite, fully drawn picture gives the points the page shows. */
function geometry(C: Core, s: State): Required<Geometry> | null {
  const g = C.compute(s);
  if (!g.ok || !g.F || !g.G || !g.Q || !g.M || !g.N || !g.circlePDG || !g.circlePFE || !g.hintCircle) {
    return null;
  }
  return g as Required<Geometry>;
}

/** Everything the actions and position() can say about one picture. */
function reading(C: Core, s: State) {
  const common = {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    riders: { D: pt(s.D), E: pt(s.E), coefB: r6(s.coefB), coefC: r6(s.coefC) },
    freePoint: pt(s.P),
    show: s.show,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
  const g = geometry(C, s);
  if (!g) {
    return {
      ...common,
      ok: false,
      constructed: null,
      circles: null,
      APQ: null,
      powers: null,
    };
  }
  const cl = C.claims(s, g);
  const scale = C.dist(s.A, s.B) || 1;
  const hint = g.hintCircle;
  return {
    ...common,
    ok: true,
    constructed: { F: pt(g.F), G: pt(g.G), Q: pt(g.Q), M: pt(g.M), N: pt(g.N) },
    circles: {
      onPDG: circleView(g.circlePDG),
      onPFE: circleView(g.circlePFE),
      hintThroughBCP: circleView(hint),
    },
    APQ: {
      withinOneUnit: cl ? Math.abs(cl.APQ) < 1 : null,
      distanceFromQToLineAP: cl ? sig(cl.APQ) : null,
      scaledByAB: cl ? sig(Math.abs(cl.APQ) / scale) : null,
      pixelTolerance: 1,
    },
    powers: cl
      ? {
          AD_times_AM: r6(cl.powerAD),
          AE_times_AN: r6(cl.powerAE),
          gapAD_AE: sig(cl.powerAD - cl.powerAE),
          AB_times_AM: r6(cl.powerAB),
          AC_times_AN: r6(cl.powerAC),
          gapAB_AC: sig(cl.powerAB - cl.powerAC),
          ratioD: r6(cl.ratioD),
          ratioE: r6(cl.ratioE),
          ratioGap: sig(cl.ratioD - cl.ratioE),
          parallelCross: sig(cl.parallel),
          M_from_circleBCP: sig(C.dist(hint.center, g.M) - hint.r),
          N_from_circleBCP: sig(C.dist(hint.center, g.N) - hint.r),
        }
      : null,
  };
}

const START_ARGS =
  '{"A":[155.666667,108.333333],"B":[108.333333,443.181818],' +
  '"C":[541.666667,443.181818],"P":[221,242.272727]}';

export function actions(): GameActions {
  return {
    build_picture: {
      describe:
        "Rebuild the applet's picture with the real core: triangle corners A, B, C (each [x, y] or { x, y } on its 650 x 600 board), rider fractions coefB and coefC (both 0.6 by default), and free point P. Report the crossings F, G, Q, M, N, the two auxiliary circles and the hint circle, plus the exact distance from Q to line AP and the applet's own one-unit collinearity verdict. A P on BC or DE makes the applet skip the picture, reported as ok:false; the four checkbox flags are read from show.",
      args: START_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = geometry(C, s);
        return {
          ...reading(C, s),
          exactCrossings: g
            ? {
                F: pt(C.lineIntersectionExact(s.D, s.E, s.B, s.P)),
                G: pt(C.lineIntersectionExact(s.D, s.E, s.C, s.P)),
                Q: pt(C.other(C.circleCircle(g.circlePDG, g.circlePFE), s.P)),
              }
            : null,
          note: CONSTRUCTION_NOTE,
        };
      },
    },

    check_apq: {
      describe:
        "Sweep the free point P over the positions you give in points (an array of [x, y] or { x, y }, at most twelve) while the triangle and rider fractions stay fixed, and use the real core to report Q, the distance from Q to line AP and the applet's collinear verdict for each. Three spots above DE are used when points is omitted; P at the midpoint of DE and at the midpoint of BC are added to show the two lines where the applet draws nothing.",
      args: '{"points":[[221,242.272727],[180,200],[290,270]]}',
      run: (args) => {
        const C = core();
        const base = readState(C, args);
        const raw = args.points;
        const positions: Pt[] = raw === undefined || raw === null
          ? [
              { ...base.P },
              { x: base.P.x + 40, y: base.P.y - 60 },
              { x: base.P.x - 40, y: base.P.y + 40 },
            ]
          : Array.isArray(raw)
            ? raw.map((v, i) => asPoint(v, `points[${i}]`))
            : (() => { throw new Error('argument "points" must be an array of points'); })();
        if (positions.length === 0 || positions.length > 12) {
          throw new Error('argument "points" must hold between 1 and 12 positions');
        }
        const fromP = (P: Pt) => C.start({
          A: base.A, B: base.B, C: base.C, P,
          coefB: base.coefB, coefC: base.coefC, show: base.show,
          explored: base.explored, moves: base.moves,
        });
        const cases = positions.map((P) => {
          const s = fromP(P);
          const g = geometry(C, s);
          const cl = C.claims(s, g ?? undefined);
          return {
            P: pt(P),
            ok: g !== null,
            Q: g ? pt(g.Q) : null,
            distanceFromQToLineAP: cl ? sig(cl.APQ) : null,
            withinOneUnit: cl ? Math.abs(cl.APQ) < 1 : null,
          };
        });
        const skipped = [C.along(base.D, base.E, 0.5), C.along(base.B, base.C, 0.5)].map((P) => {
          const s = fromP(P);
          const g = geometry(C, s);
          return {
            P: pt(P),
            onDE: C.collinear(s.P, s.D, s.E),
            onBC: C.collinear(s.P, s.B, s.C),
            ok: g !== null,
          };
        });
        const drawn = cases.filter((c) => c.ok);
        return {
          triangle: { A: pt(base.A), B: pt(base.B), C: pt(base.C) },
          riders: { D: pt(base.D), E: pt(base.E), coefB: r6(base.coefB), coefC: r6(base.coefC) },
          cases,
          skipped,
          drawnCount: drawn.length,
          allDrawnAreCollinear: drawn.length > 0 && drawn.every((c) => c.withinOneUnit === true),
          note: SWEEP_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pop-collinearity state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved pop-collinearity position must be an object");
  const C = core();
  const s = readState(C, state);
  const rd = reading(C, s);
  const maybePoint = (v: unknown): Pt | null => {
    try { return pt(asPoint(v, "saved point")); } catch { return null; }
  };
  const savedD = maybePoint(state.D);
  const savedE = maybePoint(state.E);
  const gap = (a: Pt | null, b: Pt | null): number | null =>
    a && b ? sig(C.dist(a, b)) : null;
  return {
    stateVersion,
    // The fields the page saved with Track.state, in board units.
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    D: savedD,
    E: savedE,
    P: pt(s.P),
    coefB: r6(s.coefB),
    coefC: r6(s.coefC),
    show: s.show,
    explored: s.explored,
    moves: s.moves,
    result: C.result(s),
    // The core's reading of the same picture.
    reading: rd,
    savedVsCore: { D: gap(savedD, rd.riders.D), E: gap(savedE, rd.riders.E) },
    note:
      "Track.state saves the three corners, the derived riders D and E, the free point P, the two rider fractions, the four checkbox flags, the move count and the explored flag. The core ignores the saved riders and rebuilds them from the corners and fractions, then builds F, G, Q, M and N and measures the line APQ; savedVsCore shows how close the saved riders are to the rebuilt ones. "
      + CONSTRUCTION_NOTE + " " + POWER_NOTE,
  };
}
