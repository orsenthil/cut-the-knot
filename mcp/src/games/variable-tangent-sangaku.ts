/*
 * run_game_logic actions and saved-position reader for Variable Tangent
 * Sangaku (Bogomolny's applet VariableTangentSangaku).
 *
 * The real core is variable-tangent-sangaku/variable-tangent-sangaku-core.js,
 * copied into src/generated/cores/ at build time; every centre, radius and
 * residual below is measured by it. Coordinates are board units of the
 * page's 400 x 300 board, with y down.
 *
 * Two circles stand on the line AB at A and B, with centres C and D,
 * radii R1 and R2, and touch each other, so AB^2 = 4*R1*R2. A small circle
 * Q of radius r fits between them on the same side of the line. With x
 * and y the gaps along AB from A to Q's foot and from there to B, the
 * page's identities are x^2 = 4*R1*r, y^2 = 4*R2*r and (x + y)^2 =
 * 4*R1*R2. However R1 and R2 change (keeping the standing circles
 * tangent), Q always touches one fixed circle through A and B on the
 * opposite side of the line: its radius is 5/8 * AB, its centre is offset
 * 3/8 * AB from the midpoint M of AB, and OMB is a 3-4-5 triangle. P is
 * the point where Q touches that fixed circle. This is a demonstration
 * with no win or loss. See _shared.ts for the module shape.
 *
 * The page saves Core.position(state), not the builder state: instead of
 * Ap/Bp/Cp/Dp it holds the ordered A, B, C, D, M, the radii R1, R2 and
 * r, the gaps x and y, the circles Q and big, the touch point P and
 * showExtra (the core's position() shape). The reader below rebuilds
 * Ap = A, Bp = B, Cp = C, Dp = D — the core orders A left of B anyway,
 * with each centre still paired to its own foot — and re-reads the
 * picture with the same core.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  width: number; height: number;
  Ap: Pt; Bp: Pt; Cp: Pt; Dp: Pt;
  showExtra: boolean; explored: boolean;
};
type Geom = {
  A: Pt; B: Pt; C: Pt; D: Pt; M: Pt;
  R1: number; R2: number; r: number; x: number; y: number;
  sign: number; ab: number;
  circleA: Circle; circleB: Circle; circleQ: Circle; bigCircle: Circle;
  P: Pt;
};
type Core = {
  WIDTH: number; HEIGHT: number;
  start(options?: {
    Ap?: Pt; Bp?: Pt; Cp?: Pt; Dp?: Pt;
    width?: number; height?: number;
    showExtra?: boolean; explored?: boolean;
  }): State;
  movePoint(state: State, name: string, point: Pt): State;
  geometry(state: State): Geom;
  extraDots(state: State): { triangle: Pt[]; dots: unknown[]; divisions: Pt[] };
  result(state: State): string | null;
  position(state: State): {
    A: Pt; B: Pt; C: Pt; D: Pt; M: Pt;
    R1: number; R2: number; r: number; x: number; y: number;
    Q: Circle; big: Circle; P: Pt; showExtra: boolean;
  };
  describe(state: State): string;
  distance(p: Pt, q: Pt): number;
};

const core = (): Core =>
  (cores as unknown as Record<string, { VariableTangentSangakuCore: Core }>)[
    "variable-tangent-sangaku"
  ].VariableTangentSangakuCore;

const DEMO =
  "This is a demonstration, so there is no win or loss; moving a point marks the picture explored (result \"done\").";

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt): { x: number; y: number } => ({ x: r6(p.x), y: r6(p.y) });
const circOut = (c: Circle) => ({ centre: pt(c.center), radius: r6(c.radius) });
const circSaved = (c: Circle) => ({ center: pt(c.center), radius: r6(c.radius) });
const near = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
const sameNum = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const samePt = (a: Pt, b: Pt): boolean => sameNum(a.x, b.x) && sameNum(a.y, b.y);

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A finite number (or numeric string), never null, boolean or object. */
function finiteNumber(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  if (typeof raw === "string" && raw.trim() === "") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

function positive(raw: unknown, label: string, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  const n = finiteNumber(raw, label);
  if (n <= 0) throw new Error(`${label} must be positive, got ${JSON.stringify(raw)}`);
  return n;
}

function optionalPositive(raw: unknown, label: string): number | null {
  if (raw === undefined || raw === null) return null;
  return positive(raw, label, 0);
}

function boolValue(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  return raw;
}

function rejectUnknown(args: Json, allowed: readonly string[]): void {
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}" (allowed: ${allowed.join(", ")})`);
  }
}

