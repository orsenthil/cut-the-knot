/*
 * run_game_logic actions and saved-position reader for Tangent to Two Circles I.
 * Real core: tangent-two-circles-i/tangent-two-circles-i-core.js -> src/generated/
 * cores.js at build time. The two circles, the Thales and auxiliary circles,
 * the helper point U, the contact points, the common tangents, the true tangent
 * count and the status line all come from TangentTwoCirclesICore. This file only
 * validates, reports and measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number };
type S = { Om: Pt; P: Pt; Qm: Pt; R: Pt; showNames: boolean };
type Handle = "Om" | "P" | "Qm" | "R";
type Fig = {
  O: Pt; Q: Pt; P: Pt; R: Pt; Om: Pt; Qm: Pt;
  rO: number; rQ: number; d: number; external: boolean;
  aux: Circle; thales: Circle; small: Pt;
  K: Pt | null; noDraw: boolean; U: Pt | null; S: Pt | null;
  pairs: [Pt, Pt][];
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; HANDLES: string[];
  start(): S;
  clampPoint(s: S, name: string, q: Pt): Pt;
  move(s: S, name: string, q: Pt): S;
  option(s: S, name: string, value: unknown): S;
  compute(s: S): Fig;
  tangentCount(f: Fig): number;
  describe(f: Fig, s: S): string;
  dist(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { TangentTwoCirclesICore: Core }>)["tangent-two-circles-i"]
    .TangentTwoCirclesICore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): { x: number; y: number } | null =>
  (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle): { centre: { x: number; y: number }; radius: number } =>
  ({ centre: pt(c.center) as { x: number; y: number }, radius: r6(c.r) });
const small = (v: number): boolean => Number.isFinite(v) && Math.abs(v) < 1e-6;

/** A finite {x,y}, as an action argument (the page clamps dragged handles). */
function point(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const { x, y } = v;
  if (!finite(x) || !finite(y)) throw new Error(`${label} must have finite numbers x and y`);
  return { x, y };
}

/** A point the page can actually put a handle on: inside the core's board margin. */
function onBoard(C: Core, v: unknown, label: string): Pt {
  const p = point(v, label);
  const hiX = C.WIDTH - C.MARGIN, hiY = C.HEIGHT - C.MARGIN;
  if (p.x < C.MARGIN || p.x > hiX || p.y < C.MARGIN || p.y > hiY) {
    throw new Error(`${label} must have x from ${C.MARGIN} to ${hiX} and y from ${C.MARGIN} to ${hiY}`);
  }
  return p;
}

/** A saved handle: only x and y, and reachable on the board. */
function savedPoint(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const extra = Object.keys(v).filter((k) => k !== "x" && k !== "y");
  if (extra.length) throw new Error(`${label} has an unknown field "${extra[0]}"`);
  return onBoard(C, v, label);
}

