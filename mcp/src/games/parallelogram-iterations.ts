/*
 * run_game_logic actions and saved-position reader for Parallelogram Iterations.
 *
 * The real core is parallelogram-iterations/parallelogram-iterations-core.js,
 * copied into src/generated/cores/ at build time. Fabian Rothelius' rule sends
 * the side vectors (u, v) to (u + v, (v - u)/2): one affine map Q with complex
 * eigenvalues (3 +/- i sqrt(7))/4, both of modulus 1. Every corner of every
 * copy therefore stays on one of three ellipses with a common centre and axes,
 * found by solving Q^T H Q = H. For the shape with AD = AB/sqrt(2) and angle
 * DAB = pi - arctan(sqrt(7)) the map is a rotation, the three ellipses are
 * concentric circles and the copies are congruent. Every number below is
 * measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Para = [Pt, Pt, Pt, Pt];
type Matrix = number[][];
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  n: number; showOrbits: boolean; explored: boolean;
};
type Geometry = {
  Q: Matrix;
  t: Pt;
  center: Pt;
  H: Matrix;
  radii: { A: number; B: number; CD: number };
  axes: { a: number; b: number; angle: number };
  circle: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MARGIN: number;
  MIN_N: number;
  MAX_N: number;
  CORNERS: ("A" | "B" | "C" | "D")[];
  HANDLES: string[];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mid(p: Pt, q: Pt): Pt;
  mvec(X: Matrix, p: Pt): Pt;
  mmul(X: Matrix, Y: Matrix): Matrix;
  quad(p: Pt, H: Matrix): number;
  start(options?: Json): State;
  fromCorners(options?: Json): State;
  specialStart(options?: Json): State;
  step(para: Para): Para;
  chain(s: State, nOverride?: number): Para[];
  geometry(s: State): Geometry | null;
  describe(s: State): string;
  result(s: State): string | null;
};

const core = (): Core => cores["parallelogram-iterations"].ParallelogramIterationsCore as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const TOLERANCE = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const mat = (M: Matrix): number[][] => M.map((row) => row.map(r6));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const det2 = (M: Matrix): number => M[0][0] * M[1][1] - M[0][1] * M[1][0];
const length = (p: Pt): number => Math.hypot(p.x, p.y);
const angleBetween = (p: Pt, q: Pt): number =>
  (Math.atan2(p.x * q.y - p.y * q.x, p.x * q.x + p.y * q.y) * 180) / Math.PI;

const RULE_NOTE =
  "One Iterate() call makes A' = (A+B)/2, D' = (A+D)/2, B' = A' + C - A and C' = D' + C - A, then repeats on the newest copy. With side vectors u = B-A and v = D-A that is u' = u+v and v' = (v-u)/2, a single affine map applied again and again. The applet keeps the opening shape plus exactly n copies, with n between 0 and 200; C is always B+D-A and only A, B and D can be dragged.";
const ELLIPSE_NOTE =
  "The side-vector map has matrix [[1,-1/2],[1,1/2]] in (u,v) coordinates, with eigenvalues (3 +/- i sqrt(7))/4 of modulus 1. In board coordinates the core solves Q^T H Q = H for one positive form H, so x^T H x keeps its value along each orbit: A and its copies on one ellipse, B on a second, C and D together on a third. It reports Q, H, the drawn semi-axes and the greatest relative drift of any corner from its orbit over all copies; a drift at round-off level confirms the claim.";
const SPECIAL_NOTE =
  "For AD = AB/sqrt(2) and angle DAB = pi - arctan(sqrt(7)) the form H is a multiple of the identity, so Q is a true rotation by arctan(sqrt(7)/3) about the midpoint of CD and the three ellipses are concentric circles. Each copy is just the last rotated, so its side lengths and angle do not change; the core checks all 201 copies at the default count and measures the Euclidean circle radii as sqrt(x^T H x / H00). This action builds the ideal shape without the page's board clamp; use iterate for the dragged, clamped picture.";
const AFFINE_NOTE =
  "The circle case is not special to the board coordinates: carrying every point through any nonsingular affine map x -> Lx + b carries each Iterate() copy to the matching copy of the transformed shape, and carries the rotation's circles to one family of ellipses with a common centre and axes. The core compares the transformed chain with the chain of the transformed shape, re-solves Q^T H Q = H and checks that the three orbit quadratics are scaled by one common factor; a singular L is rejected.";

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

function optionalPointArg(args: Json, key: string): Pt | null {
  return args[key] === undefined || args[key] === null ? null : pointArg(args, key, { x: 0, y: 0 });
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function countArg(args: Json, key: string, fallback: number, C: Core): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "${key}" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** A nonsingular 2 by 2 matrix for the affine action. */
function matrixArg(args: Json, key: string, fallback: Matrix): Matrix {
  const v = args[key];
  if (v === undefined || v === null) return fallback.map((row) => row.slice());
  if (!Array.isArray(v) || v.length !== 2 || !v.every((row) => Array.isArray(row) && row.length === 2)) {
    throw new Error(`argument "${key}" must be [[a, b], [c, d]]`);
  }
  const M = v.map((row, i) => (row as Json[]).map((x, j) => {
    const n = Number(x);
    if (!Number.isFinite(n)) throw new Error(`${key}[${i}][${j}] is not a number`);
    return n;
  }));
  if (Math.abs(det2(M)) < 1e-12) {
    throw new Error(`argument "${key}" is singular; an affine map needs a nonzero determinant`);
  }
  return M;
}

