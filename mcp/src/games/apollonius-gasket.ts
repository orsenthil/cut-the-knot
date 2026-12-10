/*
 * run_game_logic actions and saved-position reader for Apollonius Gasket.
 *
 * Points A, B and C are centres of three mutually touching circles, with
 * radii (-a+b+c)/2, (a-b+c)/2 and (a+b-c)/2 for a = |BC|, b = |CA| and
 * c = |AB|. In the curvilinear triangular gap sits the inner Soddy circle
 * tangent to all three; repeating that in each new gap fills the gasket.
 * Every number below comes from the game's real core
 * (apollonius-gasket/), copied into src/generated/cores/ at build time.
 * See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["apollonius-gasket"].ApolloniusGasketCore;

const NAMES = ["A", "B", "C"] as const;
type Pt = { x: number; y: number };
type Circle = Pt & { radius: number };

const round6 = (v: number): number => Number(v.toFixed(6));
const sig6 = (v: number): number => Number(v.toPrecision(6));

function ptOut(p: Pt): Pt {
  return { x: round6(p.x), y: round6(p.y) };
}

function circleOut(c: Circle): Circle {
  return { x: round6(c.x), y: round6(c.y), radius: round6(c.radius) };
}

function curvature(radius: number): number | null {
  return radius > 0 ? sig6(1 / radius) : null;
}

function readPoint(points: Json, name: (typeof NAMES)[number]): Pt {
  const p = points[name];
  if (!p || typeof p !== "object" || Array.isArray(p)) {
    throw new Error(`points.${name} must be an object with x and y`);
  }
  const pt = p as Json;
  return { x: num(pt, "x"), y: num(pt, "y") };
}

/** Rebuild the core state from an action's arguments or a saved position. */
function readState(args: Json) {
  const C = core();
  const rawPoints = args.points;
  if (!rawPoints || typeof rawPoints !== "object" || Array.isArray(rawPoints)) {
    throw new Error("points must be an object with A, B and C, each {x, y}");
  }
  const pointsJson = rawPoints as Json;
  const width = num(args, "width", C.DEFAULT_WIDTH);
  const height = num(args, "height", C.DEFAULT_HEIGHT);
  if (!(width > 0) || !(height > 0)) throw new Error("width and height must be positive");
  const depth = num(args, "depth", C.DEFAULT_DEPTH);
  if (!Number.isInteger(depth) || depth < C.MIN_DEPTH || depth > C.MAX_DEPTH) {
    throw new Error(`depth must be an integer from ${C.MIN_DEPTH} to ${C.MAX_DEPTH}`);
  }
  return {
    width,
    height,
    depth,
    fill: args.fill === true,
    points: {
      A: readPoint(pointsJson, "A"),
      B: readPoint(pointsJson, "B"),
      C: readPoint(pointsJson, "C"),
    },
  };
}

type BoardState = ReturnType<typeof readState>;

/** The core-derived reading of a board: starting circles, gap-circle counts
 *  by level, the first gap circle and the other (top-level) Soddy circle. */
function summarize(state: BoardState) {
  const C = core();
  const g = C.gasket(state);
  const inner: any[] = g.inner;
  const initial = (g.initial as any[]).map((c: any) => ({
    name: c.name,
    x: round6(c.x),
    y: round6(c.y),
    radius: round6(c.radius),
    curvature: curvature(c.radius),
  }));
  const perLevel = Array.from({ length: state.depth }, (_unused, i) =>
    inner.filter((c: any) => c.level === i + 1).length,
  );
  const first = inner.find((c: any) => c.level === 1) ?? null;
  const second = g.second
    ? {
        ...circleOut(g.second as Circle),
        signedR: round6((g.second as any).signedR),
        encloses: (g.second as any).signedR > 0,
      }
    : null;
  const hasTriangularGap = (g.initial as any[]).every((c: any) => c.radius > 0);

  let note: string;
  if (!hasTriangularGap) {
    note =
      "The three points line up or meet, so one starting radius is 0 and there is no triangular gap to fill. Move a point off the line to bring the circles back.";
  } else if (inner.length === 0) {
    note =
      "No smaller circle is drawn here: the first gap circle has radius 1 or less (the page's gate), or the centres are too nearly collinear for the algebra. Drag the points apart to make the gap bigger.";
  } else {
    note =
      `${inner.length} generated Soddy circle${inner.length === 1 ? "" : "s"} at depth ${state.depth} ` +
      `(${perLevel.join(", ")} by level). ` +
      (second
        ? second.encloses
          ? "The other top-level Soddy circle encloses all three starting circles."
          : "The other top-level Soddy circle touches the three starting circles from outside, in another pocket."
        : "There is no second top-level Soddy circle above the radius gate.");
  }

  return {
    width: state.width,
    height: state.height,
    depth: state.depth,
    fill: state.fill,
    points: {
      A: ptOut(state.points.A),
      B: ptOut(state.points.B),
      C: ptOut(state.points.C),
    },
    centreDistances: {
      AB: round6(C.distance(state.points.A, state.points.B)),
      BC: round6(C.distance(state.points.B, state.points.C)),
      CA: round6(C.distance(state.points.C, state.points.A)),
    },
    initial,
    hasTriangularGap,
    generatedCount: inner.length,
    perLevel,
    expectedWithoutRadiusGate: (3 ** state.depth - 1) / 2,
    radiusGate: C.RADIUS_GATE,
    firstGapCircle: first
      ? { ...circleOut(first as Circle), curvature: curvature(first.radius) }
      : null,
    smallestGeneratedRadius: inner.length
      ? round6(Math.min(...inner.map((c: any) => c.radius)))
      : null,
    secondSoddyCircle: second,
    note,
  };
}

