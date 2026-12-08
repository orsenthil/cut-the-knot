/*
 * run_game_logic actions and saved-position reader for Three Touching Circles.
 *
 * The real core is three-touching-circles/three-touching-circles-core.js (global
 * ThreeTouchingCirclesCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 340 viewBox, y down. See _shared.ts for the module shape.
 *
 * The theorem: three circles S1 (center O), S2 (center P), and S3 (center Q)
 * touch pairwise at three distinct points A (S2 ∩ S3), B (S1 ∩ S3), and
 * C (S1 ∩ S2) — either all externally, or with S1 and S2 touching each other
 * externally while both touch S3 internally. Lines AC and BC meet S3 again at
 * D and E. Because triangles OBC and QBE are isosceles with equal base angles
 * at B, ∠OCB = ∠QEB so CO ∥ EQ; likewise ∠PCA = ∠QDA so CP ∥ DQ. Since O, C, P
 * are collinear, DQ and EQ are both parallel to OP through Q, making DE a
 * diameter of S3 parallel to OP.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type CenterName = "O" | "P" | "Q";
type Flags = {
  showNames: boolean;
  showStatement: boolean;
  showHint: boolean;
};
type State = {
  centers: [Pt, Pt, Pt];
  externally: boolean;
} & Flags;
type Circles = {
  S1: Circle;
  S2: Circle;
  S3: Circle;
};
type Angles = {
  ocb: number;
  qeb: number;
  pca: number;
  qda: number;
};
type Metrics = {
  d12: number;
  d23: number;
  d31: number;
  s: number;
  distQtoDE: number;
  lengthDE: number;
  diameterS3: number;
  parallelErrorDeg: number;
};
type InvalidFacts = {
  valid: false;
  reason: "too-close" | "collinear" | "degenerate-tangency" | "degenerate-chord";
  externally: boolean;
  O: Pt;
  P: Pt;
  Q: Pt;
  circles?: Circles;
};
type ValidFacts = {
  valid: true;
  externally: boolean;
  O: Pt;
  P: Pt;
  Q: Pt;
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  E: Pt;
  circles: Circles;
  angles: Angles;
  metrics: Metrics;
};
type Facts = InvalidFacts | ValidFacts;
type Core = {
  BOARD: { width: number; height: number; margin: number };
  MIN_CENTER_DIST: number;
  DEFAULT_CENTERS: readonly [Pt, Pt, Pt];
  start(): State;
  withCenter(state: State, which: CenterName | number, pt: Pt): State;
  withMode(state: State, externally: boolean): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  compute(state: State): Facts;
};

const NAMES = ["O", "P", "Q"] as const;
const FLAGS = ["showNames", "showStatement", "showHint"] as const;
const TOLERANCE = 1e-6;
const ANGLE_TOLERANCE_DEG = 1e-4;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeTouchingCirclesCore: Core }>)["three-touching-circles"]
    .ThreeTouchingCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle): Circle => ({ center: pt(c.center), radius: r6(c.radius) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Acute angle (0..90 deg) between undirected lines ab and cd, stable near 0. */
function undirectedLineAngleDeg(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const ux = b.x - a.x;
  const uy = b.y - a.y;
  const vx = d.x - c.x;
  const vy = d.y - c.y;
  const cross = Math.abs(ux * vy - uy * vx);
  const dot = Math.abs(ux * vx + uy * vy);
  if (cross === 0 && dot === 0) return 0;
  return (Math.atan2(cross, dot) * 180) / Math.PI;
}