/** A real core state; omitted corners keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const opening = C.start({});
  const s = C.start({
    A: pointArg(args, "A", opening.A),
    B: pointArg(args, "B", opening.B),
    D: pointArg(args, "D", opening.D),
    n: countArg(args, "n", opening.n, C),
    showOrbits: boolArg(args, "showOrbits", opening.showOrbits),
  });
  s.explored = boolArg(args, "explored", opening.explored);
  return s;
}

/** Remeasure every corner of every copy against the core's invariant form. */
function orbitDrift(C: Core, s: State, g: Geometry) {
  const chain = C.chain(s);
  const drift = { A: 0, B: 0, CD: 0 };
  for (const para of chain) {
    const corners: [keyof typeof drift, Pt][] = [
      ["A", para[0]], ["B", para[1]], ["CD", para[2]], ["CD", para[3]],
    ];
    for (const [key, corner] of corners) {
      const q = C.quad(C.sub(corner, g.center), g.H);
      const base = g.radii[key];
      drift[key] = Math.max(drift[key], Math.abs(q - base) / (Math.abs(base) || 1));
    }
  }
  return {
    copies: chain.length,
    relativeDrift: drift,
    allCornersOnTheirOrbit: Object.values(drift).every((d) => Number.isFinite(d) && d < TOLERANCE),
  };
}

/** The residual of Q^T H Q = H in the core's own matrices. */
function formResidual(C: Core, g: Geometry): number {
  const Qt = [[g.Q[0][0], g.Q[1][0]], [g.Q[0][1], g.Q[1][1]]];
  const product = C.mmul(C.mmul(Qt, g.H), g.Q);
  let worst = 0;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) worst = Math.max(worst, Math.abs(product[i][j] - g.H[i][j]));
  }
  return worst;
}

/** Everything the actions and position() say about the picture's geometry. */
function geometryReading(C: Core, s: State, g: Geometry) {
  const orbit = orbitDrift(C, s, g);
  const dQ = det2(g.Q);
  const dH = det2(g.H);
  const positiveDefinite = g.H[0][0] > 0 && dH > 0;
  const residual = formResidual(C, g);
  const orbits = Object.fromEntries((["A", "B", "CD"] as const).map((key) => {
    const scale = Math.sqrt(Math.max(g.radii[key], 0));
    return [key, {
      quadraticValue: r6(g.radii[key]),
      drawnRX: r6(g.axes.a * scale),
      drawnRY: r6(g.axes.b * scale),
      tiltDegrees: r6(g.axes.angle),
      relativeDriftAcrossCopies: sig(orbit.relativeDrift[key]),
    }];
  }));
  return {
    circle: g.circle,
    center: pt(g.center),
    oneCentre: pt(g.center),
    affineMap: {
      matrix: mat(g.Q),
      translation: pt(g.t),
      determinant: r6(dQ),
      eigenvalueModulus: r6(Math.sqrt(Math.abs(dQ))),
    },
    invariantForm: {
      matrix: mat(g.H),
      determinant: r6(dH),
      positiveDefinite,
      formResidual: sig(residual),
    },
    orbits,
    copies: orbit.copies,
    commonEllipse: positiveDefinite && residual < TOLERANCE && orbit.allCornersOnTheirOrbit,
    tolerance: TOLERANCE,
  };
}

