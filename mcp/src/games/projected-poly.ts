/*
 * run_game_logic actions and saved-position reader for ProjectedPoly.
 *
 * The real core is projected-poly/projected-poly-core.js, copied into
 * src/generated/cores/ at build time. N points A_i and a point P sit on a
 * circle of centre O and radius R; through P the applet draws a line parallel
 * to OA_i turned by the chosen angle alpha and calls its crossing with OA_i
 * the foot M_i. The core's foot() reproduces FindFoot from the applet's
 * bytecode, including GetParallelTo's factor 100 and Intersect's |det| < 1
 * cut-off. Every number printed below comes from that core: the feet slide a
 * long way as P travels but every distance M_iM_j stays
 * R |sin(phi_i - phi_j)| / sin alpha, so the polygon is congruent, not fixed;
 * for N = 2 the four points P, M_1, O, M_2 are concyclic with radius
 * R / (2 sin alpha), while the page's "the angles always add to 180 degrees"
 * is only true at alpha = 90. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type State = {
  width: number;
  height: number;
  angle: number;
  n: number;
  showAngles: boolean;
  a: Pt[];
  p: Pt;
  moves: number;
  explored: boolean;
};
type Geometry = {
  circle: Circle;
  angleRad: number;
  a: Pt[];
  p: Pt;
  feet: Pt[];
  radii: { from: Pt; to: Pt }[];
  slants: { from: Pt; to: Pt }[];
  polygon: Pt[];
  sideLengths: number[];
  segmentLengths: number[];
  anglesAtFeet: number[];
  aux: Circle | null;
  circumradius: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  ANGLE: { min: number; max: number; value: number };
  N: { min: number; max: number; value: number };
  P_START: number;
  JITTER: number;
  PARALLEL_EPS: number;
  start(options?: Json): State;
  move(s: State, m: Json): State | null;
  legalMoves(s: State): Json[];
  result(s: State): string | null;
  compute(s: State): Geometry;
  circle(s: { width: number; height: number }): Circle;
  projectToCircle(p: Pt, c: Circle): Pt | null;
  foot(p: Pt, o: Pt, a: Pt, angleDegrees: number): Pt;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle | null;
  angleAt(v: Pt, p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  clampOption(name: string, value: number): number | null;
};

const core = (): Core => cores["projected-poly"].ProjectedPolyCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: Math.round(p.x * 1e6) / 1e6, y: Math.round(p.y * 1e6) / 1e6 }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const TOL = 1e-6;

const CONGRUENCE_NOTE =
  "The applet's FindFoot turns OA_i by alpha, draws through P a line parallel to that turned radius, and meets OA_i. Working the two intersections out gives M_i = O + (R / sin alpha)(cos phi_i, sin phi_i) sin(phi_i + alpha - p), so the feet themselves depend on p, but every distance M_iM_j is R |sin(phi_i - phi_j)| / sin alpha and does not. The polygon is congruent to the one you started with, just turned and shifted; the page's phrase 'does not depend on the position of P' is true of shape and size, not of the feet.";
const CYCLIC_NOTE =
  "With N = 2 the core's circumcircle of P, O and M1 also passes through M2, and its radius is exactly R / (2 sin alpha); at the applet's opening angle of 90 degrees that is R/2 and OP is a diameter. circumcircle() returns null when the three defining points are collinear, so those samples are reported as degenerate and are not counted as concyclic.";
const ANGLE_NOTE =
  "Each angle PM_iO is either alpha or 180 - alpha, so the pair sums to 2 alpha, 180 or 360 - 2 alpha according to where P sits; only alpha = 90 makes the page's 'always 180 degrees' true. This action uses the core's own angleAt() at each foot and names the form of every sum it sees.";
const DRAG_NOTE =
  "The core projects a dragged point onto the circle before using it, increments moves and marks the picture explored; a pointer well off the board still lands on the circumference. There is no win or loss here — the first move finishes the play.";
const POSITION_NOTE =
  "Track.state saves the board size, angle, N, the Show angles flag, the A_i on the circle, P, the move count and the explored flag. The core rebuilds the feet from those numbers and measures the sides, the chord formula and, for N = 2, the circle through P, O, M1 and M2.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** Integer in the applet's slider range; the core itself truncates silently. */
function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be an integer from ${min} to ${max}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function pointValue(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return pointValue(v, `argument "${key}"`);
}

