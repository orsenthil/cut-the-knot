/*
 * run_game_logic actions and saved-position reader for Nobbs' points and the
 * Gergonne line (Bogomolny's Nobbs applet).
 *
 * The real core is nobbs/nobbs-core.js, copied into src/generated/cores/ at
 * build time; every number below is measured by it. Coordinates are board
 * units of the page's 520 x 450 picture, y down. Three draggable contact
 * points A', B', C' sit on a circle with centre O and radius point R. The
 * tangents at them form the outer triangle AP, BP, CP (the page's A, B, C),
 * so the circle is its incircle. The three Nobbs points are the crossings of
 * a contact side with the matching outer side:
 *
 *   A'' = (B'C') ∩ (BP CP),  B'' = (C'A') ∩ (CP AP),  C'' = (A'B') ∩ (AP BP).
 *
 * The page's claims, all measured by the core, are that A'', B'', C'' are
 * collinear (the Gergonne line), that the cevians A'A, B'B, C'C concur at the
 * Gergonne point G (so the two triangles are perspective from G, giving the
 * collinearity by Desargues), and that the line is the polar of G in the
 * incircle, i.e. (X - O)·(G - O) = r² for X = A'', B'', C''. For an equilateral
 * contact triangle each contact side is parallel to its outer side, the
 * crossings go to infinity, and the Gergonne line becomes the line at
 * infinity; the core's pixel-sized |det| < 1 cut-off then reports NaN where
 * its exact intersection returns null. This is a demonstration: exploring the
 * picture counts as finished, with no win or loss. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { a: Pt; b: Pt };
type State = {
  O: Pt; R: Pt; A: Pt; B: Pt; C: Pt;
  showNames: boolean; magicAxis: boolean; gergonnePoint: boolean;
  moves: number; explored: boolean;
};
type Geometry = {
  circle: { center: Pt; radius: number };
  tangents: Line[];
  contactSides: Line[];
  outerSides: Line[];
  cevians: Line[];
  vertices: { AP: Pt; BP: Pt; CP: Pt };
  nobbs: { A2: Pt; B2: Pt; C2: Pt };
  appletNames: { AQ: Pt; BQ: Pt; CQ: Pt };
  G: Pt;
  magicAxis: Pt[];
  valid: boolean;
};
type Exact = {
  AP: Pt | null; BP: Pt | null; CP: Pt | null;
  A2: Pt | null; B2: Pt | null; C2: Pt | null;
  G1: Pt | null; G2: Pt | null; G3: Pt | null; G: Pt | null;
};
type Residuals = {
  collinearity: number; concurrency: number; polar: number;
  crossings: { A2: Pt; B2: Pt; C2: Pt; G: Pt } | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; MIN_RADIUS: number;
  RADIUS: number; CX: number; CY: number;
  POINTS: string[]; CONTACT: string[]; OPTIONS: string[];
  start(options?: Json): State;
  compute(state: State): Geometry;
  exactConfiguration(state: State): Exact | null;
  residuals(state: State): Residuals;
  equilateral(state: State, tolerance?: number): boolean;
  legalMoves(state: State): unknown[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  radius(state: State): number;
  dist(p: Pt, q: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  finite(p: Pt | null | undefined): boolean;
};

const core = (): Core => cores["nobbs"].NobbsCore as unknown as Core;

const NO_GAME =
  "This is a demonstration with no win or loss: exploring the picture counts as finished.";
const DEFAULT_EQ_TOL = 1e-4;

/* The core keeps full precision (and NaN/Infinity at degenerate crossings);
   only what we print is rounded, and non-finite values become JSON null. */
