/*
 * run_game_logic actions and saved-position reader for Ellipse Descrates.
 *
 * Descartes' picture of a point P = (a cos t, b sin t), measured from the
 * centre O of an ellipse with half-axes a and b: A = (a cos t, a sin t)
 * lies on the major auxiliary circle of radius a, B = (b cos t, b sin t)
 * on the minor circle of radius b, and P simply borrows its x-coordinate
 * from A and its y-coordinate from B. Their midpoint M is the circumcentre
 * of the right-angled triangle ABP, with OM = (a + b) / 2 and
 * MP = |a - b| / 2. Turning A and B by a quarter turn about O and mixing
 * coordinates again gives Q = (-a sin t, b cos t), the point a quarter
 * turn further round the parameter, so PP' and QQ' are conjugate diameters.
 *
 * Every number below comes from the real core
 * (ellipse-descrates/ellipse-descrates-core.js), copied into
 * src/generated/cores/ at build time. In the core's naming Pb is A, Ps is
 * B, Qb is A' and Qs is B'. See _shared.ts for the module shape.
 * Coordinates are board units in the page's 400 x 300 viewBox.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Ellipse = { center: Pt; inf: Pt; A: number; B: number };
type Circle = { center: Pt; radius: number };
type State = {
  view: { width: number; height: number };
  V: Pt[]; P: Pt; names: boolean; conjugate: boolean; explored: boolean;
};
type Geometry = {
  ellipse: Ellipse; P: Pt;
  Pb: Pt | null; Ps: Pt | null; M: Pt | null;
  Qb: Pt | null; Qs: Pt | null; Q: Pt | null; Pp: Pt | null; Qp: Pt | null;
  bigCircle: Circle; smallCircle: Circle;
};
type Claims = {
  t: number; a: number; b: number; argM: number; argMP: number;
  fromComponents: boolean; aOnMajor: boolean; bOnMinor: boolean;
  pOnEllipse: boolean; rightAtP: boolean; mMidpoint: boolean;
  circumcentre: boolean; oa: boolean; ob: boolean; om: boolean; mp: boolean;
  angleClaim: boolean; complexFormula: boolean; touchAtVertices: boolean;
  qFromComponents: boolean; qpFormula: boolean; qParamShift: boolean;
  oaPerpOap: boolean; obPerpObp: boolean; qOnEllipse: boolean;
  qbOnMajor: boolean; qsOnMinor: boolean; antipodes: boolean;
  diametersDot: number; diametersPerpendicular: boolean;
  perpendicularCharacterised: boolean; apollonius1: boolean;
  geometry: Geometry;
};

interface EllipseDescratesCoreApi {
  EPS: number;
  START_ANGLE: number;
  start(options?: {
    width?: number; height?: number; V?: Pt[]; P?: Pt;
    names?: boolean; conjugate?: boolean; explored?: boolean;
  }): State;
  ellipseFrom(V: Pt[]): Ellipse;
  pointAt(e: Ellipse, t: number): Pt;
  compute(state: State): Geometry;
  claims(state: State): Claims;
  allClaims(c: Claims): boolean;
  describe(state: State): string;
  result(state: State): string | null;
  dist(p: Pt, q: Pt): number;
  dot(a: Pt, b: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  sqDist(p: Pt, q: Pt): number;
}

const core = (): EllipseDescratesCoreApi => {
  const entry = (cores as unknown as Record<
    string, { EllipseDescratesCore?: EllipseDescratesCoreApi } | undefined
  >)["ellipse-descrates"]?.EllipseDescratesCore;
  if (!entry) {
    throw new Error(
      "EllipseDescratesCore is not in the generated cores; add " +
      '"ellipse-descrates/ellipse-descrates-core.js": ["EllipseDescratesCore"] ' +
      "to CORE_GLOBALS in scripts/build-index.mjs and rebuild",
    );
  }
  return entry;
};

const round = (v: number): number => Number(v.toFixed(6));
const safeRound = (v: number): number | null =>
  Number.isFinite(v) ? round(v) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;

/** A board point, either [x, y] or { x, y }, with finite coordinates. */
function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (v && typeof v === "object") {
    const o = v as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A saved derived point: absent (undefined), null, or a finite point. */
function readSavedPoint(v: unknown, label: string): Pt | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  return readPoint(v, label);
}

