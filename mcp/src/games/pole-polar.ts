/*
 * run_game_logic actions and saved-position reader for Poles and Polars.
 *
 * The real core is pole-polar/pole-polar-core.js, copied into
 * src/generated/cores/ at build time. A pole P is a point and its polar is
 * the line through its inverse P' (OP·OP' = R²) perpendicular to OP; the pole
 * of a line is the inverse of the foot of the perpendicular from the centre
 * O. Every number below is measured by that core: inversion, polars, poles,
 * line/circle cuts, the inside/on/outside relation and the page's geometry
 * list. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Line = { a: Pt; b: Pt; through?: Pt };
type Item = { id: number; type: "pole" | "line"; color: number; point?: Pt; a?: Pt; b?: Pt };
type State = { O: Pt; A: Pt; items: Item[]; nextId: number; explored: boolean };
type Geom = {
  id: number;
  type: "pole" | "line";
  color: number;
  point?: Pt;
  a?: Pt;
  b?: Pt;
  pole: Pt | null;
  line: Line | null;
  contact: Pt[];
  relation: "inside" | "on" | "outside" | null;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  PAD: number;
  R0: number;
  EDGE: number;
  COLORS: string[];
  start(): State;
  circle(s: State): Circle;
  invert(c: Circle, p: Pt): Pt | null;
  polarLine(c: Circle, p: Pt): Line | null;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt | null;
  poleOfLine(c: Circle, a: Pt, b: Pt): Pt | null;
  lineCircle(c: Circle, a: Pt, b: Pt): Pt[];
  contactPoints(c: Circle, p: Pt): Pt[];
  relation(c: Circle, p: Pt): "inside" | "on" | "outside";
  geometry(s: State): Geom[];
  describe(s: State): string;
  result(s: State): string | null;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
};

const core = (): Core => cores["pole-polar"].PolePolarCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const INVERSION_NOTE =
  "For a circle with centre O and radius R, the inverse of a pole P is P' = O + R²/OP² · (P - O), so OP·OP' = R²; the polar is the line through P' perpendicular to OP. The centre itself has no inverse and so no polar. An inside pole's polar misses the circle, one on the circle touches it at the pole, and an outside pole's polar cuts it twice at exactly the two points where the tangents from the pole touch it.";
const LA_HIRE_NOTE =
  "La Hire's theorem: Q lies on the polar of P precisely when P lies on the polar of Q. Both statements are the same equation (P-O)·(Q-O) = R² along their directions; the distances below are measured from each point to the other's core-built polar line.";
const DUAL_NOTE =
  "The polars of three collinear poles meet at one point (the pole of their common line), and dually the poles of three concurrent lines lie on one line (the polar of the meeting point). The exceptions are not finite points: a line through O has no pole on the page, and O itself has no polar. The core returns null for both.";

function asPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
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
  return asPoint(v, `argument "${key}"`);
}

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function maybePoint(v: unknown, label: string): Pt | null {
  return v === undefined || v === null ? null : pt(asPoint(v, label));
}

function maybeLine(v: unknown, label: string): { a: Pt | null; b: Pt | null; through: Pt | null } | null {
  if (!isPlain(v)) return null;
  return {
    a: maybePoint(v.a, `${label}.a`),
    b: maybePoint(v.b, `${label}.b`),
    through: maybePoint(v.through, `${label}.through`),
  };
}

/** A real core state; its circle comes from O and A, as on the page. */
function readState(C: Core, args: Json, withItems = false): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const s = C.start();
  s.O = pointArg(args, "O", s.O);
  s.A = pointArg(args, "A", s.A);
  if (C.dist(s.O, s.A) < 1e-6) {
    throw new Error("A must differ from O: the circle needs a positive radius");
  }
  if (args.explored !== undefined && args.explored !== null) s.explored = args.explored === true;
  if (withItems) {
    const raw = args.items;
    if (raw !== undefined && raw !== null && !Array.isArray(raw)) {
      throw new Error('argument "items" must be an array');
    }
    const list = Array.isArray(raw) ? raw : [];
    s.items = list.map((v, i) => {
      if (!isPlain(v)) throw new Error(`items[${i}] must be an object`);
      const type = v.type;
      if (type !== "pole" && type !== "line") {
        throw new Error(`items[${i}].type must be "pole" or "line", got ${JSON.stringify(type)}`);
      }
      const id = Math.trunc(numArg(v, "id", i + 1));
      const color = Math.trunc(numArg(v, "color", i % C.COLORS.length));
      // The page saves derived fields too; the core only needs the raw handles.
      return type === "pole"
        ? { id, type, color, point: pointArg(v, "point") }
        : { id, type, color, a: pointArg(v, "a"), b: pointArg(v, "b") };
    });
    s.nextId = s.items.reduce((m, it) => Math.max(m, it.id), 0) + 1;
  }
  return s;
}