const r6 = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A board point as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isPlain(raw)) {
    [x, y] = [Number(raw.x), Number(raw.y)];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readBool(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`argument "${label}" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** The relative tolerance used by the core's equilateral test. */
function eqTolerance(args: Json): number {
  const t = num(args, "tolerance", DEFAULT_EQ_TOL);
  if (t <= 0 || t > 1) throw new Error('argument "tolerance" must be in (0, 1]');
  return t;
}

/**
 * Start from the applet's opening picture and override the five handles the
 * page can drag plus its three checkboxes. The core's start() clamps the
 * centre and radius handle and projects A', B', C' back onto the circle.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error("arguments must be an object of optional O, R, A, B, C points and switches");
  }
  const opts: Json = {};
  for (const key of ["O", "R", "A", "B", "C"] as const) {
    if (args[key] !== undefined && args[key] !== null) opts[key] = readPoint(args[key], key);
  }
  for (const key of C.OPTIONS) {
    opts[key] = readBool(args[key], key, false);
  }
  return C.start(opts);
}

type Reading = ReturnType<typeof reading>;

/** One compute(), exactConfiguration(), residuals() and equilateral() pass. */
function reading(C: Core, s: State, eqTol = DEFAULT_EQ_TOL) {
  const g = C.compute(s);
  const e = C.exactConfiguration(s);
  const r = C.residuals(s);
  const eq = C.equilateral(s, eqTol);
  const radius = C.radius(s);
  const tol = 1e-6 * Math.max(1, radius);

  const exact = e ? {
    AP: pt(e.AP), BP: pt(e.BP), CP: pt(e.CP),
    A2: pt(e.A2), B2: pt(e.B2), C2: pt(e.C2),
    G1: pt(e.G1), G2: pt(e.G2), G3: pt(e.G3), G: pt(e.G),
  } : null;
  const crossings = r.crossings ? {
    A2: pt(r.crossings.A2), B2: pt(r.crossings.B2),
    C2: pt(r.crossings.C2), G: pt(r.crossings.G),
  } : null;
  const claims = [
    {
      claim: "A'', B'', C'' are collinear on the Gergonne line",
      residual: sig(r.collinearity), holds: r.collinearity <= tol,
    },
    {
      claim: "the cevians A'A, B'B, C'C concur at the Gergonne point G",
      residual: sig(r.concurrency), holds: r.concurrency <= tol,
    },
    {
      claim: "the line is the polar of G: (X-O)·(G-O) = r² for X = A'', B'', C''",
      residual: sig(r.polar), holds: r.polar <= tol,
    },
  ];

  return {
    circle: { center: pt(g.circle.center), radius: r6(g.circle.radius) },
    options: {
      showNames: s.showNames, magicAxis: s.magicAxis, gergonnePoint: s.gergonnePoint,
    },
    contactPoints: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    outerTriangle: { AP: pt(g.vertices.AP), BP: pt(g.vertices.BP), CP: pt(g.vertices.CP) },
    nobbsPoints: { A2: pt(g.nobbs.A2), B2: pt(g.nobbs.B2), C2: pt(g.nobbs.C2) },
    gergonnePoint: pt(g.G),
    magicAxis: g.magicAxis.map((p) => pt(p)),
    pixelValid: g.valid,
    crossingsAtInfinity: !g.valid,
    exact,
    crossings,
    residuals: {
      collinearity: sig(r.collinearity),
      concurrency: sig(r.concurrency),
      polar: sig(r.polar),
    },
    tolerance: sig(tol),
    equilateral: eq,
    equilateralTolerance: eqTol,
    claims,
    claimsPassed: claims.filter((c) => c.holds).length,
  };
}

/* The position the live page saved in porting/live-fixtures/nobbs.json. */
const EXAMPLE_ARGS = JSON.stringify({
  O: [170, 210], R: [125, 210], A: [215, 210], B: [170, 255], C: [147.5, 171.02885682970026],
});

/* A' at 0°, B' at 120°, C' at 240° on the default circle: an exact
   equilateral contact triangle, so the Gergonne line is at infinity. */
const EQUILATERAL_ARGS = JSON.stringify({
  A: [215, 210], B: [147.5, 248.97114317029974], C: [147.5, 171.02885682970026],
});

export function actions(): GameActions {
  return {
    gergonne_line: {
      describe:
        "For a configuration of three contact points A', B', C' on the incircle (as [x, y] or { x, y } board points in the page's 520 x 450 picture, y down; omit any for the opening picture), run the real Nobbs core. Draw the tangents and the outer triangle, locate the three Nobbs crossings A'', B'', C'' and the Gergonne point G, then measure the page's three claims: the crossings are collinear, the cevians A'A, B'B, C'C concur at G (Desargues), and the line is the polar of G in the incircle, (X-O)·(G-O) = r². Reports the pixel and exact crossings, the three residuals and a boolean per claim. O, R and the showNames, magicAxis, gergonnePoint switches are optional; an equilateral configuration sends the line to infinity and is handled by equilateral_at_infinity. This is a demonstration with no win or loss.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const n = r.nobbsPoints;
        return {
          circle: r.circle,
          options: r.options,
          contactPoints: r.contactPoints,
          outerTriangle: r.outerTriangle,
          nobbsPoints: n,
          gergonnePoint: r.gergonnePoint,
          magicAxis: r.magicAxis,
          exact: r.exact,
          crossings: r.crossings,
          residuals: r.residuals,
          tolerance: r.tolerance,
          claims: r.claims,
          claimsPassed: r.claimsPassed,
          equilateral: r.equilateral,
          note:
            `A'' = ${JSON.stringify(n.A2)}, B'' = ${JSON.stringify(n.B2)} and ` +
            `C'' = ${JSON.stringify(n.C2)} lie on one line: C'' is ${r.residuals.collinearity} ` +
            `board units from A''B'' (tolerance ${r.tolerance}). The cevians meet at G = ` +
            `${JSON.stringify(r.gergonnePoint)} with spread ${r.residuals.concurrency}, and the ` +
            `largest relative polar error ${r.residuals.polar} says each crossing satisfies ` +
            `(X-O)·(G-O) = r². ${r.claimsPassed} of ${r.claims.length} core claims hold. ` +
            (r.crossingsAtInfinity
              ? "The crossings are infinite here (the configuration is equilateral or degenerate): use equilateral_at_infinity to see why. "
              : "") + NO_GAME,
        };
      },
    },

    equilateral_at_infinity: {
      describe:
        "For the same configuration (arguments as in gergonne_line, plus an optional relative tolerance in (0, 1] for a hand-dragged picture, default 1e-4), test when the Gergonne line escapes to infinity. The core reports whether the contact and outer triangles are equilateral, their side lengths and spreads, and the three Nobbs crossings: in an exactly equilateral picture each contact side is parallel to the matching outer side, so the pixel crossings are NaN, the exact crossings are null or enormous, G coincides with the centre O, and the line is the line at infinity. This is a demonstration with no win or loss.",
      args: EQUILATERAL_ARGS,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const eqTol = eqTolerance(args);
        const g = C.compute(s);
        const e = C.exactConfiguration(s);
        const eq = C.equilateral(s, eqTol);
        const r = C.residuals(s);
        const radius = C.radius(s);
        const inner = [C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.C, s.A)];
        const outer = e && e.AP && e.BP && e.CP
          ? [C.dist(e.AP, e.BP), C.dist(e.BP, e.CP), C.dist(e.CP, e.AP)]
          : null;
        const spread = (v: number[]): number => Math.max(...v) - Math.min(...v);
        return {
          circle: { center: pt(g.circle.center), radius: r6(radius) },
          contactPoints: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          outerTriangle: { AP: pt(g.vertices.AP), BP: pt(g.vertices.BP), CP: pt(g.vertices.CP) },
          tolerance: eqTol,
          equilateral: eq,
          innerSides: inner.map(r6),
          outerSides: outer ? outer.map(r6) : null,
          innerSpread: r6(spread(inner)),
          outerSpread: outer ? r6(spread(outer)) : null,
          nobbsPoints: {
            A2: pt(g.nobbs.A2), B2: pt(g.nobbs.B2), C2: pt(g.nobbs.C2),
          },
          pixelValid: g.valid,
          crossingsAtInfinity: !g.valid,
          exactCrossings: e ? {
            A2: pt(e.A2), B2: pt(e.B2), C2: pt(e.C2), G: pt(e.G),
          } : null,
          gergonnePoint: pt(g.G),
          residuals: {
            collinearity: sig(r.collinearity),
            concurrency: sig(r.concurrency),
            polar: sig(r.polar),
          },
          note: eq
            ? `The contact sides are ${inner.map(r6).join(", ")} board units and the outer sides are ` +
              `${outer ? outer.map(r6).join(", ") : "not finite"}, so both triangles are equilateral. ` +
              "Each contact side is parallel to the matching outer side, so its Nobbs crossing runs " +
              "off to infinity: the core's pixel intersection returns NaN for all three dots and its " +
              "exact construction returns null or enormous coordinates. G falls on the centre O, and " +
              "the Gergonne line is the line at infinity. " + NO_GAME
            : `At tolerance ${eqTol} this is not equilateral (inner side spread ` +
              `${r6(spread(inner))}, outer side spread ${outer ? r6(spread(outer)) : "n/a"}). ` +
              `The Nobbs crossings are ${g.valid ? "finite and collinear" : "not finite"}: ` +
              `${JSON.stringify(g.nobbs)}. Put A', B', C' at 0°, 120° and 240° on the circle, or ` +
              "raise tolerance for a hand-dragged picture, to see the line escape to infinity. " +
              NO_GAME,
        };
      },
    },
  };
}

