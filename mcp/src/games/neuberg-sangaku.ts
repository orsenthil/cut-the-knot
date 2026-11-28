/*
 * run_game_logic actions and saved-position reader for Neuberg Sangaku.
 *
 * Start with a triangle ABC, its incircle (radius r), circumcircle (radius R)
 * and three excircles (radii ra, rb, rc). For each pair of excircles the applet
 * draws the external tangent on the far side of the triangle — the "fourth
 * tangent" — and the three chosen lines enclose a new triangle A'B'C'. The
 * 1896 sangaku says its incenter is the circumcenter of the excentres, and
 *
 *     r' = 2R + r = (r + ra + rb + rc) / 2,
 *
 * the second equality coming from the exradius identity ra + rb + rc = 4R + r.
 *
 * The page adds a caveat the tablet leaves out: that circle is the INCIRCLE of
 * A'B'C' only while ABC is acute. For an obtuse ABC the circle of radius 2R + r
 * about the excentres' circumcenter still touches all three fourth tangents,
 * but it is an EXCIRCLE of A'B'C' — the true incenter lies elsewhere and the
 * new inradius is smaller. At the equilateral opening position the three
 * excircles are equal and no fourth tangent exists; a right triangle makes two
 * of the lines parallel. The core refuses both.
 *
 * Every number below is measured by the real core
 * (neuberg-sangaku/neuberg-sangaku-core.js, copied into src/generated/cores/
 * at build time). Coordinates are the page's 400 x 300 board units, y down.
 * This is a demonstration: there is no win or loss. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Line = { p: Pt; q: Pt };
type State = { A: Pt; B: Pt; C: Pt; options: { names: boolean } };
type Geometry = {
  valid: boolean;
  A: Pt; B: Pt; C: Pt;
  I: Pt; O: Pt; J: Pt[];
  excenters: Pt[];
  incircle: Circle;
  circumcircle: Circle;
  excircles: Circle[];
  tangents: Array<Line | null>;
  Ap: Pt; Bp: Pt; Cp: Pt;
  inner: Circle;
  outer: Circle;
  feet: Pt[];
};
type Claims = {
  valid: boolean;
  acute: boolean;
  inside: boolean;
  gap: number;
  radius: number;
  twoRPlusR: number;
  halfSum: number;
  tangentDistances: number[];
  tangentError: number;
  centersCoincide: number;
  firstEquality: number;
  secondEquality: number;
  exradiusIdentity: number;
};
interface Core {
  VIEW: { width: number; height: number };
  EDGE: number;
  start(options?: Json): State;
  legalMoves(s: State): string[];
  moveVertex(s: State, name: string, p: Pt): State;
  setOption(s: State, name: string, value: boolean): State;
  result(s: State): null;
  geometry(s: State): Geometry;
  claims(s: State): Claims;
  dist(p: Pt, q: Pt): number;
  lineDistance(p: Pt, u: Pt, v: Pt): number;
  cross(p: Pt, q: Pt): number;
  orient(p: Pt, q: Pt, r: Pt): number;
  insideTriangle(p: Pt, u: Pt, v: Pt, w: Pt): boolean;
}

const core = (): Core => cores["neuberg-sangaku"].NeubergSangakuCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
/** Keep the sign and size of a near-zero residual rather than printing 0. */
const sig = (v: number): number =>
  !Number.isFinite(v) ? NaN
    : v !== 0 && Math.abs(v) < 1e-4 ? Number(v.toExponential(2))
      : round(v, 9);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const circ = (c: Circle | null | undefined): { center: Pt; radius: number } | null =>
  c && pt(c.center) ? { center: pt(c.center) as Pt, radius: round(c.radius) } : null;
const small = (v: number, tol = 1e-7): boolean => Number.isFinite(v) && Math.abs(v) <= tol;
const close = (a: number, b: number, scale = 1): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= 1e-7 * Math.max(1, scale, Math.abs(a), Math.abs(b));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* The acute triangle the live page saved in porting/live-fixtures/. */
const FIXTURE: Json = {
  A: [228.09698831278217, 159.56708580912724],
  B: [180.16616649271913, 165.21903572521802],
  C: [196.7368451944987, 125.21387846565474],
  names: true,
};
const EXAMPLE_ARGS = JSON.stringify(FIXTURE);
/** A scalene obtuse triangle (angle A obtuse), for the excircle clarification. */
const OBTUSE_ARGS = '{"A":[150,160],"B":[30,270],"C":[370,270]}';