function readRectangle(v: unknown, label: string): Pt[] {
  if (!Array.isArray(v) || v.length !== 4) {
    throw new Error(`"${label}" must be an array of exactly four corner points`);
  }
  return v.map((p, i) => readPoint(p, `${label}[${i}]`));
}

function positive(args: Json, key: string, fallback: number): number {
  const v = num(args, key, fallback);
  if (!(v > 0)) throw new Error(`"${key}" must be a positive finite number, got ${v}`);
  return v;
}

/** The core state for the axis-aligned ellipse with centre (cx, cy), half-axes a and b, and P at parameter t. */
function stateFor(
  C: EllipseDescratesCoreApi, a: number, b: number, angle: number,
  cx: number, cy: number, extra?: { names?: boolean; conjugate?: boolean; explored?: boolean },
): State {
  const V: Pt[] = [
    { x: cx - a, y: cy + b }, { x: cx + a, y: cy + b },
    { x: cx + a, y: cy - b }, { x: cx - a, y: cy - b },
  ];
  const e = C.ellipseFrom(V);
  return C.start({
    V, P: C.pointAt(e, angle),
    names: extra?.names === true,
    conjugate: extra?.conjugate === true,
    explored: extra?.explored === true,
  });
}

function build(args: Json) {
  const C = core();
  const a = positive(args, "a", 160);
  const b = positive(args, "b", 75);
  const angle = num(args, "angle", C.START_ANGLE);
  const cx = num(args, "cx", 200);
  const cy = num(args, "cy", 150);
  const state = stateFor(C, a, b, angle, cx, cy, {
    names: args.names === true,
    conjugate: args.conjugate === true,
    explored: args.explored === true,
  });
  return { C, state, a, b, angle, cx, cy };
}

/** The core's own measurements of one diagram, safe to JSON-stringify. */
function reading(C: EllipseDescratesCoreApi, state: State) {
  const g = C.compute(state);
  const c = C.claims(state);
  const e = g.ellipse;
  const O = e.center;
  const a = Math.abs(e.A);
  const b = Math.abs(e.B);
  const len = (p: Pt | null, q: Pt | null): number | null =>
    p && q ? safeRound(C.dist(p, q)) : null;
  const opSq = safeRound(C.sqDist(O, g.P));
  const oqSq = g.Q ? safeRound(C.sqDist(O, g.Q)) : null;
  const t = c.t;
  return {
    center: pt(O),
    a: safeRound(a),
    b: safeRound(b),
    t: safeRound(t),
    angleDegrees: Number.isFinite(t) ? safeRound(t * 180 / Math.PI) : null,
    circles: {
      major: { center: pt(O), radius: safeRound(a) },
      minor: { center: pt(O), radius: safeRound(b) },
    },
    points: {
      P: pt(g.P),
      A: pt(g.Pb),
      B: pt(g.Ps),
      M: pt(g.M),
      Aprime: pt(g.Qb),
      Bprime: pt(g.Qs),
      Q: pt(g.Q),
      Pprime: pt(g.Pp),
      Qprime: pt(g.Qp),
    },
    lengths: {
      OA: len(O, g.Pb),
      OB: len(O, g.Ps),
      OM: len(O, g.M),
      MP: len(g.M, g.P),
      MA: len(g.M, g.Pb),
      MB: len(g.M, g.Ps),
      OP: len(O, g.P),
      OQ: len(O, g.Q),
    },
    expectedLengths: {
      OM: safeRound((a + b) / 2),
      MP: safeRound(Math.abs(a - b) / 2),
    },
    claims: {
      fromComponents: c.fromComponents === true,
      aOnMajor: c.aOnMajor === true,
      bOnMinor: c.bOnMinor === true,
      pOnEllipse: c.pOnEllipse === true,
      rightAtP: c.rightAtP === true,
      mMidpoint: c.mMidpoint === true,
      circumcentre: c.circumcentre === true,
      oa: c.oa === true,
      ob: c.ob === true,
      om: c.om === true,
      mp: c.mp === true,
      complexFormula: c.complexFormula === true,
      touchAtVertices: c.touchAtVertices === true,
      qFromComponents: c.qFromComponents === true,
      qpFormula: c.qpFormula === true,
      qParamShift: c.qParamShift === true,
      oaPerpOap: c.oaPerpOap === true,
      obPerpObp: c.obPerpObp === true,
      qOnEllipse: c.qOnEllipse === true,
      qbOnMajor: c.qbOnMajor === true,
      qsOnMinor: c.qsOnMinor === true,
      antipodes: c.antipodes === true,
      perpendicularCharacterised: c.perpendicularCharacterised === true,
      apollonius1: c.apollonius1 === true,
    },
    allClaims: C.allClaims(c),
    diameters: {
      dotOPOQ: safeRound(c.diametersDot),
      expectedDot: Number.isFinite(t)
        ? safeRound((b * b - a * a) * Math.sin(t) * Math.cos(t))
        : null,
      perpendicular: c.diametersPerpendicular === true,
      characterised: c.perpendicularCharacterised === true,
    },
    apollonius: {
      op2PlusOq2: opSq !== null && oqSq !== null ? safeRound(opSq + oqSq) : null,
      a2PlusB2: safeRound(a * a + b * b),
      holds: c.apollonius1 === true,
    },
    status: C.describe(state),
  };
}