/** One geometry() reading, shaped for the model, with every page identity measured. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const O = g.bigCircle.center;
  const Qc = g.circleQ.center;
  const h = C.distance(O, g.M);
  const halfAB = g.ab / 2;
  const residuals = {
    xSquaredMinus4R1r: sig(g.x * g.x - 4 * g.R1 * g.r),
    ySquaredMinus4R2r: sig(g.y * g.y - 4 * g.R2 * g.r),
    xPlusYSquaredMinusABsquared: sig((g.x + g.y) * (g.x + g.y) - g.ab * g.ab),
    abSquaredMinus4R1R2: sig(g.ab * g.ab - 4 * g.R1 * g.R2),
    centreDistanceMinusSumOfRadii: sig(C.distance(g.C, g.D) - (g.R1 + g.R2)),
    qTangentToLeftCircle: sig(C.distance(Qc, g.C) - (g.r + g.R1)),
    qTangentToRightCircle: sig(C.distance(Qc, g.D) - (g.r + g.R2)),
    qInternallyTangentToFixedCircle: sig(C.distance(O, Qc) - (g.bigCircle.radius - g.r)),
    fixedCircleThroughA: sig(C.distance(O, g.A) - g.bigCircle.radius),
    fixedCircleThroughB: sig(C.distance(O, g.B) - g.bigCircle.radius),
    fixedRadiusMinus5EighthsAB: sig(g.bigCircle.radius - (5 * g.ab) / 8),
    centreOffsetMinus3EighthsAB: sig(h - (3 * g.ab) / 8),
    identity2RrMinusXYminus2rh: sig(2 * g.bigCircle.radius * g.r - (g.x * g.y - 2 * g.r * h)),
    radiusPlusOffsetMinusXPlusY: sig(g.bigCircle.radius + h - (g.x + g.y)),
    pOnFixedCircle: sig(C.distance(g.P, O) - g.bigCircle.radius),
    pOnSmallCircle: sig(C.distance(g.P, Qc) - g.r),
  };
  // O-M is vertical and M-B horizontal on a page picture, so OMB is right
  // at M; measure the dot product normalised by the leg lengths.
  const dotOMB =
    (O.x - g.M.x) * (g.B.x - g.M.x) + (O.y - g.M.y) * (g.B.y - g.M.y);
  const checks: Record<string, boolean> = {
    gapIdentities: near(g.x * g.x, 4 * g.R1 * g.r) && near(g.y * g.y, 4 * g.R2 * g.r) &&
      near((g.x + g.y) * (g.x + g.y), g.ab * g.ab),
    standingCirclesTangent: near(g.ab * g.ab, 4 * g.R1 * g.R2) &&
      near(C.distance(g.C, g.D), g.R1 + g.R2),
    centresOverTheirFeet: near(g.C.x, g.A.x) && near(g.D.x, g.B.x) &&
      near(C.distance(g.A, g.C), g.R1) && near(C.distance(g.B, g.D), g.R2),
    smallCircleTangentToBoth: near(C.distance(Qc, g.C), g.r + g.R1) &&
      near(C.distance(Qc, g.D), g.r + g.R2) && near(Math.abs(Qc.y - g.A.y), g.r),
    fixedCircleThroughAB: near(C.distance(O, g.A), g.bigCircle.radius) &&
      near(C.distance(O, g.B), g.bigCircle.radius),
    fixedRadiusIs5EighthsAB: near(g.bigCircle.radius, (5 * g.ab) / 8) && near(h, (3 * g.ab) / 8),
    triangleOMB345: near(g.bigCircle.radius, (5 * g.ab) / 8) && near(h, (3 * g.ab) / 8) &&
      near(halfAB, g.ab / 2) &&
      Math.abs(dotOMB) <= 1e-7 * Math.max(1, h * halfAB),
    qInternallyTangentToFixed: near(C.distance(O, Qc), g.bigCircle.radius - g.r),
    identity2: near(2 * g.bigCircle.radius * g.r, g.x * g.y - 2 * g.r * h) &&
      near(g.bigCircle.radius + h, g.x + g.y),
    touchPointPOnBothCircles: near(C.distance(g.P, O), g.bigCircle.radius) &&
      near(C.distance(g.P, Qc), g.r),
  };
  const holds = Object.values(checks).every(Boolean);
  const unit = g.ab / 8;
  return {
    ab: r6(g.ab),
    points: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), M: pt(g.M),
      Qcentre: pt(Qc), fixedCentre: pt(O), P: pt(g.P),
    },
    A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), M: pt(g.M), P: pt(g.P),
    radii: { R1: r6(g.R1), R2: r6(g.R2), r: r6(g.r), big: r6(g.bigCircle.radius) },
    R1: r6(g.R1), R2: r6(g.R2), r: r6(g.r), bigRadius: r6(g.bigCircle.radius),
    gaps: { x: r6(g.x), y: r6(g.y) },
    x: r6(g.x), y: r6(g.y),
    sign: g.sign,
    centresAboveLine: g.C.y < g.A.y,
    circles: {
      left: circOut(g.circleA),
      right: circOut(g.circleB),
      smallQ: circOut(g.circleQ),
      fixed: circOut(g.bigCircle),
    },
    circleQ: circOut(g.circleQ),
    bigCircle: circOut(g.bigCircle),
    fixedCircle: { centre: pt(O), radius: r6(g.bigCircle.radius), expectedRadius5EighthsAB: r6((5 * g.ab) / 8) },
    triangle345: {
      O: pt(O), M: pt(g.M), B: pt(g.B),
      centreOffsetH: r6(h), expectedH3EighthsAB: r6((3 * g.ab) / 8),
      halfAB: r6(halfAB), hypotenuse: r6(g.bigCircle.radius),
      unitABOver8: r6(unit),
      hInUnits: unit > 0 ? r6(h / unit) : null,
      halfABInUnits: unit > 0 ? r6(halfAB / unit) : null,
      hypotenuseInUnits: unit > 0 ? r6(g.bigCircle.radius / unit) : null,
      rightAngleAtM: Math.abs(dotOMB) <= 1e-7 * Math.max(1, h * halfAB),
    },
    extra: s.showExtra
      ? {
          triangle: C.extraDots(s).triangle.map(pt),
          divisions: C.extraDots(s).divisions.map(pt),
        }
      : null,
    checks,
    residuals,
    holds,
    showExtra: !!s.showExtra,
    explored: !!s.explored,
    result: C.result(s),
    says: C.describe(s),
  };
}

type Reading = ReturnType<typeof reading>;

function noteFor(r: Reading): string {
  const big = r.bigRadius;
  const head =
    `AB = ${r.ab}, R1 = ${r.radii.R1}, R2 = ${r.radii.R2} and r = ${r.radii.r}, with gaps ` +
    `x = ${r.gaps.x} and y = ${r.gaps.y} (x + y = AB). `;
  if (r.holds) {
    return (
      head +
      "The standing circles are tangent (AB^2 = 4*R1*R2), x^2 = 4*R1*r and y^2 = 4*R2*r, and Q sits " +
      `tangent to the line and to both standing circles. The fixed circle through A and B has radius ` +
      `${big} = 5/8 * AB, its centre is ${r.triangle345.centreOffsetH} = 3/8 * AB from M on the ` +
      "opposite side of the line, so OMB is 3-4-5, and Q touches it from inside at P. " + DEMO
    );
  }
  const failing = Object.entries(r.checks)
    .filter(([, ok]) => !ok)
    .map(([name]) => name)
    .join(", ");
  return (
    head +
    `Some page identities fail here (${failing}); see residuals. The sangaku needs the standing ` +
    "circles tangent, AB^2 = 4*R1*R2 — give only one of R1 and R2 (or neither) and the other is " +
    "derived from that condition. " + DEMO
  );
}

type Built = { s: State; ax: number; ay: number; ab: number; below: boolean; R1: number; R2: number };

/**
 * Build a page picture from ab and one radius: R2 follows from
 * AB^2 = 4*R1*R2 (or the reverse) unless both radii are given, in which
 * case an inconsistent pair is kept as given so the checks can show it
 * failing. A is placed at (ax, ay) — centred on the board by default —
 * and the centres stand above the line unless below is true.
 */