/** A board point as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isPlain(raw)) {
    x = Number(raw.x); y = Number(raw.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function flag(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`"${label}" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** A real core state; supplied corners are applied as the page applies drags. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with A, B and C points");
  const options = isPlain(args.options) ? args.options : {};
  const names = flag(args.names !== undefined ? args.names : options.names, "names", true);
  let s = C.setOption(C.start(), "names", names);
  for (const name of ["A", "B", "C"] as const) {
    s = C.moveVertex(s, name, readPoint(args[name], name, s[name]));
  }
  return s;
}

/** The applet draws nothing when the fourth tangents do not exist. */
function drawing(C: Core, s: State): { g: Geometry; cl: Claims } {
  const g = C.geometry(s);
  const cl = C.claims(s);
  if (!g.valid || !cl.valid) {
    throw new Error(
      "A, B and C must be three distinct, non-collinear corners with three different exradii. " +
      "The core draws no fourth tangent for the equilateral opening triangle (equal exradii) " +
      "or for a right triangle (parallel tangents); try the acute example A [228, 160], " +
      "B [180, 165], C [197, 125].",
    );
  }
  return { g, cl };
}

/** Everything the real core constructs, in plain JSON. */
function reading(C: Core, s: State, g: Geometry, cl: Claims) {
  const r = g.incircle.radius;
  const R = g.circumcircle.radius;
  const ex = g.excircles.map((e) => e.radius); // [ra, rb, rc]
  const rPrime = g.inner.radius;               // inradius of A'B'C'
  const tangentRadius = cl.twoRPlusR;          // 2R + r, radius about the excentres' circumcenter
  const scale = Math.max(1, R);
  const sides = [C.dist(g.B, g.C), C.dist(g.C, g.A), C.dist(g.A, g.B)]; // a, b, c
  const role = cl.acute && small(cl.firstEquality) && small(cl.centersCoincide)
    ? "incircle of A'B'C'"
    : "excircle of A'B'C'";

  return {
    valid: true,
    board: { width: C.VIEW.width, height: C.VIEW.height, edge: C.EDGE },
    options: { names: s.options.names },
    triangle: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    sides: { a_BC: round(sides[0]), b_CA: round(sides[1]), c_AB: round(sides[2]) },
    circles: {
      incircle: circ(g.incircle),
      circumcircle: circ(g.circumcircle),
      excircles: ["a", "b", "c"].map((opposite, i) => ({
        opposite, center: pt(g.excircles[i].center), radius: round(ex[i]),
      })),
    },
    fourthTangents: ["ex_a & ex_b", "ex_b & ex_c", "ex_c & ex_a"].map((pair, i) => ({
      pair, p: pt(g.tangents[i]?.p), q: pt(g.tangents[i]?.q),
    })),
    newTriangle: {
      Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp),
      incenter: pt(g.inner.center), inradius: round(rPrime),
    },
    radii: {
      r: round(r), R: round(R),
      exradii: { r_a: round(ex[0]), r_b: round(ex[1]), r_c: round(ex[2]) },
      rPrime: round(rPrime),
      tangentRadius: round(tangentRadius),
      halfSum: round(cl.halfSum),
    },
    identities: {
      exradiusSum: {
        statement: "r_a + r_b + r_c = 4R + r",
        sum: round(ex[0] + ex[1] + ex[2]), fourRPlusR: round(4 * R + r),
        residual: sig(cl.exradiusIdentity), holds: small(cl.exradiusIdentity),
      },
      byCircumradius: {
        statement: "r' = 2R + r",
        value: round(tangentRadius), newInradius: round(rPrime),
        residual: sig(cl.firstEquality), holds: small(cl.firstEquality),
      },
      byExradii: {
        statement: "r' = (r + r_a + r_b + r_c) / 2",
        value: round(cl.halfSum), newInradius: round(rPrime),
        residual: sig(cl.secondEquality), holds: small(cl.secondEquality),
      },
      twoFormsAgree: close(tangentRadius, cl.halfSum, scale),
    },
    acuteObtuse: {
      acute: cl.acute,
      kind: cl.acute ? "acute" : "obtuse-or-right",
      circleRole: role,
      circleAtExcenterCircumcenter: {
        center: pt(g.outer.center), radiusAboutExcentres: round(g.outer.radius),
        radiusToTangents: round(tangentRadius),
        note: "radiusAboutExcentres is 2R (the excentral triangle's circumradius); the circle tangent to all three fourth tangents has radius 2R + r.",
      },
      excentersCircumcenter: pt(g.outer.center),
      newIncenter: pt(g.inner.center),
      centerGap: round(cl.gap),
      centersCoincide: small(cl.centersCoincide),
      excenterCircleInsideNewTriangle: cl.inside,
      tangentDistances: cl.tangentDistances.map((v) => round(v)),
      tangentError: sig(cl.tangentError),
      touchesAllFourthTangents: small(cl.tangentError),
      newInradius: round(rPrime),
    },
  };
}

