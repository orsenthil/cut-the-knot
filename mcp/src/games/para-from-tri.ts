/*
 * run_game_logic actions and saved-position reader for Para From Tri.
 *
 * The real core is para-from-tri/para-from-tri-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 600 x 420 SVG, y downward.
 *
 * An arbitrary quadrilateral ABCD gets four equilateral triangles on its
 * sides, turning ABP and CDR one way and BCQ and DAS the other. The page
 * claims the four tips P, Q, R, S always form a parallelogram, even when the
 * quadrilateral crosses itself. The applet's own reconstruction is a chain of
 * 60-degree rotations: P = rotate(B about A, +60), Q = rotate(C about B, -60),
 * R = rotate(D about C, +60), S = rotate(A about D, -60). The residuals
 * (P + R - Q - S, equal sides of each triangle, and the four rotation legs)
 * are independent checks of those claims. This is an illustration with no
 * win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Triangle = { name: string; a: Pt; b: Pt; apex: Pt; sign: number };
type Segment = { a: Pt; b: Pt };
type Compute = {
  corners: Pt[];
  apex: Record<string, Pt>;
  triangles: Triangle[];
  sides: Segment[];
  parallelogram: Segment[];
};
type TriangleResidual = { name: string; sideError: number; orientation: number };
type Residuals = {
  centreError: number;
  centreErrorScaled: number;
  triangles: TriangleResidual[];
  chain: Pt[];
  chainError: number;
  chainErrorScaled: number;
  scale: number;
};
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  P: Pt; Q: Pt; R: Pt; S: Pt;
  showNames: boolean;
  showPara: boolean;
  explored: boolean;
  moves: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; ALPHA: number;
  BASE: string[]; APEX: string[]; SIGNS: number[]; OPTIONS: string[];
  rotate(pivot: Pt, point: Pt, angle: number, sign: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  start(options?: Json): State;
  compute(s: State): Compute;
  apexes(s: State): Record<string, Pt>;
  residuals(s: State): Residuals;
  result(s: State): string | null;
};

const core = (): Core => cores["para-from-tri"].ParaFromTriCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const deg = (v: number): number => (Number.isFinite(v) ? r6(v * (180 / Math.PI)) : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const vec = (v: Pt): Pt => ({ x: r6(v.x), y: r6(v.y) });
const length = (p: Pt): number => Math.hypot(p.x, p.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-8;

const CLAIM_NOTE =
  "The page's claim is that the four tips of equilateral triangles erected on the sides of any quadrilateral ABCD, with orientations ABP +, BCQ -, CDR +, DAS -, form a parallelogram. With the core's convention that screen y grows down, this is P + R = Q + S: the diagonals PR and QS share a midpoint, and PQ equals SR while QR equals PS. centreErrorScaled divides |P + R - Q - S| by the picture's scale; midpointGap, residualPQ_SR and residualQR_PS measure the same fact in other ways. All are far below tolerance for every quadrilateral tried, including crossed ones.";
const APEX_NOTE =
  "AdjustApexes in the applet rebuilds each tip by a single rotation, so the four tips are never independent handles. Each triangle below lists its three side lengths, the relative spread of those lengths, and the sign of its orientation; the signs must alternate +, -, +, - as the applet's four rotations do. The residual check is independent of the drawing code.";
const CHAIN_NOTE =
  "The four rotations T_P = (P, +60°), T_Q = (Q, -60°), T_R = (R, +60°), T_S = (S, -60°) carry A to B, B to C, C to D and D back to A: each triangle is equilateral, so the named centre and angle really do send one corner to the next. Their angles add to zero, so the whole chain is a translation; because it fixes A, that translation is the identity and any other sample point also returns home. Composing the first two rotations with the last two gives opposite translations PP' and RR', the rotation proof that PQ and RS are equal, parallel and oppositely directed.";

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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function movesArg(args: Json, fallback: number): number {
  const v = args.moves;
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state: corners may be supplied; the four tips are rebuilt. */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const opening = C.start({});
  const options: Json = {};
  for (const name of C.BASE) {
    options[name] = pointArg(args, name, opening[name as keyof State] as Pt);
  }
  options.showNames = boolArg(args, "showNames", false);
  options.showPara = boolArg(args, "showPara", false);
  const s = C.start(options);
  s.moves = movesArg(args, 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const apex = g.apex;
  const triangles = g.triangles.map((t, i) => {
    const sides = [C.dist(t.a, t.b), C.dist(t.b, t.apex), C.dist(t.apex, t.a)];
    const residual = r.triangles[i];
    return {
      name: t.name,
      base: [pt(t.a), pt(t.b)],
      apex: pt(t.apex),
      sides: sides.map(r6),
      sideError: sig(residual.sideError),
      orientation: residual.orientation,
      expectedSign: C.SIGNS[i],
      equilateral: residual.sideError < TOL && residual.orientation === C.SIGNS[i],
    };
  });
  const allEquilateral = triangles.length === 4 && triangles.every((t) => t.equilateral);

  const midPR = C.mul(C.add(apex.P, apex.R), 0.5);
  const midQS = C.mul(C.add(apex.Q, apex.S), 0.5);
  const midpointGap = C.dist(midPR, midQS);
  const vPQ = C.sub(apex.Q, apex.P);
  const vSR = C.sub(apex.R, apex.S);
  const vQR = C.sub(apex.R, apex.Q);
  const vPS = C.sub(apex.S, apex.P);
  const residualPQ_SR = length(C.sub(vPQ, vSR));
  const residualQR_PS = length(C.sub(vQR, vPS));
  const holds = r.centreErrorScaled < TOL && midpointGap < TOL
    && residualPQ_SR < TOL && residualQR_PS < TOL;

  return {
    board: { width: C.WIDTH, height: C.HEIGHT, turnDeg: deg(C.ALPHA) },
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    apexes: { P: pt(apex.P), Q: pt(apex.Q), R: pt(apex.R), S: pt(apex.S) },
    triangles,
    allEquilateral,
    parallelogram: {
      centreError: sig(r.centreError),
      centreErrorScaled: sig(r.centreErrorScaled),
      sharedMidpoint: pt(midPR),
      midpointGap: sig(midpointGap),
      oppositeSides: {
        PQ: vec(vPQ), SR: vec(vSR), QR: vec(vQR), PS: vec(vPS),
      },
      residualPQ_SR: sig(residualPQ_SR),
      residualQR_PS: sig(residualQR_PS),
      holds,
    },
    scale: r6(r.scale),
    tolerance: TOL,
    showNames: s.showNames,
    showPara: s.showPara,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** Example: the four corners saved in porting/live-fixtures/para-from-tri.json. */
const SAVED_ARGS =
  '{"A":[424.24355652982143,280],"B":[230.00000000000003,331.24355652982143],' +
  '"C":[162.12691457829087,234.31074487337025],"D":[370,88.7564434701786],' +
  '"showNames":false,"showPara":false,"moves":1,"explored":true}';

/** Small deterministic family, including a quadrilateral whose sides cross. */
const SAMPLES: { name: string; corners: Json }[] = [
  { name: "rectangle", corners: { A: [100, 100], B: [300, 100], C: [300, 250], D: [100, 250] } },
  { name: "crossed", corners: { A: [100, 100], B: [300, 250], C: [300, 100], D: [100, 250] } },
  { name: "irregular", corners: { A: [80, 220], B: [250, 70], C: [500, 300], D: [180, 360] } },
];

export function actions(): GameActions {
  return {
    alternating_apexes: {
      describe:
        "Build the four equilateral triangles on the sides of a quadrilateral ABCD in the page's 600 x 420 board (each corner as [x, y] or { x, y }, y downward; omit any to use the page's opening corners). Using the real core's rotations, report the four tips P, Q, R, S, each triangle's three side lengths, its relative side error and its orientation sign, checking that the signs alternate +, -, +, - as the applet's construction requires. Invalid points, flags or move counts are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...reading(C, s), note: APEX_NOTE };
      },
    },

    parallelogram_claim: {
      describe:
        "Measure the page's claim that the four equilateral tips form a parallelogram. Reports |P + R - Q - S| scaled by the picture size, the gap between the midpoints of diagonals PR and QS, and the two pairs of opposite-side vectors (PQ with SR, QR with PS), then repeats the measurement on a small family of quadrilaterals including a crossed one. Give A, B, C and D as [x, y] or { x, y } to use your own shape; the tips are rebuilt by the real core.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const sweep = SAMPLES.map((row) => {
          const corners: Json = {};
          for (const name of C.BASE) corners[name] = pointArg(row.corners, name, { x: 0, y: 0 });
          const sample = C.start(corners);
          const residual = C.residuals(sample);
          return {
            name: row.name,
            centreErrorScaled: sig(residual.centreErrorScaled),
            holds: residual.centreErrorScaled < TOL,
          };
        });
        return {
          ...reading(C, s),
          family: sweep,
          allFamilyHold: sweep.every((row) => row.holds),
          note: CLAIM_NOTE,
        };
      },
    },

    rotation_chain: {
      describe:
        "Apply the applet's four rotations T_P = (P, +60°), T_Q = (Q, -60°), T_R = (R, +60°) and T_S = (S, -60°) with the real core and check that they carry A to B, B to C, C to D and D back to A. Also follow one extra sample point through all four turns (their angles sum to zero, so a fixed point makes the whole composition the identity) and measure the two translations PP' and RR' obtained from the first pair and last pair of rotations; they should be equal and opposite. Optional corners A, B, C, D may be given as [x, y] or { x, y }.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const apex = C.apexes(s);
        const steps: { pivot: Pt; sign: number; from: string; to: string }[] = [
          { pivot: apex.P, sign: 1, from: "A", to: "B" },
          { pivot: apex.Q, sign: -1, from: "B", to: "C" },
          { pivot: apex.R, sign: 1, from: "C", to: "D" },
          { pivot: apex.S, sign: -1, from: "D", to: "A" },
        ];
        const legs = steps.map((step, i) => {
          const landed = C.rotate(step.pivot, s[step.from as keyof State] as Pt, C.ALPHA, step.sign);
          const target = s[step.to as keyof State] as Pt;
          return {
            rotation: `T_${["P", "Q", "R", "S"][i]}`,
            angleDeg: step.sign * deg(C.ALPHA),
            from: step.from,
            to: step.to,
            landed: pt(landed),
            target: pt(target),
            error: sig(C.dist(landed, target)),
          };
        });

        const sample = C.mul(C.add(s.A, s.C), 0.5);
        let walked = sample;
        for (const step of steps) {
          walked = C.rotate(step.pivot, walked, C.ALPHA, step.sign);
        }
        const net = C.sub(walked, sample);

        /* T_P fixes P, so T_Q(T_P(P)) = T_Q(P); likewise T_S(T_R(R)) = T_S(R). */
        const pp = C.rotate(apex.Q, apex.P, C.ALPHA, -1);
        const rr = C.rotate(apex.S, apex.R, C.ALPHA, -1);
        const vPP = C.sub(pp, apex.P);
        const vRR = C.sub(rr, apex.R);
        const residual = C.residuals(s);
        return {
          legs,
          totalAngleDeg: deg(steps.reduce((sum, step) => sum + step.sign * C.ALPHA, 0)),
          chainError: sig(residual.chainError),
          chainErrorScaled: sig(residual.chainErrorScaled),
          sample: {
            start: pt(sample),
            end: pt(walked),
            net: vec(net),
            returnsHome: length(net) < TOL,
          },
          translations: {
            Pprime: pt(pp),
            Rprime: pt(rr),
            PPprime: vec(vPP),
            RRprime: vec(vRR),
            sum: vec(C.add(vPP, vRR)),
            cancel: length(C.add(vPP, vRR)) < TOL,
          },
          tolerance: TOL,
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: CHAIN_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Para From Tri state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  const derived = C.apexes(s);
  const savedTips: Record<string, Pt | null> = {};
  for (const name of C.APEX) {
    savedTips[name] = pt(pointArg(state, name, derived[name]));
  }
  const savedTipsMatchCore = C.APEX.every((name) => {
    const saved = savedTips[name];
    return saved !== null && C.dist(saved, derived[name]) < 1e-6;
  });
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    P: savedTips.P, Q: savedTips.Q, R: savedTips.R, S: savedTips.S,
    showNames: s.showNames,
    showPara: s.showPara,
    explored: s.explored,
    moves: s.moves,
    savedTipsMatchCore,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four draggable corners A, B, C, D, the four derived tips P, Q, R, S, the two display flags, the move count and the explored flag. The core rebuilds every tip from its side by a single 60-degree rotation; savedTipsMatchCore says whether the saved tips agree with that reconstruction. "
        + `${APEX_NOTE} ${CLAIM_NOTE} ${CHAIN_NOTE}`,
    },
  };
}
