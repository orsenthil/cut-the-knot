/*
 * run_game_logic actions and saved-position reader for Tangent Cups.
 * Real core: tangent-cups/tangent-cups-core.js -> src/generated/cores.js at
 * build time. The two circles, their four common tangents, the cups and the
 * eight marked segments all come from TangentCupsCore; this file only validates,
 * measures and reports. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { a: Pt; b: Pt };
type State = { Om: Pt; P: Pt; Qm: Pt; R: Pt; showStatement: boolean };
type Segment = { from: Pt; to: Pt; circle: string; line: string; name: string };
type Figure = {
  O: Pt; Q: Pt; r1: number; r2: number; d: number; external: boolean;
  K: Pt | null; noDraw: boolean; fourCups: boolean;
  line1: Line | null; line2: Line | null; line3: Line | null; line4: Line | null;
  U1: Pt | null; U2: Pt | null; V1: Pt | null; V2: Pt | null;
  S1: Pt | null; S2: Pt | null; T1: Pt | null; T2: Pt | null;
  C13: Pt | null; C14: Pt | null; C23: Pt | null; C24: Pt | null;
  segments: Segment[]; commonLength: number | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; HANDLES: string[];
  start(): State;
  normalise(s: State): { O: Pt; Q: Pt; r1: number; r2: number; d: number; overlap: boolean; external: boolean };
  compute(s: State): Figure;
  move(s: State, name: string, q: Pt): State;
  option(s: State, name: string, value: boolean): State;
  clampPoint(q: Pt): Pt;
  legalMoves(): string[];
  result(): null;
  describe(f: Figure, s: State): string;
  dist(a: Pt, b: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentCupsCore: Core }>)["tangent-cups"].TangentCupsCore;

const HANDLES = ["Om", "P", "Qm", "R"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const optPt = (p: Pt | null): Pt | null => (p === null ? null : pt(p));
const optLine = (l: Line | null): Line | null => (l === null ? null : { a: pt(l.a), b: pt(l.b) });

/** A point argument: an object with only finite x and y, as the page's handles use. */
function finitePoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
    throw new Error(`${label} must have finite numbers x and y`);
  }
  return { x, y };
}

/** A handle position the page can actually save: inside the core's own drag clamp. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  const p = finitePoint(v, label);
  const xHi = C.WIDTH - C.MARGIN, yHi = C.HEIGHT - C.MARGIN;
  if (p.x < C.MARGIN || p.x > xHi || p.y < C.MARGIN || p.y > yHi) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${xHi} and y from ${C.MARGIN} to ${yHi}`);
  }
  return p;
}

/** The opening picture, with any of the four handles and the checkbox replaced. */
function picture(C: Core, a: Json): State {
  let s = C.start();
  for (const h of HANDLES) if (a[h] != null) s = C.move(s, h, finitePoint(a[h], `argument "${h}"`));
  if (a.showStatement != null) {
    if (typeof a.showStatement !== "boolean") throw new Error('argument "showStatement" must be true or false');
    s = C.option(s, "showStatement", a.showStatement as boolean);
  }
  return s;
}

/** The circles, tangents, cups and equal segments, all measured from the core. */
function report(C: Core, s: State) {
  const f = C.compute(s), n = C.normalise(s);
  const segments = f.segments.map((g) => ({
    name: g.name, circle: g.circle, line: g.line,
    from: pt(g.from), to: pt(g.to), length: r6(C.dist(g.from, g.to)),
  }));
  const common = f.commonLength === null ? null : r6(f.commonLength);
  return {
    handles: { Om: pt(s.Om), P: pt(s.P), Qm: pt(s.Qm), R: pt(s.R) },
    showStatement: s.showStatement,
    circles: {
      left: { centre: pt(f.O), radius: r6(f.r1) },
      right: { centre: pt(f.Q), radius: r6(f.r2) },
      distance: r6(f.d), overlap: n.overlap,
    },
    tangentPairFirst: f.external ? "outer" : "inner",
    figureDrawn: !f.noDraw, fourCups: f.fourCups,
    innerCentreOfSimilitudeK: optPt(f.K),
    tangents: {
      line1: optLine(f.line1), line2: optLine(f.line2),
      line3: optLine(f.line3), line4: optLine(f.line4),
    },
    tangencyPoints: {
      U1: optPt(f.U1), U2: optPt(f.U2), V1: optPt(f.V1), V2: optPt(f.V2),
      S1: optPt(f.S1), S2: optPt(f.S2), T1: optPt(f.T1), T2: optPt(f.T2),
    },
    cups: { C13: optPt(f.C13), C14: optPt(f.C14), C23: optPt(f.C23), C24: optPt(f.C24) },
    segments,
    commonLength: common,
    allEqual: segments.length === 8 && common !== null && segments.every((g) => Math.abs(g.length - common) < 1e-6),
    says: C.describe(f, s),
  };
}