function buildState(C: Core, args: Json, extraAllowed: readonly string[] = []): Built {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  rejectUnknown(args, ["ab", "ax", "ay", "below", "showExtra", "R1", "R2", ...extraAllowed]);
  const ab = positive(args.ab, 'argument "ab"', 160);
  const givenR1 = optionalPositive(args.R1, 'argument "R1"');
  const givenR2 = optionalPositive(args.R2, 'argument "R2"');
  let R1: number;
  let R2: number;
  if (givenR1 !== null && givenR2 !== null) {
    R1 = givenR1; R2 = givenR2;
  } else if (givenR1 !== null) {
    R1 = givenR1; R2 = (ab * ab) / (4 * R1);
  } else if (givenR2 !== null) {
    R2 = givenR2; R1 = (ab * ab) / (4 * R2);
  } else {
    R1 = 64; R2 = (ab * ab) / (4 * R1);
  }
  if (!Number.isFinite(R1) || R1 <= 0 || !Number.isFinite(R2) || R2 <= 0) {
    throw new Error(
      `radii derived from ab = ${ab}, R1 = ${JSON.stringify(args.R1)}, R2 = ${JSON.stringify(args.R2)} are not finite positive numbers; ` +
      "choose ab and a radius that keep AB^2 = 4*R1*R2 inside finite board units",
    );
  }
  const ax = args.ax === undefined || args.ax === null ? (C.WIDTH - ab) / 2 : finiteNumber(args.ax, 'argument "ax"');
  const ay = args.ay === undefined || args.ay === null ? 210 : finiteNumber(args.ay, 'argument "ay"');
  if (!Number.isFinite(ax + ab)) throw new Error('arguments "ax" and "ab" together overflow finite coordinates');
  const below = boolValue(args.below, 'argument "below"', false);
  const showExtra = boolValue(args.showExtra, 'argument "showExtra"', false);
  const down = below ? 1 : -1;
  const s = C.start({
    Ap: { x: ax, y: ay },
    Bp: { x: ax + ab, y: ay },
    Cp: { x: ax, y: ay + down * R1 },
    Dp: { x: ax + ab, y: ay + down * R2 },
    showExtra,
  });
  return { s, ax, ay, ab, below, R1, R2 };
}