function readCircles(args: Json): Circle[] {
  const raw = args.circles;
  if (!Array.isArray(raw) || raw.length !== 3) {
    throw new Error("circles must be an array of exactly three {x, y, radius} circles");
  }
  return raw.map((item: any, i: number) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`circles[${i}] must be an object with x, y and radius`);
    }
    const c = item as Json;
    const radius = num(c, "radius");
    if (!(radius > 0)) throw new Error(`circles[${i}].radius must be positive`);
    return { x: num(c, "x"), y: num(c, "y"), radius };
  });
}

export function actions(): GameActions {
  return {
    build_gasket: {
      describe:
        "Build the Apollonius gasket for centres A, B and C at a depth: the three touching starting circles, every generated Soddy gap circle, the counts by level, and the second top-level Soddy circle. Generated circles of radius 1 or less are omitted, as on the page.",
      args: '{ "points": { "A": { "x": 580, "y": 260 }, "B": { "x": 20, "y": 20 }, "C": { "x": 200, "y": 500 } }, "depth": 3 }',
      run: (args) => {
        const C = core();
        const state = readState(args);
        const g = C.gasket(state);
        return {
          ...summarize(state),
          generated: (g.inner as any[]).map((c: any) => ({
            ...circleOut(c as Circle),
            level: c.level,
          })),
        };
      },
    },
    soddy_circles: {
      describe:
        "For three mutually touching circles, find both Soddy circles tangent to all three — the small gap circle and the other circle — with signed radii and curvatures and a check of Descartes' circle theorem. The other circle encloses the three exactly when its signed radius is positive.",
      args: '{ "circles": [{ "x": 0, "y": 0, "radius": 10 }, { "x": 20, "y": 0, "radius": 10 }, { "x": 10, "y": 17.32050807568877, "radius": 10 }] }',
      run: (args) => {
        const C = core();
        const circles = readCircles(args);
        for (const [i, j] of [[0, 1], [0, 2], [1, 2]] as const) {
          const dist = C.distance(circles[i], circles[j]);
          const sum = circles[i].radius + circles[j].radius;
          const tol = 1e-6 * Math.max(1, dist, sum);
          if (Math.abs(dist - sum) > tol) {
            throw new Error(
              `circles must be mutually touching: circles[${i}] and circles[${j}] are ${round6(dist)} apart but their radii add to ${round6(sum)}`,
            );
          }
        }
        const pair = C.compute(circles, [1, 1, 1]);
        if (!pair) {
          throw new Error(
            "the core could not find circles tangent to all three: the centres are nearly collinear, or the quadratic has no real root",
          );
        }
        const roots: any[] = pair;
        const gap = roots[0].radius <= roots[1].radius ? roots[0] : roots[1];
        const other = gap === roots[0] ? roots[1] : roots[0];
        const fmtRoot = (r: any) => ({
          ...circleOut(r as Circle),
          signedR: round6(r.signedR),
          signedCurvature: sig6(-1 / r.signedR),
          root: r.root,
        });

        const ks = circles.map((c) => 1 / c.radius);
        const sum = ks[0] + ks[1] + ks[2];
        const sqrtTerm = Math.sqrt(ks[0] * ks[1] + ks[1] * ks[2] + ks[2] * ks[0]);
        const predictedGap = sum + 2 * sqrtTerm;
        const predictedOther = sum - 2 * sqrtTerm;
        const close = (a: number, b: number) =>
          Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
        const descartesHolds =
          close(-1 / gap.signedR, predictedGap) && close(-1 / other.signedR, predictedOther);

        const invSqrt = circles.map((c) => 1 / Math.sqrt(c.radius));
        const invSqrtSum = invSqrt[0] + invSqrt[1] + invSqrt[2];
        const largestInvSqrt = Math.max(...invSqrt);
        const invSqrtFormsTriangle = largestInvSqrt < invSqrtSum - largestInvSqrt;
        const encloses = other.signedR > 0;

        let maxTangencyError = 0;
        for (const r of roots) {
          for (const c of circles) {
            const err = Math.abs(C.distance(r, c) - Math.abs(r.signedR - c.radius));
            if (err > maxTangencyError) maxTangencyError = err;
          }
        }

        return {
          circles: circles.map((c) => ({ ...circleOut(c), curvature: curvature(c.radius) })),
          mutuallyTouching: true,
          gapCircle: fmtRoot(gap),
          otherSoddyCircle: { ...fmtRoot(other), encloses },
          descartes: {
            curvatures: ks.map(sig6),
            sum: sig6(sum),
            sqrtTerm: sig6(sqrtTerm),
            predictedGapCurvature: sig6(predictedGap),
            predictedOtherSignedCurvature: sig6(predictedOther),
            holds: descartesHolds,
          },
          enclosesIffInverseSqrtTriangle: encloses === invSqrtFormsTriangle,
          maxTangencyError: sig6(maxTangencyError),
          note: encloses
            ? "The other Soddy circle encloses all three given circles (its signed radius is positive, so its signed curvature is negative)."
            : "The other Soddy circle touches the three given circles from outside in another pocket (its signed radius is negative).",
        };
      },
    },
  };
}

/** What the core says about the picture saved by the page: rebuild it from
 *  the saved points, depth, fill and board size, then report the starting
 *  circles, the generated-circle counts and both top-level Soddy circles. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Apollonius Gasket state version ${stateVersion}`);
  }
  const restored = readState(state);
  const summary = summarize(restored);
  return {
    ...summary,
    savedCount: typeof state.count === "number" ? state.count : null,
    savedCountMatchesCore:
      typeof state.count === "number" ? state.count === summary.generatedCount : null,
  };
}