export function actions(): GameActions {
  return {
    from_two_circles: {
      describe:
        "Build P = (a cos t, b sin t) (relative to the centre cx, cy) on an ellipse with positive half-axes a and b, then run the core's construction: A on the major circle above or below P and B on the minor circle level with P, so P = (A.x, B.y). Reports A, B, their midpoint M and the lengths OA, OB, OM, MP against OM = (a + b) / 2 and MP = |a - b| / 2, with every claim the page checks.",
      args: '{ "a": 160, "b": 75, "angle": -2.356194490192345 }',
      run: (args) => {
        const { C, state, a, b, angle, cx, cy } = build(args);
        const r = reading(C, state);
        return {
          requested: { a, b, angle: round(angle), cx, cy },
          ...r,
          note: r.allClaims && r.lengths.OM !== null && r.lengths.MP !== null
            ? `P is A.x mixed with B.y, triangle ABP is right-angled at P, and their midpoint M is its circumcentre: OM = ${r.lengths.OM} = (a + b) / 2 and MP = ${r.lengths.MP} = |a - b| / 2, whatever t is.`
            : "This diagram is degenerate (a half-axis is zero or P misses a circle), so A, B or M may be null; choose positive a and b.",
        };
      },
    },

    quarter_turn: {
      describe:
        "From the same a, b and angle t, turn A and B a quarter turn about the centre to A' and B' and mix coordinates into Q = (-a sin t, b cos t), the ellipse point at parameter t + pi / 2. Reports Q, the conjugate diameters PP' and QQ' with their dot product (b^2 - a^2) sin t cos t and Apollonius OP^2 + OQ^2 = a^2 + b^2, and compares the circle a = b, where the diameters are perpendicular at every t.",
      args: '{ "a": 160, "b": 75, "angle": 0.7 }',
      run: (args) => {
        const { C, state, a, angle, cx, cy } = build(args);
        const r = reading(C, state);
        const circle = reading(C, stateFor(C, a, a, angle, cx, cy));
        return {
          requested: { a, b: r.b, angle: round(angle), cx, cy },
          ...r,
          circle: {
            a: safeRound(a),
            b: safeRound(a),
            t: circle.t,
            diameters: circle.diameters,
            apollonius: circle.apollonius,
            allClaims: circle.allClaims,
          },
          note: r.diameters.perpendicular
            ? "Here PP' and QQ' are perpendicular: the dot product (b^2 - a^2) sin t cos t vanishes because t is on an axis (or a = b). Apollonius OP^2 + OQ^2 = a^2 + b^2 holds either way."
            : `PP' and QQ' are not perpendicular here: the dot product is ${r.diameters.dotOPOQ} = (b^2 - a^2) sin t cos t, which vanishes only on the axes when a != b. For the circle a = b = ${safeRound(a)} the dot product is 0 at every angle, so the diameters are perpendicular everywhere there.`,
        };
      },
    },
  };
}

