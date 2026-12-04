/*
 * run_game_logic actions and saved-position reader for Product of Rotations.
 *
 * The real core is rotation-transform/rotation-transform-core.js (global
 * RotationTransformCore), copied into src/generated/cores/ at build time. It
 * needs nothing from assets/geom.js, which the page uses only to draw. A shape
 * is turned about P through alpha and then about Q through beta; together that
 * is one turn through alpha + beta about a point O, unless alpha + beta is a
 * multiple of 360 degrees, when it is a slide (or nothing) and there is no
 * centre. Screen coordinates, y downwards, so a positive angle turns clockwise.
 * Every position and centre below comes from the core; see _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Turns = { p: Pt; q: Pt; alpha: number; beta: number };
type State = Turns & {
  vertices: Pt[]; mode: string;
  showHint: boolean; showRotations: boolean; showIntermediate: boolean;
};
type Product =
  | { type: "rotation"; angle: number; center: Pt | null }
  | { type: "translation"; angle: number; shift: Pt }
  | { type: "identity"; angle: number };
type Core = {
  WIDTH: number; HEIGHT: number; P: Pt; Q: Pt; ALPHA: number; BETA: number;
  CORNERS: number; ANGLE_LIMIT: number; MODES: string[]; OPTIONS: string[];
  mod360(a: number): number;
  rotate(c: Pt, p: Pt, deg: number): Pt;
  product(s: Turns): Product;
  compute(s: State): { middle: Pt[]; image: Pt[]; centroid: Pt; centroid1: Pt; centroid2: Pt; product: Product };
  view(s: State): { x: number; y: number; width: number; height: number };
  turnP(s: Turns, v: Pt): Pt;
  turnQ(s: Turns, v: Pt): Pt;
  both(s: Turns, v: Pt): Pt;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's line is in build-index. */
const core = (): Core =>
  (cores as unknown as Record<string, { RotationTransformCore: Core }>)["rotation-transform"].RotationTransformCore;

/** How far from the origin a centre or probe point given to an action may be. */
const REACH = 10000;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const sig = (v: number): number => Number(v.toExponential(3));
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function angleValue(C: Core, v: unknown, key: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || Math.abs(v) > C.ANGLE_LIMIT) {
    throw new Error(`"${key}" must be a whole number of degrees from -${C.ANGLE_LIMIT} to ${C.ANGLE_LIMIT}, got ${JSON.stringify(v)}`);
  }
  return v + 0;
}

/** A point as { x, y } or [x, y], with finite coordinates inside the given box. */
function pointValue(v: unknown, key: string, lo: Pt, hi: Pt): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) [x, y] = v;
  else if (isPlain(v)) ({ x, y } = v);
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${key}" must be a point { x, y } or [x, y] with finite numbers, got ${JSON.stringify(v)}`);
  }
  if (x < lo.x || x > hi.x || y < lo.y || y > hi.y) {
    throw new Error(`"${key}" must have x from ${lo.x} to ${hi.x} and y from ${lo.y} to ${hi.y}, got (${x}, ${y})`);
  }
  return { x, y };
}

const farPoint = (v: unknown, key: string): Pt =>
  pointValue(v, key, { x: -REACH, y: -REACH }, { x: REACH, y: REACH });

/** alpha, beta, p and q from an action's arguments; the page's values by default. */
function turnsArg(C: Core, args: Json): Turns {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const alpha = args.alpha === undefined ? C.ALPHA : angleValue(C, args.alpha, "alpha");
  const beta = args.beta === undefined ? C.BETA : angleValue(C, args.beta, "beta");
  const p = args.p === undefined ? { ...C.P } : farPoint(args.p, "p");
  const q = args.q === undefined ? { ...C.Q } : farPoint(args.q, "q");
  const d = dist(p, q);
  if (d !== 0 && d < 1) throw new Error('"p" and "q" must be the same point or at least 1 unit apart');
  return { p, q, alpha, beta };
}

/** The product of the two turns, with its facts measured on the core. */
function describeProduct(C: Core, t: Turns) {
  const pr = C.product(t);
  const total = t.alpha + t.beta;
  const PQ = dist(t.p, t.q);
  if (pr.type === "rotation") {
    if (!pr.center) throw new Error("the core found no centre for this turn");
    const O = pr.center;
    return {
      type: pr.type,
      sumOfAngles: total,
      turnDegrees: pr.angle,
      centre: pt(O),
      centreDistanceFromP: r6(dist(O, t.p)),
      centreDistanceFromQ: r6(dist(O, t.q)),
      says: `One turn of ${pr.angle} degrees (clockwise on screen) about O does the same as both turns.`,
    };
  }
  if (pr.type === "translation") {
    return {
      type: pr.type,
      sumOfAngles: total,
      turnDegrees: 0,
      centre: null,
      slide: pt(pr.shift),
      slideLength: r6(Math.hypot(pr.shift.x, pr.shift.y)),
      twicePQSinHalfAlpha: r6(2 * PQ * Math.abs(Math.sin((t.alpha * Math.PI) / 360))),
      says: "The angles add to a multiple of 360 degrees, so together the turns are a plain slide: every point moves by the same amount and no point stays put, so there is no centre.",
    };
  }
  return {
    type: pr.type,
    sumOfAngles: total,
    turnDegrees: 0,
    centre: null,
    says: "The two turns together put every point back where it started, so there is no single centre.",
  };
}

