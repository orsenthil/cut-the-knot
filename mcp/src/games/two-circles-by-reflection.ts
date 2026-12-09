/*
 * run_game_logic actions and saved-position reader for Two Circles By
 * Reflection (Bogomolny's TwoCirclesByReflection, a problem by Quang Tuan
 * Bui).
 *
 * The real core is
 * two-circles-by-reflection/two-circles-by-reflection-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 400 x 300 board, y down.
 *
 * A, B, C and X are movable points and I is the incenter of triangle ABC.
 * Bi and Bx are the reflections of B in the lines AI and AX; Ci and Cx are
 * the reflections of C in the same two lines. The claim is that the two
 * circumcircles, (B, Ci, Cx) and (C, Bi, Bx) -- circleB and circleC in the
 * core -- are congruent. The key ideas are that two reflections in lines
 * through A compose to a rotation about A, and that Bj, the reflection of
 * Bi in AX, falls on the first circle, so the second circle reflects onto
 * the first in the line AX.
 *
 * Edges the core itself guards: it returns no construction when A is within
 * 3 units of B, C or X, or when ABC is degenerate; and a named circle is
 * null when its three points are repeated or collinear -- for instance when
 * X lies on line AI (then Bi = Bx and Ci = Cx), or when AB = AC (then
 * Bi = C and Ci = B). The page's printed unsigned angle step
 * angle(ABiBx) + angle(CBiBx) = 180 degrees holds only in the pictured case
 * AB < AC, where Bi falls between A and C; the Bj/cyclic argument and the
 * congruence hold whenever both circles are defined. This is a demo
 * picture, so there is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Options = {
  names: boolean;
  bisectors: boolean;
  reflections: boolean;
  extra: boolean;
  bigCircles: boolean;
};
type State = { A: Pt; B: Pt; C: Pt; X: Pt; options: Options; explored: boolean };
type Computed = {
  A: Pt; B: Pt; C: Pt; X: Pt; I: Pt;
  Bi: Pt; Bx: Pt; Ci: Pt; Cx: Pt; Bj: Pt;
  La: Pt; Lb: Pt; Lc: Pt;
  circleB: Circle | null;
  circleC: Circle | null;
  bigCircleB: Circle;
  bigCircleC: Circle;
};
type SavedPosition = {
  A: Pt | null; B: Pt | null; C: Pt | null; X: Pt | null;
  I: Pt | null; Bi: Pt | null; Bx: Pt | null; Ci: Pt | null; Cx: Pt | null; Bj: Pt | null;
  circleB: Circle | null;
  circleC: Circle | null;
  radiusB: number | null;
  radiusC: number | null;
  congruent: boolean;
  options: Options;
  explored: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MIN_DIST: number;
  OPTION_KEYS: string[];
  start(options?: {
    A?: Pt; B?: Pt; C?: Pt; X?: Pt;
    options?: Partial<Options>;
    explored?: boolean;
  }): State;
  compute(state: State): Computed | null;
  position(state: State): SavedPosition;
  describe(state: State): string;
  result(state: State): null;
  dist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  reflect(p: Pt, a: Pt, b: Pt): Pt;
  rotate(p: Pt, centre: Pt, theta: number): Pt;
  signedAngle(u: Pt, v: Pt): number;
  angle(v: Pt, p: Pt, q: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
};

const core = (): Core => {
  const entry = (
    cores as unknown as Record<string, { TwoCirclesByReflectionCore: Core } | undefined>
  )["two-circles-by-reflection"];
  if (!entry?.TwoCirclesByReflectionCore) {
    throw new Error(
      "TwoCirclesByReflectionCore is not in the generated cores; add it to CORE_GLOBALS in scripts/build-index.mjs and rebuild the index",
    );
  }
  return entry.TwoCirclesByReflectionCore;
};

const NAMES = ["A", "B", "C", "X"] as const;
type PointName = (typeof NAMES)[number];
const OPTION_KEYS = ["names", "bisectors", "reflections", "extra", "bigCircles"] as const;
const NO_GAME =
  "This is a demo picture, so there is no win or loss; the tracker records exploration once a point is moved or a box is ticked.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const circleOut = (c: Circle | null | undefined) =>
  c ? { center: pt(c.center), radius: round(c.radius) } : null;
const degrees = (radians: number): number => (radians * 180) / Math.PI;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function parsePoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (raw && typeof raw === "object") {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/**
 * Start at the applet's opening picture and move the movable points that are
 * given. Only A, B, C and X may be given; the display options do not change
 * the geometry, so they are not accepted here.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error('arguments must be an object with optional A, B, C and X points, e.g. {"X":[270,230]}');
  }
  for (const k of Object.keys(args)) {
    if (!(NAMES as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"; only A, B, C and X points are accepted`);
    }
  }
  const seed = C.start({});
  const picked: Partial<Record<PointName, Pt>> = {};
  for (const name of NAMES) {
    if (name in args) picked[name] = parsePoint(args[name], `argument "${name}"`);
  }
  return C.start({
    A: picked.A ?? seed.A,
    B: picked.B ?? seed.B,
    C: picked.C ?? seed.C,
    X: picked.X ?? seed.X,
  });
}

function readOptions(raw: unknown, label: string, fallback: Options): Options {
  if (raw === undefined) return { ...fallback };
  if (!isPlain(raw)) throw new Error(`${label} options must be an object, got ${JSON.stringify(raw)}`);
  const out: Options = { ...fallback };
  for (const k of Object.keys(raw)) {
    if (!(OPTION_KEYS as readonly string[]).includes(k)) {
      throw new Error(`${label} options has an unknown field "${k}"`);
    }
    if (typeof raw[k] !== "boolean") {
      throw new Error(`${label} options.${k} must be true or false, got ${JSON.stringify(raw[k])}`);
    }
    out[k as keyof Options] = raw[k] as boolean;
  }
  return out;
}

/** Rebuild the page's state from the four movable points Track.state saved. */
function stateFromSaved(C: Core, state: Json): State {
  if (!isPlain(state)) {
    throw new Error(
      `malformed Two Circles By Reflection position: state must be an object with saved A, B, C and X points, got ${JSON.stringify(state)}`,
    );
  }
  const seed = C.start({});
  const picked = {} as Record<PointName, Pt>;
  for (const name of NAMES) {
    if (!(name in state) || state[name] === undefined || state[name] === null) {
      throw new Error(`malformed Two Circles By Reflection position: saved point "${name}" is missing`);
    }
    picked[name] = parsePoint(state[name], `saved "${name}"`);
  }
  const options = readOptions(state.options, "saved", seed.options);
  let explored = false;
  if ("explored" in state && state.explored !== undefined) {
    if (typeof state.explored !== "boolean") {
      throw new Error(
        `malformed Two Circles By Reflection position: saved "explored" must be true or false, got ${JSON.stringify(state.explored)}`,
      );
    }
    explored = state.explored;
  }
  return C.start({
    A: picked.A, B: picked.B, C: picked.C, X: picked.X, options, explored,
  });
}