/** Whether a saved derived point agrees with the point the core rebuilds. */
function matches(saved: Pt | null | undefined, computed: Pt | null): boolean | null {
  if (saved === undefined) return null;
  if (saved === null || computed === null) return saved === null && computed === null;
  return Math.hypot(saved.x - computed.x, saved.y - computed.y) < 1e-6;
}

/**
 * The fields the page saved with Track.state (Core.position(state): the
 * rectangle corners V, the point P, the derived Pb, Ps, M, Qb, Qs, Q, Pp,
 * Qp and the three switches), rebuilt with the core and re-measured.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Ellipse Descrates state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Ellipse Descrates position must be an object");
  }
  const C = core();
  const V = readRectangle(state.V, "V");
  const P = readPoint(state.P, "P");
  const savedPb = readSavedPoint(state.Pb, "Pb");
  const savedPs = readSavedPoint(state.Ps, "Ps");
  const savedM = readSavedPoint(state.M, "M");
  const savedQb = readSavedPoint(state.Qb, "Qb");
  const savedQs = readSavedPoint(state.Qs, "Qs");
  const savedQ = readSavedPoint(state.Q, "Q");
  const savedPp = readSavedPoint(state.Pp, "Pp");
  const savedQp = readSavedPoint(state.Qp, "Qp");
  const names = state.names === true;
  const conjugate = state.conjugate === true;
  const explored = state.explored === true;

  const here = C.start({ V, P, names, conjugate, explored });
  const g = C.compute(here);
  const r = reading(C, here);

  return {
    stateVersion,
    valid: true,
    saved: {
      V: V.map((p) => pt(p)),
      P: pt(P),
      Pb: savedPb === undefined ? null : pt(savedPb),
      Ps: savedPs === undefined ? null : pt(savedPs),
      M: savedM === undefined ? null : pt(savedM),
      Qb: savedQb === undefined ? null : pt(savedQb),
      Qs: savedQs === undefined ? null : pt(savedQs),
      Q: savedQ === undefined ? null : pt(savedQ),
      Pp: savedPp === undefined ? null : pt(savedPp),
      Qp: savedQp === undefined ? null : pt(savedQp),
      names, conjugate, explored,
    },
    savedMatchesCore: {
      Pb: matches(savedPb, g.Pb),
      Ps: matches(savedPs, g.Ps),
      M: matches(savedM, g.M),
      Qb: matches(savedQb, g.Qb),
      Qs: matches(savedQs, g.Qs),
      Q: matches(savedQ, g.Q),
      Pp: matches(savedPp, g.Pp),
      Qp: matches(savedQp, g.Qp),
    },
    ...r,
    names,
    conjugate,
    explored,
    finished: C.result(here) === "done",
    result: C.result(here),
    note: r.allClaims
      ? "Track.state saved the bounding rectangle, P and the derived points (Pb = A, Ps = B, Qb = A', Qs = B' in the page's naming). Rebuilt with the core, P is (A.x, B.y), M is the midpoint of AB and circumcentre of triangle ABP with OM = (a + b) / 2 and MP = |a - b| / 2, and the quarter turn lands Q at parameter t + pi / 2 with OP^2 + OQ^2 = a^2 + b^2."
      : "The saved rectangle and P rebuild, but the picture is degenerate there (a half-axis is zero or P misses an auxiliary circle), so some derived points are null and not every claim holds. Move P back onto the oval.",
  };
}