function readRadii(args: Json): number[] {
  if (args.radii === undefined || args.radii === null) return [25, 64, 100];
  if (!Array.isArray(args.radii)) {
    throw new Error(`argument "radii" must be an array of positive numbers (values of R1), got ${JSON.stringify(args.radii)}`);
  }
  if (args.radii.length === 0 || args.radii.length > 21) {
    throw new Error('argument "radii" must contain between 1 and 21 values of R1');
  }
  return args.radii.map((raw, i) => {
    const n = positive(raw, `argument "radii[${i}]"`, 0);
    if (n < 0.1) {
      throw new Error(
        `argument "radii[${i}]" must be at least 0.1, got ${JSON.stringify(raw)}: ` +
        "below that the core's SecondRadius guard (as on the page) stops the other centre following",
      );
    }
    return n;
  });
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the sangaku from ab (its length AB, default 160) and R1 (default 64; giving R2 instead derives R1, giving both keeps them as given), with optional ax, ay for A, below for the centres' side and showExtra, then run the real core and report A, B, C, D, M, Q, the fixed centre and P, the radii R1, R2, r and 5/8*AB, the gaps x and y, the 3-4-5 triangle OMB, and residuals for x^2 = 4*R1*r, y^2 = 4*R2*r, AB^2 = 4*R1*R2 and Q's internal tangency to the fixed circle. The fixed circle through A and B has radius 5*AB/8 on the opposite side of the line from the standing circles.",
      args: '{"ab":160,"R1":64}',
      run: (args) => {
        const C = core();
        const { s, R1, R2 } = buildState(C, args);
        const r = reading(C, s);
        return {
          requested: { R1: r6(R1), R2: r6(R2) },
          ...r,
          note: noteFor(r),
        };
      },
    },

    fixed_circle_sweep: {
      describe:
        "Fix AB (ab, default 160; ax, ay, below and showExtra as in picture) and drag centre C through each value in radii (R1 values, default [25, 64, 100]) with the core's movePoint, which recomputes D to keep the standing circles tangent, then report each position's R1, R2, r, gaps x and y, Q centre and fixed circle, with a summary of whether the fixed circle stayed put and every identity held. Changing R1 moves Q around, but the circle through A and B that Q touches internally never moves: its radius stays 5/8*AB.",
      args: '{"ab":160,"radii":[16,64,144]}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        // radii is this action's own argument; R1/R2 are not: the sweep sets R1 itself.
        const radii = readRadii(args);
        const sweepArgs: Json = { ...args };
        delete sweepArgs.radii;
        if ("R1" in sweepArgs || "R2" in sweepArgs) {
          throw new Error('arguments "R1" and "R2" are not used by fixed_circle_sweep; give the R1 values to visit in "radii" instead');
        }
        const first = buildState(C, { ...sweepArgs, R1: radii[0] });
        let cur = first.s;
        const rows: unknown[] = [];
        const rawBig: { x: number; y: number; radius: number }[] = [];
        let maxTangencyResidual = 0;
        for (let i = 0; i < radii.length; i++) {
          const target = radii[i];
          if (i > 0) {
            const y = first.below ? first.ay + target : first.ay - target;
            cur = C.movePoint(cur, "Cp", { x: cur.Cp.x, y });
          }
          const r = reading(C, cur);
          const g = C.geometry(cur);
          rawBig.push({ x: g.bigCircle.center.x, y: g.bigCircle.center.y, radius: g.bigCircle.radius });
          const res = Math.abs(C.distance(g.bigCircle.center, g.circleQ.center) - (g.bigCircle.radius - g.r));
          if (Number.isFinite(res)) maxTangencyResidual = Math.max(maxTangencyResidual, res);
          rows.push({
            R1: r.radii.R1,
            R2: r.radii.R2,
            r: r.radii.r,
            gaps: r.gaps,
            x: r.x, y: r.y,
            Qcentre: r.points.Qcentre,
            fixedCentre: r.points.fixedCentre,
            bigRadius: r.bigRadius,
            P: r.points.P,
            qInternallyTangentResidual: r.residuals.qInternallyTangentToFixedCircle,
            holds: r.holds,
            checks: r.checks,
          });
        }
        const rowList = rows as Array<{ holds: boolean }>;
        const bigUnchanged = rawBig.length > 0 && rawBig.every((b) =>
          sameNum(b.x, rawBig[0].x) && sameNum(b.y, rawBig[0].y) && sameNum(b.radius, rawBig[0].radius));
        const allHold = rowList.length > 0 && rowList.every((row) => row.holds);
        const firstReading = reading(C, first.s);
        return {
          ab: r6(first.ab),
          below: first.below,
          positions: rows,
          summary: {
            positionsRequested: radii.length,
            bigCircle: firstReading.bigCircle,
            fixedRadius: firstReading.bigRadius,
            expectedFixedRadius5EighthsAB: r6((5 * first.ab) / 8),
            bigCircleUnchanged: bigUnchanged,
            maxInternalTangencyResidual: sig(maxTangencyResidual),
            allHold,
          },
          note:
            `With AB = ${r6(first.ab)} fixed, dragging C through R1 = ${radii.map((v) => r6(v)).join(", ")} ` +
            `moves Q (r and the gaps x, y change at every stop), yet the fixed circle keeps centre ` +
            `(${firstReading.points.fixedCentre.x}, ${firstReading.points.fixedCentre.y}) and radius ` +
            `${firstReading.bigRadius} = 5/8 * AB at every stop (bigCircleUnchanged = ${bigUnchanged}, ` +
            `allHold = ${allHold}): Q stays internally tangent to it because AB^2 = 4*R1*R2 is kept ` +
            "throughout. " + DEMO,
        };
      },
    },
  };
}

