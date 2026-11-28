/*
 * run_game_logic actions and saved-position reader for Pompeiu.
 *
 * The real core is pompeiu/pompeiu-core.js, copied into src/generated/cores/
 * at build time. It is a transcription of the applet's GeoSDoub.Rotate:
 * each redraw turns A and P by +60 degrees about B, giving A' and P'. The
 * turn sends C onto A, so triangle APP' has sides AP, BP and CP (Pompeiu's
 * theorem); when P rides the circumcircle the triangle flattens and the
 * longest of those three lengths is the sum of the other two (van Schooten).
 * Every number below is measured by that core, including the 120-degree
 * bisector lemma from the page's math section. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  circle: Circle;
  names: boolean; hint1: boolean; hint2: boolean;
  moves: number; explored: boolean;
};
type Compute = {
  Ap: Pt; Pp: Pt; centroid: Pt;
  lengths: { AP: number; BP: number; CP: number };
  sides: number[]; longest: number; slack: number; radial: number;
  onCircle: boolean; collinear: boolean; collinearCross: number;
  angleApPB: number; angleAPB: number; circleOk: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; TURN: number; STEP: number;
  HANDLES: string[]; TOGGLES: string[];
  start(options?: Json): State;
  opening(): { A: Pt; B: Pt; C: Pt; P: Pt };
  compute(s: State): Compute;
  segments(s: State): unknown[];
  hintMarks(s: State, g: Compute): unknown[];
  hintAngles(s: State, g: Compute): unknown[];
  legalMoves(s: State): unknown[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  rotate(pivot: Pt, point: Pt, angle: number, sign: number): Pt;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt;
  circumcircle(A: Pt, B: Pt, C: Pt): Circle;
  angle(v: Pt, p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
  eligible(p: Pt): boolean;
  clampPoint(p: Pt): Pt | null;
  sub(a: Pt, b: Pt): Pt;
  dot(a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  lerp(a: Pt, b: Pt, t: number): Pt;
};

const core = (): Core => cores["pompeiu"].PompeiuCore as unknown as Core;

/* Full core precision is kept; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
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

/** A circle as { center: {x,y}, radius }; absent means the core's own circle. */
function circleArg(args: Json, key: string, fallback: Circle): Circle {
  const v = args[key];
  if (v === undefined || v === null) return { center: { ...fallback.center }, radius: fallback.radius };
  if (!isPlain(v)) throw new Error(`argument "${key}" must be { center, radius }`);
  const center = pointArg(v, "center", fallback.center);
  const radius = numArg(v, "radius", fallback.radius);
  if (radius <= 0) throw new Error(`argument "${key}".radius must be positive`);
  return { center, radius };
}

