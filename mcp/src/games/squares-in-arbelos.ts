/*
 * Actions and saved-position reader for Squares in Arbelos. Every point,
 * circle and length comes from the page's core (copied into src/generated at
 * build time); only products, ratios and offsets of those points are taken
 * here. The saved position is the core's own state { c, names, lines,
 * circles }. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type O = { x: number; y: number; r: number };
type S = { c: number; names: boolean; lines: boolean; circles: boolean };
type F = {
  points: Record<string, P>; a: number; b: number;
  big: O; left: O; right: O; main: O; circles: Record<string, O>;
};
type Core = {
  A: P; B: P; MIN_X: number; MAX_X: number;
  start(): S; moveC(s: S, x: number): S; option(s: S, name: string, on: boolean): S;
  figure(s: S): F; visible(s: S): Record<"names" | "dots" | "lines" | "squares" | "circles", string[]>;
  measure(s: S): { ratio: number; low: number[]; tilted: number[] };
  describe(s: S): string; dist(p: P, q: P): number; circumcircle(p: P, q: P, s: P): O;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquaresInArbelosCore: Core }>)["squares-in-arbelos"].SquaresInArbelosCore;

const BOXES = ["names", "lines", "circles"] as const;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const circ = (o: O): O => ({ x: r6(o.x), y: r6(o.y), r: r6(o.r) });
const mapValues = <T, U>(o: Record<string, T>, f: (v: T) => U): Record<string, U> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));
const spread = (v: number[]): number => Math.max(...v) - Math.min(...v);
const middleX = (C: Core): number => (C.A.x + C.B.x) / 2;

function finite(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`${label} must be a finite number`);
  return v;
}
function onBase(C: Core, v: unknown, label: string): number {
  const x = finite(v, label);
  if (x < C.MIN_X || x > C.MAX_X) throw new Error(`${label} must be from ${C.MIN_X} to ${C.MAX_X}, where the page lets C go`);
  return x;
}
/** The opening picture, with C moved to args.c when that is given. */
function stateAt(C: Core, args: Json): S {
  const s = C.start();
  return args.c === undefined ? s : C.moveC(s, onBase(C, args.c, '"c"'));
}

/** Where C is, and the sides of the two squares. */
function squares(C: Core, s: S) {
  const f = C.figure(s), m = C.measure(s);
  return {
    c: r6(s.c),
    fractionOfWayFromAToB: r6((s.c - C.A.x) / (C.B.x - C.A.x)),
    ratioACtoCB: r6(m.ratio),
    touchingCircle: circ(f.main),
    centreHeightAboveBase: r6(C.A.y - f.main.y),
    twiceRadius: r6(2 * f.main.r),
    uprightSquareNPHG: { sides: { GN: r6(m.low[0]), GH: r6(m.low[1]), HP: r6(m.low[2]), NP: r6(m.low[3]) },
      sidesEqual: spread(m.low) < 1e-7 },
    leaningSquareCKDI: { sides: { CI: r6(m.tilted[0]), ID: r6(m.tilted[1]), DK: r6(m.tilted[2]), KC: r6(m.tilted[3]) },
      sidesEqual: spread(m.tilted) < 1e-7 },
  };
}

/** The circle on LM and the points where it meets the sides of NPHG. */
function onLM(C: Core, s: S) {
  const p = C.figure(s).points;
  const o = { x: (p.L.x + p.M.x) / 2, y: (p.L.y + p.M.y) / 2 };
  const radius = C.dist(p.L, p.M) / 2, half = C.dist(p.G, p.H) / 2;
  /* L lies on side GN, so its height from the centre is the half-chord on every side line. */
  const offset = Math.abs(p.L.y - o.y);
  const touchesOnly = offset < 1e-9;
  return {
    c: r6(s.c),
    centre: pt(o),
    radius: r6(radius),
    halfSideOfNPHG: r6(half),
    distanceOfEachMeetingPointFromItsSideMidpoint: r6(offset),
    distanceFromCentreToCMinusRadius: r6(C.dist(o, p.C) - radius),
    distinctPointsOnTheSides: touchesOnly ? 4 : 8,
    note: touchesOnly
      ? "C is the midpoint of AB: L and M are midpoints of their sides and the circle only touches each side once, so there are four points, not eight."
      : "C is off centre, so the circle on LM cuts each side of NPHG in two points, eight in all, which make two smaller tilted squares. This fails only with C exactly at the midpoint.",
  };
}