/** Echo the saved fields, then re-measure that exact picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Nobbs state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Nobbs position must be an object");
  }
  const C = core();
  let s: State;
  let savedReadable = true;
  try {
    s = buildState(C, state);
    s.moves = Math.max(0, Math.trunc(num(state, "moves", 0)));
    s.explored = readBool(state.explored, "explored", false);
  } catch {
    savedReadable = false;
    s = C.start({});
  }
  const r = reading(C, s);
  const saved: Json = {
    O: pt(s.O), R: pt(s.R), A: pt(s.A), B: pt(s.B), C: pt(s.C),
    showNames: s.showNames, magicAxis: s.magicAxis, gergonnePoint: s.gergonnePoint,
    moves: s.moves, explored: s.explored,
  };
  return {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    moves: s.moves,
    explored: s.explored,
    done: C.result(s) === "done",
    circle: r.circle,
    options: r.options,
    contactPoints: r.contactPoints,
    outerTriangle: r.outerTriangle,
    nobbsPoints: r.nobbsPoints,
    gergonnePoint: r.gergonnePoint,
    magicAxis: r.magicAxis,
    pixelValid: r.pixelValid,
    crossingsAtInfinity: r.crossingsAtInfinity,
    exact: r.exact,
    crossings: r.crossings,
    residuals: r.residuals,
    equilateral: r.equilateral,
    claims: r.claims,
    claimsPassed: r.claimsPassed,
    reading: r,
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below is from the applet's opening picture. "
        : "Track.state saved the five draggable handles O, R, A', B', C', the three checkboxes, the move count and the explored flag; no derived points are saved. ") +
      (r.crossingsAtInfinity
        ? "These contact points make the Nobbs crossings infinite (an equilateral or degenerate picture), so the Gergonne line is at infinity. "
        : `The core rebuilds A'', B'', C'' and G, with collinearity ${r.residuals.collinearity}, ` +
          `cevian spread ${r.residuals.concurrency} and polar error ${r.residuals.polar}: ` +
          `${r.claimsPassed} of ${r.claims.length} claims hold. `) +
      NO_GAME,
  };
}
