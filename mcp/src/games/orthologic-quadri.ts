/*
 * run_game_logic actions and saved-position reader for Orthologic Quadri.
 *
 * The real core is orthologic-quadri/orthologic-quadri-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Drag the corners of a convex quadrilateral ABCD. H is the orthocentre of
 * ABC, S of ACD. Through H draw the parallel to AD (meeting AB at Q) and the
 * parallel to CD (meeting BC at P). The page's claim is SH perpendicular to
 * PQ. Darij Grinberg's proof uses Maxwell's theorem on triangles BPQ and ACS:
 * the perpendiculars from B, P, Q to AC, AS, CS concur at H, so by the
 * converse the perpendiculars from S, C, A to PQ, QB, BP concur too, and the
 * first of those is the line SH.
 *
 * This is NOT Orthologic Pedal: there is no pedal triangle and no free point
 * P whose isogonal conjugate is wanted. Here P and Q are the intersections of
 * the two parallels through H with the sides. In a rectangle the claim
 * degenerates rather than failing: H = B, S = D and P = Q = B, so PQ shrinks
 * to a point and its direction (hence the right angle) is undefined.
 *
 * Coordinates are the applet's 400 x 300 board, y downward. This is an
 * illustration with no win or loss; the tracker records exploration.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; hint: boolean; statement: boolean };
type State = { A: Pt; B: Pt; C: Pt; D: Pt; options: Options; explored: boolean };
type Claims = {
  perpendicular: boolean; maxwell: boolean; altitudes: boolean;
  parallels: boolean; onLines: boolean;
};
type Measures = {
  perpendicularError: number; perpendicularDot: number; maxwellError: number;
  altitudeError: number; parallelError: number; lineError: number;
};
type Figure = {
  noDraw: boolean;
  A: Pt; B: Pt; C: Pt; D: Pt;
  Ah: Pt; Bh: Pt; Ch: Pt; H: Pt;
  As: Pt; Cs: Pt; Ds: Pt; S: Pt;
  P: Pt; Q: Pt; T: Pt;
  lineAD: Pt[]; lineCD: Pt[]; lineHS: Pt[];
  claims: Claims; measures: Partial<Measures>; tol: number;
};
type Geometry = Figure | null;
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  EPS: number; PARALLEL: number; TOL: number;
  start(options?: Partial<Options>): State;
  move(state: State, name: string, p: Pt): State;
  setOption(state: State, name: string, on: boolean): State;
  geometry(state: State): Geometry;
  compute(a: Pt, b: Pt, c: Pt, d: Pt): Geometry;
  describe(state: State): string;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
};

const core = (): Core =>
  cores["orthologic-quadri"].OrthologicQuadriCore as unknown as Core;

const CORNERS = ["A", "B", "C", "D"] as const;
const KEY_POINTS = ["H", "S", "P", "Q", "T"] as const;
type Corner = (typeof CORNERS)[number];
type Corners = Record<Corner, Pt>;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A strict point for action arguments: the page's {x,y} or a tutor's [x,y]. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** A lenient point for a saved record; a damaged field falls back to the start. */
function maybePoint(raw: unknown): Pt | null {
  if (isPlain(raw) && Number.isFinite(Number(raw.x)) && Number.isFinite(Number(raw.y))) {
    return { x: Number(raw.x), y: Number(raw.y) };
  }
  if (Array.isArray(raw) && raw.length === 2 &&
      Number.isFinite(Number(raw[0])) && Number.isFinite(Number(raw[1]))) {
    return { x: Number(raw[0]), y: Number(raw[1]) };
  }
  return null;
}

function readOptions(raw: unknown, home: Options): Options {
  if (!isPlain(raw)) return { ...home };
  return {
    names: typeof raw.names === "boolean" ? raw.names : home.names,
    hint: typeof raw.hint === "boolean" ? raw.hint : home.hint,
    statement: typeof raw.statement === "boolean" ? raw.statement : home.statement,
  };
}

/**
 * Build the page's state from four checked corners. Missing action corners
 * keep the applet's opening quadrilateral; the core's move() clamps a corner
 * to the board exactly as a handle drag does.
 */
function stateFrom(C: Core, corners: Corners, optionsRaw: unknown): State {
  const home = C.start();
  let s = C.start(readOptions(optionsRaw, home.options));
  for (const name of CORNERS) s = C.move(s, name, corners[name]);
  return s;
}