const ITERATE_ARGS =
  '{"A":[104,250],"B":[180,300],"D":[150,210],"n":3,"showOrbits":true,"explored":true}';
const SPECIAL_ARGS = '{"scale":1.4142135623730951,"n":200,"showOrbits":true}';
const AFFINE_ARGS = '{"matrix":[[2,0.5],[0.5,1]],"offset":[60,40],"n":6}';

export function actions(): GameActions {
  return {
    iterate: {
      describe:
        "Starting from the parallelogram with corners A, B, D (each {x, y} or [x, y]; C is always B+D-A; omit any to use the page's opening picture), apply Rothelius's rule n times, with n from 0 to 200. The core reports the side vectors before and after one step, the first copies and the last copy, and re-measures every corner of every copy against the one ellipse form H found from Q^T H Q = H. Points are clamped to the page's 500 by 500 board as a drag would be; a non-finite point, a bad flag or an out-of-range n is rejected.",
      args: ITERATE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.geometry(s);
        const chain = C.chain(s);
        const next = C.step([s.A, s.B, s.C, s.D]);
        const u = C.sub(s.B, s.A);
        const v = C.sub(s.D, s.A);
        return {
          corners: Object.fromEntries(C.CORNERS.map((name) => [name, pt(s[name])])),
          n: s.n,
          showOrbits: s.showOrbits,
          explored: s.explored,
          sideVectors: {
            u: pt(u),
            v: pt(v),
            uAfterOneStep: pt(C.sub(next[1], next[0])),
            vAfterOneStep: pt(C.sub(next[3], next[0])),
          },
          copyCount: chain.length,
          firstCopies: chain.slice(0, Math.min(4, chain.length)).map((p) => p.map(pt)),
          lastCopy: chain[chain.length - 1].map(pt),
          geometry: g ? geometryReading(C, s, g) : null,
          degenerate: g === null,
          status: C.describe(s),
          result: C.result(s),
          note: `${RULE_NOTE} ${ELLIPSE_NOTE}`,
        };
      },
    },

    special_circles: {
      describe:
        "Build the page's congruent special parallelogram (optional positive scale, default sqrt(2), optional origin A and iteration count n, default 200) and check the circle case with the real core. The core's map should be a rotation by arctan(sqrt(7)/3) about the midpoint of CD, H a multiple of the identity, every copy congruent, and the three orbits concentric circles with radii in the ratio 1 : sqrt(2) : 1/sqrt(2) for A, B and C/D. It reports the rotation matrix and angle, the circle radii, the congruence drift and the orbit drift over all n+1 copies; points here are the ideal shape, not clamped to the board.",
      args: SPECIAL_ARGS,
      run: (args) => {
        const C = core();
        const scale = numArg(args, "scale", Math.SQRT2);
        if (!(scale > 0)) throw new Error(`argument "scale" must be positive, got ${JSON.stringify(args.scale)}`);
        const n = countArg(args, "n", C.MAX_N, C);
        const origin = pointArg(args, "A", { x: 0, y: 0 });
        const s = C.specialStart({
          A: origin, scale, n, showOrbits: boolArg(args, "showOrbits", false),
        });
        s.explored = boolArg(args, "explored", false);
        const g = C.geometry(s);
        if (!g) throw new Error("the core cannot measure this shape; the special parallelogram has collapsed");
        const chain = C.chain(s);
        const midCD = C.mid(s.C, s.D);
        const degrees = (Math.atan2(g.Q[1][0], g.Q[0][0]) * 180) / Math.PI;
        const pageDegrees = (Math.atan(Math.sqrt(7) / 3) * 180) / Math.PI;
        const Qt = [[g.Q[0][0], g.Q[1][0]], [g.Q[0][1], g.Q[1][1]]];
        const QtQ = C.mmul(Qt, g.Q);
        let orthogonalResidual = 0;
        for (let i = 0; i < 2; i++) {
          for (let j = 0; j < 2; j++) orthogonalResidual = Math.max(
            orthogonalResidual, Math.abs(QtQ[i][j] - (i === j ? 1 : 0)),
          );
        }
        const hScale = g.H[0][0];
        const radius = (key: keyof typeof g.radii): number =>
          hScale > 0 ? Math.sqrt(Math.max(g.radii[key], 0) / hScale) : NaN;
        const u0 = C.sub(chain[0][1], chain[0][0]);
        const v0 = C.sub(chain[0][3], chain[0][0]);
        const baseAngle = angleBetween(u0, v0);
        let driftU = 0, driftV = 0, driftAngle = 0;
        for (const para of chain) {
          const u = C.sub(para[1], para[0]);
          const v = C.sub(para[3], para[0]);
          driftU = Math.max(driftU, Math.abs(length(u) - length(u0)) / (length(u0) || 1));
          driftV = Math.max(driftV, Math.abs(length(v) - length(v0)) / (length(v0) || 1));
          driftAngle = Math.max(driftAngle, Math.abs(angleBetween(u, v) - baseAngle));
        }
        const orbit = orbitDrift(C, s, g);
        return {
          scale: r6(scale),
          origin: pt(s.A),
          n,
          copyCount: chain.length,
          rotation: {
            degrees: r6(degrees),
            pageDegrees: r6(pageDegrees),
            matrix: mat(g.Q),
            orthogonalResidual: sig(orthogonalResidual),
            determinant: r6(det2(g.Q)),
            eigenvalueModulus: r6(Math.sqrt(Math.abs(det2(g.Q)))),
            isRotation: orthogonalResidual < TOLERANCE && Math.abs(det2(g.Q) - 1) < TOLERANCE,
          },
          circles: {
            circle: g.circle,
            center: pt(g.center),
            midpointOfCD: pt(midCD),
            centerIsMidpointOfCD: length(C.sub(g.center, midCD)) < TOLERANCE * Math.max(1, length(midCD)),
            formMatrix: mat(g.H),
            formIsScalar: hScale > 0 &&
              Math.abs(g.H[0][1]) < TOLERANCE * hScale &&
              Math.abs(g.H[0][0] - g.H[1][1]) < TOLERANCE * hScale,
            radii: { A: r6(radius("A")), B: r6(radius("B")), CD: r6(radius("CD")) },
          },
          congruence: {
            driftOfAB: sig(driftU),
            driftOfAD: sig(driftV),
            angleDriftDegrees: sig(driftAngle),
            allCongruent: driftU < TOLERANCE && driftV < TOLERANCE && driftAngle < TOLERANCE,
          },
          orbit,
          status: C.describe(s),
          note: SPECIAL_NOTE,
        };
      },
    },

    affine_invariant: {
      describe:
        "Carry the special circle shape through the nonsingular affine map x -> Lx + b (matrix [[a, b], [c, d]] with nonzero determinant, offset optional, n from 0 to 200) and compare the real core's chains copy by copy. The core also re-solves Q^T H Q = H for the transformed shape, checks that H stays positive definite and that the three orbit quadratics are scaled by one common factor, so the circles have become ellipses with the same centre and axes. A singular matrix is rejected; the ideal shape is not clamped to the board.",
      args: AFFINE_ARGS,
      run: (args) => {
        const C = core();
        const L = matrixArg(args, "matrix", [[2, 0.5], [0.5, 1]]);
        const offset = pointArg(args, "offset", { x: 0, y: 0 });
        const n = countArg(args, "n", 6, C);
        const scale = numArg(args, "scale", Math.SQRT2);
        if (!(scale > 0)) throw new Error(`argument "scale" must be positive, got ${JSON.stringify(args.scale)}`);
        const original = C.specialStart({ scale, n });
        const transform = (p: Pt): Pt => C.add(C.mvec(L, p), offset);
        const transformed = C.fromCorners({
          A: transform(original.A), B: transform(original.B), D: transform(original.D), n,
        });
        const before = C.chain(original, n);
        const after = C.chain(transformed, n);
        let maxCopyDifference = 0;
        for (let k = 0; k < before.length; k++) {
          for (let j = 0; j < 4; j++) {
            const p = transform(before[k][j]);
            maxCopyDifference = Math.max(maxCopyDifference, length(C.sub(p, after[k][j])));
          }
        }
        const g0 = C.geometry(original);
        const g1 = C.geometry(transformed);
        if (!g0 || !g1) throw new Error("the core cannot measure this shape; the affine image has collapsed");
        const orbitPoints: [keyof typeof g0.radii, Pt][] = [
          ["A", original.A], ["B", original.B], ["CD", original.C],
        ];
        const ratios = orbitPoints.map(([key, p]) =>
          C.quad(C.sub(transform(p), g1.center), g1.H) / C.quad(C.sub(p, g0.center), g0.H));
        const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
        const spread = Math.max(...ratios) - Math.min(...ratios);
        const dH = det2(g1.H);
        return {
          matrix: mat(L),
          determinant: r6(det2(L)),
          offset: pt(offset),
          n,
          copiesCompared: after.length,
          maxCopyDifference: sig(maxCopyDifference),
          affineClaimHolds: maxCopyDifference < 1e-6,
          original: {
            circle: g0.circle,
            center: pt(g0.center),
            eigenvalueModulus: r6(Math.sqrt(Math.abs(det2(g0.Q)))),
          },
          transformed: {
            circle: g1.circle,
            center: pt(g1.center),
            centreIsAffineImage: length(C.sub(g1.center, transform(g0.center))) < 1e-6,
            axes: { rx: r6(g1.axes.a), ry: r6(g1.axes.b), tiltDegrees: r6(g1.axes.angle) },
            formMatrix: mat(g1.H),
            positiveDefinite: g1.H[0][0] > 0 && dH > 0,
            formResidual: sig(formResidual(C, g1)),
            commonEllipse: g1.H[0][0] > 0 && dH > 0 && formResidual(C, g1) < TOLERANCE,
          },
          quadraticRatio: r6(mean),
          quadraticRatioSpread: sig(Math.abs(spread) / (Math.abs(mean) || 1)),
          tolerance: TOLERANCE,
          note: AFFINE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parallelogram Iterations state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("missing saved Parallelogram Iterations state");
  const C = core();
  const s = readState(C, state);
  const g = C.geometry(s);
  const savedCenter = optionalPointArg(state, "center");
  const savedCircle = state.circle === undefined || state.circle === null
    ? null : boolArg(state, "circle", false);
  const centerMatches = g
    ? savedCenter !== null && length(C.sub(savedCenter, g.center)) < 1e-6
    : savedCenter === null;
  const circleMatches = g ? savedCircle === g.circle : savedCircle === null;
  return {
    stateVersion,
    // The fields the page saved with Track.state, rounded for display.
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    D: pt(s.D),
    n: s.n,
    showOrbits: s.showOrbits,
    explored: s.explored,
    center: pt(savedCenter),
    circle: savedCircle,
    // What the same core measures now from those four corners.
    coreCenter: g ? pt(g.center) : null,
    coreCircle: g ? g.circle : null,
    savedCenterMatchesCore: centerMatches,
    savedCircleMatchesCore: circleMatches,
    reading: g ? geometryReading(C, s, g) : null,
    status: C.describe(s),
    result: C.result(s),
    note:
      "Track.state saves the four corners (C is B+D-A and is not draggable), the iteration count, the Show paths flag, the explored flag, and the centre and circle flag the core computed when it saved. The core rebuilds the whole chain from those corners and re-solves the common ellipse form; the saved derived fields are checked against that fresh measurement. " +
      `${RULE_NOTE} ${ELLIPSE_NOTE}`,
  };
}