/* ------------------------------- saved position ------------------------------- */

/** A point exactly as the page saves it: {x, y} with finite numbers. */
function savedPoint(raw: unknown, label: string): Pt {
  if (!isPlain(raw)) throw new Error(`${label} must be an object {x, y}`);
  for (const k of Object.keys(raw)) {
    if (k !== "x" && k !== "y") throw new Error(`${label} has an unknown field "${k}"`);
  }
  for (const k of ["x", "y"] as const) {
    if (!(k in raw)) throw new Error(`${label} is missing "${k}"`);
    if (typeof raw[k] !== "number" || !Number.isFinite(raw[k])) {
      throw new Error(`${label}.${k} must be a finite number, got ${JSON.stringify(raw[k])}`);
    }
  }
  return { x: raw.x as number, y: raw.y as number };
}

/** A circle exactly as the page saves it: {center: {x, y}, radius}. */
function savedCircle(raw: unknown, label: string): Circle {
  if (!isPlain(raw)) throw new Error(`${label} must be an object {center, radius}`);
  for (const k of Object.keys(raw)) {
    if (k !== "center" && k !== "radius") throw new Error(`${label} has an unknown field "${k}"`);
  }
  if (!("center" in raw)) throw new Error(`${label} is missing "center"`);
  if (!("radius" in raw)) throw new Error(`${label} is missing "radius"`);
  if (typeof raw.radius !== "number" || !Number.isFinite(raw.radius) || (raw.radius as number) <= 0) {
    throw new Error(`${label}.radius must be a positive finite number, got ${JSON.stringify(raw.radius)}`);
  }
  return { center: savedPoint(raw.center, `${label}.center`), radius: raw.radius as number };
}