function actionCorners(C: Core, args: Json): Corners {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const home = C.start();
  const corners = {} as Corners;
  for (const name of CORNERS) {
    corners[name] = args[name] !== undefined && args[name] !== null
      ? readPoint(args[name], name)
      : home[name];
  }
  return corners;
}

const optionsRaw = (args: Json): unknown => args.options ?? args;

const drawable = (C: Core, g: Geometry): g is Figure =>
  !!g && !g.noDraw && C.finite(g.P) && C.finite(g.Q) && C.finite(g.T);

const readings = (g: Figure) => ({
  points: {
    A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
    Ah: pt(g.Ah), Bh: pt(g.Bh), Ch: pt(g.Ch), H: pt(g.H),
    As: pt(g.As), Cs: pt(g.Cs), Ds: pt(g.Ds), S: pt(g.S),
    P: pt(g.P), Q: pt(g.Q), T: pt(g.T),
  },
  lines: {
    throughHParallelToAD: [pt(g.lineAD[0]), pt(g.lineAD[1])],
    throughHParallelToCD: [pt(g.lineCD[0]), pt(g.lineCD[1])],
    HS: [pt(g.lineHS[0]), pt(g.lineHS[1])],
    PQ: [pt(g.P), pt(g.Q)],
  },
  measures: {
    perpendicularError: sig(g.measures.perpendicularError),
    perpendicularDot: sig(g.measures.perpendicularDot),
    maxwellError: sig(g.measures.maxwellError),
    altitudeError: sig(g.measures.altitudeError),
    parallelError: sig(g.measures.parallelError),
    lineError: sig(g.measures.lineError),
  },
});

const PERP_NOTE =
  "H is the orthocentre of ABC and S of ACD. Maxwell's theorem on triangles BPQ and ACS makes the perpendiculars from B, P, Q to AC, AS, CS concur at H; its converse gives the perpendiculars from S, C, A to PQ, QB, BP concurrent, so SH meets PQ at a right angle. Each residual is a unit-free cosine (or sine), so zero means exactly perpendicular (or parallel). Unlike Orthologic Pedal there is no pedal triangle and no free point to conjugate: P and Q are where the parallels through H to CD and AD cut BC and AB.";
const DEGENERATE_NOTE =
  " This drawing has collapsed to a special case: H or S did not resolve, or P, Q and T are not all finite, so the right angle cannot be measured here. Move a corner away from the others and try again.";
const RECT_NOTE =
  "In a rectangle ABCD the triangles ABC and ACD are right-angled at B and D, so their orthocentres are H = B and S = D. The parallel to AD through H is side BC and the parallel to CD through H is side BA, so both cut the sides at B: P = Q = B. PQ has zero length, its direction is undefined and the cosine dot(SH,PQ)/(|SH||PQ|) is NaN, so the core marks all five claims false. The right-angle statement degenerates, it does not fail; nudge one corner off the rectangle and P and Q separate and SH becomes perpendicular to PQ.";

const FIXTURE_ARGS = JSON.stringify({
  A: [305, 150],
  B: [197.08004776987113, 50.04263969584949],
  C: [119.88563844530663, 217.54631805511508],
  D: [292.1060994002885, 188.94183423086506],
});