/** Perpendicular distance from point p to the infinite line through a and b. */
function pointToLineDist(p: Pt, a: Pt, b: Pt): number {
  const len = dist(a, b);
  if (len < 1e-12) return dist(p, a);
  return Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / len;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const xMin = C.BOARD.margin;
  const xMax = C.BOARD.width - C.BOARD.margin;
  const yMin = C.BOARD.margin;
  const yMax = C.BOARD.height - C.BOARD.margin;
  if (typeof x !== "number" || !Number.isFinite(x) || x < xMin || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${xMin}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < yMin || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${yMin}..${yMax}`);
  }
  return { x, y };
}

/** Rebuild the page's state through the core's own start(), withCenter(), withMode() and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["centers", "externally", ...FLAGS], label);
  if (!Array.isArray(source.centers) || source.centers.length !== 3) {
    throw new Error(`${label} centers must be an array of three points [O, P, Q]`);
  }
  if (typeof source.externally !== "boolean") {
    throw new Error(`${label} externally must be a boolean`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    const name = NAMES[i];
    const p = pointValue(C, source.centers[i], `${label} centers[${i}] (${name})`);
    s = C.withCenter(s, name, p);
  }
  s = C.withMode(s, source.externally);
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; O, P, Q, externally and show flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed: readonly string[] = [...NAMES, "externally", ...FLAGS];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  let s = C.start();
  for (const name of NAMES) {
    if (name in args) {
      s = C.withCenter(s, name, pointValue(C, args[name], `argument "${name}"`));
    }
  }
  if ("externally" in args) {
    if (typeof args.externally !== "boolean") throw new Error('argument "externally" must be true or false');
    s = C.withMode(s, args.externally);
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showStatement: s.showStatement,
    showHint: s.showHint,
  };
}

function invalidNote(reason: InvalidFacts["reason"]): string {
  if (reason === "too-close") {
    return "Two circle centers are too close together (less than 1.5 board units apart), so the three tangent circles cannot be formed.";
  }
  if (reason === "collinear") {
    return "Centers O, P, and Q lie on one line, so at least one circle radius collapses to zero.";
  }
  return `The configuration is degenerate (${reason}), so the secants AC and BC do not define a diameter of S3.`;
}

/** The whole picture from one compute(); null fields appear when the centers are too close or collinear. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const mode = g.externally ? "externally" : "internally";
  if (!g.valid) {
    return {
      centers: { O: pt(g.O), P: pt(g.P), Q: pt(g.Q) },
      mode,
      externally: g.externally,
      valid: false,
      reason: g.reason,
      circles: g.circles
        ? { S1: circle(g.circles.S1), S2: circle(g.circles.S2), S3: circle(g.circles.S3) }
        : null,
      tangencyPoints: null,
      diameterEndpoints: null,
      anglesDeg: null,
      metrics: null,
      shown: shownFlags(s),
      note: invalidNote(g.reason),
    };
  }
  return {
    centers: { O: pt(g.O), P: pt(g.P), Q: pt(g.Q) },
    mode,
    externally: g.externally,
    valid: true,
    reason: null,
    circles: {
      S1: circle(g.circles.S1),
      S2: circle(g.circles.S2),
      S3: circle(g.circles.S3),
    },
    tangencyPoints: {
      A: pt(g.A),
      B: pt(g.B),
      C: pt(g.C),
    },
    diameterEndpoints: {
      D: pt(g.D),
      E: pt(g.E),
    },
    anglesDeg: {
      OCB: r6(g.angles.ocb),
      QEB: r6(g.angles.qeb),
      PCA: r6(g.angles.pca),
      QDA: r6(g.angles.qda),
    },
    metrics: {
      d12: r6(g.metrics.d12),
      d23: r6(g.metrics.d23),
      d31: r6(g.metrics.d31),
      semiperimeter: r6(g.metrics.s),
      distQtoDE: r6(g.metrics.distQtoDE),
      lengthDE: r6(g.metrics.lengthDE),
      diameterS3: r6(g.metrics.diameterS3),
      parallelErrorDeg: r6(g.metrics.parallelErrorDeg),
    },
    shown: shownFlags(s),
    note: g.externally
      ? "S1 (O), S2 (P), and S3 (Q) are pairwise externally tangent at A (S2∩S3), B (S1∩S3), and C (S1∩S2). Lines AC and BC meet S3 again at D and E, forming a diameter DE of S3 parallel to OP."
      : "S1 (O) and S2 (P) touch externally at C while both touch S3 (Q) internally at B and A. Lines AC and BC meet S3 again at D and E, forming a diameter DE of S3 parallel to OP.",
  };
}

/** Verify the pairwise tangency equations and that A, B, C lie on their respective circles and center-lines. */
function tangencyCheck(C: Core, s: State) {
  const g = C.compute(s);
  const mode = g.externally ? "externally" : "internally";
  if (!g.valid) {
    return {
      found: false,
      mode,
      reason: g.reason,
      note: invalidNote(g.reason),
    };
  }
  const r1 = g.circles.S1.radius;
  const r2 = g.circles.S2.radius;
  const r3 = g.circles.S3.radius;
  const { d12, d23, d31 } = g.metrics;

  const expectedD12 = r1 + r2;
  const expectedD23 = g.externally ? r2 + r3 : r3 - r2;
  const expectedD31 = g.externally ? r3 + r1 : r3 - r1;

  const errOP = Math.abs(d12 - expectedD12);
  const errPQ = Math.abs(d23 - expectedD23);
  const errQO = Math.abs(d31 - expectedD31);

  const contactErrors = {
    A_on_S2: r6(Math.abs(dist(g.A, g.P) - r2)),
    A_on_S3: r6(Math.abs(dist(g.A, g.Q) - r3)),
    B_on_S1: r6(Math.abs(dist(g.B, g.O) - r1)),
    B_on_S3: r6(Math.abs(dist(g.B, g.Q) - r3)),
    C_on_S1: r6(Math.abs(dist(g.C, g.O) - r1)),
    C_on_S2: r6(Math.abs(dist(g.C, g.P) - r2)),
  };
  const collinearityErrors = {
    A_on_PQ: r6(pointToLineDist(g.A, g.P, g.Q)),
    B_on_OQ: r6(pointToLineDist(g.B, g.O, g.Q)),
    C_on_OP: r6(pointToLineDist(g.C, g.O, g.P)),
  };

  const maxTangencyError = Math.max(errOP, errPQ, errQO);
  const maxContactError = Math.max(
    Math.abs(dist(g.A, g.P) - r2),
    Math.abs(dist(g.A, g.Q) - r3),
    Math.abs(dist(g.B, g.O) - r1),
    Math.abs(dist(g.B, g.Q) - r3),
    Math.abs(dist(g.C, g.O) - r1),
    Math.abs(dist(g.C, g.P) - r2),
  );
  const maxCollinearityError = Math.max(
    pointToLineDist(g.A, g.P, g.Q),
    pointToLineDist(g.B, g.O, g.Q),
    pointToLineDist(g.C, g.O, g.P),
  );

  const pairwiseTangent = maxTangencyError < TOLERANCE;
  const contactsExact = maxContactError < TOLERANCE && maxCollinearityError < TOLERANCE;

  return {
    found: true,
    mode,
    radii: { r1: r6(r1), r2: r6(r2), r3: r6(r3) },
    centerDistances: { OP: r6(d12), PQ: r6(d23), QO: r6(d31) },
    tangencyErrors: { OP: r6(errOP), PQ: r6(errPQ), QO: r6(errQO) },
    contactErrors,
    collinearityErrors,
    maxTangencyError: r6(maxTangencyError),
    maxContactError: r6(maxContactError),
    pairwiseTangent,
    contactsExact,
    tolerance: TOLERANCE,
    note: g.externally
      ? "With semiperimeter s = (|OP| + |PQ| + |QO|)/2, the radii r1 = s − |PQ|, r2 = s − |QO|, r3 = s − |OP| satisfy |OP| = r1 + r2, |PQ| = r2 + r3, |QO| = r3 + r1, and each touchpoint lies on both circles and their line of centers."
      : "With semiperimeter s = (|OP| + |PQ| + |QO|)/2, the radii r3 = s, r1 = s − |QO|, r2 = s − |PQ| satisfy |OP| = r1 + r2, |PQ| = r3 − r2, |QO| = r3 − r1, so S1 and S2 touch externally while both touch S3 internally.",
  };
}

/** Verify the main statement: D and E lie on S3, DE passes through Q with length 2*r3, and DE ∥ OP. */
function diameterCheck(C: Core, s: State) {
  const g = C.compute(s);
  const mode = g.externally ? "externally" : "internally";
  if (!g.valid) {
    return {
      found: false,
      mode,
      reason: g.reason,
      note: invalidNote(g.reason),
    };
  }
  const r3 = g.circles.S3.radius;
  const dOnS3Error = Math.abs(dist(g.D, g.Q) - r3);
  const eOnS3Error = Math.abs(dist(g.E, g.Q) - r3);
  const dOnLineACError = pointToLineDist(g.D, g.A, g.C);
  const eOnLineBCError = pointToLineDist(g.E, g.B, g.C);
  const midpointError = dist(g.Q, midpoint(g.D, g.E));
  const lengthError = Math.abs(g.metrics.lengthDE - g.metrics.diameterS3);
  const parallelErrorDeg = undirectedLineAngleDeg(g.O, g.P, g.D, g.E);

  const isDiameter =
    dOnS3Error < TOLERANCE &&
    eOnS3Error < TOLERANCE &&
    dOnLineACError < TOLERANCE &&
    eOnLineBCError < TOLERANCE &&
    g.metrics.distQtoDE < TOLERANCE &&
    midpointError < TOLERANCE &&
    lengthError < TOLERANCE;
  const isParallelToOP =
    parallelErrorDeg < ANGLE_TOLERANCE_DEG &&
    g.metrics.parallelErrorDeg < ANGLE_TOLERANCE_DEG;

  return {
    found: true,
    mode,
    D: pt(g.D),
    E: pt(g.E),
    Q: pt(g.Q),
    lengthDE: r6(g.metrics.lengthDE),
    diameterS3: r6(g.metrics.diameterS3),
    errors: {
      dOnS3: r6(dOnS3Error),
      eOnS3: r6(eOnS3Error),
      dOnLineAC: r6(dOnLineACError),
      eOnLineBC: r6(eOnLineBCError),
      distQtoDE: r6(g.metrics.distQtoDE),
      midpointQvsDE: r6(midpointError),
      lengthVs2r3: r6(lengthError),
      parallelDeg: r6(parallelErrorDeg),
    },
    isDiameter,
    isParallelToOP,
    holds: isDiameter && isParallelToOP,
    tolerance: TOLERANCE,
    angleToleranceDeg: ANGLE_TOLERANCE_DEG,
    note:
      "D and E are the second intersections of lines AC and BC with S3. Center Q is the midpoint of DE, |DE| = 2·r3, and line DE is parallel to line OP.",
  };
}

/** Verify the isosceles-triangle angle-chase and homothety proof behind the hint overlay. */
function isoscelesProofCheck(C: Core, s: State) {
  const g = C.compute(s);
  const mode = g.externally ? "externally" : "internally";
  if (!g.valid) {
    return {
      found: false,
      mode,
      reason: g.reason,
      note: invalidNote(g.reason),
    };
  }
  const diff1 = Math.abs(g.angles.ocb - g.angles.qeb);
  const diff2 = Math.abs(g.angles.pca - g.angles.qda);
  const parallelCOandEQDeg = undirectedLineAngleDeg(g.C, g.O, g.E, g.Q);
  const parallelCPandDQDeg = undirectedLineAngleDeg(g.C, g.P, g.D, g.Q);
  const cOnOPError = pointToLineDist(g.C, g.O, g.P);

  const pair1Holds = diff1 < ANGLE_TOLERANCE_DEG && parallelCOandEQDeg < ANGLE_TOLERANCE_DEG;
  const pair2Holds = diff2 < ANGLE_TOLERANCE_DEG && parallelCPandDQDeg < ANGLE_TOLERANCE_DEG;
  const sign = g.externally ? -1 : 1;
  const ratioAtB = sign * (g.circles.S3.radius / g.circles.S1.radius);
  const ratioAtA = sign * (g.circles.S3.radius / g.circles.S2.radius);

  return {
    found: true,
    mode,
    pair1_OBC_QBE: {
      angleOCBDeg: r6(g.angles.ocb),
      angleQEBDeg: r6(g.angles.qeb),
      angleDiffDeg: r6(diff1),
      parallelCOandEQDeg: r6(parallelCOandEQDeg),
      holds: pair1Holds,
    },
    pair2_PAC_QAD: {
      anglePCADeg: r6(g.angles.pca),
      angleQDADeg: r6(g.angles.qda),
      angleDiffDeg: r6(diff2),
      parallelCPandDQDeg: r6(parallelCPandDQDeg),
      holds: pair2Holds,
    },
    cOnLineOPError: r6(cOnOPError),
    homothetyRatios: {
      atB_S1toS3: r6(ratioAtB),
      atA_S2toS3: r6(ratioAtA),
    },
    proofHolds: pair1Holds && pair2Holds && cOnOPError < TOLERANCE,
    angleToleranceDeg: ANGLE_TOLERANCE_DEG,
    note:
      "Isosceles triangles OBC and QBE give ∠OCB = ∠QEB, so CO ∥ EQ (equivalently, homothety at B sends S1 to S3 and OC to QE). Likewise PAC and QAD give ∠PCA = ∠QDA, so CP ∥ DQ. Because O, C, P are collinear, both DQ and EQ pass through Q parallel to OP, so D, Q, E lie on one line.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place centers O (S1), P (S2), and Q (S3) in the 400 by 340 viewBox (y down) and report the three tangent circles, touchpoints A, B, C, diameter endpoints D, E, proof angles, and metrics. O, P, Q are { x, y } inside 14..386 by 14..326; externally, showNames, showStatement, showHint are booleans. Anything omitted is as the page opens.",
      args: '{ "externally": false, "showHint": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    tangency_check: {
      describe:
        "Verify the semiperimeter radius formulas and confirm that S1, S2, S3 are pairwise tangent (externally or internally) with contact points A, B, C lying on both touching circles and their line of centers. Accepts the same O, P, Q, externally, and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return tangencyCheck(C, stateFromArgs(C, args));
      },
    },
    diameter_check: {
      describe:
        "Verify the main theorem: lines AC and BC meet S3 again at D and E such that Q is the midpoint of DE, |DE| = 2*r3, and DE is parallel to OP. Accepts the same O, P, Q, externally, and show flags as picture.",
      args: '{ "showStatement": true }',
      run: (args) => {
        const C = core();
        return diameterCheck(C, stateFromArgs(C, args));
      },
    },
    isosceles_proof_check: {
      describe:
        "Verify the two pairs of isosceles triangles behind the hint (∠OCB = ∠QEB giving CO ∥ EQ, and ∠PCA = ∠QDA giving CP ∥ DQ) along with the homothety ratios at A and B. Accepts the same O, P, Q, externally, and show flags as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return isoscelesProofCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Touching Circles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Touching Circles position");
  const opening = C.start();
  const openingPicture =
    s.centers.every((p, i) => p.x === opening.centers[i].x && p.y === opening.centers[i].y) &&
    s.externally === opening.externally &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    tangencyCheck: tangencyCheck(C, s),
    diameterCheck: diameterCheck(C, s),
    isoscelesProofCheck: isoscelesProofCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved centers O, P, Q and tangency mode are rebuilt with the same core the page draws with; if two centers are too close or all three lie on one line, the construction collapses and the checks report why.",
  };
}