/** A real core state. Supplied A_i are projected onto the circle, as the page drags them. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a JSON object");
  const width = numArg(args, "width", C.WIDTH);
  const height = numArg(args, "height", C.HEIGHT);
  if (!(width > 0) || !(height > 0)) throw new Error("width and height must be positive numbers");
  const n = intArg(args, "n", C.N.value, C.N.min, C.N.max);
  const angle = intArg(args, "angle", C.ANGLE.value, C.ANGLE.min, C.ANGLE.max);
  const c = C.circle({ width, height });
  const options: Json = { width, height, n, angle, showAngles: args.showAngles === true };
  if (args.a !== undefined && args.a !== null) {
    if (!Array.isArray(args.a) || args.a.length !== n) {
      throw new Error(`argument "a" must be an array of ${n} points, one per A_i`);
    }
    options.a = args.a.map((v, i) => {
      const q = C.projectToCircle(pointValue(v, `a[${i}]`), c);
      if (!q) throw new Error(`a[${i}] could not be projected onto the circle`);
      return q;
    });
  }
  if (args.p !== undefined && args.p !== null) options.p = pointArg(args, "p");
  const s = C.start(options);
  s.moves = Math.max(0, Math.trunc(numArg(args, "moves", 0)));
  s.explored = args.explored === true;
  return s;
}

/** Explicit angles, or count equally spaced positions offset from the A_i. */
function sampleAngles(args: Json): number[] {
  const v = args.angles;
  if (v !== undefined && v !== null) {
    if (!Array.isArray(v) || v.length < 1 || v.length > 64) {
      throw new Error('argument "angles" must be an array of 1 to 64 finite numbers');
    }
    return v.map((x, i) => {
      const n = Number(x);
      if (!Number.isFinite(n)) throw new Error(`angles[${i}] must be a finite number`);
      return n;
    });
  }
  const count = intArg(args, "samples", 12, 2, 64);
  return Array.from({ length: count }, (_, i) => (2 * Math.PI * (i + 0.5)) / count);
}

