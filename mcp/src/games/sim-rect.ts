/*
 * run_game_logic actions and saved-position reader for Similar Rectangles
 * (SimRect). Real core: sim-rect/sim-rect-core.js -> src/generated/cores/ at
 * build time; the twin map, the common point and the circles all come from
 * SimRectCore. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type S = { w: number; h: number; x: number; y: number; r: number; theta: number; k: number;
  showCircles: boolean; extendLines: boolean; moves: number; explored: boolean };
type Computed = { big: Pt[]; small: Pt[]; ratio: number; kind: "point" | "translation" | "identity"; point: Pt | null;
  parallel: boolean; exact: boolean; halfTurned: boolean; circles: (Circle | null)[] | null;
  nested: boolean; pointInside: boolean; onBoard: boolean };
type Core = {
  VIEW: { width: number; height: number }; O: Pt; NAMES: string[]; K_MIN: number; K_MAX: number;
  EDGE: number; MIN_HALF: number;
  start(): S; ratio(s: S): number; image(s: S, z: Pt): Pt; compute(s: S): Computed;
  inBig(s: S, z: Pt, slack?: number): boolean; normAngle(t: number): number; dist(p: Pt, q: Pt): number;
};
const core = (): Core => (cores as unknown as Record<string, { SimRectCore: Core }>)["sim-rect"].SimRectCore;

const DEG = Math.PI / 180;
const SLACK = 1e-9;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });

function within(v: unknown, label: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${label} must be a finite number`);
  if (v < lo - SLACK || v > hi + SLACK) throw new Error(`${label} must be between ${r6(lo)} and ${r6(hi)}, got ${v}`);
  return v;
}

/** A signed half side of the big rectangle, as far as a dragged corner can take it. */
function halfSide(C: Core, v: unknown, label: string, max: number): number {
  const n = within(v, label, -max, max);
  if (Math.abs(n) < C.MIN_HALF - SLACK) throw new Error(`${label} must be at least ${C.MIN_HALF} from zero`);
  return n;
}
const maxW = (C: Core): number => C.O.x - C.EDGE;
const maxH = (C: Core): number => C.O.y - C.EDGE;

/** The smallest and largest half diagonal the copy can have. */
const halfDiagonals = (C: Core): [number, number] =>
  [(C.K_MIN / 100) * Math.hypot(C.MIN_HALF, C.MIN_HALF), (C.K_MAX / 100) * Math.hypot(maxW(C), maxH(C))];

/** A picture from action arguments; everything left out is the opening picture's. */
function picture(C: Core, a: Json, fallback: Json = {}): S {
  if (!isPlain(a)) throw new Error("arguments must be an object");
  const o = C.start();
  const get = (k: string): unknown => a[k] ?? fallback[k];
  const opt = (k: string, d: number, lo: number, hi: number): number =>
    get(k) == null ? d : within(get(k), `argument "${k}"`, lo, hi);
  const w = get("w") == null ? o.w : halfSide(C, get("w"), 'argument "w"', maxW(C));
  const h = get("h") == null ? o.h : halfSide(C, get("h"), 'argument "h"', maxH(C));
  const diag = Math.hypot(w, h), [lo, hi] = halfDiagonals(C);
  const ratio = opt("ratio", o.k / 100, lo / diag, hi / diag);
  const turn = opt("turnDegrees", 0, -360, 360);
  return { ...o, w, h, x: opt("x", o.x, 0, C.VIEW.width), y: opt("y", o.y, 0, C.VIEW.height),
    r: ratio * diag, theta: C.normAngle(turn * DEG) };
}

const named = (C: Core, ps: Pt[], prime: string): Record<string, Pt> =>
  Object.fromEntries(ps.map((p, i) => [C.NAMES[i] + prime, pt(p)]));

/** The picture in true words. */
function verdict(d: Computed): string {
  if (d.kind === "identity") return "The copy lies exactly on the big rectangle, so every point is its own twin.";
  if (d.kind === "translation") return "Same size and same way up, only shifted: no point is its own twin.";
  const equal = Math.abs(d.ratio - 1) < 1e-9;
  let text: string;
  if (d.exact && !d.halfTurned) text = "Matching sides are parallel and the same way up: the lines AA', BB', CC', DD' all pass through P (centre of a stretch).";
  else if (d.exact && equal) text = "Same size, half a turn: P is the centre of the half-turn, midway between each corner and its twin.";
  else if (d.exact) text = "Upside down with parallel sides: a stretch by a negative factor about P, which lies between each corner and its twin.";
  else if (d.parallel) text = "The sides are not exactly parallel, but within the page's one-unit band, so it leaves the circles out; P is still the one fixed point and the corner lines need not meet there exactly.";
  else if (equal) text = "Same size but turned: a plain rotation about P carries the big rectangle onto the copy.";
  else text = "Turned and resized: a spiral similarity (a turn plus a resizing) about P.";
  if (!d.onBoard) text += " P is outside the 600 by 390 picture, so no black dot is drawn.";
  return text;
}