function savedNumber(raw: unknown, label: string, positiveOnly: boolean): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  if (positiveOnly && raw <= 0) throw new Error(`${label} must be positive, got ${JSON.stringify(raw)}`);
  if (!positiveOnly && raw < 0) throw new Error(`${label} must be non-negative, got ${JSON.stringify(raw)}`);
  return raw;
}

const SAVED_FIELDS = ["A", "B", "C", "D", "M", "R1", "R2", "r", "x", "y", "Q", "big", "P", "showExtra"] as const;

/** Echo the saved fields, then rebuild the picture with the same core and re-read it. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Variable Tangent Sangaku state version ${stateVersion} (expected 1)`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Variable Tangent Sangaku position must be an object holding the fields saved by the page");
  }
  for (const k of Object.keys(state)) {
    if (!(SAVED_FIELDS as readonly string[]).includes(k)) {
      throw new Error(`saved Variable Tangent Sangaku position has an unknown field "${k}"`);
    }
  }
  for (const k of SAVED_FIELDS) {
    if (!(k in state)) throw new Error(`saved Variable Tangent Sangaku position is missing "${k}"`);
  }
  const C = core();
  const A = savedPoint(state.A, "saved A");
  const B = savedPoint(state.B, "saved B");
  const Cc = savedPoint(state.C, "saved C");
  const D = savedPoint(state.D, "saved D");
  const M = savedPoint(state.M, "saved M");
  const P = savedPoint(state.P, "saved P");
  const Q = savedCircle(state.Q, "saved Q");
  const big = savedCircle(state.big, "saved big");
  const R1 = savedNumber(state.R1, 'saved "R1"', true);
  const R2 = savedNumber(state.R2, 'saved "R2"', true);
  const rSaved = savedNumber(state.r, 'saved "r"', true);
  const xSaved = savedNumber(state.x, 'saved "x"', false);
  const ySaved = savedNumber(state.y, 'saved "y"', false);
  if (typeof state.showExtra !== "boolean") {
    throw new Error(`saved "showExtra" must be true or false, got ${JSON.stringify(state.showExtra)}`);
  }
  if (!Number.isFinite(C.distance(A, B)) || C.distance(A, B) <= 0) {
    throw new Error("saved A and B must be distinct points (AB must be positive)");
  }

  // The page saves the ordered geometry (A left of B, each centre paired
  // with its foot), so it rebuilds as Ap/Bp/Cp/Dp in that order.
  const rebuilt = C.start({
    Ap: A, Bp: B, Cp: Cc, Dp: D, showExtra: state.showExtra,
  });
  const derived = C.position(rebuilt);
  const circlesMatch =
    samePt(derived.Q.center, Q.center) && sameNum(derived.Q.radius, Q.radius) &&
    samePt(derived.big.center, big.center) && sameNum(derived.big.radius, big.radius);
  const savedMatchesCore = {
    points: samePt(derived.A, A) && samePt(derived.B, B) && samePt(derived.C, Cc) &&
      samePt(derived.D, D) && samePt(derived.M, M) && samePt(derived.P, P),
    radii: sameNum(derived.R1, R1) && sameNum(derived.R2, R2) && sameNum(derived.r, rSaved),
    gaps: sameNum(derived.x, xSaved) && sameNum(derived.y, ySaved),
    circles: circlesMatch,
    all: samePt(derived.A, A) && samePt(derived.B, B) && samePt(derived.C, Cc) &&
      samePt(derived.D, D) && samePt(derived.M, M) && samePt(derived.P, P) &&
      sameNum(derived.R1, R1) && sameNum(derived.R2, R2) && sameNum(derived.r, rSaved) &&
      sameNum(derived.x, xSaved) && sameNum(derived.y, ySaved) && circlesMatch,
  };
  const r = reading(C, rebuilt);
  return {
    stateVersion,
    kind: "demo",
    // The saved fields, normalised to the page's own rounding.
    A: pt(A), B: pt(B), C: pt(Cc), D: pt(D), M: pt(M), P: pt(P),
    R1: r6(R1), R2: r6(R2), r: r6(rSaved), x: r6(xSaved), y: r6(ySaved),
    Q: circSaved(Q),
    big: circSaved(big),
    showExtra: state.showExtra,
    savedMatchesCore,
    // What the core re-derives from the saved A, B, C, D.
    ab: r.ab,
    radii: r.radii,
    bigRadius: r.bigRadius,
    gaps: r.gaps,
    points: r.points,
    circles: r.circles,
    circleQ: r.circleQ,
    bigCircle: r.bigCircle,
    fixedCircle: r.fixedCircle,
    triangle345: r.triangle345,
    extra: r.extra,
    checks: r.checks,
    residuals: r.residuals,
    holds: r.holds,
    says: r.says,
    result: r.result,
    note:
      "Track.state saved Core.position(state) — the ordered A, B, C, D, M, R1, R2, r, x, y, Q, big, P and showExtra — " +
      "rebuilt here with the same core (Ap = A, Bp = B, Cp = C, Dp = D) so the reading follows the saved points; " +
      (savedMatchesCore.all
        ? "every saved derived field matches the core's recomputation. "
        : "some saved derived fields disagree with the recomputation from A, B, C, D (savedMatchesCore), so the reading follows the points. ") +
      noteFor(r),
  };
}