/** Point on the circle at a direction, built with the core's own centre and radius. */
function onCircle(c: Circle, theta: number): Pt {
  return { x: c.x + c.r * Math.cos(theta), y: c.y + c.r * Math.sin(theta) };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  return {
    board: { width: r6(s.width), height: r6(s.height), centre: pt(g.circle), radius: r6(g.circle.r) },
    options: { n: s.n, angle: s.angle, showAngles: s.showAngles },
    a: g.a.map(pt),
    p: pt(g.p),
    feet: g.feet.map(pt),
    sideLengths: g.sideLengths.map(r6),
    allPairDistances: g.segmentLengths.map(r6),
    anglesAtFeet: g.anglesAtFeet.map(r6),
    auxCircle: g.aux ? { centre: pt(g.aux), radius: r6(g.aux.r) } : null,
    circumradius: r6(g.circumradius),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"n":3,"angle":90,"a":[[346.741499,224.680396],[229.762942,347.930902],[180.491322,178.107416]],' +
  '"p":[170.173591,189.769240],"samples":8}';
const TWO_ARGS =
  '{"n":2,"angle":30,"a":[[350,250],[150,250]],"p":[250,150],"samples":8}';
/* The core's start() jitters A_i at random when none are supplied; N = 2
 * actions default to two opposite points so a tutor gets repeatable numbers. */
const TWO_DEFAULTS: Json = { n: 2, a: [[350, 250], [150, 250]], p: [250, 150] };
const twoState = (C: Core, args: Json): State => readState(C, { ...TWO_DEFAULTS, ...args, n: 2 });

export function actions(): GameActions {
  return {
    congruence_sweep: {
      describe:
        "Put N points A_i on the circle and move P round it, measuring the feet M_i where a line through P parallel to the turned radius OA_i meets that radius. The real core draws every foot and checks the chord formula |M_iM_j| = R |sin(phi_i - phi_j)| / sin alpha; report each sample's largest foot movement and largest change in any pairwise distance. Feet move a long way while every distance stays fixed, so the polygon is congruent but not identical, and a bad n, angle or point is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g0 = C.compute(s);
        const c = g0.circle;
        const sinAlpha = Math.sin((s.angle * Math.PI) / 180);
        const directions = s.a.map((a) => Math.atan2(a.y - c.y, a.x - c.x));
        const pairs = [];
        for (let i = 0; i < directions.length; i++) {
          for (let j = i + 1; j < directions.length; j++) {
            const predicted = (c.r * Math.abs(Math.sin(directions[i] - directions[j]))) / sinAlpha;
            const measured = C.dist(g0.feet[i], g0.feet[j]);
            pairs.push({
              pair: [i + 1, j + 1],
              measured: r6(measured),
              predicted: r6(predicted),
              error: sig(Math.abs(measured - predicted)),
            });
          }
        }
        const sweep = sampleAngles(args).map((theta) => {
          const p = onCircle(c, theta);
          const g = C.compute({ ...s, p });
          let footDrift = 0;
          let sideDrift = 0;
          let segmentDrift = 0;
          for (let i = 0; i < g.feet.length; i++) {
            footDrift = Math.max(footDrift, C.dist(g.feet[i], g0.feet[i]));
          }
          for (let i = 0; i < g.sideLengths.length; i++) {
            sideDrift = Math.max(sideDrift, Math.abs(g.sideLengths[i] - g.sideLengths[i]));
          }
          for (let i = 0; i < g.segmentLengths.length; i++) {
            segmentDrift = Math.max(segmentDrift, Math.abs(g.segmentLengths[i] - g.segmentLengths[i]));
          }
          return {
            p: pt(p),
            footDrift: r6(footDrift),
            sideDrift: sig(sideDrift),
            segmentDrift: sig(segmentDrift),
          };
        });
        const maxFootDrift = Math.max(...sweep.map((x) => x.footDrift ?? 0));
        const maxSegmentDrift = Math.max(...sweep.map((x) => x.segmentDrift ?? 0));
        const chordError = Math.max(...pairs.map((x) => x.error ?? 0));
        return {
          ...reading(C, s),
          sweep,
          maxFootDrift: r6(maxFootDrift),
          maxSegmentDrift: sig(maxSegmentDrift),
          chordFormula: {
            pairs,
            maxError: sig(chordError),
            holds: chordError < TOL,
          },
          congruentButNotIdentical: maxFootDrift > 1 && maxSegmentDrift < TOL && chordError < TOL,
          tolerance: TOL,
          note: CONGRUENCE_NOTE,
        };
      },
    },

    cyclic_quadrilateral: {
      describe:
        "With N = 2, sweep P round the circle and use the core's circumcircle() through P, O and the first foot M1 to check that the second foot M2 lies on that same circle. Its radius should be R / (2 sin alpha), which is R/2 with OP as a diameter at the opening angle of 90 degrees; collinear P, O, M1 are reported as degenerate instead of being counted. The angle must be an integer from 10 to 170 and N is forced to 2.",
      args: TWO_ARGS,
      run: (args) => {
        const C = core();
        const s = twoState(C, args);
        const g0 = C.compute(s);
        const c = g0.circle;
        const samples = sampleAngles(args).map((theta) => {
          const p = onCircle(c, theta);
          const g = C.compute({ ...s, p });
          const cc = C.circumcircle(p, c, g.feet[0]);
          if (!cc) {
            return {
              p: pt(p),
              degenerate: true,
              M2: pt(g.feet[1]),
              note: "P, O and M1 are collinear, so no circle passes through them",
            };
          }
          const m1Error = Math.abs(C.dist(cc, g.feet[0]) - cc.r);
          const m2Error = Math.abs(C.dist(cc, g.feet[1]) - cc.r);
          const oError = Math.abs(C.dist(cc, c) - cc.r);
          const radiusError = Math.abs(cc.r - g.circumradius);
          return {
            p: pt(p),
            degenerate: false,
            circle: { centre: pt(cc), radius: r6(cc.r) },
            expectedRadius: r6(g.circumradius),
            radiusError: sig(radiusError),
            errors: { M1: sig(m1Error), M2: sig(m2Error), O: sig(oError) },
            allFourConcyclic: m1Error < TOL && m2Error < TOL && oError < TOL,
            OP: r6(C.dist(p, c)),
            diameter: r6(2 * cc.r),
          };
        });
        const good = samples.filter((x) => x.degenerate === false);
        const allConcyclic = good.length > 0 && good.every((x) => x.allFourConcyclic === true);
        const radiusHolds = good.length > 0 && good.every((x) => (x.radiusError ?? 1) < TOL);
        const openingDiameter =
          s.angle === 90 && good.length > 0 &&
          good.every((x) => Math.abs((x.OP ?? 0) - (x.diameter ?? 0)) < TOL);
        return {
          ...reading(C, s),
          samples,
          circleThrough: ["P", "O", "M1"],
          checkedPoint: "M2",
          radiusFormula: "R / (2 sin alpha)",
          goodSamples: good.length,
          allConcyclic,
          radiusHolds,
          openingAngleIsDiameter: openingDiameter,
          tolerance: TOL,
          note: CYCLIC_NOTE,
        };
      },
    },

    angle_sums: {
      describe:
        "Measure the angles PM1O and PM2O with the core as P travels round the circle on N = 2, and add them at each position. Each angle is alpha or 180 - alpha, so the sum is 2 alpha, 180 or 360 - 2 alpha; the action names the form of each sum and reports a counterexample to the page's claim that they always add to 180 degrees. At alpha = 90 the claim happens to hold. The angle must be an integer from 10 to 170.",
      args: '{"n":2,"angle":30,"a":[[350,250],[150,250]],"p":[250,150],"samples":8}',
      run: (args) => {
        const C = core();
        const s = twoState(C, args);
        const g0 = C.compute(s);
        const c = g0.circle;
        const candidates = [2 * s.angle, 180, 360 - 2 * s.angle];
        const samples = sampleAngles(args).map((theta) => {
          const p = onCircle(c, theta);
          const g = C.compute({ ...s, p });
          const atM1 = g.anglesAtFeet[0];
          const atM2 = g.anglesAtFeet[1];
          const sum = atM1 + atM2;
          const eachIsAlphaOrSupplement = [atM1, atM2].every(
            (v) => Math.abs(v - s.angle) < TOL || Math.abs(v - (180 - s.angle)) < TOL,
          );
          const form = Math.abs(sum - 180) < TOL
            ? "180"
            : Math.abs(sum - candidates[0]) < TOL
              ? "2 alpha"
              : Math.abs(sum - candidates[2]) < TOL
                ? "360 - 2 alpha"
                : "other";
          return {
            p: pt(p),
            atM1: r6(atM1),
            atM2: r6(atM2),
            sum: r6(sum),
            form,
            eachIsAlphaOrSupplement,
            pageClaimHolds: Math.abs(sum - 180) < TOL,
          };
        });
        const counterexamples = samples.filter((x) => x.pageClaimHolds === false);
        return {
          angle: s.angle,
          possibleSums: candidates.map(r6),
          samples,
          sumsSeen: [...new Set(samples.map((x) => x.sum))].sort((a, b) => (a ?? 0) - (b ?? 0)),
          formsSeen: [...new Set(samples.map((x) => x.form))],
          allAnglesAlphaOrSupplement: samples.every((x) => x.eachIsAlphaOrSupplement),
          pageClaimAlways180: counterexamples.length === 0,
          counterexample: counterexamples[0]?.p ?? null,
          tolerance: TOL,
          note: ANGLE_NOTE,
        };
      },
    },

    drag_p: {
      describe:
        "Drag P to a target point {x, y} or [x, y]; the core's move() projects it onto the circle, records one move and marks the illustration explored, then the feet and their side lengths are re-measured. A target far off the circle still lands on the circumference, and no angle or point value is invented by this action; a missing or non-finite point is rejected.",
      args: '{"n":3,"angle":90,"a":[[350,250],[150,250],[250,150]],"point":[400,300]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const target = pointArg(args, "point");
        const c = C.circle(s);
        const next = C.move(s, { type: "handle", name: "p", point: target });
        if (!next) throw new Error("the core refused that drag of P");
        return {
          pointer: pt(target),
          before: { p: pt(s.p), distanceFromCircle: r6(Math.abs(C.dist(target, c) - c.r)) },
          after: { p: pt(next.p), distanceFromCircle: r6(Math.abs(C.dist(next.p, c) - c.r)) },
          reading: reading(C, next),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported ProjectedPoly state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    width: r6(s.width),
    height: r6(s.height),
    angle: s.angle,
    n: s.n,
    showAngles: s.showAngles,
    a: s.a.map(pt),
    p: pt(s.p),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    reading: {
      ...reading(C, s),
      note: POSITION_NOTE,
    },
  };
}