const POINTS = "Om and Qm are the circle centres, P and R set their radii; each is {x,y} and the core clamps it " +
  "inside the 400 by 300 board (x 6..394, y 6..294). showStatement (true/false) marks the eight equal segments. " +
  "As in the applet, moving any handle vertically moves all four handles to the same y. Anything omitted is as the page opens.";

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the two circles, their four common tangents, the four cups where an outer and an inner tangent cross, and the eight marked segments; report every point, the segment lengths and the page's status line. " + POINTS,
      args: '{"P":{"x":160,"y":150},"showStatement":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    drag_handle: {
      describe: "Move one named handle toward a point with the page's own clamp and report the picture before and after: where it lands, the two radii, the cups, the common segment length and the status line. " + POINTS + ' "handle" is Om, P, Qm or R and "to" is {x,y}.',
      args: '{"handle":"Om","to":{"x":100,"y":90}}',
      run: (args) => {
        const C = core(), s = picture(C, args), h = args.handle;
        if (typeof h !== "string" || !C.legalMoves().includes(h)) {
          throw new Error('argument "handle" must be one of Om, P, Qm, R');
        }
        const to = finitePoint(args.to, 'argument "to"');
        const moved = C.move(s, h, to);
        return {
          handle: h,
          requested: pt(to),
          placedAt: pt(moved[h as keyof State] as Pt),
          before: report(C, s),
          after: report(C, moved),
          note: "The applet copies the moved handle's y to all four handles, keeping the centres level.",
        };
      },
    },
    sweep_handle: {
      describe: "Move one handle to each point in a list with the page's own clamp and report, for each stop, whether the figure draws, which tangent pair comes first, the four cups and whether all eight segments are the same length. " + POINTS + ' "handle" is Om, P, Qm or R and "points" is a list of 1 to 12 {x,y} objects.',
      args: '{"handle":"P","points":[{"x":200,"y":150},{"x":160,"y":150},{"x":100,"y":150},{"x":240,"y":150}]}',
      run: (args) => {
        const C = core(), base = picture(C, args), h = args.handle;
        if (typeof h !== "string" || !C.legalMoves().includes(h)) {
          throw new Error('argument "handle" must be one of Om, P, Qm, R');
        }
        const points = args.points;
        if (!Array.isArray(points) || points.length < 1 || points.length > 12) {
          throw new Error('argument "points" must be a list of 1 to 12 {x,y} objects');
        }
        const rows = points.map((raw, i) => {
          const requested = finitePoint(raw, `points[${i}]`);
          const moved = C.move(base, h, requested);
          const r = report(C, moved);
          return {
            requested: pt(requested), at: pt(moved[h as keyof State] as Pt),
            figureDrawn: r.figureDrawn, fourCups: r.fourCups,
            tangentPairFirst: r.tangentPairFirst,
            commonLength: r.commonLength, allEqual: r.allEqual,
          };
        });
        return {
          handle: h, rows,
          drawnRows: rows.filter((row) => row.figureDrawn).length,
          allDrawnEqual: rows.some((row) => row.allEqual) && rows.filter((row) => row.figureDrawn).every((row) => row.allEqual),
          note: "From each cup the two segments to its tangency points are equal; when the four cups exist all eight marked segments have one common length.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent Cups state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent Cups position must be an object");
  const allowed = [...HANDLES, "showStatement"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent Cups position has an unknown field "${k}"`);
  }
  const C = core();
  const saved = {} as Record<typeof HANDLES[number], Pt>;
  for (const h of HANDLES) saved[h] = onBoard(C, state[h], `saved ${h}`);
  const ys = HANDLES.map((h) => saved[h].y);
  if (ys.some((y) => y !== ys[0])) {
    throw new Error("saved handles must share one y: moving a handle moves all four together");
  }
  let s = C.start();
  for (const h of HANDLES) s = C.move(s, h, saved[h]);
  if (typeof state.showStatement !== "boolean") throw new Error("saved showStatement must be a boolean");
  s = C.option(s, "showStatement", state.showStatement as boolean);

  const opening = C.start();
  const openingPicture = HANDLES.every((h) => s[h].x === opening[h].x && s[h].y === opening[h].y) && !s.showStatement;
  return {
    stateVersion, kind: "demo", openingPicture,
    result: C.result(),
    ...report(C, s),
    note: "The saved handles and checkbox are rebuilt with the same core the page draws from: the circles, cups, " +
      "segment lengths and status line are measured, not taken from the saved text. " + C.describe(C.compute(s), s),
  };
}