export function actions(): GameActions {
  return {
    sangaku_radii: {
      describe:
        "Given triangle corners A, B, C on the page's 400 x 300 board (each [x, y] or { x, y }; omit them for the acute triangle the live page saved), run the real Neuberg Sangaku core. It constructs the fourth tangents to the three excircle pairs and the new triangle A'B'C', measures r, R, ra, rb, rc and r', and checks r' = 2R + r = (r + ra + rb + rc)/2 together with ra + rb + rc = 4R + r. It also says whether the circle of radius 2R + r about the excentres' circumcenter is the new incircle (acute ABC) or an excircle (obtuse ABC). The corners must be finite and form a scalene, non-collinear triangle.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        const { g, cl } = drawing(C, s);
        const m = reading(C, s, g, cl);
        return {
          ...m,
          note:
            `The core measures r = ${m.radii.r}, R = ${m.radii.R}, exradii ` +
            `(${m.radii.exradii.r_a}, ${m.radii.exradii.r_b}, ${m.radii.exradii.r_c}) and r' = ${m.radii.rPrime}. ` +
            `2R + r = ${m.radii.tangentRadius} and (r + ra + rb + rc)/2 = ${m.radii.halfSum}, with residuals ` +
            `${m.identities.byCircumradius.residual} and ${m.identities.byExradii.residual} (the exradius-sum residual is ${m.identities.exradiusSum.residual}). ` +
            `ABC is ${m.acuteObtuse.kind}, so the radius-${m.radii.tangentRadius} circle at the excentres' circumcenter is ` +
            `the ${m.acuteObtuse.circleRole}; the two centres are ${m.acuteObtuse.centerGap} apart. ` +
            "This is a demonstration, so there is no win or loss.",
        };
      },
    },

    acute_vs_obtuse: {
      describe:
        "Give a scalene triangle A, B, C (same point format as sangaku_radii; the example has an obtuse angle at A) and run the real core to see the page's caveat: the circle of radius 2R + r about the excentres' circumcenter touches all three fourth tangents, but for an obtuse triangle it is an excircle of A'B'C', not its incircle. It reports the longest-side test, the true incenter and inradius of A'B'C', the gap between the two centres and the radius-identity residuals, and contrasts them with the same core's reading of the saved acute triangle, where the centres merge and r' = 2R + r.",
      args: OBTUSE_ARGS,
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        const { g, cl } = drawing(C, s);
        const m = reading(C, s, g, cl);
        const acuteState = stateFromArgs(C, FIXTURE);
        const acuteDrawn = drawing(C, acuteState);
        const acute = reading(C, acuteState, acuteDrawn.g, acuteDrawn.cl);
        const lens = [m.sides.a_BC, m.sides.b_CA, m.sides.c_AB].sort((p, q) => p - q);
        return {
          triangle: m.triangle,
          sides: m.sides,
          longestSideTest: {
            longest: round(lens[2]),
            squared: round(lens[2] ** 2),
            sumOfOtherSquares: round(lens[0] ** 2 + lens[1] ** 2),
            acute: cl.acute,
          },
          fourthTangentCircle: {
            center: m.acuteObtuse.excentersCircumcenter,
            radius: m.radii.tangentRadius,
            distancesToTangents: m.acuteObtuse.tangentDistances,
            touchesAllTangents: m.acuteObtuse.touchesAllFourthTangents,
            role: m.acuteObtuse.circleRole,
          },
          newTriangle: m.newTriangle,
          centers: {
            excentersCircumcenter: m.acuteObtuse.excentersCircumcenter,
            newIncenter: m.acuteObtuse.newIncenter,
            gap: m.acuteObtuse.centerGap,
            coincide: m.acuteObtuse.centersCoincide,
          },
          radiusChecks: m.identities,
          acuteReference: {
            triangle: acute.triangle,
            r: acute.radii.r, R: acute.radii.R,
            rPrime: acute.radii.rPrime,
            twoRPlusR: acute.radii.tangentRadius,
            halfSum: acute.radii.halfSum,
            centerGap: acute.acuteObtuse.centerGap,
            circleRole: acute.acuteObtuse.circleRole,
            radiusEqualityHolds: acute.identities.byCircumradius.holds,
          },
          note:
            `Here the longest side squared is ${round(lens[2] ** 2)} against ${round(lens[0] ** 2 + lens[1] ** 2)} for the other two, so ABC is ${m.acuteObtuse.kind}. ` +
            `The circle about the excentres' circumcenter has radius 2R + r = ${m.radii.tangentRadius} and its distance to each fourth tangent is ` +
            `${m.acuteObtuse.tangentDistances.join(", ")} (error ${m.acuteObtuse.tangentError}), yet it is the ${m.acuteObtuse.circleRole}: ` +
            `the real incenter of A'B'C' is ${m.acuteObtuse.newIncenter ? JSON.stringify(m.acuteObtuse.newIncenter) : "undefined"}, ` +
            `${m.acuteObtuse.centerGap} away, and the new inradius is ${m.acuteObtuse.newInradius} rather than ${m.radii.tangentRadius} ` +
            `(relative residual ${m.identities.byCircumradius.residual}). ` +
            `On the saved acute triangle the same core gives r' = ${acute.radii.rPrime} = 2R + r = ${acute.radii.tangentRadius}, ` +
            `the centres coincide to ${acute.acuteObtuse.centerGap}, and the circle is the ${acute.acuteObtuse.circleRole}.`,
        };
      },
    },
  };
}