export function actions(): GameActions {
  const C = core();
  return {
    squares: {
      describe: `Put C at board position c on the base (A is at ${C.A.x}, B at ${C.B.x}; C may go from ${C.MIN_X} to ${C.MAX_X}, default ${C.start().c}) and measure the circle touching the three arcs and the sides of both squares, NPHG and CKDI.`,
      args: '{ "c": 120 }',
      run: (args) => ({ ...squares(C, stateAt(C, args)),
        note: "The touching circle's centre is one diameter above AB (the first step of the Pappus chain that starts from the semicircle on CB), which makes NPHG a square. CKDI has right angles at I, D and K and CI = CK." }),
    },
    figure: {
      describe: "All fourteen named points, the four arcs' circles and the four auxiliary circles BKMP, KHFM, EGIL and ANLI for C at board position c (y grows downwards, the base is the line AB).",
      args: '{ "c": 260 }',
      run: (args) => {
        const f = C.figure(stateAt(C, args));
        return { points: mapValues(f.points, pt), bigArc: circ(f.big), arcOnAC: circ(f.left), arcOnCB: circ(f.right),
          touchingCircle: circ(f.main), auxiliaryCircles: mapValues(f.circles, circ),
          note: "E, F and D are where the touching circle meets the arc on AC, the arc on CB and the big arc. EFHG lies on the touching circle itself." };
      },
    },
    secant_products: {
      describe: "Measure the products CP·CB, CM·CK, CF·CH, CE·CG, CL·CI and CN·CA (intersecting secants at C) for C at board position c, with CL against CM and CK against CI.",
      args: '{ "c": 150 }',
      run: (args) => {
        const s = stateAt(C, args), p = C.figure(s).points;
        const products = Object.fromEntries(["CP.CB", "CM.CK", "CF.CH", "CE.CG", "CL.CI", "CN.CA"]
          .map((k) => [k, C.dist(p[k[0]], p[k[1]]) * C.dist(p[k[3]], p[k[4]])]));
        const v = Object.values(products);
        return { c: r6(s.c), products: mapValues(products, r6), allEqual: spread(v) < 1e-6 * v[0],
          CL: r6(C.dist(p.C, p.L)), CM: r6(C.dist(p.C, p.M)), CI: r6(C.dist(p.C, p.I)), CK: r6(C.dist(p.C, p.K)),
          note: "Each equality comes from a cyclic quadrilateral (BKMP, KHFM, EFHG, EGIL, ANLI). CL = CM, so CM·CK = CL·CI gives CK = CI." };
      },
    },
    ratio_chain: {
      describe: "Measure the equal ratios AC/CB = LN/GL = CP/CN = HM/MP = AD/DB = AI/IC = CK/KB for C at board position c.",
      args: '{ "c": 300 }',
      run: (args) => {
        const s = stateAt(C, args), p = C.figure(s).points;
        const ratios = Object.fromEntries(["AC/CB", "LN/GL", "CP/CN", "HM/MP", "AD/DB", "AI/IC", "CK/KB"]
          .map((k) => [k, C.dist(p[k[0]], p[k[1]]) / C.dist(p[k[3]], p[k[4]])]));
        const v = Object.values(ratios);
        return { c: r6(s.c), ratios: mapValues(ratios, r6), allEqual: spread(v) < 1e-7 * v[0] };
      },
    },
    circle_on_LM: {
      describe: `The circle with diameter LM for C at board position c: it passes through C and is centred at the middle of NPHG. Reports how many distinct points it has on the square's sides; try c = ${middleX(C)}, the midpoint of AB.`,
      args: `{ "c": ${middleX(C)} }`,
      run: (args) => onLM(C, stateAt(C, args)),
    },
    drag: {
      describe: "Drag C to board position x as on the page (it stops at the limits near A and B) and measure both squares there.",
      args: '{ "x": 1000 }',
      run: (args) => {
        const x = finite(args.x, '"x"'), s = C.moveC(C.start(), x);
        return { askedFor: x, stoppedAtALimit: s.c !== x, ...squares(C, s) };
      },
    },
    what_is_shown: {
      describe: "What the three Show boxes (names, lines, circles; each true or false, default false) put on the picture.",
      args: '{ "names": true, "circles": true }',
      run: (args) => {
        let s = C.start();
        for (const k of BOXES) {
          const v = args[k];
          if (v === undefined) continue;
          if (typeof v !== "boolean") throw new Error(`"${k}" must be true or false`);
          s = C.option(s, k, v);
        }
        return { boxes: { names: s.names, lines: s.lines, circles: s.circles }, ...C.visible(s),
          note: "The two shaded squares are always there. Their heavy outlines show while auxiliary lines is unticked; with it ticked the sides are drawn as thin lines among the others. D is named and dotted only with those lines." };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Squares in Arbelos state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new Error("saved position must be an object");
  const C = core();
  const flag = (k: string): boolean => {
    const v = state[k];
    if (typeof v !== "boolean") throw new Error(`saved ${k} must be true or false`);
    return v;
  };
  const s: S = { c: onBase(C, state.c, "saved c"), names: flag("names"), lines: flag("lines"), circles: flag("circles") };
  const opening = C.start();
  const fromMiddle = Math.abs(s.c - middleX(C));
  const lm = onLM(C, s);
  const where = lm.distinctPointsOnTheSides === 4
    ? "C is exactly at the midpoint of AB: the two arcs are equal, both squares are still squares, and the circle on LM only touches each side of NPHG (four points, not eight)."
    : fromMiddle < 0.05
      ? "C is very close to the midpoint of AB but not exactly on it: the circle on LM still cuts each side of NPHG twice, in points very close together."
      : `C is nearer ${s.c < middleX(C) ? "A" : "B"}.`;
  const limit = s.c === C.MIN_X ? "A" : s.c === C.MAX_X ? "B" : null;
  return {
    stateVersion,
    boxes: { names: s.names, lines: s.lines, circles: s.circles },
    shown: C.visible(s),
    openingPicture: s.c === opening.c && !s.names && !s.lines && !s.circles,
    stoppedAtTheLimitNear: limit,
    ...squares(C, s),
    pointsOfTheCircleOnLMOnTheSides: lm.distinctPointsOnTheSides,
    statusLine: C.describe(s) + (fromMiddle < 0.05 ? " C is at the middle." : ""),
    note: `This is a picture to explore, with nothing to win or lose. ${where} Both NPHG and CKDI stay squares wherever the page lets C go.`,
  };
}