/** Unsigned angle at v in degrees, or null when a ray has no length. */
function angleDegOrNull(C: Core, v: Pt, p: Pt, q: Pt): number | null {
  if (C.dist(v, p) <= 1e-9 || C.dist(v, q) <= 1e-9) return null;
  return round(degrees(C.angle(v, p, q)));
}

type Reading = ReturnType<typeof reading>;

/** One compute() (plus the core's position()/describe()) shaped for the model. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const corePos = C.position(s);
  const ab = C.dist(s.A, s.B);
  const ac = C.dist(s.A, s.C);
  const bc = C.dist(s.B, s.C);
  const abEqualsAc = Math.abs(ab - ac) <= 1e-9 * Math.max(1, ab, ac);

  const points = g
    ? {
        A: pt(g.A), B: pt(g.B), C: pt(g.C), X: pt(g.X), I: pt(g.I),
        Bi: pt(g.Bi), Bx: pt(g.Bx), Ci: pt(g.Ci), Cx: pt(g.Cx), Bj: pt(g.Bj),
      }
    : {
        A: pt(s.A), B: pt(s.B), C: pt(s.C), X: pt(s.X),
        I: null, Bi: null, Bx: null, Ci: null, Cx: null, Bj: null,
      };

  const invalid = g
    ? null
    : {
        aDistances: {
          toB: round(ab),
          toC: round(ac),
          toX: round(C.dist(s.A, s.X)),
        },
        minDist: C.MIN_DIST,
        pointsWithinMinDistOfA: NAMES.filter(
          (n) => n !== "A" && C.dist(s.A, s[n]) < C.MIN_DIST,
        ),
        triangleCross: sig(C.cross(C.sub(s.B, s.A), C.sub(s.C, s.A))),
        collinear: Math.abs(C.cross(C.sub(s.B, s.A), C.sub(s.C, s.A))) < 1e-9,
      };

  const circlesDefined = !!(g && g.circleB && g.circleC);
  const undefinedCircles = g && !circlesDefined
    ? {
        throughBCiCxDefined: !!g.circleB,
        throughCBiBxDefined: !!g.circleC,
        biBxDistance: sig(C.dist(g.Bi, g.Bx)),
        ciCxDistance: sig(C.dist(g.Ci, g.Cx)),
        biCDistance: sig(C.dist(g.Bi, s.C)),
        ciBDistance: sig(C.dist(g.Ci, s.B)),
        xDistanceToLineAI: sig(C.distanceToLine(s.X, s.A, g.I)),
        xOnLineAI:
          C.distanceToLine(s.X, s.A, g.I) <= 1e-7 * Math.max(1, C.dist(s.A, s.X)),
        abMinusAc: sig(ab - ac),
        abEqualsAc,
      }
    : null;

  const signedFromAXToAI = g ? C.signedAngle(C.sub(s.X, s.A), C.sub(g.I, s.A)) : 0;
  const theta = 2 * signedFromAXToAI;
  const angleABiBx = g ? angleDegOrNull(C, g.Bi, s.A, g.Bx) : null;
  const angleCBiBx = g ? angleDegOrNull(C, g.Bi, s.C, g.Bx) : null;
  const picturedSum =
    angleABiBx !== null && angleCBiBx !== null ? round(angleABiBx + angleCBiBx) : null;
  const denAC = g ? C.dot(C.sub(s.C, s.A), C.sub(s.C, s.A)) : 0;
  const biParameter = g && denAC > 0
    ? round(C.dot(C.sub(g.Bi, s.A), C.sub(s.C, s.A)) / denAC, 9)
    : null;

  const proof = g
    ? {
        twoMirrorsMakeRotation: {
          signedAngleFromAXToAIDegrees: round(degrees(signedFromAXToAI)),
          rotationDegrees: round(degrees(theta)),
          rotateBxToBiDistance: sig(C.dist(C.rotate(g.Bx, s.A, theta), g.Bi)),
          rotateCxToCiDistance: sig(C.dist(C.rotate(g.Cx, s.A, theta), g.Ci)),
        },
        baseAnglesAtADegrees: {
          ABiBx: angleDegOrNull(C, s.A, g.Bi, g.Bx),
          ACiCx: angleDegOrNull(C, s.A, g.Ci, g.Cx),
        },
        reflectionInAX: {
          BtoBxDistance: sig(C.dist(C.reflect(s.B, s.A, s.X), g.Bx)),
          CxToCDistance: sig(C.dist(C.reflect(g.Cx, s.A, s.X), s.C)),
          BjToBiDistance: sig(C.dist(C.reflect(g.Bj, s.A, s.X), g.Bi)),
          circleCBiBxCentreToCircleBCiCxCentreDistance:
            g.circleB && g.circleC
              ? sig(C.dist(C.reflect(g.circleC.center, s.A, s.X), g.circleB.center))
              : null,
        },
        cyclicBj: {
          bjOnCircleBCiCx: !!g.circleB,
          bjRadiusResidual: g.circleB
            ? sig(C.dist(g.Bj, g.circleB.center) - g.circleB.radius)
            : null,
          angleAtCiSubtendingBCxDegrees: angleDegOrNull(C, g.Ci, s.B, g.Cx),
          angleAtBjSubtendingBCxDegrees: angleDegOrNull(C, g.Bj, s.B, g.Cx),
        },
      }
    : null;
  const cyclicSum =
    proof && proof.cyclicBj.angleAtCiSubtendingBCxDegrees !== null &&
    proof.cyclicBj.angleAtBjSubtendingBCxDegrees !== null
      ? round(
          proof.cyclicBj.angleAtCiSubtendingBCxDegrees +
          proof.cyclicBj.angleAtBjSubtendingBCxDegrees,
        )
      : null;

  const checks = g
    ? {
        incenterDistancesToSides: {
          AB: round(C.distanceToLine(g.I, s.A, s.B)),
          BC: round(C.distanceToLine(g.I, s.B, s.C)),
          CA: round(C.distanceToLine(g.I, s.C, s.A)),
        },
        biOnLineACDistance: sig(C.distanceToLine(g.Bi, s.A, s.C)),
        ciOnLineABDistance: sig(C.distanceToLine(g.Ci, s.A, s.B)),
        distancesFromADifferences: {
          ABiMinusAB: sig(C.dist(s.A, g.Bi) - ab),
          ABxMinusAB: sig(C.dist(s.A, g.Bx) - ab),
          ACiMinusAC: sig(C.dist(s.A, g.Ci) - ac),
          ACxMinusAC: sig(C.dist(s.A, g.Cx) - ac),
        },
        bjOnCircleBCiCxRadiusResidual: proof?.cyclicBj.bjRadiusResidual ?? null,
        reflectBjInAXToBiDistance: proof?.reflectionInAX.BjToBiDistance ?? null,
        reflectCircleCBiBxCentreInAXToCircleBCiCxCentreDistance:
          proof?.reflectionInAX.circleCBiBxCentreToCircleBCiCxCentreDistance ?? null,
      }
    : null;

  return {
    kind: "demo" as const,
    valid: !!g,
    constructionDefined: !!g,
    circlesDefined,
    points,
    mirrorLines: {
      AI: g ? { from: pt(s.A), to: pt(g.I) } : null,
      AX: { from: pt(s.A), to: pt(s.X) },
    },
    bisectorFeet: g ? { La: pt(g.La), Lb: pt(g.Lb), Lc: pt(g.Lc) } : null,
    sideLengths: { AB: round(ab), AC: round(ac), BC: round(bc) },
    distancesFromA: g
      ? {
          B: round(ab), Bi: round(C.dist(s.A, g.Bi)), Bx: round(C.dist(s.A, g.Bx)),
          C: round(ac), Ci: round(C.dist(s.A, g.Ci)), Cx: round(C.dist(s.A, g.Cx)),
        }
      : null,
    circles: {
      throughBCiCx: circleOut(g?.circleB),
      throughCBiBx: circleOut(g?.circleC),
    },
    radii: {
      throughBCiCx: g?.circleB ? round(g.circleB.radius) : null,
      throughCBiBx: g?.circleC ? round(g.circleC.radius) : null,
      difference:
        g?.circleB && g?.circleC ? sig(g.circleB.radius - g.circleC.radius) : null,
      congruent: corePos.congruent,
    },
    bigCircles: g
      ? {
          centredAtAThroughBReflections: circleOut(g.bigCircleB),
          centredAtAThroughCReflections: circleOut(g.bigCircleC),
        }
      : null,
    checks,
    proof: proof
      ? {
          ...proof,
          cyclicBj: {
            ...proof.cyclicBj,
            subtendingAnglesSumDegrees: cyclicSum,
            subtendingAnglesSumMinus180: cyclicSum === null ? null : sig(cyclicSum - 180),
          },
          baseAnglesAtADegrees: {
            ...proof.baseAnglesAtADegrees,
            difference:
              proof.baseAnglesAtADegrees.ABiBx !== null &&
              proof.baseAnglesAtADegrees.ACiCx !== null
                ? sig(proof.baseAnglesAtADegrees.ABiBx - proof.baseAnglesAtADegrees.ACiCx)
                : null,
          },
        }
      : null,
    picturedCase: g
      ? {
          relation: abEqualsAc ? "AB = AC" : ab < ac ? "AB < AC" : "AB > AC",
          abMinusAc: sig(ab - ac),
          biParameterAlongAC: biParameter,
          biBetweenAAndC:
            biParameter !== null && biParameter > 1e-9 && biParameter < 1 - 1e-9,
          biBeyondC: biParameter !== null && biParameter > 1 + 1e-9,
          angleABiCdegrees: angleDegOrNull(C, g.Bi, s.A, s.C),
          angleABiBxDegrees: angleABiBx,
          angleCBiBxDegrees: angleCBiBx,
          picturedSumDegrees: picturedSum,
          picturedSumMinus180: picturedSum === null ? null : sig(picturedSum - 180),
          picturedSumIs180: picturedSum === null ? null : Math.abs(picturedSum - 180) <= 1e-6,
        }
      : null,
    invalidReason: invalid,
    undefinedCircles,
    describe: C.describe(s),
    result: C.result(s),
  };
}

function mainNote(r: Reading): string {
  if (!r.valid) {
    const inv = r.invalidReason;
    return (
      `The core returns no construction here: A is ${inv?.aDistances.toB} from B, ` +
      `${inv?.aDistances.toC} from C and ${inv?.aDistances.toX} from X, and the signed cross product ` +
      `(B-A) x (C-A) is ${inv?.triangleCross}. ` +
      (inv && inv.pointsWithinMinDistOfA.length > 0
        ? `A is within the applet's ${inv.minDist}-unit guard of ${inv.pointsWithinMinDistOfA.join(", ")}. `
        : inv?.collinear
          ? "A, B and C are collinear, so there is no triangle and no incenter. "
          : "") +
      `${r.describe} ` + NO_GAME
    );
  }
  if (!r.circlesDefined) {
    const u = r.undefinedCircles;
    const why = u?.xOnLineAI
      ? `X lies on line AI (distance ${u.xDistanceToLineAI} from that line), so Bi = Bx ` +
        `(distance ${u.biBxDistance}) and Ci = Cx (distance ${u.ciCxDistance}): each named triple has only two distinct points. `
      : u?.abEqualsAc
        ? `AB = AC (${r.sideLengths.AB}), so Bi lands on C (distance ${u.biCDistance}) and Ci lands on B ` +
          `(distance ${u.ciBDistance}): each named triple repeats a point, even though X is off line AI. `
        : `At least one named triple is repeated or collinear (Bi-Bx distance ${u?.biBxDistance}, ` +
          `Ci-Cx distance ${u?.ciCxDistance}, Bi-C distance ${u?.biCDistance}, Ci-B distance ${u?.ciBDistance}), so the core returns no circle for it. `;
    const hint = u?.abEqualsAc && !u.xOnLineAI
      ? "Move B or C so that AB and AC differ. "
      : `${r.describe} `;
    return (
      `The reflections are defined -- I = (${r.points.I?.x}, ${r.points.I?.y}), Bi, Bx, Ci, Cx and Bj are reported -- ` +
      `but the two circles are not both defined. ${why}` +
      hint + NO_GAME
    );
  }
  return (
    `Reflecting B in AI gives Bi on line AC and reflecting C in AI gives Ci on line AB; reflecting in AX gives Bx and Cx, ` +
    `all at the same distance from A as B or C (see distancesFromA). The core measures circle (B, Ci, Cx) with radius ` +
    `${r.radii.throughBCiCx} and centre (${r.circles.throughBCiCx?.center?.x}, ${r.circles.throughBCiCx?.center?.y}), and circle ` +
    `(C, Bi, Bx) with radius ${r.radii.throughCBiBx} and centre (${r.circles.throughCBiBx?.center?.x}, ` +
    `${r.circles.throughCBiBx?.center?.y}); their difference is ${r.radii.difference}, so they are congruent. ` +
    `Bj, the reflection of Bi in AX, lies on the first circle (radius residual ${r.checks?.bjOnCircleBCiCxRadiusResidual}), ` +
    `and reflecting the second circle's centre in AX lands on the first circle's centre (distance ` +
    `${r.checks?.reflectCircleCBiBxCentreInAXToCircleBCiCxCentreDistance}), which is why reflection in AX carries one circle onto the other. ` +
    NO_GAME
  );
}

function proofNote(r: Reading): string {
  if (!r.valid || !r.proof) return mainNote(r);
  const p = r.proof;
  const pic = r.picturedCase;
  const cyclic = p.cyclicBj.subtendingAnglesSumDegrees !== null
    ? `The angles subtending BCx at Ci and at Bj are ${p.cyclicBj.angleAtCiSubtendingBCxDegrees} and ` +
      `${p.cyclicBj.angleAtBjSubtendingBCxDegrees} degrees, summing to ${p.cyclicBj.subtendingAnglesSumDegrees} ` +
      `(minus 180: ${p.cyclicBj.subtendingAnglesSumMinus180}), so B, Ci, Cx and Bj are concyclic and Bj lies on circle ` +
      `(B, Ci, Cx) with radius residual ${p.cyclicBj.bjRadiusResidual}. `
    : r.circlesDefined
      ? ""
      : "Bj cannot be tested against circle (B, Ci, Cx) here because that circle is not defined. ";
  const pictured = !pic
    ? ""
    : pic.relation === "AB = AC"
      ? `Here AB = AC, so Bi = C: the angles at Bi in the printed step are undefined in the core's reading ` +
        `(Bi along AC parameter ${pic.biParameterAlongAC}), and the two named circles collapse for that reason. `
      : `Pictured case (${pic.relation}, AB - AC = ${pic.abMinusAc}): Bi is at parameter ` +
        `${pic.biParameterAlongAC} along AC, between A and C = ${pic.biBetweenAAndC}, beyond C = ${pic.biBeyondC}. ` +
        `The printed unsigned sum angle(ABiBx) + angle(CBiBx) = ${pic.picturedSumDegrees} degrees ` +
        `(minus 180: ${pic.picturedSumMinus180}; is 180: ${pic.picturedSumIs180}). ` +
        (pic.relation === "AB > AC"
          ? "That printed 180-degree step fails when AB > AC, yet the circles stay congruent: the directed-angle/cyclic Bj argument above is the one that holds in every defined position. "
          : "That is the position the original page pictures; the Bj argument is the one that also survives when AB > AC. ");
  return (
    `Reflecting in AX and then in AI is a rotation about A through twice the signed angle from AX to AI: ` +
    `that angle is ${p.twoMirrorsMakeRotation.signedAngleFromAXToAIDegrees} degrees, so the rotation is ` +
    `${p.twoMirrorsMakeRotation.rotationDegrees} degrees. Rotating Bx and Cx by it lands on Bi and Ci ` +
    `(distance errors ${p.twoMirrorsMakeRotation.rotateBxToBiDistance} and ${p.twoMirrorsMakeRotation.rotateCxToCiDistance}). ` +
    `The base angles at A are angle(ABiBx) = ${p.baseAnglesAtADegrees.ABiBx} and angle(ACiCx) = ` +
    `${p.baseAnglesAtADegrees.ACiCx} degrees (difference ${p.baseAnglesAtADegrees.difference}). ` +
    `Reflecting in AX sends B to Bx (error ${p.reflectionInAX.BtoBxDistance}), Cx to C (error ` +
    `${p.reflectionInAX.CxToCDistance}) and Bj to Bi (error ${p.reflectionInAX.BjToBiDistance}), so triangle ` +
    `B-Cx-Bj reflects onto Bx-C-Bi and, when defined, circle (C, Bi, Bx) reflects onto circle (B, Ci, Cx) ` +
    `(centre distance ${p.reflectionInAX.circleCBiBxCentreToCircleBCiCxCentreDistance}). ` +
    cyclic + pictured + NO_GAME
  );
}

export function actions(): GameActions {
  return {
    congruent_circles: {
      describe:
        "For points A, B, C and X on the page's 400 x 300 board (each [x, y] or { x, y }, y down, omitted points keep the opening picture), run the real core and report the incenter I, the reflections Bi, Bx, Ci, Cx and Bj, both circumcircles (B, Ci, Cx) and (C, Bi, Bx) with centres and radii, their difference and congruence, the distances from A, and why Bj on the first circle makes reflection in AX carry one circle to the other. When no construction or no circle is defined it reports the measured reason (A's guard distances, collinearity, X on AI, or AB = AC) instead of inventing a radius.",
      args: '{"A":[160,100],"B":[130,200],"C":[300,200],"X":[270,230]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return { ...r, options: s.options, note: mainNote(r) };
      },
    },

    reflection_proof: {
      describe:
        "For the same A, B, C and X arguments as congruent_circles, check the proof steps with the real core: two reflections in AI and AX compose to the rotation about A through twice the signed angle from AX to AI (sending Bx to Bi and Cx to Ci), the base angles at A match, reflection in AX sends B, Cx, Bj to Bx, C, Bi, Bj lies on circle (B, Ci, Cx), and the pictured unsigned 180-degree step is reported separately because it holds only when AB < AC (when AB > AC or AB = AC it says so, with Bi's parameter along AC).",
      args: '{"A":[160,100],"B":[130,200],"C":[300,200],"X":[270,230]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return {
          valid: r.valid,
          constructionDefined: r.constructionDefined,
          circlesDefined: r.circlesDefined,
          points: r.points,
          sideLengths: r.sideLengths,
          radii: r.radii,
          proof: r.proof,
          picturedCase: r.picturedCase,
          invalidReason: r.invalidReason,
          undefinedCircles: r.undefinedCircles,
          describe: r.describe,
          result: r.result,
          note: proofNote(r),
        };
      },
    },
  };
}

/** Compare the derived fields the page saved, when present, with a fresh core position. */
function savedDerivedMatchesCore(C: Core, src: Json, expected: SavedPosition): boolean | null {
  let counted = false;
  let ok = true;
  const closePt = (p: Pt, q: Pt) => C.dist(p, q) <= 1e-6 * Math.max(1, C.dist(p, q));
  const cmpPt = (raw: unknown, exp: Pt | null) => {
    if (raw === undefined) return;
    counted = true;
    if (exp === null) {
      if (raw !== null) ok = false;
      return;
    }
    let got: Pt;
    try {
      got = parsePoint(raw, "saved derived point");
    } catch {
      ok = false;
      return;
    }
    if (!closePt(got, exp)) ok = false;
  };
  cmpPt(src.I, expected.I);
  cmpPt(src.Bi, expected.Bi);
  cmpPt(src.Bx, expected.Bx);
  cmpPt(src.Ci, expected.Ci);
  cmpPt(src.Cx, expected.Cx);
  cmpPt(src.Bj, expected.Bj);
  const cmpCircle = (raw: unknown, exp: Circle | null) => {
    if (raw === undefined) return;
    counted = true;
    if (exp === null) {
      if (raw !== null) ok = false;
      return;
    }
    if (!isPlain(raw) || !("center" in raw) || !("radius" in raw)) {
      ok = false;
      return;
    }
    try {
      const centre = parsePoint(raw.center, "saved circle centre");
      const radius = Number(raw.radius);
      if (!Number.isFinite(radius) || !closePt(centre, exp.center)) ok = false;
      else if (Math.abs(radius - exp.radius) > 1e-6 * Math.max(1, exp.radius)) ok = false;
    } catch {
      ok = false;
    }
  };
  cmpCircle(src.circleB, expected.circleB);
  cmpCircle(src.circleC, expected.circleC);
  for (const [key, exp] of [["radiusB", expected.radiusB], ["radiusC", expected.radiusC]] as const) {
    if (src[key] === undefined) continue;
    counted = true;
    const got = Number(src[key]);
    if (exp === null) {
      if (src[key] !== null) ok = false;
    } else if (!Number.isFinite(got) || Math.abs(got - exp) > 1e-6 * Math.max(1, exp)) {
      ok = false;
    }
  }
  if (src.congruent !== undefined) {
    counted = true;
    if (src.congruent !== expected.congruent) ok = false;
  }
  return counted ? ok : null;
}