/** Echo Track.state's saved fields and re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Neuberg Sangaku state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Neuberg Sangaku position must be an object");

  const C = core();
  let s: State;
  let savedReadable = true;
  let problem: string | null = null;
  try {
    s = stateFromArgs(C, state);
  } catch (err) {
    savedReadable = false;
    problem = err instanceof Error ? err.message : String(err);
    s = stateFromArgs(C, FIXTURE);
  }
  const saved = {
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    options: { names: s.options.names },
  };
  const common = {
    ...state,
    stateVersion,
    saved,
    savedReadable,
    result: C.result(s), // a demonstration: always null
    isIllustration: true,
  };

  const g = C.geometry(s);
  const cl = C.claims(s);
  if (!g.valid || !cl.valid) {
    return {
      ...common,
      valid: false,
      drawingPossible: false,
      problem: problem ?? "these corners give no fourth tangent (equal exradii or parallel tangents)",
      note:
        (!savedReadable
          ? "Some saved fields could not be read, so the core's acute example was used. "
          : "Track.state saved the three draggable corners and the 'names' switch, but those corners are flat or give no fourth tangent. ") +
        "This is a demonstration, so there is no win or loss.",
    };
  }

  const m = reading(C, s, g, cl);
  return {
    ...common,
    valid: true,
    drawingPossible: true,
    triangle: m.triangle,
    r: m.radii.r,
    R: m.radii.R,
    rPrime: m.radii.rPrime,
    twoRPlusR: m.radii.tangentRadius,
    halfSum: m.radii.halfSum,
    acute: cl.acute,
    circleRole: m.acuteObtuse.circleRole,
    reading: m,
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below comes from the acute triangle the live page saved. "
        : "Track.state saved the three draggable corners A, B, C and the 'names' switch; the core rebuilds the excircles, their fourth tangents, A'B'C' and its two circles from them. ") +
      `r = ${m.radii.r}, R = ${m.radii.R}, r' = ${m.radii.rPrime}, while 2R + r = ${m.radii.tangentRadius} and ` +
      `(r + ra + rb + rc)/2 = ${m.radii.halfSum} (residuals ${m.identities.byCircumradius.residual} and ${m.identities.byExradii.residual}). ` +
      `ABC is ${m.acuteObtuse.kind}, so the radius-2R+r circle at the excentres' circumcenter is the ${m.acuteObtuse.circleRole}; ` +
      "this is a demonstration, so there is no win or loss.",
  };
}
