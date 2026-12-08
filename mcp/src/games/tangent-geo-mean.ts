/*
 * run_game_logic actions and saved-position reader for Tangent and the
 * Geometric Mean. The real core is
 * tangent-geo-mean/tangent-geo-mean-core.js (global TangentGeoMeanCore),
 * copied into src/generated/cores/ at build time. A, B and P lie on a circle;
 * Q is the foot of the perpendicular from P to the chord AB, and R and S the
 * feet of the perpendiculars from P to the tangents at A and B. The applet's
 * invariant is PQ² = PR·PS: PQ is the geometric mean of PR and PS.
 *
 * Every point, length and line below is computed by that core. The angles are
 * angles between lines (the core's lineAngle), which is why the equalities in
 * the chain of similar triangles survive Q falling outside the chord AB.
 * This is a demonstration: there is no win or loss. See _shared.ts for shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Name = "A" | "B" | "P";
type Option = "showNames" | "showPremise" | "showStatement" | "showHint";
type State = {
  A: Pt; B: Pt; P: Pt;
  showNames: boolean; showPremise: boolean; showStatement: boolean; showHint: boolean;
};
type Circle = { o: Pt; r: number };
type Figure = {
  noDraw: boolean; A: Pt; B: Pt; P: Pt; O: Pt; radius: number;
  At: Pt; Bt: Pt; Q: Pt; R: Pt; S: Pt; circleA: Circle | null; circleB: Circle | null; tQ: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; MIN_SEPARATION: number;
  start(options?: Json): State;
  compute(s: State): Figure;
  clampPoint(p: Pt): Pt;
  move(s: State, name: string, p: Pt): State;
  describe(f: Figure, s: State): string;
  dist(p: Pt, q: Pt): number;
  lineAngle(v: Pt, p: Pt, q: Pt): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TangentGeoMeanCore: Core }>)["tangent-geo-mean"]
    .TangentGeoMeanCore;

const NAMES: Name[] = ["A", "B", "P"];
const OPTIONS: Option[] = ["showNames", "showPremise", "showStatement", "showHint"];
const ALLOWED = ["A", "B", "P", ...OPTIONS];
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt | null | undefined): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const circle = (c: Circle | null): { centre: Pt | null; radius: number | null } | null =>
  (c ? { centre: pt(c.o), radius: r6(c.r) } : null);
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** A point the page can put a handle at: in the board, inside the core's margin. */
function boardPoint(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(v);
  if (keys.length !== 2 || !keys.every((k) => k === "x" || k === "y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  const lo = C.MARGIN, xHi = C.WIDTH - C.MARGIN, yHi = C.HEIGHT - C.MARGIN;
  if (x < lo || x > xHi || y < lo || y > yHi) {
    throw new Error(`${label} must be on the board, x ${lo} to ${xHi} and y ${lo} to ${yHi}`);
  }
  return { x, y };
}

/** A point a caller may ask the core to drag to; the core clamps it itself. */
function freePoint(v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(v);
  if (keys.length !== 2 || !keys.every((k) => k === "x" || k === "y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      Math.abs(x) > 1e6 || Math.abs(y) > 1e6) {
    throw new Error(`${label} must have finite x and y within a million of zero`);
  }
  return { x, y };
}

/** The opening picture with any of A, B, P and the four Show boxes replaced. */
function pictureArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start();
  for (const k of NAMES) if (args[k] != null) s[k] = boardPoint(C, args[k], `argument "${k}"`);
  for (const k of OPTIONS) {
    if (args[k] != null) {
      if (typeof args[k] !== "boolean") throw new Error(`argument "${k}" must be true or false`);
      s[k] = args[k] as boolean;
    }
  }
  return s;
}

const POINTS = "A, B and P are {x,y} on the 400 by 300 board (x 12..388, y 12..288). showNames, showPremise, showStatement and showHint are the page's four Show boxes. Anything omitted is as the page opens.";

/** All the geometry the core draws, with the invariant checked. */
function picture(C: Core, s: State) {
  const f = C.compute(s);
  if (f.noDraw) {
    return { noDraw: true, status: C.describe(f, s),
      note: `The core refuses this figure: two of A, B and P are closer than ${C.MIN_SEPARATION} units, or there is no circle.` };
  }
  const pq = C.dist(f.P, f.Q), pr = C.dist(f.P, f.R), ps = C.dist(f.P, f.S);
  const pq2 = pq * pq, product = pr * ps;
  return {
    noDraw: false,
    corners: { A: pt(f.A), B: pt(f.B), P: pt(f.P) },
    centreO: pt(f.O), radius: r6(f.radius),
    tangentEnds: { atA: pt(f.At), atB: pt(f.Bt) },
    feet: { Q: pt(f.Q), R: pt(f.R), S: pt(f.S) },
    PQ: r6(pq), PR: r6(pr), PS: r6(ps),
    PQsquared: r6(pq2), PRtimesPS: r6(product), productError: r6(pq2 - product),
    geometricMeanHolds: near(pq2, product),
    footQOutsideChordAB: f.tQ < 0 || f.tQ > 1,
    auxiliaryCircles: { throughAPR: circle(f.circleA), throughBPS: circle(f.circleB) },
    status: C.describe(f, s),
  };
}

export function actions(): GameActions {
  return {
    construct: {
      describe: "Build the circle through A, B and P, the tangents at A and B, the feet Q on the chord AB and R and S on those tangents, and the two helper circles through A,P,R and B,P,S. Report every point, the length PQ, the centre and radius of the circle, and the page's status line. " + POINTS,
      args: '{"A":{"x":152,"y":180},"B":{"x":300,"y":180},"P":{"x":180,"y":60}}',
      run: (args) => picture(core(), pictureArgs(core(), args)),
    },
    geometric_mean: {
      describe: "Measure PQ, PR and PS with the real core and test PQ × PQ = PR × PS, the claim that PQ is the geometric mean of PR and PS. Works wherever Q falls, including outside the chord AB. " + POINTS,
      args: '{"A":{"x":152,"y":180},"B":{"x":300,"y":180},"P":{"x":180,"y":60}}',
      run: (args) => {
        const C = core(), s = pictureArgs(C, args), f = C.compute(s);
        if (f.noDraw) return picture(C, s);
        const pq = C.dist(f.P, f.Q), pr = C.dist(f.P, f.R), ps = C.dist(f.P, f.S);
        const pq2 = pq * pq, product = pr * ps;
        return {
          PQ: r6(pq), PR: r6(pr), PS: r6(ps),
          PQsquared: r6(pq2), PRtimesPS: r6(product),
          productError: r6(pq2 - product), relativeError: r6(Math.abs(pq2 - product) / Math.max(1, pq2)),
          holds: near(pq2, product),
          PRoverPQ: r6(pr / pq), PQoverPS: r6(pq / ps),
          note: "Triangles PRQ and PQS are similar, so PR/PQ = PQ/PS and PQ is the geometric mean of PR and PS.",
        };
      },
    },
    angle_chain: {
      describe: "Check the page's chain of equal angles with the core's lineAngle: RAP = RQP = ABP, PAQ = PRQ, SBP = SQP and PBQ = PSQ. These are angles between lines, so they still match when Q lies outside AB; as angles between rays some pairs become supplementary. " + POINTS,
      args: '{"A":{"x":152,"y":180},"B":{"x":300,"y":180},"P":{"x":180,"y":60}}',
      run: (args) => {
        const C = core(), s = pictureArgs(C, args), f = C.compute(s);
        if (f.noDraw) return picture(C, s);
        const angle = (v: Pt, p: Pt, q: Pt): number => r6(C.lineAngle(v, p, q) * 180 / Math.PI);
        const RAP = angle(f.A, f.R, f.P), RQP = angle(f.Q, f.R, f.P);
        const PAQ = angle(f.A, f.P, f.Q), PRQ = angle(f.R, f.P, f.Q);
        const SBP = angle(f.B, f.S, f.P), SQP = angle(f.Q, f.S, f.P);
        const PBQ = angle(f.B, f.P, f.Q), PSQ = angle(f.S, f.P, f.Q);
        const ABP = angle(f.B, f.A, f.P);
        return {
          anglesInDegrees: { RAP, RQP, ABP, PAQ, PRQ, SBP, SQP, PBQ, PSQ },
          equalPairs: {
            RAPequalsRQPequalsABP: near(RAP, RQP) && near(RAP, ABP),
            PAQequalsPRQ: near(PAQ, PRQ),
            SBPequalsSQP: near(SBP, SQP),
            PBQequalsPSQ: near(PBQ, PSQ),
          },
          footQOutsideChordAB: f.tQ < 0 || f.tQ > 1,
          note: "The two helper circles are cyclic quadrilaterals ARPQ and BSPQ. Equal angles on the same chord and the tangent-chord angle give the similar triangles PRQ and PQS.",
        };
      },
    },
    drag_point: {
      describe: "Drag handle A, B or P towards {x,y} with the core's own move rule, which keeps it inside the board margin, and report the picture before and after. The requested point may be off the board. " + POINTS,
      args: '{"handle":"P","to":{"x":500,"y":-10}}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const handle = args.handle ?? "P";
        if (handle !== "A" && handle !== "B" && handle !== "P") {
          throw new Error('argument "handle" must be "A", "B" or "P"');
        }
        const requested = freePoint(args.to, 'argument "to"');
        const C = core(), s = pictureArgs(C, args);
        const moved = C.move(s, handle, requested);
        return {
          handle, requested,
          placedAt: pt(moved[handle as Name]),
          clamped: moved[handle as Name].x !== requested.x || moved[handle as Name].y !== requested.y,
          before: picture(C, s), after: picture(C, moved),
          note: "A, B and P stay on the board; the geometric mean is checked again at the new picture.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tangent and the Geometric Mean state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tangent and the Geometric Mean position must be an object");
  for (const k of Object.keys(state)) {
    if (!ALLOWED.includes(k)) throw new Error(`saved position has an unknown field "${k}"`);
  }
  const C = core();
  const s: State = {
    A: boardPoint(C, state.A, "saved A"),
    B: boardPoint(C, state.B, "saved B"),
    P: boardPoint(C, state.P, "saved P"),
    showNames: false, showPremise: false, showStatement: false, showHint: false,
  };
  for (const k of OPTIONS) {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be true or false`);
    s[k] = state[k] as boolean;
  }
  const opening = C.start();
  const openingPicture = NAMES.every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    OPTIONS.every((k) => s[k] === opening[k]);
  const reading = picture(C, s);
  return {
    stateVersion, kind: "demo", openingPicture,
    showNames: s.showNames, showPremise: s.showPremise,
    showStatement: s.showStatement, showHint: s.showHint,
    ...reading,
    note: "A picture to explore, with no win or loss. " +
      (reading.noDraw
        ? "Move a point away from its neighbours to get a figure again."
        : "Drag A, B or P and watch PQ² stay equal to PR × PS; tick the boxes for the right angles, the equal angles and the helper circles."),
  };
}