/**
 * Echo the saved fields, then rebuild A, B, C, X (and the display options)
 * with the same core and re-measure the whole construction. A wrong
 * stateVersion, a missing/non-numeric movable point, or a malformed
 * options/explored field is a clear Error; a position whose construction
 * or circles are undefined is reported, with the measured reason.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Circles By Reflection state version ${stateVersion}`);
  }
  const C = core();
  const s = stateFromSaved(C, state);
  const r = reading(C, s);
  const matches = savedDerivedMatchesCore(C, state, C.position(s));
  const saved = { A: pt(s.A), B: pt(s.B), C: pt(s.C), X: pt(s.X) };
  return {
    ...state,
    stateVersion,
    kind: "demo",
    saved,
    savedDerivedMatchesCore: matches,
    valid: r.valid,
    constructionDefined: r.constructionDefined,
    circlesDefined: r.circlesDefined,
    congruent: r.radii.congruent,
    radii: r.radii,
    points: r.points,
    mirrorLines: r.mirrorLines,
    bisectorFeet: r.bisectorFeet,
    sideLengths: r.sideLengths,
    distancesFromA: r.distancesFromA,
    circles: r.circles,
    bigCircles: r.bigCircles,
    checks: r.checks,
    proof: r.proof,
    picturedCase: r.picturedCase,
    invalidReason: r.invalidReason,
    undefinedCircles: r.undefinedCircles,
    describe: r.describe,
    result: r.result,
    note:
      `Track.state saved the movable A, B, C and X plus the derived points, both circles, radii, congruent flag, ` +
      `options and explored (see the echoed fields); only A, B, C, X, options and explored are rebuilt here, and the ` +
      `derived fields were compared with the core's fresh position (savedDerivedMatchesCore = ${matches}, null when none was saved). ` +
      mainNote(r),
  };
}