const circleOf = (C: Core, s: State) => {
  const c = C.circle(s);
  return { center: pt(c.c), radius: r6(c.r), radiusSquared: r6(c.r * c.r) };
};

const lineOf = (l: Line | null | undefined) =>
  l ? { from: pt(l.a), to: pt(l.b), through: pt(l.through) } : null;

function distanceToLine(C: Core, p: Pt, l: Line | null): number | null {
  if (!l) return null;
  const foot = C.nearestPoint(p, l.a, l.b);
  return foot ? C.dist(p, foot) : null;
}

/** Intersection of two full lines, from the core's own vector arithmetic. */
function intersect(C: Core, l1: Line, l2: Line): Pt | null {
  const v1 = C.sub(l1.b, l1.a);
  const v2 = C.sub(l2.b, l2.a);
  const den = C.cross(v1, v2);
  if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
  const t = C.cross(C.sub(l2.a, l1.a), v2) / den;
  return C.add(l1.a, C.mul(v1, t));
}

export function actions(): GameActions {
  return {
    polar_from_pole: {
      describe:
        "Given a circle (centre O and radius point A, omit to use the page's opening circle) and a pole P as {x, y} or [x, y], build its inverse P' and polar line with the real core and report OP·OP' against R², the perpendicular residual, whether P is inside/on/outside the circle, and where the polar cuts it. Those cuts are the tangency points for an outside pole; the centre has no inverse and so no polar.",
      args: '{"O":[116.28571428571429,150],"A":[64.28571428571429,150],"P":[190,150]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const c = C.circle(s);
        const P = pointArg(args, "P", { x: s.O.x + 1.5 * c.r, y: s.O.y });
        const inverse = C.invert(c, P);
        const polar = C.polarLine(c, P);
        const contacts = C.contactPoints(c, P);
        const foot = polar ? C.nearestPoint(c.c, polar.a, polar.b) : null;
        const product = inverse ? C.dist(c.c, P) * C.dist(c.c, inverse) : null;
        return {
          circle: circleOf(C, s),
          pole: pt(P),
          relation: C.relation(c, P),
          inverse: pt(inverse),
          productOPtimesOPprime: product === null ? null : r6(product),
          productError: product === null ? null : sig(product - c.r * c.r),
          polarLine: lineOf(polar),
          distanceFromOToPolar: foot ? r6(C.dist(c.c, foot)) : null,
          perpendicularResidual:
            inverse && polar ? sig(C.dot(C.sub(polar.b, polar.a), C.sub(inverse, c.c))) : null,
          contactPoints: contacts.map(pt),
          contactCount: contacts.length,
          note: INVERSION_NOTE,
        };
      },
    },

    inside_on_outside: {
      describe:
        "Using the real core, place three poles along the radius OA at half the radius from O, at A itself, and twice the radius from O. For each, give its relation to the circle, the distance from O to its polar, and the polar's cuts with the circle: 0 inside, 1 touching on the circle, 2 outside at the two tangent points. The centre's missing polar is reported too.",
      args: '{"O":[116.28571428571429,150],"A":[64.28571428571429,150]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const c = C.circle(s);
        const dir = C.sub(s.A, s.O);
        const names = ["half a radius from O", "on the circle at A", "two radii from O"];
        const cases = [0.5, 1, 2].map((scale, i) => {
          const P = C.add(s.O, C.mul(dir, scale));
          const polar = C.polarLine(c, P);
          const foot = polar ? C.nearestPoint(c.c, polar.a, polar.b) : null;
          const d = foot ? C.dist(c.c, foot) : null;
          const contacts = C.contactPoints(c, P);
          return {
            at: names[i],
            scale,
            pole: pt(P),
            relation: C.relation(c, P),
            distanceOP: r6(C.dist(c.c, P)),
            polarDistanceFromO: d === null ? null : r6(d),
            polarComparedWithRadius:
              d === null ? "none" : d > c.r + 1e-7 ? "outside the circle" : d < c.r - 1e-7 ? "inside the circle" : "touches the circle",
            contactPoints: contacts.map(pt),
            contactCount: contacts.length,
          };
        });
        const centrePolar = C.polarLine(c, c.c);
        return {
          circle: circleOf(C, s),
          cases,
          allThreeAsClaimed:
            cases[0].relation === "inside" && cases[0].contactCount === 0 &&
            cases[1].relation === "on" && cases[1].contactCount === 1 &&
            cases[2].relation === "outside" && cases[2].contactCount === 2,
          centrePolar: lineOf(centrePolar),
          note: INVERSION_NOTE,
        };
      },
    },

    la_hire: {
      describe:
        "Take two poles P and Q (each {x, y} or [x, y]; omit Q to use a point on P's polar built by the core) and check La Hire's reciprocity with the real core: measure how far Q is from the polar of P and how far P is from the polar of Q, together with (P-O)·(Q-O) - R². When one point lies on the other's polar, so does the other, and the dot-product residual is 0.",
      args: '{"O":[116.28571428571429,150],"A":[64.28571428571429,150],"P":[204.28571428571428,150]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const c = C.circle(s);
        const P = pointArg(args, "P", { x: c.c.x + 1.6 * c.r, y: c.c.y });
        const inverse = C.invert(c, P);
        if (!inverse) throw new Error("P is O, which has no inverse or polar; move P off the centre");
        const Q = pointArg(args, "Q", { x: inverse.x, y: inverse.y + 0.5 * c.r });
        const polarP = C.polarLine(c, P);
        const polarQ = C.polarLine(c, Q);
        if (!polarP || !polarQ) throw new Error("both poles need polars; neither may be O");
        const dQP = distanceToLine(C, Q, polarP);
        const dPQ = distanceToLine(C, P, polarQ);
        const tolerance = 1e-6 * Math.max(1, c.r);
        const qOnPolarP = dQP !== null && dQP < tolerance;
        const pOnPolarQ = dPQ !== null && dPQ < tolerance;
        const dot = C.dot(C.sub(P, c.c), C.sub(Q, c.c));
        return {
          circle: circleOf(C, s),
          poleP: pt(P),
          poleQ: pt(Q),
          inverseOfP: pt(inverse),
          polarOfP: lineOf(polarP),
          polarOfQ: lineOf(polarQ),
          relationP: C.relation(c, P),
          relationQ: C.relation(c, Q),
          dotMinusRSquared: sig(dot - c.r * c.r),
          distances: {
            Q_to_polar_of_P: dQP === null ? null : r6(dQP),
            P_to_polar_of_Q: dPQ === null ? null : r6(dPQ),
          },
          onPolar: { Q_on_polar_of_P: qOnPolarP, P_on_polar_of_Q: pOnPolarQ },
          laHireHolds: qOnPolarP === pOnPolarQ,
          bothTrue: qOnPolarP && pOnPolarQ,
          tolerance: r6(tolerance),
          note: LA_HIRE_NOTE,
        };
      },
    },

    collinear_poles_concurrent_polars: {
      describe:
        "With the core's circle, take three collinear poles (optional O, A and points array of three {x, y} or [x, y]) and measure where their polars cross: the common point is the pole of their line, found by the core's inversion of its foot from O. Then the dual: for three lines through a point S (optional), the core's poles of those lines are collinear on the polar of S. It also records the two exceptions: a line through O has no pole, and O has no polar.",
      args: "{}",
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const c = C.circle(s);
        const r = c.r;
        const defaults = [
          { x: c.c.x - r, y: c.c.y + 0.6 * r },
          { x: c.c.x, y: c.c.y + 0.6 * r },
          { x: c.c.x + r, y: c.c.y + 0.6 * r },
        ];
        let poles: Pt[];
        if (args.points === undefined || args.points === null) {
          poles = defaults;
        } else {
          if (!Array.isArray(args.points) || args.points.length !== 3) {
            throw new Error('argument "points" must be an array of three points');
          }
          poles = args.points.map((v, i) => asPoint(v, `points[${i}]`));
        }
        const polars = poles.map((p) => C.polarLine(c, p));
        if (polars.some((l) => l === null)) {
          throw new Error("one of the poles is O; O has no polar, so move it off the centre");
        }
        const lines = polars as Line[];
        const crossPoint = intersect(C, lines[0], lines[1]);
        if (!crossPoint) throw new Error("the first two polars are parallel; choose different poles");
        const residual = distanceToLine(C, crossPoint, lines[2]);
        const tolerance = 1e-6 * Math.max(1, r);
        const poleOfCommonLine = C.poleOfLine(c, poles[0], poles[1]);

        const S = pointArg(args, "S", { x: c.c.x + 0.8 * r, y: c.c.y + 0.5 * r });
        const polarOfS = C.polarLine(c, S);
        if (!polarOfS) throw new Error("S is O; O has no polar, so choose a different meeting point");
        const dirs = [{ x: 1, y: 0.2 }, { x: -0.3, y: 1 }, { x: 0.4, y: -1 }];
        const dual = dirs.map((d, i) => {
          const a = S;
          const b = C.add(S, C.mul(d, r));
          const pole = C.poleOfLine(c, a, b);
          return {
            line: i + 1,
            a: pt(a),
            b: pt(b),
            pole: pt(pole),
            distanceFromPoleToPolarOfS: pole ? r6(distanceToLine(C, pole, polarOfS) ?? NaN) : null,
            throughO: Math.abs(C.cross(C.sub(S, c.c), d)) < 1e-12,
          };
        });
        const dp = dual.map((d) => d.pole).filter((p): p is Pt => p !== null);
        const inputCross = C.cross(C.sub(poles[1], poles[0]), C.sub(poles[2], poles[0]));
        const dualCross = dp.length === 3 ? C.cross(C.sub(dp[1], dp[0]), C.sub(dp[2], dp[0])) : NaN;

        return {
          circle: circleOf(C, s),
          poles: poles.map(pt),
          polars: lines.map(lineOf),
          inputCollinearityError: sig(inputCross / r),
          commonPoint: pt(crossPoint),
          poleOfCommonLine: pt(poleOfCommonLine),
          commonPointMatchesCorePole:
            poleOfCommonLine !== null && C.dist(crossPoint, poleOfCommonLine) < tolerance,
          concurrencyResidual: residual === null ? null : sig(residual),
          concurrent: residual !== null && residual < tolerance,
          dual: {
            meetingPoint: pt(S),
            polarOfS: lineOf(polarOfS),
            lines: dual,
            polesCollinear: dp.length === 3 && Math.abs(dualCross / r) < tolerance,
            collinearityError: sig(dualCross / r),
          },
          exceptions: {
            centreHasNoPolar: C.polarLine(c, c.c) === null,
            lineThroughCentreHasNoPole: C.poleOfLine(c, c.c, { x: c.c.x + r, y: c.c.y }) === null,
          },
          note: DUAL_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported pole-polar state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, true);
  const c = C.circle(s);

  const rawCircle = isPlain(state.circle) ? state.circle : null;
  const savedCircle = rawCircle
    ? { c: pointArg(rawCircle, "c", c.c), r: numArg(rawCircle, "r", c.r) }
    : null;
  const rawItems = Array.isArray(state.items) ? state.items : [];
  const savedItems = rawItems.map((v, i) => {
    if (!isPlain(v)) throw new Error(`items[${i}] must be an object`);
    const type = v.type;
    if (type !== "pole" && type !== "line") {
      throw new Error(`items[${i}].type must be "pole" or "line", got ${JSON.stringify(type)}`);
    }
    return {
      id: Math.trunc(numArg(v, "id", i + 1)),
      type,
      color: Math.trunc(numArg(v, "color", i)),
      point: maybePoint(v.point, `items[${i}].point`),
      a: maybePoint(v.a, `items[${i}].a`),
      b: maybePoint(v.b, `items[${i}].b`),
      pole: maybePoint(v.pole, `items[${i}].pole`),
      line: maybeLine(v.line, `items[${i}].line`),
      contact: Array.isArray(v.contact)
        ? v.contact.map((p, j) => pt(asPoint(p, `items[${i}].contact[${j}]`)))
        : [],
      relation: typeof v.relation === "string" ? v.relation : null,
    };
  });

  return {
    stateVersion,
    // The fields the page saved with Track.state, in board units.
    O: pt(s.O),
    A: pt(s.A),
    circle: savedCircle ? { c: pt(savedCircle.c), r: r6(savedCircle.r) } : null,
    items: savedItems,
    // The core's reading of the same picture.
    reading: {
      circle: circleOf(C, s),
      circleMatchesSaved: savedCircle
        ? C.dist(savedCircle.c, c.c) < 1e-6 && Math.abs(savedCircle.r - c.r) < 1e-6
        : null,
      pairs: C.geometry(s).map((g) => ({
        id: g.id,
        type: g.type,
        color: g.color,
        pole: pt(g.pole),
        point: pt(g.point),
        a: pt(g.a),
        b: pt(g.b),
        line: lineOf(g.line),
        contact: g.contact.map(pt),
        contactCount: g.contact.length,
        relation: g.relation,
      })),
      pairCount: s.items.length,
      result: C.result(s),
      status: C.describe(s),
      note:
        "Track.state saves the circle's centre O and radius point A, the derived circle, and each pole/polar pair with its computed partner, contacts and relation; the core rebuilds every partner from those raw handles and re-measures it. "
        + INVERSION_NOTE,
    },
  };
}