function report(C: Core, s: S) {
  const d = C.compute(s), P = d.point;
  return {
    bigCorners: named(C, d.big, ""),
    copyCorners: named(C, d.small, "'"),
    copyCentre: pt(s),
    ratio: r6(d.ratio),
    turnDegrees: r6(s.theta / DEG),
    kind: d.kind,
    P: P ? pt(P) : null,
    twinOfP: P ? pt(C.image(s, P)) : null,
    distancesFromP: P ? C.NAMES.map((n, i) => ({ corner: n, toCorner: r6(C.dist(P, d.big[i])), toTwin: r6(C.dist(P, d.small[i])) })) : null,
    sidesExactlyParallel: d.exact,
    pageTreatsAsParallel: d.parallel,
    copyWhollyInsideBig: d.nested,
    pInsideBig: P ? C.inBig(s, P) : null,
    pInsideCopy: P ? d.pointInside : null,
    pOnPicture: P ? d.onBoard : null,
    verdict: verdict(d),
  };
}

export function actions(): GameActions {
  return {
    common_point: {
      describe: "Find the point P that is its own twin under the map from the big rectangle to the copy. Arguments (all optional, defaults are the opening picture): w, h = signed half sides of the big rectangle centred at (300,195), y running down; x, y = centre of the copy; ratio = copy size / big size; turnDegrees = turn of the copy, positive clockwise on screen. kind is point, translation (no such point) or identity (every point).",
      args: '{ "x": 330, "y": 230, "ratio": 0.5, "turnDegrees": 40 }',
      run: (args) => {
        const C = core();
        return report(C, picture(C, args));
      },
    },
    circles: {
      describe: "For a turned copy, report the four circles through P and each pair of twin corners (A,A'), (B,B'), (C,C'), (D,D'), with each radius compared to AA'/(2 |sin turn|). Takes the same arguments as common_point (default turnDegrees 40). There are none when the page treats the sides as parallel or there is no single P.",
      args: '{ "turnDegrees": 70, "ratio": 0.5 }',
      run: (args) => {
        const C = core(), s = picture(C, args, { turnDegrees: 40 }), d = C.compute(s), P = d.point;
        const list = d.circles && P ? d.circles.map((c, i) => {
          const pair = `${C.NAMES[i]}, ${C.NAMES[i]}'`;
          if (!c) return { corners: pair, circle: null, why: "P, the corner and its twin coincide, so these three points do not fix a circle." };
          return { corners: pair, circle: { x: r6(c.x), y: r6(c.y), r: r6(c.r) },
            radiusFromFormula: r6(C.dist(d.big[i], d.small[i]) / (2 * Math.abs(Math.sin(s.theta)))),
            missAtP: r6(Math.abs(C.dist(c, P) - c.r)), missAtCorner: r6(Math.abs(C.dist(c, d.big[i]) - c.r)),
            missAtTwin: r6(Math.abs(C.dist(c, d.small[i]) - c.r)) };
        }) : null;
        return { turnDegrees: r6(s.theta / DEG), ratio: r6(d.ratio), kind: d.kind, P: P ? pt(P) : null, circles: list,
          note: list ? "Turning P-to-corner into P-to-twin takes the same angle for every corner, so each circle is where the segment from that corner to its twin is seen at the turn angle; all of them pass through P." : verdict(d) };
      },
    },
    nest: {
      describe: "Apply the twin map again and again to a starting point (the copy inside the copy inside the copy) and report the distance to P after each step; it is multiplied by the ratio every time, so for ratio below 1 the nest closes down on P. Arguments: as common_point, plus steps (1..30) and from {x,y} on the board (default corner A).",
      args: '{ "turnDegrees": 40, "steps": 8 }',
      run: (args) => {
        const C = core(), s = picture(C, args), d = C.compute(s);
        const steps = args.steps == null ? 8 : within(args.steps, 'argument "steps"', 1, 30);
        if (!Number.isInteger(steps)) throw new Error('argument "steps" must be a whole number');
        let z: Pt = d.big[0];
        if (args.from != null) {
          if (!isPlain(args.from)) throw new Error('argument "from" must be {x,y}');
          z = { x: within(args.from.x, "from.x", 0, C.VIEW.width), y: within(args.from.y, "from.y", 0, C.VIEW.height) };
        }
        const P = d.point;
        const trail: { step: number; point: Pt; distanceToP: number | null }[] = [];
        for (let i = 0; i <= steps; i++) {
          trail.push({ step: i, point: pt(z), distanceToP: P ? r6(C.dist(z, P)) : null });
          z = C.image(s, z);
        }
        const note = !P ? verdict(d)
          : d.ratio < 1 - 1e-9 ? "The copy is smaller, so each step shrinks the distance to P by the ratio: a contraction with exactly one fixed point."
          : d.ratio > 1 + 1e-9 ? "The copy is larger, so each step moves further from P (unless the start is P). Running the map backwards would close in on it."
          : "Same size: each step keeps its distance to P, so the trail circles it and never closes in.";
        return { ratio: r6(d.ratio), turnDegrees: r6(s.theta / DEG), kind: d.kind, P: P ? pt(P) : null, trail, note };
      },
    },
    run_away: {
      describe: "Keep the copy's centre and ratio fixed and try several turns, reporting where P is each time. With ratio 1 and an off-centre copy, P runs off to infinity as the turn nears zero, and at zero turn there is none. Arguments: turns = 1..12 angles in degrees, plus optional w, h, x, y, ratio (default 1).",
      args: '{ "turns": [180, 90, 30, 10, 1, 0] }',
      run: (args) => {
        const C = core(), turns = args.turns;
        if (!Array.isArray(turns) || turns.length < 1 || turns.length > 12) throw new Error('argument "turns" must be 1 to 12 angles in degrees');
        const rows = Array.from(turns, (t, i) => {
          const s = picture(C, { ...args, turnDegrees: within(t, `turns[${i}]`, -360, 360) }, { ratio: 1 });
          const d = C.compute(s);
          return { turnDegrees: r6(s.theta / DEG), ratio: r6(d.ratio), kind: d.kind, P: d.point ? pt(d.point) : null,
            distanceFromBoardCentre: d.point ? r6(C.dist(d.point, C.O)) : null, onPicture: d.point ? d.onBoard : null };
        });
        return { rows, note: "A point fails to exist only for a same-size, same-way-up copy that is shifted; if it is not shifted, every point stays put." };
      },
    },
  };
}