/** The largest gap between the two turns and their single replacement. */
function replacementError(C: Core, t: Turns, points: Pt[]): number {
  const pr = C.product(t);
  let worst = 0;
  for (const v of points) {
    const real = C.both(t, v);
    const one = pr.type === "rotation" && pr.center
      ? C.rotate(pr.center, v, t.alpha + t.beta)
      : pr.type === "translation" ? { x: v.x + pr.shift.x, y: v.y + pr.shift.y } : v;
    worst = Math.max(worst, dist(real, one));
  }
  return worst;
}

/** Directed angle at v from ray va to ray vb, in [0, 360), clockwise on screen. */
function directed(v: Pt, a: Pt, b: Pt): number {
  const d = ((Math.atan2(b.y - v.y, b.x - v.x) - Math.atan2(a.y - v.y, a.x - v.x)) * 180) / Math.PI;
  return ((d % 360) + 360) % 360;
}
const unsigned = (d: number): number => Math.min(d, 360 - d);
const sameAngle = (a: number, b: number): boolean => {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d) < 1e-5;
};

function construction(C: Core, t: Turns) {
  const pr = C.product(t);
  const P1 = C.turnQ(t, t.p);
  const Q1 = C.rotate(t.p, t.q, -t.alpha);
  const base = {
    alpha: t.alpha, beta: t.beta, P: pt(t.p), Q: pt(t.q),
    PPrime: pt(P1), QPrime: pt(Q1),
    meaning: "P' is where the turn about Q sends P; Q' is the point the turn about P carries onto Q. Both turns together send P to P' and Q' to Q.",
    product: describeProduct(C, t),
  };
  if (pr.type !== "rotation" || !pr.center) {
    return { ...base, centreExists: false, halfAngleLines: null, equalDistances: null, angles: null };
  }
  const O = pr.center;
  const samePlace = dist(t.p, t.q) === 0;
  const trivial = samePlace || C.mod360(t.alpha) === 0 || C.mod360(t.beta) === 0;
  const lines = samePlace ? null : {
    throughP: { from: pt(t.p), towards: pt(C.rotate(t.p, t.q, -t.alpha / 2)), is: "line PQ turned about P by -alpha/2" },
    throughQ: { from: pt(t.q), towards: pt(C.rotate(t.q, t.p, t.beta / 2)), is: "line QP turned about Q by +beta/2" },
  };
  let angles = null;
  if (!trivial) {
    const POP = directed(O, t.p, P1);
    const QOQ = directed(O, Q1, t.q);
    const PQP = directed(t.q, t.p, P1);
    const QPQ = directed(t.p, Q1, t.q);
    angles = {
      directed: { POPPrime: r6(POP), QPrimeOQ: r6(QOQ), PQPPrime: r6(PQP), QPrimePQ: r6(QPQ) },
      directedEquationHolds: sameAngle(POP, QOQ) && sameAngle(POP, PQP + QPQ),
      ordinary: { POPPrime: r6(unsigned(POP)), sumPQPPrimeAndQPrimePQ: r6(unsigned(PQP) + unsigned(QPQ)) },
      ordinaryEquationHolds: Math.abs(unsigned(POP) - unsigned(PQP) - unsigned(QPQ)) < 1e-5,
    };
  }
  return {
    ...base,
    centreExists: true,
    centre: pt(O),
    halfAngleLines: lines,
    equalDistances: {
      OP: r6(dist(O, t.p)), OPPrime: r6(dist(O, P1)),
      OQ: r6(dist(O, t.q)), OQPrime: r6(dist(O, Q1)),
    },
    perpendicularBisectorsUsable: !trivial,
    angles,
  };
}

function orders(C: Core, t: Turns) {
  const other: Turns = { p: t.q, q: t.p, alpha: t.beta, beta: t.alpha };
  const probes = [t.p, t.q, { x: t.p.x + 100, y: t.p.y + 70 }];
  let apart = 0;
  for (const v of probes) apart = Math.max(apart, dist(C.both(t, v), C.both(other, v)));
  const first = C.product(t);
  const second = C.product(other);
  let mirrored: boolean | null = null;
  const PQ = dist(t.p, t.q);
  if (PQ > 0 && first.type === "rotation" && second.type === "rotation" && first.center && second.center) {
    const ux = (t.q.x - t.p.x) / PQ, uy = (t.q.y - t.p.y) / PQ;
    const dx = first.center.x - t.p.x, dy = first.center.y - t.p.y;
    const along = dx * ux + dy * uy;
    const image = { x: t.p.x + 2 * along * ux - dx, y: t.p.y + 2 * along * uy - dy };
    mirrored = dist(image, second.center) < 1e-7 * (1 + dist(first.center, t.p));
  }
  return {
    pThenQ: describeProduct(C, t),
    qThenP: describeProduct(C, other),
    sameResult: apart < 1e-7,
    centresAreMirrorImagesInLinePQ: mirrored,
  };
}