/** The opening figure, with any handle moved and showNames replaced. */
function pictureState(C: Core, a: Json): S {
  let s = C.start();
  for (const h of C.HANDLES) {
    const v = a[h];
    if (v === undefined || v === null) continue;
    s = C.move(s, h, point(v, `argument "${h}"`));
  }
  if (a.showNames !== undefined && a.showNames !== null) {
    if (typeof a.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    s = C.option(s, "showNames", a.showNames);
  }
  return s;
}

const POINTS = "Handles Om, P, Qm, R are {x,y} on the 400 by 300 board (x 14..386, y 14..286); moving any one puts all four handles on its y. showNames is true/false. Anything omitted is as the page opens.";

/** Every point and line the page draws, plus the page's own status line. */
function report(C: Core, s: S) {
  const f = C.compute(s);
  return {
    handles: Object.fromEntries(C.HANDLES.map((h) => [h, pt(s[h as Handle])])),
    showNames: s.showNames,
    centres: { O: pt(f.O), Q: pt(f.Q) },
    radii: { O: r6(f.rO), Q: r6(f.rQ) },
    centreDistance: r6(f.d),
    tangentFamily: f.external ? "outer" : "inner",
    auxiliaryCircle: circle(f.aux),
    thalesCircle: circle(f.thales),
    helperPoints: { U: pt(f.U), upperS: pt(f.S) },
    contactPointK: pt(f.K),
    commonTangents: f.pairs.map(([a, b]) => [pt(a), pt(b)]),
    noDraw: f.noDraw,
    tangentCount: C.tangentCount(f),
    says: C.describe(f, s),
  };
}

/** The true number of common tangents and the gaps that decide it. */
function counts(C: Core, s: S) {
  const f = C.compute(s), n = C.tangentCount(f);
  const situation = n === 4 ? "separate circles"
    : n === 3 ? "circles touching outside"
    : n === 2 ? "overlapping circles"
    : n === 1 ? "circles touching inside"
    : "one circle inside the other, or concentric";
  return {
    radii: { O: r6(f.rO), Q: r6(f.rQ) },
    centreDistance: r6(f.d),
    gapOutside: r6(f.d - (f.rO + f.rQ)),
    gapInside: r6(f.d - Math.abs(f.rO - f.rQ)),
    tangentFamily: f.external ? "outer" : "inner",
    tangentCount: n,
    situation,
    drawnPairs: f.noDraw ? 0 : f.pairs.length,
    contactPointK: pt(f.K),
    noDraw: f.noDraw,
    note: "The page draws two lines whenever its helper circles meet; at internal tangency one true tangent exists but the helper circles only touch at the smaller centre, so none is drawn.",
    says: C.describe(f, s),
  };
}

/** Distance from c to the line through a and b, minus zero, for the tangent test. */
function lineDistance(C: Core, a: Pt, b: Pt, c: Pt): number | null {
  const len = C.dist(a, b);
  if (!(len > 0)) return null;
  return Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / len;
}

/** Check Thales' right angle, the two helper circles and both tangent lines. */
function checks(C: Core, s: S) {
  const f = C.compute(s);
  if (f.noDraw || !f.U) {
    return {
      found: false, trueTangentCount: C.tangentCount(f),
      note: "The helper circles do not meet, so the page draws no tangent to check.",
      says: C.describe(f, s),
    };
  }
  const U = f.U;
  const auxResidual = C.dist(f.aux.center, U) - f.aux.r;
  const thalesResidual = C.dist(f.thales.center, U) - f.thales.r;
  const rightAngleDot = (f.O.x - U.x) * (f.Q.x - U.x) + (f.O.y - U.y) * (f.Q.y - U.y);
  const lines = f.pairs.map(([a, b]) => {
    const fromO = lineDistance(C, a, b, f.O);
    const fromQ = lineDistance(C, a, b, f.Q);
    const errorAtO = fromO === null ? null : fromO - f.rO;
    const errorAtQ = fromQ === null ? null : fromQ - f.rQ;
    return {
      from: pt(a), to: pt(b),
      errorAtO: errorAtO === null ? null : r6(errorAtO),
      errorAtQ: errorAtQ === null ? null : r6(errorAtQ),
      touchesBoth: errorAtO !== null && errorAtQ !== null && small(errorAtO) && small(errorAtQ),
    };
  });
  return {
    found: true,
    tangentFamily: f.external ? "outer" : "inner",
    helper: {
      U: pt(U), upperS: pt(f.S),
      auxiliaryResidual: r6(auxResidual), thalesResidual: r6(thalesResidual),
      rightAngleDot: r6(rightAngleDot),
    },
    lines,
    holds: small(auxResidual) && small(thalesResidual) && small(rightAngleDot) &&
      lines.length === 2 && lines.every((l) => l.touchesBoth),
    note: "U lies on both helper circles and angle OUQ is right; each drawn line is exactly one radius away from each centre.",
    says: C.describe(f, s),
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe: "Build the two circles, Thales' circle on OQ, the auxiliary circle, the helper point U, the four contact points and the common tangents; report every point and the page's status line. " + POINTS,
      args: "{}",
      run: (args) => report(core(), pictureState(core(), args)),
    },
    tangent_count: {
      describe: "Count the true common tangents from the radii and the centre distance (0, 1, 2, 3 or 4), and say how many lines the applet actually draws. " + POINTS,
      args: '{"Qm":{"x":180,"y":180},"R":{"x":210,"y":180}}',
      run: (args) => counts(core(), pictureState(core(), args)),
    },
    check_tangents: {
      describe: "Verify the construction numerically: U lies on the auxiliary and Thales circles, OUQ is a right angle, and each drawn line is one radius from each centre. " + POINTS,
      args: "{}",
      run: (args) => checks(core(), pictureState(core(), args)),
    },
    move_handle: {
      describe: "Drag one of the four handles towards a point, using the page's own clamp. The dragged y becomes the shared centre line; report the figure before and after. " + POINTS + ' "handle" is one of Om, P, Qm, R and "to" is {x,y}.',
      args: '{"handle":"Om","to":{"x":5,"y":95}}',
      run: (args) => {
        const C = core(), s = pictureState(C, args), h = args.handle;
        if (typeof h !== "string" || !C.HANDLES.includes(h)) {
          throw new Error('argument "handle" must be one of Om, P, Qm, R');
        }
        const to = point(args.to, 'argument "to"');
        const moved = C.move(s, h, to);
        const placedAt = moved[h as Handle];
        return {
          handle: h, requested: pt(to), placedAt: pt(placedAt),
          clamped: placedAt.x !== to.x || placedAt.y !== to.y,
          centreLineY: placedAt.y,
          before: report(C, s), after: report(C, moved),
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent to Two Circles I state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent to Two Circles I position must be an object");
  const C = core();
  const allowed = [...C.HANDLES, "showNames"];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Tangent to Two Circles I position has an unknown field "${k}"`);
  }
  for (const h of C.HANDLES) {
    if (state[h] === undefined || state[h] === null) throw new Error(`saved ${h} is missing`);
  }
  const ys = C.HANDLES.map((h) => savedPoint(C, state[h], `saved ${h}`).y);
  if (!ys.every((y) => y === ys[0])) throw new Error("saved handles must all share one y (the centre line)");
  if (typeof state.showNames !== "boolean") throw new Error("saved showNames must be a boolean");

  let s = C.start();
  for (const h of C.HANDLES) s = C.move(s, h, state[h] as Pt);
  s = C.option(s, "showNames", state.showNames);
  const opening = C.start();
  const openingPicture = C.HANDLES.every((h) => s[h as Handle].x === opening[h as Handle].x &&
    s[h as Handle].y === opening[h as Handle].y) &&
    s.showNames === opening.showNames;
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(C, s),
    count: counts(C, s),
    checks: checks(C, s),
    note: "A figure to explore, with no win or loss. " + C.describe(C.compute(s), s),
  };
}