/** Validate the saved inputs and re-measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Similar Rectangles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Similar Rectangles position must be an object");
  const C = core();
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be a boolean`);
    return state[k] as boolean;
  };
  const w = halfSide(C, state.w, "saved w", maxW(C)), h = halfSide(C, state.h, "saved h", maxH(C));
  const k = within(state.k, "saved k", C.K_MIN, C.K_MAX);
  if (!Number.isInteger(k)) throw new Error("saved k must be a whole number");
  const [lo, hi] = halfDiagonals(C);
  const r = within(state.r, "saved r", lo, hi);
  // r was set to k/100 of some reachable big rectangle's half diagonal.
  within((r * 100) / k, "saved r for this slider value", Math.hypot(C.MIN_HALF, C.MIN_HALF), Math.hypot(maxW(C), maxH(C)));
  const theta = within(state.theta, "saved theta", -Math.PI, Math.PI);
  if (theta <= -Math.PI) throw new Error("saved theta must be above -pi");
  const moves = within(state.moves, "saved moves", 0, Number.MAX_SAFE_INTEGER);
  if (!Number.isInteger(moves)) throw new Error("saved moves must be a whole number");
  const explored = flag("explored");
  if (explored !== moves > 0) throw new Error("saved explored does not agree with saved moves");
  const s: S = { w, h, x: within(state.x, "saved x", 0, C.VIEW.width), y: within(state.y, "saved y", 0, C.VIEW.height),
    r, theta, k, showCircles: flag("showCircles"), extendLines: flag("extendLines"), moves, explored };
  const out = report(C, s);
  const sliderMatches = Math.abs(C.ratio(s) - k / 100) < 1e-9;
  const circlesShown = s.showCircles && !!C.compute(s).circles;
  return {
    stateVersion, ...out, slider: k / 100, sliderMatchesTrueRatio: sliderMatches,
    showCircles: s.showCircles, circlesShown, extendLines: s.extendLines, moves, explored,
    note: "This is an illustration with no win or loss. " + out.verdict +
      (sliderMatches ? "" : " The big rectangle was reshaped after the size was set: the copy kept its diagonal, so the true ratio differs from the slider's number."),
  };
}