/** A position saved by the page: every field checked before the core sees it. */
function readState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const alpha = angleValue(C, state.alpha, "alpha");
  const beta = angleValue(C, state.beta, "beta");
  const zero = { x: 0, y: 0 };
  const corner = { x: C.WIDTH, y: C.HEIGHT };
  const p = pointValue(state.p, "p", zero, corner);
  const q = pointValue(state.q, "q", zero, corner);
  if (p.x !== C.P.x || p.y !== C.P.y || q.x !== C.Q.x || q.y !== C.Q.y) {
    throw new Error('"p" and "q" must be the page\'s fixed centres');
  }
  const list = state.vertices;
  if (!Array.isArray(list) || list.length !== C.CORNERS) {
    throw new Error(`"vertices" must be a list of ${C.CORNERS} points`);
  }
  const vertices = list.map((v, i) => pointValue(v, `vertices[${i}]`, zero, corner));
  const mode = state.mode;
  if (typeof mode !== "string" || !C.MODES.includes(mode)) {
    throw new Error(`"mode" must be one of ${C.MODES.join(", ")}`);
  }
  for (const key of C.OPTIONS) {
    if (typeof state[key] !== "boolean") throw new Error(`"${key}" must be true or false`);
  }
  return {
    alpha, beta, p, q, vertices, mode,
    showHint: state.showHint as boolean,
    showRotations: state.showRotations as boolean,
    showIntermediate: state.showIntermediate as boolean,
  };
}

const CONVENTION = "Screen coordinates with y downwards, so a positive angle turns clockwise as seen.";

export function actions(): GameActions {
  return {
    combine_turns: {
      describe:
        "Turn about P through alpha, then about Q through beta (whole degrees), and report the single motion that does the same: a turn through alpha + beta about O, or, when alpha + beta is a multiple of 360, a slide or nothing with no centre. Optional p, q and point (the image of point is shown after each turn).",
      args: '{"alpha":45,"beta":100,"point":{"x":300,"y":230}}',
      run: (args) => {
        const C = core();
        const t = turnsArg(C, args);
        const point = args.point === undefined ? { x: 300, y: 230 } : farPoint(args.point, "point");
        const half = C.turnP(t, point);
        return {
          alpha: t.alpha, beta: t.beta, P: pt(t.p), Q: pt(t.q),
          product: describeProduct(C, t),
          point: pt(point), afterTurnAboutP: pt(half), afterBothTurns: pt(C.turnQ(t, half)),
          singleMotionError: sig(replacementError(C, t, [point, t.p, t.q])),
          convention: CONVENTION,
        };
      },
    },

    find_centre: {
      describe:
        "The construction of the centre O for angles alpha and beta: the points P' and Q', the two half-angle lines, the equal distances OP = OP' and OQ = OQ', and the page's angle equation POP' = Q'OQ = PQP' + Q'PQ checked with directed angles and with ordinary 0-180 angles (try 120 and 120).",
      args: '{"alpha":120,"beta":120}',
      run: (args) => {
        const C = core();
        return {
          ...construction(C, turnsArg(C, args)),
          note: "The angle equation is true for directed angles taken modulo 360. Read with ordinary angles it can fail. The original applet also halved alpha with whole-number division in its hint, so its centre was off for odd alpha with beta not a multiple of 360; this port halves exactly.",
          convention: CONVENTION,
        };
      },
    },

    swap_order: {
      describe:
        "Compare turning about P (alpha) then Q (beta) with turning about Q (beta) then P (alpha): the total angle is the same, but the result usually is not, and for a rotation the two centres are mirror images in the line PQ.",
      args: '{"alpha":45,"beta":100}',
      run: (args) => {
        const C = core();
        const t = turnsArg(C, args);
        return { alpha: t.alpha, beta: t.beta, P: pt(t.p), Q: pt(t.q), ...orders(C, t), convention: CONVENTION };
      },
    },
  };
}

/** What the core can say about the position on the player's screen. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Product of Rotations state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const g = C.compute(s);
  const product = describeProduct(C, s);
  const box = C.view(s);
  const O = g.product.type === "rotation" ? g.product.center : null;
  return {
    alpha: s.alpha, beta: s.beta, P: pt(s.p), Q: pt(s.q),
    mode: s.mode === "drag" ? "Drag cursor (corners or the whole shape can be moved)" : "Change angles (the two angles can be changed)",
    shows: { hint: s.showHint, rotations: s.showRotations, intermediate: s.showIntermediate },
    shape: s.vertices.map(pt),
    afterTurnAboutP: g.middle.map(pt),
    afterBothTurns: g.image.map(pt),
    averageOfCorners: { start: pt(g.centroid), afterP: pt(g.centroid1), afterBoth: pt(g.centroid2) },
    product,
    centreInsidePicture: O
      ? O.x >= box.x && O.x <= box.x + box.width && O.y >= box.y && O.y <= box.y + box.height
      : null,
    singleMotionError: sig(replacementError(C, s, s.vertices)),
    nothingToWin: true,
    convention: CONVENTION,
  };
}