/**
 * A real core state. Omitted handles keep the opening equilateral picture;
 * a saved `circle` is kept too, since the applet never rebuilds it.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const home = C.opening();
  const s = C.start({
    A: pointArg(args, "A", home.A),
    B: pointArg(args, "B", home.B),
    C: pointArg(args, "C", home.C),
    P: pointArg(args, "P", home.P),
    names: args.names === undefined ? true : !!args.names,
    hint1: !!args.hint1,
    hint2: !!args.hint2,
  });
  s.circle = circleArg(args, "circle", s.circle);
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** Everything the core measures about one picture, with printed values rounded. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const sumOfOtherTwo = g.sides.reduce((a, b) => a + b, 0) - g.longest;
  const degrees = (v: number): number | null => sig((v * 180) / Math.PI);
  return {
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P) },
    circle: { center: pt(s.circle.center), radius: r6(s.circle.radius) },
    circleOk: g.circleOk,
    rotated: { Aprime: pt(g.Ap), Pprime: pt(g.Pp), centroid: pt(g.centroid) },
    lengths: { AP: r6(g.lengths.AP), BP: r6(g.lengths.BP), CP: r6(g.lengths.CP) },
    sides: g.sides.map(r6),
    longest: r6(g.longest),
    sumOfOtherTwo: r6(sumOfOtherTwo),
    slack: sig(g.slack),
    radial: sig(g.radial),
    onCircle: g.onCircle,
    collinearAPPprime: g.collinear,
    collinearCross: sig(g.collinearCross),
    angleApPBdegrees: degrees(g.angleApPB),
    angleAPBdegrees: degrees(g.angleAPB),
    drawn: { segments: C.segments(s).length, hintMarks: C.hintMarks(s, g).length, hintAngles: C.hintAngles(s, g).length },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const TOL = 1e-6;
const deg60 = (v: number): boolean =>
  Number.isFinite(v) && (Math.abs(v - Math.PI / 3) < 1e-4 || Math.abs(v - (2 * Math.PI) / 3) < 1e-4);

const ROTATION_NOTE =
  "The applet turns A and P by +60 degrees about B (GeoSDoub.Rotate with sign 1). Because the triangle is equilateral that turn sends C onto A, so AP' = CP; a rotation keeps BP' = BP, and triangle BPP' is equilateral so PP' = BP. Triangle APP' therefore has sides AP, BP and CP, which is Pompeiu's theorem. The core's checks measure each equality; if you drag a corner so ABC is no longer equilateral, C no longer lands on A and the first equality fails.";
const SCHOOTEN_NOTE =
  "Pompeiu's triangle APP' flattens exactly when P lies on the circumcircle: A, P and P' become collinear and the longest of AP, BP, CP equals the sum of the other two. That is van Schooten's theorem, and it works in reverse. At that point angle AP'B (and the page's older angle APB) is 60 or 120 degrees. slack is longest minus the sum of the other two, so it is about zero on the circle and strictly negative for a genuine triangle. The page's orange circle is built only at startup, so dragging a corner leaves it fixed; this action uses the circle in the arguments when one is given.";
const BISECTOR_NOTE =
  "The page's side lemma: when angle BAC is 120 degrees and D is where its bisector meets BC, AD = AB*AC/(AB+AC). The core's angle-bisector ratio BD/DC = AB/AC places D on BC, and its distance function then reproduces the formula. E is where the bisector meets the circumcircle again and makes BCE equilateral; Ptolemy's theorem gives the same identity.";

const SAVED_ARGS =
  '{"A":[265.5,105],"B":[168.75,159.12658773652743],"C":[168.74999999999997,50.8734122634726],' +
  '"P":[220,105],"circle":{"center":[200,104.99999999999999],"radius":62.5},"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    rotation_proof: {
      describe:
        "Turn A and P by 60 degrees about B with the real core, as the applet does, and read triangle APP'. Its sides are AP, PP' = BP and AP' = CP when ABC is equilateral and the turn sends C onto A. Give A, B, C and P as {x, y} or [x, y] (omitted points use the opening equilateral picture) and see each equality checked numerically; dragging a corner off-equilateral makes the C-to-A check fail.",
      args: '{"P":[220,105]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const cImage = C.rotate(s.B, s.C, C.TURN, 1);
        const sideAP = C.dist(s.A, s.P);
        const sidePPprime = C.dist(s.P, g.Pp);
        // APP' has vertices A, P and P': the third side is A to P', the image
        // of the segment CP under the turn that sends C onto A.
        const sideAPprime = C.dist(s.A, g.Pp);
        const sideBP = C.dist(s.B, s.P);
        const sideCP = C.dist(s.C, s.P);
        const abc = [C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.C, s.A)];
        const equilateral = Math.max(...abc) - Math.min(...abc) < TOL;
        const errC = C.dist(cImage, s.A);
        const errCP = Math.abs(sideAPprime - sideCP);
        const errPP = Math.abs(sidePPprime - sideBP);
        const errBPp = Math.abs(C.dist(s.B, g.Pp) - sideBP);
        return {
          rotation: { degrees: r6((C.TURN * 180) / Math.PI), pivot: pt(s.B), Aprime: pt(g.Ap), Pprime: pt(g.Pp) },
          equilateral,
          CmapsToA: { image: pt(cImage), error: sig(errC), holds: errC < TOL },
          triangleAPPprime: { AP: r6(sideAP), PPprime: r6(sidePPprime), APprime: r6(sideAPprime) },
          distancesFromP: { AP: r6(sideAP), BP: r6(sideBP), CP: r6(sideCP) },
          checks: {
            APprimeEqualsCP: { error: sig(errCP), holds: errCP < TOL },
            PPprimeEqualsBP: { error: sig(errPP), holds: errPP < TOL },
            BPprimeEqualsBP: { error: sig(errBPp), holds: errBPp < TOL },
            CmapsToA: errC < TOL,
          },
          allHold: errC < TOL && errCP < TOL && errPP < TOL && errBPp < TOL,
          note: ROTATION_NOTE,
        };
      },
    },

    van_schooten: {
      describe:
        "Put P on the circumcircle and read Pompeiu's triangle. Give t from 0 to 1 to choose a point around the circle (0 is at A, 0.5 opposite it), or give P explicitly as {x, y} or [x, y]; A, B, C may be given too. The core reports the three distances from P, their longest minus the sum of the other two, whether A, P and P' are collinear, and the angles at P' and at P. On the circle the triangle flattens, the slack is zero and the angles are 60 or 120 degrees; off the circle the slack is strictly negative.",
      args: '{"t":0.5}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        let t: number | null = null;
        if (args.P === undefined || args.P === null) {
          t = numArg(args, "t", 0.5);
          if (t < 0 || t > 1) throw new Error('argument "t" must lie between 0 and 1');
          s.P = {
            x: s.circle.center.x + s.circle.radius * Math.cos(t * 2 * Math.PI),
            y: s.circle.center.y + s.circle.radius * Math.sin(t * 2 * Math.PI),
          };
        }
        const r = reading(C, s);
        const g = C.compute(s);
        return {
          parameterOnCircle: t,
          P: pt(s.P),
          circle: r.circle,
          onCircle: r.onCircle,
          radial: r.radial,
          lengths: r.lengths,
          longest: r.longest,
          sumOfOtherTwo: r.sumOfOtherTwo,
          slack: r.slack,
          flattened: Math.abs(g.slack) < TOL && r.onCircle,
          collinearAPPprime: r.collinearAPPprime,
          angleApPBdegrees: r.angleApPBdegrees,
          angleAPBdegrees: r.angleAPBdegrees,
          anglesAre60or120: deg60(g.angleApPB) && deg60(g.angleAPB),
          note: SCHOOTEN_NOTE,
        };
      },
    },

    bisector_120_lemma: {
      describe:
        "Check the 120-degree bisector lemma from the page's math section with the core's own angle, lerp and distance functions. For positive side lengths AB and AC around a 120-degree angle at A, place D on BC by the angle-bisector ratio BD/DC = AB/AC; the measured AD equals AB*AC/(AB+AC). Defaults are AB = 6 and AC = 3, giving AD = 2.",
      args: '{"AB":6,"AC":3}',
      run: (args) => {
        const C = core();
        const AB = numArg(args, "AB", 6);
        const AC = numArg(args, "AC", 3);
        if (!(AB > 0) || !(AC > 0)) throw new Error("AB and AC must be positive numbers");
        const A = { x: 0, y: 0 };
        const B = { x: AB, y: 0 };
        const V = { x: AC * Math.cos(C.STEP), y: AC * Math.sin(C.STEP) };
        const angleA = C.angle(A, B, V);
        const D = C.lerp(B, V, AB / (AB + AC));
        const AD = C.dist(A, D);
        const BD = C.dist(B, D);
        const DC = C.dist(D, V);
        const formula = (AB * AC) / (AB + AC);
        return {
          sides: { AB: r6(AB), AC: r6(AC) },
          angleAdegrees: sig((angleA * 180) / Math.PI),
          D: pt(D),
          BD: r6(BD), DC: r6(DC),
          BDoverDC: r6(BD / DC), ABoverAC: r6(AB / AC),
          ratioHolds: Math.abs(BD / DC - AB / AC) < TOL,
          AD: r6(AD), formula: r6(formula),
          holds: Math.abs(AD - formula) < TOL,
          note: BISECTOR_NOTE,
        };
      },
    },

    measure_picture: {
      describe:
        "Measure any picture from the four points A, B, C and P, each {x, y} or [x, y] on the core's 400 by 250 board (omitted points use the opening picture). A saved circle can be passed as { center, radius }, which is how the applet's fixed circle is replayed after a corner is dragged. The core rebuilds A' and P', the twelve drawn segments, the five tick marks and the eight angle arcs, and reports all the lengths, angles and triangle-inequality slack.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: "All measurements come from pompeiu-core.js compute() on this exact picture; the drawn circle is the one supplied in the arguments, or the core's own circumcircle for the opening triangle." };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pompeiu state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved. The circle is the one drawn at startup, even
    // after a corner is dragged; passing it on keeps this reading faithful.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    circle: { center: pt(s.circle.center), radius: r6(s.circle.radius) },
    names: s.names, hint1: s.hint1, hint2: s.hint2,
    moves: s.moves, explored: s.explored,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four draggable points, the circle drawn when the picture opened, the three checkbox flags, the move count and the explored flag; the core rebuilds the 60-degree images of A and P and measures the three lengths AP, BP, CP, the slack against the triangle inequality and the angles at P' and P. "
        + `${ROTATION_NOTE} ${SCHOOTEN_NOTE}`,
    },
  };
}