export function actions(): GameActions {
  return {
    sh_perpendicular_pq: {
      describe:
        "Take a quadrilateral with corners A, B, C, D on the page's 400 x 300 board (y downward), let H be the orthocentre of ABC and S of ACD, draw through H the parallels to AD and CD to meet AB at Q and BC at P, and check the page's claim that SH is perpendicular to PQ with the real core. Reports every constructed point, the six Maxwell perpendicularities, the altitude and parallel checks, the intersection T of HS with PQ, and the page's status line. Give each corner as [x, y] or { x, y }; omitted corners keep the opening figure, and hint, statement and names may be set at top level or under options. The example uses the four corners saved by the live fixture.",
      args: FIXTURE_ARGS,
      run: (args) => {
        const C = core();
        const s = stateFrom(C, actionCorners(C, args), optionsRaw(args));
        const g = C.geometry(s);
        if (!g) {
          return {
            board: C.VIEW, drawn: false, status: C.describe(s),
            note: "Two corners are less than one unit apart, so the applet stops before drawing. " +
              DEGENERATE_NOTE,
          };
        }
        return {
          board: C.VIEW,
          drawn: drawable(C, g),
          ...readings(g),
          claims: g.claims,
          tolerance: g.tol,
          status: C.describe(s),
          note: PERP_NOTE + (drawable(C, g) ? "" : DEGENERATE_NOTE),
        };
      },
    },

    rectangle_degeneracy: {
      describe:
        "Show the special case where the right-angle claim has no meaning: with ABCD a rectangle, the orthocentres collapse to H = B and S = D and the two parallels through H both meet the sides at B, so P = Q = B and PQ has zero length. Give x, y, width and height to lay out a rectangle (defaults 60, 60, 280, 180), or override any of A, B, C, D as [x, y] or { x, y } to nudge a corner and watch P and Q separate again. Reports H versus B, S versus D, the length of PQ, the undefined perpendicular residual and the five core claims.",
      args: '{ "x": 60, "y": 60, "width": 280, "height": 180 }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const x = args.x === undefined ? 60 : num(args, "x");
        const y = args.y === undefined ? 60 : num(args, "y");
        const width = args.width === undefined ? 280 : num(args, "width");
        const height = args.height === undefined ? 180 : num(args, "height");
        if (!(width > 0) || !(height > 0)) {
          throw new Error('arguments "width" and "height" must be positive');
        }
        const base: Corners = {
          A: { x, y }, B: { x: x + width, y },
          C: { x: x + width, y: y + height }, D: { x, y: y + height },
        };
        for (const name of CORNERS) {
          if (args[name] !== undefined && args[name] !== null) {
            base[name] = readPoint(args[name], name);
          }
        }
        const s = stateFrom(C, base, optionsRaw(args));
        const g = C.geometry(s);
        if (!g || g.noDraw) {
          return {
            board: C.VIEW, drawn: false, rectangle: { x, y, width, height },
            status: C.describe(s),
            note: "The construction did not resolve (two corners too close, or an orthocentre " +
              "off the board). " + DEGENERATE_NOTE,
          };
        }
        const scale = Math.max(1, width, height, C.dist(g.A, g.C));
        const hB = C.dist(g.H, g.B), sD = C.dist(g.S, g.D);
        const pq = C.dist(g.P, g.Q);
        const hEqualsB = hB <= C.TOL * scale;
        const sEqualsD = sD <= C.TOL * scale;
        const pqCollapsed = pq <= C.TOL * scale;
        return {
          board: C.VIEW,
          rectangle: { x, y, width, height },
          drawn: drawable(C, g),
          corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
          orthocentres: {
            H: pt(g.H), S: pt(g.S), B: pt(g.B), D: pt(g.D),
            hEqualsB, sEqualsD, residualHMinusB: sig(hB), residualSMinusD: sig(sD),
          },
          pq: { P: pt(g.P), Q: pt(g.Q), length: r6(pq), collapsed: pqCollapsed },
          perpendicularError: sig(g.measures.perpendicularError),
          claims: g.claims,
          tolerance: C.TOL,
          status: C.describe(s),
          note: hEqualsB && sEqualsD && pqCollapsed
            ? RECT_NOTE
            : "These corners are not exactly a rectangle (or the core could not resolve the " +
              "full figure), so PQ does not collapse. Use sh_perpendicular_pq to check SH against " +
              "PQ here; a genuine rectangle has H = B, S = D and P = Q = B.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Orthologic Quadri state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Orthologic Quadri position must be an object");
  const C = core();
  const home = C.start();
  const corners = {} as Corners;
  for (const name of CORNERS) corners[name] = maybePoint(state[name]) ?? home[name];
  const s = stateFrom(C, corners, state.options);
  const g = C.geometry(s);

  /* The page saved H, S, P, Q and T when it drew the figure; compare them. */
  const drift: Record<string, number | null> = {};
  for (const name of KEY_POINTS) {
    const saved = maybePoint(state[name]);
    const built = g ? g[name] : null;
    drift[name] = saved && built && C.finite(built) ? r6(C.dist(saved, built)) : null;
  }

  return {
    ...state,
    stateVersion,
    board: C.VIEW,
    options: s.options,
    reading: {
      drawn: drawable(C, g),
      points: g ? readings(g).points : null,
      lines: g ? readings(g).lines : null,
      measures: g ? readings(g).measures : null,
      claims: g ? g.claims : null,
      tolerance: C.TOL,
      status: C.describe(s),
    },
    savedPointDrift: drift,
    note:
      "Track.state saved the four draggable corners A, B, C, D, the orthocentres H of ABC and " +
      "S of ACD, the intersections P, Q and T, the three display switches and the page's own " +
      "claims and measures. The core rebuilds the whole construction from the saved corners and " +
      "reports how far its H, S, P, Q and T sit from the saved ones. This is an illustration " +
      "with no win or loss; the tracker records exploration.",
  };
}
